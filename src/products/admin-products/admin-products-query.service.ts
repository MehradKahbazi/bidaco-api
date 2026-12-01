import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository, SelectQueryBuilder } from 'typeorm';

import { Product } from '../entities/product.entity';
import { ProductVariant } from '../entities/product-variant.entity';
import { AdminProductsQueryDto } from '../dto/admin-products-query.dto';

/**
 * Provides read operations for the admin product management API.
 *
 * This service supports paginated product listing, text and identifier
 * search, filtering, and retrieving a product with its administrative
 * relations.
 *
 * Public product queries are handled separately by ProductsService.
 */
@Injectable()
export class AdminProductsQueryService {
  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
  ) {}

  /**
   * Returns a paginated list of products for the admin panel.
   *
   * Search is performed against product ID, name, slug, and variant SKU.
   * Products are ordered by creation date, newest first.
   *
   * @param query Pagination, search, and filter parameters.
   * @returns Product records and pagination metadata.
   */
  async findPage(query: AdminProductsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const queryBuilder = this.productRepository
      .createQueryBuilder('product')
      .leftJoinAndSelect('product.primaryCategory', 'primaryCategory')
      .leftJoinAndSelect('product.brand', 'brand')
      .leftJoinAndSelect('product.categories', 'categories')
      .leftJoinAndSelect('product.variants', 'variants')
      .leftJoinAndSelect('variants.attributeValues', 'variantAttributeValues')
      .leftJoinAndSelect(
        'variantAttributeValues.attributeValue',
        'variantAttributeValue',
      )
      .leftJoinAndSelect('variantAttributeValue.attribute', 'variantAttribute')
      .leftJoinAndSelect('variants.stocks', 'stocks')
      .leftJoinAndSelect('stocks.warehouse', 'warehouses')
      .leftJoinAndSelect('product.media', 'productMedia')
      .leftJoinAndSelect('productMedia.media', 'media')
      .leftJoinAndSelect('product.specifications', 'specifications')
      .leftJoinAndSelect('specifications.attribute', 'specificationAttribute')
      .leftJoinAndSelect(
        'specifications.attributeValue',
        'specificationAttributeValue',
      )
      .leftJoinAndSelect(
        'specifications.attributeValues',
        'specificationAttributeValues',
      )
      .leftJoinAndSelect(
        'specificationAttributeValues.attribute',
        'specificationAttributeValueAttribute',
      );

    this.applyFilters(queryBuilder, query);

    const [items, total] = await queryBuilder
      .orderBy('product.createdAt', 'DESC')
      .addOrderBy('variants.sortOrder', 'ASC')
      .addOrderBy('productMedia.sortOrder', 'ASC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Finds a product by its identifier with detailed administrative relations.
   *
   * The returned data includes variant price history and inventory movements,
   * which are useful when inspecting a product in the admin panel.
   *
   * @param id Product identifier.
   * @returns The product and its related administrative records.
   * @throws NotFoundException When the product does not exist or is deleted.
   */
  async findById(id: number): Promise<Product> {
    const product = await this.productRepository.findOne({
      where: { id },
      relations: {
        primaryCategory: true,
        brand: true,
        categories: true,
        variants: {
          attributeValues: {
            attributeValue: {
              attribute: true,
            },
          },
          stocks: {
            warehouse: true,
          },
          movements: true,
          priceHistory: true,
        },
        media: {
          media: true,
        },
        specifications: {
          attribute: true,
          attributeValue: true,
          attributeValues: {
            attribute: true,
          },
        },
      },
      order: {
        variants: {
          sortOrder: 'ASC',
          priceHistory: {
            createdAt: 'DESC',
          },
        },
        media: {
          sortOrder: 'ASC',
        },
      },
    });

    if (!product) {
      throw new NotFoundException('Product was not found.');
    }

    return product;
  }

  /**
   * Applies optional search and filter conditions to a product query.
   *
   * Search matches product ID when the input is a valid numeric identifier.
   * It also searches product name, slug, and variant SKU.
   *
   * When hasActiveVariant is true, only products with at least one active
   * variant are returned. When false, products without active variants
   * are returned.
   *
   * @param queryBuilder Product query builder.
   * @param query Admin listing filters.
   */
  private applyFilters(
    queryBuilder: SelectQueryBuilder<Product>,
    query: AdminProductsQueryDto,
  ): void {
    if (query.status !== undefined) {
      queryBuilder.andWhere('product.status = :status', {
        status: query.status,
      });
    }

    if (query.featured !== undefined) {
      queryBuilder.andWhere('product.featured = :featured', {
        featured: query.featured,
      });
    }

    if (query.search?.trim()) {
      const searchTerm = query.search.trim();
      const escapedSearch = `%${this.escapeLike(searchTerm)}%`;
      const numericId = /^\d+$/.test(searchTerm) ? Number(searchTerm) : null;

      queryBuilder.andWhere(
        new Brackets((searchBuilder) => {
          if (
            numericId !== null &&
            Number.isSafeInteger(numericId) &&
            numericId > 0
          ) {
            searchBuilder.where('product.id = :searchId', {
              searchId: numericId,
            });
          }

          const textSearch = `
            product.name LIKE :search ESCAPE '\\\\'
            OR product.slug LIKE :search ESCAPE '\\\\'
            OR EXISTS (
              SELECT 1
              FROM product_variants searchVariant
              WHERE searchVariant.product_id = product.id
                AND searchVariant.sku LIKE :search ESCAPE '\\\\'
                AND searchVariant.deleted_at IS NULL
            )
          `;

          if (
            numericId !== null &&
            Number.isSafeInteger(numericId) &&
            numericId > 0
          ) {
            searchBuilder.orWhere(`(${textSearch})`, {
              search: escapedSearch,
            });
          } else {
            searchBuilder.where(`(${textSearch})`, {
              search: escapedSearch,
            });
          }
        }),
      );
    }

    if (query.hasActiveVariant !== undefined) {
      const activeVariantQuery = queryBuilder
        .subQuery()
        .select('1')
        .from(ProductVariant, 'activeVariant')
        .where('activeVariant.product_id = product.id')
        .andWhere('activeVariant.active = :activeVariantStatus')
        .andWhere('activeVariant.deleted_at IS NULL')
        .getQuery();

      if (query.hasActiveVariant) {
        queryBuilder.andWhere(`EXISTS ${activeVariantQuery}`, {
          activeVariantStatus: true,
        });
      } else {
        queryBuilder.andWhere(`NOT EXISTS ${activeVariantQuery}`, {
          activeVariantStatus: true,
        });
      }
    }
  }

  /**
   * Escapes SQL LIKE wildcard characters in user-provided search text.
   *
   * This ensures that percent and underscore characters are treated as
   * literal characters rather than search wildcards.
   *
   * @param value Search text.
   * @returns Escaped search text.
   */
  private escapeLike(value: string): string {
    return value.replace(/[\\%_]/g, '\\$&');
  }
}
