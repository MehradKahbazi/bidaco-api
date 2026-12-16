import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';

import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Permissions } from '../common/decorators/permissions.decorator';
import { CreatePaymentEvidenceDto } from './dto/create-payment-evidence.dto';
import { RejectBulkOrderRequestDto } from './dto/reject-bulk-order-request.dto';
import { ReviewPaymentEvidenceDto } from './dto/review-payment-evidence.dto';
import { AdminBulkOrderRequestsService } from './admin-bulk-order-requests.service';
import { MediaService } from '../media/media.service';
import multer, { FileFilterCallback } from 'multer';
import { FileInterceptor } from '@nestjs/platform-express';
import { ShipBulkOrderRequestDto } from './dto/ship-bulk-order-request.dto';

/**
 * MIME types accepted for administrator payment receipt uploads.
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
 * Exposes administrator endpoints for managing bulk order requests.
 *
 * @remarks
 * @Controller() registers the admin route prefix.
 * @ApiBearerAuth() documents authentication in Swagger.
 * Permissions are enforced by the application's global guards.
 */
@ApiTags('Admin - Bulk Order Requests')
@ApiBearerAuth('access-token')
@Controller('admin/bulk-order-requests')
export class AdminBulkOrderRequestsController {
  /**
   * Initializes the administrator controller dependencies.
   *
   * @param adminBulkOrderRequestsService Service handling administrator bulk order operations.
   * @param mediaService Service responsible for persisting and removing uploaded media.
   */
  constructor(
    private readonly adminBulkOrderRequestsService: AdminBulkOrderRequestsService,
    private readonly mediaService: MediaService,
  ) {}

  /**
   * Returns all bulk order requests for the admin panel.
   *
   * @returns All requests with customer, items, and payment evidence.
   *
   * @remarks
   * @Get() exposes the collection endpoint.
   * Requires the bulk-order-requests.read permission.
   */
  @Get()
  @Permissions('bulk-order-requests.read')
  @ApiOperation({ summary: 'Get all bulk order requests' })
  findAll() {
    return this.adminBulkOrderRequestsService.findAll();
  }

  /**
   * Returns the complete details of one bulk order request.
   *
   * @param requestId - Identifier of the requested bulk order.
   * @returns The request and its related information.
   *
   * @remarks
   * @Get(':requestId') exposes the request details endpoint.
   * Requires the bulk-order-requests.read permission.
   */
  @Get(':requestId')
  @Permissions('bulk-order-requests.read')
  @ApiOperation({ summary: 'Get bulk order request details' })
  @ApiParam({ name: 'requestId', type: Number })
  findOne(@Param('requestId', ParseIntPipe) requestId: number) {
    return this.adminBulkOrderRequestsService.findOne(requestId);
  }

