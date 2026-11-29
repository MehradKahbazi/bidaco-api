import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Attribute } from './entities/attribute.entity';
import { AttributeValue } from './entities/attribute-value.entity';
import { VariantAttributeValue } from './entities/variant-attribute-value.entity';

import { ProductSpecification } from '../products/entities/product-specification.entity';

import { AttributeType } from './enums/attribute-type.enum';

import { CreateAttributeDto } from './dto/create-attribute.dto';
import { UpdateAttributeDto } from './dto/update-attribute.dto';
import { CreateAttributeValueDto } from './dto/create-attribute-value.dto';
import { UpdateAttributeValueDto } from './dto/update-attribute-value.dto';

/**
 * Implements administrative business logic for catalog attributes and values.
 *
 * An Attribute defines a reusable characteristic of a product or variant.
 * AttributeValue stores predefined selectable options belonging to an
 * attribute.
 *
 * The service is responsible for:
 * - Creating and maintaining attribute definitions.
 * - Managing selectable values belonging to an attribute.
 * - Enforcing slug and value uniqueness at the application level.
 * - Preventing invalid scope changes.
 * - Preventing deletion of records that are still referenced by products
 *   or variants.
 *
 * Product and variant assignment is handled by the Products module. This
 * service manages the reusable attribute definitions and their values.
 */
@Injectable()
export class AttributesService {
  constructor(
    /**
     * Repository for attribute definitions.
     *
     * Used for attribute CRUD operations and loading the associated values.
     */
    @InjectRepository(Attribute)
    private readonly attributesRepository: Repository<Attribute>,

    /**
     * Repository for predefined attribute values.
     *
     * Used to create, update, and remove selectable options.
     */
    @InjectRepository(AttributeValue)
    private readonly valuesRepository: Repository<AttributeValue>,

    /**
     * Repository for variant-to-attribute-value assignments.
     *
     * Used to determine whether a value or attribute is referenced by
     * product variants before allowing destructive operations.
     */
    @InjectRepository(VariantAttributeValue)
    private readonly variantValuesRepository: Repository<VariantAttributeValue>,

    /**
     * Repository for product-level attribute specifications.
     *
     * ProductSpecification can reference an attribute directly and may also
     * reference one of its predefined AttributeValue records.
     */
    @InjectRepository(ProductSpecification)
    private readonly specificationsRepository: Repository<ProductSpecification>,
  ) {}

