import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';

import { ProductRelationType } from '../enums/product-relation-type.enum';

/**
 * Defines the mutable fields of an existing product relationship.
 *
 * The source and target products cannot be changed through this DTO.
 * To associate a different target product, the existing relationship
 * must be removed and a new relationship must be created.
 *
 * @class UpdateProductRelationDto
 */
export class UpdateProductRelationDto {
  /**
   * Updated semantic type of the relationship.
   *
   * @example ProductRelationType.SIMILAR
   */
  @IsOptional()
  @IsEnum(ProductRelationType)
  type?: ProductRelationType;

  /**
   * Updated display order within the relationship type group.
   *
   * Must be a non-negative integer.
   *
   * @example 2
   */
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}
