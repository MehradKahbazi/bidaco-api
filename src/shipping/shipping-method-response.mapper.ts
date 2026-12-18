import { ShippingMethod } from './entities/shipping-method.entity';

/**
 * Explicit response contract for administrative shipping method endpoints.
 */
export interface ShippingMethodResponse {
  id: number;
  name: string;
  price: string;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Maps a shipping method entity to its approved API response fields.
 *
 * @param method - Shipping method entity.
 * @returns Shipping method data without internal persistence fields.
 */
export function toShippingMethodResponse(
  method: ShippingMethod,
): ShippingMethodResponse {
  return {
    id: method.id,
    name: method.name,
    price: method.price,
    active: method.active,
    createdAt: method.createdAt,
    updatedAt: method.updatedAt,
  };
}
