import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';

import { Media } from '../media/entities/media.entity';
import { CreatePaymentEvidenceDto } from './dto/create-payment-evidence.dto';
import { RejectBulkOrderRequestDto } from './dto/reject-bulk-order-request.dto';
import { ReviewPaymentEvidenceDto } from './dto/review-payment-evidence.dto';
import {
  BulkOrderRequest,
  BulkOrderRequestDeliverySnapshot,
} from './entities/bulk-order-request.entity';
import { BulkOrderRequestPaymentEvidence } from './entities/bulk-order-request-payment-evidence.entity';
import { BulkOrderRequestStatus } from './enums/bulk-order-request-status.enum';
import { PaymentEvidenceSource } from './enums/payment-evidence-source.enum';
import { PaymentEvidenceStatus } from './enums/payment-evidence-status.enum';
import { InventoryStock } from '../inventory/entities/inventory-stock.entity';
import { InventoryMovement } from '../inventory/entities/inventory-movement.entity';
import { InventoryMovementType } from '../inventory/enums/inventory-movement-type.enum';
import { ShipBulkOrderRequestDto } from './dto/ship-bulk-order-request.dto';
import { DiscountsService } from '../discounts/discounts.service';

/**
 * Defines the private receipt metadata exposed in administrator responses.
 */
type AdminReceiptMedia = Pick<Media, 'id' | 'mimeType' | 'size'>;

/**
 * Administrator-safe response representation of a bulk order request.
 *
 * Delivery relations are normalized to immutable snapshot structures.
 * Private receipt storage paths are never exposed in API responses.
 */
type AdminBulkOrderRequest = Omit<
  BulkOrderRequest,
  'address' | 'shippingMethod' | 'paymentEvidences'
> & {
  address: BulkOrderRequestDeliverySnapshot['address'] | null;
  shippingMethod: BulkOrderRequestDeliverySnapshot['shippingMethod'] | null;
  paymentEvidences: Array<
    Omit<BulkOrderRequestPaymentEvidence, 'receiptMedia'> & {
      receiptMedia: AdminReceiptMedia | null;
    }
  >;
};

/**
 * Handles administrator operations for bulk order requests.
 *
 * @remarks
 * Provides request management, payment evidence submission and review,
 * and final confirmation or rejection of requests.
 */
@Injectable()
export class AdminBulkOrderRequestsService {
  /**
   * Initializes the administrator service dependencies.
   *
   * @param requestsRepository Repository for bulk order requests.
   * @param dataSource TypeORM data source for transactional operations.
   * @param discountsService Coupon reservation and lifecycle operations.
   */
  constructor(
    @InjectRepository(BulkOrderRequest)
    private readonly requestsRepository: Repository<BulkOrderRequest>,
    private readonly dataSource: DataSource,
    private readonly discountsService: DiscountsService,
  ) {}

  /**
   * Returns all bulk order requests with their related information.
   *
   * @returns All bulk order requests ordered from newest to oldest.
   *
   * @remarks
   * Loads customer, request items, delivery information, payment evidence,
   * submitters, receipt media, and evidence reviewers.
   *
   * Delivery information is normalized from immutable snapshots.
   * Legacy requests use their original saved relations.
   */
  async findAll(): Promise<AdminBulkOrderRequest[]> {
    const requests = await this.requestsRepository.find({
      relations: {
        customer: true,
        address: true,
        shippingMethod: true,
        items: true,
        shippedBy: true,
        deliveredBy: true,
        paymentEvidences: {
          submittedBy: true,
          receiptMedia: true,
          reviewedBy: true,
        },
        reviewedBy: true,
      },
      order: {
        id: 'DESC',
      },
    });

    return requests.map((request) => this.toAdminRequest(request));
  }

