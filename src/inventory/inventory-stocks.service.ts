import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';

import { AdminInventoryStocksQueryDto } from './dto/admin-inventory-stocks-query.dto';
import { InventoryStock } from './entities/inventory-stock.entity';

/**
 * Provides read-only administrative queries for current inventory balances.
 *
 * InventoryStock is the source of current stock state. This service does
 * not modify stock quantities or create inventory movements.
 */
@Injectable()
export class InventoryStocksService {
  constructor(
    @InjectRepository(InventoryStock)
    private readonly stockRepository: Repository<InventoryStock>,
  ) {}

  /**
   * Returns filtered and paginated stock balances.
   *
   * The summary includes all records matching the filters, not only
   * the records displayed on the current page.
   *
   * @param query - Validated filters and pagination parameters.
   * @returns Paginated stock records and aggregate quantity totals.
   */
  async findPage(query: AdminInventoryStocksQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const queryBuilder = this.createFilteredQuery(query);

    const summary = await queryBuilder
      .clone()
      .select('COALESCE(SUM(stock.quantity), 0)', 'totalQuantity')
      .addSelect('COALESCE(SUM(stock.reservedQuantity), 0)', 'reservedQuantity')
      .addSelect(
        'COALESCE(SUM(stock.quantity - stock.reservedQuantity), 0)',
        'availableQuantity',
      )
      .getRawOne<{
        totalQuantity: string | number;
        reservedQuantity: string | number;
        availableQuantity: string | number;
      }>();

    const [stocks, total] = await queryBuilder
      .orderBy('product.name', 'ASC')
      .addOrderBy('variant.sku', 'ASC')
      .addOrderBy('warehouse.name', 'ASC')
      .addOrderBy('stock.id', 'ASC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      items: stocks.map((stock) => ({
        id: stock.id,
        quantity: stock.quantity,
        reservedQuantity: stock.reservedQuantity,
        availableQuantity: stock.quantity - stock.reservedQuantity,
        createdAt: stock.createdAt,
        updatedAt: stock.updatedAt,
        variant: stock.variant,
        warehouse: stock.warehouse,
      })),
      summary: {
        totalQuantity: Number(summary?.totalQuantity ?? 0),
        reservedQuantity: Number(summary?.reservedQuantity ?? 0),
        availableQuantity: Number(summary?.availableQuantity ?? 0),
      },
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Creates the base stock query and applies optional filters.
   *
   * @param query - Validated stock query parameters.
   * @returns Filtered inventory stock query builder.
   */
  private createFilteredQuery(
    query: AdminInventoryStocksQueryDto,
  ): SelectQueryBuilder<InventoryStock> {
    const queryBuilder = this.stockRepository
      .createQueryBuilder('stock')
      .leftJoinAndSelect('stock.variant', 'variant')
      .leftJoin('variant.product', 'product')
      .addSelect(['product.id', 'product.name', 'product.slug'])
      .leftJoinAndSelect('stock.warehouse', 'warehouse');

    if (query.warehouseId !== undefined) {
      queryBuilder.andWhere('warehouse.id = :warehouseId', {
        warehouseId: query.warehouseId,
      });
    }

    if (query.productId !== undefined) {
      queryBuilder.andWhere('variant.productId = :productId', {
        productId: query.productId,
      });
    }

    if (query.variantId !== undefined) {
      queryBuilder.andWhere('variant.id = :variantId', {
        variantId: query.variantId,
      });
    }

    if (query.search) {
      const search = `%${this.escapeLike(query.search)}%`;

      queryBuilder.andWhere("variant.sku LIKE :search ESCAPE '\\\\'", {
        search,
      });
    }

    return queryBuilder;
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
