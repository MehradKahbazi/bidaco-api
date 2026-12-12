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
  /**
   * Display name of the shipping method.
   */
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  @Matches(/\S/, {
    message: 'Shipping method name cannot contain only whitespace.',
  })
  name: string;

  /**
   * Non-negative shipping price represented as an integer string.
   *
   * The maximum length matches the database decimal precision.
   */
  @IsString()
  @MaxLength(15)
  @Matches(/^\d{1,15}$/, {
    message: 'Shipping price must be an integer containing at most 15 digits.',
  })
  price: string;

  /**
   * Determines whether customers can select this shipping method.
   */
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
