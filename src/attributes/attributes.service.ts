import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';

import { Attribute } from './entities/attribute.entity';
import { AttributeValue } from './entities/attribute-value.entity';
import { VariantAttributeValue } from './entities/variant-attribute-value.entity';
import { ProductSpecification } from '../products/entities/product-specification.entity';

import { AttributeType } from './enums/attribute-type.enum';

import { CreateAttributeDto } from './dto/create-attribute.dto';
import { UpdateAttributeDto } from './dto/update-attribute.dto';
import { CreateAttributeValueDto } from './dto/create-attribute-value.dto';
import { UpdateAttributeValueDto } from './dto/update-attribute-value.dto';
import { AttributeScope } from './enums/attribute-scope.enum';
import {
  AttributeResponse,
  AttributeValueResponse,
  toAttributeResponse,
  toAttributeValueResponse,
} from './attribute-response.mapper';

/**
 * Implements administrative business logic for catalog attributes and values.
 *
 * An Attribute defines a reusable characteristic of a product or variant.
 * AttributeValue stores predefined selectable options belonging to an
 * attribute.
 *
 * The service is responsible for:
 * - Creating and maintaining attribute definitions.
 * - Managing selectable values belonging to attributes.
 * - Enforcing uniqueness, including soft-deleted records.
 * - Preventing invalid scope and type changes.
 * - Preventing deletion of records referenced by products or variants.
 * - Translating database duplicate-key errors into API conflicts.
 */
@Injectable()
export class AttributesService {
  constructor(
    /**
     * Repository for attribute definitions.
     */
    @InjectRepository(Attribute)
    private readonly attributesRepository: Repository<Attribute>,

    /**
     * Repository for predefined attribute values.
     */
    @InjectRepository(AttributeValue)
    private readonly valuesRepository: Repository<AttributeValue>,

    /**
     * Repository for variant-to-attribute-value assignments.
     */
    @InjectRepository(VariantAttributeValue)
    private readonly variantValuesRepository: Repository<VariantAttributeValue>,

    /**
     * Repository for product-level attribute specifications.
     */
    @InjectRepository(ProductSpecification)
    private readonly specificationsRepository: Repository<ProductSpecification>,
  ) {}

  /**
   * Retrieves all attributes together with their selectable values.
   *
   * Both attributes and values are ordered by sortOrder and then ID.
   *
   * @returns Approved attribute response records.
   */
  async findAll(): Promise<AttributeResponse[]> {
    const attributes = await this.attributesRepository.find({
      relations: {
        values: true,
      },
      order: {
        sortOrder: 'ASC',
        id: 'ASC',
        values: {
          sortOrder: 'ASC',
          id: 'ASC',
        },
      },
    });

    return attributes.map(toAttributeResponse);
  }

  /**
   * Retrieves one attribute and its selectable values.
   *
   * @param id - Attribute primary key.
   * @returns The requested attribute.
   * @throws NotFoundException If the attribute does not exist.
   */
  async findOne(id: number): Promise<Attribute> {
    const attribute = await this.attributesRepository.findOne({
      where: { id },
      relations: {
        values: true,
      },
      order: {
        values: {
          sortOrder: 'ASC',
          id: 'ASC',
        },
      },
    });

    if (!attribute) {
      throw new NotFoundException('ویژگی موردنظر پیدا نشد.');
    }

    return attribute;
  }

  /**
   * Retrieves one attribute with its selectable values as an approved API response.
   *
   * @param id - Attribute primary key.
   * @returns Approved attribute response.
   */
  async findOneResponse(id: number): Promise<AttributeResponse> {
    const attribute = await this.findOne(id);

    return toAttributeResponse(attribute);
  }

  /**
   * Creates a new attribute definition.
   *
   * @param dto - Validated attribute creation payload.
   * @returns Approved attribute response.
   * @throws ConflictException If the slug is already used.
   * @throws BadRequestException If the type and scope combination is invalid.
   */
  async create(dto: CreateAttributeDto): Promise<AttributeResponse> {
    const name = dto.name.trim();
    const slug = dto.slug.trim();

    this.assertValidAttributeConfiguration(dto.type, dto.scope);

    await this.assertUniqueAttributeSlug(slug);

    const attribute = this.attributesRepository.create({
      name,
      slug,
      type: dto.type,
      scope: dto.scope,
      unit: dto.unit?.trim() || null,
      filterable: dto.filterable ?? false,
      searchable: dto.searchable ?? false,
      sortOrder: dto.sortOrder ?? 0,
      active: dto.active ?? true,
    });

    try {
      const savedAttribute = await this.attributesRepository.save(attribute);

      return toAttributeResponse(savedAttribute);
    } catch (error) {
      this.handleDuplicateEntry(error, 'ویژگی دیگری با این شناسه وجود دارد.');
    }
  }

