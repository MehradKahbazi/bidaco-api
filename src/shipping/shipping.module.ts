import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { BulkOrderRequest } from '../bulk-order-requests/entities/bulk-order-request.entity';

import { OrderShipment } from './entities/order-shipment.entity';
import { ShippingMethod } from './entities/shipping-method.entity';
import { AdminShippingMethodsController } from './admin-shipping-methods.controller';
import { AdminShippingMethodsService } from './admin-shipping-methods.service';

/**
 * Registers shipping-related entities, controllers, and services.
 *
 * @remarks
 * Provides administrative shipping method management and protects
 * historical shipping references from accidental deletion.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([ShippingMethod, OrderShipment, BulkOrderRequest]),
  ],
  controllers: [AdminShippingMethodsController],
  providers: [AdminShippingMethodsService],
  exports: [TypeOrmModule],
})
export class ShippingModule {}
