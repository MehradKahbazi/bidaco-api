import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

/**
 * Validates that a category identifier is a positive integer.
 */
@Injectable()
export class PositiveCategoryIdPipe implements PipeTransform {
  /**
   * Validates the incoming category identifier.
   *
   * @param value - Parsed category identifier.
   * @returns Valid positive category identifier.
   */
  transform(value: number): number {
    if (!Number.isSafeInteger(value) || value <= 0) {
      throw new BadRequestException(
        'شناسه دسته‌بندی باید یک عدد صحیح مثبت باشد',
      );
    }

    return value;
  }
}