  /**
   * Returns one bulk order request by its identifier.
   *
   * @param requestId Identifier of the requested bulk order.
   * @returns The request and its related information.
   * @throws NotFoundException When the request does not exist.
   *
   * @remarks
   * Loads all relations required by the administrator details page.
   * Delivery information is normalized from immutable snapshots.
   * Legacy requests use their original saved relations.
   */
  async findOne(requestId: number): Promise<AdminBulkOrderRequest> {
    const request = await this.requestsRepository.findOne({
      where: { id: requestId },
      relations: {
        customer: true,
        address: true,
        shippingMethod: true,
        items: true,
        paymentEvidences: {
          submittedBy: true,
          receiptMedia: true,
          reviewedBy: true,
        },
        reviewedBy: true,
        shippedBy: true,
        deliveredBy: true,
      },
    });

    if (!request) {
      throw new NotFoundException('درخواست خرید عمده پیدا نشد.');
    }

    return this.toAdminRequest(request);
  }

  /**
   * Submits payment evidence on behalf of an administrator.
   *
   * @param adminId - Identifier of the administrator submitting the evidence.
   * @param requestId - Identifier of the bulk order request.
   * @param dto - Payment tracking number, receipt media ID, and optional description.
   * @returns The newly created payment evidence record.
   *
   * @throws BadRequestException If neither a tracking number nor a receipt image is provided.
   * @throws BadRequestException If the request does not accept payment evidence.
   * @throws BadRequestException If the receipt image has an unsupported MIME type.
   * @throws ConflictException If the tracking number has already been submitted for this request.
   * @throws ConflictException If a receipt image has already been submitted for this request.
   * @throws NotFoundException If the bulk order request or receipt media cannot be found.
   *
   * @remarks
   * The parent request is locked during the transaction to prevent concurrent evidence submissions.
   * Tracking numbers must be unique within the same request, using case-insensitive comparison
   * and ignoring surrounding whitespace.
   * Only one receipt image is allowed per bulk order request, so all payment slips must be
   * combined into a single image.
   * Newly submitted evidence starts with PENDING status and moves the request to
   * PAYMENT_UNDER_REVIEW.
   */

  async submitPaymentEvidence(
    adminId: number,
    requestId: number,
    dto: CreatePaymentEvidenceDto & { receiptMediaId?: number | null },
  ): Promise<BulkOrderRequestPaymentEvidence> {
    const trackingNumber = dto.trackingNumber?.trim() || null;
    const description = dto.description?.trim() || null;
    const receiptMediaId = dto.receiptMediaId ?? null;

    if (!trackingNumber && !receiptMediaId) {
      throw new BadRequestException(
        'ثبت شماره پیگیری یا تصویر رسید الزامی است.',
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const request = await this.getLockedRequest(manager, requestId);

      this.ensureRequestCanBeReviewed(request);

      const evidenceRepository = manager.getRepository(
        BulkOrderRequestPaymentEvidence,
      );

      /**
       * Checks whether the tracking number has already been submitted
       * for this request, regardless of its previous review status.
       */
      if (trackingNumber) {
        const duplicateTrackingNumber = await evidenceRepository
          .createQueryBuilder('evidence')
          .where('evidence.request_id = :requestId', {
            requestId: request.id,
          })
          .andWhere('UPPER(TRIM(evidence.tracking_number)) = :trackingNumber', {
            trackingNumber: trackingNumber.toUpperCase(),
          })
          .getOne();

        if (duplicateTrackingNumber) {
          throw new ConflictException(
            'این شماره پیگیری قبلاً برای همین درخواست ثبت شده است.',
          );
        }
      }

      /**
       * Ensures that the bulk order request does not already have
       * a receipt image submitted through another payment evidence record.
       */
      if (receiptMediaId) {
        const existingReceipt = await evidenceRepository
          .createQueryBuilder('evidence')
          .where('evidence.request_id = :requestId', {
            requestId: request.id,
          })
          .andWhere('evidence.receipt_media_id IS NOT NULL')
          .getOne();

        if (existingReceipt) {
          throw new ConflictException(
            'برای این درخواست فقط یک تصویر رسید مجاز است. لطفاً تمام فیش‌ها را در یک تصویر قرار دهید.',
          );
        }

        /**
         * Retrieves the media record and verifies that it belongs
         * to the private payment receipt storage.
         */
        const receiptMedia = await manager.getRepository(Media).findOne({
          where: { id: receiptMediaId },
          select: {
            id: true,
            mimeType: true,
            path: true,
          },
        });

        if (!receiptMedia) {
          throw new NotFoundException('تصویر رسید پرداخت پیدا نشد.');
        }

        if (!receiptMedia.path?.startsWith('private/payment-receipts/')) {
          throw new BadRequestException(
            'فایل انتخاب‌شده، رسید پرداخت خصوصی معتبری نیست.',
          );
        }

        /**
         * Defines the image MIME types accepted for payment receipts.
         */
        const allowedReceiptTypes = [
          'image/jpeg',
          'image/png',
          'image/webp',
          'image/gif',
        ];

        if (
          !receiptMedia.mimeType ||
          !allowedReceiptTypes.includes(receiptMedia.mimeType)
        ) {
          throw new BadRequestException(
            'فرمت تصویر رسید پرداخت پشتیبانی نمی‌شود.',
          );
        }
      }

      /**
       * Creates a pending payment evidence record associated with
       * the administrator who submitted it.
       */
      const evidence = evidenceRepository.create({
        request: { id: requestId } as never,
        source: PaymentEvidenceSource.ADMIN,
        submittedBy: { id: adminId } as never,
        trackingNumber,
        receiptMediaId,
        description,
        status: PaymentEvidenceStatus.PENDING,
      });

      const savedEvidence = await evidenceRepository.save(evidence);

      /**
       * Updates the request status to indicate that payment evidence
       * has been submitted and is awaiting administrative review.
       */
      request.status = BulkOrderRequestStatus.PAYMENT_UNDER_REVIEW;

      await manager.getRepository(BulkOrderRequest).save(request);

      return savedEvidence;
    });
  }

