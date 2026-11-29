import {
  ConflictException,
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';

import { TransactionService } from '../common/database/transaction.service';
import { Product } from '../products/entities/product.entity';

import { Category } from './entities/category.entity';
import { CategoryResponseDto } from './dto/category-response.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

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
   * @returns Categories ordered by identifier.
   */
  async findAll(): Promise<CategoryResponseDto[]> {
    const categories = await this.categoryRepository.find({
      relations: {
        parent: true,
      },
      order: {
        id: 'ASC',
      },
    });

    return categories.map((category) => this.toResponse(category));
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

      const saved = await repository.save(category);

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

      const saved = await repository.save(category);

      return this.toResponse(saved);
    });
  }

  /**
   * Soft-deletes a category that has no products or child categories.
   *
   * @param id - Category identifier.
   * @returns Confirmation containing the deleted category identifier.
   * @throws NotFoundException when the category does not exist.
   * @throws ConflictException when products or child categories are associated.
   */
  async remove(id: number): Promise<{ id: number; deleted: boolean }> {
    return this.transactionService.run(async (manager) => {
      const repository = manager.getRepository(Category);

      const category = await repository.findOne({
        where: { id },
        lock: {
          mode: 'pessimistic_write',
        },
      });

      if (!category) {
        throw new NotFoundException('دسته‌بندی موردنظر پیدا نشد');
      }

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

      const productCount = await this.countCategoryProducts(manager, id);

      if (productCount > 0) {
        throw new ConflictException(
          'این دسته‌بندی دارای محصول است و امکان حذف آن وجود ندارد',
        );
      }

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
   * Finds and validates a parent category.
   *
   * @param repository - Category repository.
   * @param parentId - Parent category identifier.
   * @returns Existing parent category.
   * @throws NotFoundException when the parent does not exist.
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

    return parent;
  }

  /**
   * Ensures assigning a parent cannot create a circular category hierarchy.
   *
   * @param repository - Category repository.
   * @param categoryId - Category being updated.
   * @param parentId - Proposed parent identifier.
   * @throws BadRequestException when the proposed parent is a descendant.
   */
  private async ensureNoCategoryCycle(
    repository: Repository<Category>,
    categoryId: number,
    parentId: number,
  ): Promise<void> {
    let currentId: number | null = parentId;

    while (currentId !== null) {
      if (currentId === categoryId) {
        throw new BadRequestException(
          'ساختار والد و فرزند دسته‌بندی معتبر نیست',
        );
      }

      const current = await repository.findOne({
        where: { id: currentId },
        relations: {
          parent: true,
        },
      });

      currentId = current?.parent?.id ?? null;
    }
  }

  /**
   * Checks whether a slug is already assigned to another category.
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
}
