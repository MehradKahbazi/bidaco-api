import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository, SelectQueryBuilder } from 'typeorm';

import { Product } from './entities/product.entity';
import { ProductStatus } from './enums/product-status.enum';
import { ProductsQueryDto } from './dto/products-query.dto';

/**
 * Optional constraints applied to public product listings.
 */
type ProductPageOptions = {
  /** Restricts the result to featured or non-featured products. */
  featured?: boolean;
  /** Restricts the result to products assigned to this category slug. */
  categorySlug?: string;
};

/**
 * Provides public product listing, searching, filtering,
 * sorting, pagination and retrieval operations.
 *
 * Only active products are exposed.
 * Inventory availability is calculated from active variants
 * and their stock in active warehouses.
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
   * Builds a SQL subquery that returns the lowest price
   * among active, non-deleted variants of the current product.
   *
   * The expression is correlated with the outer product query.
   *
   * @returns SQL expression for the minimum active variant price.
   */
  private getMinimumVariantPriceExpression(): string {
    return `(
      SELECT MIN(variant.price)
      FROM product_variants variant
      WHERE variant.product_id = product.id
        AND variant.active = 1
        AND variant.deleted_at IS NULL
    )`;
  }

  /**
   * Adds a search condition to the product query.
   *
   * The search phrase is matched against the product name,
   * short description and full description.
   *
   * Parameter binding is used to prevent SQL injection.
   *
   * @param query Product query builder.
   * @param searchTerm Search phrase.
   */
  private applySearchFilter(
    query: SelectQueryBuilder<Product>,
    searchTerm?: string,
  ): void {
    const normalizedSearch = searchTerm?.trim();

    if (!normalizedSearch) {
      return;
    }

    query.andWhere(
      `(
        product.name LIKE :searchTerm
        OR product.shortDescription LIKE :searchTerm
        OR product.description LIKE :searchTerm
      )`,
      {
        searchTerm: `%${normalizedSearch}%`,
      },
    );
  }

  /**
   * Adds minimum and maximum price conditions to the product query.
   *
   * Price conditions are evaluated against the lowest price
   * among active product variants.
   *
   * Products without an active variant price are excluded
   * when either price boundary is provided.
   *
   * @param query Product query builder.
   * @param filters Product query filters.
   */
  private applyPriceFilter(
    query: SelectQueryBuilder<Product>,
    filters: ProductsQueryDto,
  ): void {
    const { minPrice, maxPrice } = filters;

    if (minPrice === undefined && maxPrice === undefined) {
      return;
    }

    const minimumPriceExpression = this.getMinimumVariantPriceExpression();

    if (minPrice !== undefined) {
      query.andWhere(`${minimumPriceExpression} >= :minPrice`, { minPrice });
    }

    if (maxPrice !== undefined) {
      query.andWhere(`${minimumPriceExpression} <= :maxPrice`, { maxPrice });
    }
  }

  /**
   * Adds an inventory availability condition to a product query.
   *
   * A product is available when at least one active variant has
   * a positive available quantity in an active warehouse.
   *
   * The EXISTS subquery prevents duplicate product rows.
   *
   * @param query Product query builder.
   * @param enabled Whether the stock filter is enabled.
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
   * Validates price boundaries before executing the database query.
   *
   * @param filters Product query filters.
   * @throws BadRequestException When the minimum price exceeds the maximum.
   */
  private validatePriceRange(filters: ProductsQueryDto): void {
    const { minPrice, maxPrice } = filters;

    if (
      minPrice !== undefined &&
      maxPrice !== undefined &&
      minPrice > maxPrice
    ) {
      throw new BadRequestException(
        'حداقل قیمت نمی‌تواند بیشتر از حداکثر قیمت باشد.',
      );
    }
  }

  /**
   * Applies the requested product sorting to the query.
   *
   * A stable secondary order is applied in every case
   * to keep pagination deterministic.
   *
   * @param query Product query builder.
   * @param filters Product query filters.
   */
  private applySorting(
    query: SelectQueryBuilder<Product>,
    filters: ProductsQueryDto,
  ): void {
    const sort = filters.sort ?? 'newest';

    switch (sort) {
      case 'popular':
        query
          .orderBy('product.featured', 'DESC')
          .addOrderBy('product.reviewCount', 'DESC')
          .addOrderBy('product.averageRating', 'DESC')
          .addOrderBy('product.createdAt', 'DESC');
        break;

      case 'rating':
        query
          .orderBy('product.averageRating', 'DESC')
          .addOrderBy('product.reviewCount', 'DESC')
          .addOrderBy('product.createdAt', 'DESC');
        break;

      case 'price-asc': {
        const priceExpression = this.getMinimumVariantPriceExpression();

        query
          .orderBy(
            `CASE WHEN ${priceExpression} IS NULL THEN 1 ELSE 0 END`,
            'ASC',
          )
          .addOrderBy(priceExpression, 'ASC')
          .addOrderBy('product.createdAt', 'DESC');
        break;
      }

      case 'price-desc': {
        const priceExpression = this.getMinimumVariantPriceExpression();

        query
          .orderBy(
            `CASE WHEN ${priceExpression} IS NULL THEN 1 ELSE 0 END`,
            'ASC',
          )
          .addOrderBy(priceExpression, 'DESC')
          .addOrderBy('product.createdAt', 'DESC');
        break;
      }

      case 'newest':
      default:
        query.orderBy('product.createdAt', 'DESC');
        break;
    }

    query.addOrderBy('product.id', 'DESC');
  }

  /**
   * Returns a page of products matching the supplied filters.
   *
   * The first query selects distinct product IDs and counts matching
   * products. A second query loads relations only for the current page.
   *
   * This avoids pagination errors caused by joining one-to-many relations.
   *
   * Search, price, stock, featured and category constraints are applied
   * before counting and pagination.
   *
   * @param filters Pagination, search and filtering parameters.
   * @param options Optional featured or category constraints.
   * @returns Product items and pagination metadata.
   */
  private async findProductPage(
    filters: ProductsQueryDto,
    options?: ProductPageOptions,
  ) {
    this.validatePriceRange(filters);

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

    this.applySearchFilter(query, filters.q);
    this.applyPriceFilter(query, filters);
    this.applyStockFilter(query, filters.inStock);
    this.applySorting(query, filters);

    /**
     * Count matching products before pagination is applied.
     */
    const total = await query.getCount();

    /**
     * Select only product IDs for the requested page.
     *
     * DISTINCT protects pagination from duplicate rows introduced
     * by category joins.
     */
    const idRows = await query
      .select('product.id', 'id')
      .distinct(true)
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

    /**
     * Load full product entities and required relations
     * only for the IDs selected by the pagination query.
     */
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

    /**
     * Restore the exact order selected by the first query.
     *
     * Repository.find() does not guarantee the order of IDs
     * supplied through the IN condition.
     */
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
   * Returns all active products using pagination and optional filters.
   *
   * Out-of-stock products are included unless inStock is true.
   *
   * @param filters Pagination, search and filtering parameters.
   * @returns Paginated public products.
   */
  async findAll(filters: ProductsQueryDto) {
    return this.findProductPage(filters);
  }

  /**
   * Returns featured active products using pagination and optional filters.
   *
   * @param filters Pagination, search and filtering parameters.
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
   * Search, price, stock and sorting filters are also supported.
   *
   * @param slug Category slug.
   * @param filters Pagination, search and filtering parameters.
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
   * Loads all relations required by the detailed public product response,
   * including variants, inventory, specifications and related products.
   *
   * @param slug Product slug.
   * @returns Complete public product details.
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
          attributeValues: {
            attributeValue: {
              attribute: true,
            },
          },
        },

        specifications: {
          attribute: true,
          attributeValue: true,
          attributeValues: true,
        },

        relations: {
          relatedProduct: {
            media: {
              media: true,
            },
            variants: true,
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
   * Detailed responses additionally include variants, specifications
   * and related products.
   *
   * @param product Loaded product entity.
   * @param includeDescription Whether to include detailed product information.
   * @returns A plain object suitable for public API responses.
   */
  private mapProduct(product: Product, includeDescription = false) {
    /**
     * Select active variants and sort them by price.
     * Default variant and sort order are used as secondary criteria.
     */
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

    /**
     * Calculate total available stock across active variants
     * and active warehouses.
     */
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

    /**
     * Sort product media by primary-image status and display order.
     */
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

    /**
     * Include brand information only when the brand is active.
     */
    const activeBrand =
      product.brand?.active === true
        ? {
            id: product.brand.id,
            name: product.brand.name,
            slug: product.brand.slug,
            logo: product.brand.logo,
          }
        : null;

    /**
     * Include primary category information only when active.
     */
    const activeCategory =
      product.primaryCategory?.active === true
        ? {
            id: product.primaryCategory.id,
            name: product.primaryCategory.name,
            slug: product.primaryCategory.slug,
          }
        : null;

    /**
     * Map active variants into the public purchase-option structure.
     */
    const mappedVariants = activeVariants.map((variant) => {
      const variantAvailableQuantity = (variant.stocks ?? []).reduce(
        (total, stock) => {
          if (!stock.warehouse?.active) {
            return total;
          }

          return total + Math.max(0, stock.quantity - stock.reservedQuantity);
        },
        0,
      );

      /**
       * Variant.attributeValues contains VariantAttributeValue records.
       * Each record points to its AttributeValue through attributeValue.
       */
      const attributes = (variant.attributeValues ?? [])
        .filter((item) => item.attributeValue?.attribute)
        .map((item) => {
          const value = item.attributeValue;
          const attribute = value.attribute;

          return {
            id: value.id,
            attributeId: attribute.id,
            attributeName: attribute.name,
            attributeSlug: attribute.slug,
            value: value.value,
            valueSlug: value.slug ?? '',
            colorHex: value.colorHex,
          };
        });

      return {
        id: variant.id,
        sku: variant.sku,
        barcode: variant.barcode,
        label: attributes.map((item) => item.value).join(' / ') || variant.sku,
        price: variant.price,
        comparePrice: variant.comparePrice,
        isDefault: variant.isDefault,
        minOrderQuantity: variant.minOrderQuantity,
        orderQuantityStep: variant.orderQuantityStep,
        maxOnlineOrderQuantity: variant.maxOnlineOrderQuantity,
        available: variantAvailableQuantity > 0,
        availableQuantity: variantAvailableQuantity,
        attributes,
      };
    });

    /**
     * Map product-level specifications.
     *
     * Supports:
     * - TEXT and BOOLEAN through specification.value
     * - NUMBER through specification.numericValue
     * - SELECT and COLOR through specification.attributeValue
     * - MULTI_SELECT through specification.attributeValues
     */
    const specifications = (product.specifications ?? [])
      .filter((specification) => specification.attribute)
      .map((specification) => {
        const attribute = specification.attribute;

        const selectedValues = (specification.attributeValues ?? []).map(
          (item) => item.value,
        );

        const numericValue =
          specification.numericValue !== null &&
          specification.numericValue !== undefined
            ? Number(specification.numericValue)
            : null;

        const specificationValue =
          selectedValues.length > 0
            ? selectedValues.join('، ')
            : (specification.attributeValue?.value ??
              specification.value ??
              numericValue);

        return {
          id: specification.id,
          attributeId: attribute.id,
          name: attribute.name,
          slug: attribute.slug,
          type: attribute.type,
          unit: attribute.unit,
          value: specificationValue,
          numericValue,
        };
      });

    /**
     * Map outgoing product relationships.
     *
     * Related products are returned only when they are active.
     */
    const relatedProducts = (product.relations ?? [])
      .filter(
        (relation) => relation.relatedProduct?.status === ProductStatus.ACTIVE,
      )
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((relation) => {
        const relatedProduct = relation.relatedProduct;

        const relatedVariants = (relatedProduct.variants ?? [])
          .filter((variant) => variant.active)
          .sort((a, b) => Number(a.price) - Number(b.price));

        const relatedSelectedVariant = relatedVariants[0] ?? null;

        const relatedMedia = [...(relatedProduct.media ?? [])]
          .filter((item) => item.media)
          .sort((a, b) => {
            if (a.isPrimary !== b.isPrimary) {
              return a.isPrimary ? -1 : 1;
            }

            return a.sortOrder - b.sortOrder;
          });

        const primaryMedia = relatedMedia[0];

        return {
          id: relatedProduct.id,
          name: relatedProduct.name,
          slug: relatedProduct.slug,
          price: relatedSelectedVariant?.price ?? null,
          comparePrice: relatedSelectedVariant?.comparePrice ?? null,
          image: primaryMedia
            ? {
                id: primaryMedia.media.id,
                path: primaryMedia.media.path,
                alt: primaryMedia.alt,
                isPrimary: primaryMedia.isPrimary,
                sortOrder: primaryMedia.sortOrder,
              }
            : null,
        };
      });

    /**
     * Return the common public product fields.
     */
    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      shortDescription: product.shortDescription,
      ...(includeDescription
        ? {
            description: product.description,
            variants: mappedVariants,
            specifications,
            relatedProducts,
          }
        : {}),
      featured: product.featured,
      averageRating: Number(product.averageRating),
      reviewCount: product.reviewCount,
      price: selectedVariant?.price ?? null,
      comparePrice: selectedVariant?.comparePrice ?? null,
      sku: selectedVariant?.sku ?? null,
      inStock: availableQuantity > 0,
      availableQuantity,
      brand: activeBrand,
      category: activeCategory,
      image: images[0] ?? null,
      images,
    };
  }
}
