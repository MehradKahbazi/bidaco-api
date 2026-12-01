import { Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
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
   *
   * When supplied, it must not be empty or whitespace-only.
   */
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @Matches(/\S/, {
    message: 'SKU must not be empty.',
  })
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
   * Maximum quantity allowed for online purchase of this variant.
   *
   * When omitted, the current value remains unchanged.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  maxOnlineOrderQuantity?: number;

  /**
   * Optional display position among sibling variants.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number | null;

  /**
   * Attribute values assigned to the variant.
   *
   * Omitted means no changes. An empty array removes existing
   * attribute assignments.
   * Duplicate attributeValueId values are rejected.
   */
  @IsOptional()
  @IsArray()
  @ArrayUnique((item: CreateVariantAttributeDto) => item.attributeValueId, {
    message: 'Duplicate variant attribute values are not allowed.',
  })
  @ValidateNested({ each: true })
  @Type(() => CreateVariantAttributeDto)
  attributes?: CreateVariantAttributeDto[];

  /**
   * Stock adjustments for the variant.
   *
   * Omitted means no stock changes.
   * An empty array means no stock changes.
   * Each warehouse can appear only once per variant.
   */
  @IsOptional()
  @IsArray()
  @ArrayUnique((item: UpdateVariantStockDto) => item.warehouseId, {
    message: 'A warehouse can only be specified once per variant.',
  })
  @ValidateNested({ each: true })
  @Type(() => UpdateVariantStockDto)
  stocks?: UpdateVariantStockDto[];
}
