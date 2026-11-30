import {
  ConflictException,
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, QueryFailedError, Repository } from 'typeorm';

import { TransactionService } from '../common/database/transaction.service';
import { Product } from '../products/entities/product.entity';

import { Category } from './entities/category.entity';
import {
  AdminCategoryResponseDto,
  CategoryResponseDto,
} from './dto/category-response.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { CouponCategory } from '../discounts/entities/coupon-category.entity';

/**
 * Handles administrator operations for product categories.
 *
 * @remarks
 * Public category queries remain in CategoriesService.
 * This service handles category creation, updates, listing, and soft deletion.
 * Write operations use database transactions.
 */
@Injectable()
export class AdminCategoriesService {
  constructor(
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,

    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,

    private readonly transactionService: TransactionService,
  ) {}

  /**
   * Retrieves all categories, including inactive categories.
   *
   * Product counts include both primary category assignments and
   * many-to-many category assignments without counting a product twice.
   *
   * @returns Categories ordered by identifier with product counts.
   */
  async findAll(): Promise<AdminCategoryResponseDto[]> {
    const categories = await this.categoryRepository.find({
      relations: {
        parent: true,
      },
      order: {
        id: 'ASC',
      },
    });

    const productCounts = await this.getProductCountsByCategory(
      categories.map((category) => category.id),
    );

    return categories.map((category) => ({
      ...this.toResponse(category),
      productCount: productCounts.get(category.id) ?? 0,
    }));
  }

  /**
   * Retrieves a category by its identifier.
   *
   * @param id - Category identifier.
   * @returns Category details.
   * @throws NotFoundException when the category does not exist.
   */
  async findOne(id: number): Promise<CategoryResponseDto> {
    const category = await this.categoryRepository.findOne({
      where: { id },
      relations: {
        parent: true,
      },
    });

    if (!category) {
      throw new NotFoundException('دسته‌بندی موردنظر پیدا نشد');
    }

    return this.toResponse(category);
  }

  /**
   * Creates a category.
   *
   * @param dto - Category creation data.
   * @returns The created category.
   * @throws ConflictException when the slug already exists.
   * @throws NotFoundException when the supplied parent does not exist.
   */
  async create(dto: CreateCategoryDto): Promise<CategoryResponseDto> {
    return this.transactionService.run(async (manager) => {
      const repository = manager.getRepository(Category);

      const slug = this.normalizeSlug(dto.slug || this.generateSlug(dto.name));

      await this.ensureSlugAvailable(repository, slug);

      const parent = dto.parentId
        ? await this.findParent(repository, dto.parentId)
        : null;

      const category = repository.create({
        name: dto.name.trim(),
        slug,
        description: dto.description?.trim() || null,
        image: dto.image?.trim() || null,
        active: dto.active ?? true,
        parent,
      });

      let saved: Category;

      try {
        saved = await repository.save(category);
      } catch (error) {
        this.handleCategorySlugConflict(error);
      }

      return this.toResponse(saved);
    });
  }

