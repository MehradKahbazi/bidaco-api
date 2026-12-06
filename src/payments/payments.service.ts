import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';

import { Order } from '../orders/entities/order.entity';
import { OrdersService } from '../orders/orders.service';
import { OrderStatus } from '../orders/enums/order-status.enum';

import { Payment } from './entities/payment.entity';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import { PaymentMethod } from './enums/payment-method.enum';
import { PaymentStatus } from './enums/payment-status.enum';

import { AdminPaymentsQueryDto } from './dto/admin-payments-query.dto';
import { CreateManualTestPaymentDto } from './dto/create-manual-test-payment.dto';
import { ReviewManualTestPaymentDto } from './dto/review-manual-test-payment.dto';

/**
 * Handles payment attempts, administrative manual test reviews,
 * customer payment history, and payment transaction records.
 *
 * Gateway-specific initialization and verification are intentionally
 * kept outside this service so gateway integrations can be added later.
 */
@Injectable()
export class PaymentsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly ordersService: OrdersService,
  ) {}

  /**
   * Creates an internal manual test payment for a pending order.
   *
   * The amount is copied from the order and is never accepted from
   * the request payload.
   *
   * Only one pending payment attempt is allowed per order at a time.
   * A new attempt can be created after the previous attempt has failed.
   *
   * @param orderId Order identifier.
   * @param performedByUserId Administrator identifier.
   * @param dto Optional administrative note.
   * @returns The created payment with its transaction history.
   */
  async createManualTestPayment(
    orderId: number,
    performedByUserId: number,
    dto: CreateManualTestPaymentDto,
  ): Promise<Payment> {
    const paymentId = await this.dataSource.transaction(async (manager) => {
      const order = await manager
        .getRepository(Order)
        .createQueryBuilder('order')
        .where('order.id = :orderId', { orderId })
        .setLock('pessimistic_write')
        .getOne();

      if (!order) {
        throw new NotFoundException('Order was not found.');
      }

      if (order.status !== OrderStatus.PENDING) {
        throw new ConflictException(
          'A manual test payment can only be created for a pending order.',
        );
      }

      if (BigInt(order.totalAmount) <= 0n) {
        throw new BadRequestException(
          'An order with a zero total amount does not require a payment.',
        );
      }

      const paymentRepository = manager.getRepository(Payment);

      const successfulPayment = await paymentRepository.findOne({
        where: {
          order: { id: order.id },
          status: PaymentStatus.SUCCESS,
        },
      });

      if (successfulPayment) {
        throw new ConflictException(
          'This order already has a successful payment.',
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

      const payment = paymentRepository.create({
        order,
        paymentMethod: PaymentMethod.MANUAL,
        gateway: null,
        status: PaymentStatus.PENDING,
        amount: order.totalAmount,
        authority: null,
        transactionId: null,
        paidAt: null,
      });

      const savedPayment = await paymentRepository.save(payment);

      const transactionRepository = manager.getRepository(PaymentTransaction);

      const transaction = transactionRepository.create({
        payment: savedPayment,
        action: 'MANUAL_TEST_CREATED',
        status: PaymentStatus.PENDING,
        gatewayReference: null,
        response: null,
        performedByUserId,
        note: dto.note ?? 'Internal manual test payment created.',
      });

      await transactionRepository.save(transaction);

      return savedPayment.id;
    });

    return this.getAdminPaymentById(paymentId);
  }

  /**
   * Reviews a pending manual test payment.
   *
   * Approval and order confirmation are committed in the same database
   * transaction. Rejection leaves the order pending and its inventory
   * reservations unchanged.
   *
   * The order row is locked before the payment row to serialize payment
   * reviews and prevent multiple successful payments for the same order.
   *
   * @param paymentId Payment identifier.
   * @param performedByUserId Administrator identifier.
   * @param dto Review result and optional note.
   * @returns The reviewed payment with its transaction history.
   */
  async reviewManualTestPayment(
    paymentId: number,
    performedByUserId: number,
    dto: ReviewManualTestPaymentDto,
  ): Promise<Payment> {
    await this.dataSource.transaction(async (manager) => {
      const paymentReference = await manager.getRepository(Payment).findOne({
        where: { id: paymentId },
        relations: { order: true },
      });

      if (!paymentReference) {
        throw new NotFoundException('Payment was not found.');
      }

      const order = await manager
        .getRepository(Order)
        .createQueryBuilder('order')
        .where('order.id = :orderId', {
          orderId: paymentReference.order.id,
        })
        .setLock('pessimistic_write')
        .getOne();

      if (!order) {
        throw new NotFoundException('Payment order was not found.');
      }

      const payment = await manager
        .getRepository(Payment)
        .createQueryBuilder('payment')
        .innerJoinAndSelect('payment.order', 'order')
        .where('payment.id = :paymentId', { paymentId })
        .setLock('pessimistic_write')
        .getOne();

      if (!payment) {
        throw new NotFoundException('Payment was not found.');
      }

      if (payment.paymentMethod !== PaymentMethod.MANUAL) {
        throw new BadRequestException(
          'Only manual test payments can be reviewed through this operation.',
        );
      }

      if (payment.status !== PaymentStatus.PENDING) {
        throw new ConflictException('Only pending payments can be reviewed.');
      }

      const now = new Date();

      if (dto.status === PaymentStatus.SUCCESS) {
        if (order.status !== OrderStatus.PENDING) {
          throw new ConflictException(
            'Only pending orders can be confirmed by payment.',
          );
        }

        if (BigInt(payment.amount) !== BigInt(order.totalAmount)) {
          throw new ConflictException(
            'Payment amount does not match the current order total.',
          );
        }

        const successfulPayment = await manager.getRepository(Payment).findOne({
          where: {
            order: { id: order.id },
            status: PaymentStatus.SUCCESS,
          },
        });

        if (successfulPayment) {
          throw new ConflictException(
            'This order already has a successful payment.',
          );
        }

        await this.ordersService.confirmOrderAfterPayment(manager, order.id);

        payment.status = PaymentStatus.SUCCESS;
        payment.paidAt = now;
      } else {
        payment.status = PaymentStatus.FAILED;
        payment.paidAt = null;
      }

      await manager.getRepository(Payment).save(payment);

      const transactionRepository = manager.getRepository(PaymentTransaction);

      const transaction = transactionRepository.create({
        payment,
        action:
          dto.status === PaymentStatus.SUCCESS
            ? 'MANUAL_TEST_APPROVED'
            : 'MANUAL_TEST_REJECTED',
        status: dto.status,
        gatewayReference: null,
        response: null,
        performedByUserId,
        note:
          dto.note ??
          (dto.status === PaymentStatus.SUCCESS
            ? 'Internal manual test payment approved.'
            : 'Internal manual test payment rejected.'),
      });

      await transactionRepository.save(transaction);
    });

    return this.getAdminPaymentById(paymentId);
  }

  /**
   * Retrieves payment attempts belonging to the authenticated customer's
   * own order.
   *
   * Raw gateway responses and internal administrator identifiers are
   * deliberately excluded from the customer-facing result.
   *
   * @param userId Authenticated customer identifier.
   * @param orderId Order identifier.
   * @returns Customer-safe payment history.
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
          gatewayReference: transaction.gatewayReference,
          note: transaction.note,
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

    if (query.search) {
      queryBuilder.andWhere('order.orderNumber LIKE :search', {
        search: `%${query.search}%`,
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
