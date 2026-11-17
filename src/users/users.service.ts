import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository, EntityManager, Not } from 'typeorm';

import { HashingService } from '../common/security/hashing.service';
import { TransactionService } from '../common/database/transaction.service';

import {
  AuthAccount,
  AuthProvider,
} from '../auth/entities/auth-account.entity';

import { UserPermission } from '../permissions/entities/user-permission.entity';

import { User } from './entities/user.entity';
import { UserRole } from './enums/user-role.enum';
import { UserStatus } from './enums/user-status.enum';

import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateUserRoleDto } from './dto/update-user-role.dto';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';

/**
 * Provides business logic for administrative user management.
 *
 * @remarks
 * This service handles user retrieval, STAFF account creation,
 * role updates, and account status changes.
 *
 * It uses TypeORM repositories for database operations,
 * HashingService for password hashing, and TransactionService
 * to execute operations that require transactional consistency.
 *
 * User role and status changes include safeguards to prevent
 * demoting or blocking the last active ADMIN account.
 *
 * @see User
 * @see UserPermission
 * @see AuthAccount
 * @see HashingService
 * @see TransactionService
 */
@Injectable()
export class UsersService {
  /**
   * Creates an instance of UsersService.
   *
   * @param userRepository - Repository used to access and manage user records.
   * @param userPermissionRepository - Repository used to access user permission records.
   * @param hashingService - Service responsible for securely hashing passwords.
   * @param transactionService - Service responsible for executing database transactions.
   */
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,

    @InjectRepository(UserPermission)
    private readonly userPermissionRepository: Repository<UserPermission>,

    private readonly hashingService: HashingService,

