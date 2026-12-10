import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import multer from 'multer';

import { Permissions } from '../common/decorators/permissions.decorator';
import { AdminMediaQueryDto } from './dto/admin-media-query.dto';
import { MediaService } from './media.service';

/**
 * MIME types accepted by the media upload endpoint.
 *
 * SVG is intentionally excluded because it can contain active content.
 * The actual file signature is validated by MediaService before storage.
 */
const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
] as const;

/**
 * Maximum upload size accepted by the media library: 5 MiB.
 */
const MAX_UPLOAD_SIZE = 5 * 1024 * 1024;

/**
 * Exposes permission-protected endpoints for the administrative media
 * library.
 *
 * Uploaded image content is first held in memory. MediaService validates
 * the actual image signature before writing the file to local storage.
 */
@Controller('admin/media')
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  /**
   * Returns a paginated list of uploaded media records.
   *
   * @param query Validated pagination options.
   * @returns Media items and pagination metadata.
   */
  @Get()
  @Permissions('media.read')
  findPage(@Query() query: AdminMediaQueryDto) {
    return this.mediaService.findPage(query);
  }

  /**
   * Returns one media record by its identifier.
   *
   * @param id Media identifier from the route.
   * @returns The requested media record.
   */
  @Get(':id')
  @Permissions('media.read')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.mediaService.findOne(id);
  }

  /**
   * Uploads an image and creates its media-library database record.
   *
   * The multipart form field must be named `file`. Multer stores the
   * uploaded content in memory until MediaService validates its signature.
   *
   * @param file Uploaded image file.
   * @returns The persisted media record.
   * @throws BadRequestException When no supported image is uploaded.
   */
  @Post('upload')
  @Permissions('media.create')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: multer.memoryStorage(),
      limits: {
        fileSize: MAX_UPLOAD_SIZE,
        files: 1,
      },
      fileFilter: (_request, file, callback) => {
        if (
          !ALLOWED_IMAGE_TYPES.includes(
            file.mimetype as (typeof ALLOWED_IMAGE_TYPES)[number],
          )
        ) {
          callback(null, false);
          return;
        }

        callback(null, true);
      },
    }),
  )
  upload(@UploadedFile() file: Express.Multer.File) {
    if (!file?.buffer?.length) {
      throw new BadRequestException('No valid image file was uploaded.');
    }

    return this.mediaService.createFromBuffer(file.buffer, file.mimetype);
  }

  /**
   * Soft-deletes a media record and removes its managed local file.
   *
   * Deletion is rejected while the media is referenced by a product,
   * brand logo, or bulk order payment evidence.
   *
   * @param id Media identifier from the route.
   * @returns A deletion confirmation.
   */
  @Delete(':id')
  @Permissions('media.delete')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.mediaService.remove(id);
  }
}