  /**
   * Updates an existing category.
   *
   * @param id - Category identifier.
   * @param dto - Fields to update.
   * @returns The updated category.
   * @throws NotFoundException when the category or supplied parent does not exist.
   * @throws ConflictException when the new slug is already in use.
   * @throws BadRequestException when the update would create a category cycle.
   */
  async update(
    id: number,
    dto: UpdateCategoryDto,
  ): Promise<CategoryResponseDto> {
    return this.transactionService.run(async (manager) => {
      const repository = manager.getRepository(Category);

      const category = await repository.findOne({
        where: { id },
        relations: {
          parent: true,
        },
        lock: {
          mode: 'pessimistic_write',
        },
      });

      if (!category) {
        throw new NotFoundException('دسته‌بندی موردنظر پیدا نشد');
      }

      if (dto.name !== undefined) {
        category.name = dto.name.trim();
      }

      if (dto.slug !== undefined || dto.name !== undefined) {
        const slug = this.normalizeSlug(
          dto.slug !== undefined ? dto.slug : this.generateSlug(category.name),
        );

        await this.ensureSlugAvailable(repository, slug, id);
        category.slug = slug;
      }

      if (dto.description !== undefined) {
        category.description = dto.description?.trim() || null;
      }

      if (dto.image !== undefined) {
        category.image = dto.image?.trim() || null;
      }

      if (dto.active !== undefined) {
        // Prevent deactivating a category with active children.
        if (dto.active === false && category.active) {
          const activeChildrenCount = await repository.count({
            where: {
              parent: { id: category.id },
              active: true,
            },
          });

          if (activeChildrenCount > 0) {
            throw new ConflictException(
              'ابتدا باید دسته‌بندی‌های فعال زیرمجموعه را غیرفعال کنید',
            );
          }
        }

        category.active = dto.active;
      }

      if (dto.parentId !== undefined) {
        if (dto.parentId === null) {
          category.parent = null;
        } else {
          if (dto.parentId === id) {
            throw new BadRequestException(
              'یک دسته‌بندی نمی‌تواند والد خودش باشد',
            );
          }

          const parent = await this.findParent(repository, dto.parentId);

          await this.ensureNoCategoryCycle(repository, id, parent.id);

          category.parent = parent;
        }
      }

      let saved: Category;

      try {
        saved = await repository.save(category);
      } catch (error) {
        this.handleCategorySlugConflict(error);
      }

      return this.toResponse(saved);
    });
  }

  /**
   * Soft-deletes a category that has no products or child categories.
   *
   * Removes coupon-category relations before soft-deleting the category.
   * The associated coupons remain untouched.
   *
   * @param id - Category identifier.
   * @returns Confirmation containing the deleted category identifier.
   * @throws NotFoundException when the category does not exist.
   * @throws ConflictException when products or child categories are associated.
   */
  async remove(id: number): Promise<{ id: number; deleted: boolean }> {
    return this.transactionService.run(async (manager) => {
      const repository = manager.getRepository(Category);

      // Find and lock the category.
      const category = await repository.findOne({
        where: { id },
        lock: {
          mode: 'pessimistic_write',
        },
      });

      if (!category) {
        throw new NotFoundException('دسته‌بندی موردنظر پیدا نشد');
      }

      // Prevent deleting categories that have child categories.
      const childCount = await repository.count({
        where: {
          parent: { id },
        },
      });

      if (childCount > 0) {
        throw new ConflictException(
          'ابتدا باید زیر‌دسته‌های این دسته‌بندی حذف یا منتقل شوند',
        );
      }

      // Prevent deleting categories associated with products.
      const productCount = await this.countCategoryProducts(manager, id);

      if (productCount > 0) {
        throw new ConflictException(
          'این دسته‌بندی دارای محصول است و امکان حذف آن وجود ندارد',
        );
      }

      // Remove coupon-category relations without deleting coupons.
      await manager.delete(CouponCategory, {
        categoryId: id,
      });

      // Soft-delete the category.
      await repository.softDelete(id);

      return {
        id,
        deleted: true,
      };
    });
  }

  /**
   * Counts products associated with a category either as a primary category
   * or through the many-to-many categories relation.
   *
   * @param manager - Transaction entity manager.
   * @param categoryId - Category identifier.
   * @returns Number of distinct associated products.
   */
  private async countCategoryProducts(
    manager: EntityManager,
    categoryId: number,
  ): Promise<number> {
    const result = await manager
      .getRepository(Product)
      .createQueryBuilder('product')
      .leftJoin('product.categories', 'category')
      .where('category.id = :categoryId', { categoryId })
      .orWhere('product.primaryCategory.id = :categoryId', { categoryId })
      .getCount();

    return result;
  }

