import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';

import { CreateBulkOrderRequestItemDto } from './create-bulk-order-request-item.dto';

/**
 * Defines the payload required to create a bulk order request.
 *
 * Product information and prices are always loaded from the database.
 * The customer can only submit variant identifiers and quantities.
 */
export class CreateBulkOrderRequestDto {
  /**
   * Client-generated UUID identifying one logical checkout attempt.
   */
  @IsUUID('4')
  idempotencyKey: string;

  /** Requested products and their quantities. */
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateBulkOrderRequestItemDto)
  items: CreateBulkOrderRequestItemDto[];

  /** Optional note submitted by the customer. */
  @IsOptional()
  @IsString()
  customerNote?: string;
}
