import { Type } from 'class-transformer';
import {
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Defines a product-level specification.
 *
 * A specification references an existing PRODUCT-scoped Attribute.
 * Its value can be supplied through an existing AttributeValue,
 * a textual value, or a numeric value, depending on the attribute type.
 *
 * The application is responsible for validating the compatibility
 * between the attribute type and the supplied value.
 *
 * @class CreateProductSpecificationDto
 */
export class CreateProductSpecificationDto {
  /**
   * Identifier of the existing product-level attribute.
   *
   * The referenced Attribute must have scope PRODUCT.
   */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  attributeId: number;

  /**
   * Optional identifier of a predefined attribute value.
   *
   * When provided, the application must verify that the value belongs
   * to the specified attribute.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  attributeValueId?: number | null;

  /**
   * Optional textual specification value.
   *
   * Maximum length matches the corresponding database column.
   */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  value?: string | null;

  /**
   * Optional numeric specification value.
   *
   * The database supports up to six fractional digits.
   */
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 6 })
  numericValue?: number | null;
}