  /**
   * Adds payment evidence and an optional receipt image to a request
   * on behalf of the authenticated administrator.
   *
   * @param adminId Identifier of the authenticated administrator.
   * @param requestId Identifier of the target request.
   * @param dto Payment tracking information and optional description.
   * @param file Optional receipt image held in memory.
   * @returns The newly created payment evidence.
   *
   * @remarks
   * The uploaded image is persisted before evidence submission.
   * If submission fails, the newly created media record and physical file
   * are removed to prevent orphaned uploads.
   */
  @Post(':requestId/payment-evidence')
  @Permissions('bulk-order-requests.create')
  @ApiOperation({ summary: 'Add payment evidence to a bulk order request' })
  @ApiParam({ name: 'requestId', type: Number })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: multer.memoryStorage(),
      limits: {
        fileSize: MAX_RECEIPT_SIZE,
        files: 1,
      },
      fileFilter: (
        _req: Request,
        file: Express.Multer.File,
        callback: FileFilterCallback,
      ): void => {
        if (!ALLOWED_RECEIPT_TYPES.includes(file.mimetype)) {
          callback(new BadRequestException('فرمت فایل رسید معتبر نیست.'));
          return;
        }

        callback(null, true);
      },
    }),
  )
  async submitPaymentEvidence(
    @CurrentUser('sub') adminId: number,
    @Param('requestId', ParseIntPipe) requestId: number,
    @Body() dto: CreatePaymentEvidenceDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (file && !file.buffer?.length) {
      throw new BadRequestException('The uploaded receipt image is empty.');
    }

    let createdMediaId: number | null = null;

    try {
      /**
       * Persist the receipt image and attach its identifier to the evidence DTO.
       */
      if (file) {
        const media = await this.mediaService.createPrivateReceiptFromBuffer(
          file.buffer,
          file.mimetype,
        );

        createdMediaId = media.id;
      }

      return await this.adminBulkOrderRequestsService.submitPaymentEvidence(
        adminId,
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
        await this.mediaService
          .removePrivateReceipt(createdMediaId)
          .catch(() => undefined);
      }

      throw error;
    }
  }

  /**
   * Reviews an individual payment evidence.
   *
   * @param adminId - Identifier of the authenticated administrator.
   * @param requestId - Identifier of the parent request.
   * @param evidenceId - Identifier of the evidence to review.
   * @param dto - Verification or rejection decision and optional note.
   * @returns The updated payment evidence.
   *
   * @remarks
   * @Patch(':requestId/payment-evidence/:evidenceId') reviews one evidence.
   * Requires the bulk-order-requests.update permission.
   */
  @Patch(':requestId/payment-evidence/:evidenceId')
  @Permissions('bulk-order-requests.update')
  @ApiOperation({ summary: 'Review bulk order payment evidence' })
  @ApiParam({ name: 'requestId', type: Number })
  @ApiParam({ name: 'evidenceId', type: Number })
  reviewPaymentEvidence(
    @CurrentUser('sub') adminId: number,
    @Param('requestId', ParseIntPipe) requestId: number,
    @Param('evidenceId', ParseIntPipe) evidenceId: number,
    @Body() dto: ReviewPaymentEvidenceDto,
  ) {
    return this.adminBulkOrderRequestsService.reviewPaymentEvidence(
      adminId,
      requestId,
      evidenceId,
      dto,
    );
  }

  /**
   * Confirms a bulk order request after payment verification.
   *
   * @param adminId - Identifier of the authenticated administrator.
   * @param requestId - Identifier of the request to confirm.
   * @returns The confirmed bulk order request.
   *
   * @remarks
   * @Patch(':requestId/confirm') performs final confirmation.
   * Requires the bulk-order-requests.update permission.
   */
  @Patch(':requestId/confirm')
  @Permissions('bulk-order-requests.update')
  @ApiOperation({ summary: 'Confirm a bulk order request' })
  @ApiParam({ name: 'requestId', type: Number })
  confirm(
    @CurrentUser('sub') adminId: number,
    @Param('requestId', ParseIntPipe) requestId: number,
  ) {
    return this.adminBulkOrderRequestsService.confirm(adminId, requestId);
  }

  /**
   * Registers shipment of a confirmed bulk order request.
   *
   * @param adminId - Identifier of the authenticated administrator.
   * @param requestId - Identifier of the bulk order request.
   * @param dto - Optional shipment tracking information.
   * @returns The updated bulk order request.
   *
   * @remarks
   * Requires the bulk-order-requests.update permission.
   * Inventory is deducted transactionally when shipment is registered.
   */
  @Patch(':requestId/ship')
  @Permissions('bulk-order-requests.update')
  @ApiOperation({ summary: 'Ship a confirmed bulk order request' })
  @ApiParam({ name: 'requestId', type: Number })
  ship(
    @CurrentUser('sub') adminId: number,
    @Param('requestId', ParseIntPipe) requestId: number,
    @Body() dto: ShipBulkOrderRequestDto,
  ) {
    return this.adminBulkOrderRequestsService.ship(adminId, requestId, dto);
  }

  /**
   * Confirms delivery of a shipped bulk order request.
   *
   * @param adminId - Identifier of the authenticated administrator.
   * @param requestId - Identifier of the bulk order request.
   * @returns The updated bulk order request.
   *
   * @remarks
   * Requires the bulk-order-requests.update permission.
   * Delivery confirmation does not change inventory.
   */
  @Patch(':requestId/deliver')
  @Permissions('bulk-order-requests.update')
  @ApiOperation({ summary: 'Mark a bulk order request as delivered' })
  @ApiParam({ name: 'requestId', type: Number })
  deliver(
    @CurrentUser('sub') adminId: number,
    @Param('requestId', ParseIntPipe) requestId: number,
  ) {
    return this.adminBulkOrderRequestsService.deliver(adminId, requestId);
  }

  /**
   * Rejects a bulk order request with an administrator explanation.
   *
   * @param adminId - Identifier of the authenticated administrator.
   * @param requestId - Identifier of the request to reject.
   * @param dto - Required rejection reason.
   * @returns The rejected bulk order request.
   *
   * @remarks
   * @Patch(':requestId/reject') rejects the complete request.
   * Requires the bulk-order-requests.update permission.
   */
  @Patch(':requestId/reject')
  @Permissions('bulk-order-requests.update')
  @ApiOperation({ summary: 'Reject a bulk order request' })
  @ApiParam({ name: 'requestId', type: Number })
  reject(
    @CurrentUser('sub') adminId: number,
    @Param('requestId', ParseIntPipe) requestId: number,
    @Body() dto: RejectBulkOrderRequestDto,
  ) {
    return this.adminBulkOrderRequestsService.reject(adminId, requestId, dto);
  }

  /**
   * Streams a payment receipt after checking administrator access to its request.
   *
   * @param requestId Bulk order request identifier.
   * @param evidenceId Payment evidence identifier.
   * @returns The private receipt image.
   * @throws NotFoundException When the evidence or receipt does not exist.
   */
  @Get(':requestId/payment-evidence/:evidenceId/receipt')
  @Permissions('bulk-order-requests.read')
  @Header('Cache-Control', 'private, no-store, max-age=0')
  @Header('X-Content-Type-Options', 'nosniff')
  async getPaymentReceipt(
    @Param('requestId', ParseIntPipe) requestId: number,
    @Param('evidenceId', ParseIntPipe) evidenceId: number,
  ): Promise<StreamableFile> {
    const request = await this.adminBulkOrderRequestsService.findOne(requestId);

    const evidence = request.paymentEvidences.find(
      (item) => item.id === evidenceId,
    );

    if (!evidence?.receiptMediaId) {
      throw new NotFoundException('Payment receipt was not found.');
    }

    const receipt = await this.mediaService.getPrivateReceipt(
      evidence.receiptMediaId,
    );

    return new StreamableFile(receipt.buffer, {
      type: receipt.mimeType,
      disposition: 'inline',
      length: receipt.buffer.length,
    });
  }
}
