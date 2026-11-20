import {
  IsBoolean,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';

/**
 * Defines the administrative payload for creating or updating a product's
 * search-engine and social-sharing metadata.
 *
 * This DTO is intentionally partial because it is used by a PATCH endpoint.
 * Properties omitted from the request must retain their previously stored
 * values.
 *
 * Nullable properties support explicit clearing:
 * - Omitted property: keep the existing value.
 * - `null`: clear the existing value.
 * - Non-null value: replace the existing value.
 *
 * The metadata is stored in the polymorphic `seo_metadata` table and is
 * associated with a product through:
 * - `entityType = SeoEntityType.PRODUCT`
 * - `entityId = product.id`
 *
 * This DTO does not modify the product's name, description, slug, price,
 * images, or any other primary product data.
 */
export class UpdateProductSeoDto {
  /**
   * Overrides the default HTML document title for the product page.
   *
   * When omitted, the existing custom title remains unchanged. When explicitly
   * set to `null`, the custom title is removed and the storefront may fall back
   * to the product's default title.
   *
   * @example "Premium 80gsm Printing Paper | Bidaco"
   */
  @IsOptional()
  @ValidateIf((_object, value) => value !== null)
  @IsString()
  @MaxLength(255)
  metaTitle?: string | null;

  /**
   * Overrides the default search-engine description of the product page.
   *
   * This value is intended for the HTML meta description. It should describe
   * the product accurately and avoid claims that are not supported by the
   * product's actual attributes.
   *
   * @example "Shop premium 80gsm paper suitable for everyday printing."
   */
  @IsOptional()
  @ValidateIf((_object, value) => value !== null)
  @IsString()
  metaDescription?: string | null;

  /**
   * Defines the preferred canonical URL of the product page.
   *
   * This value should normally be an absolute URL belonging to the Bidaco
   * storefront. URL ownership and canonical-host validation should also be
   * enforced when this value is rendered by the storefront.
   *
   * Setting this property to `null` removes the custom canonical URL.
   *
   * @example "https://bidaco.example/products/premium-paper"
   */
  @IsOptional()
  @ValidateIf((_object, value) => value !== null)
  @IsString()
  @MaxLength(2048)
  canonicalUrl?: string | null;

  /**
   * Overrides the title used when the product URL is shared on Open Graph
   * compatible platforms.
   *
   * If no custom value is stored, the storefront may fall back to `metaTitle`
   * or the product's default name.
   */
  @IsOptional()
  @ValidateIf((_object, value) => value !== null)
  @IsString()
  @MaxLength(255)
  ogTitle?: string | null;

  /**
   * Overrides the description used in Open Graph social previews.
   *
   * This property is independent of `metaDescription`, allowing the social
   * preview copy to differ from the search-engine description.
   */
  @IsOptional()
  @ValidateIf((_object, value) => value !== null)
  @IsString()
  ogDescription?: string | null;

  /**
   * Defines the image URL used by Open Graph social previews.
   *
   * The storefront is responsible for rendering this value as the
   * `og:image` metadata property and applying any required image URL policy.
   */
  @IsOptional()
  @ValidateIf((_object, value) => value !== null)
  @IsString()
  @MaxLength(2048)
  ogImage?: string | null;

  /**
   * Overrides the title used in Twitter/X card metadata.
   *
   * When omitted, the storefront may use the Open Graph title or the product
   * page's default title as a fallback.
   */
  @IsOptional()
  @ValidateIf((_object, value) => value !== null)
  @IsString()
  @MaxLength(255)
  twitterTitle?: string | null;

  /**
   * Overrides the description used in Twitter/X card metadata.
   *
   * This property is independent of both the standard meta description and
   * the Open Graph description.
   */
  @IsOptional()
  @ValidateIf((_object, value) => value !== null)
  @IsString()
  twitterDescription?: string | null;

  /**
   * Defines the image URL used by Twitter/X card metadata.
   *
   * The storefront is responsible for rendering the appropriate Twitter card
   * type and using this image in the generated metadata.
   */
  @IsOptional()
  @ValidateIf((_object, value) => value !== null)
  @IsString()
  @MaxLength(2048)
  twitterImage?: string | null;

  /**
   * Controls whether search engines are instructed to index the product page.
   *
   * When `false`, the storefront should emit a `noindex` directive through
   * the appropriate robots metadata.
   *
   * This flag does not prevent crawlers from requesting the page. Crawler
   * access is controlled separately through robots.txt and server policies.
   */
  @IsOptional()
  @IsBoolean()
  index?: boolean;

  /**
   * Controls whether search engines are instructed to follow links on the
   * product page.
   *
   * When `false`, the storefront should emit a `nofollow` directive.
   *
   * This property is independent of `index`, allowing combinations such as
   * `noindex, follow`.
   */
  @IsOptional()
  @IsBoolean()
  follow?: boolean;

  /**
   * Stores a custom JSON-LD structured-data object for the product page.
   *
   * The object is intended to override or extend the default structured data
   * generated by the storefront.
   *
   * This DTO only validates that the supplied value is an object. Semantic
   * validation of Schema.org properties, JSON-LD types, URLs, and consistency
   * with the actual product data must be handled by the SEO rendering layer.
   *
   * Setting this property to `null` removes the custom override.
   */
  @IsOptional()
  @ValidateIf((_object, value) => value !== null)
  @IsObject()
  structuredDataOverride?: Record<string, unknown> | null;
}
