import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';

import { Order } from '../orders/entities/order.entity';
import { OrderStatus } from '../orders/enums/order-status.enum';
import { OrdersService } from '../orders/orders.service';

import { AdminPaymentsQueryDto } from './dto/admin-payments-query.dto';
import { Payment } from './entities/payment.entity';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import { PaymentGateway } from './enums/payment-gateway.enum';
import { PaymentMethod } from './enums/payment-method.enum';
import { PaymentStatus } from './enums/payment-status.enum';
import { ConfigService } from '@nestjs/config';

/**
 * Handles online payment processing, customer payment history,
 * administrative payment queries, and payment transaction records.
 *
 * The TEST gateway simulates a successful online payment while
 * a real payment gateway has not yet been integrated.
 *
 * Payment creation, transaction logging, and order confirmation
 * are performed inside the same database transaction.
 *
 * @class PaymentsService
 */
@Injectable()
export class PaymentsService {
  /**
   * Creates the payments service.
   *
   * @param dataSource TypeORM data source.
   * @param ordersService Order lifecycle service.
   * @param configService Application configuration service.
   */
  constructor(
    private readonly dataSource: DataSource,
    private readonly ordersService: OrdersService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Processes a simulated online payment for a customer's order.
   *
   * The payment amount is always derived from the order total.
   * The customer cannot provide or modify the payment amount.
   *
   * The order is locked to prevent concurrent payment attempts.
   * Payment creation, transaction logging, and order confirmation
   * are committed atomically.
   *
   * Repeated requests for an already successfully paid order
   * return the existing payment history without creating duplicates.
   *
   * If a successful payment exists while its order is still pending,
   * the order is confirmed within the current transaction.
   *
   * Canceled orders can never be confirmed through this operation.
   *
   * Only one pending payment attempt is allowed per order.
   *
   * @param userId Authenticated customer identifier.
   * @param orderId Order identifier.
   * @returns Customer-safe payment history.
   * @throws ConflictException When test payment mode is disabled
   * or the order cannot be paid.
   * @throws NotFoundException When the order does not belong to the customer.
   * @throws BadRequestException When the order total is invalid.
   */
  async processTestGatewayPayment(userId: number, orderId: number) {
    const isProduction =
      this.configService.get<string>('nodeEnv') === 'production';

    const testModeEnabled = this.configService.get<boolean>(
      'payments.testMode',
      false,
    );

    if (isProduction || !testModeEnabled) {
      throw new ConflictException(
        'Test payment processing is currently disabled.',
      );
    }

    await this.dataSource.transaction(async (manager) => {
      const order = await manager
        .getRepository(Order)
        .createQueryBuilder('order')
        .innerJoin('order.user', 'user')
        .where('order.id = :orderId', { orderId })
        .andWhere('user.id = :userId', { userId })
        .setLock('pessimistic_write')
        .getOne();

      if (!order) {
        throw new NotFoundException('Order was not found.');
      }

      const paymentRepository = manager.getRepository(Payment);

      const successfulPayments = await paymentRepository.find({
        where: {
          order: { id: order.id },
          status: PaymentStatus.SUCCESS,
        },
        order: {
          createdAt: 'ASC',
          id: 'ASC',
        },
      });

      if (successfulPayments.length > 1) {
        throw new ConflictException(
          'Multiple successful payments exist for this order. Manual investigation is required.',
        );
      }

      const successfulPayment = successfulPayments[0];

      if (successfulPayment) {
        if (BigInt(successfulPayment.amount) !== BigInt(order.totalAmount)) {
          throw new ConflictException(
            'The existing successful payment does not match the order total.',
          );
        }

        if (order.status === OrderStatus.CANCELED) {
          throw new ConflictException(
            'A canceled order cannot be confirmed through payment processing.',
          );
        }

        if (order.status === OrderStatus.PENDING) {
          await this.ordersService.confirmOrderAfterPayment(manager, order.id);

          return;
        }

        const alreadyConfirmedStatuses: OrderStatus[] = [
          OrderStatus.CONFIRMED,
          OrderStatus.PROCESSING,
          OrderStatus.PACKED,
          OrderStatus.SHIPPED,
          OrderStatus.DELIVERED,
        ];

        if (!alreadyConfirmedStatuses.includes(order.status)) {
          throw new ConflictException(
            'The order status is inconsistent with its successful payment.',
          );
        }

        return;
      }

      if (order.status !== OrderStatus.PENDING) {
        throw new ConflictException('Only pending orders can be paid.');
      }

      if (BigInt(order.totalAmount) <= 0n) {
        throw new BadRequestException(
          'An order with a zero total amount does not require a payment.',
        );
      }

      const pendingPayment = await paymentRepository.findOne({
        where: {
          order: { id: order.id },
          status: PaymentStatus.PENDING,
        },
      });

      if (pendingPayment) {
        throw new ConflictException(
          'This order already has a pending payment attempt.',
        );
      }

      const now = new Date();

      const payment = paymentRepository.create({
        order,
        paymentMethod: PaymentMethod.GATEWAY,
        gateway: PaymentGateway.TEST,
        status: PaymentStatus.SUCCESS,
        amount: order.totalAmount,
        authority: null,
        transactionId: null,
        paidAt: now,
      });

      const savedPayment = await paymentRepository.save(payment);

      const transaction = manager.getRepository(PaymentTransaction).create({
        payment: savedPayment,
        action: 'TEST_GATEWAY_PAYMENT_SUCCEEDED',
        status: PaymentStatus.SUCCESS,
        gatewayReference: null,
        response: {
          gateway: PaymentGateway.TEST,
          simulated: true,
        },
        performedByUserId: null,
        note: 'Simulated online payment completed successfully.',
      });

      await manager.getRepository(PaymentTransaction).save(transaction);

      await this.ordersService.confirmOrderAfterPayment(manager, order.id);
    });

    return this.getCustomerOrderPayments(userId, orderId);
  }

  /**
   * Retrieves payment attempts belonging to the authenticated customer's
   * own order.
   *
   * Internal notes, raw gateway responses, gateway references,
   * and administrator identifiers are excluded from the result.
   *
   * @param userId Authenticated customer identifier.
   * @param orderId Order identifier.
   * @returns Customer-safe payment history.
   * @throws NotFoundException When the order does not belong to the customer.
   */
  async getCustomerOrderPayments(userId: number, orderId: number) {
    const order = await this.dataSource
      .getRepository(Order)
      .createQueryBuilder('order')
      .innerJoin('order.user', 'user')
      .where('order.id = :orderId', { orderId })
      .andWhere('user.id = :userId', { userId })
      .select(['order.id', 'order.orderNumber'])
      .getOne();

    if (!order) {
      throw new NotFoundException('Order was not found.');
    }

    const payments = await this.dataSource
      .getRepository(Payment)
      .createQueryBuilder('payment')
      .innerJoinAndSelect('payment.order', 'order')
      .leftJoinAndSelect('payment.transactions', 'transaction')
      .where('order.id = :orderId', { orderId })
      .orderBy('payment.createdAt', 'DESC')
      .addOrderBy('transaction.createdAt', 'ASC')
      .getMany();

    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      payments: payments.map((payment) => ({
        id: payment.id,
        paymentMethod: payment.paymentMethod,
        gateway: payment.gateway,
        status: payment.status,
        amount: payment.amount,
        paidAt: payment.paidAt,
        createdAt: payment.createdAt,
        transactions: (payment.transactions ?? []).map((transaction) => ({
          id: transaction.id,
          action: transaction.action,
          status: transaction.status,
          createdAt: transaction.createdAt,
        })),
      })),
    };
  }

