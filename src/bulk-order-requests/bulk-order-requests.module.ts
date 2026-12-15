import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ProductVariant } from '../products/entities/product-variant.entity';
import { BulkOrderRequest } from './entities/bulk-order-request.entity';
import { BulkOrderRequestItem } from './entities/bulk-order-request-item.entity';
import { BulkOrderRequestPaymentEvidence } from './entities/bulk-order-request-payment-evidence.entity';
import { BulkOrderRequestsController } from './bulk-order-requests.controller';
import { BulkOrderRequestsService } from './bulk-order-requests.service';
import { AdminBulkOrderRequestsController } from './admin-bulk-order-requests.controller';
import { AdminBulkOrderRequestsService } from './admin-bulk-order-requests.service';
import { MediaModule } from '../media/media.module';
import { DiscountsModule } from '../discounts/discounts.module';

/**
 * Registers bulk order request controllers, services, and entities.
 *
 * @remarks
 * TypeOrmModule.forFeature() registers the entities required by this module.
 * The service uses DataSource for transactional database operations.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      BulkOrderRequest,
      BulkOrderRequestItem,
      BulkOrderRequestPaymentEvidence,
      ProductVariant,
    ]),
    MediaModule,
    DiscountsModule,
  ],
  controllers: [BulkOrderRequestsController, AdminBulkOrderRequestsController],
  providers: [BulkOrderRequestsService, AdminBulkOrderRequestsService],
})
export class BulkOrderRequestsModule {}
