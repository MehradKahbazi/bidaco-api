import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import { CheckoutPurchaseMode } from '../../common/enums/checkout-purchase-mode.enum';

/**
 * Trims string values before validation.
 *
 * @param value - Incoming DTO value.
 * @returns Trimmed string or the original non-string value.
 */
function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

/**
 * Defines the payload required to create an online order.
 *
 * @remarks
 * Order items, quantities, prices, and shipping costs are resolved by
 * the backend from the authenticated customer's cart and database state.
 */
export class CreateOrderDto {
  /**
   * Checkout distribution mode.
   */
  @IsOptional()
  @IsEnum(CheckoutPurchaseMode)
  purchaseMode?: CheckoutPurchaseMode = CheckoutPurchaseMode.SPLIT;

  /**
   * Client-generated key identifying this online order operation.
   */
  @IsUUID('4')
  idempotencyKey: string;

  /**
   * Shared client-generated key identifying the complete checkout.
   *
   * The same key must be provided when creating the corresponding
   * bulk order request.
   */
  @IsUUID('4')
  checkoutIdempotencyKey: string;

  /**
   * SHA-256 fingerprint of the online-eligible cart lines.
   */
  @IsString()
  @Matches(/^[a-f0-9]{64}$/i)
  cartFingerprint: string;

  /**
   * Identifier of the customer's saved delivery address.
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
   * Optional coupon code submitted during checkout.
   */
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() || undefined : value,
  )
  @IsString()
  @MaxLength(80)
  @Matches(/^[A-Z0-9_-]+$/)
  couponCode?: string;

  /**
   * Optional note provided by the customer for this order.
   */
  @IsOptional()
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  customerNote?: string;
}
