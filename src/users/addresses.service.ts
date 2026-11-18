import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { TransactionService } from '../common/database/transaction.service';

import { Address } from './entities/address.entity';
import { User } from './entities/user.entity';

import { CreateAddressDto } from './dto/create-address.dto';
import { UpdateAddressDto } from './dto/update-address.dto';

/**
 * Provides business logic for managing the authenticated user's saved addresses.
 *
 * @remarks
 * Address ownership is always determined by the authenticated user's ID.
 * A user cannot retrieve, update, delete, or change the default status of
 * another user's address.
 *
 * Operations that affect the default-address invariant are executed inside
 * database transactions and acquire a pessimistic write lock on the user row.
 *
 * The service maintains the following rules:
 * - A user can have at most one default address.
 * - The first address created for a user becomes the default automatically.
 * - Creating another address with `isDefault: true` replaces the current default.
 * - Deleting the default address promotes the oldest remaining address.
 *
 * @see Address
 * @see User
 * @see TransactionService
 * @see CreateAddressDto
 * @see UpdateAddressDto
 */
@Injectable()
export class AddressesService {
  /**
   * Creates an instance of AddressesService.
   *
   * @param addressRepository - Repository used for address read operations.
   * @param transactionService - Service responsible for transactional operations.
   */
  constructor(
    @InjectRepository(Address)
    private readonly addressRepository: Repository<Address>,

    private readonly transactionService: TransactionService,
  ) {}

  /**
   * Retrieves all saved addresses belonging to a user.
   *
   * @remarks
   * The default address is returned first.
   * Remaining addresses are ordered by creation date, oldest first.
   *
   * Only address-related fields are returned. The associated User entity
   * is intentionally excluded from the response.
   *
   * @param userId - ID of the authenticated user.
   *
   * @returns An array of the user's saved addresses.
   *
   * @example
   * await addressesService.findAllForUser(12);
   */
  async findAllForUser(userId: number) {
    const addresses = await this.addressRepository.find({
      where: {
        user: {
          id: userId,
        },
      },
      order: {
        isDefault: 'DESC',
        createdAt: 'ASC',
      },
    });

    return addresses.map((address) => this.serializeAddress(address));
  }

  /**
   * Creates a saved address for the authenticated user.
   *
   * @remarks
   * The operation is executed inside a database transaction.
   *
   * The user row is locked before checking existing addresses. This ensures
   * that concurrent address creation requests cannot independently decide
   * that they are creating the user's first default address.
   *
   * The first address is automatically marked as default, even when
   * `dto.isDefault` is explicitly `false`.
   *
   * If the user already has addresses and `dto.isDefault` is `true`,
   * the previous default address is unset before the new address is saved.
   *
   * @param userId - ID of the authenticated user.
   * @param dto - Address creation data.
   *
   * @returns The newly created address.
   *
   * @throws NotFoundException If the authenticated user no longer exists.
   *
   * @example
   * await addressesService.createForUser(12, {
   *   receiverName: 'Mehrad Kahbazi',
   *   mobile: '09123456789',
   *   province: 'تهران',
   *   city: 'تهران',
   *   postalCode: '1234567890',
   *   address: 'خیابان ولیعصر',
   * });
   */
  async createForUser(userId: number, dto: CreateAddressDto) {
    return this.transactionService.run(async (manager) => {
      const users = manager.getRepository(User);
      const addresses = manager.getRepository(Address);

      const user = await users.findOne({
        where: {
          id: userId,
        },
        lock: {
          mode: 'pessimistic_write',
        },
      });

      if (!user) {
        throw new NotFoundException('User not found.');
      }

      const existingAddresses = await addresses.find({
        where: {
          user: {
            id: userId,
          },
        },
        order: {
          createdAt: 'ASC',
        },
      });

      const shouldBeDefault =
        existingAddresses.length === 0 || dto.isDefault === true;

      if (shouldBeDefault) {
        await addresses.update(
          {
            user: {
              id: userId,
            },
            isDefault: true,
          },
          {
            isDefault: false,
          },
        );
      }

      const address = addresses.create({
        title: dto.title ?? null,
        receiverName: dto.receiverName,
        mobile: dto.mobile,
        province: dto.province,
        city: dto.city,
        postalCode: dto.postalCode,
        address: dto.address,
        isDefault: shouldBeDefault,
        user,
      });

      const savedAddress = await addresses.save(address);

      return this.serializeAddress(savedAddress);
    });
  }

