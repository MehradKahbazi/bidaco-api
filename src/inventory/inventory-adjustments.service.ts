import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { TransactionService } from '../common/database/transaction.service';
import { ProductVariant } from '../products/entities/product-variant.entity';
import { CreateInventoryAdjustmentDto } from './dto/create-inventory-adjustment.dto';
import { InventoryMovement } from './entities/inventory-movement.entity';
import { InventoryStock } from './entities/inventory-stock.entity';
import { Warehouse } from './entities/warehouse.entity';
import { InventoryMovementType } from './enums/inventory-movement-type.enum';

/**
 * Handles manual inventory adjustments.
 *
 * Stock changes and their corresponding movement records are persisted
 * atomically in one database transaction.
 */
@Injectable()
export class InventoryAdjustmentsService {
  constructor(private readonly transactionService: TransactionService) {}

  /**
   * Applies a manual inventory movement to one variant in one warehouse.
   *
   * The variant, warehouse, and existing stock row are locked before
   * calculating the resulting stock balance. The stock update and movement
   * record are persisted atomically in one transaction.
   *
   * RECEIPT operations must increase stock, ISSUE operations must decrease
   * stock, and ADJUSTMENT operations can increase or decrease stock.
   *
   * @param dto Validated manual inventory movement request.
   * @param performedByUserId ID of the authenticated user performing the movement.
   * @returns Updated stock balance and its movement record.
   * @throws BadRequestException If the movement type, quantity direction,
   * resulting stock, or reserved stock constraints are invalid.
   * @throws NotFoundException If the variant or active warehouse does not exist.
   */
  async create(dto: CreateInventoryAdjustmentDto, performedByUserId: number) {
    const allowedMovementTypes: InventoryMovementType[] = [
      InventoryMovementType.RECEIPT,
      InventoryMovementType.ISSUE,
      InventoryMovementType.ADJUSTMENT,
    ];

    if (!allowedMovementTypes.includes(dto.movementType)) {
      throw new BadRequestException(
        'Unsupported manual inventory movement type.',
      );
    }

    if (
      dto.movementType === InventoryMovementType.RECEIPT &&
      dto.quantityDelta <= 0
    ) {
      throw new BadRequestException(
        'A receipt movement must have a positive quantity.',
      );
    }

    if (
      dto.movementType === InventoryMovementType.ISSUE &&
      dto.quantityDelta >= 0
    ) {
      throw new BadRequestException(
        'An issue movement must have a negative quantity.',
      );
    }

    if (
      dto.movementType === InventoryMovementType.ADJUSTMENT &&
      dto.quantityDelta === 0
    ) {
      throw new BadRequestException(
        'An adjustment movement cannot have a zero quantity.',
      );
    }

    return this.transactionService.run(async (manager) => {
      const variantRepository = manager.getRepository(ProductVariant);
      const warehouseRepository = manager.getRepository(Warehouse);
      const stockRepository = manager.getRepository(InventoryStock);
      const movementRepository = manager.getRepository(InventoryMovement);

      const variant = await variantRepository
        .createQueryBuilder('variant')
        .where('variant.id = :variantId', {
          variantId: dto.variantId,
        })
        .setLock('pessimistic_write')
        .getOne();

      if (!variant) {
        throw new NotFoundException('Product variant not found.');
      }

      const warehouse = await warehouseRepository
        .createQueryBuilder('warehouse')
        .where('warehouse.id = :warehouseId', {
          warehouseId: dto.warehouseId,
        })
        .andWhere('warehouse.active = :active', {
          active: true,
        })
        .setLock('pessimistic_write')
        .getOne();

      if (!warehouse) {
        throw new NotFoundException('Warehouse does not exist or is inactive.');
      }

      let stock = await stockRepository
        .createQueryBuilder('stock')
        .innerJoin('stock.variant', 'variant')
        .innerJoin('stock.warehouse', 'warehouse')
        .where('variant.id = :variantId', {
          variantId: variant.id,
        })
        .andWhere('warehouse.id = :warehouseId', {
          warehouseId: warehouse.id,
        })
        .setLock('pessimistic_write')
        .getOne();

      if (!stock) {
        if (dto.quantityDelta < 0) {
          throw new BadRequestException(
            'Stock cannot be decreased because no stock record exists.',
          );
        }

        stock = stockRepository.create({
          variant,
          warehouse,
          quantity: 0,
          reservedQuantity: 0,
        });
      }

      const beforeQuantity = stock.quantity;
      const afterQuantity = beforeQuantity + dto.quantityDelta;

      if (afterQuantity < 0) {
        throw new BadRequestException(
          'The movement cannot make stock quantity negative.',
        );
      }

      if (afterQuantity < stock.reservedQuantity) {
        throw new BadRequestException(
          'The movement cannot reduce stock below its reserved quantity.',
        );
      }

      stock.quantity = afterQuantity;

      const savedStock = await stockRepository.save(stock);

      const movement = movementRepository.create({
        variantId: variant.id,
        variant,
        warehouseId: warehouse.id,
        warehouse,
        type: dto.movementType,
        quantity: Math.abs(dto.quantityDelta),
        beforeQuantity,
        afterQuantity,
        referenceType: 'ADMIN_ADJUSTMENT',
        referenceId: null,
        reason: dto.reason,
        performedByUserId,
      });

      const savedMovement = await movementRepository.save(movement);

      return {
        stock: {
          id: savedStock.id,
          variantId: variant.id,
          warehouseId: warehouse.id,
          quantity: savedStock.quantity,
          reservedQuantity: savedStock.reservedQuantity,
          availableQuantity: savedStock.quantity - savedStock.reservedQuantity,
        },
        movement: savedMovement,
      };
    });
  }
}
