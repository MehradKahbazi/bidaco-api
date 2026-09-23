/**
 * Standard successful API response envelope.
 *
 * @template T Type of the response data.
 */
export interface ApiResponse<T = unknown> {
  /**
   * Indicates whether the request completed successfully.
   */
  success: true;

  /**
   * Response payload.
   */
  data: T;

  /**
   * Optional response metadata.
   */
  meta: unknown;
}
