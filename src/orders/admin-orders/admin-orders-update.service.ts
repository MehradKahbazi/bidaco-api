import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager, In } from 'typeorm';

import { InventoryMovement } from '../../inventory/entities/inventory-movement.entity';
import { InventoryStock } from '../../inventory/entities/inventory-stock.entity';
import { InventoryMovementType } from '../../inventory/enums/inventory-movement-type.enum';
import { OrderShipment } from '../../shipping/entities/order-shipment.entity';
import { ShipmentStatus } from '../../shipping/enums/shipment-status.enum';
import { Order } from '../entities/order.entity';
import { OrderStatus } from '../enums/order-status.enum';
import { UpdateAdminOrderStatusDto } from '../dto/update-admin-order-status.dto';
import { OrdersService } from '../orders.service';
import {
  AdminOrderResponse,
  toAdminOrderResponse,
} from './admin-order-response.mapper';

/**
 * Handles administrative order status transitions and cancellation.
 *
 * Status transitions, shipment updates, and inventory consumption are
 * executed transactionally. Cancellation delegates to OrdersService
 * to reuse its inventory reservation release mechanism.
 *
 * Administrators cannot directly confirm pending orders.
 * Order confirmation must happen after a successful online payment.
 *
 * @class AdminOrdersUpdateService
 */
@Injectable()
export class AdminOrdersUpdateService {
  /**
   * Creates the administrative order update service.
   *
   * @param dataSource TypeORM data source used for transactional updates.
   * @param ordersService Customer order service responsible for inventory release.
   */
  constructor(
    private readonly dataSource: DataSource,
    private readonly ordersService: OrdersService,
  ) {}

  /**
   * Changes an order to its next permitted status.
   *
   * The order row is locked to prevent concurrent status transitions.
   * When the order is dispatched, its outstanding inventory reservations
   * are consumed and SALE movements are recorded in the same transaction.
   * Shipment statuses and lifecycle timestamps are synchronized as well.
   *
   * Pending orders cannot be confirmed through this operation.
   *
   * @param id Order identifier.
   * @param dto Requested target status and optional tracking number.
   * @returns The updated order with explicitly approved administrative fields.
   * @throws NotFoundException When the order does not exist.
   * @throws ConflictException When the transition or inventory update is invalid.
   */
  async updateStatus(
    id: number,
    dto: UpdateAdminOrderStatusDto,
  ): Promise<AdminOrderResponse> {
    const updatedOrder = await this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Order);

      const order = await repository
        .createQueryBuilder('order')
        .where('order.id = :id', { id })
        .setLock('pessimistic_write')
        .getOne();

      if (!order) {
        throw new NotFoundException('Order was not found.');
      }

      this.validateStatusTransition(order.status, dto.status);

      const now = new Date();

      if (dto.status === OrderStatus.SHIPPED) {
        await this.consumeReservedInventory(manager, order.id);
        order.shippedAt ??= now;
      }

      if (dto.status === OrderStatus.DELIVERED) {
        order.deliveredAt ??= now;
      }

      order.status = dto.status;

      await this.updateShipments(
        manager,
        order.id,
        dto.status,
        dto.trackingNumber,
        now,
      );

