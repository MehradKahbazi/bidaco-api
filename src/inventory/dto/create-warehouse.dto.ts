import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

/**
 * Defines the input required to create a warehouse.
 */
export class CreateWarehouseDto {
  /** Human-readable warehouse name. */
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name: string;

  /** Unique warehouse code. It is normalized before persistence. */
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  code: string;

  /** Whether the warehouse can receive inventory operations. */
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
