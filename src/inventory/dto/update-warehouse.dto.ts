import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

/**
 * Validates partial updates to an existing warehouse.
 */
export class UpdateWarehouseDto {
  /** Updated human-readable warehouse name. */
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Matches(/\S/, { message: 'Warehouse name must not be empty.' })
  @MaxLength(150)
  name?: string;

  /** Updated unique business code. */
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Matches(/\S/, { message: 'Warehouse code must not be empty.' })
  @MaxLength(50)
  code?: string;

  /** Enables or disables the warehouse. */
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
