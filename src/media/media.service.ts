import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { existsSync, mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { Repository } from 'typeorm';

import { Brand } from '../brands/entities/brand.entity';
import { ProductMedia } from './entities/product-media.entity';
import { Media } from './entities/media.entity';
import { AdminMediaQueryDto } from './dto/admin-media-query.dto';
import { randomUUID } from 'node:crypto';
import { BulkOrderRequestPaymentEvidence } from '../bulk-order-requests/entities/bulk-order-request-payment-evidence.entity';

/**
 * Handles administrative media-library operations.
 *
 * Uploaded files are stored under `public/static/media`, while the database
 * stores a relative path such as `media/example.webp`. The relative path is
 * independent of the API host and can be combined with the public static
 * asset base URL by clients.
 *
 * A media record cannot be deleted while it is referenced by a product-media
 * association or by a brand logo.
 */
@Injectable()
export class MediaService {
  /**
   * Absolute directory containing uploaded media files.
   */
  private readonly mediaDirectory = resolve(
    process.cwd(),
    'public',
    'static',
    'media',
  );

  constructor(
    @InjectRepository(Media)
    private readonly mediaRepository: Repository<Media>,

    @InjectRepository(ProductMedia)
    private readonly productMediaRepository: Repository<ProductMedia>,

    @InjectRepository(Brand)
    private readonly brandRepository: Repository<Brand>,

    @InjectRepository(BulkOrderRequestPaymentEvidence)
    private readonly paymentEvidenceRepository: Repository<BulkOrderRequestPaymentEvidence>,
  ) {}

  /**
   * Returns a paginated list of media records.
   *
   * Newest uploads are returned first. Soft-deleted records are excluded by
   * TypeORM's default repository behavior.
   *
   * @param query Validated page and page-size options.
   * @returns Media records and pagination metadata.
   */
  async findPage(query: AdminMediaQueryDto) {
    const [items, total] = await this.mediaRepository.findAndCount({
      order: {
        createdAt: 'DESC',
        id: 'DESC',
      },
      skip: query.skip,
      take: query.limit,
    });

    return {
      items,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  /**
   * Finds one media record by its database identifier.
   *
   * @param id Media identifier.
   * @returns The requested media record.
   * @throws NotFoundException When the record does not exist.
   */
  async findOne(id: number): Promise<Media> {
    const media = await this.mediaRepository.findOne({
      where: { id },
    });

    if (!media) {
      throw new NotFoundException(`Media with ID ${id} was not found.`);
    }

    return media;
  }

  /**
   * Creates a media record for a file already written by the upload
   * interceptor.
   *
   * If database persistence fails, the newly uploaded file is removed so
   * that an orphaned file is not left in the media directory.
   *
   * @param file Uploaded image provided by Multer.
   * @returns The persisted media record.
   */
  async createFromUpload(file: Express.Multer.File): Promise<Media> {
    if (!file) {
      throw new BadRequestException('No file was uploaded.');
    }

    const relativePath = `media/${file.filename}`;

    try {
      const media = this.mediaRepository.create({
        path: relativePath,
        mimeType: String(file.mimetype),
        size: Number(file.size),
        width: null,
        height: null,
      });

      return await this.mediaRepository.save(media);
    } catch (error: unknown) {
      this.removeUploadedFile(file.filename);
      throw error;
    }
  }

  /**
   * Validates an image buffer and persists it as a media record.
   *
   * @param buffer Uploaded image contents.
   * @param declaredMimeType MIME type reported by the upload client.
   * @returns The persisted media record.
   *
   * @throws BadRequestException When the image is empty, unsupported,
   * or its actual file signature does not match the declared MIME type.
   *
   * @remarks
   * The file is written only after its binary signature has been validated.
   * If database persistence fails, the physical file is removed.
   */
  async createFromBuffer(
    buffer: Buffer,
    declaredMimeType: string,
  ): Promise<Media> {
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
      throw new BadRequestException('The uploaded image is empty.');
    }

    const actualMimeType = this.detectImageMimeType(buffer);

    if (!actualMimeType || actualMimeType !== declaredMimeType) {
      throw new BadRequestException(
        'The uploaded file is not a valid image or its content does not match the declared image type.',
      );
    }

    const extensions: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
      'image/gif': '.gif',
    };

    const extension = extensions[actualMimeType];

    if (!extension) {
      throw new BadRequestException('Unsupported image file type.');
    }

    const filename = `${randomUUID()}${extension}`;
    const absolutePath = resolve(this.mediaDirectory, filename);

    try {
      mkdirSync(this.mediaDirectory, { recursive: true });

      writeFileSync(absolutePath, buffer, {
        flag: 'wx',
      });

      const media = this.mediaRepository.create({
        path: `media/${filename}`,
        mimeType: actualMimeType,
        size: buffer.length,
        width: null,
        height: null,
      });

      return await this.mediaRepository.save(media);
    } catch (error: unknown) {
      this.removeUploadedFile(filename);
      throw error;
    }
  }

  /**
   * Detects supported image formats using their binary signatures.
   *
   * @param buffer Uploaded file contents.
   * @returns Detected MIME type or null when the signature is unsupported.
   */
  private detectImageMimeType(buffer: Buffer): string | null {
    // JPEG
    if (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    ) {
      return 'image/jpeg';
    }

    // PNG
    if (
      buffer.length >= 8 &&
      buffer
        .subarray(0, 8)
        .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    ) {
      return 'image/png';
    }

    // GIF
    if (
      buffer.length >= 6 &&
      (buffer.toString('ascii', 0, 6) === 'GIF87a' ||
        buffer.toString('ascii', 0, 6) === 'GIF89a')
    ) {
      return 'image/gif';
    }

    // WebP
    if (
      buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP'
    ) {
      return 'image/webp';
    }

    return null;
  }

  /**
   * Soft-deletes a media record and removes its physical file.
   *
   * Product associations, brand-logo references, and payment evidence
   * references are checked before deletion.
   *
   * @param id Media identifier.
   * @returns A deletion confirmation.
   * @throws NotFoundException When the media record does not exist.
   * @throws ConflictException When the media is still in use.
   */
  async remove(id: number): Promise<{ id: number; deleted: true }> {
    const media = await this.findOne(id);

    const productMediaCount = await this.productMediaRepository.count({
      where: {
        media: { id },
      },
    });

    if (productMediaCount > 0) {
      throw new ConflictException(
        'This media file is assigned to one or more products.',
      );
    }

    const brandLogoCount = await this.brandRepository
      .createQueryBuilder('brand')
      .where('brand.logo = :path', { path: media.path })
      .getCount();

    if (brandLogoCount > 0) {
      throw new ConflictException(
        'This media file is currently used as a brand logo.',
      );
    }

    /**
     * Prevents deleting receipt images that are referenced
     * by existing bulk order payment evidence records.
     */
    const paymentEvidenceCount = await this.paymentEvidenceRepository.count({
      where: {
        receiptMediaId: id,
      },
    });

    if (paymentEvidenceCount > 0) {
      throw new ConflictException(
        'This media file is used as a bulk order payment receipt.',
      );
    }

    const filename = this.getManagedFilename(media.path);

    await this.mediaRepository.softRemove(media);

    if (filename) {
      this.removeUploadedFile(filename);
    }

    return {
      id: media.id,
      deleted: true,
    };
  }

  /**
   * Resolves a database media path to a filename managed by this service.
   *
   * Only paths using the expected `media/` prefix and resolving inside the
   * configured media directory are accepted. This prevents a database path
   * from being used to delete files outside the media storage directory.
   *
   * @param mediaPath Relative path stored in the media table.
   * @returns The managed filename, or null for an unmanaged path.
   */
  private getManagedFilename(mediaPath: string): string | null {
    if (!mediaPath.startsWith('media/')) {
      return null;
    }

    const filename = mediaPath.slice('media/'.length);

    if (!filename || filename.includes('/') || filename.includes('\\')) {
      return null;
    }

    const absolutePath = resolve(this.mediaDirectory, filename);
    const expectedPrefix = `${this.mediaDirectory}${sep}`;

    if (!absolutePath.startsWith(expectedPrefix)) {
      return null;
    }

    return filename;
  }

  /**
   * Removes a file created by the upload interceptor.
   *
   * Missing files are ignored because database cleanup should not fail
   * merely because the physical file has already been removed.
   *
   * @param filename Generated filename inside the managed media directory.
   */
  private removeUploadedFile(filename: string): void {
    const absolutePath = resolve(this.mediaDirectory, filename);
    const expectedPrefix = `${this.mediaDirectory}${sep}`;

    if (!absolutePath.startsWith(expectedPrefix)) {
      return;
    }

    if (existsSync(absolutePath)) {
      unlinkSync(absolutePath);
    }
  }
}
