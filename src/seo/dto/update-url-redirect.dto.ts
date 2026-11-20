import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Defines the request payload for partially updating an existing URL redirect.
 *
 * All properties are optional because this DTO is used by a PATCH endpoint.
 * Omitted properties retain their existing database values.
 *
 * The service must validate the complete resulting redirect configuration,
 * rather than validating only the fields included in the request. This is
 * necessary to prevent self-redirects, duplicate source paths, and redirect
 * cycles after an update.
 */
export class UpdateUrlRedirectDto {
  /**
   * Replaces the original internal path of the redirect.
   *
   * The new source path must not already be used by another active redirect.
   *
   * @example "/previous-product-url"
   */
  @IsOptional()
  @IsString()
  @MaxLength(600)
  @Matches(/^\/(?!\/)[^\s]*$/, {
    message: 'fromPath must be a valid internal path.',
  })
  fromPath?: string;

  /**
   * Replaces the destination path of the redirect.
   *
   * The resulting redirect must not point to itself or introduce a cycle
   * into the existing redirect graph.
   *
   * @example "/products/current-product-url"
   */
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  @Matches(/^\/(?!\/)[^\s]*$/, {
    message: 'toPath must be a valid internal path.',
  })
  toPath?: string;

  /**
   * Replaces the HTTP status code returned by the redirect.
   *
   * Supported values are 301, 302, 307, and 308.
   */
  @IsOptional()
  @IsInt()
  @Min(301)
  @IsIn([301, 302, 307, 308])
  statusCode?: number;
}
