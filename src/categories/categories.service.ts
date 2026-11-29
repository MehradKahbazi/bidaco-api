import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Category } from './entities/category.entity';

import {
  CategoryDetailResponseDto,
  CategoryResponseDto,
  CategoryTreeResponseDto,
} from './dto/category-response.dto';

/**
 * Handles public storefront category queries.
 *
 * @remarks
 * This service exposes read-only category operations.
 * Only active, non-soft-deleted categories are returned.
 */
@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
  ) {}

  /**
   * Builds a query for active categories and their active parent relation.
   *
   * @returns Query builder containing active categories.
   */
  private createActiveCategoriesQuery() {
    return this.categoryRepository
      .createQueryBuilder('category')
      .leftJoinAndSelect(
        'category.parent',
        'parent',
        'parent.active = :parentActive AND parent.deletedAt IS NULL',
        { parentActive: true },
      )
      .where('category.active = :active', { active: true })
      .orderBy('category.id', 'ASC');
  }

  /**
   * Retrieves all active categories as a flat list.
   *
   * @returns Active categories ordered by their identifiers.
   */
  async findAll(): Promise<CategoryResponseDto[]> {
    const categories = await this.createActiveCategoriesQuery().getMany();

    return categories.map((category) => this.toCategoryResponse(category));
  }

  /**
   * Retrieves the active category hierarchy.
   *
   * @remarks
   * Categories whose parent is inactive, soft-deleted, or absent
   * are treated as root categories.
   *
   * @returns A tree containing active categories and their descendants.
   */
  async findTree(): Promise<CategoryTreeResponseDto[]> {
    const categories = await this.createActiveCategoriesQuery().getMany();

    const nodes = new Map<number, CategoryTreeResponseDto>();

    for (const category of categories) {
      nodes.set(category.id, {
        ...this.toCategoryResponse(category),
        children: [],
      });
    }

    const roots: CategoryTreeResponseDto[] = [];

    for (const category of categories) {
      const node = nodes.get(category.id);

      if (!node) {
        continue;
      }

      const parentId = category.parent?.id ?? null;
      const parent = parentId === null ? undefined : nodes.get(parentId);

      if (parent) {
        parent.children.push(node);
      } else {
        roots.push(node);
      }
    }

    return roots;
  }

  /**
   * Retrieves one active category by its slug.
   *
   * @param slug - URL-friendly category identifier.
   * @returns Category details with its active parent and direct children.
   * @throws NotFoundException when the category does not exist or is inactive.
   */
  async findOneBySlug(slug: string): Promise<CategoryDetailResponseDto> {
    const category = await this.categoryRepository
      .createQueryBuilder('category')
      .leftJoinAndSelect(
        'category.parent',
        'parent',
        'parent.active = :parentActive AND parent.deletedAt IS NULL',
        { parentActive: true },
      )
      .leftJoinAndSelect(
        'category.children',
        'children',
        'children.active = :childrenActive AND children.deletedAt IS NULL',
        { childrenActive: true },
      )
      .where('category.slug = :slug', { slug })
      .andWhere('category.active = :active', { active: true })
      .orderBy('children.id', 'ASC')
      .getOne();

    if (!category) {
      throw new NotFoundException('دسته‌بندی موردنظر پیدا نشد');
    }

    return {
      ...this.toCategoryResponse(category),
      parent: category.parent ? this.toCategoryResponse(category.parent) : null,
      children: (category.children ?? []).map((child) =>
        this.toCategoryResponse(child),
      ),
    };
  }

  /**
   * Converts a Category entity into the public response structure.
   *
   * @param category - Category entity to serialize.
   * @returns A category response without persistence relations.
   */
  private toCategoryResponse(category: Category): CategoryResponseDto {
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