  /**
   * Retrieves all attributes together with their selectable values.
   *
   * Both attributes and their values are ordered by sortOrder, with the
   * database ID used as a stable secondary ordering key.
   *
   * The returned entities are intended for administrative interfaces that
   * need to populate attribute selectors and configuration screens.
   */
  async findAll(): Promise<Attribute[]> {
    return this.attributesRepository.find({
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
  }

  /**
   * Retrieves one attribute and all of its selectable values.
   *
   * @param id - Primary key of the requested attribute.
   * @returns The attribute with its values.
   * @throws NotFoundException If no matching attribute exists.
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
      throw new NotFoundException(`Attribute ${id} was not found.`);
    }

    return attribute;
  }

  /**
   * Creates a new attribute definition.
   *
   * The method normalizes whitespace around the name and slug, checks slug
   * uniqueness, and applies explicit defaults for optional configuration
   * fields.
   *
   * @param dto - Validated attribute creation payload.
   * @returns The persisted attribute.
   * @throws ConflictException If another attribute already uses the slug.
   */
  async create(dto: CreateAttributeDto): Promise<Attribute> {
    const slug = dto.slug.trim();

    await this.assertUniqueAttributeSlug(slug);

    const attribute = this.attributesRepository.create({
      name: dto.name.trim(),
      slug,
      type: dto.type,
      scope: dto.scope,
      unit: dto.unit ?? null,
      filterable: dto.filterable ?? false,
      searchable: dto.searchable ?? false,
      sortOrder: dto.sortOrder ?? 0,
      active: dto.active ?? true,
    });

    return this.attributesRepository.save(attribute);
  }

  /**
   * Applies a partial update to an existing attribute.
   *
   * Omitted fields are not modified. Explicit null is supported for nullable
   * fields such as unit.
   *
   * Changing scope requires special care: an attribute assigned to variants
   * cannot become a product-level attribute, and an attribute referenced by
   * product specifications cannot become a variant-level attribute.
   *
   * @param id - Primary key of the attribute to update.
   * @param dto - Fields to change.
   * @returns The updated attribute.
   * @throws NotFoundException If the attribute does not exist.
   * @throws ConflictException If the requested slug is already in use.
   * @throws BadRequestException If a scope change would invalidate existing
   * assignments.
   */
  async update(id: number, dto: UpdateAttributeDto): Promise<Attribute> {
    const attribute = await this.findOne(id);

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
        }),
        this.specificationsRepository.count({
          where: {
            attribute: { id },
          },
        }),
      ]);

      if (variantUsage > 0 || specificationUsage > 0) {
        throw new BadRequestException(
          'The attribute scope cannot be changed while the attribute is in use.',
        );
      }

      attribute.scope = dto.scope;
    }

    if (dto.name !== undefined) {
      attribute.name = dto.name.trim();
    }

    if (dto.type !== undefined) {
      attribute.type = dto.type;
    }

    if (dto.unit !== undefined) {
      attribute.unit = dto.unit ?? null;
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

    return this.attributesRepository.save(attribute);
  }

  /**
   * Soft-deletes an attribute that is not referenced by catalog data.
   *
   * The operation is rejected if the attribute still has selectable values
   * or product specifications. This avoids relying on database cascade
   * behavior to remove records that may be meaningful to the catalog.
   *
   * @param id - Primary key of the attribute to delete.
   * @returns A confirmation containing the deleted attribute ID.
   * @throws NotFoundException If the attribute does not exist.
   * @throws ConflictException If values or product specifications still
   * reference the attribute.
   */
  async remove(id: number): Promise<{ id: number; deleted: true }> {
    const attribute = await this.findOne(id);

    const [valueCount, specificationCount] = await Promise.all([
      this.valuesRepository.count({
        where: {
          attribute: { id },
        },
      }),
      this.specificationsRepository.count({
        where: {
          attribute: { id },
        },
      }),
    ]);

    if (valueCount > 0 || specificationCount > 0) {
      throw new ConflictException(
        'This attribute cannot be deleted while it has values or product references.',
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
   * Only attribute types that represent predefined options may have
   * AttributeValue records:
   * - SELECT
   * - MULTI_SELECT
   * - COLOR
   *
   * TEXT, NUMBER, and BOOLEAN attributes represent values directly and
   * therefore do not use this collection.
   *
   * The combination of attribute and value must be unique.
   *
   * @param attributeId - Parent attribute ID.
   * @param dto - Validated value creation payload.
   * @returns The persisted attribute value.
   * @throws NotFoundException If the parent attribute does not exist.
   * @throws BadRequestException If the attribute type does not support
   * predefined values.
   * @throws ConflictException If the value already exists under this
   * attribute.
   */
  async createValue(
    attributeId: number,
    dto: CreateAttributeValueDto,
  ): Promise<AttributeValue> {
    const attribute = await this.findOne(attributeId);

    this.assertAttributeSupportsValues(attribute);

    const normalizedValue = dto.value.trim();

    const existing = await this.valuesRepository.findOne({
      where: {
        attribute: { id: attributeId },
        value: normalizedValue,
      },
    });

    if (existing) {
      throw new ConflictException(
        'This value already exists for the selected attribute.',
      );
    }

    const value = this.valuesRepository.create({
      attribute,
      value: normalizedValue,
      slug: dto.slug?.trim() ?? null,
      colorHex: dto.colorHex ?? null,
      sortOrder: dto.sortOrder ?? 0,
    });

    return this.valuesRepository.save(value);
  }

  /**
   * Partially updates a selectable value belonging to an attribute.
   *
   * The parent attribute ID is part of the route so a value cannot be
   * accidentally updated through an unrelated attribute endpoint.
   *
   * The method preserves all existing product and variant assignments.
   * Changing the display value is allowed only if it does not create a
   * duplicate value under the same parent attribute.
   *
   * @param attributeId - ID of the parent attribute.
   * @param valueId - ID of the value to update.
   * @param dto - Fields to change.
   * @returns The updated attribute value.
   * @throws NotFoundException If the parent attribute or value does not exist.
   * @throws ConflictException If the new value duplicates another value
   * belonging to the same attribute.
   */
  async updateValue(
    attributeId: number,
    valueId: number,
    dto: UpdateAttributeValueDto,
  ): Promise<AttributeValue> {
    await this.findOne(attributeId);

    const value = await this.valuesRepository.findOne({
      where: {
        id: valueId,
        attribute: { id: attributeId },
      },
    });

    if (!value) {
      throw new NotFoundException(`Attribute value ${valueId} was not found.`);
    }

    if (dto.value !== undefined) {
      const normalizedValue = dto.value.trim();

      if (normalizedValue !== value.value) {
        const duplicate = await this.valuesRepository.findOne({
          where: {
            attribute: { id: attributeId },
            value: normalizedValue,
          },
        });

        if (duplicate) {
          throw new ConflictException(
            'This value already exists for the selected attribute.',
          );
        }

        value.value = normalizedValue;
      }
    }

    if (dto.slug !== undefined) {
      value.slug = dto.slug?.trim() ?? null;
    }

    if (dto.colorHex !== undefined) {
      value.colorHex = dto.colorHex ?? null;
    }

    if (dto.sortOrder !== undefined) {
      value.sortOrder = dto.sortOrder;
    }

    return this.valuesRepository.save(value);
  }

  /**
   * Soft-deletes a selectable value only when it is no longer referenced.
   *
   * Attribute values may be assigned to product variants through
   * VariantAttributeValue or used by product specifications through
   * ProductSpecification. Both relationships are checked before deletion.
   *
   * @param attributeId - ID of the parent attribute.
   * @param valueId - ID of the value to delete.
   * @returns A confirmation containing the deleted value ID.
   * @throws NotFoundException If the parent attribute or value does not exist.
   * @throws ConflictException If a variant or product specification still
   * references the value.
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
      throw new NotFoundException(`Attribute value ${valueId} was not found.`);
    }

    const [variantUsage, specificationUsage] = await Promise.all([
      this.variantValuesRepository.count({
        where: {
          attributeValue: { id: valueId },
        },
      }),
      this.specificationsRepository.count({
        where: {
          attributeValue: { id: valueId },
        },
      }),
    ]);

    if (variantUsage > 0 || specificationUsage > 0) {
      throw new ConflictException(
        'This value cannot be deleted while it is used by a product or variant.',
      );
    }

    await this.valuesRepository.softRemove(value);

    return {
      id: valueId,
      deleted: true,
    };
  }

  /**
   * Ensures that an attribute slug is not assigned to another attribute.
   *
   * When updating an attribute, its own ID is excluded from the uniqueness
   * check so the current slug can be retained.
   *
   * @param slug - Normalized slug to validate.
   * @param exceptId - Optional attribute ID excluded from the check.
   * @throws ConflictException If another attribute already owns the slug.
   */
  private async assertUniqueAttributeSlug(
    slug: string,
    exceptId?: number,
  ): Promise<void> {
    const existing = await this.attributesRepository.findOne({
      where: {
        slug: slug.trim(),
      },
    });

    if (existing && existing.id !== exceptId) {
      throw new ConflictException(
        'An attribute with this slug already exists.',
      );
    }
  }

  /**
   * Verifies that an attribute type supports predefined selectable values.
   *
   * SELECT, MULTI_SELECT, and COLOR attributes use AttributeValue records.
   * TEXT, NUMBER, and BOOLEAN attributes represent their values directly
   * and must not receive selectable-value records.
   *
   * @param attribute - Attribute whose type must be checked.
   * @throws BadRequestException If the attribute type does not support
   * predefined values.
   */
  private assertAttributeSupportsValues(attribute: Attribute): void {
    const supportedTypes: AttributeType[] = [
      AttributeType.SELECT,
      AttributeType.MULTI_SELECT,
      AttributeType.COLOR,
    ];

    if (!supportedTypes.includes(attribute.type)) {
      throw new BadRequestException(
        'Values can only be added to SELECT, MULTI_SELECT, or COLOR attributes.',
      );
    }
  }
}
