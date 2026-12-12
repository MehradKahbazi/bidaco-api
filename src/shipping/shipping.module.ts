import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { OrderShipment } from './entities/order-shipment.entity';
import { ShippingMethod } from './entities/shipping-method.entity';
import { AdminShippingMethodsController } from './admin-shipping-methods.controller';
import { AdminShippingMethodsService } from './admin-shipping-methods.service';

@Module({
  imports: [TypeOrmModule.forFeature([ShippingMethod, OrderShipment])],
  controllers: [AdminShippingMethodsController],
  providers: [AdminShippingMethodsService],
  exports: [TypeOrmModule],
})
export class ShippingModule {}
