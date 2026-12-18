import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EntityManager } from 'typeorm';

import { TransactionService } from '../../common/database/transaction.service';
import { Attribute } from '../../attributes/entities/attribute.entity';
import { AttributeValue } from '../../attributes/entities/attribute-value.entity';
import { VariantAttributeValue } from '../../attributes/entities/variant-attribute-value.entity';
import { AttributeScope } from '../../attributes/enums/attribute-scope.enum';
import { Brand } from '../../brands/entities/brand.entity';
import { Category } from '../../categories/entities/category.entity';
import { InventoryMovement } from '../../inventory/entities/inventory-movement.entity';
import { InventoryStock } from '../../inventory/entities/inventory-stock.entity';
import { InventoryMovementType } from '../../inventory/enums/inventory-movement-type.enum';
import { Warehouse } from '../../inventory/entities/warehouse.entity';
import { Media } from '../../media/entities/media.entity';
import { ProductMedia } from '../../media/entities/product-media.entity';
import { UrlRedirect } from '../../seo/entities/url-redirect.entity';
import { ProductPriceHistory } from '../entities/product-price-history.entity';
import { ProductSpecification } from '../entities/product-specification.entity';
import { Product } from '../entities/product.entity';
import { ProductVariant } from '../entities/product-variant.entity';
import { CreateProductMediaDto } from '../dto/create-product-media.dto';
import { CreateProductSpecificationDto } from '../dto/create-product-specification.dto';
import { CreateVariantAttributeDto } from '../dto/create-variant-attribute.dto';
import { UpdateProductDto } from '../dto/update-product.dto';
import { UpdateProductVariantDto } from '../dto/update-product-variant.dto';
import { UpdateVariantStockDto } from '../dto/update-variant-stock.dto';
import { AttributeType } from '../../attributes/enums/attribute-type.enum';
import { ProductStatus } from '../enums/product-status.enum';

/**
 * Updates products and their associated administrative records.
 *
 * All changes are executed in a single database transaction. This includes
 * changes to the product itself, its variants, media assignments,
 * specifications, inventory movements, and automatically generated URL
 * redirects.
 *
 * PATCH semantics:
 * - An omitted relation array is left unchanged.
 * - An empty relation array removes its removable associations.
 * - Variants omitted from a supplied variants array are deactivated instead
 *   of being physically deleted, preserving historical references.
 * - Stock changes are represented by inventory movements and never by
 *   directly overwriting stock quantities.
 * - A product slug change creates a permanent redirect from the previous
 *   storefront URL to the new storefront URL in the same transaction.
 *
 * @class AdminProductsUpdateService
 */
@Injectable()
export class AdminProductsUpdateService {
  /**
   * Creates the product update service.
   *
   * @param transactionService Executes product updates using a
   * transaction-scoped EntityManager.
   */
  constructor(private readonly transactionService: TransactionService) {}

