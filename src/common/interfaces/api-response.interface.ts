export interface ApiResponse<T = unknown> {
  success: true;
  data: T;
  meta: unknown | null;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
