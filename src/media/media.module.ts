import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Brand } from '../brands/entities/brand.entity';
import { BulkOrderRequestPaymentEvidence } from '../bulk-order-requests/entities/bulk-order-request-payment-evidence.entity';
import { ProductMedia } from './entities/product-media.entity';
import { Media } from './entities/media.entity';
import { MediaController } from './media.controller';
import { MediaService } from './media.service';

/**
 * Provides the administrative media library.
 *
 * The module manages uploaded media records and their local files.
 * It registers all entities that can reference a media record so the
 * service can prevent deletion of assets that are still in use.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Media,
      ProductMedia,
      Brand,
      BulkOrderRequestPaymentEvidence,
    ]),
  ],
  controllers: [MediaController],
  providers: [MediaService],
  exports: [MediaService],
})
export class MediaModule {}