  /**
   * Retrieves distinct product counts for multiple categories.
   *
   * Products can be associated with a category through either:
   * - The primaryCategory many-to-one relation.
   * - The categories many-to-many relation.
   *
   * A product assigned to the same category through both relations
   * is counted only once.
   *
   * Two grouped queries are used to avoid an N+1 query pattern.
   *
   * @param categoryIds - Category identifiers to count products for.
   * @returns A map containing category identifiers and product counts.
   */
  private async getProductCountsByCategory(
    categoryIds: number[],
  ): Promise<Map<number, number>> {
    const counts = new Map<number, number>();

    if (categoryIds.length === 0) {
      return counts;
    }

    const [primaryRows, additionalRows] = await Promise.all([
      // Count products assigned through their primary category.
      this.productRepository
        .createQueryBuilder('product')
        .innerJoin('product.primaryCategory', 'category')
        .select('category.id', 'categoryId')
        .addSelect('COUNT(DISTINCT product.id)', 'productCount')
        .where('category.id IN (:...categoryIds)', { categoryIds })
        .groupBy('category.id')
        .getRawMany<{
          categoryId: number;
          productCount: string;
        }>(),

      // Count many-to-many assignments that are not already
      // represented by the same product's primary category.
      this.productRepository
        .createQueryBuilder('product')
        .innerJoin('product.categories', 'category')
        .leftJoin('product.primaryCategory', 'primaryCategory')
        .select('category.id', 'categoryId')
        .addSelect('COUNT(DISTINCT product.id)', 'productCount')
        .where('category.id IN (:...categoryIds)', { categoryIds })
        .andWhere(
          '(primaryCategory.id IS NULL OR primaryCategory.id != category.id)',
        )
        .groupBy('category.id')
        .getRawMany<{
          categoryId: number;
          productCount: string;
        }>(),
    ]);

    for (const row of [...primaryRows, ...additionalRows]) {
      const categoryId = Number(row.categoryId);
      const productCount = Number(row.productCount);

      counts.set(categoryId, (counts.get(categoryId) ?? 0) + productCount);
    }

    return counts;
  }

  /**
   * Finds and validates a parent category.
   *
   * @param repository - Category repository.
   * @param parentId - Parent category identifier.
   * @returns Existing active parent category.
   * @throws NotFoundException when the parent does not exist.
   * @throws BadRequestException when the parent is inactive.
   */
  private async findParent(
    repository: Repository<Category>,
    parentId: number,
  ): Promise<Category> {
    const parent = await repository.findOne({
      where: { id: parentId },
    });

    if (!parent) {
      throw new NotFoundException('دسته‌بندی والد پیدا نشد');
    }

    if (!parent.active) {
      throw new BadRequestException(
        'امکان انتخاب دسته‌بندی غیرفعال به‌عنوان والد وجود ندارد',
      );
    }

    return parent;
  }

  /**
   * Ensures that assigning a parent does not create a category cycle.
   *
   * Walks through the proposed parent's ancestors and checks whether
   * the category being updated appears in that chain.
   *
   * A visited set also protects against cycles that already exist
   * in the database.
   *
   * @param repository - Category repository.
   * @param categoryId - Category being updated.
   * @param parentId - Proposed parent category identifier.
   * @throws BadRequestException when the assignment creates or encounters a cycle.
   */
  private async ensureNoCategoryCycle(
    repository: Repository<Category>,
    categoryId: number,
    parentId: number,
  ): Promise<void> {
    const visited = new Set<number>();
    let currentId: number | null = parentId;

    while (currentId !== null) {
      // Prevent an existing corrupted cycle from causing an infinite loop.
      if (visited.has(currentId)) {
        throw new BadRequestException(
          'ساختار والد و فرزند دسته‌بندی‌ها دارای چرخه است',
        );
      }

      visited.add(currentId);

      // A category cannot become its own ancestor.
      if (currentId === categoryId) {
        throw new BadRequestException(
          'یک دسته‌بندی نمی‌تواند زیرمجموعه خودش باشد',
        );
      }

      const currentCategory = await repository.findOne({
        where: { id: currentId },
        relations: { parent: true },
      });

      if (!currentCategory) {
        throw new NotFoundException(
          'یکی از دسته‌بندی‌های والد در ساختار درختی پیدا نشد',
        );
      }

      currentId = currentCategory.parent?.id ?? null;
    }
  }

