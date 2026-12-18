import { InventoryMovement } from './entities/inventory-movement.entity';
import { InventoryStock } from './entities/inventory-stock.entity';
import { Warehouse } from './entities/warehouse.entity';
import { ProductVariant } from '../products/entities/product-variant.entity';

/**
 * Product information exposed by administrative inventory endpoints.
 */
export interface InventoryProductResponse {
  id: number;
  name: string;
  slug: string;
}

/**
 * Product variant information exposed by administrative inventory endpoints.
 */
export interface InventoryVariantResponse {
  id: number;
  sku: string;
  product?: InventoryProductResponse | null;
}

/**
 * Warehouse information exposed by administrative inventory endpoints.
 */
export interface InventoryWarehouseResponse {
  id: number;
  name: string;
  code: string;
  active: boolean;
}

/**
 * Actor information exposed in inventory movement history.
 */
export interface InventoryMovementActorResponse {
  id: number;
  firstName: string | null;
  lastName: string | null;
}

/**
 * Explicit response contract for inventory movement records.
 */
export interface InventoryMovementResponse {
  id: number;
  variantId: number;
  warehouseId: number;
  type: InventoryMovement['type'];
  quantity: number;
  beforeQuantity: number;
  afterQuantity: number;
  referenceType: string | null;
  referenceId: number | null;
  reason: string | null;
  createdAt: Date;
  updatedAt: Date;
  variant: InventoryVariantResponse;
  warehouse: InventoryWarehouseResponse;
  performedByUserId: number | null;
  performedBy: InventoryMovementActorResponse | null;
}

/**
 * Maps a product variant to the inventory API response contract.
 *
 * @param variant - Product variant entity.
 * @returns Variant data containing only inventory-related fields.
 */
export function toInventoryVariantResponse(
  variant: ProductVariant,
): InventoryVariantResponse {
  const response: InventoryVariantResponse = {
    id: variant.id,
    sku: variant.sku,
  };

  if (variant.product) {
    response.product = {
      id: variant.product.id,
      name: variant.product.name,
      slug: variant.product.slug,
    };
  }

  return response;
}

/**
 * Maps a warehouse entity to the inventory API response contract.
 *
 * @param warehouse - Warehouse entity.
 * @returns Warehouse data containing only approved fields.
 */
export function toInventoryWarehouseResponse(
  warehouse: Warehouse,
): InventoryWarehouseResponse {
  return {
    id: warehouse.id,
    name: warehouse.name,
    code: warehouse.code,
    active: warehouse.active,
  };
}

/**
 * Maps an inventory movement to its explicit API response contract.
 *
 * @param movement - Inventory movement entity and its loaded relations.
 * @returns Movement data containing only approved fields.
 */
export function toInventoryMovementResponse(
  movement: InventoryMovement,
): InventoryMovementResponse {
  return {
    id: movement.id,
    variantId: movement.variantId,
    warehouseId: movement.warehouseId,
    type: movement.type,
    quantity: movement.quantity,
    beforeQuantity: movement.beforeQuantity,
    afterQuantity: movement.afterQuantity,
    referenceType: movement.referenceType,
    referenceId: movement.referenceId,
    reason: movement.reason,
    createdAt: movement.createdAt,
    updatedAt: movement.updatedAt,
    variant: toInventoryVariantResponse(movement.variant),
    warehouse: toInventoryWarehouseResponse(movement.warehouse),
    performedByUserId: movement.performedByUserId,
    performedBy: movement.performedBy
      ? {
          id: movement.performedBy.id,
          firstName: movement.performedBy.firstName,
          lastName: movement.performedBy.lastName,
        }
      : null,
  };
}

/**
 * Maps an inventory stock entity to its explicit API response fields.
 *
 * @param stock - Inventory stock entity and its loaded relations.
 * @returns Stock data containing only approved fields.
 */
export function toInventoryStockResponse(stock: InventoryStock) {
  return {
    id: stock.id,
    quantity: stock.quantity,
    reservedQuantity: stock.reservedQuantity,
    availableQuantity: stock.quantity - stock.reservedQuantity,
    createdAt: stock.createdAt,
    updatedAt: stock.updatedAt,
    variant: toInventoryVariantResponse(stock.variant),
    warehouse: toInventoryWarehouseResponse(stock.warehouse),
  };
}
