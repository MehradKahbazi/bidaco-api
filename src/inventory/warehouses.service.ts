import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';

import { TransactionService } from '../common/database/transaction.service';
import { CreateWarehouseDto } from './dto/create-warehouse.dto';
import { UpdateWarehouseDto } from './dto/update-warehouse.dto';
import { InventoryMovement } from './entities/inventory-movement.entity';
import { InventoryStock } from './entities/inventory-stock.entity';
import { Warehouse } from './entities/warehouse.entity';
import {
  toWarehouseResponse,
  WarehouseResponse,
} from './warehouse-response.mapper';

/**
 * Implements the business logic for administrative warehouse management.
 *
 * Warehouse updates, deletions, and inventory operations use database
 * transactions and row-level locks to prevent conflicting state changes.
 */
@Injectable()
export class WarehousesService {
  constructor(
    @InjectRepository(Warehouse)
    private readonly warehouseRepository: Repository<Warehouse>,

    private readonly transactionService: TransactionService,
  ) {}

  /**
   * Retrieves all non-deleted warehouses, including inactive warehouses.
   *
   * @returns Approved warehouse response records.
   */
  async findAll(): Promise<WarehouseResponse[]> {
    const warehouses = await this.warehouseRepository.find({
      order: {
        name: 'ASC',
        id: 'ASC',
      },
    });

    return warehouses.map(toWarehouseResponse);
  }

  /**
   * Retrieves one non-deleted warehouse.
   *
   * @param id - Warehouse identifier.
   * @returns Approved warehouse response.
   * @throws NotFoundException When the warehouse does not exist.
   */
  async findOne(id: number): Promise<WarehouseResponse> {
    const warehouse = await this.warehouseRepository.findOne({
      where: { id },
    });

    if (!warehouse) {
      throw new NotFoundException('Warehouse not found.');
    }

    return toWarehouseResponse(warehouse);
  }

  /**
   * Creates a warehouse inside a transaction.
   *
   * The database unique constraint is the final protection against concurrent
   * requests attempting to create the same normalized warehouse code.
   *
   * @param dto - Warehouse creation payload.
   * @returns Approved warehouse response.
   */
  async create(dto: CreateWarehouseDto): Promise<WarehouseResponse> {
    const code = this.normalizeCode(dto.code);

    try {
      return await this.transactionService.run(async (manager) => {
        const repository = manager.getRepository(Warehouse);

        await this.ensureCodeIsAvailable(repository, code);

        const warehouse = repository.create({
          name: dto.name.trim(),
          code,
          active: dto.active ?? true,
        });

        const savedWarehouse = await repository.save(warehouse);

        return toWarehouseResponse(savedWarehouse);
      });
    } catch (error) {
      this.rethrowDuplicateCode(error);
    }
  }

  /**
   * Updates a warehouse while holding a pessimistic write lock.
   *
   * The same warehouse row is locked by inventory operations before they
   * modify stock, preventing an activation-state change during stock updates.
   *
   * @param id - Warehouse identifier.
   * @param dto - Partial warehouse update payload.
   * @returns Approved warehouse response.
   */
  async update(
    id: number,
    dto: UpdateWarehouseDto,
  ): Promise<WarehouseResponse> {
    try {
      return await this.transactionService.run(async (manager) => {
        const repository = manager.getRepository(Warehouse);

        const warehouse = await repository
          .createQueryBuilder('warehouse')
          .where('warehouse.id = :id', { id })
          .setLock('pessimistic_write')
          .getOne();

        if (!warehouse) {
          throw new NotFoundException('Warehouse not found.');
        }

        if (dto.code !== undefined) {
          const code = this.normalizeCode(dto.code);

          if (code !== warehouse.code) {
            await this.ensureCodeIsAvailable(repository, code, id);
          }

          warehouse.code = code;
        }

        if (dto.name !== undefined) {
          warehouse.name = dto.name.trim();
        }

        if (dto.active !== undefined) {
          warehouse.active = dto.active;
        }

        const savedWarehouse = await repository.save(warehouse);

        return toWarehouseResponse(savedWarehouse);
      });
    } catch (error) {
      this.rethrowDuplicateCode(error);
    }
  }

  /**
   * Soft-deletes a warehouse only when no stock or movement history exists.
   *
   * The warehouse row is locked before checking references. Inventory
   * operations must acquire the same lock before creating stock or movements.
   */
  async remove(id: number): Promise<{ id: number; deleted: true }> {
    return this.transactionService.run(async (manager) => {
      const warehouseRepository = manager.getRepository(Warehouse);

      const warehouse = await warehouseRepository
        .createQueryBuilder('warehouse')
        .where('warehouse.id = :id', { id })
        .setLock('pessimistic_write')
        .getOne();

      if (!warehouse) {
        throw new NotFoundException('Warehouse not found.');
      }

      const stockRepository = manager.getRepository(InventoryStock);
      const movementRepository = manager.getRepository(InventoryMovement);

      // Keep these checks sequential on the transaction's database connection.
      const stockCount = await stockRepository.count({
        where: { warehouse: { id } },
      });

      const movementCount = await movementRepository.count({
        where: { warehouseId: id },
      });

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
   * Normalizes a warehouse code before persistence and comparison.
   */
  private normalizeCode(code: string): string {
    return code.trim().toUpperCase();
  }

  /**
   * Checks whether a normalized warehouse code is available.
   *
   * Soft-deleted records are included because the database unique constraint
   * continues to reserve their codes.
   */
  private async ensureCodeIsAvailable(
    repository: Repository<Warehouse>,
    code: string,
    excludedId?: number,
  ): Promise<void> {
    const query = repository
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

  /**
   * Maps database duplicate-key errors to an HTTP conflict response.
   */
  private rethrowDuplicateCode(error: unknown): never {
    if (error instanceof QueryFailedError) {
      const driverError = error.driverError as {
        code?: string;
        errno?: number;
      };

      if (
        driverError.code === 'ER_DUP_ENTRY' ||
        driverError.errno === 1062 ||
        driverError.code === '23505'
      ) {
        throw new ConflictException(
          'A warehouse with this code already exists.',
        );
      }
    }

    throw error;
  }
}
