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
import { CreateProductMediaDto } from '../dto/create-product-media.dto';
import { CreateProductSpecificationDto } from '../dto/create-product-specification.dto';
import { CreateVariantAttributeDto } from '../dto/create-variant-attribute.dto';
import { UpdateProductDto } from '../dto/update-product.dto';
import { UpdateProductVariantDto } from '../dto/update-product-variant.dto';
import { UpdateVariantStockDto } from '../dto/update-variant-stock.dto';

/**
 * Updates products and their associated administrative records.
 *
 * All changes are executed in a single database transaction.
 *
 * PATCH semantics:
 * - An omitted relation array is left unchanged.
 * - An empty relation array removes its removable associations.
 * - Variants omitted from a supplied variants array are deactivated instead
 *   of being physically deleted, preserving historical references.
 * - Stock changes are represented by inventory movements and never by
 *   directly overwriting stock quantities.
 */
@Injectable()
export class AdminProductsUpdateService {
  constructor(private readonly transactionService: TransactionService) {}

  /**
   * Updates a product and any related sections supplied in the payload.
   *
   * @param id Product identifier.
   * @param dto Partial product update data.
   * @returns Updated product with its administrative relations.
   * @throws NotFoundException When the product does not exist.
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

      if (dto.variants !== undefined) {
        await this.updateVariants(manager, product, dto.variants);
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
   * @param manager Transaction-scoped entity manager.
   * @param product Product being updated.
   * @param variantDtos Submitted variant data.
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

    const submittedSkus = variantDtos
      .map((item) => item.sku)
      .filter((sku): sku is string => sku !== undefined);

    this.assertUnique(
      submittedSkus.map((sku) => sku.trim()),
      'Variant SKUs',
    );

    const defaultCount = variantDtos.filter(
      (item) => item.isDefault === true,
    ).length;

    if (defaultCount > 1) {
      throw new BadRequestException(
        'Only one variant can be marked as the default variant.',
      );
    }

    const defaultVariant = existingVariants.find(
      (variant) => variant.isDefault && variant.active,
    );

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

    const submittedIdSet = new Set(submittedIds);

    for (const variant of existingVariants) {
      if (!submittedIdSet.has(variant.id)) {
        variant.active = false;
        variant.isDefault = false;
        await repository.save(variant);
      }
    }

    const currentVariants = await repository.find({
      where: { productId: product.id },
    });

    const activeVariants = currentVariants.filter((variant) => variant.active);

    if (!activeVariants.length) {
      throw new BadRequestException(
        'A product must have at least one active variant.',
      );
    }

    const activeDefaultVariants = activeVariants.filter(
      (variant) => variant.isDefault,
    );

    if (activeDefaultVariants.length > 1) {
      throw new BadRequestException(
        'Only one active variant can be the default variant.',
      );
    }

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
   * Updates scalar fields and optional related sections of an existing
   * variant.
   *
   * Price history is appended only when the price or compare price changes.
   *
   * @param manager Transaction-scoped entity manager.
   * @param variant Existing persisted variant.
   * @param dto Submitted variant update data.
   */
  private async updateVariant(
    manager: EntityManager,
    variant: ProductVariant,
    dto: UpdateProductVariantDto,
  ): Promise<void> {
    const oldPrice = variant.price;
    const oldComparePrice = variant.comparePrice;

    if (dto.sku !== undefined) {
      variant.sku = dto.sku.trim();
    }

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

    if (dto.active !== undefined) {
      variant.active = dto.active;
    }

    if (dto.isDefault !== undefined) {
      variant.isDefault = dto.isDefault;
    }

    if (dto.minOrderQuantity !== undefined) {
      variant.minOrderQuantity = dto.minOrderQuantity;
    }

    if (dto.orderQuantityStep !== undefined) {
      variant.orderQuantityStep = dto.orderQuantityStep;
    }

    if (dto.sortOrder !== undefined) {
      variant.sortOrder = dto.sortOrder;
    }

    await manager.getRepository(ProductVariant).save(variant);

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

    if (dto.attributes !== undefined) {
      await this.replaceVariantAttributes(manager, variant, dto.attributes);
    }

    if (dto.stocks !== undefined) {
      await this.applyStockDeltas(manager, variant, dto.stocks);
    }
  }

