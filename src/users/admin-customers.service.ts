import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';

import { User } from './entities/user.entity';
import { UserRole } from './enums/user-role.enum';
import { UserStatus } from './enums/user-status.enum';
import { AdminCustomersQueryDto } from './dto/admin-customers-query.dto';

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
}