    private readonly transactionService: TransactionService,
  ) {}

  /**
   * Retrieves all users ordered by creation date, newest first.
   *
   * @remarks
   * Only the explicitly selected user fields are returned.
   * Sensitive fields and other entity properties are excluded.
   *
   * The result contains the user records and the total number
   * of records returned by the query.
   *
   * @returns An object containing:
   * - `items`: Array of user records.
   * - `total`: Number of returned users.
   *
   * @example
   * {
   *   items: [
   *     {
   *       id: 1,
   *       mobile: '09123456789',
   *       email: 'user@example.com',
   *       firstName: 'John',
   *       lastName: 'Doe',
   *       role: 'CUSTOMER',
   *       status: 'ACTIVE',
   *       createdAt: new Date(),
   *       updatedAt: new Date()
   *     }
   *   ],
   *   total: 1
   * }
   */
  async findAll() {
    const users = await this.userRepository.find({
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
      order: {
        createdAt: 'DESC',
      },
    });

    return {
      items: users,
      total: users.length,
    };
  }

  /**
   * Retrieves a user by their unique identifier.
   *
   * @remarks
   * Only the explicitly selected user fields are returned.
   * If no matching user exists, a NotFoundException is thrown.
   *
   * @param userId - Unique identifier of the user to retrieve.
   *
   * @returns The requested user record.
   *
   * @throws NotFoundException If no user exists with the provided ID.
   *
   * @example
   * const user = await usersService.findOne(12);
   */
  async findOne(userId: number) {
    const user = await this.userRepository.findOne({
      where: { id: userId },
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

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    return user;
  }

  /**
   * Creates a new STAFF user account with password authentication.
   *
   * @remarks
   * At least one of `mobile` or `email` must be provided.
   *
   * Before creating the account, the service:
   * - Normalizes the mobile number and email address.
   * - Checks whether the provided mobile number or email is already registered.
   * - Hashes the supplied password using HashingService.
   *
   * User and authentication account records are created inside
   * a single database transaction.
   *
   * The new user is always assigned:
   * - Role: {@link UserRole.STAFF}
   * - Status: {@link UserStatus.ACTIVE}
   *
   * The authentication account uses the PASSWORD provider.
   *
   * A database unique constraint violation is converted into
   * a ConflictException to handle duplicate records detected
   * during concurrent requests.
   *
   * @param dto - Data required to create the STAFF account.
   *
   * @returns A serialized representation of the newly created user.
   *
   * @throws BadRequestException If neither mobile nor email is provided.
   * @throws ConflictException If the mobile number or email is already registered.
   *
   * @example
   * const staff = await usersService.createStaff({
   *   mobile: '09123456789',
   *   email: 'staff@example.com',
   *   password: 'SecurePassword123',
   *   firstName: 'Jane',
   *   lastName: 'Doe'
   * });
   */
  async createStaff(dto: CreateStaffDto) {
    const mobile = dto.mobile?.trim() || null;
    const email = dto.email?.trim().toLowerCase() || null;

    if (!mobile && !email) {
      throw new BadRequestException(
        'At least one of mobile or email is required.',
      );
    }

    const existing = await this.userRepository.findOne({
      where: [...(mobile ? [{ mobile }] : []), ...(email ? [{ email }] : [])],
    });

    if (existing) {
      throw new ConflictException(
        'A user with this mobile number or email already exists.',
      );
    }

    const passwordHash = await this.hashingService.hash(dto.password);

    try {
      return await this.transactionService.run(async (manager) => {
        const users = manager.getRepository(User);
        const accounts = manager.getRepository(AuthAccount);

        const user = users.create({
          mobile,
          email,
          firstName: dto.firstName?.trim() || null,
          lastName: dto.lastName?.trim() || null,
          role: UserRole.STAFF,
          status: UserStatus.ACTIVE,
        });

        const savedUser = await users.save(user);

        const account = accounts.create({
          userId: savedUser.id,
          provider: AuthProvider.PASSWORD,
          providerAccountId: null,
          passwordHash,
        });

        await accounts.save(account);

        return this.serializeUser(savedUser);
      });
    } catch (error) {
      if (this.isUniqueConstraintViolation(error)) {
        throw new ConflictException(
          'A user with this mobile number or email already exists.',
        );
      }

      throw error;
    }
  }

  /**
   * Updates the role assigned to a user.
   *
   * @remarks
   * The operation is executed inside a database transaction.
   *
   * The target user is loaded using a pessimistic write lock.
   *
   * If the target user is an active ADMIN and the requested role
   * is not ADMIN, the service verifies that another active ADMIN
   * exists before applying the change.
   *
   * When the new role is not STAFF, all permission records
   * associated with the target user are deleted.
   *
   * @param userId - Unique identifier of the user whose role is being updated.
   * @param dto - Data containing the new role.
   *
   * @returns A serialized representation of the updated user.
   *
   * @throws NotFoundException If the target user does not exist.
   * @throws BadRequestException If the operation would demote the last active ADMIN.
   *
   * @example
   * await usersService.updateRole(12, {
   *   role: UserRole.STAFF
   * });
   */
  async updateRole(userId: number, dto: UpdateUserRoleDto) {
    return this.transactionService.run(async (manager) => {
      await this.lockAdminMutations(manager);

      const users = manager.getRepository(User);
      const permissions = manager.getRepository(UserPermission);

      const user = await users.findOne({
        where: { id: userId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!user) {
        throw new NotFoundException('User not found.');
      }

      if (
        user.role === UserRole.ADMIN &&
        dto.role !== UserRole.ADMIN &&
        user.status === UserStatus.ACTIVE
      ) {
        await this.assertAnotherActiveAdminExists(manager, user.id);
      }

      user.role = dto.role;

      const savedUser = await users.save(user);

      if (dto.role !== UserRole.STAFF) {
        await permissions.delete({ userId });
      }

      return this.serializeUser(savedUser);
    });
  }

  /**
   * Updates the account status of a user.
   *
   * @remarks
   * The operation is executed inside a database transaction.
   *
   * The target user is loaded using a pessimistic write lock.
   *
   * If the target user is an active ADMIN and the requested status
   * is not ACTIVE, the service verifies that another active ADMIN
   * exists before applying the change.
   *
   * @param userId - Unique identifier of the user whose status is being updated.
   * @param dto - Data containing the new account status.
   *
   * @returns A serialized representation of the updated user.
   *
   * @throws NotFoundException If the target user does not exist.
   * @throws BadRequestException If the operation would block the last active ADMIN.
   *
   * @example
   * await usersService.updateStatus(12, {
   *   status: UserStatus.BLOCKED
   * });
   */
  async updateStatus(userId: number, dto: UpdateUserStatusDto) {
    return this.transactionService.run(async (manager) => {
      await this.lockAdminMutations(manager);

      const users = manager.getRepository(User);

      const user = await users.findOne({
        where: { id: userId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!user) {
        throw new NotFoundException('User not found.');
      }

      if (
        user.role === UserRole.ADMIN &&
        user.status === UserStatus.ACTIVE &&
        dto.status !== UserStatus.ACTIVE
      ) {
        await this.assertAnotherActiveAdminExists(manager, user.id);
      }

      user.status = dto.status;

      const savedUser = await users.save(user);

      return this.serializeUser(savedUser);
    });
  }

  /**
   * Ensures that at least one other active ADMIN account exists.
   *
   * @remarks
   * The specified user is excluded from the count.
   *
   * This method is used before demoting or blocking an active ADMIN
   * to prevent the system from being left without an active administrator.
   *
   * @param manager - EntityManager associated with the current transaction.
   * @param excludedUserId - User ID excluded from the active ADMIN count.
   *
   * @returns A promise that resolves if another active ADMIN exists.
   *
   * @throws BadRequestException If no other active ADMIN account exists.
   *
   * @internal
   */
  private async assertAnotherActiveAdminExists(
    manager: EntityManager,
    excludedUserId: number,
  ) {
    const count = await manager.getRepository(User).count({
      where: {
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE,
        id: Not(excludedUserId),
      },
    });

    if (count === 0) {
      throw new BadRequestException(
        'The last active ADMIN cannot be demoted or blocked.',
      );
    }
  }

  /**
   * Converts a User entity into the response representation
   * used by user management operations.
   *
   * @remarks
   * Only non-sensitive user fields are included in the returned object.
   * Authentication credentials and other internal entity properties
   * are intentionally excluded.
   *
   * @param user - User entity to serialize.
   *
   * @returns A plain object containing the selected user properties.
   *
   * @internal
   */
  private serializeUser(user: User) {
    return {
      id: user.id,
      mobile: user.mobile,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  /**
   * Determines whether a database error represents a unique constraint violation.
   *
   * @remarks
   * This method checks for MySQL duplicate-entry error identifiers:
   * - `ER_DUP_ENTRY`
   * - Error number `1062`
   *
   * Non-TypeORM query errors are treated as non-duplicate errors.
   *
   * @param error - Error received from a database operation.
   *
   * @returns `true` if the error represents a duplicate entry;
   * otherwise, `false`.
   *
   * @internal
   */
  private isUniqueConstraintViolation(error: unknown): boolean {
    if (!(error instanceof QueryFailedError)) {
      return false;
    }

    const driverError = error.driverError as {
      code?: string;
      errno?: number;
    };

    return driverError.code === 'ER_DUP_ENTRY' || driverError.errno === 1062;
  }

  /**
   * Acquires the singleton lock used by administrative role and status mutations.
   *
   * @remarks
   * This lock serializes transactions that may reduce the number of active
   * ADMIN accounts. It must be acquired before locking the target user row.
   *
   * The method verifies that the singleton row exists. If it does not,
   * the operation fails instead of proceeding without the concurrency lock.
   *
   * @param manager - Entity manager associated with the current transaction.
   *
   * @returns A promise that resolves after the singleton row is locked.
   *
   * @throws InternalServerErrorException If the singleton lock row is missing.
   *
   * @internal
   */
  private async lockAdminMutations(manager: EntityManager): Promise<void> {
    const rows: Array<{ id: number }> = await manager.query(`
    SELECT \`id\`
    FROM \`admin_mutation_locks\`
    WHERE \`id\` = 1
    FOR UPDATE
  `);

    if (!Array.isArray(rows) || rows.length !== 1) {
      throw new InternalServerErrorException(
        'Administrative mutation lock is missing or invalid.',
      );
    }
  }
}
