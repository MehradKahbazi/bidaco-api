import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { existsSync, unlinkSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { Repository } from 'typeorm';

import { Brand } from '../brands/entities/brand.entity';
import { ProductMedia } from './entities/product-media.entity';
import { Media } from './entities/media.entity';
import { AdminMediaQueryDto } from './dto/admin-media-query.dto';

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
   * Soft-deletes a media record and removes its physical file.
   *
   * Product associations and brand-logo references are checked before
   * deletion. This prevents existing catalog records from pointing to
   * a missing asset.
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
