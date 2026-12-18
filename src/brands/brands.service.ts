import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';

import { Brand } from './entities/brand.entity';
import { Product } from '../products/entities/product.entity';

import { CreateBrandDto } from './dto/create-brand.dto';
import { UpdateBrandDto } from './dto/update-brand.dto';
import { BrandResponse, toBrandResponse } from './brand-response.mapper';

/**
 * Implements administrative business logic for product brands.
 *
 * Brands are shared catalog records that can be associated with multiple
 * products through the Product.brand relationship.
 *
 * This service is responsible for:
 * - Listing and retrieving brands.
 * - Creating brands with unique slugs.
 * - Updating brand metadata and activation status.
 * - Preventing duplicate slugs.
 * - Preventing deletion while products still reference a brand.
 *
 * Media upload is intentionally outside this service. The logo property
 * stores a reference to an existing media resource or URL.
 */
@Injectable()
export class BrandsService {
  constructor(
    /**
     * Repository used to persist and retrieve brand records.
     */
    @InjectRepository(Brand)
    private readonly brandsRepository: Repository<Brand>,

    /**
     * Product repository used to check whether a brand is still assigned
     * to one or more products before deletion.
     */
    @InjectRepository(Product)
    private readonly productsRepository: Repository<Product>,
  ) {}

  /**
   * Retrieves all brands for the administration interface.
   *
   * Unlike the public storefront query, this method includes inactive brands
   * so administrators can review and reactivate them.
   *
   * @returns Approved brand responses ordered by name.
   */
  async findAll(): Promise<BrandResponse[]> {
    const brands = await this.brandsRepository.find({
      order: {
        name: 'ASC',
        id: 'ASC',
      },
    });

    return brands.map(toBrandResponse);
  }

  /**
   * Retrieves one brand by its primary key.
   *
   * @param id - Primary key of the requested brand.
   * @returns The matching brand entity.
   * @throws NotFoundException If the brand does not exist.
   */
  async findOne(id: number): Promise<Brand> {
    const brand = await this.brandsRepository.findOne({
      where: { id },
    });

    if (!brand) {
      throw new NotFoundException(`برند با شناسه ${id} پیدا نشد`);
    }

    return brand;
  }

  /**
   * Retrieves one brand as an approved API response.
   *
   * @param id - Primary key of the requested brand.
   * @returns Approved brand response.
   */
  async findOneResponse(id: number): Promise<BrandResponse> {
    const brand = await this.findOne(id);

    return toBrandResponse(brand);
  }

  /**
   * Creates a new brand.
   *
   * The name and slug are trimmed before persistence. The slug must be
   * unique across all existing brand records.
   *
   * If active is omitted, the brand is created as active.
   *
   * @param dto - Validated brand creation payload.
   * @returns The newly persisted brand.
   * @throws ConflictException If another brand already uses the slug.
   */
  async create(dto: CreateBrandDto): Promise<BrandResponse> {
    const slug = dto.slug.trim();

    await this.assertUniqueSlug(slug);

    const brand = this.brandsRepository.create({
      name: dto.name.trim(),
      slug,
      description: dto.description ?? null,
      logo: dto.logo ?? null,
      active: dto.active ?? true,
    });

    try {
      const saved = await this.brandsRepository.save(brand);

      return toBrandResponse(saved);
    } catch (error) {
      this.handleBrandSlugConflict(error);
    }
  }

  /**
   * Applies a partial update to an existing brand.
   *
   * Omitted fields are preserved. Nullable fields such as description and
   * logo can explicitly be cleared by sending null.
   *
   * Deactivating a brand does not modify products that currently reference it.
   * Existing product-brand relationships remain intact.
   *
   * @param id - Primary key of the brand to update.
   * @param dto - Fields to modify.
   * @returns The updated brand.
   * @throws NotFoundException If the brand does not exist.
   * @throws ConflictException If the requested slug belongs to another brand.
   */
  async update(id: number, dto: UpdateBrandDto): Promise<BrandResponse> {
    const brand = await this.findOne(id);

    if (dto.slug !== undefined) {
      const slug = dto.slug.trim();

      if (slug !== brand.slug) {
        await this.assertUniqueSlug(slug, id);
        brand.slug = slug;
      }
    }

    if (dto.name !== undefined) {
      brand.name = dto.name.trim();
    }

    if (dto.description !== undefined) {
      brand.description = dto.description ?? null;
    }

    if (dto.logo !== undefined) {
      brand.logo = dto.logo ?? null;
    }

    if (dto.active !== undefined) {
      brand.active = dto.active;
    }

    try {
      const saved = await this.brandsRepository.save(brand);

      return toBrandResponse(saved);
    } catch (error) {
      this.handleBrandSlugConflict(error);
    }
  }

  /**
   * Soft-deletes a brand that is not assigned to any product.
   *
   * A brand cannot be deleted while products still reference it. Administrators
   * should first reassign those products to another brand or remove their
   * brand association.
   *
   * Soft deletion preserves the database record and its audit information.
   *
   * @param id - Primary key of the brand to delete.
   * @returns A deletion confirmation containing the brand ID.
   * @throws NotFoundException If the brand does not exist.
   * @throws ConflictException If one or more products still reference it.
   */
  async remove(id: number): Promise<{ id: number; deleted: true }> {
    const brand = await this.findOne(id);

    /**
     * Counts all products referencing this brand, including soft-deleted ones.
     *
     * This prevents deleting a brand while historical product records
     * still retain a reference to it.
     */
    const productCount = await this.productsRepository.count({
      where: {
        brand: { id },
      },
      withDeleted: true,
    });

    if (productCount > 0) {
      throw new ConflictException(
        'این برند به یک یا چند محصول متصل است؛ ابتدا باید برند محصولات را تغییر دهید',
      );
    }

    await this.brandsRepository.softRemove(brand);

    return {
      id,
      deleted: true,
    };
  }

  /**
   * Checks whether a slug is already assigned to another brand.
   *
   * Soft-deleted brands are included because the database unique index
   * continues to reserve their slugs.
   *
   * When updating a brand, its own ID is excluded from the uniqueness check.
   *
   * @param slug - Normalized slug to validate.
   * @param exceptId - Optional brand ID excluded from the check.
   * @throws ConflictException If another existing or deleted brand owns the slug.
   */
  private async assertUniqueSlug(
    slug: string,
    exceptId?: number,
  ): Promise<void> {
    const existing = await this.brandsRepository.findOne({
      where: { slug },
      withDeleted: true,
    });

    if (existing && existing.id !== exceptId) {
      throw new ConflictException(
        'این اسلاگ قبلاً برای برند دیگری ثبت شده است',
      );
    }
  }

  /**
   * Converts a database duplicate-entry error into a brand slug conflict.
   *
   * @param error - Error thrown by the database.
   * @throws ConflictException when a duplicate entry is detected.
   * @throws Error when the error is unrelated to duplicate entries.
   */
  private handleBrandSlugConflict(error: unknown): never {
    if (error instanceof QueryFailedError) {
      const driverError = error.driverError as {
        code?: string;
        errno?: number;
      };

      if (driverError.code === 'ER_DUP_ENTRY' || driverError.errno === 1062) {
        throw new ConflictException(
          'این اسلاگ قبلاً برای برند دیگری ثبت شده است',
        );
      }
    }

    throw error;
  }
}
