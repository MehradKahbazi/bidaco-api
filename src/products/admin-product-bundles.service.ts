import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, QueryFailedError } from 'typeorm';

import { ProductVariant } from './entities/product-variant.entity';
import { ProductBundle } from './entities/product-bundle.entity';
import { ProductBundleItem } from './entities/product-bundle-item.entity';
import { ProductBundleType } from './enums/product-bundle-type.enum';
import { ProductStatus } from './enums/product-status.enum';
import { CreateProductBundleDto } from './dto/create-product-bundle.dto';
import { UpdateProductBundleDto } from './dto/update-product-bundle.dto';
import { AdminProductBundlesQueryDto } from './dto/admin-product-bundles-query.dto';
import { InventoryStock } from '../inventory/entities/inventory-stock.entity';

/**
 * Manages fixed-price product bundles for the administrative API.
 *
 * A bundle has its own selling price and a predefined composition of
 * active product variants. The composition is managed independently
 * from the individual product prices.
 *
 * Available bundle stock is calculated dynamically from the sum of
 * available stock across all active, non-deleted warehouses:
 *
 * available stock = SUM(quantity - reservedQuantity)
 *
 * The maximum number of complete bundles is the minimum of each
 * component variant's available stock divided by its required quantity.
 *
 * Bundle and item mutations are performed in database transactions
 * to prevent partially-created or partially-updated compositions.
 *
 * @class AdminProductBundlesService
 */
