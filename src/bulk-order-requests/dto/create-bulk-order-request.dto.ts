import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';

import { CheckoutPurchaseMode } from '../../common/enums/checkout-purchase-mode.enum';
import { CreateBulkOrderRequestItemDto } from './create-bulk-order-request-item.dto';

/**
 * Defines the payload required to create a bulk order request.
 *
 * Product information and prices are always loaded from the database.
 * The customer can only submit variant identifiers and quantities.
 */
export class CreateBulkOrderRequestDto {
  /**
   * Checkout distribution mode.
   */
  @IsOptional()
  @IsEnum(CheckoutPurchaseMode)
  purchaseMode?: CheckoutPurchaseMode = CheckoutPurchaseMode.SPLIT;

  /**
   * Client-generated UUID identifying one logical checkout attempt.
   */
  @IsUUID('4')
  idempotencyKey: string;

  /**
   * Identifier of the customer's saved delivery address.
   *
   * The backend verifies that the address belongs to the authenticated customer.
   */
  @IsInt()
  @Min(1)
  addressId: number;

  /**
   * Identifier of the active shipping method selected by the customer.
   */
  @IsInt()
  @Min(1)
  shippingMethodId: number;

  /**
   * Requested products and their quantities.
   */
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateBulkOrderRequestItemDto)
  items: CreateBulkOrderRequestItemDto[];

  /**
   * Optional note submitted by the customer.
   */
  @IsOptional()
  @IsString()
  customerNote?: string;
}
