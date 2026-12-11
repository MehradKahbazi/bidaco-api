import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import multer from 'multer';

import { CurrentUser } from '../common/decorators/current-user.decorator';
import { MediaService } from '../media/media.service';
import { CreateBulkOrderRequestDto } from './dto/create-bulk-order-request.dto';
import { CreatePaymentEvidenceDto } from './dto/create-payment-evidence.dto';
import { BulkOrderRequest } from './entities/bulk-order-request.entity';
import { BulkOrderRequestPaymentEvidence } from './entities/bulk-order-request-payment-evidence.entity';
import { BulkOrderRequestStatus } from './enums/bulk-order-request-status.enum';
import { BulkOrderRequestsService } from './bulk-order-requests.service';

/**
 * MIME types accepted for customer payment receipt uploads.
 */
const ALLOWED_RECEIPT_TYPES: readonly string[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
];

/**
 * Maximum size accepted for one payment receipt image.
 */
const MAX_RECEIPT_SIZE = 5 * 1024 * 1024;

/**
 * Exposes customer-facing bulk order request endpoints.
 *
 * @remarks
 * Authentication is enforced by application-wide guards.
 * All read and upload operations are scoped to the authenticated customer.
 */
@ApiTags('Bulk Order Requests')
@ApiBearerAuth()
@Controller('bulk-order-requests')
export class BulkOrderRequestsController {
  /**
   * Initializes the controller dependencies.
   *
   * @param bulkOrderRequestsService Service handling bulk order operations.
   * @param mediaService Service responsible for persisting uploaded media.
   */
  constructor(
    private readonly bulkOrderRequestsService: BulkOrderRequestsService,
    private readonly mediaService: MediaService,
  ) {}

  /**
   * Returns all bulk order requests belonging to the authenticated customer.
   *
   * @param customerId ID of the authenticated customer.
   * @returns Customer-owned bulk order requests.
   */
  @Get()
  @ApiOperation({ summary: 'Get my bulk order requests' })
  @ApiOkResponse({
    description: 'Customer bulk order requests retrieved successfully.',
    type: BulkOrderRequest,
    isArray: true,
  })
  findMine(@CurrentUser('sub') customerId: number) {
    return this.bulkOrderRequestsService.findMine(customerId);
  }

  /**
   * Returns one bulk order request belonging to the authenticated customer.
   *
   * @param customerId ID of the authenticated customer.
   * @param requestId ID of the requested bulk order.
   * @returns The request with its items and payment evidence.
   */
  @Get(':requestId')
  @ApiOperation({ summary: 'Get my bulk order request details' })
  @ApiParam({
    name: 'requestId',
    type: Number,
    description: 'Bulk order request identifier.',
  })
  @ApiOkResponse({
    description: 'Bulk order request details retrieved successfully.',
    type: BulkOrderRequest,
  })
  findMineById(
    @CurrentUser('sub') customerId: number,
    @Param('requestId', ParseIntPipe) requestId: number,
  ) {
    return this.bulkOrderRequestsService.findMineById(customerId, requestId);
  }

  /**
   * Creates a new bulk order request for the authenticated customer.
   *
   * @param customerId ID of the authenticated customer.
   * @param dto Requested variants, quantities, and optional customer note.
   * @returns The created bulk order request with its items.
   */
  @Post()
  @ApiOperation({ summary: 'Create a bulk order request' })
  @ApiCreatedResponse({
    description: 'Bulk order request created successfully.',
    type: BulkOrderRequest,
  })
  create(
    @CurrentUser('sub') customerId: number,
    @Body() dto: CreateBulkOrderRequestDto,
  ) {
    return this.bulkOrderRequestsService.create(customerId, dto);
  }

