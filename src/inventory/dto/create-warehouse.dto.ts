import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

/**
 * Validates the payload used to create a warehouse.
 */
export class CreateWarehouseDto {
  /** Human-readable warehouse name. */
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Matches(/\S/, { message: 'Warehouse name must not be empty.' })
  @MaxLength(150)
  name: string;

  /** Unique business code, normalized to uppercase by the service. */
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Matches(/\S/, { message: 'Warehouse code must not be empty.' })
  @MaxLength(50)
  code: string;

  /** Whether the warehouse accepts new inventory operations. */
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