  /**
   * Applies a partial update to an existing attribute.
   *
   * Scope and type changes are rejected when active or historical
   * catalog data depends on the current configuration.
   *
   * @param id - Attribute primary key.
   * @param dto - Fields to update.
   * @returns Approved updated attribute response.
   */
  async update(
    id: number,
    dto: UpdateAttributeDto,
  ): Promise<AttributeResponse> {
    const attribute = await this.findOne(id);

    const nextType = dto.type ?? attribute.type;
    const nextScope = dto.scope ?? attribute.scope;

    this.assertValidAttributeConfiguration(nextType, nextScope);

    if (dto.slug !== undefined) {
      const slug = dto.slug.trim();

      if (slug !== attribute.slug) {
        await this.assertUniqueAttributeSlug(slug, id);
        attribute.slug = slug;
      }
    }

    if (dto.scope !== undefined && dto.scope !== attribute.scope) {
      const [variantUsage, specificationUsage] = await Promise.all([
        this.variantValuesRepository.count({
          where: {
            attributeValue: {
              attribute: { id },
            },
          },
          withDeleted: true,
        }),
        this.specificationsRepository.count({
          where: {
            attribute: { id },
          },
          withDeleted: true,
        }),
      ]);

      if (variantUsage > 0 || specificationUsage > 0) {
        throw new BadRequestException(
          'نوع کاربرد این ویژگی به دلیل استفاده در محصولات یا تنوع‌ها قابل تغییر نیست.',
        );
      }

      attribute.scope = dto.scope;
    }

    if (dto.type !== undefined && dto.type !== attribute.type) {
      const [valueCount, variantUsage, specificationUsage] = await Promise.all([
        this.valuesRepository.count({
          where: {
            attribute: { id },
          },
          withDeleted: true,
        }),
        this.variantValuesRepository.count({
          where: {
            attributeValue: {
              attribute: { id },
            },
          },
          withDeleted: true,
        }),
        this.specificationsRepository.count({
          where: {
            attribute: { id },
          },
          withDeleted: true,
        }),
      ]);

      if (valueCount > 0 || variantUsage > 0 || specificationUsage > 0) {
        throw new BadRequestException(
          'نوع ویژگی تا زمانی که مقدار یا ارجاع وابسته داشته باشد قابل تغییر نیست.',
        );
      }

      attribute.type = dto.type;
    }

    if (dto.name !== undefined) {
      attribute.name = dto.name.trim();
    }

    if (dto.unit !== undefined) {
      attribute.unit = dto.unit?.trim() || null;
    }

    if (dto.filterable !== undefined) {
      attribute.filterable = dto.filterable;
    }

    if (dto.searchable !== undefined) {
      attribute.searchable = dto.searchable;
    }

    if (dto.active !== undefined) {
      attribute.active = dto.active;
    }

    if (dto.sortOrder !== undefined) {
      attribute.sortOrder = dto.sortOrder;
    }

    try {
      const savedAttribute = await this.attributesRepository.save(attribute);

      return toAttributeResponse(savedAttribute);
    } catch (error) {
      this.handleDuplicateEntry(error, 'ویژگی دیگری با این شناسه وجود دارد.');
    }
  }

  /**
   * Soft-deletes an attribute only when it has no values or product references.
   *
   * Soft-deleted values are also counted because their database rows and
   * unique constraints still exist.
   *
   * @param id - Attribute primary key.
   * @returns Deleted attribute ID.
   */
  async remove(id: number): Promise<{ id: number; deleted: true }> {
    const attribute = await this.findOne(id);

    const [valueCount, specificationCount] = await Promise.all([
      this.valuesRepository.count({
        where: {
          attribute: { id },
        },
        withDeleted: true,
      }),
      this.specificationsRepository.count({
        where: {
          attribute: { id },
        },
      }),
    ]);

    if (valueCount > 0 || specificationCount > 0) {
      throw new ConflictException(
        'این ویژگی تا زمانی که دارای مقدار یا وابستگی به محصول باشد قابل حذف نیست.',
      );
    }

    await this.attributesRepository.softRemove(attribute);

    return {
      id,
      deleted: true,
    };
  }

