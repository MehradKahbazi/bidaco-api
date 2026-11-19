import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Defines how an existing media asset is associated with a product.
 *
 * This DTO does not upload files. It references an existing Media record
 * and stores product-specific presentation settings.
 *
 * @class CreateProductMediaDto
 */
export class CreateProductMediaDto {
  /**
   * Identifier of an existing Media record.
   */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  mediaId: number;

  /**
   * Optional alternative text describing the media.
   */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  alt?: string | null;

  /**
   * Display order of this media item within the product.
   *
   * Defaults to zero.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number;

  /**
   * Indicates whether this media item is the product's primary image.
   *
   * The application should ensure that no more than one media item
   * is selected as primary for a product.
   */
  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;
}