  /**
   * Reviews one payment evidence independently.
   *
   * @param adminId - Identifier of the authenticated administrator.
   * @param requestId - Identifier of the parent request.
   * @param evidenceId - Identifier of the payment evidence.
   * @param dto - Verification or rejection decision and optional note.
   * @returns The updated payment evidence.
   * @throws NotFoundException When the request or evidence does not exist.
   * @throws BadRequestException When the evidence is not pending.
   *
   * @remarks
   * Updates only the selected evidence.
   * Rejecting evidence does not reject the entire bulk order request.
   */
  async reviewPaymentEvidence(
    adminId: number,
    requestId: number,
    evidenceId: number,
    dto: ReviewPaymentEvidenceDto,
  ): Promise<BulkOrderRequestPaymentEvidence> {
    return this.dataSource.transaction(async (manager) => {
      const request = await this.getLockedRequest(manager, requestId);

      this.ensureRequestCanBeReviewed(request);

      const evidenceRepository = manager.getRepository(
        BulkOrderRequestPaymentEvidence,
      );

      const evidence = await evidenceRepository.findOne({
        where: {
          id: evidenceId,
          request: { id: requestId },
        },
        lock: { mode: 'pessimistic_write' },
      });

      if (!evidence) {
        throw new NotFoundException('مدرک پرداخت پیدا نشد.');
      }

      if (evidence.status !== PaymentEvidenceStatus.PENDING) {
        throw new BadRequestException('این مدرک پرداخت قبلاً بررسی شده است.');
      }

      evidence.status = dto.status;
      evidence.reviewedBy = { id: adminId } as never;
      evidence.reviewedAt = new Date();
      evidence.reviewNote = dto.reviewNote?.trim() || null;

      const savedEvidence = await evidenceRepository.save(evidence);

      const remainingEvidence = await evidenceRepository.find({
        where: {
          request: { id: requestId },
        },
        select: {
          id: true,
          status: true,
        },
      });

      const hasUnresolvedEvidence = remainingEvidence.some(
        (item) =>
          item.status === PaymentEvidenceStatus.PENDING ||
          item.status === PaymentEvidenceStatus.VERIFIED,
      );

      request.status = hasUnresolvedEvidence
        ? BulkOrderRequestStatus.PAYMENT_UNDER_REVIEW
        : BulkOrderRequestStatus.AWAITING_PAYMENT;

      await manager.getRepository(BulkOrderRequest).save(request);

      return savedEvidence;
    });
  }

