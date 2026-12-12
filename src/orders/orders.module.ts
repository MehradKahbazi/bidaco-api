import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { User } from '../users/entities/user.entity';
import { Address } from '../users/entities/address.entity';
import { Cart } from '../cart/entities/cart.entity';
import { CartItem } from '../cart/entities/cart-item.entity';
import { Product } from '../products/entities/product.entity';
import { ProductVariant } from '../products/entities/product-variant.entity';
import { InventoryStock } from '../inventory/entities/inventory-stock.entity';
import { InventoryMovement } from '../inventory/entities/inventory-movement.entity';
import { Warehouse } from '../inventory/entities/warehouse.entity';
import { ShippingMethod } from '../shipping/entities/shipping-method.entity';
import { OrderShipment } from '../shipping/entities/order-shipment.entity';
import { DiscountsModule } from '../discounts/discounts.module';

import { Order } from './entities/order.entity';
import { OrderItem } from './entities/order-item.entity';
import { OrderShippingAddress } from './entities/order-shipping-address.entity';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { AdminOrdersController } from './admin-orders.controller';
import { AdminOrdersService } from './admin-orders.service';
import { AdminOrdersQueryService } from './admin-orders/admin-orders-query.service';
import { AdminOrdersUpdateService } from './admin-orders/admin-orders-update.service';

/**
 * Registers order creation and inventory reservation dependencies.
 *
 * @remarks
 * The module provides customer-facing order endpoints and makes
 * OrdersService available to other application modules when needed.
 * Shipping entities are registered here because online order creation
 * creates its shipment record within the same database transaction.
 *
 * DiscountsModule provides coupon reservation and release operations
 * used during order creation, payment confirmation, and cancellation.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      Address,
      Cart,
      CartItem,
      Product,
      ProductVariant,
      InventoryStock,
      InventoryMovement,
      Warehouse,
      ShippingMethod,
      OrderShipment,
      Order,
      OrderItem,
      OrderShippingAddress,
    ]),
    DiscountsModule,
  ],
  controllers: [OrdersController, AdminOrdersController],
  providers: [
    OrdersService,
    AdminOrdersService,
    AdminOrdersQueryService,
    AdminOrdersUpdateService,
  ],
  exports: [OrdersService],
})
export class OrdersModule {}