  /**
   * Updates a product and any related sections supplied in the payload.
   *
   * All changes are executed in a single transaction.
   *
   * @param id Product identifier.
   * @param dto Partial product update data.
   * @returns Updated product with its administrative relations.
   * @throws NotFoundException When the product does not exist or cannot be
   * retrieved after the update.
   * @throws BadRequestException When supplied relation data is invalid or
   * an active product has no active variants.
   */
  async update(id: number, dto: UpdateProductDto): Promise<Product> {
    return this.transactionService.run(async (manager) => {
      const productRepository = manager.getRepository(Product);

      const product = await productRepository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!product) {
        throw new NotFoundException('Product was not found.');
      }

      /**
       * Preserve the persisted slug before applying PATCH fields.
       */
      const previousSlug = product.slug;

      if (dto.name !== undefined) {
        product.name = dto.name.trim();
      }

      if (dto.slug !== undefined) {
        product.slug = await this.createUniqueSlug(
          manager,
          dto.slug,
          product.id,
        );
      } else if (dto.name !== undefined) {
        product.slug = await this.createUniqueSlug(
          manager,
          dto.name,
          product.id,
        );
      }

      if (dto.description !== undefined) {
        product.description = dto.description;
      }

      if (dto.shortDescription !== undefined) {
        product.shortDescription = dto.shortDescription;
      }

      if (dto.status !== undefined) {
        product.status = dto.status;
      }

      if (dto.featured !== undefined) {
        product.featured = dto.featured;
      }

      if (dto.primaryCategoryId !== undefined) {
        product.primaryCategory = dto.primaryCategoryId
          ? await this.getCategory(manager, dto.primaryCategoryId)
          : null;
      }

      if (dto.brandId !== undefined) {
        product.brand = dto.brandId
          ? await this.getBrand(manager, dto.brandId)
          : null;
      }

      if (dto.categoryIds !== undefined) {
        const categories = await this.getCategories(manager, dto.categoryIds);

        const primaryCategoryId = product.primaryCategory?.id;

        if (
          primaryCategoryId !== undefined &&
          !categories.some((category) => category.id === primaryCategoryId)
        ) {
          throw new BadRequestException(
            'The primary category must be included in categoryIds.',
          );
        }

        product.categories = categories;
      } else if (
        dto.primaryCategoryId !== undefined &&
        product.primaryCategory
      ) {
        const currentCategories = await manager.getRepository(Category).find({
          where: {
            products: { id: product.id },
          },
        });

        if (
          !currentCategories.some(
            (category) => category.id === product.primaryCategory?.id,
          )
        ) {
          product.categories = [...currentCategories, product.primaryCategory];
        }
      }

      await productRepository.save(product);

      /**
       * Migrate the previous public URL when the slug has changed.
       *
       * Redirect creation is part of the same transaction.
       */
      if (previousSlug !== product.slug) {
        await this.createProductSlugRedirect(
          manager,
          previousSlug,
          product.slug,
        );
      }

      if (dto.variants !== undefined) {
        await this.updateVariants(manager, product, dto.variants);
      }

      /**
       * Prevents publishing a product without at least one active variant.
       *
       * This check runs after variant updates so it validates the final
       * variant state within the current transaction.
       */
      if (product.status === ProductStatus.ACTIVE) {
        const activeVariantCount = await manager
          .getRepository(ProductVariant)
          .count({
            where: {
              productId: product.id,
              active: true,
            },
          });

        if (activeVariantCount === 0) {
          throw new BadRequestException(
            'A product must have at least one active variant before it can be published.',
          );
        }
      }

      if (dto.media !== undefined) {
        await this.replaceMedia(manager, product, dto.media);
      }

      if (dto.specifications !== undefined) {
        await this.replaceSpecifications(manager, product, dto.specifications);
      }

      const updatedProduct = await productRepository.findOne({
        where: { id: product.id },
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
      });

      if (!updatedProduct) {
        throw new NotFoundException('Updated product could not be retrieved.');
      }

      return updatedProduct;
    });
  }

  /**
   * Updates existing variants, creates new variants, and deactivates omitted
   * variants.
   *
   * An update variant without an ID is treated as a new variant.
   *
   * The method validates submitted IDs, SKUs, and default-variant constraints
   * before applying changes. It also ensures that at least one active variant
   * remains and that the default variant is always active.
   *
   * @param manager Transaction-scoped entity manager.
   * @param product Product being updated.
   * @param variantDtos Submitted variant data.
   * @returns Resolves when all variant changes have been persisted.
   * @throws BadRequestException When variant IDs, SKUs, or default-variant
   * constraints are invalid.
   */
  private async updateVariants(
    manager: EntityManager,
    product: Product,
    variantDtos: UpdateProductVariantDto[],
  ): Promise<void> {
    const repository = manager.getRepository(ProductVariant);

    const existingVariants = await repository.find({
      where: { productId: product.id },
      lock: { mode: 'pessimistic_write' },
    });

    const existingById = new Map(
      existingVariants.map((variant) => [variant.id, variant]),
    );

    /**
     * Validate that submitted variant IDs are unique and belong to this
     * product.
     */
    const submittedIds = variantDtos
      .map((item) => item.id)
      .filter((id): id is number => id !== undefined);

    this.assertUnique(submittedIds, 'Variant IDs');

    for (const id of submittedIds) {
      if (!existingById.has(id)) {
        throw new BadRequestException(
          `Variant ${id} does not belong to this product.`,
        );
      }
    }

    /**
     * Validate SKU uniqueness inside the submitted payload.
     */
    const submittedSkus = variantDtos
      .map((item) => item.sku)
      .filter((sku): sku is string => sku !== undefined);

    this.assertUnique(
      submittedSkus.map((sku) => sku.trim()),
      'Variant SKUs',
    );

    /**
     * Only one variant can be explicitly marked as the default.
     */
    const defaultCount = variantDtos.filter(
      (item) => item.isDefault === true,
    ).length;

    if (defaultCount > 1) {
      throw new BadRequestException(
        'Only one variant can be marked as the default variant.',
      );
    }

    /**
     * A default variant must be active.
     *
     * Resolve its effective active state from the DTO when supplied;
     * otherwise use the persisted state for existing variants.
     */
    const hasInactiveDefault = variantDtos.some((item) => {
      if (item.isDefault !== true) {
        return false;
      }

      if (item.active !== undefined) {
        return item.active === false;
      }

      if (item.id !== undefined) {
        return existingById.get(item.id)?.active === false;
      }

      return false;
    });

    if (hasInactiveDefault) {
      throw new BadRequestException('The default variant must be active.');
    }

    /**
     * Preserve the current active default as a fallback.
     */
    const defaultVariant = existingVariants.find(
      (variant) => variant.isDefault && variant.active,
    );

    /**
     * Update existing variants or create new ones.
     */
    for (const variantDto of variantDtos) {
      if (variantDto.id === undefined) {
        await this.createVariant(manager, product, variantDto);
        continue;
      }

      const variant = existingById.get(variantDto.id);

      if (!variant) {
        throw new NotFoundException('Variant was not found.');
      }

      await this.updateVariant(manager, variant, variantDto);
    }

    /**
     * Variants omitted from the payload are deactivated instead of deleted.
     * This preserves historical references such as order items and inventory.
     */
    const submittedIdSet = new Set(submittedIds);

    for (const variant of existingVariants) {
      if (!submittedIdSet.has(variant.id)) {
        variant.active = false;
        variant.isDefault = false;

        await repository.save(variant);
      }
    }

    /**
     * Reload the final variant state after all updates and creations.
     */
    const currentVariants = await repository.find({
      where: { productId: product.id },
    });

    const activeVariants = currentVariants.filter((variant) => variant.active);

    /**
     * A product must always have at least one active variant.
     */
    if (!activeVariants.length) {
      throw new BadRequestException(
        'A product must have at least one active variant.',
      );
    }

    /**
     * Validate the final active default state.
     */
    const activeDefaultVariants = activeVariants.filter(
      (variant) => variant.isDefault,
    );

    if (activeDefaultVariants.length > 1) {
      throw new BadRequestException(
        'Only one active variant can be the default variant.',
      );
    }

    /**
     * If no active default remains, preserve the previous default when
     * possible; otherwise select the first active variant.
     */
    if (!activeDefaultVariants.length) {
      const preferred =
        (defaultVariant &&
          activeVariants.find((variant) => variant.id === defaultVariant.id)) ??
        activeVariants[0];

      preferred.isDefault = true;

      await repository.save(preferred);
    }
  }

  /**
   * Updates an existing product variant and its dependent records.
   *
   * This method supports partial updates. Only fields explicitly provided
   * in the DTO are modified; omitted fields retain their current values.
   *
   * It also:
   * - Checks SKU uniqueness when the SKU changes.
   * - Updates pricing and records price history when necessary.
   * - Updates the maximum online purchase quantity independently.
   * - Replaces variant attributes when new attributes are provided.
   * - Applies stock changes through the inventory adjustment mechanism.
   *
   * @param manager - Transaction-scoped TypeORM entity manager.
   * @param variant - Existing variant entity to update.
   * @param dto - Partial variant update data.
   * @returns A promise that resolves when the update is completed.
   * @throws BadRequestException When the requested SKU is already in use.
   */
  private async updateVariant(
    manager: EntityManager,
    variant: ProductVariant,
    dto: UpdateProductVariantDto,
  ): Promise<void> {
    /**
     * Keep the original prices to determine whether
     * a new price history record should be created.
     */
    const oldPrice = variant.price;
    const oldComparePrice = variant.comparePrice;

    /**
     * Normalize and validate the SKU only when a new SKU is provided.
     * Exclude the current variant from the uniqueness check.
     */
    if (dto.sku !== undefined) {
      const normalizedSku = dto.sku.trim();

      const existingSku = await manager
        .getRepository(ProductVariant)
        .createQueryBuilder('variant')
        .withDeleted()
        .where('variant.sku = :sku', { sku: normalizedSku })
        .andWhere('variant.id != :variantId', {
          variantId: variant.id,
        })
        .getOne();

      if (existingSku) {
        throw new BadRequestException(
          `Variant SKU "${normalizedSku}" is already in use.`,
        );
      }

      variant.sku = normalizedSku;
    }

    /**
     * Update optional descriptive and pricing fields
     * only when they are explicitly included in the request.
     */
    if (dto.barcode !== undefined) {
      variant.barcode = dto.barcode;
    }

    if (dto.price !== undefined) {
      variant.price = String(dto.price);
    }

    if (dto.comparePrice !== undefined) {
      variant.comparePrice =
        dto.comparePrice === null ? null : String(dto.comparePrice);
    }

    /**
     * Update the variant's activation and default selection states.
     */
    if (dto.active !== undefined) {
      variant.active = dto.active;
    }

    if (dto.isDefault !== undefined) {
      variant.isDefault = dto.isDefault;
    }

    /**
     * Update the minimum quantity and required order increment.
     */
    if (dto.minOrderQuantity !== undefined) {
      variant.minOrderQuantity = dto.minOrderQuantity;
    }

    if (dto.orderQuantityStep !== undefined) {
      variant.orderQuantityStep = dto.orderQuantityStep;
    }

    /**
     * Update the online purchase limit independently for this variant.
     * When omitted, the existing limit remains unchanged.
     */
    if (dto.maxOnlineOrderQuantity !== undefined) {
      variant.maxOnlineOrderQuantity = dto.maxOnlineOrderQuantity;
    }

    /**
     * Update the display position when a new sort order is provided.
     */
    if (dto.sortOrder !== undefined) {
      variant.sortOrder = dto.sortOrder;
    }

    /**
     * Persist the updated variant before processing its related records.
     */
    await manager.getRepository(ProductVariant).save(variant);

    /**
     * Create a price history entry only if the selling price
     * or comparison price has actually changed.
     */
    if (
      variant.price !== oldPrice ||
      variant.comparePrice !== oldComparePrice
    ) {
      await manager.getRepository(ProductPriceHistory).save(
        manager.getRepository(ProductPriceHistory).create({
          variant,
          price: variant.price,
          comparePrice: variant.comparePrice,
          reason: 'Admin product price update',
        }),
      );
    }

    /**
     * Replace attribute relationships only when attributes
     * are explicitly included in the update request.
     */
    if (dto.attributes !== undefined) {
      await this.replaceVariantAttributes(manager, variant, dto.attributes);
    }

    /**
     * Apply stock changes through the inventory adjustment mechanism.
     */
    if (dto.stocks !== undefined) {
      await this.applyStockDeltas(manager, variant, dto.stocks);
    }
  }

  /**
   * Creates a new variant while updating an existing product.
   *
   * Unlike updateVariant, this method requires the essential creation
   * fields to be present, including SKU, price, and maximum online
   * purchase quantity.
   *
   * It also:
   * - Checks SKU uniqueness across existing variants.
   * - Persists the new variant.
   * - Records its initial price.
   * - Creates attribute relationships.
   * - Applies initial stock allocations when provided.
   *
   * @param manager - Transaction-scoped TypeORM entity manager.
   * @param product - Existing parent product.
   * @param dto - Variant data used to create the new variant.
   * @returns A promise that resolves when the variant is created.
   * @throws BadRequestException When required fields are missing,
   * invalid, or the SKU is already in use.
   */
  private async createVariant(
    manager: EntityManager,
    product: Product,
    dto: UpdateProductVariantDto,
  ): Promise<void> {
    /**
     * Validate the essential fields required to create a new variant.
     * Existing variant update requests may omit these fields,
     * but new variants must provide them.
     */
    if (
      !dto.sku ||
      dto.price === undefined ||
      dto.maxOnlineOrderQuantity === undefined ||
      !Number.isInteger(dto.maxOnlineOrderQuantity) ||
      dto.maxOnlineOrderQuantity < 1
    ) {
      throw new BadRequestException(
        'A new variant requires SKU, price, and a valid maximum online order quantity.',
      );
    }

    const repository = manager.getRepository(ProductVariant);

    /**
     * Check SKU uniqueness, including soft-deleted variants,
     * to prevent reusing an SKU that is still reserved in the database.
     */
    const existingSku = await repository.findOne({
      where: { sku: dto.sku.trim() },
      withDeleted: true,
    });

    if (existingSku) {
      throw new BadRequestException(
        `Variant SKU "${dto.sku}" is already in use.`,
      );
    }

    /**
     * Create and persist the new variant with its pricing
     * and ordering configuration.
     */
    const variant = await repository.save(
      repository.create({
        product,
        sku: dto.sku.trim(),
        barcode: dto.barcode ?? null,
        price: String(dto.price),
        comparePrice:
          dto.comparePrice === undefined || dto.comparePrice === null
            ? null
            : String(dto.comparePrice),
        active: dto.active ?? true,
        isDefault: dto.isDefault ?? false,
        minOrderQuantity: dto.minOrderQuantity ?? 1,
        orderQuantityStep: dto.orderQuantityStep ?? 1,
        maxOnlineOrderQuantity: dto.maxOnlineOrderQuantity,
        sortOrder: dto.sortOrder ?? null,
      }),
    );

    /**
     * Store the initial price as the first entry
     * in the variant's price history.
     */
    await manager.getRepository(ProductPriceHistory).save(
      manager.getRepository(ProductPriceHistory).create({
        variant,
        price: variant.price,
        comparePrice: variant.comparePrice,
        reason: 'Initial variant price',
      }),
    );

    /**
     * Create attribute relationships when attributes are provided.
     */
    if (dto.attributes !== undefined) {
      await this.replaceVariantAttributes(manager, variant, dto.attributes);
    }

    /**
     * Apply initial stock allocations when stock data is provided.
     */
    if (dto.stocks !== undefined) {
      await this.applyStockDeltas(manager, variant, dto.stocks);
    }
  }

  /**
   * Replaces all attribute-value assignments of a variant.
   *
   * Only active VARIANT-scoped attributes with selectable types are accepted.
   * SELECT and COLOR attributes accept one value, while MULTI_SELECT
   * attributes can accept multiple values.
   *
   * Existing assignments are deleted only after all new assignments
   * have passed validation.
   *
   * @param manager Transaction-scoped entity manager.
   * @param variant Target variant.
   * @param attributes New variant attribute assignments.
   */
  private async replaceVariantAttributes(
    manager: EntityManager,
    variant: ProductVariant,
    attributes: CreateVariantAttributeDto[],
  ): Promise<void> {
    const repository = manager.getRepository(VariantAttributeValue);

    if (!attributes.length) {
      await repository.delete({
        variant: { id: variant.id },
      });

      return;
    }

    const ids = attributes.map((item) => item.attributeValueId);
    this.assertUnique(ids, 'Variant attribute value IDs');

    const values = await manager.getRepository(AttributeValue).find({
      where: ids.map((id) => ({ id })),
      relations: {
        attribute: true,
      },
    });

    if (values.length !== ids.length) {
      throw new NotFoundException(
        'One or more variant attribute values could not be found.',
      );
    }

    const valueById = new Map(values.map((value) => [value.id, value]));
    const attributeValueCounts = new Map<number, number>();

    for (const id of ids) {
      const attributeValue = valueById.get(id);

      if (!attributeValue) {
        throw new NotFoundException(`Attribute value "${id}" was not found.`);
      }

      const attribute = attributeValue.attribute;

      if (!attribute.active) {
        throw new BadRequestException(
          `Attribute "${attribute.name}" is inactive.`,
        );
      }

      if (attribute.scope !== AttributeScope.VARIANT) {
        throw new BadRequestException(
          `Attribute "${attribute.name}" is not a variant attribute.`,
        );
      }

      if (
        attribute.type !== AttributeType.SELECT &&
        attribute.type !== AttributeType.COLOR &&
        attribute.type !== AttributeType.MULTI_SELECT
      ) {
        throw new BadRequestException(
          `Attribute "${attribute.name}" does not support predefined variant values.`,
        );
      }

      attributeValueCounts.set(
        attribute.id,
        (attributeValueCounts.get(attribute.id) ?? 0) + 1,
      );
    }

    for (const [attributeId, count] of attributeValueCounts) {
      const attribute = values.find(
        (value) => value.attribute.id === attributeId,
      )?.attribute;

      if (
        attribute &&
        attribute.type !== AttributeType.MULTI_SELECT &&
        count > 1
      ) {
        throw new BadRequestException(
          `Attribute "${attribute.name}" accepts only one selected value.`,
        );
      }
    }

    await repository.delete({
      variant: { id: variant.id },
    });

    await repository.save(
      values.map((attributeValue) =>
        repository.create({
          variant,
          attributeValue,
        }),
      ),
    );
  }

  /**
   * Applies stock quantity deltas to a product variant across warehouses.
   *
   * Warehouse rows are locked before stock changes to prevent concurrent
   * warehouse deactivation or deletion during inventory operations.
   *
   * Existing stock rows are also locked before their quantities are updated.
   * Every non-zero quantity delta creates a corresponding inventory movement.
   *
   * @param manager Transaction-scoped entity manager.
   * @param variant Target product variant.
   * @param stockUpdates Warehouse quantity deltas.
   *
   * @throws BadRequestException When duplicate warehouses are supplied,
   * a warehouse is inactive, stock becomes negative, or reserved stock
   * constraints would be violated.
   * @throws NotFoundException When a referenced warehouse cannot be found.
   */
  private async applyStockDeltas(
    manager: EntityManager,
    variant: ProductVariant,
    stockUpdates: UpdateVariantStockDto[],
  ): Promise<void> {
    if (!stockUpdates.length) {
      return;
    }

    // Validate that each warehouse appears only once.
    const warehouseIds = stockUpdates.map((item) => item.warehouseId);

    this.assertUnique(warehouseIds, 'Stock warehouse IDs');

    // Lock warehouses in a consistent order to reduce deadlock risk.
    const sortedWarehouseIds = [...warehouseIds].sort((a, b) => a - b);

    const warehouseRepository = manager.getRepository(Warehouse);

    const warehouses = await warehouseRepository
      .createQueryBuilder('warehouse')
      .where('warehouse.id IN (:...warehouseIds)', {
        warehouseIds: sortedWarehouseIds,
      })
      .andWhere('warehouse.active = :active', { active: true })
      .orderBy('warehouse.id', 'ASC')
      .setLock('pessimistic_write')
      .getMany();

    if (warehouses.length !== warehouseIds.length) {
      throw new BadRequestException(
        'One or more selected warehouses do not exist or are inactive.',
      );
    }

    const warehouseById = new Map(
      warehouses.map((warehouse) => [warehouse.id, warehouse]),
    );

    const stockRepository = manager.getRepository(InventoryStock);
    const movementRepository = manager.getRepository(InventoryMovement);

    for (const item of stockUpdates) {
      const delta = item.quantityDelta;

      // Zero delta does not require a stock update or movement record.
      if (delta === 0) {
        continue;
      }

      const warehouse = warehouseById.get(item.warehouseId);

      if (!warehouse) {
        throw new NotFoundException('Warehouse was not found.');
      }

      // Lock the existing stock row before calculating the new quantity.
      let stock = await stockRepository
        .createQueryBuilder('stock')
        .innerJoin('stock.variant', 'variant')
        .innerJoin('stock.warehouse', 'warehouse')
        .where('variant.id = :variantId', {
          variantId: variant.id,
        })
        .andWhere('warehouse.id = :warehouseId', {
          warehouseId: warehouse.id,
        })
        .setLock('pessimistic_write')
        .getOne();

      // A missing stock row can only be initialized by increasing stock.
      if (!stock) {
        if (delta < 0) {
          throw new BadRequestException(
            `Cannot decrease stock in warehouse "${warehouse.name}" because no stock record exists.`,
          );
        }

        stock = stockRepository.create({
          variant,
          warehouse,
          quantity: 0,
          reservedQuantity: 0,
        });
      }

      const beforeQuantity = stock.quantity;
      const afterQuantity = beforeQuantity + delta;

      // Stock quantity must never become negative.
      if (afterQuantity < 0) {
        throw new BadRequestException(
          `Stock in warehouse "${warehouse.name}" cannot become negative.`,
        );
      }

      // Available stock must remain at least equal to reserved stock.
      if (afterQuantity < stock.reservedQuantity) {
        throw new BadRequestException(
          `Stock in warehouse "${warehouse.name}" cannot be reduced below its reserved quantity.`,
        );
      }

      // Persist the updated stock quantity.
      stock.quantity = afterQuantity;

      await stockRepository.save(stock);

      // Record the inventory movement in the same transaction.
      await movementRepository.save(
        movementRepository.create({
          variantId: variant.id,
          variant,
          warehouseId: warehouse.id,
          warehouse,
          type: InventoryMovementType.ADJUSTMENT,
          quantity: Math.abs(delta),
          beforeQuantity,
          afterQuantity,
          referenceType: 'PRODUCT_UPDATE',
          referenceId: variant.productId,
          reason: 'Admin stock adjustment',
        }),
      );
    }
  }

  /**
   * Replaces all product-media associations.
   *
   * Existing Media records are preserved. Only their ProductMedia
   * associations are removed or recreated.
   *
   * Private media records, including payment receipts, cannot be attached
   * to products or exposed through public product responses.
   *
   * All media records are validated before existing associations are deleted.
   *
   * @param manager Transaction-scoped entity manager.
   * @param product Target product.
   * @param items New media associations.
   * @returns Resolves when the product-media associations have been replaced.
   * @throws NotFoundException When a referenced media record does not exist.
   * @throws BadRequestException When duplicate media IDs, multiple primary
   * media items, or private media records are supplied.
   */
  private async replaceMedia(
    manager: EntityManager,
    product: Product,
    items: CreateProductMediaDto[],
  ): Promise<void> {
    const repository = manager.getRepository(ProductMedia);

    const primaryItems = items.filter((item) => item.isPrimary === true);

    if (primaryItems.length > 1) {
      throw new BadRequestException(
        'Only one product media item can be marked as primary.',
      );
    }

    const mediaIds = items.map((item) => item.mediaId);
    this.assertUnique(mediaIds, 'Media IDs');

    const mediaRecords = mediaIds.length
      ? await manager.getRepository(Media).find({
          where: mediaIds.map((id) => ({ id })),
        })
      : [];

    if (mediaRecords.length !== mediaIds.length) {
      throw new NotFoundException(
        'One or more selected media records could not be found.',
      );
    }

    if (mediaRecords.some((media) => media.path.startsWith('private/'))) {
      throw new BadRequestException(
        'Private media records cannot be attached to products.',
      );
    }

    await repository.delete({
      product: { id: product.id },
    });

    if (!items.length) {
      return;
    }

    const mediaById = new Map(mediaRecords.map((media) => [media.id, media]));

    await repository.save(
      items.map((item, index) => {
        const media = mediaById.get(item.mediaId);

        if (!media) {
          throw new NotFoundException('Media record was not found.');
        }

        return repository.create({
          product,
          media,
          alt: item.alt ?? null,
          sortOrder: item.sortOrder ?? index,
          isPrimary:
            item.isPrimary ?? (primaryItems.length === 0 && index === 0),
        });
      }),
    );
  }

  /**
   * Replaces all product-level specifications.
   *
   * Only active PRODUCT-scoped attributes are accepted.
   *
   * Each attribute type has its own value representation:
   * - TEXT: textual value.
   * - NUMBER: numeric value.
   * - BOOLEAN: textual "true" or "false".
   * - SELECT / COLOR: one predefined attribute value.
   * - MULTI_SELECT: multiple predefined attribute values.
   *
   * All submitted attributes and values are validated before existing
   * specifications are deleted.
   *
   * The surrounding product update transaction guarantees that a failed
   * persistence operation rolls back the replacement.
   *
   * @param manager Transaction-scoped entity manager.
   * @param product Target product.
   * @param items New product specifications.
   */
  private async replaceSpecifications(
    manager: EntityManager,
    product: Product,
    items: CreateProductSpecificationDto[],
  ): Promise<void> {
    const repository = manager.getRepository(ProductSpecification);

    const attributeIds = items.map((item) => item.attributeId);
    this.assertUnique(attributeIds, 'Product specification attribute IDs');

    const attributes = attributeIds.length
      ? await manager.getRepository(Attribute).find({
          where: attributeIds.map((id) => ({ id })),
        })
      : [];

    if (attributes.length !== attributeIds.length) {
      throw new NotFoundException(
        'One or more specification attributes could not be found.',
      );
    }

    const attributeById = new Map(
      attributes.map((attribute) => [attribute.id, attribute]),
    );

    const valueIds = [
      ...new Set(
        items.flatMap((item) => [
          ...(item.attributeValueId != null ? [item.attributeValueId] : []),
          ...(item.attributeValueIds ?? []),
        ]),
      ),
    ];

    const values = valueIds.length
      ? await manager.getRepository(AttributeValue).find({
          where: valueIds.map((id) => ({ id })),
          relations: {
            attribute: true,
          },
        })
      : [];

    if (values.length !== valueIds.length) {
      throw new NotFoundException(
        'One or more specification attribute values could not be found.',
      );
    }

    const valueById = new Map(values.map((value) => [value.id, value]));

    /**
     * Validates and prepares all specifications before modifying
     * the existing database records.
     */
    const records = items.map((item) => {
      const attribute = attributeById.get(item.attributeId);

      if (!attribute) {
        throw new NotFoundException('Attribute was not found.');
      }

      if (!attribute.active) {
        throw new BadRequestException(
          `Attribute "${attribute.name}" is inactive.`,
        );
      }

      if (attribute.scope !== AttributeScope.PRODUCT) {
        throw new BadRequestException(
          `Attribute "${attribute.name}" is not a product specification attribute.`,
        );
      }

      const selectedValueIds = item.attributeValueIds ?? [];

      this.assertUnique(
        selectedValueIds,
        `Selected values for attribute "${attribute.name}"`,
      );

      const hasSingleValue = item.attributeValueId != null;
      const hasMultipleValues = selectedValueIds.length > 0;
      const hasTextValue = item.value != null;
      const hasNumericValue = item.numericValue != null;

      const rejectUnexpectedValues = (
        allow: Array<'single' | 'multiple' | 'text' | 'numeric'>,
      ) => {
        if (hasSingleValue && !allow.includes('single')) {
          throw new BadRequestException(
            `Attribute "${attribute.name}" does not accept a single predefined value.`,
          );
        }

        if (hasMultipleValues && !allow.includes('multiple')) {
          throw new BadRequestException(
            `Attribute "${attribute.name}" does not accept multiple predefined values.`,
          );
        }

        if (hasTextValue && !allow.includes('text')) {
          throw new BadRequestException(
            `Attribute "${attribute.name}" does not accept a textual value.`,
          );
        }

        if (hasNumericValue && !allow.includes('numeric')) {
          throw new BadRequestException(
            `Attribute "${attribute.name}" does not accept a numeric value.`,
          );
        }
      };

      let attributeValue: AttributeValue | null = null;
      let attributeValues: AttributeValue[] = [];
      let normalizedTextValue: string | null = null;
      let normalizedNumericValue: string | null = null;

      switch (attribute.type) {
        case AttributeType.TEXT: {
          rejectUnexpectedValues(['text']);

          if (!hasTextValue || !item.value?.trim()) {
            throw new BadRequestException(
              `Attribute "${attribute.name}" requires a textual value.`,
            );
          }

          normalizedTextValue = item.value.trim();
          break;
        }

        case AttributeType.NUMBER: {
          rejectUnexpectedValues(['numeric']);

          if (!hasNumericValue) {
            throw new BadRequestException(
              `Attribute "${attribute.name}" requires a numeric value.`,
            );
          }

          normalizedNumericValue = String(item.numericValue);
          break;
        }

        case AttributeType.BOOLEAN: {
          rejectUnexpectedValues(['text']);

          const booleanValue = item.value?.trim().toLowerCase();

          if (booleanValue !== 'true' && booleanValue !== 'false') {
            throw new BadRequestException(
              `Attribute "${attribute.name}" requires "true" or "false".`,
            );
          }

          normalizedTextValue = booleanValue;
          break;
        }

        case AttributeType.SELECT:
        case AttributeType.COLOR: {
          rejectUnexpectedValues(['single']);

          if (!hasSingleValue) {
            throw new BadRequestException(
              `Attribute "${attribute.name}" requires one predefined value.`,
            );
          }

          attributeValue = valueById.get(item.attributeValueId!) ?? null;

          if (!attributeValue) {
            throw new NotFoundException(
              `Attribute value "${item.attributeValueId}" was not found.`,
            );
          }

          if (attributeValue.attribute.id !== attribute.id) {
            throw new BadRequestException(
              `The selected value does not belong to attribute "${attribute.name}".`,
            );
          }

          break;
        }

        case AttributeType.MULTI_SELECT: {
          rejectUnexpectedValues(['multiple']);

          if (!hasMultipleValues) {
            throw new BadRequestException(
              `Attribute "${attribute.name}" requires at least one selected value.`,
            );
          }

          attributeValues = selectedValueIds.map((valueId) => {
            const selectedValue = valueById.get(valueId);

            if (!selectedValue) {
              throw new NotFoundException(
                `Attribute value "${valueId}" was not found.`,
              );
            }

            if (selectedValue.attribute.id !== attribute.id) {
              throw new BadRequestException(
                `A selected value does not belong to attribute "${attribute.name}".`,
              );
            }

            return selectedValue;
          });

          break;
        }

        default: {
          throw new BadRequestException(
            `Attribute "${attribute.name}" has an unsupported type.`,
          );
        }
      }

      return repository.create({
        product,
        attribute,
        attributeValue,
        attributeValues,
        value: normalizedTextValue,
        numericValue: normalizedNumericValue,
      });
    });

    /**
     * Existing records are deleted only after all new records
     * have passed validation.
     */
    await repository.delete({
      product: { id: product.id },
    });

    if (records.length > 0) {
      await repository.save(records);
    }
  }

  /**
   * Finds a category by ID and ensures that it is active.
   *
   * The lookup uses the transaction-scoped repository so all operations
   * involved in the product update share the same database transaction.
   *
   * @param manager Transaction-scoped entity manager.
   * @param id Category identifier.
   * @returns The matching active category.
   * @throws NotFoundException When the category does not exist.
   * @throws BadRequestException When the category is inactive.
   */
  private async getCategory(
    manager: EntityManager,
    id: number,
  ): Promise<Category> {
    const category = await manager.getRepository(Category).findOne({
      where: { id },
    });

    if (!category) {
      throw new NotFoundException(`Category ${id} was not found.`);
    }

    if (!category.active) {
      throw new BadRequestException(
        `Category "${category.name}" is inactive and cannot be assigned to a product.`,
      );
    }

    return category;
  }

  /**
   * Finds a brand by ID and ensures that it is active.
   *
   * Inactive brands cannot be assigned to products during updates.
   *
   * @param manager Transaction-scoped entity manager.
   * @param id Brand identifier.
   * @returns The matching active brand.
   * @throws NotFoundException When the brand does not exist.
   * @throws BadRequestException When the brand is inactive.
   */
  private async getBrand(manager: EntityManager, id: number): Promise<Brand> {
    const brand = await manager.getRepository(Brand).findOne({
      where: { id },
    });

    if (!brand) {
      throw new NotFoundException('برند موردنظر پیدا نشد');
    }

    if (!brand.active) {
      throw new BadRequestException(
        'امکان اختصاص برند غیرفعال به محصول وجود ندارد',
      );
    }

    return brand;
  }

  /**
   * Finds all requested active categories.
   *
   * Duplicate IDs are rejected before querying the database.
   *
   * @param manager Transaction-scoped entity manager.
   * @param ids Category identifiers.
   * @returns All requested active categories.
   * @throws NotFoundException When one or more categories do not exist.
   * @throws BadRequestException When IDs are duplicated or a category is inactive.
   */
  private async getCategories(
    manager: EntityManager,
    ids: number[],
  ): Promise<Category[]> {
    this.assertUnique(ids, 'Category IDs');

    if (!ids.length) {
      return [];
    }

    const categories = await manager.getRepository(Category).find({
      where: ids.map((id) => ({ id })),
    });

    if (categories.length !== ids.length) {
      throw new NotFoundException(
        'One or more selected categories could not be found.',
      );
    }

    const inactiveCategory = categories.find((category) => !category.active);

    if (inactiveCategory) {
      throw new BadRequestException(
        `Category "${inactiveCategory.name}" is inactive and cannot be assigned to a product.`,
      );
    }

    return categories;
  }

  /**
   * Generates an unused product slug while excluding the current product.
   *
   * Soft-deleted products are included in the uniqueness check because the
   * product slug column has a database-level unique constraint.
   *
   * Active redirect source paths are also treated as reserved URLs. A new
   * product must not claim a path that would immediately redirect visitors
   * to another destination.
   *
   * If the requested slug is unavailable, numeric suffixes are appended
   * until an available product slug and storefront path are found.
   *
   * @param manager Transaction-scoped entity manager.
   * @param source Explicit slug or product name.
   * @param currentProductId Product being updated.
   * @returns A unique URL-friendly product slug.
   */
  private async createUniqueSlug(
    manager: EntityManager,
    source: string,
    currentProductId: number,
  ): Promise<string> {
    const base = this.slugify(source) || 'product';
    const repository = manager.getRepository(Product);
    const redirectRepository = manager.getRepository(UrlRedirect);

    let slug = base;
    let suffix = 2;

    while (true) {
      /**
       * Include soft-deleted products because their slugs remain protected
       * by the products.slug unique database constraint.
       */
      const productSlugExists = await repository
        .createQueryBuilder('product')
        .withDeleted()
        .where('product.slug = :slug', { slug })
        .andWhere('product.id != :id', { id: currentProductId })
        .getExists();

      /**
       * A redirect source is a reserved public path. Reusing it would make
       * the newly assigned product URL resolve to the redirect destination
       * instead of the product page.
       */
      const redirectPathExists = await redirectRepository
        .createQueryBuilder('redirect')
        .where('redirect.fromPath = :fromPath', {
          fromPath: this.getProductPath(slug),
        })
        .getExists();

      if (!productSlugExists && !redirectPathExists) {
        break;
      }

      slug = `${base}-${suffix}`;
      suffix += 1;
    }

    return slug;
  }

  /**
   * Creates a permanent redirect when a product's public slug changes.
   *
   * Product URLs use the `/products/{slug}` route convention.
   *
   * The redirect is written through the transaction-scoped EntityManager,
   * ensuring the product update and URL migration either commit together or
   * roll back together.
   *
   * Existing active redirects from the old source path are soft-deleted
   * before the replacement is inserted. This prevents multiple active
   * redirect records from competing for the same source URL.
   *
   * Older redirects that point to the previous product path are retargeted
   * to the new path. This keeps older inbound links resolving directly to
   * the current product URL instead of building redirect chains.
   *
   * @param manager Transaction-scoped entity manager.
   * @param previousSlug Product slug before the update.
   * @param currentSlug Product slug after the update.
   * @returns Resolves when the redirect migration has been persisted.
   */
  private async createProductSlugRedirect(
    manager: EntityManager,
    previousSlug: string,
    currentSlug: string,
  ): Promise<void> {
    const previousPath = this.getProductPath(previousSlug);
    const currentPath = this.getProductPath(currentSlug);
    const repository = manager.getRepository(UrlRedirect);

    /**
     * Remove existing active redirect rules for the previous path.
     *
     * This handles cases where an administrator has already configured a
     * redirect for the same path or the product is assigned a previously
     * used slug.
     */
    await repository.softDelete({ fromPath: previousPath });

    /**
     * Flatten existing redirect chains.
     *
     * For example, if `/products/oldest` already redirects to
     * `/products/old`, and `/products/old` is now changing to
     * `/products/current`, the older redirect is updated to point directly
     * to `/products/current`.
     */
    const inboundRedirects = await repository.find({
      where: { toPath: previousPath },
      lock: { mode: 'pessimistic_write' },
    });

    if (inboundRedirects.length > 0) {
      for (const redirect of inboundRedirects) {
        redirect.toPath = currentPath;
      }

      await repository.save(inboundRedirects);
    }

    /**
     * Create the new permanent redirect.
     *
     * HTTP 301 is used because a product slug change represents a permanent
     * URL migration rather than a temporary relocation.
     */
    await repository.save(
      repository.create({
        fromPath: previousPath,
        toPath: currentPath,
        statusCode: 301,
      }),
    );
  }

  /**
   * Builds the relative storefront URL for a product slug.
   *
   * Keeping path construction in one place ensures slug collision checks
   * and generated redirects always use exactly the same route convention.
   *
   * @param slug Product URL slug.
   * @returns Product path without an origin or trailing slash.
   *
   * @example
   * getProductPath('a4-paper') // '/products/a4-paper'
   */
  private getProductPath(slug: string): string {
    return `/products/${slug}`;
  }

  /**
   * Converts Persian or Latin text into an ASCII URL slug.
   *
   * Persian characters are transliterated before normalization. Unsupported
   * characters and punctuation are converted into hyphen separators.
   *
   * The resulting slug is limited to 270 characters to match the product
   * entity's slug column length.
   *
   * @param value Source text.
   * @returns A normalized URL-friendly string.
   */
  private slugify(value: string): string {
    const transliteration: Record<string, string> = {
      آ: 'a',
      ا: 'a',
      ب: 'b',
      پ: 'p',
      ت: 't',
      ث: 's',
      ج: 'j',
      چ: 'ch',
      ح: 'h',
      خ: 'kh',
      د: 'd',
      ذ: 'z',
      ر: 'r',
      ز: 'z',
      ژ: 'zh',
      س: 's',
      ش: 'sh',
      ص: 's',
      ض: 'z',
      ط: 't',
      ظ: 'z',
      ع: '',
      غ: 'gh',
      ف: 'f',
      ق: 'gh',
      ک: 'k',
      گ: 'g',
      ل: 'l',
      م: 'm',
      ن: 'n',
      و: 'v',
      ه: 'h',
      ی: 'y',
      ي: 'y',
      ء: '',
      أ: 'a',
      إ: 'e',
      ؤ: 'o',
      ئ: 'y',
    };

    return [...value]
      .map((character) => transliteration[character] ?? character)
      .join('')
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 270)
      .replace(/-+$/g, '');
  }

  /**
   * Throws when an array contains duplicate values.
   *
   * This helper is used by update operations to validate identifiers and
   * other values that must be unique within a submitted collection.
   *
   * @template T Type of the values being checked.
   * @param values Values to validate.
   * @param label Human-readable field label.
   * @throws BadRequestException When duplicate values are found.
   */
  private assertUnique<T>(values: T[], label: string): void {
    if (new Set(values).size !== values.length) {
      throw new BadRequestException(`${label} must not contain duplicates.`);
    }
  }
}
