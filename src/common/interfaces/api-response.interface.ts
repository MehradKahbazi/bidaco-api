/**
 * Standard successful response envelope produced by the response interceptor.
 */
export interface ApiResponse<T = unknown> {
  success: true;
  data: T;
  meta: unknown | null;
}

/**
 * Metadata returned with paginated resources.
 */
export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
