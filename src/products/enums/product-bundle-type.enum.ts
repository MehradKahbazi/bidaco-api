/**
 * Defines the supported composition modes for product bundles.
 *
 * - FIXED: Represents a bundle with a predefined composition.
 * - MIXED: Represents a bundle whose composition can be mixed.
 *
 * @enum ProductBundleType
 */
export enum ProductBundleType {
  /** Bundle with a predefined composition. */
  FIXED = 'FIXED',

  /** Bundle with a mixed composition. */
  MIXED = 'MIXED',
}
