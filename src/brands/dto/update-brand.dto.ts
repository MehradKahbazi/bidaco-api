import {
  IsBoolean,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';

/**
 * Defines the fields that can be modified on an existing brand.
 *
 * All properties are optional because this DTO is used by PATCH endpoints.
 * Omitted properties remain unchanged. Nullable fields can explicitly be
 * cleared by sending null.
 */
export class UpdateBrandDto {
  /**
   * New human-readable brand name.
   */
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @Matches(/\S/, {
    message: 'نام برند نمی‌تواند خالی یا فقط شامل فاصله باشد',
  })
  @MaxLength(200)
  name?: string;

  /**
   * New unique URL-friendly identifier.
   *
   * The service checks that the slug is not already assigned to another
   * brand before saving the change.
   */
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @Matches(/\S/, {
    message: 'اسلاگ برند نمی‌تواند خالی یا فقط شامل فاصله باشد',
  })
  @MaxLength(220)
  slug?: string;

  /**
   * Updated brand description.
   *
   * Send null to remove the existing description.
   */
  @IsOptional()
  @IsString()
  description?: string | null;

  /**
   * Updated logo reference or URL.
   *
   * Send null to clear the current logo reference.
   * This operation does not delete the underlying media file.
   */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  logo?: string | null;

  /**
   * Enables or disables the brand.
   *
   * Deactivating a brand does not delete its products or remove their
   * existing brand assignments.
   */
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
