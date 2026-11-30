import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

/**
 * Validates that an identifier is a positive safe integer.
 */
@Injectable()
export class PositiveIdPipe implements PipeTransform {
  /**
   * Validates the incoming identifier.
   *
   * @param value - Parsed identifier.
   * @returns Valid positive identifier.
   * @throws BadRequestException when the identifier is invalid.
   */
  transform(value: number): number {
    if (!Number.isSafeInteger(value) || value <= 0) {
      throw new BadRequestException('شناسه باید یک عدد صحیح مثبت باشد');
    }

    return value;
  }
}
