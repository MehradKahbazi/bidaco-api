import { Transform } from 'class-transformer';
import {
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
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
 * Defines the optional fields accepted when updating a saved address.
 *
 * @remarks
 * Every property is optional, allowing partial updates.
 *
 * The title can be cleared by sending `null`.
 * Other fields must remain non-empty strings when provided.
 *
 * The `isDefault` property is intentionally excluded.
 * Default-address changes must use the dedicated endpoint so that
 * the service can enforce the single-default-address rule.
 *
 * @see Address
 */
export class UpdateAddressDto {
  /**
   * Optional label used to identify the address.
   *
   * @example محل کار
   */
  @IsOptional()
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MaxLength(100)
  title?: string | null;

  /**
   * Updated full name of the delivery recipient.
   *
   * @example Mehrad Kahbazi
   */
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  receiverName?: string;

  /**
   * Updated mobile number of the delivery recipient.
   *
   * @example 09123456789
   */
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(1)
  @MaxLength(30)
  mobile?: string;

  /**
   * Updated province or state.
   *
   * @example تهران
   */
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  province?: string;

  /**
   * Updated city.
   *
   * @example تهران
   */
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  city?: string;

  /**
   * Updated postal code.
   *
   * @example 1234567890
   */
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(1)
  @MaxLength(30)
  postalCode?: string;

  /**
   * Updated street address and additional delivery details.
   *
   * @example خیابان ولیعصر، کوچه ...
   */
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(1)
  address?: string;
}
