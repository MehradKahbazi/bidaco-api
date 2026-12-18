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
import {
  ShippingMethodResponse,
  toShippingMethodResponse,
} from './shipping-method-response.mapper';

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
   * @returns Approved shipping method response records.
   */
  async findAll(): Promise<ShippingMethodResponse[]> {
    const methods = await this.shippingMethodRepository.find({
      order: { id: 'ASC' },
    });

    return methods.map(toShippingMethodResponse);
  }

  /**
   * Retrieves one shipping method by identifier.
   *
   * @param id - Shipping method identifier.
   * @returns Approved shipping method response.
   * @throws NotFoundException When the method does not exist.
   */
  async findOne(id: number): Promise<ShippingMethodResponse> {
    const method = await this.shippingMethodRepository.findOne({
      where: { id },
    });

    if (!method) {
      throw new NotFoundException('Shipping method was not found.');
    }

    return toShippingMethodResponse(method);
  }

  /**
   * Creates a new shipping method.
   *
   * @param dto - Shipping method creation data.
   * @returns Approved shipping method response.
   */
  async create(dto: CreateShippingMethodDto): Promise<ShippingMethodResponse> {
    const method = this.shippingMethodRepository.create({
      name: dto.name.trim(),
      price: dto.price,
      active: dto.active ?? true,
    });

    const savedMethod = await this.shippingMethodRepository.save(method);

    return toShippingMethodResponse(savedMethod);
  }

  /**
   * Updates an existing shipping method.
   *
   * @param id - Shipping method identifier.
   * @param dto - Fields to update.
   * @returns Approved shipping method response.
   * @throws NotFoundException When the method does not exist.
   */
  async update(
    id: number,
    dto: UpdateShippingMethodDto,
  ): Promise<ShippingMethodResponse> {
    const method = await this.shippingMethodRepository.findOne({
      where: { id },
    });

    if (!method) {
      throw new NotFoundException('Shipping method was not found.');
    }

    if (dto.name !== undefined) {
      method.name = dto.name.trim();
    }

    if (dto.price !== undefined) {
      method.price = dto.price;
    }

    if (dto.active !== undefined) {
      method.active = dto.active;
    }

    const savedMethod = await this.shippingMethodRepository.save(method);

    return toShippingMethodResponse(savedMethod);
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