  /**
   * Confirms a bulk order request after verifying its payment.
   *
   * @param adminId - Identifier of the authenticated administrator.
   * @param requestId - Identifier of the request to confirm.
   * @returns The updated bulk order request.
   * @throws NotFoundException When the request does not exist.
   * @throws BadRequestException When no verified payment evidence exists.
   *
   * @remarks
   * Performs the final request confirmation.
   * At least one payment evidence must have VERIFIED status.
   */
  async confirm(
    adminId: number,
    requestId: number,
  ): Promise<AdminBulkOrderRequest> {
    await this.dataSource.transaction(async (manager) => {
      const request = await this.getLockedRequest(manager, requestId);

      this.ensureRequestCanBeReviewed(request);

      const verifiedEvidenceCount = await manager
        .getRepository(BulkOrderRequestPaymentEvidence)
        .count({
          where: {
            request: { id: requestId },
            status: PaymentEvidenceStatus.VERIFIED,
          },
        });

      if (verifiedEvidenceCount === 0) {
        throw new BadRequestException(
          'برای تأیید درخواست، حداقل یک مدرک پرداخت باید تأیید شده باشد.',
        );
      }

      request.status = BulkOrderRequestStatus.CONFIRMED;
      request.reviewedBy = { id: adminId } as never;
      request.reviewedAt = new Date();
      request.rejectionReason = null;

      await manager.getRepository(BulkOrderRequest).save(request);
      await this.discountsService.consumeReservationByBulkRequest(
        manager,
        requestId,
      );
    });

    return this.findOne(requestId);
  }

  /**
   * Rejects a bulk order request and releases its reserved inventory.
   *
   * @param adminId - Identifier of the authenticated administrator.
   * @param requestId - Identifier of the request to reject.
   * @param dto - Rejection reason supplied by the administrator.
   * @returns The updated bulk order request.
   * @throws BadRequestException When the reason is empty or the request is closed.
   *
   * @remarks
   * The request status update and inventory release are committed
   * as one transaction.
   *
   * All inventory reservations associated with this request are released.
   * Historical inventory movement records are preserved.
   */
  async reject(
    adminId: number,
    requestId: number,
    dto: RejectBulkOrderRequestDto,
  ): Promise<AdminBulkOrderRequest> {
    const reason = dto.reason.trim();

    if (!reason) {
      throw new BadRequestException('دلیل رد درخواست الزامی است.');
    }

    await this.dataSource.transaction(async (manager) => {
      const request = await this.getLockedRequest(manager, requestId);

      this.ensureRequestCanBeReviewed(request);

      await this.releaseBulkRequestInventory(manager, requestId);

      request.status = BulkOrderRequestStatus.REJECTED;
      request.rejectionReason = reason;
      request.reviewedBy = { id: adminId } as never;
      request.reviewedAt = new Date();

      await manager.getRepository(BulkOrderRequest).save(request);
      await this.discountsService.releaseReservationByBulkRequest(
        manager,
        requestId,
      );
    });

    return this.findOne(requestId);
  }

