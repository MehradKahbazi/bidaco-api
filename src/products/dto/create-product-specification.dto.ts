import { Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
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
 * Its value can be supplied through:
 * - A single AttributeValue (SELECT or COLOR).
 * - Multiple AttributeValues (MULTI_SELECT).
 * - A textual value (TEXT or BOOLEAN).
 * - A numeric value (NUMBER).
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
   * Optional identifier of a single predefined attribute value.
   *
   * Used for SELECT and COLOR attribute types.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  attributeValueId?: number | null;

  /**
   * Optional identifiers of multiple predefined attribute values.
   *
   * Used for MULTI_SELECT attribute types.
   * Every identifier must be a positive integer.
   * Duplicate identifiers are not allowed.
   */
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(1, { each: true })
  attributeValueIds?: number[];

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
