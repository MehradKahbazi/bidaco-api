import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

/**
 * Defines the fields accepted when an administrator creates a category.
 *
 * @remarks
 * The slug is optional. When omitted, it is generated from the category name.
 * A parent category can be supplied to create a nested category.
 */
export class CreateCategoryDto {
  /** Display name of the category. */
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  @Matches(/\S/, {
    message: 'نام دسته‌بندی نمی‌تواند خالی باشد',
  })
  name: string;

  /** Optional URL-friendly identifier. */
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(220)
  @Matches(/\S/, {
    message: 'اسلاگ دسته‌بندی نمی‌تواند فقط شامل فاصله باشد',
  })
  slug?: string;

  /** Optional category description. */
  @IsOptional()
  @IsString()
  description?: string | null;

  /** Optional category image path. */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  image?: string | null;

  /** Optional parent category identifier. */
  @IsOptional()
  @IsInt()
  @Min(1)
  parentId?: number | null;

  /** Whether the category is visible in the public storefront. */
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
