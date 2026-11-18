import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

/**
 * Defines the optional fields that can be changed on a warehouse.
 */
export class UpdateWarehouseDto {
  /** Updated human-readable warehouse name. */
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name?: string;

  /** Updated unique warehouse code. */
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  code?: string;

  /** Updated warehouse availability status. */
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
