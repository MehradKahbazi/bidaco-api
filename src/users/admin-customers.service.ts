import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';

import { Order } from '../orders/entities/order.entity';

import { User } from './entities/user.entity';
import { UserRole } from './enums/user-role.enum';
import { UserStatus } from './enums/user-status.enum';
import { AdminCustomersQueryDto } from './dto/admin-customers-query.dto';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';

/**
 * Provides read operations for administrative customer management.
 *
 * Only CUSTOMER accounts are included in this service.
 */
@Injectable()
export class AdminCustomersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
  ) {}

  /**
   * Returns a paginated customer list with search and filtering.
   *
   * Search supports customer ID, first name, last name, full name,
   * mobile number, and email address.
   *
   * Summary statistics are calculated across all customers,
   * independently of the current page and filters.
   *
   * @param query Pagination, search, status, and registration date filters.
   * @returns Customer records, pagination metadata, and customer statistics.
   * @throws BadRequestException If the registration date range is invalid.
   */
  async findPage(query: AdminCustomersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    if (
      query.createdFrom &&
      query.createdTo &&
      query.createdFrom > query.createdTo
    ) {
      throw new BadRequestException(
        'The registration start date cannot be after the end date.',
      );
    }

    const queryBuilder = this.userRepository
      .createQueryBuilder('customer')
      .select([
        'customer.id',
        'customer.mobile',
        'customer.email',
        'customer.firstName',
        'customer.lastName',
        'customer.role',
        'customer.status',
        'customer.createdAt',
      ])
      .where('customer.role = :role', {
        role: UserRole.CUSTOMER,
      });

    if (query.status !== undefined) {
      queryBuilder.andWhere('customer.status = :status', {
        status: query.status,
      });
    }

    if (query.createdFrom) {
      queryBuilder.andWhere('customer.createdAt >= :createdFrom', {
        createdFrom: `${query.createdFrom.slice(0, 10)} 00:00:00`,
      });
    }

    if (query.createdTo) {
      queryBuilder.andWhere('customer.createdAt < :createdTo', {
        createdTo: `${this.addOneDay(query.createdTo.slice(0, 10))} 00:00:00`,
      });
    }

    if (query.search?.trim()) {
      const searchTerm = query.search.trim();
      const escapedSearch = `%${this.escapeLike(searchTerm)}%`;
      const numericId = /^\d+$/.test(searchTerm) ? Number(searchTerm) : null;

      queryBuilder.andWhere(
        new Brackets((searchBuilder) => {
          const textSearch = `
            customer.firstName LIKE :search ESCAPE '\\\\'
            OR customer.lastName LIKE :search ESCAPE '\\\\'
            OR CONCAT_WS(' ', customer.firstName, customer.lastName)
              LIKE :search ESCAPE '\\\\'
            OR customer.mobile LIKE :search ESCAPE '\\\\'
            OR customer.email LIKE :search ESCAPE '\\\\'
          `;

          if (
            numericId !== null &&
            Number.isSafeInteger(numericId) &&
            numericId > 0
          ) {
            searchBuilder
              .where('customer.id = :searchId', {
                searchId: numericId,
              })
              .orWhere(`(${textSearch})`, {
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

    const [items, total] = await queryBuilder
      .orderBy('customer.createdAt', 'DESC')
      .addOrderBy('customer.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const [totalCustomers, activeCustomers, blockedCustomers] =
      await Promise.all([
        this.userRepository.count({
          where: { role: UserRole.CUSTOMER },
        }),
        this.userRepository.count({
          where: {
            role: UserRole.CUSTOMER,
            status: UserStatus.ACTIVE,
          },
        }),
        this.userRepository.count({
          where: {
            role: UserRole.CUSTOMER,
            status: UserStatus.BLOCKED,
          },
        }),
      ]);

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      stats: {
        total: totalCustomers,
        active: activeCustomers,
        blocked: blockedCustomers,
      },
    };
  }

  /**
   * Retrieves one customer with saved addresses and order history.
   *
   * Sensitive authentication fields are excluded from the selected
   * customer columns. Order information is limited to the fields
   * required by the customer details page.
   *
   * @param customerId Customer identifier.
   * @returns Customer profile, addresses, orders, and purchase statistics.
   * @throws NotFoundException When the customer does not exist.
   */
  async findById(customerId: number) {
    const customer = await this.userRepository
      .createQueryBuilder('customer')
      .leftJoinAndSelect('customer.addresses', 'address')
      .select([
        'customer.id',
        'customer.firstName',
        'customer.lastName',
        'customer.mobile',
        'customer.email',
        'customer.status',
        'customer.createdAt',
        'customer.updatedAt',
        'address.id',
        'address.title',
        'address.receiverName',
        'address.mobile',
        'address.province',
        'address.city',
        'address.postalCode',
        'address.address',
        'address.isDefault',
      ])
      .where('customer.id = :customerId', { customerId })
      .andWhere('customer.role = :role', {
        role: UserRole.CUSTOMER,
      })
      .getOne();

    if (!customer) {
      throw new NotFoundException('Customer was not found.');
    }

    const [orders, orderStats] = await Promise.all([
      this.orderRepository
        .createQueryBuilder('order')
        .innerJoin('order.user', 'customer')
        .select([
          'order.id',
          'order.orderNumber',
          'order.status',
          'order.subtotal',
          'order.shippingAmount',
          'order.discountAmount',
          'order.totalAmount',
          'order.createdAt',
        ])
        .where('customer.id = :customerId', { customerId })
        .orderBy('order.createdAt', 'DESC')
        .addOrderBy('order.id', 'DESC')
        .getMany(),

      this.orderRepository
        .createQueryBuilder('order')
        .innerJoin('order.user', 'customer')
        .select('COUNT(order.id)', 'totalOrders')
        .addSelect('COALESCE(SUM(order.totalAmount), 0)', 'totalSpent')
        .where('customer.id = :customerId', { customerId })
        .getRawOne<{
          totalOrders: string;
          totalSpent: string;
        }>(),
    ]);

    return {
      customer: {
        id: customer.id,
        firstName: customer.firstName,
        lastName: customer.lastName,
        mobile: customer.mobile,
        email: customer.email,
        status: customer.status,
        createdAt: customer.createdAt,
        updatedAt: customer.updatedAt,
      },
      addresses: customer.addresses.map((address) => ({
        id: address.id,
        title: address.title,
        receiverName: address.receiverName,
        mobile: address.mobile,
        province: address.province,
        city: address.city,
        postalCode: address.postalCode,
        address: address.address,
        isDefault: address.isDefault,
      })),
      orders: orders.map((order) => ({
        id: order.id,
        orderNumber: order.orderNumber,
        status: order.status,
        subtotal: order.subtotal,
        shippingAmount: order.shippingAmount,
        discountAmount: order.discountAmount,
        totalAmount: order.totalAmount,
        createdAt: order.createdAt,
      })),
      stats: {
        totalOrders: Number(orderStats?.totalOrders ?? 0),
        totalSpent: orderStats?.totalSpent ?? '0',
      },
    };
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

  /**
   * Returns the calendar date immediately following the supplied date.
   *
   * @param value Date in YYYY-MM-DD format.
   * @returns The following date in YYYY-MM-DD format.
   */
  private addOneDay(value: string): string {
    const date = new Date(`${value}T00:00:00.000Z`);
    date.setUTCDate(date.getUTCDate() + 1);

    return date.toISOString().slice(0, 10);
  }

  /**
   * Updates the status of a customer account.
   *
   * Only users with the CUSTOMER role can be modified through
   * the administrative customer management endpoints.
   *
   * @param customerId Customer identifier.
   * @param dto Requested account status.
   * @returns Updated customer information.
   * @throws NotFoundException When the customer does not exist.
   */
  async updateStatus(customerId: number, dto: UpdateUserStatusDto) {
    await this.userRepository.update(
      {
        id: customerId,
        role: UserRole.CUSTOMER,
      },
      {
        status: dto.status,
      },
    );

    const customer = await this.userRepository.findOne({
      where: {
        id: customerId,
        role: UserRole.CUSTOMER,
      },
      select: {
        id: true,
        mobile: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!customer) {
      throw new NotFoundException('Customer was not found.');
    }

    return customer;
  }
}
