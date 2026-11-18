import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository, SelectQueryBuilder } from 'typeorm';

import { Product } from './entities/product.entity';
import { ProductStatus } from './enums/product-status.enum';
import { ProductsQueryDto } from './dto/products-query.dto';

/**
 * Provides public product listing and retrieval operations.
 *
 * Only active products are exposed. Inventory availability is calculated
 * from active variants and their stock in active warehouses.
 */
@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
  ) {}

  /**
   * Creates the base query for publicly visible products.
   *
   * TypeORM excludes soft-deleted products by default.
   *
   * @returns Query builder restricted to active products.
   */
  private createPublicQuery(): SelectQueryBuilder<Product> {
    return this.productRepository
      .createQueryBuilder('product')
      .where('product.status = :status', {
        status: ProductStatus.ACTIVE,
      });
  }

  /**
   * Adds an inventory availability condition to a product query.
   *
   * A product is available when at least one active variant has a positive
   * available quantity in an active warehouse.
   *
   * The EXISTS subquery prevents duplicate product rows.
   *
   * @param query Product query builder.
   * @param enabled Whether the in-stock filter is enabled.
   */
  private applyStockFilter(
    query: SelectQueryBuilder<Product>,
    enabled: boolean,
  ): void {
    if (!enabled) {
      return;
    }

    query.andWhere(
      `EXISTS (
        SELECT 1
        FROM product_variants variant
        INNER JOIN inventory_stocks stock
          ON stock.variant_id = variant.id
        INNER JOIN warehouses warehouse
          ON warehouse.id = stock.warehouse_id
        WHERE variant.product_id = product.id
          AND variant.active = 1
          AND warehouse.active = 1
          AND (stock.quantity - stock.reserved_quantity) > 0
          AND variant.deleted_at IS NULL
          AND stock.deleted_at IS NULL
          AND warehouse.deleted_at IS NULL
      )`,
    );
  }

  /**
   * Returns a page of products matching the supplied filters.
   *
   * The first query selects distinct product IDs and counts matching
   * products. A second query loads relations only for the current page.
   * This avoids pagination errors caused by joining one-to-many relations.
   *
   * @param filters Pagination and inventory filters.
   * @param options Optional featured or category constraints.
   * @returns Product items and pagination metadata.
   */
  private async findProductPage(
    filters: ProductsQueryDto,
    options?: {
      featured?: boolean;
      categorySlug?: string;
    },
  ) {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;

    const query = this.createPublicQuery();

    if (options?.featured !== undefined) {
      query.andWhere('product.featured = :featured', {
        featured: options.featured,
      });
    }

    if (options?.categorySlug) {
      query.innerJoin(
        'product.categories',
        'category',
        `category.slug = :categorySlug
         AND category.active = :categoryActive`,
        {
          categorySlug: options.categorySlug,
          categoryActive: true,
        },
      );
    }

    this.applyStockFilter(query, filters.inStock);

    const total = await query.getCount();

    const idRows = await query
      .select('product.id', 'id')
      .distinct(true)
      .orderBy('product.createdAt', 'DESC')
      .addOrderBy('product.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getRawMany<{ id: number }>();

    const ids = idRows.map((row) => Number(row.id));

    if (ids.length === 0) {
      return {
        items: [],
        meta: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    }

    const products = await this.productRepository.find({
      where: {
        id: In(ids),
        status: ProductStatus.ACTIVE,
      },
      relations: {
        primaryCategory: true,
        brand: true,
        media: {
          media: true,
        },
        variants: {
          stocks: {
            warehouse: true,
          },
        },
      },
    });

    const productById = new Map(
      products.map((product) => [product.id, product]),
    );

    const orderedProducts = ids
      .map((id) => productById.get(id))
      .filter((product): product is Product => Boolean(product));

    return {
      items: orderedProducts.map((product) => this.mapProduct(product)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Returns all active products using pagination.
   *
   * Out-of-stock products are included unless inStock is true.
   *
   * @param filters Pagination and inventory filters.
   * @returns Paginated public products.
   */
  async findAll(filters: ProductsQueryDto) {
    return this.findProductPage(filters);
  }

  /**
   * Returns featured active products using pagination.
   *
   * @param filters Pagination and inventory filters.
   * @returns Paginated featured products.
   */
  async findFeatured(filters: ProductsQueryDto) {
    return this.findProductPage(filters, {
      featured: true,
    });
  }

  /**
   * Returns active products assigned to an active category.
   *
   * Products are matched through the many-to-many categories relation,
   * not only through their primary category.
   *
   * @param slug Category slug.
   * @param filters Pagination and inventory filters.
   * @returns Paginated products belonging to the category.
   */
  async findByCategory(slug: string, filters: ProductsQueryDto) {
    return this.findProductPage(filters, {
      categorySlug: slug,
    });
  }

  /**
   * Returns one active product by its slug.
   *
   * @param slug Product slug.
   * @returns Public product details.
   * @throws NotFoundException When the product does not exist or is inactive.
   */
  async findBySlug(slug: string) {
    const product = await this.productRepository.findOne({
      where: {
        slug,
        status: ProductStatus.ACTIVE,
      },
      relations: {
        primaryCategory: true,
        brand: true,
        media: {
          media: true,
        },
        variants: {
          stocks: {
            warehouse: true,
          },
        },
      },
    });

    if (!product) {
      throw new NotFoundException('محصول مورد نظر پیدا نشد.');
    }

    return this.mapProduct(product, true);
  }

  /**
   * Converts a product entity into its public API representation.
   *
   * The displayed price is the lowest price among active variants.
   * The comparison price belongs to the same selected variant.
   *
   * Available stock is calculated by summing quantity minus reserved
   * quantity across active warehouses for each active variant.
   *
   * @param product Loaded product entity.
   * @param includeDescription Whether to include the full description.
   * @returns A plain object suitable for public API responses.
   */
  private mapProduct(product: Product, includeDescription = false) {
    const activeVariants = (product.variants ?? [])
      .filter((variant) => variant.active)
      .sort((a, b) => {
        const priceDifference = Number(a.price) - Number(b.price);

        if (priceDifference !== 0) {
          return priceDifference;
        }

        if (a.isDefault !== b.isDefault) {
          return a.isDefault ? -1 : 1;
        }

        return (
          (a.sortOrder ?? Number.MAX_SAFE_INTEGER) -
          (b.sortOrder ?? Number.MAX_SAFE_INTEGER)
        );
      });

    const selectedVariant = activeVariants[0] ?? null;

    const availableQuantity = activeVariants.reduce((productTotal, variant) => {
      const variantAvailable = (variant.stocks ?? []).reduce(
        (stockTotal, stock) => {
          if (!stock.warehouse?.active) {
            return stockTotal;
          }

          return (
            stockTotal + Math.max(0, stock.quantity - stock.reservedQuantity)
          );
        },
        0,
      );

      return productTotal + variantAvailable;
    }, 0);

    const mediaItems = [...(product.media ?? [])].sort((a, b) => {
      if (a.isPrimary !== b.isPrimary) {
        return a.isPrimary ? -1 : 1;
      }

      return a.sortOrder - b.sortOrder;
    });

    const images = mediaItems
      .filter((item) => item.media)
      .map((item) => ({
        id: item.media.id,
        path: item.media.path,
        alt: item.alt,
        isPrimary: item.isPrimary,
        sortOrder: item.sortOrder,
      }));

    const activeBrand =
      product.brand?.active === true
        ? {
            id: product.brand.id,
            name: product.brand.name,
            slug: product.brand.slug,
            logo: product.brand.logo,
          }
        : null;

    const activeCategory =
      product.primaryCategory?.active === true
        ? {
            id: product.primaryCategory.id,
            name: product.primaryCategory.name,
            slug: product.primaryCategory.slug,
          }
        : null;

    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      shortDescription: product.shortDescription,
      ...(includeDescription ? { description: product.description } : {}),
      featured: product.featured,
      averageRating: Number(product.averageRating),
      reviewCount: product.reviewCount,
      price: selectedVariant?.price ?? null,
      comparePrice: selectedVariant?.comparePrice ?? null,
      inStock: availableQuantity > 0,
      availableQuantity,
      brand: activeBrand,
      category: activeCategory,
      image: images[0] ?? null,
      images,
    };
  }
}