  /**
   * Releases all outstanding inventory reservations associated with a bulk order request.
   *
   * @param manager - Active transaction entity manager.
   * @param requestId - Identifier of the bulk order request.
   * @returns Promise resolved after all outstanding reservations are released.
   * @throws ConflictException If a reservation cannot be matched to stock
   * or the reserved stock quantity is insufficient.
   *
   * @remarks
   * Net reservations are calculated from RESERVE minus RELEASE movements,
   * grouped by product variant and warehouse.
   *
   * This prevents previously released quantities from being released again.
   * Physical stock quantities remain unchanged.
   *
   * Stock updates and RELEASE movement records are persisted within the
   * caller's transaction.
   */
  private async releaseBulkRequestInventory(
    manager: EntityManager,
    requestId: number,
  ): Promise<void> {
    const movementRepository = manager.getRepository(InventoryMovement);
    const stockRepository = manager.getRepository(InventoryStock);

    /**
     * Load all reservation-related movements for this request.
     * Both reservation and release movements are required to calculate
     * the remaining reserved quantity accurately.
     */
    const movements = await movementRepository
      .createQueryBuilder('movement')
      .where('movement.referenceType = :referenceType', {
        referenceType: 'BULK_ORDER_REQUEST',
      })
      .andWhere('movement.referenceId = :requestId', { requestId })
      .andWhere('movement.type IN (:...types)', {
        types: [InventoryMovementType.RESERVE, InventoryMovementType.RELEASE],
      })
      .orderBy('movement.id', 'ASC')
      .getMany();

    if (movements.length === 0) {
      return;
    }

    /**
     * Calculate outstanding reservations for each variant and warehouse.
     */
    const reservationBalances = new Map<
      string,
      {
        variantId: number;
        warehouseId: number;
        quantity: number;
      }
    >();

    for (const movement of movements) {
      const key = `${movement.variantId}:${movement.warehouseId}`;
      const current = reservationBalances.get(key);

      const quantity =
        movement.type === InventoryMovementType.RESERVE
          ? movement.quantity
          : -movement.quantity;

      if (current) {
        current.quantity += quantity;
      } else {
        reservationBalances.set(key, {
          variantId: movement.variantId,
          warehouseId: movement.warehouseId,
          quantity,
        });
      }
    }

    /**
     * A negative balance indicates inconsistent reservation history.
     */
    const hasInvalidBalance = Array.from(reservationBalances.values()).some(
      (reservation) => reservation.quantity < 0,
    );

    if (hasInvalidBalance) {
      throw new ConflictException(
        'Bulk request inventory reservation history is inconsistent.',
      );
    }

    const outstandingReservations = Array.from(
      reservationBalances.values(),
    ).filter((reservation) => reservation.quantity > 0);

    if (outstandingReservations.length === 0) {
      return;
    }

    const variantIds = [
      ...new Set(
        outstandingReservations.map((reservation) => reservation.variantId),
      ),
    ].sort((first, second) => first - second);

    /**
     * Lock stock rows in a deterministic order.
     *
     * Both relations are loaded because stock matching requires the
     * variant and warehouse identifiers.
     */
    const stocks = await stockRepository
      .createQueryBuilder('stock')
      .innerJoinAndSelect('stock.variant', 'variant')
      .innerJoinAndSelect('stock.warehouse', 'warehouse')
      .where('stock.variant_id IN (:...variantIds)', { variantIds })
      .orderBy('stock.variant_id', 'ASC')
      .addOrderBy('warehouse.id', 'ASC')
      .setLock('pessimistic_write')
      .getMany();

    const stocksByLocation = new Map(
      stocks.map((stock) => [
        `${stock.variant.id}:${stock.warehouse.id}`,
        stock,
      ]),
    );

    const releaseMovements: InventoryMovement[] = [];

    for (const reservation of outstandingReservations) {
      const stock = stocksByLocation.get(
        `${reservation.variantId}:${reservation.warehouseId}`,
      );

      if (!stock) {
        throw new ConflictException(
          `Reserved inventory record was not found for variant ${reservation.variantId} and warehouse ${reservation.warehouseId}.`,
        );
      }

      if (stock.reservedQuantity < reservation.quantity) {
        throw new ConflictException(
          `Reserved inventory is insufficient for variant ${reservation.variantId}.`,
        );
      }

      const beforeQuantity = stock.quantity;

      stock.reservedQuantity -= reservation.quantity;

      releaseMovements.push(
        movementRepository.create({
          variantId: reservation.variantId,
          variant: { id: reservation.variantId } as InventoryStock['variant'],
          warehouseId: reservation.warehouseId,
          warehouse: stock.warehouse,
          type: InventoryMovementType.RELEASE,
          quantity: reservation.quantity,
          beforeQuantity,
          afterQuantity: stock.quantity,
          referenceType: 'BULK_ORDER_REQUEST',
          referenceId: requestId,
          reason:
            'Inventory reservation released after bulk order request rejection.',
        }),
      );
    }

    /**
     * Persist stock updates and their corresponding audit movements.
     * Both operations participate in the caller's transaction.
     */
    await stockRepository.save(
      outstandingReservations.map((reservation) => {
        const stock = stocksByLocation.get(
          `${reservation.variantId}:${reservation.warehouseId}`,
        );

        if (!stock) {
          throw new ConflictException(
            `Reserved inventory record was not found for variant ${reservation.variantId}.`,
          );
        }

        return stock;
      }),
    );

    await movementRepository.save(releaseMovements);
  }

