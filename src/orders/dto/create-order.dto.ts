import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  IsUUID,
  Matches,
} from 'class-validator';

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
 * Order items, quantities, and prices are resolved by the backend
 * from the authenticated customer's cart and current database state.
 *
 * @see Order
 */
export class CreateOrderDto {
  /**
   * Client-generated UUID identifying one logical checkout attempt.
   */
  @IsUUID('4')
  idempotencyKey: string;

  /**
   * SHA-256 fingerprint of the online-eligible cart lines.
   *
   * @remarks
   * The backend recalculates this fingerprint from the locked cart and
   * rejects the checkout if the cart changed after the client snapshot.
   */
  @IsString()
  @Matches(/^[a-f0-9]{64}$/i)
  cartFingerprint: string;

  /**
   * Identifier of the customer's saved delivery address.
   *
   * The address must belong to the authenticated customer.
   */
  @IsInt()
  @Min(1)
  addressId: number;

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
