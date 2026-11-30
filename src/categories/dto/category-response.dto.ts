/**
 * Represents a category in the public storefront API.
 *
 * @remarks
 * Relations are represented by their identifiers to keep the
 * category list response compact and predictable.
 */
export class CategoryResponseDto {
  /** Unique category identifier. */
  id: number;

  /** Category display name. */
  name: string;

  /** URL-friendly category identifier. */
  slug: string;

  /** Optional category description. */
  description: string | null;

  /** Optional category image path. */
  image: string | null;

  /** Identifier of the parent category, when available. */
  parentId: number | null;

  /** Category creation timestamp. */
  createdAt: Date;

  /** Category last-update timestamp. */
  updatedAt: Date;

  /** Indicates whether the category is active in the storefront. */
  active: boolean;
}

/**
 * Represents a category with its active parent and direct children.
 *
 * @remarks
 * This DTO is used by the category detail endpoint.
 * The children collection contains only direct active children.
 */
export class CategoryDetailResponseDto extends CategoryResponseDto {
  /** Active parent category, or null for a root category. */
  parent: CategoryResponseDto | null;

  /** Direct active child categories. */
  children: CategoryResponseDto[];
}

/**
 * Represents a node in the public category tree.
 *
 * @remarks
 * Each node contains only active descendants.
 */
export class CategoryTreeResponseDto extends CategoryResponseDto {
  /** Active direct child categories. */
  children: CategoryTreeResponseDto[];
}

/**
 * Represents a category in the administrator listing response.
 *
 * Includes the number of distinct products associated with the category,
 * either as a primary category or through the many-to-many relation.
 */
export class AdminCategoryResponseDto extends CategoryResponseDto {
  /** Number of distinct products associated with this category. */
  productCount: number;
}
