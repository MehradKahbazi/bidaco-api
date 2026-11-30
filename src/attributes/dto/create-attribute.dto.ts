import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

import { AttributeScope } from '../enums/attribute-scope.enum';
import { AttributeType } from '../enums/attribute-type.enum';

/**
 * Input contract for creating a catalog attribute.
 *
 * An attribute describes a characteristic that can belong either to a product
 * or to one of its variants. Its scope determines where the attribute may be
 * assigned:
 *
 * - PRODUCT: used for product-level specifications.
 * - VARIANT: used to distinguish product variants, such as color or size.
 *
 * The attribute type determines how its value is represented and whether it
 * can have a predefined list of selectable AttributeValue records.
 */
export class CreateAttributeDto {
  /**
   * Human-readable name displayed in the administration panel and storefront.
   *
   * Examples:
   * - Color
   * - Paper weight
   * - Number of pages
   */
  @IsString()
  @Matches(/\S/, {
    message: 'نام ویژگی نمی‌تواند خالی یا فقط شامل فاصله باشد',
  })
  @MaxLength(150)
  name: string;

  /**
   * Unique URL-friendly identifier used by the application to identify the
   * attribute independently of its display name.
   *
   * The database enforces uniqueness for this field. The service also checks
   * for conflicts so the API can return a meaningful error response.
   *
   * Example: paper-weight
   */
  @IsString()
  @Matches(/\S/, {
    message: 'اسلاگ ویژگی نمی‌تواند خالی یا فقط شامل فاصله باشد',
  })
  @MaxLength(170)
  slug: string;

  /**
   * Defines the representation and input behavior of this attribute.
   *
   * Supported values are declared in AttributeType:
   * TEXT, NUMBER, BOOLEAN, COLOR, SELECT, and MULTI_SELECT.
   */
  @IsEnum(AttributeType)
  type: AttributeType;

  /**
   * Determines whether the attribute belongs to a product or a variant.
   *
   * PRODUCT attributes are used by ProductSpecification.
   * VARIANT attributes are assigned through VariantAttributeValue.
   *
   * The product creation and update services enforce this distinction.
   */
  @IsEnum(AttributeScope)
  scope: AttributeScope;

  /**
   * Optional measurement unit for numeric attributes.
   *
   * Examples: kg, g, cm, mm.
   *
   * This field is descriptive metadata; the API does not automatically
   * convert or normalize numeric values based on the supplied unit.
   */
  @IsOptional()
  @IsString()
  @MaxLength(50)
  unit?: string | null;

  /**
   * Determines whether the attribute can be exposed as a storefront filter.
   *
   * Defaults to false when omitted.
   */
  @IsOptional()
  @IsBoolean()
  filterable?: boolean;

  /**
   * Determines whether the attribute should participate in catalog search.
   *
   * Defaults to false when omitted.
   */
  @IsOptional()
  @IsBoolean()
  searchable?: boolean;

  /**
   * Determines whether the attribute is initially active.
   *
   * Defaults to true when omitted.
   */
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  /**
   * Controls the attribute's relative position in administration and catalog
   * interfaces. Lower values are displayed first.
   *
   * Defaults to zero when omitted.
   */
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}
