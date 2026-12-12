import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { BulkOrderRequest } from '../bulk-order-requests/entities/bulk-order-request.entity';

import { OrderShipment } from './entities/order-shipment.entity';
import { ShippingMethod } from './entities/shipping-method.entity';
import { CreateShippingMethodDto } from './dto/create-shipping-method.dto';
import { UpdateShippingMethodDto } from './dto/update-shipping-method.dto';

/**
 * Handles administrative shipping method management.
 *
 * Shipping methods referenced by existing shipments or bulk order requests
 * cannot be deleted and should instead be deactivated.
 */
@Injectable()
export class AdminShippingMethodsService {
  constructor(
    @InjectRepository(ShippingMethod)
    private readonly shippingMethodRepository: Repository<ShippingMethod>,

    @InjectRepository(OrderShipment)
    private readonly shipmentRepository: Repository<OrderShipment>,

    @InjectRepository(BulkOrderRequest)
    private readonly bulkOrderRequestRepository: Repository<BulkOrderRequest>,
  ) {}

  /**
   * Retrieves all shipping methods, including inactive methods.
   *
   * @returns Shipping methods ordered by identifier.
   */
  async findAll(): Promise<ShippingMethod[]> {
    return this.shippingMethodRepository.find({
      order: { id: 'ASC' },
    });
  }

  /**
   * Retrieves one shipping method by identifier.
   *
   * @param id - Shipping method identifier.
   * @returns The requested shipping method.
   * @throws NotFoundException When the method does not exist.
   */
  async findOne(id: number): Promise<ShippingMethod> {
    const method = await this.shippingMethodRepository.findOne({
      where: { id },
    });

    if (!method) {
      throw new NotFoundException('Shipping method was not found.');
    }

    return method;
  }

  /**
   * Creates a new shipping method.
   *
   * @param dto - Shipping method creation data.
   * @returns The created shipping method.
   */
  async create(dto: CreateShippingMethodDto): Promise<ShippingMethod> {
    const method = this.shippingMethodRepository.create({
      name: dto.name.trim(),
      price: dto.price,
      active: dto.active ?? true,
    });

    return this.shippingMethodRepository.save(method);
  }

  /**
   * Updates an existing shipping method.
   *
   * @param id - Shipping method identifier.
   * @param dto - Fields to update.
   * @returns The updated shipping method.
   * @throws NotFoundException When the method does not exist.
   */
  async update(
    id: number,
    dto: UpdateShippingMethodDto,
  ): Promise<ShippingMethod> {
    const method = await this.findOne(id);

    if (dto.name !== undefined) {
      method.name = dto.name.trim();
    }

    if (dto.price !== undefined) {
      method.price = dto.price;
    }

    if (dto.active !== undefined) {
      method.active = dto.active;
    }

    return this.shippingMethodRepository.save(method);
  }

  /**
   * Soft-deletes a shipping method only when no historical records reference it.
   *
   * Both active and soft-deleted shipments and bulk order requests are
   * considered because their database relations remain in place.
   *
   * @param id - Shipping method identifier.
   * @returns Deletion confirmation.
   * @throws NotFoundException When the method does not exist.
   * @throws ConflictException When shipments or bulk requests reference it.
   */
  async remove(id: number): Promise<{ id: number; deleted: boolean }> {
    await this.findOne(id);

    const [shipmentCount, bulkRequestCount] = await Promise.all([
      this.shipmentRepository.count({
        where: {
          shippingMethod: { id },
        },
        withDeleted: true,
      }),
      this.bulkOrderRequestRepository.count({
        where: {
          shippingMethodId: id,
        },
        withDeleted: true,
      }),
    ]);

    if (shipmentCount > 0 || bulkRequestCount > 0) {
      throw new ConflictException(
        'This shipping method is referenced by existing shipments or bulk order requests. Deactivate it instead.',
      );
    }

    await this.shippingMethodRepository.softDelete(id);

    return {
      id,
      deleted: true,
    };
  }
}
