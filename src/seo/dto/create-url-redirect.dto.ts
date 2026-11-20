import {
  IsIn,
  IsInt,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Defines the request payload for creating a manually managed URL redirect.
 *
 * Redirects are restricted to site-relative paths. Absolute URLs and
 * protocol-relative URLs are rejected to prevent this endpoint from becoming
 * an open-redirect mechanism.
 *
 * The service performs additional validation that cannot be expressed through
 * DTO decorators alone, including:
 * - Source and destination must differ.
 * - The source path must not already have an active redirect.
 * - The resulting redirect graph must not contain a cycle.
 *
 * The existing database schema stores redirect paths in `fromPath` and
 * `toPath`, with a configurable HTTP status code.
 */
export class CreateUrlRedirectDto {
  /**
   * The original internal path that should be redirected.
   *
   * The path must:
   * - Begin with exactly one `/`.
   * - Not contain whitespace.
   * - Not be an absolute or protocol-relative URL.
   *
   * Query strings and fragments may be included as part of the path value.
   *
   * @example "/old-product-slug"
   */
  @IsString()
  @MaxLength(600)
  @Matches(/^\/(?!\/)[^\s]*$/, {
    message: 'fromPath must be a site-relative path beginning with one slash.',
  })
  fromPath: string;

  /**
   * The internal destination path to which requests should be redirected.
   *
   * The same path restrictions applied to `fromPath` also apply here.
   * The destination must differ from the source path and must not create a
   * redirect cycle.
   *
   * @example "/products/new-product-slug"
   */
  @IsString()
  @MaxLength(1000)
  @Matches(/^\/(?!\/)[^\s]*$/, {
    message: 'toPath must be a site-relative path beginning with one slash.',
  })
  toPath: string;

  /**
   * HTTP status code returned when the redirect is resolved.
   *
   * Supported values:
   * - `301`: Permanent redirect.
   * - `302`: Temporary redirect.
   * - `307`: Temporary redirect that preserves the HTTP method.
   * - `308`: Permanent redirect that preserves the HTTP method.
   *
   * Permanent redirects should normally be used for product slug changes.
   *
   * @default 301
   */
  @IsInt()
  @Min(301)
  @IsIn([301, 302, 307, 308])
  statusCode: number = 301;
}