@Injectable()
export class AdminProductBundlesService {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * Returns a paginated administrative bundle listing.
   *
   * Search matches bundle name and slug. Availability is calculated
   * for all items in the current page using a batched inventory query.
   *
   * @param query Pagination and filtering options.
   * @returns Bundle items and pagination metadata.
   */
  async findAll(query: AdminProductBundlesQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const bundleRepository = this.dataSource.getRepository(ProductBundle);

    const builder = bundleRepository
      .createQueryBuilder('bundle')
      .leftJoinAndSelect('bundle.items', 'item')
      .leftJoinAndSelect('item.variant', 'variant')
      .leftJoinAndSelect('variant.product', 'product')
      .orderBy('bundle.createdAt', 'DESC')
      .addOrderBy('item.id', 'ASC');

    if (query.search?.trim()) {
      builder.andWhere(
        '(bundle.name LIKE :search OR bundle.slug LIKE :search)',
        { search: `%${query.search.trim()}%` },
      );
    }

    if (query.active !== undefined) {
      builder.andWhere('bundle.active = :active', {
        active: query.active,
      });
    }

    const [bundles, total] = await builder
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const variantIds = [
      ...new Set(
        bundles.flatMap((bundle) =>
          (bundle.items ?? []).map((item) => item.variant?.id).filter(Boolean),
        ),
      ),
    ];

    const stockMap = await this.getAvailableStockByVariantIds(variantIds);

    return {
      items: bundles.map((bundle) => this.mapBundle(bundle, stockMap)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Returns one bundle with its complete fixed composition and availability.
   *
   * Inactive bundles and bundles containing inactive variants remain
   * accessible to administrators for inspection and correction.
   *
   * @param id Bundle identifier.
   * @returns Bundle details and calculated availability.
   * @throws NotFoundException When the bundle does not exist.
   */
  async findById(id: number) {
    const bundle = await this.dataSource
      .getRepository(ProductBundle)
      .createQueryBuilder('bundle')
      .leftJoinAndSelect('bundle.items', 'item')
      .leftJoinAndSelect('item.variant', 'variant')
      .leftJoinAndSelect('variant.product', 'product')
      .where('bundle.id = :id', { id })
      .orderBy('item.id', 'ASC')
      .getOne();

    if (!bundle) {
      throw new NotFoundException(`Bundle with ID ${id} was not found.`);
    }

    const variantIds = (bundle.items ?? [])
      .map((item) => item.variant?.id)
      .filter((variantId): variantId is number => Boolean(variantId));

    const stockMap = await this.getAvailableStockByVariantIds(variantIds);

    return this.mapBundle(bundle, stockMap);
  }

  /**
   * Creates a fixed-price bundle and all its item records atomically.
   *
   * The client cannot choose a bundle type through this endpoint.
   * The service always assigns ProductBundleType.FIXED.
   *
   * Every component variant must exist, be active, and belong to
   * an active product. Duplicate variant identifiers are rejected.
   *
   * @param dto Bundle details and fixed variant composition.
   * @returns The newly-created bundle with its items.
   * @throws ConflictException When the slug is already in use or
   * the item list contains duplicate variants.
   * @throws NotFoundException When a requested variant is unavailable.
   */
  async create(dto: CreateProductBundleDto) {
    this.assertUniqueVariantIds(dto.items);

    try {
      const bundleId = await this.dataSource.transaction(async (manager) => {
        const bundleRepository = manager.getRepository(ProductBundle);
        const itemRepository = manager.getRepository(ProductBundleItem);

        await this.assertSlugAvailable(dto.slug, bundleRepository);

        const variants = await this.findEligibleVariants(
          dto.items.map((item) => item.variantId),
          manager,
        );

        const bundle = bundleRepository.create({
          name: dto.name.trim(),
          slug: dto.slug,
          description: dto.description ?? null,
          type: ProductBundleType.FIXED,
          price: dto.price,
          active: dto.active ?? true,
        });

        const savedBundle = await bundleRepository.save(bundle);

        const items = dto.items.map((item) =>
          itemRepository.create({
            bundle: savedBundle,
            variant: variants.get(item.variantId)!,
            quantity: item.quantity,
          }),
        );

        await itemRepository.save(items);

        return savedBundle.id;
      });

      return this.findById(bundleId);
    } catch (error) {
      this.handleDuplicateKeyError(error);
      throw error;
    }
  }

  /**
   * Updates bundle metadata, activation state, price, or fixed composition.
   *
   * When dto.items is omitted, the existing composition remains unchanged.
   * When dto.items is supplied, all current item records are soft-deleted
   * and replaced with the validated new composition in the same transaction.
   *
   * @param id Bundle identifier.
   * @param dto Mutable bundle fields.
   * @returns The updated bundle and its calculated availability.
   * @throws NotFoundException When the bundle does not exist or a requested
   * component variant is unavailable.
   * @throws ConflictException When the requested slug is already in use
   * or the new composition contains duplicate variants.
   */
  async update(id: number, dto: UpdateProductBundleDto) {
    if (dto.items) {
      this.assertUniqueVariantIds(dto.items);
    }

    try {
      await this.dataSource.transaction(async (manager) => {
        const bundleRepository = manager.getRepository(ProductBundle);
        const itemRepository = manager.getRepository(ProductBundleItem);

        const bundle = await bundleRepository.findOne({
          where: { id },
          lock: { mode: 'pessimistic_write' },
        });

        if (!bundle) {
          throw new NotFoundException(`Bundle with ID ${id} was not found.`);
        }

        if (dto.slug !== undefined && dto.slug !== bundle.slug) {
          await this.assertSlugAvailable(dto.slug, bundleRepository, id);
          bundle.slug = dto.slug;
        }

        if (dto.name !== undefined) {
          bundle.name = dto.name.trim();
        }

        if (dto.description !== undefined) {
          bundle.description = dto.description;
        }

        if (dto.price !== undefined) {
          bundle.price = dto.price;
        }

        if (dto.active !== undefined) {
          bundle.active = dto.active;
        }

        await bundleRepository.save(bundle);

        if (dto.items !== undefined) {
          const variants = await this.findEligibleVariants(
            dto.items.map((item) => item.variantId),
            manager,
          );

          await itemRepository
            .createQueryBuilder()
            .softDelete()
            .where('bundle_id = :bundleId', { bundleId: id })
            .execute();

          const replacementItems = dto.items.map((item) =>
            itemRepository.create({
              bundle,
              variant: variants.get(item.variantId)!,
              quantity: item.quantity,
            }),
          );

          await itemRepository.save(replacementItems);
        }
      });

      return this.findById(id);
    } catch (error) {
      this.handleDuplicateKeyError(error);
      throw error;
    }
  }

  /**
   * Soft-deletes a bundle and its item records atomically.
   *
   * Soft-deleting the item records explicitly keeps their lifecycle
   * consistent with the parent bundle. The underlying variant records
   * and inventory balances are not modified.
   *
   * @param id Bundle identifier.
   * @returns Confirmation containing the deleted bundle identifier.
   * @throws NotFoundException When the bundle does not exist.
   */
  async remove(id: number): Promise<{ id: number; deleted: true }> {
    return this.dataSource.transaction(async (manager) => {
      const bundleRepository = manager.getRepository(ProductBundle);
      const itemRepository = manager.getRepository(ProductBundleItem);

      const bundle = await bundleRepository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!bundle) {
        throw new NotFoundException(`Bundle with ID ${id} was not found.`);
      }

      await itemRepository
        .createQueryBuilder()
        .softDelete()
        .where('bundle_id = :bundleId', { bundleId: id })
        .execute();
      await bundleRepository.softRemove(bundle);

      return {
        id,
        deleted: true,
      };
    });
  }

  /**
   * Ensures that a composition does not contain the same variant twice.
   *
   * Multiple units of one variant must be represented through its quantity
   * property rather than through multiple item records.
   *
   * @param items Requested bundle composition.
   * @throws ConflictException When a variant identifier occurs more than once.
   */
  private assertUniqueVariantIds(
    items: Array<{ variantId: number; quantity: number }>,
  ): void {
    const ids = items.map((item) => item.variantId);

    if (new Set(ids).size !== ids.length) {
      throw new ConflictException(
        'A product variant can only appear once in a bundle. Use quantity for multiple units.',
      );
    }
  }

  /**
   * Loads and validates all component variants for a bundle mutation.
   *
   * Both the variant and its parent product must be active and
   * non-deleted. The number of returned records must match the number
   * of distinct requested identifiers.
   *
   * @param variantIds Variant identifiers to validate.
   * @param manager Transaction-scoped entity manager.
   * @returns A map indexed by variant identifier.
   * @throws NotFoundException When any requested variant is unavailable.
   */
  private async findEligibleVariants(
    variantIds: number[],
    manager: import('typeorm').EntityManager,
  ): Promise<Map<number, ProductVariant>> {
    const uniqueIds = [...new Set(variantIds)];

    const variants = await manager
      .getRepository(ProductVariant)
      .createQueryBuilder('variant')
      .innerJoinAndSelect('variant.product', 'product')
      .where('variant.id IN (:...variantIds)', { variantIds: uniqueIds })
      .andWhere('variant.active = :variantActive', {
        variantActive: true,
      })
      .andWhere('product.status = :productStatus', {
        productStatus: ProductStatus.ACTIVE,
      })
      .andWhere('variant.deleted_at IS NULL')
      .andWhere('product.deleted_at IS NULL')
      .getMany();

    if (variants.length !== uniqueIds.length) {
      const foundIds = new Set(variants.map((variant) => variant.id));
      const missingIds = uniqueIds.filter(
        (variantId) => !foundIds.has(variantId),
      );

      throw new NotFoundException(
        `Active product variants were not found: ${missingIds.join(', ')}.`,
      );
    }

    return new Map(variants.map((variant) => [variant.id, variant]));
  }

  /**
   * Ensures that a bundle slug is not used by another bundle.
   *
   * Soft-deleted bundles are included in the lookup because the existing
   * database unique index applies to all rows, including soft-deleted rows.
   *
   * @param slug Candidate slug.
   * @param repository Bundle repository scoped to the current transaction.
   * @param excludeId Optional bundle identifier excluded during updates.
   * @throws ConflictException When another row already owns the slug.
   */
  private async assertSlugAvailable(
    slug: string,
    repository: import('typeorm').Repository<ProductBundle>,
    excludeId?: number,
  ): Promise<void> {
    const query = repository
      .createQueryBuilder('bundle')
      .withDeleted()
      .where('bundle.slug = :slug', { slug });

    if (excludeId !== undefined) {
      query.andWhere('bundle.id != :excludeId', { excludeId });
    }

    if (await query.getOne()) {
      throw new ConflictException(`Bundle slug "${slug}" is already in use.`);
    }
  }

  /**
   * Calculates total available stock for the requested variants.
   *
   * Inventory from all active, non-deleted warehouses is aggregated.
   * Reserved quantities are excluded from availability.
   *
   * @param variantIds Variant identifiers to aggregate.
   * @returns Map of variant identifier to total available quantity.
   */
  private async getAvailableStockByVariantIds(
    variantIds: number[],
  ): Promise<Map<number, number>> {
    const result = new Map<number, number>();

    if (variantIds.length === 0) {
      return result;
    }

    const rows = await this.dataSource
      .getRepository(InventoryStock)
      .createQueryBuilder('stock')
      .innerJoin('stock.variant', 'variant')
      .innerJoin('stock.warehouse', 'warehouse')
      .select('variant.id', 'variantId')
      .addSelect(
        'SUM(stock.quantity - stock.reservedQuantity)',
        'availableQuantity',
      )
      .where('variant.id IN (:...variantIds)', { variantIds })
      .andWhere('variant.active = :variantActive', {
        variantActive: true,
      })
      .andWhere('variant.deleted_at IS NULL')
      .andWhere('warehouse.active = :warehouseActive', {
        warehouseActive: true,
      })
      .andWhere('warehouse.deleted_at IS NULL')
      .andWhere('stock.deleted_at IS NULL')
      .groupBy('variant.id')
      .getRawMany<{
        variantId: string | number;
        availableQuantity: string | number | null;
      }>();

    for (const row of rows) {
      result.set(
        Number(row.variantId),
        Math.max(0, Number(row.availableQuantity ?? 0)),
      );
    }

    return result;
  }

  /**
   * Maps a bundle entity to the administrative response shape.
   *
   * Availability is calculated from the current stock map. A bundle
   * containing an inactive variant or a variant whose parent product
   * is no longer active is reported as unavailable.
   *
   * @param bundle Bundle entity with its items and variant products loaded.
   * @param stockMap Available stock indexed by variant identifier.
   * @returns Administrative bundle response.
   */
  private mapBundle(bundle: ProductBundle, stockMap: Map<number, number>) {
    const items = (bundle.items ?? []).map((item) => {
      const variant = item.variant;
      const product = variant?.product;

      const eligible =
        Boolean(variant) &&
        Boolean(product) &&
        variant.active &&
        product.status === ProductStatus.ACTIVE;

      const availableStock = eligible ? (stockMap.get(variant.id) ?? 0) : 0;

      return {
        id: item.id,
        quantity: item.quantity,
        variant: variant
          ? {
              id: variant.id,
              sku: variant.sku,
              price: variant.price,
              active: variant.active,
              product: product
                ? {
                    id: product.id,
                    name: product.name,
                    slug: product.slug,
                    status: product.status,
                  }
                : null,
            }
          : null,
        availableStock,
        possibleBundles: eligible
          ? Math.floor(availableStock / item.quantity)
          : 0,
        eligible,
      };
    });

    const availableQuantity =
      items.length > 0 && items.every((item) => item.eligible)
        ? Math.min(...items.map((item) => item.possibleBundles))
        : 0;

    return {
      id: bundle.id,
      name: bundle.name,
      slug: bundle.slug,
      description: bundle.description,
      type: bundle.type,
      price: bundle.price,
      active: bundle.active,
      available: bundle.active && availableQuantity > 0,
      availableQuantity,
      items,
      createdAt: bundle.createdAt,
      updatedAt: bundle.updatedAt,
    };
  }

  /**
   * Converts a database duplicate-key error into a domain conflict error.
   *
   * This handler protects against concurrent requests that attempt to
   * create bundles with the same unique slug.
   *
   * @param error Error raised by the database driver.
   * @throws ConflictException When the error represents a duplicate key.
   */
  private handleDuplicateKeyError(error: unknown): void {
    if (!(error instanceof QueryFailedError)) {
      return;
    }

    const driverError = (
      error as QueryFailedError & {
        driverError?: { code?: string };
      }
    ).driverError;

    if (driverError?.code === 'ER_DUP_ENTRY') {
      throw new ConflictException(
        'A bundle with the same unique value already exists.',
      );
    }
  }
}
