import { PartialType } from '@nestjs/swagger';

import { CreateCategoryDto } from './create-category.dto';

/**
 * Defines the optional fields accepted when an administrator updates
 * an existing category.
 *
 * @remarks
 * All fields are optional. Sending `parentId: null` removes the parent
 * relationship and makes the category a root category.
 */
export class UpdateCategoryDto extends PartialType(CreateCategoryDto) {}
