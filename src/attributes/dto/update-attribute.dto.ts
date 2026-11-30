import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

import { AttributeScope } from '../enums/attribute-scope.enum';
import { AttributeType } from '../enums/attribute-type.enum';

/**
 * Input contract for partially updating an existing catalog attribute.
 *
 * Every property is optional because PATCH requests are allowed to modify
 * only the fields explicitly supplied by the client.
 *
 * Omitted properties remain unchanged. The service additionally protects
 * attribute scope changes when the attribute is already referenced by
 * products or variants.
 */
export class UpdateAttributeDto {
  /**
   * New human-readable name.
   *
   * When omitted, the existing name is preserved.
   */
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @Matches(/\S/, {
    message: 'نام ویژگی نمی‌تواند خالی یا فقط شامل فاصله باشد',
  })
  @MaxLength(150)
  name?: string;

  /**
   * New unique URL-friendly identifier.
   *
   * The service checks that the new slug is not used by another attribute.
   */
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @Matches(/\S/, {
    message: 'اسلاگ ویژگی نمی‌تواند خالی یا فقط شامل فاصله باشد',
  })
  @MaxLength(170)
  slug?: string;

  /**
   * New value representation type.
   *
   * Changing the type does not automatically migrate existing values.
   * Any compatibility rules required by the application should be enforced
   * by the service before this field is changed.
   */
  @IsOptional()
  @IsEnum(AttributeType)
  type?: AttributeType;

  /**
   * New attribute scope.
   *
   * The service rejects scope changes while the attribute is referenced by
   * variant assignments or product specifications.
   */
  @IsOptional()
  @IsEnum(AttributeScope)
  scope?: AttributeScope;

  /**
   * New optional measurement unit.
   *
   * Explicit null clears the existing unit; omission preserves it.
   */
  @IsOptional()
  @IsString()
  @MaxLength(50)
  unit?: string | null;

  /**
   * Enables or disables storefront filtering for this attribute.
   */
  @IsOptional()
  @IsBoolean()
  filterable?: boolean;

  /**
   * Enables or disables participation in catalog search.
   */
  @IsOptional()
  @IsBoolean()
  searchable?: boolean;

  /**
   * Enables or disables the attribute without deleting its existing data.
   */
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  /**
   * New display ordering value.
   *
   * Lower values appear before higher values.
   */
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}
