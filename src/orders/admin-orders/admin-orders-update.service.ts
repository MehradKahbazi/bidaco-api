import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';

import { Order } from '../entities/order.entity';
import { OrderStatus } from '../enums/order-status.enum';
import { UpdateAdminOrderStatusDto } from '../dto/update-admin-order-status.dto';
import { OrdersService } from '../orders.service';

/**
 * Handles administrative order status transitions and cancellation.
 *
 * Status transitions are validated inside a database transaction.
 * Cancellation delegates to OrdersService to reuse its inventory
 * reservation release mechanism.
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
   * Lifecycle timestamps are populated when the corresponding status
   * is reached and are not overwritten if already recorded.
   *
   * Pending orders cannot be confirmed through this operation.
   *
   * @param id Order identifier.
   * @param dto Requested target status.
   * @returns The updated order with its administrative relations.
   * @throws NotFoundException When the order does not exist.
   * @throws ConflictException When the transition is not permitted.
   */
  async updateStatus(
    id: number,
    dto: UpdateAdminOrderStatusDto,
  ): Promise<Order> {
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

      order.status = dto.status;

      if (dto.status === OrderStatus.SHIPPED && !order.shippedAt) {
        order.shippedAt = now;
      }

      if (dto.status === OrderStatus.DELIVERED && !order.deliveredAt) {
        order.deliveredAt = now;
      }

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
   * @returns The canceled order with its administrative relations.
   * @throws NotFoundException When the order does not exist.
   * @throws ConflictException When the order cannot be canceled.
   */
  async cancel(id: number): Promise<Order> {
    await this.ordersService.cancelOrderByAdmin(id);

    return this.findUpdatedOrder(id);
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
   * @returns The updated order.
   * @throws NotFoundException When the order cannot be found.
   */
  private async findUpdatedOrder(id: number): Promise<Order> {
    const order = await this.dataSource.getRepository(Order).findOne({
      where: { id },
      relations: {
        user: true,
        items: true,
        shippingAddress: true,
      },
    });

    if (!order) {
      throw new NotFoundException('Order was not found.');
    }

    return order;
  }
}