  /**
   * Updates an existing address owned by the authenticated user.
   *
   * @remarks
   * The address lookup is scoped by both address ID and user ID.
   * Properties omitted from the DTO remain unchanged.
   *
   * The `isDefault` property is not accepted here. Default-address changes
   * must use the dedicated `setDefaultForUser` operation.
   *
   * @param userId - ID of the authenticated user.
   * @param addressId - ID of the address to update.
   * @param dto - Partial address update data.
   *
   * @returns The updated address.
   *
   * @throws NotFoundException If the address does not exist or belongs to another user.
   *
   * @example
   * await addressesService.updateForUser(12, 5, {
   *   city: 'کرج',
   * });
   */
  async updateForUser(
    userId: number,
    addressId: number,
    dto: UpdateAddressDto,
  ) {
    const address = await this.addressRepository.findOne({
      where: {
        id: addressId,
        user: {
          id: userId,
        },
      },
    });

    if (!address) {
      throw new NotFoundException('Address not found.');
    }

    if (dto.title !== undefined) {
      address.title = dto.title;
    }

    if (dto.receiverName !== undefined) {
      address.receiverName = dto.receiverName;
    }

    if (dto.mobile !== undefined) {
      address.mobile = dto.mobile;
    }

    if (dto.province !== undefined) {
      address.province = dto.province;
    }

    if (dto.city !== undefined) {
      address.city = dto.city;
    }

    if (dto.postalCode !== undefined) {
      address.postalCode = dto.postalCode;
    }

    if (dto.address !== undefined) {
      address.address = dto.address;
    }

    const savedAddress = await this.addressRepository.save(address);

    return this.serializeAddress(savedAddress);
  }

  /**
   * Deletes an address owned by the authenticated user.
   *
   * @remarks
   * The operation is executed inside a database transaction.
   *
   * The user row is locked before the address is loaded and deleted.
   * If the deleted address was the default address, the oldest remaining
   * address is automatically promoted to default.
   *
   * If no addresses remain, the user has no default address.
   *
   * @param userId - ID of the authenticated user.
   * @param addressId - ID of the address to delete.
   *
   * @returns An object confirming the deletion.
   *
   * @throws NotFoundException If the address does not exist or belongs to another user.
   *
   * @example
   * await addressesService.deleteForUser(12, 5);
   */
  async deleteForUser(userId: number, addressId: number) {
    return this.transactionService.run(async (manager) => {
      const users = manager.getRepository(User);
      const addresses = manager.getRepository(Address);

      const user = await users.findOne({
        where: {
          id: userId,
        },
        lock: {
          mode: 'pessimistic_write',
        },
      });

      if (!user) {
        throw new NotFoundException('User not found.');
      }

      const address = await addresses.findOne({
        where: {
          id: addressId,
          user: {
            id: userId,
          },
        },
      });

      if (!address) {
        throw new NotFoundException('Address not found.');
      }

      const wasDefault = address.isDefault;

      await addresses.softRemove(address);

      if (wasDefault) {
        const nextDefaultAddress = await addresses.findOne({
          where: {
            user: {
              id: userId,
            },
          },
          order: {
            createdAt: 'ASC',
          },
        });

        if (nextDefaultAddress) {
          nextDefaultAddress.isDefault = true;
          await addresses.save(nextDefaultAddress);
        }
      }

      return {
        id: addressId,
        deleted: true,
      };
    });
  }

  /**
   * Marks an address as the default address for the authenticated user.
   *
   * @remarks
   * The operation is executed inside a database transaction.
   *
   * The user row is locked before the target address is loaded.
   * All existing default flags are cleared before the requested address
   * is marked as default.
   *
   * @param userId - ID of the authenticated user.
   * @param addressId - ID of the address to make default.
   *
   * @returns The updated default address.
   *
   * @throws NotFoundException If the address does not exist or belongs to another user.
   *
   * @example
   * await addressesService.setDefaultForUser(12, 5);
   */
  async setDefaultForUser(userId: number, addressId: number) {
    return this.transactionService.run(async (manager) => {
      const users = manager.getRepository(User);
      const addresses = manager.getRepository(Address);

      const user = await users.findOne({
        where: {
          id: userId,
        },
        lock: {
          mode: 'pessimistic_write',
        },
      });

      if (!user) {
        throw new NotFoundException('User not found.');
      }

      const address = await addresses.findOne({
        where: {
          id: addressId,
          user: {
            id: userId,
          },
        },
      });

      if (!address) {
        throw new NotFoundException('Address not found.');
      }

      await addresses.update(
        {
          user: {
            id: userId,
          },
          isDefault: true,
        },
        {
          isDefault: false,
        },
      );

      address.isDefault = true;

      const savedAddress = await addresses.save(address);

      return this.serializeAddress(savedAddress);
    });
  }

  /**
   * Converts an Address entity into the public API response representation.
   *
   * @remarks
   * The User relation and internal persistence fields such as `deletedAt`
   * are intentionally excluded.
   *
   * @param address - Address entity to serialize.
   *
   * @returns A plain object containing public address properties.
   *
   * @internal
   */
  private serializeAddress(address: Address) {
    return {
      id: address.id,
      title: address.title,
      receiverName: address.receiverName,
      mobile: address.mobile,
      province: address.province,
      city: address.city,
      postalCode: address.postalCode,
      address: address.address,
      isDefault: address.isDefault,
      createdAt: address.createdAt,
      updatedAt: address.updatedAt,
    };
  }
}
