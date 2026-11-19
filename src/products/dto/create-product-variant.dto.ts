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
   * The value must be unique across all product variants.
   */
  @IsString()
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
   * Must be a non-negative whole number because the corresponding
   * database column uses decimal scale zero.
   */
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 0 })
  @Min(0)
  price: number;

  /**
   * Optional comparison price, such as the original price before discount.
   *
   * When provided, it must be a non-negative whole number.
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
   *
   * If no variant is explicitly marked as default, the application
   * will select the first created variant.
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
   * Optional display position among the product's variants.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number | null;

  /**
   * Attribute values assigned to this variant.
   *
   * Each item references an existing AttributeValue record.
   */
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateVariantAttributeDto)
  attributes?: CreateVariantAttributeDto[];

  /**
   * Initial stock allocations for this variant.
   *
   * Each allocation identifies an active warehouse and the initial
   * quantity to register there.
   */
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateVariantStockDto)
  stocks?: CreateVariantStockDto[];
}
