import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';

import { AdminInventoryMovementsQueryDto } from './dto/admin-inventory-movements-query.dto';
import { InventoryMovement } from './entities/inventory-movement.entity';
import { toInventoryMovementResponse } from './inventory-response.mapper';

/**
 * Provides read-only administrative queries for inventory movement history.
 *
 * This service never changes inventory quantities or creates movement
 * records. Inventory mutations belong to their respective business operations.
 */
@Injectable()
export class InventoryMovementsService {
  constructor(
    @InjectRepository(InventoryMovement)
    private readonly movementRepository: Repository<InventoryMovement>,
  ) {}

  /**
   * Returns a filtered and paginated list of inventory movements.
   *
   * Only the actor's identifier and display-name fields are selected
   * to avoid exposing unrelated user information in the API response.
   *
   * @param query Validated pagination and filter parameters.
   * @returns Movement records with warehouse, variant, product, and actor details.
   */
  async findPage(query: AdminInventoryMovementsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const queryBuilder = this.movementRepository
      .createQueryBuilder('movement')
      .leftJoinAndSelect('movement.warehouse', 'warehouse')
      .leftJoinAndSelect('movement.variant', 'variant')
      .leftJoinAndSelect('variant.product', 'product')
      .leftJoin('movement.performedBy', 'performedBy')
      .addSelect([
        'performedBy.id',
        'performedBy.firstName',
        'performedBy.lastName',
      ]);

    this.applyFilters(queryBuilder, query);

    const [items, total] = await queryBuilder
      .orderBy('movement.createdAt', 'DESC')
      .addOrderBy('movement.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      items: items.map(toInventoryMovementResponse),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Applies optional filters to the movement query.
   *
   * Date-only dateTo values are converted to an exclusive next-day
   * boundary so the complete requested day is included.
   *
   * Search checks both the product name and variant SKU.
   *
   * @param queryBuilder - Inventory movement query builder.
   * @param query - Validated query parameters.
   */
  private applyFilters(
    queryBuilder: SelectQueryBuilder<InventoryMovement>,
    query: AdminInventoryMovementsQueryDto,
  ): void {
    if (query.warehouseId !== undefined) {
      queryBuilder.andWhere('movement.warehouseId = :warehouseId', {
        warehouseId: query.warehouseId,
      });
    }

    if (query.productId !== undefined) {
      queryBuilder.andWhere('variant.productId = :productId', {
        productId: query.productId,
      });
    }

    if (query.variantId !== undefined) {
      queryBuilder.andWhere('movement.variantId = :variantId', {
        variantId: query.variantId,
      });
    }

    if (query.type !== undefined) {
      queryBuilder.andWhere('movement.type = :type', {
        type: query.type,
      });
    }

    if (query.dateFrom) {
      const dateFrom = this.parseDateBoundary(query.dateFrom, false);

      queryBuilder.andWhere('movement.createdAt >= :dateFrom', {
        dateFrom,
      });
    }

    if (query.dateTo) {
      const dateToIsDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(query.dateTo);
      const dateTo = this.parseDateBoundary(query.dateTo, dateToIsDateOnly);

      if (dateToIsDateOnly) {
        queryBuilder.andWhere('movement.createdAt < :dateTo', {
          dateTo,
        });
      } else {
        queryBuilder.andWhere('movement.createdAt <= :dateTo', {
          dateTo,
        });
      }
    }

    if (query.dateFrom && query.dateTo) {
      const from = new Date(query.dateFrom).getTime();
      const to = new Date(query.dateTo).getTime();

      const dateToIsDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(query.dateTo);
      const effectiveTo = dateToIsDateOnly
        ? new Date(`${query.dateTo}T00:00:00.000Z`).getTime() +
          24 * 60 * 60 * 1000
        : to;

      if (from >= effectiveTo) {
        throw new BadRequestException(
          'The dateFrom value must be earlier than the dateTo value.',
        );
      }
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
   * Parses an ISO date or datetime into a database-compatible Date value.
   *
   * @param value - ISO date or datetime string.
   * @param nextDay - Whether to return the next day's midnight.
   * @returns Parsed date boundary.
   */
  private parseDateBoundary(value: string, nextDay: boolean): Date {
    const date = new Date(value);

    if (nextDay) {
      date.setUTCDate(date.getUTCDate() + 1);
    }

    return date;
  }

  /**
   * Escapes SQL LIKE wildcard characters in user-provided search text.
   *
   * @param value - Search term.
   * @returns Escaped search term.
   */
  private escapeLike(value: string): string {
    return value.replace(/[\\%_]/g, '\\$&');
  }
}
