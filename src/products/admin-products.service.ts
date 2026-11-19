import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { Product } from './entities/product.entity';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { AdminProductsQueryDto } from './dto/admin-products-query.dto';
import { AdminProductsCreateService } from './admin-products/admin-products-create.service';
import { AdminProductsQueryService } from './admin-products/admin-products-query.service';
import { AdminProductsUpdateService } from './admin-products/admin-products-update.service';

/**
 * Coordinates administrative product operations.
 *
 * Creation, querying, and updating are delegated to focused services.
 * Product deletion is handled here as a soft delete so related records
 * and historical data remain available.
 */
@Injectable()
export class AdminProductsService {
  constructor(
    private readonly createService: AdminProductsCreateService,
    private readonly queryService: AdminProductsQueryService,
    private readonly updateService: AdminProductsUpdateService,
    private readonly dataSource: DataSource,
  ) {}

  /**
   * Creates a product with its variants and related data.
   *
   * @param dto Product creation payload.
   * @returns The created product.
   */
  create(dto: CreateProductDto): Promise<Product> {
    return this.createService.create(dto);
  }

  /**
   * Returns a paginated administrative product list.
   *
   * @param query Pagination, search, and filter parameters.
   * @returns The paginated product result.
   */
  findPage(query: AdminProductsQueryDto) {
    return this.queryService.findPage(query);
  }

  /**
   * Returns a product with its administrative relations.
   *
   * @param id Product identifier.
   * @returns The requested product.
   */
  findById(id: number): Promise<Product> {
    return this.queryService.findById(id);
  }

  /**
   * Updates a product and its supplied nested data.
   *
   * @param id Product identifier.
   * @param dto Partial product update payload.
   * @returns The updated product.
   */
  update(id: number, dto: UpdateProductDto): Promise<Product> {
    return this.updateService.update(id, dto);
  }

  /**
   * Soft-deletes a product.
   *
   * The product row is locked inside a transaction before deletion.
   * Related records, inventory movements, price history, and order
   * references are deliberately preserved.
   *
   * @param id Product identifier.
   * @returns The identifier of the deleted product.
   * @throws NotFoundException When the product does not exist or
   * has already been soft-deleted.
   */
  async remove(id: number): Promise<{ id: number; deleted: true }> {
    return this.dataSource.transaction(async (manager) => {
      const productRepository = manager.getRepository(Product);

      const product = await productRepository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!product) {
        throw new NotFoundException(`Product with ID ${id} was not found.`);
      }

      await productRepository.softRemove(product);

      return {
        id: product.id,
        deleted: true,
      };
    });
  }
}
