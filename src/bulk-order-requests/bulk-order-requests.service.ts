import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'crypto';
import { DataSource, Repository } from 'typeorm';

import { ProductStatus } from '../products/enums/product-status.enum';
import { ProductVariant } from '../products/entities/product-variant.entity';
import { CreateBulkOrderRequestDto } from './dto/create-bulk-order-request.dto';
import { CreatePaymentEvidenceDto } from './dto/create-payment-evidence.dto';
import { BulkOrderRequest } from './entities/bulk-order-request.entity';
import { BulkOrderRequestItem } from './entities/bulk-order-request-item.entity';
import { BulkOrderRequestPaymentEvidence } from './entities/bulk-order-request-payment-evidence.entity';
import { BulkOrderRequestStatus } from './enums/bulk-order-request-status.enum';
import { PaymentEvidenceSource } from './enums/payment-evidence-source.enum';
import { PaymentEvidenceStatus } from './enums/payment-evidence-status.enum';

/**
 * Manages bulk order request creation and payment evidence submission.
 *
 * @remarks
 * Uses NestJS dependency injection through @Injectable().
 * All database writes are executed inside TypeORM transactions.
 */
@Injectable()
export class BulkOrderRequestsService {
  /**
   * Initializes the service dependencies.
   *
   * @param bulkOrderRequestRepository Repository for bulk order requests.
   * @param dataSource TypeORM data source for transactional operations.
   * @remarks
   * @InjectRepository() provides the request repository.
   * DataSource is injected by NestJS for transaction management.
   */
  constructor(
    @InjectRepository(BulkOrderRequest)
    private readonly bulkOrderRequestRepository: Repository<BulkOrderRequest>,
    private readonly dataSource: DataSource,
  ) {}

  /**
   * Creates a bulk order request for the authenticated customer.
   *
   * @param customerId ID of the customer creating the request.
   * @param dto Requested variant IDs, quantities, and optional note.
   * @remarks
   * Validates every variant and quantity before saving the request.
   * All items and the request are persisted atomically in one transaction.
   * At least one item must exceed its online order quantity limit.
   * @returns The created request with its items.
   * @throws BadRequestException If the payload or quantities are invalid.
   * @throws NotFoundException If any requested variant is unavailable.
   */
  async create(
    customerId: number,
    dto: CreateBulkOrderRequestDto,
  ): Promise<BulkOrderRequest> {
    const variantIds = dto.items.map((item) => item.variantId);

    if (new Set(variantIds).size !== variantIds.length) {
      throw new BadRequestException(
        'Duplicate product variants are not allowed.',
      );
    }

    const requestId = await this.dataSource.transaction(async (manager) => {
      const variantRepository = manager.getRepository(ProductVariant);
      const requestRepository = manager.getRepository(BulkOrderRequest);
      const itemRepository = manager.getRepository(BulkOrderRequestItem);

      const variants = await variantRepository
        .createQueryBuilder('variant')
        .innerJoinAndSelect('variant.product', 'product')
        .where('variant.id IN (:...variantIds)', { variantIds })
        .andWhere('variant.active = :active', { active: true })
        .andWhere('product.status = :status', {
          status: ProductStatus.ACTIVE,
        })
        .orderBy('variant.id', 'ASC')
        .setLock('pessimistic_write')
        .getMany();

      if (variants.length !== variantIds.length) {
        throw new NotFoundException(
          'One or more requested product variants are unavailable.',
        );
      }

      const variantsMap = new Map(
        variants.map((variant) => [variant.id, variant]),
      );

      const requestItems: Partial<BulkOrderRequestItem>[] = [];
      let subtotal = 0n;
      let hasBulkQuantity = false;

      for (const requestedItem of dto.items) {
        const variant = variantsMap.get(requestedItem.variantId);

        if (!variant) {
          throw new NotFoundException(
            `Product variant ${requestedItem.variantId} was not found.`,
          );
        }

        this.validateQuantity(variant, requestedItem.quantity);

        if (requestedItem.quantity > variant.maxOnlineOrderQuantity) {
          hasBulkQuantity = true;
        }

        const unitPrice = BigInt(variant.price);
        const totalPrice = unitPrice * BigInt(requestedItem.quantity);

        subtotal += totalPrice;

        requestItems.push({
          productId: variant.product.id,
          variantId: variant.id,
          variant,
          productName: variant.product.name,
          sku: variant.sku,
          variantTitle: null,
          quantity: requestedItem.quantity,
          unitPrice: unitPrice.toString(),
          totalPrice: totalPrice.toString(),
        });
      }

      if (!hasBulkQuantity) {
        throw new BadRequestException(
          'At least one item must exceed its online order limit.',
        );
      }

      const request = requestRepository.create({
        requestNumber: this.generateRequestNumber(),
        status: BulkOrderRequestStatus.AWAITING_PAYMENT,
        subtotal: subtotal.toString(),
        customerNote: dto.customerNote?.trim() || null,
        customer: { id: customerId },
        items: requestItems.map((item) => itemRepository.create(item)),
      });

      const savedRequest = await requestRepository.save(request);

      return savedRequest.id;
    });

    const createdRequest = await this.bulkOrderRequestRepository.findOne({
      where: { id: requestId },
      relations: {
        items: true,
      },
    });

    if (!createdRequest) {
      throw new NotFoundException('Bulk order request was not found.');
    }

    return createdRequest;
  }

