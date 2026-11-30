import {
  IsBoolean,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

/**
 * Defines the payload required to register a new product brand.
 *
 * A brand is a reusable catalog entity that can be assigned to multiple
 * products. Its slug provides a stable, unique identifier for URLs and
 * integrations, while its name is the human-readable label displayed
 * throughout the administration panel and storefront.
 */
export class CreateBrandDto {
  /**
   * Human-readable brand name.
   *
   * The name is trimmed by the service before persistence.
   */
  @IsString()
  @MaxLength(200)
  @Matches(/\S/, {
    message: 'نام برند نمی‌تواند خالی یا فقط شامل فاصله باشد',
  })
  name: string;

  /**
   * Unique URL-friendly identifier for the brand.
   *
   * The database has a unique index on this field. The service also performs
   * an application-level uniqueness check to return a meaningful conflict
   * response before attempting persistence.
   *
   * Example: acme-paper
   */
  @IsString()
  @MaxLength(220)
  @Matches(/\S/, {
    message: 'اسلاگ برند نمی‌تواند خالی یا فقط شامل فاصله باشد',
  })
  slug: string;

  /**
   * Optional descriptive content about the brand.
   *
   * Explicit null clears the value when supported by the service.
   */
  @IsOptional()
  @IsString()
  description?: string | null;

  /**
   * Optional logo reference.
   *
   * This field stores a string reference or URL; it does not upload a file.
   * Actual media upload and file management are handled separately.
   */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  logo?: string | null;

  /**
   * Determines whether the brand is available for use in the catalog.
   *
   * Defaults to true when omitted.
   */
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
