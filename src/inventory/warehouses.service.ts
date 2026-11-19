import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { TransactionService } from '../common/database/transaction.service';
import { CreateWarehouseDto } from './dto/create-warehouse.dto';
import { UpdateWarehouseDto } from './dto/update-warehouse.dto';
import { InventoryMovement } from './entities/inventory-movement.entity';
import { InventoryStock } from './entities/inventory-stock.entity';
import { Warehouse } from './entities/warehouse.entity';

/**
 * Implements the business logic for administrative warehouse management.
 *
 * This service is responsible for creating, retrieving, updating, and
 * deleting warehouse records.
 *
 * Warehouse management is intentionally separated from product management.
 * Products and their variants are not directly assigned to a warehouse.
 * Instead, inventory quantities are maintained through InventoryStock
 * records that associate a product variant with a warehouse.
 *
 * The service enforces the following business rules:
 *
 * - Warehouse codes must be unique.
 * - Warehouse codes are normalized to uppercase before persistence.
 * - Deleted warehouses are excluded from normal repository queries.
 * - Soft-deleted warehouse codes remain reserved because the database
 *   unique constraint also applies to soft-deleted rows.
 * - A warehouse cannot be deleted while inventory stock records reference it.
 * - A warehouse cannot be deleted while inventory movement records reference it.
 * - Warehouses with existing inventory history should be deactivated instead
 *   of deleted.
 *
 * TransactionService is used for operations that need transactional
 * consistency, particularly warehouse creation and deletion.
 */
@Injectable()
export class WarehousesService {
  /**
   * Creates an instance of the warehouse management service.
   *
   * @param warehouseRepository Repository used to query and persist warehouse records.
   * @param inventoryStockRepository Repository used to inspect stock records associated with warehouses.
   * @param inventoryMovementRepository Repository used to inspect inventory movement history.
   * @param transactionService Application-level service used to execute database transactions.
   */
  constructor(
    @InjectRepository(Warehouse)
    private readonly warehouseRepository: Repository<Warehouse>,

    @InjectRepository(InventoryStock)
    private readonly inventoryStockRepository: Repository<InventoryStock>,

    @InjectRepository(InventoryMovement)
    private readonly inventoryMovementRepository: Repository<InventoryMovement>,

    private readonly transactionService: TransactionService,
  ) {}

  /**
   * Retrieves all warehouses that have not been soft-deleted.
   *
   * The default TypeORM soft-delete scope is applied, so records with a
   * non-null deletedAt value are excluded.
   *
   * Results are ordered alphabetically by warehouse name. The database
   * identifier is used as a secondary ordering field to provide stable
   * ordering when multiple warehouses have the same name.
   *
   * Both active and inactive warehouses are included. Callers can use
   * the active property to distinguish warehouses available for new
   * inventory operations.
   *
   * @returns A list of non-deleted warehouse entities.
   */
  async findAll(): Promise<Warehouse[]> {
    return this.warehouseRepository.find({
      order: {
        name: 'ASC',
        id: 'ASC',
      },
    });
  }

  /**
   * Retrieves a single warehouse by its database identifier.
   *
   * Soft-deleted warehouses are excluded by the default TypeORM query scope.
   *
   * @param id Unique database identifier of the warehouse.
   * @returns The matching warehouse entity.
   * @throws NotFoundException If no non-deleted warehouse exists with the given identifier.
   */
  async findOne(id: number): Promise<Warehouse> {
    const warehouse = await this.warehouseRepository.findOne({
      where: { id },
    });

    if (!warehouse) {
      throw new NotFoundException('Warehouse not found.');
    }

    return warehouse;
  }

  /**
   * Creates a new warehouse.
   *
   * Before persistence, the warehouse code is normalized by removing
   * surrounding whitespace and converting all characters to uppercase.
   * The normalized code is then checked against existing records, including
   * soft-deleted warehouses, to prevent reuse of a code that is still
   * protected by the database unique constraint.
   *
   * The warehouse name is trimmed before saving.
   *
   * If the active property is omitted, the new warehouse is created as active.
   *
   * The insert operation is executed inside a database transaction.
   *
   * @param dto Validated warehouse creation data.
   * @returns The newly created warehouse entity.
   * @throws ConflictException If another warehouse already uses the normalized code.
   */
  async create(dto: CreateWarehouseDto): Promise<Warehouse> {
    const code = this.normalizeCode(dto.code);

    await this.ensureCodeIsAvailable(code);

    return this.transactionService.run(async (manager) => {
      const repository = manager.getRepository(Warehouse);

      const warehouse = repository.create({
        name: dto.name.trim(),
        code,
        active: dto.active ?? true,
      });

      return repository.save(warehouse);
    });
  }

