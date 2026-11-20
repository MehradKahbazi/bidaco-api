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
import { existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

import { Permissions } from '../common/decorators/permissions.decorator';
import { AdminMediaQueryDto } from './dto/admin-media-query.dto';
import { MediaService } from './media.service';

/**
 * MIME types accepted by the media upload endpoint.
 *
 * SVG is intentionally excluded because it can contain active content.
 * File extensions are generated from the validated MIME type rather than
 * trusting the extension supplied by the client.
 */
const ALLOWED_IMAGE_TYPES: Readonly<Record<string, string>> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

/**
 * Maximum upload size accepted by the media library: 5 MiB.
 */
const MAX_UPLOAD_SIZE = 5 * 1024 * 1024;

/**
 * Exposes permission-protected endpoints for the administrative media
 * library.
 *
 * The upload endpoint stores image files on the local filesystem and
 * delegates database persistence and deletion rules to MediaService.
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
   * The multipart form field must be named `file`. Multer writes the file
   * under `public/static/media` using a generated UUID filename.
   *
   * @param file Uploaded image file.
   * @returns The persisted media record.
   */
  @Post('upload')
  @Permissions('media.create')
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
          const extension = ALLOWED_IMAGE_TYPES[file.mimetype];

          // The file filter rejects unsupported MIME types before storage.
          if (!extension) {
            callback(new Error('Unsupported image file type.'), '');
            return;
          }

          callback(null, `${randomUUID()}${extension}`);
        },
      }),

      limits: {
        fileSize: MAX_UPLOAD_SIZE,
        files: 1,
      },

      fileFilter: (_request, file, callback) => {
        if (!Object.hasOwn(ALLOWED_IMAGE_TYPES, file.mimetype)) {
          // Reject the file without passing an error to the callback.
          // The upload handler below returns the appropriate HTTP error.
          callback(null, false);
          return;
        }

        callback(null, true);
      },
    }),
  )
  upload(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No valid image file was uploaded.');
    }

    return this.mediaService.createFromUpload(file);
  }

  /**
   * Soft-deletes a media record and removes its managed local file.
   *
   * Deletion is rejected while the media is referenced by a product or
   * brand logo.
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
