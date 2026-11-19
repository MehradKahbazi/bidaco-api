import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

/**
 * Data transfer object used to update an existing warehouse.
 *
 * All properties are optional because this DTO is intended for partial
 * updates through the PATCH endpoint.
 *
 * Only the explicitly provided properties are modified. Properties omitted
 * from the request retain their current database values.
 *
 * The warehouse identifier is supplied through the request URL and is
 * therefore not part of this DTO.
 *
 * @example
 * {
 *   "name": "Central Distribution Warehouse",
 *   "active": false
 * }
 */
export class UpdateWarehouseDto {
  /**
   * New human-readable name for the warehouse.
   *
   * When provided, the value must be a non-empty string and cannot exceed
   * 150 characters. The service trims surrounding whitespace before saving.
   *
   * If omitted, the existing warehouse name remains unchanged.
   *
   * @example "Central Distribution Warehouse"
   */
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name?: string;

  /**
   * New unique business code for the warehouse.
   *
   * When provided, the service normalizes the value by trimming surrounding
   * whitespace and converting it to uppercase. The normalized code must not
   * already belong to another warehouse.
   *
   * The current warehouse is excluded from the uniqueness check, allowing
   * an update request to retain its existing code.
   *
   * Maximum length: 50 characters.
   *
   * If omitted, the existing code remains unchanged.
   *
   * @example "CENTRAL-001"
   */
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  code?: string;

  /**
   * Determines whether the warehouse is available for new inventory
   * operations.
   *
   * Setting this property to false disables the warehouse without deleting
   * its database record or affecting its existing stock and movement history.
   *
   * Setting it to true reactivates the warehouse.
   *
   * If omitted, the current active state remains unchanged.
   *
   * @example false
   */
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
