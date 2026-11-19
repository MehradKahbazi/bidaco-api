import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

/**
 * Data transfer object used to create a new warehouse.
 *
 * A warehouse represents a physical or logical storage location where
 * product variant inventory can be maintained independently.
 *
 * Each warehouse must have a human-readable name and a unique business code.
 * The code is normalized by the service before persistence, so surrounding
 * whitespace is removed and all characters are converted to uppercase.
 *
 * Newly created warehouses are active by default unless the caller explicitly
 * provides a different value.
 *
 * @example
 * {
 *   "name": "Main Warehouse",
 *   "code": "MAIN-001",
 *   "active": true
 * }
 */
export class CreateWarehouseDto {
  /**
   * Human-readable name of the warehouse.
   *
   * This value is required and must contain a non-empty string.
   * Leading and trailing whitespace is removed by the service before saving.
   *
   * Maximum length: 150 characters.
   *
   * @example "Main Warehouse"
   */
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name: string;

  /**
   * Unique business identifier assigned to the warehouse.
   *
   * This code is used to identify the warehouse independently of its
   * database identifier and human-readable name.
   *
   * The service normalizes the value by trimming surrounding whitespace
   * and converting it to uppercase before checking uniqueness and saving.
   *
   * Maximum length: 50 characters.
   *
   * @example "MAIN-001"
   */
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  code: string;

  /**
   * Determines whether the warehouse is available for inventory operations.
   *
   * When omitted, the warehouse is created as active.
   *
   * Inactive warehouses remain in the database and retain their inventory
   * and movement history, but should not be offered for new inventory
   * assignments or stock operations.
   *
   * @default true
   * @example true
   */
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