  /**
   * Updates an existing warehouse using the supplied partial update data.
   *
   * The warehouse is first retrieved to ensure that it exists and has not
   * been soft-deleted.
   *
   * Only properties explicitly provided in the DTO are modified:
   *
   * - name: trimmed before assignment.
   * - code: normalized and checked for uniqueness when changed.
   * - active: updated without changing existing stock or movement records.
   *
   * The existing warehouse code is excluded from the uniqueness check,
   * allowing the caller to submit the current code without triggering
   * a conflict.
   *
   * @param id Database identifier of the warehouse to update.
   * @param dto Validated partial update data.
   * @returns The updated warehouse entity.
   * @throws NotFoundException If the warehouse does not exist or has been soft-deleted.
   * @throws ConflictException If the requested normalized code belongs to another warehouse.
   */
  async update(id: number, dto: UpdateWarehouseDto): Promise<Warehouse> {
    const warehouse = await this.findOne(id);

    if (dto.code !== undefined) {
      const code = this.normalizeCode(dto.code);

      if (code !== warehouse.code) {
        await this.ensureCodeIsAvailable(code, id);
      }

      warehouse.code = code;
    }

    if (dto.name !== undefined) {
      warehouse.name = dto.name.trim();
    }

    if (dto.active !== undefined) {
      warehouse.active = dto.active;
    }

    return this.warehouseRepository.save(warehouse);
  }

  /**
   * Soft-deletes a warehouse if it is not referenced by inventory records.
   *
   * A warehouse is considered in use if at least one InventoryStock record
   * or InventoryMovement record references it.
   *
   * Both checks are performed inside the transaction used for deletion.
   * If either type of record exists, deletion is rejected and the warehouse
   * remains unchanged.
   *
   * This restriction preserves inventory consistency and historical
   * traceability. Warehouses that are no longer operational but still have
   * inventory records or movement history should be deactivated instead.
   *
   * When deletion is allowed, TypeORM's softDelete operation sets the
   * deletedAt column instead of physically removing the database row.
   *
   * @param id Database identifier of the warehouse to delete.
   * @returns An object containing the deleted warehouse identifier and deletion status.
   * @throws NotFoundException If the warehouse does not exist or has already been soft-deleted.
   * @throws ConflictException If any stock or movement record references the warehouse.
   */
  async remove(id: number): Promise<{ id: number; deleted: true }> {
    await this.findOne(id);

    return this.transactionService.run(async (manager) => {
      const stockRepository = manager.getRepository(InventoryStock);
      const movementRepository = manager.getRepository(InventoryMovement);
      const warehouseRepository = manager.getRepository(Warehouse);

      const [stockCount, movementCount] = await Promise.all([
        stockRepository.count({
          where: { warehouse: { id } },
        }),
        movementRepository.count({
          where: { warehouseId: id },
        }),
      ]);

      if (stockCount > 0 || movementCount > 0) {
        throw new ConflictException(
          'A warehouse with stock or movement history cannot be deleted. Deactivate it instead.',
        );
      }

      await warehouseRepository.softDelete(id);

      return {
        id,
        deleted: true,
      };
    });
  }

  /**
   * Normalizes a warehouse business code before persistence and comparison.
   *
   * Trimming prevents visually identical codes from being stored with
   * different surrounding whitespace. Uppercase normalization ensures
   * that code comparisons follow a consistent case convention.
   *
   * @param code Raw warehouse code supplied by the caller.
   * @returns The trimmed uppercase warehouse code.
   */
  private normalizeCode(code: string): string {
    return code.trim().toUpperCase();
  }

  /**
   * Checks whether a normalized warehouse code is available for use.
   *
   * The query explicitly includes soft-deleted records. This is necessary
   * because the warehouse code has a database-level unique constraint,
   * which continues to apply after soft deletion.
   *
   * When excludedId is provided, the warehouse with that identifier is
   * excluded from the result. This supports updates that retain the
   * warehouse's existing code.
   *
   * @param code Normalized warehouse code to check.
   * @param excludedId Optional warehouse identifier to exclude from the uniqueness check.
   * @throws ConflictException If another warehouse already owns the supplied code.
   */
  private async ensureCodeIsAvailable(
    code: string,
    excludedId?: number,
  ): Promise<void> {
    const query = this.warehouseRepository
      .createQueryBuilder('warehouse')
      .withDeleted()
      .where('warehouse.code = :code', { code });

    if (excludedId !== undefined) {
      query.andWhere('warehouse.id != :excludedId', { excludedId });
    }

    const existing = await query.getOne();

    if (existing) {
      throw new ConflictException('A warehouse with this code already exists.');
    }
  }
}
