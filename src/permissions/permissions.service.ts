import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { TransactionService } from '../common/database/transaction.service';
import { User } from '../users/entities/user.entity';
import { UserRole } from '../users/enums/user-role.enum';

import { UserPermission } from './entities/user-permission.entity';
import { isPermissionCode, PermissionCode } from './permission-catalog';

@Injectable()
export class PermissionsService {
  constructor(
    @InjectRepository(UserPermission)
    private readonly userPermissionRepository: Repository<UserPermission>,

    @InjectRepository(User)
    private readonly userRepository: Repository<User>,

    private readonly transactionService: TransactionService,
  ) {}

  async getUserPermissions(userId: number): Promise<PermissionCode[]> {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      select: {
        id: true,
        role: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    if (user.role !== UserRole.STAFF) {
      return [];
    }

    const rows = await this.userPermissionRepository.find({
      where: { userId },
      order: { permissionCode: 'ASC' },
    });

    return rows.map((row) => row.permissionCode).filter(isPermissionCode);
  }

  async replaceUserPermissions(
    userId: number,
    permissionCodes: string[],
    grantedBy: number,
  ): Promise<PermissionCode[]> {
    this.validatePermissionCodes(permissionCodes);

    return this.transactionService.run(async (manager) => {
      const userRepository = manager.getRepository(User);
      const permissionRepository = manager.getRepository(UserPermission);

      const user = await userRepository.findOne({
        where: { id: userId },
        select: {
          id: true,
          role: true,
        },
        lock: {
          mode: 'pessimistic_write',
        },
      });

      if (!user) {
        throw new NotFoundException('User not found.');
      }

      if (user.role !== UserRole.STAFF) {
        throw new BadRequestException(
          'Permissions can only be assigned to STAFF users.',
        );
      }

      await permissionRepository.delete({ userId });

      if (permissionCodes.length > 0) {
        const rows = permissionCodes.map((permissionCode) =>
          permissionRepository.create({
            userId,
            permissionCode,
            grantedBy,
          }),
        );

        await permissionRepository.save(rows);
      }

      return permissionCodes as PermissionCode[];
    });
  }

  private validatePermissionCodes(codes: string[]): void {
    if (!Array.isArray(codes)) {
      throw new BadRequestException('permissionCodes must be an array.');
    }

    const uniqueCodes = new Set(codes);

    if (uniqueCodes.size !== codes.length) {
      throw new BadRequestException(
        'Duplicate permission codes are not allowed.',
      );
    }

    const invalidCodes = codes.filter((code) => !isPermissionCode(code));

    if (invalidCodes.length > 0) {
      throw new BadRequestException({
        message: 'Invalid permission codes.',
        invalidCodes,
      });
    }
  }
  async hasPermission(
    userId: number,
    permissionCode: PermissionCode,
  ): Promise<boolean> {
    return this.userPermissionRepository.exists({
      where: {
        userId,
        permissionCode,
      },
    });
  }
}
