import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

/**
 * Trims optional string values before validation.
 *
 * @param value - Incoming DTO value.
 * @returns Trimmed string or the original non-string value.
 */
function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

/**
 * Defines the payload required to create a saved delivery address.
 *
 * @remarks
 * The address is always associated with the authenticated user.
 * The client must not provide a user ID.
 *
 * Required fields must contain non-empty strings after trimming.
 * The title is optional and can be explicitly set to `null`.
 *
 * @see Address
 */
export class CreateAddressDto {
  /**
   * Optional label used to identify the address.
   *
   * @example خانه
   */
  @IsOptional()
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MaxLength(100)
  title?: string | null;

  /**
   * Full name of the person receiving the delivery.
   *
   * @example Mehrad Kahbazi
   */
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  receiverName: string;

  /**
   * Mobile number of the delivery recipient.
   *
   * @example 09123456789
   */
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(1)
  @MaxLength(30)
  mobile: string;

  /**
   * Province or state of the delivery address.
   *
   * @example تهران
   */
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  province: string;

  /**
   * City of the delivery address.
   *
   * @example تهران
   */
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  city: string;

  /**
   * Postal code of the delivery address.
   *
   * @example 1234567890
   */
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(1)
  @MaxLength(30)
  postalCode: string;

  /**
   * Full street address and additional delivery details.
   *
   * @example خیابان ولیعصر، کوچه ...
   */
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(1)
  address: string;

  /**
   * Determines whether this address should be the user's default address.
   *
   * @remarks
   * The service must enforce the single-default-address rule
   * transactionally when this value is `true`.
   *
   * @default false
   */
  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  isDefault?: boolean;
}
