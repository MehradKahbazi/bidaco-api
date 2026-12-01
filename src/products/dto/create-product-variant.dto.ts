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
  ValidateNested,
} from 'class-validator';

import { CreateVariantAttributeDto } from './create-variant-attribute.dto';
import { CreateVariantStockDto } from './create-variant-stock.dto';

/**
 * Defines the data required to create a product variant.
 *
 * A variant represents a purchasable version of a product and contains
 * its SKU, pricing, ordering constraints, attribute values, and optional
 * initial stock allocations.
 *
 * @class CreateProductVariantDto
 */
export class CreateProductVariantDto {
  /**
   * Unique stock keeping unit assigned to the variant.
   *
   * Must contain at least one non-whitespace character.
   * The service is responsible for checking database uniqueness.
   */
  @IsString()
  @Matches(/\S/, {
    message: 'SKU must not be empty.',
  })
  @MaxLength(100)
  sku: string;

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
   * Must be a non-negative whole number.
   */
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 0 })
  @Min(0)
  price: number;

  /**
   * Optional comparison price, such as the original price before discount.
   */
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 0 })
  @Min(0)
  comparePrice?: number | null;

  /**
   * Indicates whether the variant is enabled.
   *
   * Defaults to true when omitted.
   */
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  /**
   * Indicates whether this variant should be the product's default variant.
   */
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  /**
   * Minimum quantity that can be ordered.
   *
   * Must be a positive integer. Defaults to 1.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  minOrderQuantity?: number;

  /**
   * Required increment for order quantities.
   *
   * Must be a positive integer. Defaults to 1.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  orderQuantityStep?: number;

  /**
   * Maximum quantity allowed for online purchase of this variant.
   *
   * This field is required and must be a positive integer.
   */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  maxOnlineOrderQuantity: number;

  /**
   * Optional display position among the product's variants.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number | null;

  /**
   * Attribute values assigned to this variant.
   *
   * Each item references an existing AttributeValue record.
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
   * Initial stock allocations for this variant.
   *
   * Each warehouse can appear only once.
   * The service verifies that every warehouse exists and is active.
   */
  @IsOptional()
  @IsArray()
  @ArrayUnique((item: CreateVariantStockDto) => item.warehouseId, {
    message: 'A warehouse can only be specified once per variant.',
  })
  @ValidateNested({ each: true })
  @Type(() => CreateVariantStockDto)
  stocks?: CreateVariantStockDto[];
}