      return repository.save(order);
    });

    return this.findUpdatedOrder(updatedOrder.id);
  }

  /**
   * Cancels an order and releases its reserved inventory.
   *
   * Cancellation is delegated to OrdersService so the same transactional
   * reservation-release logic is used by customer and admin operations.
   *
   * @param id Order identifier.
   * @returns The canceled order with explicitly approved administrative fields.
   * @throws NotFoundException When the order does not exist.
   * @throws ConflictException When the order cannot be canceled.
   */
  async cancel(id: number): Promise<AdminOrderResponse> {
    await this.ordersService.cancelOrderByAdmin(id);

    return this.findUpdatedOrder(id);
  }

  /**
   * Consumes all outstanding inventory reservations belonging to an order.
   *
   * Outstanding quantities are calculated from RESERVE minus RELEASE
   * minus previously recorded SALE movements. Stock rows are locked
   * individually in a stable order to prevent concurrent stock changes.
   *
   * Physical and reserved quantities are reduced together. A SALE movement
   * is recorded for every consumed variant and warehouse allocation.
   *
   * @param manager Active transaction entity manager.
   * @param orderId Order identifier.
   * @returns Resolves after all stock updates and movements are saved.
   * @throws ConflictException When reservation history or stock balances
   * are inconsistent.
   */
  private async consumeReservedInventory(
    manager: EntityManager,
    orderId: number,
  ): Promise<void> {
    const movementRepository = manager.getRepository(InventoryMovement);

    const movements = await movementRepository.find({
      where: {
        referenceType: 'ORDER',
        referenceId: orderId,
        type: In([
          InventoryMovementType.RESERVE,
          InventoryMovementType.RELEASE,
          InventoryMovementType.SALE,
        ]),
      },
      order: {
        id: 'ASC',
      },
    });

    const reservationBalances = new Map<
      string,
      {
        variantId: number;
        warehouseId: number;
        quantity: number;
      }
    >();

    for (const movement of movements) {
      const key = `${movement.variantId}:${movement.warehouseId}`;
      const current = reservationBalances.get(key);

      const quantity =
        movement.type === InventoryMovementType.RESERVE
          ? movement.quantity
          : -movement.quantity;

      if (current) {
        current.quantity += quantity;
      } else {
        reservationBalances.set(key, {
          variantId: movement.variantId,
          warehouseId: movement.warehouseId,
          quantity,
        });
      }
    }

    const outstandingReservations = Array.from(reservationBalances.values())
      .filter((reservation) => reservation.quantity !== 0)
      .sort(
        (first, second) =>
          first.variantId - second.variantId ||
          first.warehouseId - second.warehouseId,
      );

    if (outstandingReservations.length === 0) {
      throw new ConflictException(
        'No outstanding inventory reservation was found for this order.',
      );
    }

    if (
      outstandingReservations.some((reservation) => reservation.quantity < 0)
    ) {
      throw new ConflictException(
        'The order inventory movement history contains an invalid reservation balance.',
      );
    }

    const stockRepository = manager.getRepository(InventoryStock);
    const saleMovements: InventoryMovement[] = [];

    for (const reservation of outstandingReservations) {
      const stock = await stockRepository
        .createQueryBuilder('stock')
        .innerJoinAndSelect('stock.variant', 'variant')
        .innerJoinAndSelect('stock.warehouse', 'warehouse')
        .where('variant.id = :variantId', {
          variantId: reservation.variantId,
        })
        .andWhere('warehouse.id = :warehouseId', {
          warehouseId: reservation.warehouseId,
        })
        .setLock('pessimistic_write')
        .getOne();

      if (!stock) {
        throw new ConflictException(
          'A reserved inventory stock record could not be found.',
        );
      }

      if (
        stock.quantity < reservation.quantity ||
        stock.reservedQuantity < reservation.quantity
      ) {
        throw new ConflictException(
          'The reserved inventory quantity is inconsistent with the current stock balance.',
        );
      }

      const beforeQuantity = stock.quantity;

      stock.quantity -= reservation.quantity;
      stock.reservedQuantity -= reservation.quantity;

      await stockRepository.save(stock);

      saleMovements.push(
        movementRepository.create({
          variantId: reservation.variantId,
          variant: stock.variant,
          warehouseId: reservation.warehouseId,
          warehouse: stock.warehouse,
          type: InventoryMovementType.SALE,
          quantity: reservation.quantity,
          beforeQuantity,
          afterQuantity: stock.quantity,
          referenceType: 'ORDER',
          referenceId: orderId,
          reason: 'Reserved inventory consumed when order was dispatched.',
        }),
      );
    }

    if (saleMovements.length > 0) {
      await movementRepository.save(saleMovements);
    }
  }

  /**
   * Synchronizes shipment statuses and dispatch information with an order.
   *
   * @param manager Active transaction entity manager.
   * @param orderId Order identifier.
   * @param orderStatus New order status.
   * @param trackingNumber Optional carrier tracking number.
   * @param now Current transition timestamp.
   * @returns Resolves after shipment records are updated.
   */
  private async updateShipments(
    manager: EntityManager,
    orderId: number,
    orderStatus: OrderStatus,
    trackingNumber: string | undefined,
    now: Date,
  ): Promise<void> {
    const shipmentRepository = manager.getRepository(OrderShipment);

    const shipments = await shipmentRepository.find({
      where: {
        order: { id: orderId },
      },
      order: {
        id: 'ASC',
      },
    });

    if (shipments.length === 0) {
      throw new ConflictException(
        'No shipment record was found for this order.',
      );
    }

    let shipmentStatus: ShipmentStatus;

    switch (orderStatus) {
      case OrderStatus.PROCESSING:
      case OrderStatus.PACKED:
        shipmentStatus = ShipmentStatus.PREPARING;
        break;

      case OrderStatus.SHIPPED:
        shipmentStatus = ShipmentStatus.SHIPPED;
        break;

      case OrderStatus.DELIVERED:
        shipmentStatus = ShipmentStatus.DELIVERED;
        break;

      default:
        return;
    }

    for (const shipment of shipments) {
      shipment.status = shipmentStatus;

      if (trackingNumber && orderStatus === OrderStatus.SHIPPED) {
        shipment.trackingNumber = trackingNumber;
      }

      if (orderStatus === OrderStatus.SHIPPED) {
        shipment.shippedAt ??= now;
      }

      if (orderStatus === OrderStatus.DELIVERED) {
        shipment.deliveredAt ??= now;
      }
    }

    await shipmentRepository.save(shipments);
  }

  /**
   * Validates the requested transition against the order lifecycle.
   *
   * Only explicitly defined forward transitions are permitted.
   * Confirmation is exclusively handled by the successful payment flow.
   * Cancellation is handled separately by the cancel operation.
   *
   * @param currentStatus Current order status.
   * @param nextStatus Requested next status.
   * @throws ConflictException When the transition is invalid.
   */
  private validateStatusTransition(
    currentStatus: OrderStatus,
    nextStatus: OrderStatus,
  ): void {
    const allowedTransitions: Record<OrderStatus, OrderStatus[]> = {
      [OrderStatus.PENDING]: [],
      [OrderStatus.CONFIRMED]: [OrderStatus.PROCESSING],
      [OrderStatus.PROCESSING]: [OrderStatus.PACKED],
      [OrderStatus.PACKED]: [OrderStatus.SHIPPED],
      [OrderStatus.SHIPPED]: [OrderStatus.DELIVERED],
      [OrderStatus.DELIVERED]: [],
      [OrderStatus.CANCELED]: [],
    };

    if (!allowedTransitions[currentStatus]?.includes(nextStatus)) {
      throw new ConflictException(
        `Order cannot transition from ${currentStatus} to ${nextStatus}.`,
      );
    }
  }

  /**
   * Reloads an updated order with its administrative relations.
   *
   * @param id Order identifier.
   * @returns The updated order mapped to the administrative response contract.
   * @throws NotFoundException When the order cannot be found.
   */
  private async findUpdatedOrder(id: number): Promise<AdminOrderResponse> {
    const order = await this.dataSource.getRepository(Order).findOne({
      where: { id },
      relations: {
        user: true,
        items: true,
        shippingAddress: true,
        shipments: {
          shippingMethod: true,
        },
      },
    });

    if (!order) {
      throw new NotFoundException('Order was not found.');
    }

    return toAdminOrderResponse(order);
  }
}
