import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository, SelectQueryBuilder } from 'typeorm';

import { Order } from '../entities/order.entity';
import { AdminOrdersQueryDto } from '../dto/admin-orders-query.dto';
import {
  AdminOrderResponse,
  toAdminOrderResponse,
} from './admin-order-response.mapper';

/**
 * Provides read operations for administrative order management.
 *
 * Supports paginated listing, searching by order and customer
 * information, filtering, and retrieving complete order details.
 *
 * @class AdminOrdersQueryService
 */
@Injectable()
export class AdminOrdersQueryService {
  /**
   * Creates the administrative order query service.
   *
   * @param orderRepository Repository used to query order records.
   */
  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
  ) {}

  /**
   * Returns a paginated list of orders for the admin panel.
   *
   * Search covers order number, numeric order ID, and customer
   * name, mobile number, and email address.
   *
   * @param query Pagination, search, and filter parameters.
   * @returns Explicitly mapped orders and pagination metadata.
   * @throws BadRequestException When the date range is invalid.
   */
  async findPage(query: AdminOrdersQueryDto): Promise<{
    items: AdminOrderResponse[];
    meta: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const fromDate = query.fromDate ? new Date(query.fromDate) : null;

    const toDate = query.toDate ? this.parseEndDate(query.toDate) : null;

    if (fromDate && toDate && fromDate.getTime() > toDate.getTime()) {
      throw new BadRequestException(
        'The start date cannot be after the end date.',
      );
    }

    const queryBuilder = this.orderRepository
      .createQueryBuilder('order')
      .leftJoinAndSelect('order.user', 'customer')
      .leftJoinAndSelect('order.items', 'items')
      .leftJoinAndSelect('order.shippingAddress', 'shippingAddress');

    this.applyFilters(queryBuilder, query, fromDate, toDate);

    const [orders, total] = await queryBuilder
      .orderBy('order.createdAt', 'DESC')
      .addOrderBy('order.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      items: orders.map((order) => toAdminOrderResponse(order, false)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Retrieves an order with its customer, item snapshots, address,
   * and shipment records including their shipping methods.
   *
   * @param id Order identifier.
   * @returns The requested order with explicitly approved fields.
   * @throws NotFoundException When the order does not exist.
   */
  async findById(id: number): Promise<AdminOrderResponse> {
    const order = await this.orderRepository.findOne({
      where: { id },
      relations: {
        user: true,
        items: true,
        shippingAddress: true,
        shipments: {
          shippingMethod: true,
        },
      },
    });

    if (!order) {
      throw new NotFoundException('Order was not found.');
    }

    return toAdminOrderResponse(order);
  }

  /**
   * Applies optional search and filtering conditions to the query.
   *
   * @param queryBuilder Order query builder.
   * @param query Admin listing filters.
   * @param fromDate Parsed inclusive start date.
   * @param toDate Parsed inclusive end date.
   */
  private applyFilters(
    queryBuilder: SelectQueryBuilder<Order>,
    query: AdminOrdersQueryDto,
    fromDate: Date | null,
    toDate: Date | null,
  ): void {
    if (query.status !== undefined) {
      queryBuilder.andWhere('order.status = :status', {
        status: query.status,
      });
    }

    if (fromDate) {
      queryBuilder.andWhere('order.createdAt >= :fromDate', {
        fromDate,
      });
    }

    if (toDate) {
      queryBuilder.andWhere('order.createdAt <= :toDate', {
        toDate,
      });
    }

    if (query.search?.trim()) {
      const searchTerm = query.search.trim();
      const escapedSearch = `%${this.escapeLike(searchTerm)}%`;
      const numericId = /^\d+$/.test(searchTerm) ? Number(searchTerm) : null;

      const isValidNumericId =
        numericId !== null && Number.isSafeInteger(numericId) && numericId > 0;

      queryBuilder.andWhere(
        new Brackets((searchBuilder) => {
          if (isValidNumericId) {
            searchBuilder.where('order.id = :searchId', {
              searchId: numericId,
            });
          }

          const textSearch = `
            order.orderNumber LIKE :search ESCAPE '\\\\'
            OR customer.mobile LIKE :search ESCAPE '\\\\'
            OR customer.email LIKE :search ESCAPE '\\\\'
            OR customer.firstName LIKE :search ESCAPE '\\\\'
            OR customer.lastName LIKE :search ESCAPE '\\\\'
          `;

          if (isValidNumericId) {
            searchBuilder.orWhere(`(${textSearch})`, {
              search: escapedSearch,
            });
          } else {
            searchBuilder.where(`(${textSearch})`, {
              search: escapedSearch,
            });
          }
        }),
      );
    }
  }

  /**
   * Parses an optional end date.
   *
   * Date-only values are extended to the final millisecond of that day.
   * Full ISO date-time values are preserved without modification.
   *
   * @param value Date or ISO date-time string.
   * @returns Parsed inclusive end date.
   */
  private parseEndDate(value: string): Date {
    const dateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/;

    return new Date(
      dateOnlyPattern.test(value) ? `${value}T23:59:59.999` : value,
    );
  }

  /**
   * Escapes SQL LIKE wildcard characters in user-provided search text.
   *
   * @param value Search text.
   * @returns Escaped search text.
   */
  private escapeLike(value: string): string {
    return value.replace(/[\\%_]/g, '\\$&');
  }
}
