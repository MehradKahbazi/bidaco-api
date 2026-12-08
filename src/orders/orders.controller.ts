import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';

import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrdersService } from './orders.service';
import { GetOrdersQueryDto } from './dto/get-orders-query.dto';
import { OrderStatus } from './enums/order-status.enum';

/**
 * Exposes customer-facing order operations.
 *
 * @remarks
 * Customer identity is obtained from the access token rather than
 * accepted from request payloads.
 */
@ApiTags('Orders')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(
    /**
     * Provides order creation and inventory reservation operations.
     */
    private readonly ordersService: OrdersService,
  ) {}

  /**
   * Retrieves active shipping methods available during checkout.
   *
   * @returns Active shipping methods with their current prices.
   *
   * @remarks
   * Handles GET /orders/shipping-methods.
   * Deleted and inactive methods are excluded by the service.
   */
  @Get('shipping-methods')
  @ApiOperation({
    summary: 'Get active shipping methods for checkout',
  })
  async getShippingMethods() {
    return this.ordersService.getActiveShippingMethods();
  }

  /**
   * Creates an online order from eligible items in the customer's cart.
   *
   * Items exceeding their variant's online purchase limit are excluded
   * and remain in the cart for the bulk order request workflow.
   *
   * @param userId - Authenticated customer's identifier.
   * @param dto - Address, shipping method, and optional order note.
   * @returns Created order with its items, address, and shipment.
   *
   * @remarks
   * Route: POST /orders
   */
  @Post()
  @ApiOperation({
    summary: 'Create an online order from the customer cart',
    description:
      'Creates an order using cart items within their online purchase limits. Items exceeding those limits remain in the cart for bulk ordering.',
  })
  async create(
    @CurrentUser('sub') userId: number,
    @Body() dto: CreateOrderDto,
  ) {
    return this.ordersService.createOrder(userId, dto);
  }

  /**
   * Cancels a pending customer order.
   *
   * @param userId - Authenticated customer's identifier.
   * @param orderId - Order identifier.
   * @returns Canceled order.
   *
   * @remarks
   * Handles PATCH /orders/:orderId/cancel.
   */
  @Patch(':orderId/cancel')
  @ApiOperation({ summary: 'Cancel a pending order' })
  async cancelOrder(
    @CurrentUser('sub') userId: number,
    @Param('orderId', ParseIntPipe) orderId: number,
  ) {
    return this.ordersService.cancelOrder(userId, orderId);
  }

  /**
   * Retrieves the authenticated customer's order history.
   *
   * @param userId - Authenticated customer's identifier.
   * @param query - Pagination and status filters.
   * @returns Paginated customer orders.
   *
   * @remarks
   * Handles GET /orders.
   */
  @Get()
  @ApiOperation({ summary: 'Get customer order history' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: OrderStatus,
  })
  async getMyOrders(
    @CurrentUser('sub') userId: number,
    @Query() query: GetOrdersQueryDto,
  ) {
    return this.ordersService.getCustomerOrders(userId, query);
  }

  /**
   * Retrieves a specific order belonging to the authenticated customer.
   *
   * @param userId - Authenticated customer's identifier.
   * @param orderId - Requested order identifier.
   * @returns Order details and delivery snapshots.
   *
   * @remarks
   * Handles GET /orders/:orderId.
   */
  @Get(':orderId')
  @ApiOperation({ summary: 'Get customer order details' })
  @ApiParam({ name: 'orderId', type: Number })
  async getOrderById(
    @CurrentUser('sub') userId: number,
    @Param('orderId', ParseIntPipe) orderId: number,
  ) {
    return this.ordersService.getCustomerOrderById(userId, orderId);
  }
}
