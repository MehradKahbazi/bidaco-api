/**
 * Defines the publication and availability states of a product.
 *
 * - DRAFT: The product is being prepared and is not yet published.
 * - ACTIVE: The product is enabled for public storefront presentation.
 * - INACTIVE: The product is disabled without being deleted.
 *
 * @enum ProductStatus
 */
export enum ProductStatus {
  /** Product is in preparation and has not been published. */
  DRAFT = 'DRAFT',

  /** Product is active and available for public presentation. */
  ACTIVE = 'ACTIVE',

  /** Product is disabled but remains stored. */
  INACTIVE = 'INACTIVE',
}
