import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';

import { Permissions } from '../common/decorators/permissions.decorator';

import { AdminDiscountsService } from './admin-discounts.service';
import { CreateCouponDto } from './dto/create-coupon.dto';
import { UpdateCouponDto } from './dto/update-coupon.dto';
import { AdminCouponsQueryDto } from './dto/admin-coupons-query.dto';

/**
 * Exposes permission-protected administrative coupon operations.
 */
@Controller('admin/discounts')
export class AdminDiscountsController {
  constructor(private readonly adminDiscountsService: AdminDiscountsService) {}

  /**
   * Returns a paginated list of coupons.
   *
   * Required permission: `discounts.read`.
   *
   * @param query - Pagination and filtering parameters.
   * @returns Paginated coupon data.
   */
  @Get()
  @Permissions('discounts.read')
  findPage(@Query() query: AdminCouponsQueryDto) {
    return this.adminDiscountsService.findPage(query);
  }

  /**
   * Returns one coupon and its assignments.
   *
   * Required permission: `discounts.read`.
   *
   * @param id - Coupon identifier.
   * @returns The requested coupon.
   */
  @Get(':id')
  @Permissions('discounts.read')
  findById(@Param('id', ParseIntPipe) id: number) {
    return this.adminDiscountsService.findById(id);
  }

  /**
   * Creates a discount coupon.
   *
   * Required permission: `discounts.create`.
   *
   * @param dto - Coupon creation payload.
   * @returns The created coupon.
   */
  @Post()
  @Permissions('discounts.create')
  create(@Body() dto: CreateCouponDto) {
    return this.adminDiscountsService.create(dto);
  }

  /**
   * Updates an existing discount coupon.
   *
   * Required permission: `discounts.update`.
   *
   * @param id - Coupon identifier.
   * @param dto - Partial coupon update payload.
   * @returns The updated coupon.
   */
  @Patch(':id')
  @Permissions('discounts.update')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateCouponDto) {
    return this.adminDiscountsService.update(id, dto);
  }

  /**
   * Soft-deletes a discount coupon.
   *
   * Required permission: `discounts.delete`.
   *
   * @param id - Coupon identifier.
   * @returns Deleted coupon identifier.
   */
  @Delete(':id')
  @Permissions('discounts.delete')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.adminDiscountsService.remove(id);
  }
}
