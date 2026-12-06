export const PERMISSION_CODES = [
  // Products
  'products.read',
  'products.create',
  'products.update',
  'products.delete',

  // Categories
  'categories.read',
  'categories.create',
  'categories.update',
  'categories.delete',

  // Brands
  'brands.read',
  'brands.create',
  'brands.update',
  'brands.delete',

  // Attributes
  'attributes.read',
  'attributes.create',
  'attributes.update',
  'attributes.delete',

  // Inventory
  'inventory.read',
  'inventory.update',

  // Warehouses
  'warehouses.read',
  'warehouses.create',
  'warehouses.update',
  'warehouses.delete',

  // Orders
  'orders.read',
  'orders.update',
  'orders.cancel',

  // Bulk Order Requests
  'bulk-order-requests.read',
  'bulk-order-requests.create',
  'bulk-order-requests.update',

  // Payments
  'payments.read',
  'payments.update',

  // Shipping
  'shipping.read',
  'shipping.create',
  'shipping.update',
  'shipping.delete',

  // Discounts
  'discounts.read',
  'discounts.create',
  'discounts.update',
  'discounts.delete',

  // Catalogs
  'catalogs.read',
  'catalogs.create',
  'catalogs.update',
  'catalogs.delete',

  // Blog
  'blog.read',
  'blog.create',
  'blog.update',
  'blog.delete',
  'blog.publish',

  // Pages
  'pages.read',
  'pages.create',
  'pages.update',
  'pages.delete',
  'pages.publish',

  // Reviews
  'reviews.read',
  'reviews.update',
  'reviews.delete',

  // Media
  'media.read',
  'media.create',
  'media.delete',

  // SEO
  'seo.read',
  'seo.update',
] as const;

export type PermissionCode = (typeof PERMISSION_CODES)[number];

const PERMISSION_CODE_SET: ReadonlySet<string> = new Set(PERMISSION_CODES);

/**
 * Checks whether a string is a registered application permission code.
 *
 * @param value - Permission code to validate.
 * @returns True when the value exists in the permission catalog.
 */
export function isPermissionCode(value: string): value is PermissionCode {
  return PERMISSION_CODE_SET.has(value);
}
