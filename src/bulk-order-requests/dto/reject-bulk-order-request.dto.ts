import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/**
 * Defines the administrator's reason for rejecting a bulk order request.
 *
 * @remarks
 * A rejection reason is required for every rejected request.
 * The reason is stored with the request for customer visibility.
 */
export class RejectBulkOrderRequestDto {
  /**
   * Explanation of why the bulk order request was rejected.
   *
   * @remarks
   * The value is trimmed before being persisted.
   */
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason: string;
}
