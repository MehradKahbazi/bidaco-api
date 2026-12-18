import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, In } from 'typeorm';

import { Product } from '../products/entities/product.entity';
import { Category } from '../categories/entities/category.entity';

import { Coupon } from './entities/coupon.entity';
import { CouponProduct } from './entities/coupon-product.entity';
import { CouponCategory } from './entities/coupon-category.entity';

import { CreateCouponDto } from './dto/create-coupon.dto';
import { UpdateCouponDto } from './dto/update-coupon.dto';
import { AdminCouponsQueryDto } from './dto/admin-coupons-query.dto';
import { CouponApplicability } from './enums/coupon-applicability.enum';
import { CouponResponse, toCouponResponse } from './coupon-response.mapper';

/**
 * Provides administrative coupon management operations.
 *
 * @remarks
 * All coupon creation and update operations use database transactions.
 * Product and category assignments are synchronized with the coupon record.
 */
@Injectable()
export class AdminDiscountsService {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * Returns a paginated list of coupons with their product and category assignments.
   *
   * @param query - Pagination and filtering parameters.
   * @returns Paginated coupon records and metadata.
   */
  async findPage(query: AdminCouponsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const queryBuilder = this.dataSource
      .getRepository(Coupon)
      .createQueryBuilder('coupon')
      .leftJoinAndSelect('coupon.couponProducts', 'couponProduct')
      .leftJoinAndSelect('couponProduct.product', 'product')
      .leftJoinAndSelect('coupon.couponCategories', 'couponCategory')
      .leftJoinAndSelect('couponCategory.category', 'category')
      .orderBy('coupon.createdAt', 'DESC')
      .addOrderBy('coupon.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (query.search?.trim()) {
      queryBuilder.andWhere('coupon.code LIKE :search', {
        search: `%${query.search.trim().toUpperCase()}%`,
      });
    }

    if (query.type) {
      queryBuilder.andWhere('coupon.type = :type', {
        type: query.type,
      });
    }

    if (query.active !== undefined) {
      queryBuilder.andWhere('coupon.active = :active', {
        active: query.active,
      });
    }

    const [data, total] = await queryBuilder.getManyAndCount();

    return {
      data: data.map(toCouponResponse),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Returns one coupon with its product and category assignments.
   *
   * @param id - Coupon identifier.
   * @returns The requested coupon with approved response fields.
   * @throws NotFoundException When the coupon does not exist.
   */
  async findById(id: number): Promise<CouponResponse> {
    const coupon = await this.dataSource.getRepository(Coupon).findOne({
      where: { id },
      relations: {
        couponProducts: {
          product: true,
        },
        couponCategories: {
          category: true,
        },
      },
    });

    if (!coupon) {
      throw new NotFoundException(`Coupon with ID ${id} was not found.`);
    }

    return toCouponResponse(coupon);
  }

  /**
   * Creates a coupon and its product/category assignments.
   *
   * @param dto - Coupon creation payload.
   * @returns The created coupon with its assignments.
   * @throws BadRequestException When a referenced product or category is invalid.
   */
  async create(dto: CreateCouponDto): Promise<CouponResponse> {
    this.validateCouponDates(dto.startsAt, dto.expiresAt);
    this.validateCouponValue(dto.type, dto.value);

    return this.dataSource.transaction(async (manager) => {
      await this.validateAssignments(
        manager,
        dto.productIds ?? [],
        dto.categoryIds ?? [],
      );

      const couponRepository = manager.getRepository(Coupon);

      const coupon = couponRepository.create({
        code: dto.code.trim().toUpperCase(),
        type: dto.type,
        applicability: dto.applicability ?? CouponApplicability.BOTH,
        value: dto.value,
        minOrderAmount: dto.minOrderAmount ?? null,
        maxDiscountAmount: dto.maxDiscountAmount ?? null,
        usageLimit: dto.usageLimit ?? null,
        perUserLimit: dto.perUserLimit ?? null,
        startsAt: dto.startsAt ?? null,
        expiresAt: dto.expiresAt ?? null,
        active: dto.active ?? true,
      });

      const savedCoupon = await couponRepository.save(coupon);

      await this.syncAssignments(
        manager,
        savedCoupon.id,
        dto.productIds ?? [],
        dto.categoryIds ?? [],
      );

      return this.findByIdWithManager(manager, savedCoupon.id);
    });
  }

  /**
   * Updates coupon settings and optionally replaces its assignments.
   *
   * @param id - Coupon identifier.
   * @param dto - Partial coupon update payload.
   * @returns The updated coupon with its assignments.
   * @throws NotFoundException When the coupon does not exist.
   * @throws BadRequestException When supplied values or assignments are invalid.
   */
  async update(id: number, dto: UpdateCouponDto): Promise<CouponResponse> {
    return this.dataSource.transaction(async (manager) => {
      const couponRepository = manager.getRepository(Coupon);

      const coupon = await couponRepository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!coupon) {
        throw new NotFoundException(`Coupon with ID ${id} was not found.`);
      }

      const nextType = dto.type ?? coupon.type;
      const nextValue = dto.value ?? coupon.value;

      this.validateCouponValue(nextType, nextValue);

      const nextStartsAt =
        dto.startsAt !== undefined ? dto.startsAt : coupon.startsAt;
      const nextExpiresAt =
        dto.expiresAt !== undefined ? dto.expiresAt : coupon.expiresAt;

      this.validateCouponDates(nextStartsAt, nextExpiresAt);

      if (dto.productIds !== undefined || dto.categoryIds !== undefined) {
        const productIds =
          dto.productIds ??
          (
            await manager.getRepository(CouponProduct).find({
              where: { couponId: id },
            })
          ).map((item) => item.productId);

        const categoryIds =
          dto.categoryIds ??
          (
            await manager.getRepository(CouponCategory).find({
              where: { couponId: id },
            })
          ).map((item) => item.categoryId);

        await this.validateAssignments(manager, productIds, categoryIds);

        await this.syncAssignments(manager, id, productIds, categoryIds);
      }

      if (dto.code !== undefined) {
        coupon.code = dto.code.trim().toUpperCase();
      }

      if (dto.type !== undefined) coupon.type = dto.type;

      if (dto.applicability !== undefined) {
        coupon.applicability = dto.applicability;
      }

      if (dto.value !== undefined) coupon.value = dto.value;

      if (dto.minOrderAmount !== undefined) {
        coupon.minOrderAmount = dto.minOrderAmount;
      }

      if (dto.maxDiscountAmount !== undefined) {
        coupon.maxDiscountAmount = dto.maxDiscountAmount;
      }

      if (dto.usageLimit !== undefined) {
        coupon.usageLimit = dto.usageLimit;
      }

      if (dto.perUserLimit !== undefined) {
        coupon.perUserLimit = dto.perUserLimit;
      }

      if (dto.startsAt !== undefined) coupon.startsAt = dto.startsAt;
      if (dto.expiresAt !== undefined) coupon.expiresAt = dto.expiresAt;
      if (dto.active !== undefined) coupon.active = dto.active;

      await couponRepository.save(coupon);

      return this.findByIdWithManager(manager, id);
    });
  }

  /**
   * Soft-deletes a coupon while preserving its historical database record.
   *
   * @param id - Coupon identifier.
   * @returns The deleted coupon identifier.
   * @throws NotFoundException When the coupon does not exist.
   */
  async remove(id: number): Promise<{ id: number; deleted: true }> {
    const repository = this.dataSource.getRepository(Coupon);

    const coupon = await repository.findOne({
      where: { id },
    });

    if (!coupon) {
      throw new NotFoundException(`Coupon with ID ${id} was not found.`);
    }

    await repository.softDelete(id);

    return {
      id,
      deleted: true,
    };
  }

  /**
   * Validates product and category identifiers before assigning them to a coupon.
   *
   * @param manager - Active transaction entity manager.
   * @param productIds - Product identifiers.
   * @param categoryIds - Category identifiers.
   * @returns Resolves when all supplied identifiers exist.
   * @throws BadRequestException When an identifier does not exist.
   */
  private async validateAssignments(
    manager: import('typeorm').EntityManager,
    productIds: number[],
    categoryIds: number[],
  ): Promise<void> {
    if (productIds.length > 0) {
      const products = await manager.getRepository(Product).find({
        where: {
          id: In(productIds),
        },
        select: {
          id: true,
        },
      });

      if (products.length !== productIds.length) {
        throw new BadRequestException(
          'One or more selected products do not exist.',
        );
      }
    }

    if (categoryIds.length > 0) {
      const categories = await manager.getRepository(Category).find({
        where: {
          id: In(categoryIds),
        },
        select: {
          id: true,
        },
      });

      if (categories.length !== categoryIds.length) {
        throw new BadRequestException(
          'One or more selected categories do not exist.',
        );
      }
    }
  }

  /**
   * Replaces the product and category assignments associated with a coupon.
   *
   * @param manager - Active transaction entity manager.
   * @param couponId - Coupon identifier.
   * @param productIds - Product identifiers to assign.
   * @param categoryIds - Category identifiers to assign.
   * @returns Resolves after both assignment collections are saved.
   */
  private async syncAssignments(
    manager: import('typeorm').EntityManager,
    couponId: number,
    productIds: number[],
    categoryIds: number[],
  ): Promise<void> {
    const productRepository = manager.getRepository(CouponProduct);
    const categoryRepository = manager.getRepository(CouponCategory);

    await productRepository.delete({ couponId });
    await categoryRepository.delete({ couponId });

    if (productIds.length > 0) {
      await productRepository.save(
        productIds.map((productId) =>
          productRepository.create({
            couponId,
            productId,
          }),
        ),
      );
    }

    if (categoryIds.length > 0) {
      await categoryRepository.save(
        categoryIds.map((categoryId) =>
          categoryRepository.create({
            couponId,
            categoryId,
          }),
        ),
      );
    }
  }

  /**
   * Retrieves a coupon with its assignments using the active transaction manager.
   *
   * @param manager - Active transaction entity manager.
   * @param id - Coupon identifier.
   * @returns Coupon response containing only approved fields.
   * @throws NotFoundException When the coupon cannot be found.
   */
  private async findByIdWithManager(
    manager: import('typeorm').EntityManager,
    id: number,
  ): Promise<CouponResponse> {
    const coupon = await manager.getRepository(Coupon).findOne({
      where: { id },
      relations: {
        couponProducts: {
          product: true,
        },
        couponCategories: {
          category: true,
        },
      },
    });

    if (!coupon) {
      throw new NotFoundException(`Coupon with ID ${id} was not found.`);
    }

    return toCouponResponse(coupon);
  }

  /**
   * Validates the coupon value according to its discount type.
   *
   * @param type - Discount type.
   * @param value - Percentage or fixed amount.
   * @returns Resolves when the value is valid.
   * @throws BadRequestException When the value is invalid.
   */
  private validateCouponValue(type: string, value: string): void {
    if (!/^\d{1,15}$/.test(value) || BigInt(value) <= 0n) {
      throw new BadRequestException('Coupon value must be a positive integer.');
    }

    if (type === 'PERCENTAGE' && BigInt(value) > 100n) {
      throw new BadRequestException(
        'Percentage coupon value cannot exceed 100.',
      );
    }
  }

  /**
   * Ensures the coupon start date does not occur after its expiration date.
   *
   * @param startsAt - Optional activation date.
   * @param expiresAt - Optional expiration date.
   * @returns Resolves when the supplied dates are valid.
   * @throws BadRequestException When the date range is invalid.
   */
  private validateCouponDates(
    startsAt?: Date | null,
    expiresAt?: Date | null,
  ): void {
    if (startsAt && expiresAt && startsAt.getTime() > expiresAt.getTime()) {
      throw new BadRequestException(
        'Coupon start date cannot be later than its expiration date.',
      );
    }
  }
}
