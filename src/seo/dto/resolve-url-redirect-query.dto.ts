import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/**
 * Defines the query parameters accepted by the public redirect resolver.
 *
 * The resolver accepts a relative internal path rather than a complete URL.
 * The path is subsequently normalized and validated by SeoService before
 * it is used to query the redirect repository.
 *
 * @class ResolveUrlRedirectQueryDto
 */
export class ResolveUrlRedirectQueryDto {
  /**
   * Relative URL path whose redirect destination should be resolved.
   *
   * The value should include the leading slash, for example:
   * `/products/old-product-slug`.
   *
   * @example '/products/old-product-slug'
   */
  @IsString()
  @IsNotEmpty()
  @MaxLength(600)
  path: string;
}
