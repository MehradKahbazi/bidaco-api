import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { OrdersModule } from '../orders/orders.module';

import { Payment } from './entities/payment.entity';
import { PaymentTransaction } from './entities/payment-transaction.entity';

import { PaymentsController } from './payments.controller';
import { AdminPaymentsController } from './admin-payments.controller';
import { PaymentsService } from './payments.service';

/**
 * Registers payment processing and payment history functionality.
 *
 * OrdersModule provides the transaction-aware order confirmation
 * operation used after a successful payment.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([Payment, PaymentTransaction]),
    OrdersModule,
  ],
  controllers: [PaymentsController, AdminPaymentsController],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
