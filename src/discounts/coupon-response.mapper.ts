import { Coupon } from './entities/coupon.entity';

/**
 * Product information exposed in coupon assignment responses.
 */
export interface CouponAssignmentProductResponse {
  id: number;
  name: string;
}

/**
 * Category information exposed in coupon assignment responses.
 */
export interface CouponAssignmentCategoryResponse {
  id: number;
  name: string;
}

/**
 * Product assignment fields exposed by the coupon API.
 */
export interface CouponProductAssignmentResponse {
  productId: number;
  product?: CouponAssignmentProductResponse;
}

/**
 * Category assignment fields exposed by the coupon API.
 */
export interface CouponCategoryAssignmentResponse {
  categoryId: number;
  category?: CouponAssignmentCategoryResponse;
}

/**
 * Explicit response contract for administrative coupon endpoints.
 */
export interface CouponResponse {
  id: number;
  code: string;
  type: Coupon['type'];
  applicability: Coupon['applicability'];
  value: string;
  minOrderAmount: string | null;
  maxDiscountAmount: string | null;
  usageLimit: number | null;
  usedCount: number;
  perUserLimit: number | null;
  startsAt: Date | null;
  expiresAt: Date | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
  couponProducts: CouponProductAssignmentResponse[];
  couponCategories: CouponCategoryAssignmentResponse[];
}

/**
 * Maps a coupon entity to its explicit API response contract.
 *
 * @param coupon - Coupon entity with optional assignment relations.
 * @returns Coupon data containing only approved response fields.
 */
export function toCouponResponse(coupon: Coupon): CouponResponse {
  return {
    id: coupon.id,
    code: coupon.code,
    type: coupon.type,
    applicability: coupon.applicability,
    value: coupon.value,
    minOrderAmount: coupon.minOrderAmount,
    maxDiscountAmount: coupon.maxDiscountAmount,
    usageLimit: coupon.usageLimit,
    usedCount: coupon.usedCount,
    perUserLimit: coupon.perUserLimit,
    startsAt: coupon.startsAt,
    expiresAt: coupon.expiresAt,
    active: coupon.active,
    createdAt: coupon.createdAt,
    updatedAt: coupon.updatedAt,
    couponProducts: (coupon.couponProducts ?? []).map((assignment) => ({
      productId: assignment.productId,
      ...(assignment.product
        ? {
            product: {
              id: assignment.product.id,
              name: assignment.product.name,
            },
          }
        : {}),
    })),
    couponCategories: (coupon.couponCategories ?? []).map((assignment) => ({
      categoryId: assignment.categoryId,
      ...(assignment.category
        ? {
            category: {
              id: assignment.category.id,
              name: assignment.category.name,
            },
          }
        : {}),
    })),
  };
}
