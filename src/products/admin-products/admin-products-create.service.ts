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

      const brand = dto.brandId
        ? await manager.getRepository(Brand).findOne({
            where: { id: dto.brandId },
          })
        : null;

      if (dto.brandId && !brand) {
        throw new NotFoundException('Brand was not found.');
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

    const defaultVariants = dto.variants.filter(
      (variant) => variant.isDefault === true,
    );

    if (defaultVariants.length > 1) {
      throw new BadRequestException(
        'Only one variant can be marked as the default variant.',
      );
    }

    const skus = dto.variants.map((variant) => variant.sku.trim());

    if (new Set(skus).size !== skus.length) {
      throw new BadRequestException(
        'Variant SKUs must be unique within the product.',
      );
    }

    const existingSkuCount = await manager
      .getRepository(ProductVariant)
      .createQueryBuilder('variant')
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
   * Creates all variants and their related initial records.
   *
   * @param manager Transaction-scoped entity manager.
   * @param product Persisted product.
   * @param dto Product creation data.
   */
  private async createVariants(
    manager: EntityManager,
    product: Product,
    dto: CreateProductDto,
  ): Promise<void> {
    const variantRepository = manager.getRepository(ProductVariant);
    const priceHistoryRepository = manager.getRepository(ProductPriceHistory);

    for (let index = 0; index < dto.variants.length; index += 1) {
      const variantDto = dto.variants[index];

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
          isDefault:
            variantDto.isDefault ??
            (index === 0 &&
              !dto.variants.some((item) => item.isDefault === true)),
          minOrderQuantity: variantDto.minOrderQuantity ?? 1,
          orderQuantityStep: variantDto.orderQuantityStep ?? 1,
          sortOrder: variantDto.sortOrder ?? index,
        }),
      );

      await priceHistoryRepository.save(
        priceHistoryRepository.create({
          variant,
          price: variant.price,
          comparePrice: variant.comparePrice,
          reason: 'Initial product price',
        }),
      );

      await this.createVariantAttributes(
        manager,
        variant,
        variantDto.attributes ?? [],
      );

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
   * Only values belonging to VARIANT-scoped attributes are accepted.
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

    const invalidValue = values.find(
      (value) => value.attribute.scope !== AttributeScope.VARIANT,
    );

    if (invalidValue) {
      throw new BadRequestException(
        `Attribute "${invalidValue.attribute.name}" is not a variant attribute.`,
      );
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
   * Stock quantities are initialized only during product creation. Later
   * stock changes must be represented by inventory movement operations.
   *
   * A zero quantity creates a stock row but does not create a movement,
   * because InventoryMovement requires a strictly positive quantity.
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

    const warehouseIds = stocks.map((item) => item.warehouseId);
    const warehouses = await manager.getRepository(Warehouse).find({
      where: warehouseIds.map((id) => ({ id, active: true })),
    });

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
   * Associates existing Media records with the product.
   *
   * At most one media item may be marked as primary. If the payload does not
   * specify a primary item, the first item becomes the primary media.
   *
   * @param manager Transaction-scoped entity manager.
   * @param product Persisted product.
   * @param dto Product creation data.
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
   * Only PRODUCT-scoped attributes are accepted.
   * Supports both single-value and multi-value attribute selections.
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
    const attributes = await manager.getRepository(Attribute).find({
      where: attributeIds.map((id) => ({ id })),
    });

    if (attributes.length !== new Set(attributeIds).size) {
      throw new NotFoundException(
        'One or more specification attributes could not be found.',
      );
    }

    const attributeById = new Map(
      attributes.map((attribute) => [attribute.id, attribute]),
    );

    /**
     * Collects all single and multiple selected value IDs.
     * A Set avoids duplicate database lookups.
     */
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

      if (attribute.scope !== AttributeScope.PRODUCT) {
        throw new BadRequestException(
          `Attribute "${attribute.name}" is not a product specification attribute.`,
        );
      }

      const selectedValueIds = item.attributeValueIds ?? [];

      if (
        attribute.type === AttributeType.MULTI_SELECT &&
        item.attributeValueId != null
      ) {
        throw new BadRequestException(
          `Attribute "${attribute.name}" requires multiple values through attributeValueIds.`,
        );
      }

      if (
        attribute.type !== AttributeType.MULTI_SELECT &&
        selectedValueIds.length > 0
      ) {
        throw new BadRequestException(
          `Attribute "${attribute.name}" does not support multiple values.`,
        );
      }

      const attributeValue =
        item.attributeValueId != null
          ? (valueById.get(item.attributeValueId) ?? null)
          : null;

      if (attributeValue && attributeValue.attribute.id !== attribute.id) {
        throw new BadRequestException(
          `The selected value does not belong to attribute "${attribute.name}".`,
        );
      }

      const attributeValues = selectedValueIds.map((valueId) => {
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

      return repository.create({
        product,
        attribute,
        attributeValue,
        attributeValues,
        value: item.value ?? null,
        numericValue:
          item.numericValue === undefined || item.numericValue === null
            ? null
            : String(item.numericValue),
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