  /**
   * Uploads a receipt image for a bulk order request owned by the customer.
   *
   * @param customerId ID of the authenticated customer.
   * @param requestId ID of the target bulk order request.
   * @param file Uploaded receipt image held in memory.
   * @returns The persisted media record.
   *
   * @throws BadRequestException When the request cannot accept evidence
   * or the uploaded file is invalid.
   *
   * @remarks
   * The upload is held in memory until request ownership and status
   * have been validated. No file is written to disk for unauthorized
   * or ineligible requests.
   *
   * MediaService validates the actual image signature before persistence.
   */
  @Post(':requestId/payment-evidence/receipt')
  @ApiOperation({ summary: 'Upload a receipt for my bulk order request' })
  @ApiParam({
    name: 'requestId',
    type: Number,
    description: 'Bulk order request identifier.',
  })
  @ApiCreatedResponse({
    description: 'Receipt image uploaded successfully.',
  })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: multer.memoryStorage(),
      limits: {
        fileSize: MAX_RECEIPT_SIZE,
        files: 1,
      },
      fileFilter: (_request, file, callback) => {
        if (!ALLOWED_RECEIPT_TYPES.includes(file.mimetype)) {
          callback(null, false);
          return;
        }

        callback(null, true);
      },
    }),
  )
  async uploadPaymentReceipt(
    @CurrentUser('sub') customerId: number,
    @Param('requestId', ParseIntPipe) requestId: number,
    @UploadedFile() file: Express.Multer.File,
  ) {
    const request = await this.bulkOrderRequestsService.findMineById(
      customerId,
      requestId,
    );

    const allowedStatuses = [
      BulkOrderRequestStatus.AWAITING_PAYMENT,
      BulkOrderRequestStatus.PAYMENT_UNDER_REVIEW,
    ];

    if (!allowedStatuses.includes(request.status)) {
      throw new BadRequestException(
        'A receipt cannot be uploaded for this request.',
      );
    }

    if (!file?.buffer?.length) {
      throw new BadRequestException('No valid receipt image was uploaded.');
    }

    return this.mediaService.createFromBuffer(file.buffer, file.mimetype);
  }

  /**
   * Submits payment evidence and an optional receipt image
   * for a bulk order request owned by the authenticated customer.
   *
   * @param customerId ID of the authenticated customer.
   * @param requestId ID of the target bulk order request.
   * @param dto Payment tracking number, receipt media reference, and description.
   * @param file Optional receipt image held in memory.
   * @returns The newly created payment evidence record.
   *
   * @throws BadRequestException When the uploaded receipt is invalid.
   *
   * @remarks
   * The receipt image is persisted only after request ownership and status
   * have been validated. If evidence submission fails after media creation,
   * the newly created media record and its physical file are removed.
   */
  @Post(':requestId/payment-evidence')
  @ApiOperation({ summary: 'Submit payment evidence for a bulk order request' })
  @ApiParam({
    name: 'requestId',
    type: Number,
    description: 'Bulk order request identifier.',
  })
  @ApiCreatedResponse({
    description: 'Payment evidence submitted successfully.',
    type: BulkOrderRequestPaymentEvidence,
  })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: multer.memoryStorage(),
      limits: {
        fileSize: MAX_RECEIPT_SIZE,
        files: 1,
      },
      fileFilter: (_request, file, callback) => {
        if (!ALLOWED_RECEIPT_TYPES.includes(file.mimetype)) {
          callback(
            new BadRequestException('Unsupported payment receipt image type.'),
            false,
          );
          return;
        }

        callback(null, true);
      },
    }),
  )
  async submitPaymentEvidence(
    @CurrentUser('sub') customerId: number,
    @Param('requestId', ParseIntPipe) requestId: number,
    @Body() dto: CreatePaymentEvidenceDto,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<BulkOrderRequestPaymentEvidence> {
    /**
     * Validate request ownership and status before persisting an uploaded file.
     */
    const request = await this.bulkOrderRequestsService.findMineById(
      customerId,
      requestId,
    );

    const allowedStatuses = [
      BulkOrderRequestStatus.AWAITING_PAYMENT,
      BulkOrderRequestStatus.PAYMENT_UNDER_REVIEW,
    ];

    if (!allowedStatuses.includes(request.status)) {
      throw new BadRequestException(
        'Payment evidence cannot be submitted for this request.',
      );
    }

    if (file && !file.buffer?.length) {
      throw new BadRequestException('The uploaded receipt image is empty.');
    }

    let createdMediaId: number | null = null;

    try {
      /**
       * Persist the uploaded receipt and attach its identifier to the DTO.
       */
      if (file) {
        const media = await this.mediaService.createFromBuffer(
          file.buffer,
          file.mimetype,
        );

        createdMediaId = media.id;
      }

      return await this.bulkOrderRequestsService.submitPaymentEvidence(
        customerId,
        requestId,
        {
          ...dto,
          ...(createdMediaId ? { receiptMediaId: createdMediaId } : {}),
        },
      );
    } catch (error: unknown) {
      /**
       * Remove the newly uploaded media when evidence submission fails.
       */
      if (createdMediaId !== null) {
        await this.mediaService.remove(createdMediaId).catch(() => undefined);
      }

      throw error;
    }
  }

  /**
   * Cancels a bulk order request owned by the authenticated customer.
   *
   * @param customerId - Identifier of the authenticated customer.
   * @param requestId - Identifier of the request to cancel.
   * @returns The cancelled bulk order request.
   *
   * @remarks
   * Only requests awaiting payment can be cancelled.
   * Outstanding inventory reservations are released transactionally.
   */
  @Patch(':requestId/cancel')
  @ApiOperation({ summary: 'Cancel my bulk order request' })
  @ApiParam({
    name: 'requestId',
    type: Number,
    description: 'Bulk order request identifier.',
  })
  @ApiOkResponse({
    description: 'Bulk order request cancelled successfully.',
    type: BulkOrderRequest,
  })
  cancel(
    @CurrentUser('sub') customerId: number,
    @Param('requestId', ParseIntPipe) requestId: number,
  ) {
    return this.bulkOrderRequestsService.cancel(customerId, requestId);
  }
}
