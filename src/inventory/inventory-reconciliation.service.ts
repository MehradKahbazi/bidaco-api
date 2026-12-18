import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';

import {
  AdminInventoryReconciliationQueryDto,
  InventoryReconciliationStatus,
} from './dto/admin-inventory-reconciliation-query.dto';
import { InventoryMovement } from './entities/inventory-movement.entity';
import { InventoryStock } from './entities/inventory-stock.entity';
import { InventoryMovementType } from './enums/inventory-movement-type.enum';
import {
  toInventoryVariantResponse,
  toInventoryWarehouseResponse,
} from './inventory-response.mapper';

interface ReconciliationMovement {
  id: number;
  type: InventoryMovementType;
  quantity: number;
  beforeQuantity: number;
  afterQuantity: number;
  referenceType: string | null;
  createdAt: Date;
  deletedAt: Date | null;
}

interface ReconciliationRecord {
  variantId: number;
  warehouseId: number;
  variant: InventoryStock['variant'];
  warehouse: InventoryStock['warehouse'];
  stock: {
    id: number;
    quantity: number;
    reservedQuantity: number;
    deletedAt: Date | null;
  } | null;
  movements: ReconciliationMovement[];
  issues: InventoryReconciliationStatus[];
  status: InventoryReconciliationStatus;
  movementCount: number;
  firstMovementBeforeQuantity: number | null;
  lastMovementAfterQuantity: number | null;
  currentQuantity: number | null;
  difference: number | null;
  calculatedReservedQuantity: number | null;
  reservedDifference: number | null;
}

/**
 * Provides read-only inventory reconciliation reports.
 *
 * The service compares current physical and reserved stock balances
 * with their movement history, including soft-deleted movement records.
 *
 * It never modifies stock quantities or movement history.
 */
@Injectable()
export class InventoryReconciliationService {
  constructor(
    @InjectRepository(InventoryStock)
    private readonly stockRepository: Repository<InventoryStock>,
    @InjectRepository(InventoryMovement)
    private readonly movementRepository: Repository<InventoryMovement>,
  ) {}

