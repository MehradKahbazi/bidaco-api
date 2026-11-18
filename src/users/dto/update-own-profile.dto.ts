import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Normalizes optional text fields before validation.
 *
 * @remarks
 * Leading and trailing whitespace is removed. Empty strings are converted
 * to `null`, allowing users to clear optional profile fields.
 *
 * @param value - Incoming field value.
 * @returns Trimmed string, `null` for empty strings, or the original value.
 */
function normalizeOptionalText(value: unknown): unknown {
  if (typeof value !== 'string') {
    return value;
  }

  const normalizedValue = value.trim();

  return normalizedValue.length > 0 ? normalizedValue : null;
}

/**
 * Normalizes email addresses before validation and persistence.
 *
 * @param value - Incoming email value.
 * @returns Lowercase trimmed email, `null` for empty strings, or original value.
 */
function normalizeOptionalEmail(value: unknown): unknown {
  if (typeof value !== 'string') {
    return value;
  }

  const normalizedValue = value.trim().toLowerCase();

  return normalizedValue.length > 0 ? normalizedValue : null;
}

/**
 * Defines the fields a customer can update in their own profile.
 *
 * @remarks
 * All properties are optional, so clients can submit partial updates.
 * Sending `null` or an empty string clears nullable profile fields.
 *
 * Mobile and email uniqueness are enforced by the database and handled
 * by the profile service.
 *
 * Role, account status, and other administrative properties are intentionally
 * excluded from this DTO.
 */
export class UpdateOwnProfileDto {
  /**
   * User's first name.
   *
   * @example Mehrad
   */
  @IsOptional()
  @Transform(({ value }) => normalizeOptionalText(value))
  @IsString()
  @MaxLength(100)
  firstName?: string | null;

  /**
   * User's last name.
   *
   * @example Kahbazi
   */
  @IsOptional()
  @Transform(({ value }) => normalizeOptionalText(value))
  @IsString()
  @MaxLength(100)
  lastName?: string | null;

  /**
   * User's mobile phone number.
   *
   * @remarks
   * The value is trimmed before validation. An empty value clears the
   * mobile number.
   *
   * @example 09123456789
   */
  @IsOptional()
  @Transform(({ value }) => normalizeOptionalText(value))
  @IsString()
  @MaxLength(30)
  mobile?: string | null;

  /**
   * User's email address.
   *
   * @remarks
   * The value is trimmed and converted to lowercase before validation.
   * An empty value clears the email address.
   *
   * @example user@example.com
   */
  @IsOptional()
  @Transform(({ value }) => normalizeOptionalEmail(value))
  @IsEmail()
  @MaxLength(255)
  email?: string | null;
}
