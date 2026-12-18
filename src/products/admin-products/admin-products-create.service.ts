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
import { ProductPriceHistory } from '../entities/product-price-history.entity';
import { ProductSpecification } from '../entities/product-specification.entity';
import { Product } from '../entities/product.entity';
import { ProductVariant } from '../entities/product-variant.entity';
import { ProductStatus } from '../enums/product-status.enum';

import { CreateProductDto } from '../dto/create-product.dto';
import { AttributeType } from '../../attributes/enums/attribute-type.enum';

/**
 * Creates products and their initial related records.
 *
 * All database writes for a product creation are executed through one
 * transaction. If validation or persistence of any related record fails,
 * the transaction is rolled back.
 *
 * This service does not upload files. Product media is connected through
 * existing Media records using their identifiers.
 */
@Injectable()
export class AdminProductsCreateService {
  constructor(private readonly transactionService: TransactionService) {}

  /**
   * Creates a product with its categories, variants, attributes, initial
   * inventory, media associations, specifications, and initial price history.
   *
   * The first variant is made the default variant when no variant is
   * explicitly marked as default.
   *
   * @param dto Product creation data.
   * @returns The newly created product with its main related records.
   */
  async create(dto: CreateProductDto): Promise<Product> {
    return this.transactionService.run(async (manager) => {
      await this.validateProductInput(manager, dto);

      const categoryIds = this.normalizeCategoryIds(
        dto.categoryIds ?? [],
        dto.primaryCategoryId,
      );

      const categories = categoryIds.length
        ? await manager.getRepository(Category).findByIds(categoryIds)
        : [];

      if (categories.length !== categoryIds.length) {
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

      const primaryCategory = dto.primaryCategoryId
        ? (categories.find(
            (category) => category.id === dto.primaryCategoryId,
          ) ??
          (await manager.getRepository(Category).findOne({
            where: { id: dto.primaryCategoryId },
          })))
        : null;

      if (dto.primaryCategoryId && !primaryCategory) {
        throw new NotFoundException('Primary category was not found.');
      }

      /**
       * Finds the requested brand and ensures it is active.
       *
       * Inactive brands cannot be assigned to newly created products.
       */
      const brand = dto.brandId
        ? await manager.getRepository(Brand).findOne({
            where: { id: dto.brandId },
          })
        : null;

      if (dto.brandId && !brand) {
        throw new NotFoundException('برند موردنظر پیدا نشد');
      }

      if (brand && !brand.active) {
        throw new BadRequestException(
          'امکان اختصاص برند غیرفعال به محصول وجود ندارد',
        );
      }

      const slug = await this.createUniqueSlug(manager, dto.slug || dto.name);

      const productRepository = manager.getRepository(Product);

      const product = await productRepository.save(
        productRepository.create({
          name: dto.name.trim(),
          slug,
          description: dto.description ?? null,
          shortDescription: dto.shortDescription ?? null,
          status: dto.status ?? ProductStatus.DRAFT,
          featured: dto.featured ?? false,
          primaryCategory,
          brand,
          categories,
        }),
      );

      await this.createVariants(manager, product, dto);
      await this.createMedia(manager, product, dto);
      await this.createSpecifications(manager, product, dto);

      const createdProduct = await productRepository.findOne({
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

      if (!createdProduct) {
        throw new NotFoundException(
          'The product was created but could not be retrieved.',
        );
      }

      return createdProduct;
    });
  }

  /**
   * Validates payload-level rules before creating any records.
   *
   * Ensures that:
   * - At least one variant is provided.
   * - At least one variant is active.
   * - Only one variant can be the default variant.
   * - Variant SKUs are unique within the product and database.
   * - Category, media, specification, attribute and warehouse IDs
   *   are not duplicated.
   *
   * @param manager Transaction-scoped entity manager.
   * @param dto Product creation data.
   */
  private async validateProductInput(
    manager: EntityManager,
    dto: CreateProductDto,
  ): Promise<void> {
    if (!dto.variants?.length) {
      throw new BadRequestException(
        'A product must have at least one variant.',
      );
    }

    /**
     * Ensures that a newly created product has at least one active variant.
     */
    const hasActiveVariant = dto.variants.some(
      (variant) => variant.active !== false,
    );

    if (!hasActiveVariant) {
      throw new BadRequestException(
        'A product must have at least one active variant.',
      );
    }

    const defaultVariants = dto.variants.filter(
      (variant) => variant.isDefault === true,
    );

    if (defaultVariants.length > 1) {
      throw new BadRequestException(
        'Only one variant can be marked as the default variant.',
      );
    }

    if (defaultVariants.some((variant) => variant.active === false)) {
      throw new BadRequestException('The default variant must be active.');
    }

    const skus = dto.variants.map((variant) => variant.sku.trim());

    if (new Set(skus).size !== skus.length) {
      throw new BadRequestException(
        'Variant SKUs must be unique within the product.',
      );
    }

    /**
     * Includes soft-deleted variants because their SKUs remain reserved
     * by the database unique index.
     */
    const existingSkuCount = await manager
      .getRepository(ProductVariant)
      .createQueryBuilder('variant')
      .withDeleted()
      .where('variant.sku IN (:...skus)', { skus })
      .getCount();

    if (existingSkuCount > 0) {
      throw new BadRequestException(
        'One or more variant SKUs are already in use.',
      );
    }

    const categoryIds = this.normalizeCategoryIds(
      dto.categoryIds ?? [],
      dto.primaryCategoryId,
    );

    this.assertUnique(categoryIds, 'Category IDs');

    const mediaIds = (dto.media ?? []).map((item) => item.mediaId);
    this.assertUnique(mediaIds, 'Media IDs');

    const specificationAttributeIds = (dto.specifications ?? []).map(
      (item) => item.attributeId,
    );

    this.assertUnique(
      specificationAttributeIds,
      'Product specification attribute IDs',
    );

    for (const variant of dto.variants) {
      const attributeValueIds = (variant.attributes ?? []).map(
        (item) => item.attributeValueId,
      );

      this.assertUnique(
        attributeValueIds,
        `Attribute values for variant "${variant.sku}"`,
      );

      const warehouseIds = (variant.stocks ?? []).map(
        (item) => item.warehouseId,
      );

      this.assertUnique(
        warehouseIds,
        `Warehouse IDs for variant "${variant.sku}"`,
      );
    }
  }

  /**
   * Returns unique category identifiers and includes the primary category
   * in the product's category associations when it is not already present.
   *
   * @param categoryIds Requested category identifiers.
   * @param primaryCategoryId Optional primary category identifier.
   */
  private normalizeCategoryIds(
    categoryIds: number[],
    primaryCategoryId?: number | null,
  ): number[] {
    const normalized = [...categoryIds];

    if (primaryCategoryId && !normalized.includes(primaryCategoryId)) {
      normalized.push(primaryCategoryId);
    }

    return normalized;
  }

  /**
   * Creates all variants belonging to a newly created product.
   *
   * For every variant, this method:
   * - Validates the maximum online purchase quantity.
   * - Determines whether the variant is the product's default variant.
   * - Creates and persists the variant.
   * - Records its initial price history.
   * - Creates its attribute relationships.
   * - Creates its initial warehouse stock allocations.
   *
   * The operation uses the provided EntityManager so all changes
   * participate in the parent product creation transaction.
   *
   * @param manager - Transaction-scoped TypeORM entity manager.
   * @param product - Newly created parent product.
   * @param dto - Product creation data containing its variants.
   * @returns A promise that resolves when all variants are created.
   * @throws BadRequestException When a variant has an invalid online quantity limit.
   */
  private async createVariants(
    manager: EntityManager,
    product: Product,
    dto: CreateProductDto,
  ): Promise<void> {
    const variantRepository = manager.getRepository(ProductVariant);
    const priceHistoryRepository = manager.getRepository(ProductPriceHistory);

    /**
     * Prefer an explicitly selected default variant.
     * If none is selected, use the first active variant.
     */
    const explicitDefaultIndex = dto.variants.findIndex(
      (variant) => variant.isDefault === true,
    );

    const fallbackDefaultIndex = dto.variants.findIndex(
      (variant) => variant.active !== false,
    );

    const defaultVariantIndex =
      explicitDefaultIndex >= 0 ? explicitDefaultIndex : fallbackDefaultIndex;

    /**
     * Create each variant and its dependent records sequentially
     * within the current database transaction.
     */
    for (let index = 0; index < dto.variants.length; index += 1) {
      const variantDto = dto.variants[index];

      /**
       * Ensure every variant has a valid positive integer limit
       * for online purchases.
       */
      if (
        !Number.isInteger(variantDto.maxOnlineOrderQuantity) ||
        variantDto.maxOnlineOrderQuantity < 1
      ) {
        throw new BadRequestException(
          `Variant ${index + 1} must have a valid maximum online order quantity.`,
        );
      }

      /**
       * Persist the variant with its pricing, ordering rules,
       * activation state, and online purchase limit.
       */
      const variant = await variantRepository.save(
        variantRepository.create({
          product,
          sku: variantDto.sku.trim(),
          barcode: variantDto.barcode ?? null,
          price: String(variantDto.price),
          comparePrice:
            variantDto.comparePrice === undefined ||
            variantDto.comparePrice === null
              ? null
              : String(variantDto.comparePrice),
          active: variantDto.active ?? true,
          isDefault: index === defaultVariantIndex,
          minOrderQuantity: variantDto.minOrderQuantity ?? 1,
          orderQuantityStep: variantDto.orderQuantityStep ?? 1,
          maxOnlineOrderQuantity: variantDto.maxOnlineOrderQuantity,
          sortOrder: variantDto.sortOrder ?? index,
        }),
      );

      /**
       * Record the initial price so future price changes
       * can be tracked independently.
       */
      await priceHistoryRepository.save(
        priceHistoryRepository.create({
          variant,
          price: variant.price,
          comparePrice: variant.comparePrice,
          reason: 'Initial product price',
        }),
      );

      /**
       * Create the attribute values associated with this variant.
       */
      await this.createVariantAttributes(
        manager,
        variant,
        variantDto.attributes ?? [],
      );

      /**
       * Create the initial stock allocations for the variant.
       */
      await this.createInitialStocks(
        manager,
        variant,
        variantDto.stocks ?? [],
        product.id,
      );
    }
  }

  /**
   * Connects existing attribute values to a newly created variant.
   *
   * Only active VARIANT-scoped attributes with selectable types are accepted.
   * A SELECT or COLOR attribute can have only one selected value per variant.
   * MULTI_SELECT attributes can have multiple selected values.
   *
   * @param manager Transaction-scoped entity manager.
   * @param variant Persisted variant.
   * @param attributes Variant attribute assignments.
   */
  private async createVariantAttributes(
    manager: EntityManager,
    variant: ProductVariant,
    attributes: Array<{ attributeValueId: number }>,
  ): Promise<void> {
    if (!attributes.length) {
      return;
    }

    const ids = attributes.map((item) => item.attributeValueId);

    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException(
        'Duplicate variant attribute value IDs are not allowed.',
      );
    }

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

    const repository = manager.getRepository(VariantAttributeValue);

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
   * Creates initial stock rows and corresponding inventory movements.
   *
   * Warehouse rows are locked before stock creation. This prevents a warehouse
   * from being deactivated or deleted while initial inventory is being assigned.
   *
   * @param manager Transaction-scoped entity manager.
   * @param variant Persisted product variant.
   * @param stocks Initial warehouse quantities.
   * @param productId Product identifier used as the movement reference.
   */
  private async createInitialStocks(
    manager: EntityManager,
    variant: ProductVariant,
    stocks: Array<{ warehouseId: number; quantity: number }>,
    productId: number,
  ): Promise<void> {
    if (!stocks.length) {
      return;
    }

    const warehouseIds = [
      ...new Set(stocks.map((item) => item.warehouseId)),
    ].sort((a, b) => a - b);

    if (warehouseIds.length !== stocks.length) {
      throw new BadRequestException('Duplicate warehouse IDs are not allowed.');
    }

    const warehouses = await manager
      .getRepository(Warehouse)
      .createQueryBuilder('warehouse')
      .where('warehouse.id IN (:...warehouseIds)', { warehouseIds })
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

    for (const item of stocks) {
      const warehouse = warehouseById.get(item.warehouseId);

      if (!warehouse) {
        throw new NotFoundException('Warehouse was not found.');
      }

      const quantity = item.quantity;

      await stockRepository.save(
        stockRepository.create({
          variant,
          warehouse,
          quantity,
          reservedQuantity: 0,
        }),
      );

      if (quantity <= 0) {
        continue;
      }

      await movementRepository.save(
        movementRepository.create({
          variantId: variant.id,
          variant,
          warehouseId: warehouse.id,
          warehouse,
          type: InventoryMovementType.ADJUSTMENT,
          quantity,
          beforeQuantity: 0,
          afterQuantity: quantity,
          referenceType: 'PRODUCT_CREATE',
          referenceId: productId,
          reason: 'Initial stock allocation',
        }),
      );
    }
  }

  /**
   * Associates existing public Media records with the product.
   *
   * At most one media item may be marked as primary. If the payload does not
   * specify a primary item, the first item becomes the primary media.
   *
   * Private media records, including payment receipts, cannot be attached
   * to products or exposed through public product responses.
   *
   * @param manager Transaction-scoped entity manager.
   * @param product Persisted product.
   * @param dto Product creation data.
   * @throws NotFoundException When a referenced media record does not exist.
   * @throws BadRequestException When private media is selected.
   */
  private async createMedia(
    manager: EntityManager,
    product: Product,
    dto: CreateProductDto,
  ): Promise<void> {
    const items = dto.media ?? [];

    if (!items.length) {
      return;
    }

    const primaryItems = items.filter((item) => item.isPrimary === true);

    if (primaryItems.length > 1) {
      throw new BadRequestException(
        'Only one product media item can be marked as primary.',
      );
    }

    const mediaIds = items.map((item) => item.mediaId);
    const mediaRecords = await manager.getRepository(Media).find({
      where: mediaIds.map((id) => ({ id })),
    });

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

    const mediaById = new Map(mediaRecords.map((media) => [media.id, media]));
    const repository = manager.getRepository(ProductMedia);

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
   * Creates product-level specifications.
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
   * All attributes and values are validated before persistence.
   *
   * @param manager Transaction-scoped entity manager.
   * @param product Persisted product.
   * @param dto Product creation data.
   */
  private async createSpecifications(
    manager: EntityManager,
    product: Product,
    dto: CreateProductDto,
  ): Promise<void> {
    const items = dto.specifications ?? [];

    if (!items.length) {
      return;
    }

    const attributeIds = items.map((item) => item.attributeId);

    if (new Set(attributeIds).size !== attributeIds.length) {
      throw new BadRequestException(
        'Duplicate product specification attribute IDs are not allowed.',
      );
    }

    const attributes = await manager.getRepository(Attribute).find({
      where: attributeIds.map((id) => ({ id })),
    });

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

    const repository = manager.getRepository(ProductSpecification);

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

          if (new Set(selectedValueIds).size !== selectedValueIds.length) {
            throw new BadRequestException(
              `Duplicate selected values are not allowed for attribute "${attribute.name}".`,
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

    await repository.save(records);
  }

  /**
   * Generates an unused product slug.
   *
   * Persian characters are transliterated before non-ASCII characters are
   * removed. A numeric suffix is appended when the base slug is already used.
   *
   * @param manager Transaction-scoped entity manager.
   * @param source Explicit slug or product name.
   */
  private async createUniqueSlug(
    manager: EntityManager,
    source: string,
  ): Promise<string> {
    const base = this.slugify(source) || 'product';
    const repository = manager.getRepository(Product);

    let slug = base;
    let suffix = 2;

    while (
      await repository
        .createQueryBuilder('product')
        .withDeleted()
        .where('product.slug = :slug', { slug })
        .getExists()
    ) {
      slug = `${base}-${suffix}`;
      suffix += 1;
    }

    return slug;
  }

  /**
   * Converts a Persian or Latin string into a URL-friendly ASCII slug.
   *
   * @param value Source text.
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

    const normalized = [...value]
      .map((character) => transliteration[character] ?? character)
      .join('')
      .toLowerCase();

    return normalized
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 270)
      .replace(/-+$/g, '');
  }

  /**
   * Throws when an array contains duplicate identifiers.
   *
   * @param values Values to validate.
   * @param label Human-readable field label used in the error.
   */
  private assertUnique(values: number[], label: string): void {
    if (new Set(values).size !== values.length) {
      throw new BadRequestException(`${label} must not contain duplicates.`);
    }
  }
}