  /**
   * Creates a selectable value under an existing attribute.
   *
   * Only SELECT, MULTI_SELECT, and COLOR attributes support predefined values.
   *
   * @param attributeId - Parent attribute ID.
   * @param dto - Value creation payload.
   * @returns Approved attribute value response.
   */
  async createValue(
    attributeId: number,
    dto: CreateAttributeValueDto,
  ): Promise<AttributeValueResponse> {
    const attribute = await this.findOne(attributeId);

    if (!attribute.active) {
      throw new BadRequestException(
        'امکان افزودن مقدار به ویژگی غیرفعال وجود ندارد.',
      );
    }

    this.assertAttributeSupportsValues(attribute);

    const normalizedValue = dto.value.trim();

    await this.assertUniqueAttributeValue(attributeId, normalizedValue);

    const value = this.valuesRepository.create({
      attribute,
      value: normalizedValue,
      slug: dto.slug?.trim() || null,
      colorHex: dto.colorHex?.trim() || null,
      sortOrder: dto.sortOrder ?? 0,
    });

    try {
      const savedValue = await this.valuesRepository.save(value);

      return toAttributeValueResponse(savedValue);
    } catch (error) {
      this.handleDuplicateEntry(
        error,
        'این مقدار قبلاً برای ویژگی انتخاب‌شده ثبت شده است.',
      );
    }
  }

  /**
   * Updates a selectable value belonging to the specified attribute.
   *
   * Existing product and variant assignments are preserved.
   *
   * @param attributeId - Parent attribute ID.
   * @param valueId - Value primary key.
   * @param dto - Fields to update.
   * @returns Approved updated attribute value response.
   */
  async updateValue(
    attributeId: number,
    valueId: number,
    dto: UpdateAttributeValueDto,
  ): Promise<AttributeValueResponse> {
    await this.findOne(attributeId);

    const value = await this.valuesRepository.findOne({
      where: {
        id: valueId,
        attribute: { id: attributeId },
      },
    });

    if (!value) {
      throw new NotFoundException('مقدار ویژگی موردنظر پیدا نشد.');
    }

    if (dto.value !== undefined) {
      const normalizedValue = dto.value.trim();

      if (normalizedValue !== value.value) {
        await this.assertUniqueAttributeValue(
          attributeId,
          normalizedValue,
          valueId,
        );

        value.value = normalizedValue;
      }
    }

    if (dto.slug !== undefined) {
      value.slug = dto.slug?.trim() || null;
    }

    if (dto.colorHex !== undefined) {
      value.colorHex = dto.colorHex?.trim() || null;
    }

    if (dto.sortOrder !== undefined) {
      value.sortOrder = dto.sortOrder;
    }

    try {
      const savedValue = await this.valuesRepository.save(value);

      return toAttributeValueResponse(savedValue);
    } catch (error) {
      this.handleDuplicateEntry(
        error,
        'این مقدار قبلاً برای ویژگی انتخاب‌شده ثبت شده است.',
      );
    }
  }

  /**
   * Soft-deletes an attribute value only when it has never been referenced.
   *
   * Historical references are included in dependency checks because
   * soft-deleted records remain in the database.
   *
   * Checks:
   * - Variant attribute assignments.
   * - Single-value product specifications.
   * - Multi-value product specifications.
   *
   * @param attributeId - Parent attribute ID.
   * @param valueId - Value primary key.
   * @returns Deleted value ID.
   * @throws NotFoundException When the attribute or value does not exist.
   * @throws ConflictException When any historical or active reference exists.
   */
  async removeValue(
    attributeId: number,
    valueId: number,
  ): Promise<{ id: number; deleted: true }> {
    await this.findOne(attributeId);

    const value = await this.valuesRepository.findOne({
      where: {
        id: valueId,
        attribute: { id: attributeId },
      },
    });

    if (!value) {
      throw new NotFoundException('مقدار ویژگی موردنظر پیدا نشد.');
    }

    /**
     * Include soft-deleted assignments and specifications.
     * Their database records and historical relationships still exist.
     */
    const [variantUsage, singleSpecificationUsage, multipleSpecificationUsage] =
      await Promise.all([
        this.variantValuesRepository.count({
          where: {
            attributeValue: { id: valueId },
          },
          withDeleted: true,
        }),

        this.specificationsRepository.count({
          where: {
            attributeValue: { id: valueId },
          },
          withDeleted: true,
        }),

        this.specificationsRepository
          .createQueryBuilder('specification')
          .withDeleted()
          .innerJoin('specification.attributeValues', 'attributeValue')
          .where('attributeValue.id = :valueId', { valueId })
          .getCount(),
      ]);

    if (
      variantUsage > 0 ||
      singleSpecificationUsage > 0 ||
      multipleSpecificationUsage > 0
    ) {
      throw new ConflictException(
        'این مقدار به دلیل وجود وابستگی فعال یا تاریخی در محصول یا تنوع قابل حذف نیست.',
      );
    }

    await this.valuesRepository.softRemove(value);

    return {
      id: valueId,
      deleted: true,
    };
  }

