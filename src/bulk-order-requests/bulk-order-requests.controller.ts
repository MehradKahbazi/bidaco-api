import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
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
import { existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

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
const ALLOWED_RECEIPT_TYPES: Readonly<Record<string, string>> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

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
  ): Promise<BulkOrderRequest> {
    return this.bulkOrderRequestsService.create(customerId, dto);
  }

  /**
   * Uploads a receipt image for a bulk order request owned by the customer.
   *
   * @param customerId ID of the authenticated customer.
   * @param requestId ID of the target bulk order request.
   * @param file Uploaded receipt image.
   * @returns The persisted media record.
   *
   * @remarks
   * Only the request owner can upload a receipt.
   * Uploads are allowed only while payment evidence can still be submitted.
   * The image is stored through the existing MediaService.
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
      storage: multer.diskStorage({
        destination: (_request, _file, callback) => {
          const directory = resolve(process.cwd(), 'public', 'static', 'media');

          try {
            if (!existsSync(directory)) {
              mkdirSync(directory, { recursive: true });
            }

            callback(null, directory);
          } catch {
            callback(
              new Error('Unable to create media storage directory.'),
              directory,
            );
          }
        },
        filename: (_request, file, callback) => {
          const extension = ALLOWED_RECEIPT_TYPES[file.mimetype];

          if (!extension) {
            callback(new Error('Unsupported receipt image type.'), '');
            return;
          }

          callback(null, `${randomUUID()}${extension}`);
        },
      }),
      limits: {
        fileSize: MAX_RECEIPT_SIZE,
        files: 1,
      },
      fileFilter: (_request, file, callback) => {
        if (!Object.hasOwn(ALLOWED_RECEIPT_TYPES, file.mimetype)) {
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

    if (!file) {
      throw new BadRequestException('No valid receipt image was uploaded.');
    }

    return this.mediaService.createFromUpload(file);
  }

  /**
   * Submits payment evidence for an existing bulk order request.
   *
   * @param customerId ID of the authenticated customer.
   * @param requestId ID of the bulk order request.
   * @param dto Payment tracking number, receipt image, and description.
   * @returns The newly created payment evidence record.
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
  submitPaymentEvidence(
    @CurrentUser('sub') customerId: number,
    @Param('requestId', ParseIntPipe) requestId: number,
    @Body() dto: CreatePaymentEvidenceDto,
  ): Promise<BulkOrderRequestPaymentEvidence> {
    return this.bulkOrderRequestsService.submitPaymentEvidence(
      customerId,
      requestId,
      dto,
    );
  }
}