  /**
   * Returns reconciliation results for filtered variant and warehouse pairs.
   *
   * Complete movement histories are loaded before pagination because
   * individual pairs cannot be reconciled using partial movement histories.
   *
   * @param query Reconciliation filters and pagination parameters.
   * @returns Reconciliation records, issue totals and pagination metadata.
   */
  async findPage(query: AdminInventoryReconciliationQueryDto) {
    const [stocks, movements] = await Promise.all([
      this.createStockQuery(query).getMany(),
      this.createMovementQuery(query).getMany(),
    ]);

    const records = this.buildRecords(stocks, movements);

    const filteredRecords = query.status
      ? records.filter((record) => record.status === query.status)
      : records;

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const total = filteredRecords.length;

    const items = filteredRecords
      .slice((page - 1) * limit, page * limit)
      .map(({ movements, ...record }) => {
        // Movement history is used internally for reconciliation only.
        void movements;

        return {
          ...record,
          variant: toInventoryVariantResponse(record.variant),
          warehouse: toInventoryWarehouseResponse(record.warehouse),
        };
      });

    return {
      items,
      summary: this.buildSummary(records),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Loads current stock records, including soft-deleted records.
   *
   * @param query Reconciliation filters.
   * @returns Matching stock records with their variant and warehouse.
   */
  private createStockQuery(
    query: AdminInventoryReconciliationQueryDto,
  ): SelectQueryBuilder<InventoryStock> {
    const queryBuilder = this.stockRepository
      .createQueryBuilder('stock')
      .withDeleted()
      .leftJoinAndSelect('stock.variant', 'variant')
      .leftJoinAndSelect('variant.product', 'product')
      .leftJoinAndSelect('stock.warehouse', 'warehouse');

    this.applyFilters(queryBuilder, query);

    return queryBuilder
      .orderBy('variant.id', 'ASC')
      .addOrderBy('warehouse.id', 'ASC')
      .addOrderBy('stock.id', 'ASC');
  }

  /**
   * Loads all matching movement records, including soft-deleted records.
   *
   * @param query Reconciliation filters.
   * @returns Matching movement records with their variant and warehouse.
   */
  private createMovementQuery(
    query: AdminInventoryReconciliationQueryDto,
  ): SelectQueryBuilder<InventoryMovement> {
    const queryBuilder = this.movementRepository
      .createQueryBuilder('movement')
      .withDeleted()
      .leftJoinAndSelect('movement.variant', 'variant')
      .leftJoinAndSelect('variant.product', 'product')
      .leftJoinAndSelect('movement.warehouse', 'warehouse');

    this.applyFilters(queryBuilder, query);

    return queryBuilder
      .orderBy('movement.variantId', 'ASC')
      .addOrderBy('movement.warehouseId', 'ASC')
      .addOrderBy('movement.createdAt', 'ASC')
      .addOrderBy('movement.id', 'ASC');
  }

  /**
   * Applies common filters to stock and movement queries.
   *
   * @param queryBuilder Stock or movement query builder.
   * @param query Reconciliation filters.
   */
  private applyFilters<T extends InventoryStock | InventoryMovement>(
    queryBuilder: SelectQueryBuilder<T>,
    query: AdminInventoryReconciliationQueryDto,
  ): void {
    if (query.warehouseId !== undefined) {
      queryBuilder.andWhere('warehouse.id = :warehouseId', {
        warehouseId: query.warehouseId,
      });
    }

    if (query.variantId !== undefined) {
      queryBuilder.andWhere('variant.id = :variantId', {
        variantId: query.variantId,
      });
    }

    if (query.productId !== undefined) {
      queryBuilder.andWhere('variant.productId = :productId', {
        productId: query.productId,
      });
    }

    if (query.search) {
      const search = `%${this.escapeLike(query.search)}%`;

      queryBuilder.andWhere(
        "(variant.sku LIKE :search ESCAPE '\\\\' OR product.name LIKE :search ESCAPE '\\\\')",
        { search },
      );
    }
  }

  /**
   * Builds one reconciliation record for each variant and warehouse pair.
   *
   * Both stock-only and movement-only pairs are included.
   *
   * @param stocks Matching stock records.
   * @param movements Matching movement records.
   * @returns Reconciliation records.
   */
  private buildRecords(
    stocks: InventoryStock[],
    movements: InventoryMovement[],
  ): ReconciliationRecord[] {
    const records = new Map<string, ReconciliationRecord>();

    for (const stock of stocks) {
      const variantId = stock.variant.id;
      const warehouseId = stock.warehouse.id;
      const key = this.createKey(variantId, warehouseId);

      records.set(key, {
        variantId,
        warehouseId,
        variant: stock.variant,
        warehouse: stock.warehouse,
        stock: {
          id: stock.id,
          quantity: stock.quantity,
          reservedQuantity: stock.reservedQuantity,
          deletedAt: stock.deletedAt,
        },
        movements: [],
        issues: [],
        status: 'CONSISTENT',
        movementCount: 0,
        firstMovementBeforeQuantity: null,
        lastMovementAfterQuantity: null,
        currentQuantity: stock.quantity,
        difference: null,
        calculatedReservedQuantity: null,
        reservedDifference: null,
      });
    }

    for (const movement of movements) {
      const key = this.createKey(movement.variantId, movement.warehouseId);

      let record = records.get(key);

      if (!record) {
        record = {
          variantId: movement.variantId,
          warehouseId: movement.warehouseId,
          variant: movement.variant,
          warehouse: movement.warehouse,
          stock: null,
          movements: [],
          issues: [],
          status: 'CONSISTENT',
          movementCount: 0,
          firstMovementBeforeQuantity: null,
          lastMovementAfterQuantity: null,
          currentQuantity: null,
          difference: null,
          calculatedReservedQuantity: null,
          reservedDifference: null,
        };

        records.set(key, record);
      }

      record.movements.push({
        id: movement.id,
        type: movement.type,
        quantity: movement.quantity,
        beforeQuantity: movement.beforeQuantity,
        afterQuantity: movement.afterQuantity,
        referenceType: movement.referenceType,
        createdAt: movement.createdAt,
        deletedAt: movement.deletedAt,
      });
    }

    return Array.from(records.values())
      .map((record) => this.reconcileRecord(record))
      .sort(
        (a, b) => a.variantId - b.variantId || a.warehouseId - b.warehouseId,
      );
  }

  /**
   * Reconciles physical stock, reservation balance and movement history.
   *
   * @param record Initial reconciliation record.
   * @returns Reconciled record with detected issues and primary status.
   */
  private reconcileRecord(record: ReconciliationRecord): ReconciliationRecord {
    const issues = new Set<InventoryReconciliationStatus>();
    const movements = record.movements;

    record.movementCount = movements.length;

    if (!record.stock) {
      issues.add('MISSING_STOCK');
    } else if (record.stock.deletedAt) {
      issues.add('DELETED_STOCK');
    }

    if (movements.length === 0) {
      issues.add('INCOMPLETE_HISTORY');
    } else {
      record.firstMovementBeforeQuantity = movements[0].beforeQuantity;
      record.lastMovementAfterQuantity =
        movements[movements.length - 1].afterQuantity;

      if (movements[0].beforeQuantity !== 0) {
        issues.add('INCOMPLETE_HISTORY');
      }

      for (let index = 0; index < movements.length; index += 1) {
        const movement = movements[index];

        if (movement.deletedAt) {
          issues.add('DELETED_MOVEMENT');
        }

        if (!this.isValidMovement(movement)) {
          issues.add('INVALID_MOVEMENT');
        }

        if (
          index > 0 &&
          movements[index - 1].afterQuantity !== movement.beforeQuantity
        ) {
          issues.add('CHAIN_MISMATCH');
        }
      }
    }

    if (record.stock && movements.length > 0) {
      const lastMovement = movements[movements.length - 1];

      record.difference = record.stock.quantity - lastMovement.afterQuantity;

      if (record.difference !== 0) {
        issues.add('CURRENT_STOCK_MISMATCH');
      }
    }

    this.reconcileReservedQuantity(record, issues);

    record.issues = Array.from(issues);
    record.status = this.getPrimaryStatus(record.issues);

    return record;
  }

  /**
   * Compares the current reserved quantity with the reservation ledger.
   *
   * Reservation history is not treated as conclusive when movement records
   * have been soft-deleted or when no reservation movements exist.
   *
   * @param record Reconciliation record.
   * @param issues Mutable issue collection.
   */
  private reconcileReservedQuantity(
    record: ReconciliationRecord,
    issues: Set<InventoryReconciliationStatus>,
  ): void {
    if (!record.stock) {
      return;
    }

    const movements = record.movements;
    const hasDeletedMovement = movements.some(
      (movement) => movement.deletedAt !== null,
    );

    const hasReservationMovements = movements.some(
      (movement) =>
        movement.type === InventoryMovementType.RESERVE ||
        movement.type === InventoryMovementType.RELEASE,
    );

    if (!hasReservationMovements || hasDeletedMovement) {
      return;
    }

    let reservedBalance = 0;

    for (const movement of movements) {
      if (movement.type === InventoryMovementType.RESERVE) {
        reservedBalance += movement.quantity;
      }

      if (movement.type === InventoryMovementType.RELEASE) {
        reservedBalance -= movement.quantity;
      }

      if (
        movement.type === InventoryMovementType.SALE &&
        movement.referenceType === 'ORDER'
      ) {
        reservedBalance -= movement.quantity;
      }
    }

    record.calculatedReservedQuantity = reservedBalance;
    record.reservedDifference = record.stock.reservedQuantity - reservedBalance;

    if (reservedBalance < 0 || record.reservedDifference !== 0) {
      issues.add('RESERVED_STOCK_MISMATCH');
    }
  }

  /**
   * Validates the arithmetic relationship between a movement's quantities.
   *
   * @param movement Movement to validate.
   * @returns Whether the movement's quantity fields are internally valid.
   */
  private isValidMovement(movement: ReconciliationMovement): boolean {
    const { type, quantity, beforeQuantity, afterQuantity } = movement;

    if (
      !Number.isInteger(quantity) ||
      quantity <= 0 ||
      !Number.isInteger(beforeQuantity) ||
      beforeQuantity < 0 ||
      !Number.isInteger(afterQuantity) ||
      afterQuantity < 0
    ) {
      return false;
    }

    switch (type) {
      case InventoryMovementType.PURCHASE:
      case InventoryMovementType.RETURN:
      case InventoryMovementType.RECEIPT:
        return afterQuantity === beforeQuantity + quantity;

      case InventoryMovementType.SALE:
      case InventoryMovementType.ISSUE:
        return afterQuantity === beforeQuantity - quantity;

      case InventoryMovementType.ADJUSTMENT:
        return (
          afterQuantity !== beforeQuantity &&
          Math.abs(afterQuantity - beforeQuantity) === quantity
        );

      case InventoryMovementType.RESERVE:
      case InventoryMovementType.RELEASE:
        return afterQuantity === beforeQuantity;

      default:
        return false;
    }
  }

  /**
   * Selects the most actionable status when multiple issues are present.
   *
   * @param issues Detected reconciliation issues.
   * @returns Primary reconciliation status.
   */
  private getPrimaryStatus(
    issues: InventoryReconciliationStatus[],
  ): InventoryReconciliationStatus {
    const priority: InventoryReconciliationStatus[] = [
      'INVALID_MOVEMENT',
      'CHAIN_MISMATCH',
      'CURRENT_STOCK_MISMATCH',
      'RESERVED_STOCK_MISMATCH',
      'MISSING_STOCK',
      'DELETED_STOCK',
      'DELETED_MOVEMENT',
      'INCOMPLETE_HISTORY',
    ];

    return priority.find((status) => issues.includes(status)) ?? 'CONSISTENT';
  }

  /**
   * Builds totals for all reconciliation records before status filtering.
   *
   * @param records All reconciled records.
   * @returns Total records and counts grouped by primary status.
   */
  private buildSummary(records: ReconciliationRecord[]) {
    const statuses: InventoryReconciliationStatus[] = [
      'CONSISTENT',
      'CHAIN_MISMATCH',
      'CURRENT_STOCK_MISMATCH',
      'RESERVED_STOCK_MISMATCH',
      'INVALID_MOVEMENT',
      'INCOMPLETE_HISTORY',
      'MISSING_STOCK',
      'DELETED_MOVEMENT',
      'DELETED_STOCK',
    ];

    const byStatus = Object.fromEntries(
      statuses.map((status) => [
        status,
        records.filter((record) => record.status === status).length,
      ]),
    ) as Record<InventoryReconciliationStatus, number>;

    return {
      total: records.length,
      byStatus,
    };
  }

  /**
   * Creates a stable key for a variant and warehouse pair.
   *
   * @param variantId Product variant identifier.
   * @param warehouseId Warehouse identifier.
   * @returns Pair key.
   */
  private createKey(variantId: number, warehouseId: number): string {
    return `${variantId}:${warehouseId}`;
  }

  /**
   * Escapes SQL LIKE wildcard characters in user-provided search text.
   *
   * @param value Search term.
   * @returns Escaped search term.
   */
  private escapeLike(value: string): string {
    return value.replace(/[\\%_]/g, '\\$&');
  }
}