  /**
   * Submits payment evidence for an existing bulk order request.
   *
   * @param customerId ID of the authenticated customer.
   * @param requestId ID of the bulk order request.
   * @param dto Payment tracking number, receipt image, and description.
   * @remarks
   * @Injectable() provides this service through NestJS dependency injection.
   * Only the request owner can submit payment evidence.
   * Evidence creation and request status updates are transactional.
   * @returns The newly created payment evidence record.
   * @throws BadRequestException If the evidence is empty or the request is closed.
   * @throws NotFoundException If the request does not belong to the customer.
   */
  async submitPaymentEvidence(
    customerId: number,
    requestId: number,
    dto: CreatePaymentEvidenceDto,
  ): Promise<BulkOrderRequestPaymentEvidence> {
    const trackingNumber = dto.trackingNumber?.trim() || null;
    const description = dto.description?.trim() || null;
    const receiptMediaId = dto.receiptMediaId ?? null;

    if (!trackingNumber && !receiptMediaId) {
      throw new BadRequestException(
        'A payment tracking number or receipt image is required.',
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const requestRepository = manager.getRepository(BulkOrderRequest);
      const evidenceRepository = manager.getRepository(
        BulkOrderRequestPaymentEvidence,
      );

      const request = await requestRepository.findOne({
        where: {
          id: requestId,
          customer: { id: customerId },
        },
        lock: {
          mode: 'pessimistic_write',
        },
      });

      if (!request) {
        throw new NotFoundException('Bulk order request was not found.');
      }

      const allowedStatuses = [
        BulkOrderRequestStatus.AWAITING_PAYMENT,
        BulkOrderRequestStatus.PAYMENT_UNDER_REVIEW,
      ];

      if (!allowedStatuses.includes(request.status)) {
        throw new BadRequestException(
          'Payment evidence cannot be submitted for this request.',
        );
      }

      const evidence = evidenceRepository.create({
        request: { id: request.id },
        source: PaymentEvidenceSource.CUSTOMER,
        submittedBy: { id: customerId },
        trackingNumber,
        receiptMediaId,
        description,
        status: PaymentEvidenceStatus.PENDING,
      });

      const savedEvidence = await evidenceRepository.save(evidence);

      request.status = BulkOrderRequestStatus.PAYMENT_UNDER_REVIEW;

      await requestRepository.save(request);

      return savedEvidence;
    });
  }

  /**
   * Validates the requested quantity for a product variant.
   *
   * @param variant Product variant containing order constraints.
   * @param quantity Quantity requested by the customer.
   * @remarks
   * Checks the minimum order quantity and configured quantity step.
   * This method does not validate the online order maximum.
   * @returns void
   * @throws BadRequestException If the quantity violates order constraints.
   */
  private validateQuantity(variant: ProductVariant, quantity: number): void {
    const minQuantity = variant.minOrderQuantity;
    const quantityStep = variant.orderQuantityStep;

    if (quantity < minQuantity) {
      throw new BadRequestException(
        `Minimum order quantity for ${variant.sku} is ${minQuantity}.`,
      );
    }

    if (quantityStep < 1 || (quantity - minQuantity) % quantityStep !== 0) {
      throw new BadRequestException(
        `Quantity for ${variant.sku} must follow the order step of ${quantityStep}.`,
      );
    }
  }

  /**
   * Generates a unique identifier for a bulk order request.
   *
   * @remarks
   * Combines a base-36 timestamp with a cryptographically generated suffix.
   * The result is intended for human-readable request identification.
   * @returns A unique request number with the BULK prefix.
   */
  private generateRequestNumber(): string {
    const timestamp = Date.now().toString(36).toUpperCase();
    const randomSuffix = randomBytes(4).toString('hex').toUpperCase();

    return `BULK-${timestamp}-${randomSuffix}`;
  }
}
