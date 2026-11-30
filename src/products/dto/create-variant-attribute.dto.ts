import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

/**
 * Defines an attribute value assigned to a product variant.
 *
 * The referenced AttributeValue must belong to an attribute whose scope
 * is VARIANT. AttributeValue records are selected from the existing
 * attribute catalog and are not created by this DTO.
 *
 * @class CreateVariantAttributeDto
 */
export class CreateVariantAttributeDto {
  /**
   * Identifier of the existing attribute value.
   *
   * Must be a positive integer.
   * The application service verifies that the value exists, belongs
   * to an active VARIANT-scoped attribute, and is compatible with
   * the attribute type.
   */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  attributeValueId: number;
}