  /**
   * Retrieves a paginated administrative payment list.
   *
   * @param query Pagination and filter options.
   * @returns Payments and pagination metadata.
   */
  async getAdminPayments(query: AdminPaymentsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();

    const queryBuilder = this.dataSource
      .getRepository(Payment)
      .createQueryBuilder('payment')
      .leftJoinAndSelect('payment.order', 'order')
      .orderBy('payment.createdAt', 'DESC')
      .addOrderBy('payment.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (query.status) {
      queryBuilder.andWhere('payment.status = :status', {
        status: query.status,
      });
    }

    if (query.paymentMethod) {
      queryBuilder.andWhere('payment.paymentMethod = :paymentMethod', {
        paymentMethod: query.paymentMethod,
      });
    }

    if (query.orderId) {
      queryBuilder.andWhere('order.id = :orderId', {
        orderId: query.orderId,
      });
    }

    if (search) {
      queryBuilder.andWhere('order.orderNumber LIKE :search', {
        search: `%${search}%`,
      });
    }

    const [items, total] = await queryBuilder.getManyAndCount();

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Retrieves one payment with its order and complete transaction history.
   *
   * This endpoint is restricted to administrators with payments.read.
   * Gateway responses remain available for administrative investigation.
   *
   * @param paymentId Payment identifier.
   * @returns Administrative payment details.
   * @throws NotFoundException If the payment does not exist.
   */
  async getAdminPaymentById(paymentId: number): Promise<Payment> {
    const payment = await this.dataSource
      .getRepository(Payment)
      .createQueryBuilder('payment')
      .leftJoinAndSelect('payment.order', 'order')
      .leftJoinAndSelect('payment.transactions', 'transaction')
      .where('payment.id = :paymentId', { paymentId })
      .orderBy('transaction.createdAt', 'ASC')
      .getOne();

    if (!payment) {
      throw new NotFoundException('Payment was not found.');
    }

    return payment;
  }
}
