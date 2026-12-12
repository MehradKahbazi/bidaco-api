import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import { UserStatus } from '../enums/user-status.enum';

/**
 * Defines search, filtering, and pagination parameters for admin customers.
 */
export class AdminCustomersQueryDto {
  /**
   * Requested page number.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  /**
   * Maximum number of customers returned per page.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  /**
   * Searches by customer ID, name, mobile number, or email.
   */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  /**
   * Filters customers by account status.
   */
  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;

  /**
   * Includes customers registered on or after this date.
   */
  @IsOptional()
  @IsDateString()
  createdFrom?: string;

  /**
   * Includes customers registered before the day following this date.
   */
  @IsOptional()
  @IsDateString()
  createdTo?: string;
}
