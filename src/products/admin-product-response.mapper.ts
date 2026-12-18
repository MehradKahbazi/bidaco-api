import { Product } from './entities/product.entity';

/**
 * Maps a product to the approved administrative API response.
 *
 * Only fields required by the administration interface are exposed.
 * Persistence relations such as inventory movements and price history
 * are intentionally excluded.
 *
 * @param product - Product entity with its required relations loaded.
 * @returns Approved administrative product response.
 */
export function toAdminProductResponse(product: Product) {
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    shortDescription: product.shortDescription,
    status: product.status,
    featured: product.featured,
    averageRating: product.averageRating,
    reviewCount: product.reviewCount,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
    deletedAt: product.deletedAt ?? null,

    primaryCategory: product.primaryCategory
      ? {
          id: product.primaryCategory.id,
          name: product.primaryCategory.name,
          slug: product.primaryCategory.slug,
          active: product.primaryCategory.active,
        }
      : null,

    brand: product.brand
      ? {
          id: product.brand.id,
          name: product.brand.name,
          slug: product.brand.slug,
          active: product.brand.active,
        }
      : null,

    categories: (product.categories ?? []).map((category) => ({
      id: category.id,
      name: category.name,
      slug: category.slug,
      active: category.active,
    })),

    variants: (product.variants ?? []).map((variant) => ({
      id: variant.id,
      productId: variant.productId,
      sku: variant.sku,
      barcode: variant.barcode,
      price: variant.price,
      comparePrice: variant.comparePrice,
      active: variant.active,
      isDefault: variant.isDefault,
      minOrderQuantity: variant.minOrderQuantity,
      orderQuantityStep: variant.orderQuantityStep,
      maxOnlineOrderQuantity: variant.maxOnlineOrderQuantity,
      sortOrder: variant.sortOrder ?? 0,
      createdAt: variant.createdAt,
      updatedAt: variant.updatedAt,
      deletedAt: variant.deletedAt ?? null,

      stocks: (variant.stocks ?? []).map((stock) => ({
        id: stock.id,
        quantity: stock.quantity,
        reservedQuantity: stock.reservedQuantity,
        warehouse: stock.warehouse
          ? {
              id: stock.warehouse.id,
              name: stock.warehouse.name,
              active: stock.warehouse.active,
            }
          : null,
      })),

      attributeValues: (variant.attributeValues ?? []).map((item) => ({
        id: item.id,
        attributeValue: item.attributeValue
          ? {
              id: item.attributeValue.id,
              value: item.attributeValue.value,
              colorHex: item.attributeValue.colorHex,
              attribute: item.attributeValue.attribute
                ? {
                    id: item.attributeValue.attribute.id,
                    name: item.attributeValue.attribute.name,
                  }
                : null,
            }
          : null,
      })),
    })),

    media: (product.media ?? []).map((item) => ({
      id: item.id,
      alt: item.alt,
      sortOrder: item.sortOrder,
      isPrimary: item.isPrimary,
      media: item.media
        ? {
            id: item.media.id,
            path: item.media.path,
            mimeType: item.media.mimeType,
          }
        : null,
    })),

    specifications: (product.specifications ?? []).map((item) => ({
      id: item.id,
      value: item.value,
      numericValue: item.numericValue,
      attribute: item.attribute
        ? {
            id: item.attribute.id,
            name: item.attribute.name,
            type: item.attribute.type,
            scope: item.attribute.scope,
          }
        : null,
      attributeValue: item.attributeValue
        ? {
            id: item.attributeValue.id,
            value: item.attributeValue.value,
          }
        : null,
      attributeValues: (item.attributeValues ?? []).map((value) => ({
        id: value.id,
        value: value.value,
        colorHex: value.colorHex,
      })),
    })),
  };
}
