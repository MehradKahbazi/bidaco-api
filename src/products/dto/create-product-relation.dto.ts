import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';

import { ProductRelationType } from '../enums/product-relation-type.enum';

/**
 * Defines the payload required to create a directed product relationship.
 *
 * The source product is resolved from the route parameter. The target
 * product must already exist, be active, and not be soft-deleted.
 *
 * A relationship is directed: creating A -> B does not create B -> A.
 *
 * @class CreateProductRelationDto
 */
export class CreateProductRelationDto {
  /**
   * Identifier of the product that will be the target of the relationship.
   *
   * The target product must have ACTIVE publication status.
   *
   * @example 25
   */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  relatedProductId: number;

  /**
   * Semantic type assigned to the relationship.
   *
   * Supported values are RELATED, SIMILAR, COMPLEMENTARY, and
   * FREQUENTLY_BOUGHT_TOGETHER.
   *
   * @example ProductRelationType.COMPLEMENTARY
   */
  @IsEnum(ProductRelationType)
  type: ProductRelationType;

  /**
   * Display order within the relationship type group.
   *
   * Defaults to zero when omitted.
   *
   * @example 1
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder = 0;
}
