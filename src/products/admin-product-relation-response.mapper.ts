import { ProductRelation } from './entities/product-relation.entity';

/**
 * Approved response fields for an administrative product relationship.
 */
export type AdminProductRelationResponse = {
  id: number;
  type: ProductRelation['type'];
  sortOrder: number;
  relatedProduct: {
    id: number;
    name: string;
    slug: string;
    status: ProductRelation['relatedProduct']['status'];
  } | null;
  createdAt: Date;
  updatedAt: Date;
};

/**
 * Maps a product relationship to its approved administrative response.
 *
 * @param relation - Product relationship entity.
 * @returns Approved relationship response.
 */
export function toAdminProductRelationResponse(
  relation: ProductRelation,
): AdminProductRelationResponse {
  return {
    id: relation.id,
    type: relation.type,
    sortOrder: relation.sortOrder,
    relatedProduct: relation.relatedProduct
      ? {
          id: relation.relatedProduct.id,
          name: relation.relatedProduct.name,
          slug: relation.relatedProduct.slug,
          status: relation.relatedProduct.status,
        }
      : null,
    createdAt: relation.createdAt,
    updatedAt: relation.updatedAt,
  };
}
