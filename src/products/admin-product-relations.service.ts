import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, QueryFailedError } from 'typeorm';

import { Product } from './entities/product.entity';
import { ProductRelation } from './entities/product-relation.entity';
import { ProductStatus } from './enums/product-status.enum';
import { CreateProductRelationDto } from './dto/create-product-relation.dto';
import { UpdateProductRelationDto } from './dto/update-product-relation.dto';
import { toAdminProductRelationResponse } from './admin-product-relation-response.mapper';

/**
 * Manages directed relationships between products in the admin API.
 *
 * The service supports listing, creating, updating, and soft-deleting
 * product relationships. It does not create reverse relationships.
 *
 * Only active, non-deleted products may be selected as relationship
 * targets. Existing relationships remain visible to administrators
 * even when their target product later becomes inactive.
 *
 * Database operations that modify relationships are executed inside
 * transactions. The database unique index remains the final protection
 * against duplicate source, target, and type combinations.
 *
 * @class AdminProductRelationsService
 */
@Injectable()
export class AdminProductRelationsService {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * Returns all outgoing relationships owned by the specified product.
   *
   * Relationships are grouped by type by the consumer and ordered by
   * their configured sort order within each type.
   *
   * Existing relationships whose target product is inactive are included
   * so administrators can inspect and remove outdated associations.
   *
   * @param productId Source product identifier.
   * @returns The source product identifier and its outgoing relationships.
   * @throws NotFoundException When the source product does not exist
   * or has been soft-deleted.
   */
  async findAll(productId: number) {
    return this.dataSource.transaction(async (manager) => {
      const productRepository = manager.getRepository(Product);
      const relationRepository = manager.getRepository(ProductRelation);

      const sourceProduct = await productRepository.findOne({
        where: { id: productId },
      });

      if (!sourceProduct) {
        throw new NotFoundException(
          `Product with ID ${productId} was not found.`,
        );
      }

      const relations = await relationRepository
        .createQueryBuilder('relation')
        .leftJoinAndSelect('relation.relatedProduct', 'relatedProduct')
        .where('relation.product_id = :productId', { productId })
        .orderBy('relation.type', 'ASC')
        .addOrderBy('relation.sortOrder', 'ASC')
        .addOrderBy('relation.id', 'ASC')
        .getMany();

      return {
        productId,
        items: relations.map(toAdminProductRelationResponse),
      };
    });
  }

  /**
   * Creates a directed relationship from the source product to a target.
   *
   * The target must be an active, non-deleted product. Self-relations
   * and duplicate active relationships are rejected.
   *
   * @param productId - Source product identifier.
   * @param dto - Relationship creation payload.
   * @returns Approved administrative relationship response.
   * @throws NotFoundException When either product does not exist.
   * @throws ConflictException When the target is the source product,
   * the target is inactive, or the relationship already exists.
   */
  async create(productId: number, dto: CreateProductRelationDto) {
    if (productId === dto.relatedProductId) {
      throw new ConflictException('A product cannot be related to itself.');
    }

    try {
      const relation = await this.dataSource.transaction(async (manager) => {
        const productRepository = manager.getRepository(Product);
        const relationRepository = manager.getRepository(ProductRelation);

        const sourceProduct = await productRepository.findOne({
          where: { id: productId },
        });

        if (!sourceProduct) {
          throw new NotFoundException(
            `Source product with ID ${productId} was not found.`,
          );
        }

        const targetProduct = await productRepository.findOne({
          where: {
            id: dto.relatedProductId,
            status: ProductStatus.ACTIVE,
          },
        });

        if (!targetProduct) {
          throw new NotFoundException(
            `Active target product with ID ${dto.relatedProductId} was not found.`,
          );
        }

        const existingRelation = await relationRepository
          .createQueryBuilder('relation')
          .withDeleted()
          .where('relation.product_id = :productId', { productId })
          .andWhere('relation.related_product_id = :relatedProductId', {
            relatedProductId: dto.relatedProductId,
          })
          .andWhere('relation.type = :type', { type: dto.type })
          .getOne();

        if (existingRelation && !existingRelation.deletedAt) {
          throw new ConflictException(
            'This product relationship already exists.',
          );
        }

        if (existingRelation) {
          await relationRepository.recover(existingRelation);

          existingRelation.sortOrder = dto.sortOrder ?? 0;
          existingRelation.product = sourceProduct;
          existingRelation.relatedProduct = targetProduct;

          return relationRepository.save(existingRelation);
        }

        const newRelation = relationRepository.create({
          product: sourceProduct,
          relatedProduct: targetProduct,
          type: dto.type,
          sortOrder: dto.sortOrder ?? 0,
        });

        return relationRepository.save(newRelation);
      });

      return toAdminProductRelationResponse(relation);
    } catch (error) {
      this.handleDuplicateKeyError(error);
      throw error;
    }
  }