  /**
   * Ensures that an attribute slug is not used by another record.
   *
   * Soft-deleted records are included because the database unique index
   * still applies to them.
   *
   * @param slug - Normalized slug.
   * @param exceptId - Optional current attribute ID.
   */
  private async assertUniqueAttributeSlug(
    slug: string,
    exceptId?: number,
  ): Promise<void> {
    const existing = await this.attributesRepository.findOne({
      where: {
        slug: slug.trim(),
      },
      withDeleted: true,
    });

    if (existing && existing.id !== exceptId) {
      throw new ConflictException('ویژگی دیگری با این شناسه وجود دارد.');
    }
  }

  /**
   * Ensures that a value is unique within its parent attribute.
   *
   * Soft-deleted values are included because the database unique constraint
   * does not ignore their deletedAt column.
   *
   * @param attributeId - Parent attribute ID.
   * @param value - Normalized value.
   * @param exceptId - Optional current value ID.
   */
  private async assertUniqueAttributeValue(
    attributeId: number,
    value: string,
    exceptId?: number,
  ): Promise<void> {
    const existing = await this.valuesRepository.findOne({
      where: {
        attribute: { id: attributeId },
        value,
      },
      withDeleted: true,
    });

    if (existing && existing.id !== exceptId) {
      throw new ConflictException(
        'این مقدار قبلاً برای ویژگی انتخاب‌شده ثبت شده است.',
      );
    }
  }

  /**
   * Checks whether the database error represents a duplicate-key violation.
   *
   * Supports common MySQL driver error formats.
   *
   * @param error - Error thrown by TypeORM or the database driver.
   * @param message - API conflict message.
   * @throws ConflictException When a duplicate-key error is detected.
   */
  private handleDuplicateEntry(error: unknown, message: string): never {
    if (
      error instanceof QueryFailedError &&
      this.isDuplicateEntryError(error)
    ) {
      throw new ConflictException(message);
    }

    throw error;
  }

  /**
   * Detects MySQL duplicate-entry errors.
   *
   * @param error - TypeORM query failure.
   * @returns Whether the error represents a duplicate key.
   */
  private isDuplicateEntryError(error: QueryFailedError): boolean {
    const driverError = error.driverError as {
      code?: string;
      errno?: number;
    };

    return driverError?.code === 'ER_DUP_ENTRY' || driverError?.errno === 1062;
  }

  /**
   * Verifies that an attribute supports predefined selectable values.
   *
   * @param attribute - Attribute to validate.
   * @throws BadRequestException If its type does not support values.
   */
  private assertAttributeSupportsValues(attribute: Attribute): void {
    const supportedTypes: AttributeType[] = [
      AttributeType.SELECT,
      AttributeType.MULTI_SELECT,
      AttributeType.COLOR,
    ];

    if (!supportedTypes.includes(attribute.type)) {
      throw new BadRequestException(
        'فقط ویژگی‌های SELECT، MULTI_SELECT و COLOR می‌توانند مقدار از پیش تعریف‌شده داشته باشند.',
      );
    }
  }

  /**
   * Validates whether an attribute type can be used with its selected scope.
   *
   * Variant attributes must use predefined selectable values because
   * ProductVariant assignments reference AttributeValue records.
   *
   * @param type - Attribute value representation type.
   * @param scope - Attribute usage scope.
   * @throws BadRequestException When the configuration is unsupported.
   */
  private assertValidAttributeConfiguration(
    type: AttributeType,
    scope: AttributeScope,
  ): void {
    if (
      scope === AttributeScope.VARIANT &&
      ![
        AttributeType.SELECT,
        AttributeType.MULTI_SELECT,
        AttributeType.COLOR,
      ].includes(type)
    ) {
      throw new BadRequestException(
        'ویژگی‌های تنوع محصول فقط می‌توانند از نوع SELECT، MULTI_SELECT یا COLOR باشند.',
      );
    }
  }
}