  /**
   * Loads and locks a bulk order request inside a transaction.
   *
   * @param manager - Active TypeORM transaction manager.
   * @param requestId - Identifier of the request to load.
   * @returns The locked bulk order request.
   * @throws NotFoundException When the request does not exist.
   *
   * @remarks
   * Pessimistic locking prevents concurrent administrative
   * operations from changing the same request simultaneously.
   */
  private async getLockedRequest(
    manager: EntityManager,
    requestId: number,
  ): Promise<BulkOrderRequest> {
    const request = await manager.getRepository(BulkOrderRequest).findOne({
      where: { id: requestId },
      lock: { mode: 'pessimistic_write' },
    });

    if (!request) {
      throw new NotFoundException('درخواست خرید عمده پیدا نشد.');
    }

    return request;
  }

  /**
   * Ensures that a request is still open for administrative review.
   *
   * @param request - Request whose status must be checked.
   * @returns Nothing when the request can still be reviewed.
   * @throws BadRequestException When the request is already closed.
   *
   * @remarks
   * Confirmed, rejected, and cancelled requests are immutable
   * through the payment review workflow.
   */
  private ensureRequestCanBeReviewed(request: BulkOrderRequest): void {
    const allowedStatuses = [
      BulkOrderRequestStatus.AWAITING_PAYMENT,
      BulkOrderRequestStatus.PAYMENT_UNDER_REVIEW,
    ];

    if (!allowedStatuses.includes(request.status)) {
      throw new BadRequestException(
        'وضعیت درخواست اجازه انجام این عملیات را نمی‌دهد.',
      );
    }
  }

  /**
   * Converts a loaded request into its administrator response representation.
   *
   * @param request Loaded bulk order request.
   * @returns Normalized administrator response without private storage paths.
   *
   * @remarks
   * Delivery information is normalized from immutable snapshots.
   * Legacy requests without snapshots use their original saved relations.
   * The original TypeORM entity is never mutated.
   */
  private toAdminRequest(request: BulkOrderRequest): AdminBulkOrderRequest {
    const snapshot = request.deliverySnapshot;

    const address = snapshot?.address
      ? snapshot.address
      : request.address
        ? {
            id: request.address.id,
            title: request.address.title,
            receiverName: request.address.receiverName,
            mobile: request.address.mobile,
            province: request.address.province,
            city: request.address.city,
            postalCode: request.address.postalCode,
            address: request.address.address,
          }
        : null;

    const shippingMethod = snapshot?.shippingMethod
      ? snapshot.shippingMethod
      : request.shippingMethod
        ? {
            id: request.shippingMethod.id,
            name: request.shippingMethod.name,
            price: request.shippingMethod.price,
          }
        : null;

    return {
      ...request,
      address,
      shippingMethod,
      paymentEvidences: request.paymentEvidences.map((evidence) => ({
        ...evidence,
        receiptMedia: evidence.receiptMedia
          ? {
              id: evidence.receiptMedia.id,
              mimeType: evidence.receiptMedia.mimeType,
              size: evidence.receiptMedia.size,
            }
          : null,
      })),
    };
  }
  /**
   * Ships a confirmed bulk order request and deducts its reserved inventory.
   *
   * @param adminId - Identifier of the administrator registering the shipment.
   * @param requestId - Identifier of the bulk order request.
   * @param dto - Optional shipment tracking information.
   * @returns The updated bulk order request.
   * @throws NotFoundException If the request does not exist.
   * @throws BadRequestException If the request is not confirmed.
   * @throws ConflictException If inventory reservations are inconsistent.
   *
   * @remarks
   * The request must be CONFIRMED before it can be shipped.
   *
   * Inventory quantity and reserved quantity are decreased together.
   * A RELEASE movement closes the reservation balance, and a SALE
   * movement records the physical stock deduction.
   *
   * Inventory changes and the SHIPPED status update are committed
   * in the same transaction.
   */
  async ship(
    adminId: number,
    requestId: number,
    dto: ShipBulkOrderRequestDto,
  ): Promise<AdminBulkOrderRequest> {
    await this.dataSource.transaction(async (manager) => {
      const request = await this.getLockedRequest(manager, requestId);

      if (request.status !== BulkOrderRequestStatus.CONFIRMED) {
        throw new BadRequestException(
          'Only confirmed bulk order requests can be shipped.',
        );
      }

      await this.fulfillBulkRequestInventory(manager, requestId);

      request.status = BulkOrderRequestStatus.SHIPPED;
      request.trackingNumber = dto.trackingNumber?.trim() || null;
      request.shippedAt = new Date();
      request.shippedBy = { id: adminId } as never;

      await manager.getRepository(BulkOrderRequest).save(request);
    });

    return this.findOne(requestId);
  }

