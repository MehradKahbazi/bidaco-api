import { Order } from '../entities/order.entity';
import { OrderStatus } from '../enums/order-status.enum';
import { ShipmentStatus } from '../../shipping/enums/shipment-status.enum';

/**
 * Customer information included in administrative order responses.
 */
export interface AdminOrderCustomerResponse {
  id: number;
  firstName: string | null;
  lastName: string | null;
  mobile: string | null;
  email: string | null;
}

/**
 * Product snapshot included in administrative order responses.
 */
export interface AdminOrderItemResponse {
  id: number;
  productId: number | null;
  variantId: number | null;
  productName: string;
  sku: string;
  variantTitle: string | null;
  quantity: number;
  unitPrice: string;
  totalPrice: string;
}

/**
 * Immutable delivery address snapshot included in order responses.
 */
export interface AdminOrderShippingAddressResponse {
  id: number;
  receiverName: string;
  mobile: string;
  province: string;
  city: string;
  postalCode: string;
  address: string;
}

/**
 * Shipping method details included in shipment responses.
 */
export interface AdminOrderShippingMethodResponse {
  id: number;
  name: string;
  price: string;
}

/**
 * Shipment information exposed to administrative users.
 */
export interface AdminOrderShipmentResponse {
  id: number;
  status: ShipmentStatus;
  trackingNumber: string | null;
  shippedAt: Date | null;
  deliveredAt: Date | null;
  shippingMethod: AdminOrderShippingMethodResponse;
}

/**
 * Explicit allowlist of fields exposed through administrative order endpoints.
 */
export interface AdminOrderResponse {
  id: number;
  orderNumber: string;
  status: OrderStatus;
  subtotal: string;
  shippingAmount: string;
  discountAmount: string;
  totalAmount: string;
  note: string | null;
  confirmedAt: Date | null;
  shippedAt: Date | null;
  deliveredAt: Date | null;
  canceledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  user: AdminOrderCustomerResponse;
  items: AdminOrderItemResponse[];
  shippingAddress: AdminOrderShippingAddressResponse | null;
  shipments?: AdminOrderShipmentResponse[];
}

/**
 * Maps an order entity to the administrative response contract.
 *
 * @param order - Order entity with the relations required by the endpoint.
 * @param includeShipments - Whether shipment details should be included.
 * @returns Order data containing only explicitly approved fields.
 */
export function toAdminOrderResponse(
  order: Order,
  includeShipments = true,
): AdminOrderResponse {
  const response: AdminOrderResponse = {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    subtotal: order.subtotal,
    shippingAmount: order.shippingAmount,
    discountAmount: order.discountAmount,
    totalAmount: order.totalAmount,
    note: order.note,
    confirmedAt: order.confirmedAt,
    shippedAt: order.shippedAt,
    deliveredAt: order.deliveredAt,
    canceledAt: order.canceledAt,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    user: {
      id: order.user.id,
      firstName: order.user.firstName,
      lastName: order.user.lastName,
      mobile: order.user.mobile,
      email: order.user.email,
    },
    items: (order.items ?? []).map((item) => ({
      id: item.id,
      productId: item.productId,
      variantId: item.variantId,
      productName: item.productName,
      sku: item.sku,
      variantTitle: item.variantTitle,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      totalPrice: item.totalPrice,
    })),
    shippingAddress: order.shippingAddress
      ? {
          id: order.shippingAddress.id,
          receiverName: order.shippingAddress.receiverName,
          mobile: order.shippingAddress.mobile,
          province: order.shippingAddress.province,
          city: order.shippingAddress.city,
          postalCode: order.shippingAddress.postalCode,
          address: order.shippingAddress.address,
        }
      : null,
  };

  if (includeShipments) {
    response.shipments = (order.shipments ?? []).map((shipment) => ({
      id: shipment.id,
      status: shipment.status,
      trackingNumber: shipment.trackingNumber,
      shippedAt: shipment.shippedAt,
      deliveredAt: shipment.deliveredAt,
      shippingMethod: {
        id: shipment.shippingMethod.id,
        name: shipment.shippingMethod.name,
        price: shipment.shippingMethod.price,
      },
    }));
  }

  return response;
}
