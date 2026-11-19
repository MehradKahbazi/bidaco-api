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
   * The application must verify that the value exists and belongs
   * to a VARIANT-scoped attribute.
   */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  attributeValueId: number;
}