  /**
   * Marks a shipped bulk order request as delivered.
   *
   * @param adminId - Identifier of the administrator confirming delivery.
   * @param requestId - Identifier of the bulk order request.
   * @returns The updated bulk order request.
   * @throws NotFoundException If the request does not exist.
   * @throws BadRequestException If the request has not been shipped.
   *
   * @remarks
   * Delivery confirmation does not modify inventory.
   * The request must already be in SHIPPED status.
   */
  async deliver(
    adminId: number,
    requestId: number,
  ): Promise<AdminBulkOrderRequest> {
    await this.dataSource.transaction(async (manager) => {
      const request = await this.getLockedRequest(manager, requestId);

      if (request.status !== BulkOrderRequestStatus.SHIPPED) {
        throw new BadRequestException(
          'Only shipped bulk order requests can be marked as delivered.',
        );
      }

      request.status = BulkOrderRequestStatus.DELIVERED;
      request.deliveredAt = new Date();
      request.deliveredBy = { id: adminId } as never;

      await manager.getRepository(BulkOrderRequest).save(request);
    });

    return this.findOne(requestId);
  }

  /**
   * Deducts all outstanding inventory reservations for a bulk request.
   *
   * @param manager - Active transaction entity manager.
   * @param requestId - Identifier of the bulk order request.
   * @returns Resolves after stock balances and inventory movements are saved.
   * @throws ConflictException If reservation history or stock balances are inconsistent.
   *
   * @remarks
   * Outstanding quantities are calculated from RESERVE minus RELEASE
   * movements, grouped by variant and warehouse.
   *
   * For every outstanding reservation:
   * - reservedQuantity is decreased.
   * - physical quantity is decreased.
   * - a RELEASE movement closes the reservation.
   * - a SALE movement records the stock deduction.
   *
   * The caller must hold the request lock and execute this method
   * inside the same transaction as the request status update.
   */
  private async fulfillBulkRequestInventory(
    manager: EntityManager,
    requestId: number,
  ): Promise<void> {
    const movementRepository = manager.getRepository(InventoryMovement);
    const stockRepository = manager.getRepository(InventoryStock);

    const movements = await movementRepository
      .createQueryBuilder('movement')
      .where('movement.referenceType = :referenceType', {
        referenceType: 'BULK_ORDER_REQUEST',
      })
      .andWhere('movement.referenceId = :requestId', { requestId })
      .andWhere('movement.type IN (:...types)', {
        types: [InventoryMovementType.RESERVE, InventoryMovementType.RELEASE],
      })
      .orderBy('movement.id', 'ASC')
      .getMany();

    const balances = new Map<
      string,
      {
        variantId: number;
        warehouseId: number;
        quantity: number;
      }
    >();

    for (const movement of movements) {
      const key = `${movement.variantId}:${movement.warehouseId}`;
      const current = balances.get(key);

      const delta =
        movement.type === InventoryMovementType.RESERVE
          ? movement.quantity
          : -movement.quantity;

      if (current) {
        current.quantity += delta;
      } else {
        balances.set(key, {
          variantId: movement.variantId,
          warehouseId: movement.warehouseId,
          quantity: delta,
        });
      }
    }

    const allBalances = Array.from(balances.values());

    if (allBalances.some((balance) => balance.quantity < 0)) {
      throw new ConflictException(
        'Bulk request inventory reservation history is inconsistent.',
      );
    }

    const outstanding = allBalances.filter((balance) => balance.quantity > 0);

    if (outstanding.length === 0) {
      throw new ConflictException(
        'No outstanding inventory reservation exists for this request.',
      );
    }

    const variantIds = [
      ...new Set(outstanding.map((item) => item.variantId)),
    ].sort((a, b) => a - b);

    const warehouseIds = [
      ...new Set(outstanding.map((item) => item.warehouseId)),
    ].sort((a, b) => a - b);

    const stocks = await stockRepository
      .createQueryBuilder('stock')
      .innerJoinAndSelect('stock.variant', 'variant')
      .innerJoinAndSelect('stock.warehouse', 'warehouse')
      .where('stock.variant_id IN (:...variantIds)', { variantIds })
      .andWhere('stock.warehouse_id IN (:...warehouseIds)', {
        warehouseIds,
      })
      .orderBy('stock.variant_id', 'ASC')
      .addOrderBy('stock.warehouse_id', 'ASC')
      .setLock('pessimistic_write')
      .getMany();

    const stocksByLocation = new Map(
      stocks.map((stock) => [
        `${stock.variant.id}:${stock.warehouse.id}`,
        stock,
      ]),
    );

    const releaseMovements: InventoryMovement[] = [];
    const saleMovements: InventoryMovement[] = [];

    for (const reservation of outstanding) {
      const key = `${reservation.variantId}:${reservation.warehouseId}`;
      const stock = stocksByLocation.get(key);

      if (!stock) {
        throw new ConflictException(
          `Inventory stock not found for variant ${reservation.variantId} and warehouse ${reservation.warehouseId}.`,
        );
      }

      if (
        stock.reservedQuantity < reservation.quantity ||
        stock.quantity < reservation.quantity
      ) {
        throw new ConflictException(
          `Reserved or physical inventory is insufficient for variant ${reservation.variantId}.`,
        );
      }

      const previousQuantity = stock.quantity;

      stock.reservedQuantity -= reservation.quantity;
      stock.quantity -= reservation.quantity;

      releaseMovements.push(
        movementRepository.create({
          variantId: reservation.variantId,
          warehouseId: reservation.warehouseId,
          type: InventoryMovementType.RELEASE,
          quantity: reservation.quantity,
          beforeQuantity: previousQuantity,
          afterQuantity: previousQuantity,
          referenceType: 'BULK_ORDER_REQUEST',
          referenceId: requestId,
          reason:
            'Inventory reservation consumed during bulk request shipment.',
        }),
      );

      saleMovements.push(
        movementRepository.create({
          variantId: reservation.variantId,
          warehouseId: reservation.warehouseId,
          type: InventoryMovementType.SALE,
          quantity: reservation.quantity,
          beforeQuantity: previousQuantity,
          afterQuantity: stock.quantity,
          referenceType: 'BULK_ORDER_REQUEST',
          referenceId: requestId,
          reason: 'Inventory sold and shipped for bulk order request.',
        }),
      );
    }

    await stockRepository.save(stocks);
    await movementRepository.save([...releaseMovements, ...saleMovements]);
  }
}
