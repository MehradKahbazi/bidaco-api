import {
  IsBoolean,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

/**
 * Defines the fields accepted when an administrator creates a shipping method.
 */
export class CreateShippingMethodDto {
  /** Display name of the shipping method. */
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  name: string;

  /** Non-negative shipping price represented as an integer string. */
  @IsString()
  @Matches(/^\d+$/, {
    message: 'Shipping price must be a non-negative integer.',
  })
  price: string;

  /** Determines whether customers can select this method. */
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