  /**
   * Updates the type or display order of an outgoing relationship.
   *
   * The relationship is resolved by both its identifier and source
   * product identifier to prevent modifying another product's relationship.
   *
   * @param productId - Source product identifier.
   * @param relationId - Relationship identifier.
   * @param dto - Partial relationship update payload.
   * @returns Approved administrative relationship response.
   * @throws NotFoundException When the relationship does not exist
   * or does not belong to the specified source product.
   */
  async update(
    productId: number,
    relationId: number,
    dto: UpdateProductRelationDto,
  ) {
    try {
      const relation = await this.dataSource.transaction(async (manager) => {
        const relationRepository = manager.getRepository(ProductRelation);

        const existingRelation = await relationRepository.findOne({
          where: {
            id: relationId,
            product: { id: productId },
          },
          relations: {
            product: true,
            relatedProduct: true,
          },
        });

        if (!existingRelation) {
          throw new NotFoundException(
            `Product relationship with ID ${relationId} was not found.`,
          );
        }

        if (dto.type !== undefined) {
          existingRelation.type = dto.type;
        }

        if (dto.sortOrder !== undefined) {
          existingRelation.sortOrder = dto.sortOrder;
        }

        return relationRepository.save(existingRelation);
      });

      return toAdminProductRelationResponse(relation);
    } catch (error) {
      this.handleDuplicateKeyError(error);
      throw error;
    }
  }

  /**
   * Soft-deletes an outgoing relationship.
   *
   * The relationship must belong to the source product specified
   * in the route.
   *
   * @param productId Source product identifier.
   * @param relationId Relationship identifier.
   * @returns The deleted relationship identifier.
   * @throws NotFoundException When the relationship does not exist
   * or does not belong to the specified source product.
   */
  async remove(
    productId: number,
    relationId: number,
  ): Promise<{ id: number; deleted: true }> {
    return this.dataSource.transaction(async (manager) => {
      const relationRepository = manager.getRepository(ProductRelation);

      const relation = await relationRepository.findOne({
        where: {
          id: relationId,
          product: { id: productId },
        },
      });

      if (!relation) {
        throw new NotFoundException(
          `Product relationship with ID ${relationId} was not found.`,
        );
      }

      await relationRepository.softRemove(relation);

      return {
        id: relationId,
        deleted: true,
      };
    });
  }

  /**
   * Converts a database unique-key violation into a domain conflict error.
   *
   * The existing product_relations unique index protects the combination
   * of source product, target product, and relationship type. This handler
   * also covers concurrent requests that pass the initial duplicate check.
   *
   * @param error Error raised by the database driver.
   * @throws ConflictException When the error is a duplicate-key violation.
   */
  private handleDuplicateKeyError(error: unknown): void {
    if (!(error instanceof QueryFailedError)) {
      return;
    }

    const driverError = (
      error as QueryFailedError & {
        driverError?: { code?: string };
      }
    ).driverError;

    if (driverError?.code === 'ER_DUP_ENTRY') {
      throw new ConflictException('This product relationship already exists.');
    }
  }
}
