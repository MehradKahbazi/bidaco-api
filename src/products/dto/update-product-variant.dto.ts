import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

import { CreateVariantAttributeDto } from './create-variant-attribute.dto';
import { UpdateVariantStockDto } from './update-variant-stock.dto';

/**
 * Defines the optional changes applied to an existing product variant.
 *
 * Existing variants are identified by their database ID.
 * New variants can be created through the same DTO by omitting the ID.
 *
 * When attributes or stocks are omitted, their existing data remains
 * unchanged. An empty attributes array clears removable attribute
 * assignments. Stock changes are always expressed as quantity deltas.
 *
 * Variants with order or inventory movement history must be deactivated
 * instead of being physically deleted.
 *
 * @class UpdateProductVariantDto
 */
export class UpdateProductVariantDto {
  /**
   * Identifier of an existing variant.
   *
   * Omit this field to create a new variant during product update.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  id?: number;

  /**
   * Unique stock keeping unit assigned to the variant.
   */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  sku?: string;

  /**
   * Optional barcode assigned to the variant.
   */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  barcode?: string | null;

  /**
   * Selling price of the variant.
   *
   * When changed, the service should create a new price-history record.
   */
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 0 })
  @Min(0)
  price?: number;

  /**
   * Optional comparison price.
   *
   * When changed, the service should create a new price-history record.
   */
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 0 })
  @Min(0)
  comparePrice?: number | null;

  /**
   * Indicates whether the variant is enabled.
   */
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  /**
   * Indicates whether the variant should be the product's default variant.
   */
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  /**
   * Minimum quantity that can be ordered.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  minOrderQuantity?: number;

  /**
   * Required increment for order quantities.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  orderQuantityStep?: number;

  /**
   * Optional display position among sibling variants.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number | null;

  /**
   * Attribute values assigned to the variant.
   *
   * Omitted means no changes. An empty array removes existing
   * attribute assignments.
   */
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateVariantAttributeDto)
  attributes?: CreateVariantAttributeDto[];

  /**
   * Stock adjustments for the variant.
   *
   * Omitted means no stock changes. An empty array also means
   * no stock changes because stock must be modified through
   * explicit quantity deltas, not by replacing stock records.
   */
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UpdateVariantStockDto)
  stocks?: UpdateVariantStockDto[];
}
