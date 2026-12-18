import { Warehouse } from './entities/warehouse.entity';

/**
 * Explicit response contract for administrative warehouse endpoints.
 */
export interface WarehouseResponse {
  id: number;
  name: string;
  code: string;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Maps a warehouse entity to its approved API response fields.
 *
 * @param warehouse - Warehouse entity.
 * @returns Warehouse data without internal persistence fields.
 */
export function toWarehouseResponse(warehouse: Warehouse): WarehouseResponse {
  return {
    id: warehouse.id,
    name: warehouse.name,
    code: warehouse.code,
    active: warehouse.active,
    createdAt: warehouse.createdAt,
    updatedAt: warehouse.updatedAt,
  };
}
