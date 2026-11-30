import { Transform, Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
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
 * The application service is responsible for validating compatibility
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
   * Explicit null is treated as an omitted value by the service.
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
   * Used for TEXT and BOOLEAN attribute types.
   * Empty and whitespace-only strings are rejected.
   * Explicit null is treated as an omitted value.
   */
  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @IsString()
  @Matches(/\S/, {
    message: 'Specification value must not be empty.',
  })
  @MaxLength(500)
  value?: string | null;

  /**
   * Optional numeric specification value.
   *
   * The database supports up to six fractional digits.
   * Explicit null remains null instead of being converted to zero.
   */
  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @Transform(({ value }) => {
    if (value === null) {
      return null;
    }

    if (typeof value === 'string' && value.trim() === '') {
      return Number.NaN;
    }

    return Number(value);
  })
  @IsNumber(
    { maxDecimalPlaces: 6 },
    {
      message:
        'Numeric specification value must be a valid number with at most six decimal places.',
    },
  )
  numericValue?: number | null;
}
