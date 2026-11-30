import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

/**
 * Input contract for partially updating an existing attribute value.
 *
 * All properties are optional. A PATCH request changes only the supplied
 * fields and leaves every omitted field untouched.
 *
 * Updating a value does not change its identity or remove its associations
 * with product variants and product specifications.
 */
export class UpdateAttributeValueDto {
  /**
   * New display value.
   *
   * The service checks for duplicate values within the same attribute before
   * saving the change.
   */
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @Matches(/\S/, {
    message: 'مقدار ویژگی نمی‌تواند خالی یا فقط شامل فاصله باشد',
  })
  @MaxLength(250)
  value?: string;

  /**
   * New URL-friendly identifier.
   *
   * Explicit null clears the existing slug; omission preserves it.
   */
  @IsOptional()
  @IsString()
  @Matches(/\S/, {
    message: 'اسلاگ مقدار ویژگی نمی‌تواند فقط شامل فاصله باشد',
  })
  @MaxLength(270)
  slug?: string | null;

  /**
   * New optional hexadecimal color representation.
   *
   * Explicit null clears the existing color code.
   */
  @IsOptional()
  @IsString()
  @MaxLength(20)
  colorHex?: string | null;

  /**
   * New display ordering value within the parent attribute.
   *
   * Explicit null is allowed because the corresponding entity column is
   * nullable.
   */
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number | null;
}
