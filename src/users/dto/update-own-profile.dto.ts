import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Normalizes profile text fields before validation.
 *
 * @param value - Incoming field value.
 * @returns Trimmed text, null for empty strings, or the original value.
 */
function normalizeProfileText(value: unknown): unknown {
  if (typeof value !== 'string') {
    return value;
  }

  const normalizedValue = value.trim();

  return normalizedValue.length > 0 ? normalizedValue : null;
}

/**
 * Defines the fields an authenticated user can update in their own profile.
 *
 * @remarks
 * Only first and last names are editable through this DTO.
 * Mobile and email changes require a separate ownership verification flow.
 * Administrative properties are intentionally excluded.
 */
export class UpdateOwnProfileDto {
  /**
   * User's first name.
   *
   * @example Mehrad
   */
  @IsOptional()
  @Transform(({ value }) => normalizeProfileText(value))
  @IsString()
  @MaxLength(100)
  firstName?: string | null;

  /**
   * User's last name.
   *
   * @example Kahbazi
   */
  @IsOptional()
  @Transform(({ value }) => normalizeProfileText(value))
  @IsString()
  @MaxLength(100)
  lastName?: string | null;
}