  /**
   * Creates a new variant during a product update.
   *
   * New variants receive an initial price-history record. Any supplied stock
   * changes are applied from a zero starting quantity through inventory
   * movements.
   *
   * @param manager Transaction-scoped entity manager.
   * @param product Parent product.
   * @param dto New variant data.
   */
  private async createVariant(
    manager: EntityManager,
    product: Product,
    dto: UpdateProductVariantDto,
  ): Promise<void> {
    if (!dto.sku || dto.price === undefined) {
      throw new BadRequestException(
        'A new variant requires both SKU and price.',
      );
    }

    const repository = manager.getRepository(ProductVariant);

    const existingSku = await repository.findOne({
      where: { sku: dto.sku.trim() },
    });

    if (existingSku) {
      throw new BadRequestException(
        `Variant SKU "${dto.sku}" is already in use.`,
      );
    }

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
        sortOrder: dto.sortOrder ?? null,
      }),
    );

    await manager.getRepository(ProductPriceHistory).save(
      manager.getRepository(ProductPriceHistory).create({
        variant,
        price: variant.price,
        comparePrice: variant.comparePrice,
        reason: 'Initial variant price',
      }),
    );

    if (dto.attributes !== undefined) {
      await this.replaceVariantAttributes(manager, variant, dto.attributes);
    }

    if (dto.stocks !== undefined) {
      await this.applyStockDeltas(manager, variant, dto.stocks);
    }
  }

  /**
   * Replaces all attribute-value associations for a variant.
   *
   * Only values belonging to VARIANT-scoped attributes are accepted.
   *
   * @param manager Transaction-scoped entity manager.
   * @param variant Target variant.
   * @param attributes Submitted attribute assignments.
   */
  private async replaceVariantAttributes(
    manager: EntityManager,
    variant: ProductVariant,
    attributes: CreateVariantAttributeDto[],
  ): Promise<void> {
    const repository = manager.getRepository(VariantAttributeValue);

    await repository.delete({
      variant: { id: variant.id },
    });

    if (!attributes.length) {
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

    const invalidValue = values.find(
      (value) => value.attribute.scope !== AttributeScope.VARIANT,
    );

    if (invalidValue) {
      throw new BadRequestException(
        `Attribute "${invalidValue.attribute.name}" is not a variant attribute.`,
      );
    }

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
   * Applies stock quantity deltas to a variant in the requested warehouses.
   *
   * Every non-zero delta creates an InventoryMovement record. A decrease is
   * rejected if it would reduce physical quantity below reserved quantity.
   *
   * @param manager Transaction-scoped entity manager.
   * @param variant Target variant.
   * @param stockUpdates Warehouse quantity deltas.
   */
  private async applyStockDeltas(
    manager: EntityManager,
    variant: ProductVariant,
    stockUpdates: UpdateVariantStockDto[],
  ): Promise<void> {
    const warehouseIds = stockUpdates.map((item) => item.warehouseId);
    this.assertUnique(warehouseIds, 'Stock warehouse IDs');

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

    for (const item of stockUpdates) {
      const delta = item.quantityDelta;

      if (delta === 0) {
        continue;
      }

      const warehouse = warehouseById.get(item.warehouseId);

      if (!warehouse) {
        throw new NotFoundException('Warehouse was not found.');
      }

      let stock = await stockRepository.findOne({
        where: {
          variant: { id: variant.id },
          warehouse: { id: warehouse.id },
        },
        lock: { mode: 'pessimistic_write' },
      });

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

      if (afterQuantity < 0) {
        throw new BadRequestException(
          `Stock in warehouse "${warehouse.name}" cannot become negative.`,
        );
      }

      if (afterQuantity < stock.reservedQuantity) {
        throw new BadRequestException(
          `Stock in warehouse "${warehouse.name}" cannot be reduced below its reserved quantity.`,
        );
      }

      stock.quantity = afterQuantity;
      await stockRepository.save(stock);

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
   * @param manager Transaction-scoped entity manager.
   * @param product Target product.
   * @param items New media associations.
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
   * Replaces product-level specifications.
   *
   * Only PRODUCT-scoped attributes are accepted. An attribute value, when
   * supplied, must belong to the same attribute.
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

    const valueIds = items
      .map((item) => item.attributeValueId)
      .filter((id): id is number => id !== undefined && id !== null);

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

    const attributeById = new Map(
      attributes.map((attribute) => [attribute.id, attribute]),
    );
    const valueById = new Map(values.map((value) => [value.id, value]));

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

      const attributeValue =
        item.attributeValueId !== undefined && item.attributeValueId !== null
          ? (valueById.get(item.attributeValueId) ?? null)
          : null;

      if (attributeValue && attributeValue.attribute.id !== attribute.id) {
        throw new BadRequestException(
          `The selected value does not belong to attribute "${attribute.name}".`,
        );
      }

      return repository.create({
        product,
        attribute,
        attributeValue,
        value: item.value ?? null,
        numericValue:
          item.numericValue === undefined || item.numericValue === null
            ? null
            : String(item.numericValue),
      });
    });

    await repository.delete({
      product: { id: product.id },
    });

    if (records.length) {
      await repository.save(records);
    }
  }

  /**
   * Finds a category by ID.
   *
   * @param manager Transaction-scoped entity manager.
   * @param id Category identifier.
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

    return category;
  }

  /**
   * Finds a brand by ID.
   *
   * @param manager Transaction-scoped entity manager.
   * @param id Brand identifier.
   */
  private async getBrand(manager: EntityManager, id: number): Promise<Brand> {
    const brand = await manager.getRepository(Brand).findOne({
      where: { id },
    });

    if (!brand) {
      throw new NotFoundException(`Brand ${id} was not found.`);
    }

    return brand;
  }

  /**
   * Finds all requested categories and validates that every ID exists.
   *
   * @param manager Transaction-scoped entity manager.
   * @param ids Category identifiers.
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

    return categories;
  }

  /**
   * Generates an unused product slug while excluding the current product.
   *
   * Soft-deleted products are included in the uniqueness check because the
   * product slug column has a database-level unique constraint.
   *
   * @param manager Transaction-scoped entity manager.
   * @param source Explicit slug or product name.
   * @param currentProductId Product being updated.
   */
  private async createUniqueSlug(
    manager: EntityManager,
    source: string,
    currentProductId: number,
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
        .andWhere('product.id != :id', { id: currentProductId })
        .getExists()
    ) {
      slug = `${base}-${suffix}`;
      suffix += 1;
    }

    return slug;
  }

  /**
   * Converts Persian or Latin text into an ASCII URL slug.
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
   * @template T Type of the values being checked.
   * @param values Values to validate.
   * @param label Human-readable field label.
   */
  private assertUnique<T>(values: T[], label: string): void {
    if (new Set(values).size !== values.length) {
      throw new BadRequestException(`${label} must not contain duplicates.`);
    }
  }
}
