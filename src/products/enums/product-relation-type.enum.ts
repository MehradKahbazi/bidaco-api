/**
 * Defines the supported semantic relationship types between products.
 *
 * These values are used by ProductRelation to describe how one product
 * is associated with another product.
 *
 * @enum ProductRelationType
 */
export enum ProductRelationType {
  /** A general relationship between two products. */
  RELATED = 'RELATED',

  /** Products that are similar or serve comparable purposes. */
  SIMILAR = 'SIMILAR',

  /** Products that complement or are commonly used with each other. */
  COMPLEMENTARY = 'COMPLEMENTARY',

  /** Products commonly purchased together. */
  FREQUENTLY_BOUGHT_TOGETHER = 'FREQUENTLY_BOUGHT_TOGETHER',
}