  /**
   * Checks whether a slug is already assigned to another category.
   *
   * Soft-deleted categories are included because the database unique index
   * continues to reserve their slugs.
   *
   * @param repository - Category repository.
   * @param slug - Slug to validate.
   * @param excludedId - Optional category identifier excluded during updates.
   * @throws ConflictException when another category uses the slug.
   */
  private async ensureSlugAvailable(
    repository: Repository<Category>,
    slug: string,
    excludedId?: number,
  ): Promise<void> {
    const query = repository
      .createQueryBuilder('category')
      .withDeleted()
      .where('category.slug = :slug', { slug });

    if (excludedId !== undefined) {
      query.andWhere('category.id != :excludedId', { excludedId });
    }

    if (await query.getOne()) {
      throw new ConflictException('این شناسه دسته‌بندی قبلاً استفاده شده است');
    }
  }

  /**
   * Generates an English URL-friendly slug from Persian or English text.
   *
   * @param value - Category name.
   * @returns Transliteration-based slug.
   */
  private generateSlug(value: string): string {
    const transliteration: Record<string, string> = {
      ا: 'a',
      آ: 'a',
      ب: 'b',
      پ: 'p',
      ت: 't',
      ث: 's',
      ج: 'j',
      چ: 'ch',
      ح: 'h',
      خ: 'kh',
      د: 'd',
      ذ: 'z',
      ر: 'r',
      ز: 'z',
      ژ: 'zh',
      س: 's',
      ش: 'sh',
      ص: 's',
      ض: 'z',
      ط: 't',
      ظ: 'z',
      ع: 'a',
      غ: 'gh',
      ف: 'f',
      ق: 'gh',
      ک: 'k',
      گ: 'g',
      ل: 'l',
      م: 'm',
      ن: 'n',
      و: 'v',
      ه: 'h',
      ی: 'y',
      ئ: 'y',
      ء: '',
      ة: 'h',
      ؤ: 'v',
      أ: 'a',
      إ: 'e',
      ك: 'k',
      ي: 'y',
    };

    const latin = Array.from(value.trim())
      .map((character) => transliteration[character] ?? character)
      .join('');

    return latin
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 220)
      .replace(/-+$/g, '');
  }

  /**
   * Normalizes a manually supplied slug.
   *
   * @param value - Slug supplied by the administrator.
   * @returns Normalized URL-friendly slug.
   * @throws BadRequestException when the slug contains no valid characters.
   */
  private normalizeSlug(value: string): string {
    const slug = value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 220)
      .replace(/-+$/g, '');

    if (!slug) {
      throw new BadRequestException('شناسه دسته‌بندی معتبر نیست');
    }

    return slug;
  }

  /**
   * Converts a category entity into the API response structure.
   *
   * @param category - Category entity.
   * @returns Category response DTO.
   */
  private toResponse(category: Category): CategoryResponseDto {
    return {
      id: category.id,
      name: category.name,
      slug: category.slug,
      description: category.description,
      image: category.image,
      parentId: category.parent?.id ?? null,
      active: category.active,
      createdAt: category.createdAt,
      updatedAt: category.updatedAt,
    };
  }

  /**
   * Converts a database duplicate-entry error into a category slug conflict.
   *
   * @param error - Error thrown by the database.
   * @throws ConflictException when a duplicate entry is detected.
   * @throws Error when the error is unrelated to duplicate entries.
   */
  private handleCategorySlugConflict(error: unknown): never {
    if (error instanceof QueryFailedError) {
      const driverError = error.driverError as {
        code?: string;
        errno?: number;
      };

      if (driverError.code === 'ER_DUP_ENTRY' || driverError.errno === 1062) {
        throw new ConflictException(
          'این اسلاگ قبلاً برای دسته‌بندی دیگری ثبت شده است',
        );
      }
    }

    throw error;
  }
}
