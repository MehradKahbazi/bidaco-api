import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Input contract for creating a selectable value under an attribute.
 *
 * AttributeValue records represent reusable options rather than values
 * embedded directly in products or variants.
 *
 * Examples:
 * - Color attribute: Red, Blue, Black
 * - Size attribute: A4, A5
 *
 * Whether an attribute supports predefined values is determined by its
 * AttributeType. The service validates that rule before creating a value.
 */
export class CreateAttributeValueDto {
  /**
   * Human-readable value displayed to administrators and customers.
   *
   * The database enforces uniqueness of the combination of attribute and
   * value, so the same text may exist under different attributes but cannot
   * be duplicated within one attribute.
   */
  @IsString()
  @Matches(/\S/, {
    message: 'مقدار ویژگی نمی‌تواند خالی یا فقط شامل فاصله باشد',
  })
  @MaxLength(250)
  value: string;

  /**
   * Optional URL-friendly identifier for the value.
   *
   * This can be useful when a value needs a stable identifier in URLs,
   * filters, or external integrations. It is not globally unique.
   */
  @IsOptional()
  @IsString()
  @Matches(/\S/, {
    message: 'اسلاگ مقدار ویژگی نمی‌تواند فقط شامل فاصله باشد',
  })
  @MaxLength(270)
  slug?: string | null;

  /**
   * Optional hexadecimal color code associated with a color value.
   *
   * Intended for COLOR attributes, for example #FFFFFF or #123F35.
   * This field is metadata and does not change the attribute's type.
   */
  @IsOptional()
  @IsString()
  @MaxLength(20)
  colorHex?: string | null;

  /**
   * Controls the order in which values are displayed within their attribute.
   *
   * The database column is nullable. When omitted, the service may assign
   * the default ordering value.
   */
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number | null;
}
