import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';

import { ProductVariant } from '../products/entities/product-variant.entity';
import { ProductStatus } from '../products/enums/product-status.enum';
import { User } from '../users/entities/user.entity';

import { AddCartItemDto } from './dto/add-cart-item.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';
import { CartItem } from './entities/cart-item.entity';
import { Cart } from './entities/cart.entity';

/**
 * Handles persistent shopping cart operations for authenticated customers.
 *
 * Provides functionality for retrieving, creating, updating, and removing
 * cart items while validating product availability and ordering rules.
 *
 * @remarks
 * Cart quantities are allowed to exceed the online purchase limit.
 * The online limit is returned with each variant so the checkout flow can
 * offer the customer the online-purchase or bulk-request choice.
 *
 * Online purchase limits must be enforced during checkout, not in this
 * service. Product availability and minimum quantity rules are enforced here.
 */
@Injectable()
export class CartService {
  /**
   * Creates the CartService and injects its required dependencies.
   *
   * @param cartRepository Repository used for retrieving and creating carts.
   * @param dataSource TypeORM data source used for transactional operations.
   */
  constructor(
    @InjectRepository(Cart)
    private readonly cartRepository: Repository<Cart>,
    private readonly dataSource: DataSource,
  ) {}

  /**
   * Returns the authenticated user's cart and its current items.
   *
   * Loads the cart items together with their product variants and products.
   * If the user does not have a cart, a consistent empty-cart response is
   * returned without creating a new database record.
   *
   * @param userId Authenticated customer identifier.
   * @returns Cart details and calculated totals.
   */
  async findMyCart(userId: number) {
    const cart = await this.cartRepository.findOne({
      where: {
        user: { id: userId },
      },
      relations: {
        items: {
          variant: {
            product: true,
          },
        },
      },
    });

    if (!cart) {
      return this.buildEmptyCart();
    }

    return this.mapCart(cart);
  }

  /**
   * Adds a quantity of a product variant to the authenticated user's cart.
   *
   * Existing quantities are aggregated by variant. A pessimistic lock on
   * the cart row serializes concurrent modifications for the same cart.
   * The operation is executed inside a database transaction.
   *
   * @param userId Authenticated customer identifier.
   * @param dto Variant identifier and quantity to add.
   * @returns Updated cart.
   * @throws NotFoundException If the cart or selected variant is unavailable.
   * @throws BadRequestException If the requested quantity violates ordering rules.
   *
   * @remarks
   * The online purchase limit is intentionally not enforced here.
   * The current variant price is used when creating or updating the item.
   */
  async addItem(userId: number, dto: AddCartItemDto) {
    const cart = await this.getOrCreateCart(userId);

    await this.dataSource.transaction(async (manager) => {
      const cartRepository = manager.getRepository(Cart);
      const itemRepository = manager.getRepository(CartItem);
      const variantRepository = manager.getRepository(ProductVariant);

      const lockedCart = await cartRepository.findOne({
        where: { id: cart.id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!lockedCart) {
        throw new NotFoundException('Cart not found.');
      }

      const variant = await variantRepository.findOne({
        where: {
          id: dto.variantId,
          active: true,
          product: {
            status: ProductStatus.ACTIVE,
          },
        },
        relations: {
          product: true,
        },
      });

      if (!variant) {
        throw new NotFoundException(
          'The selected product variant is not available.',
        );
      }

      const existingItem = await itemRepository.findOne({
        where: {
          cart: { id: lockedCart.id },
          variant: { id: variant.id },
        },
        lock: { mode: 'pessimistic_write' },
      });

      const nextQuantity = (existingItem?.quantity ?? 0) + dto.quantity;

      this.validateQuantity(variant, nextQuantity);

      if (existingItem) {
        existingItem.quantity = nextQuantity;
        existingItem.unitPrice = variant.price;

        await itemRepository.save(existingItem);
      } else {
        const item = itemRepository.create({
          cart: lockedCart,
          variant,
          quantity: nextQuantity,
          unitPrice: variant.price,
        });

        await itemRepository.save(item);
      }
    });

    return this.findMyCart(userId);
  }

  /**
   * Replaces the quantity of an existing cart item.
   *
   * The item must belong to the authenticated user's cart.
   * Its associated product and variant must remain available.
   * The update is executed inside a database transaction.
   *
   * @param userId Authenticated customer identifier.
   * @param itemId Cart item identifier.
   * @param dto New total quantity.
   * @returns Updated cart.
   * @throws NotFoundException If the requested cart item does not exist.
   * @throws BadRequestException If the product is unavailable or
   * the requested quantity violates ordering rules.
   *
   * @remarks
   * The quantity provided by the DTO replaces the existing quantity.
   * It is not added to the previous quantity.
   */
  async updateItem(userId: number, itemId: number, dto: UpdateCartItemDto) {
    const cart = await this.getOrCreateCart(userId);

    await this.dataSource.transaction(async (manager) => {
      const itemRepository = manager.getRepository(CartItem);

      const item = await itemRepository
        .createQueryBuilder('item')
        .innerJoin('item.cart', 'cart')
        .innerJoinAndSelect('item.variant', 'variant')
        .innerJoinAndSelect('variant.product', 'product')
        .where('item.id = :itemId', { itemId })
        .andWhere('cart.id = :cartId', { cartId: cart.id })
        .setLock('pessimistic_write')
        .getOne();

      if (!item) {
        throw new NotFoundException('Cart item not found.');
      }

      if (
        !item.variant.active ||
        item.variant.product.status !== ProductStatus.ACTIVE
      ) {
        throw new BadRequestException(
          'This product variant is no longer available.',
        );
      }

      this.validateQuantity(item.variant, dto.quantity);

      item.quantity = dto.quantity;
      item.unitPrice = item.variant.price;

      await itemRepository.save(item);
    });

    return this.findMyCart(userId);
  }

  /**
   * Removes one item from the authenticated user's cart.
   *
   * The deletion query checks both the item identifier and cart identifier
   * to prevent customers from removing items belonging to other users.
   *
   * @param userId Authenticated customer identifier.
   * @param itemId Cart item identifier.
   * @returns Updated cart.
   * @throws NotFoundException If the requested item does not exist
   * in the authenticated user's cart.
   */
  async removeItem(userId: number, itemId: number) {
    const cart = await this.getOrCreateCart(userId);

    const result = await this.dataSource
      .getRepository(CartItem)
      .createQueryBuilder()
      .delete()
      .where('id = :itemId', { itemId })
      .andWhere('cart_id = :cartId', { cartId: cart.id })
      .execute();

    if (!result.affected) {
      throw new NotFoundException('Cart item not found.');
    }

    return this.findMyCart(userId);
  }

  /**
   * Removes all items from the authenticated user's cart.
   *
   * The cart itself is preserved so the customer can continue shopping
   * without creating another cart.
   *
   * @param userId Authenticated customer identifier.
   * @returns Empty cart response.
   *
   * @remarks
   * The cart row is locked inside a transaction to coordinate this
   * operation with other cart modifications that use the same lock.
   * If no cart exists, an empty response is returned without creating one.
   */
  async clearCart(userId: number) {
    return this.dataSource.transaction(async (manager) => {
      const cartRepository = manager.getRepository(Cart);
      const itemRepository = manager.getRepository(CartItem);

      const cart = await cartRepository.findOne({
        where: {
          user: { id: userId },
        },
        lock: {
          mode: 'pessimistic_write',
        },
      });

      if (!cart) {
        return this.buildEmptyCart();
      }

      await itemRepository
        .createQueryBuilder()
        .delete()
        .where('cart_id = :cartId', { cartId: cart.id })
        .execute();

      return this.buildEmptyCart(cart.id);
    });
  }

  /**
   * Finds the user's cart or creates one when it does not exist.
   *
   * A unique constraint on carts.user_id protects against duplicate carts.
   * If concurrent requests attempt creation, the second request reloads
   * the cart created by the first request.
   *
   * @param userId Authenticated customer identifier.
   * @returns Existing or newly created cart.
   * @throws Error If cart creation fails and no concurrently created
   * cart can be found.
   */
  private async getOrCreateCart(userId: number): Promise<Cart> {
    let cart = await this.cartRepository.findOne({
      where: {
        user: { id: userId },
      },
    });

    if (cart) {
      return cart;
    }

    try {
      cart = await this.cartRepository.save(
        this.cartRepository.create({
          user: { id: userId } as User,
        }),
      );
    } catch (error) {
      cart = await this.cartRepository.findOne({
        where: {
          user: { id: userId },
        },
      });

      if (!cart) {
        throw error;
      }
    }

    return cart;
  }

  /**
   * Validates a requested quantity against the variant's ordering rules.
   *
   * Checks that the requested quantity is an integer, satisfies the
   * minimum order quantity, and follows the configured quantity step.
   *
   * @param variant Product variant being ordered.
   * @param quantity Requested total quantity.
   * @returns Nothing if the quantity is valid.
   * @throws BadRequestException If the quantity violates ordering rules.
   *
   * @remarks
   * The online purchase limit is intentionally not enforced here.
   */
  private validateQuantity(variant: ProductVariant, quantity: number): void {
    const minimum = variant.minOrderQuantity;
    const step = variant.orderQuantityStep;

    if (!Number.isInteger(quantity) || quantity < minimum) {
      throw new BadRequestException(
        `Minimum order quantity for this variant is ${minimum}.`,
      );
    }

    if ((quantity - minimum) % step !== 0) {
      throw new BadRequestException(
        `Order quantity must increase in steps of ${step}.`,
      );
    }
  }

  /**
   * Converts a persisted cart into the public API response.
   *
   * Maps each cart item to its product and variant details and calculates
   * item totals and cart summary values.
   *
   * @param cart Cart with its item, variant, and product relations loaded.
   * @returns Cart response with item and summary information.
   *
   * @remarks
   * The current variant price is used instead of the stored cart item price.
   * Monetary values are currently returned as JavaScript numbers.
   */
  private mapCart(cart: Cart) {
    const items = (cart.items ?? []).map((item) => {
      const variant = item.variant;
      const product = variant.product;
      const unitPrice = Number(variant.price);

      return {
        id: item.id,
        quantity: item.quantity,
        unitPrice,
        totalPrice: unitPrice * item.quantity,
        variant: {
          id: variant.id,
          sku: variant.sku,
          price: unitPrice,
          active: variant.active,
          minOrderQuantity: variant.minOrderQuantity,
          orderQuantityStep: variant.orderQuantityStep,
          maxOnlineOrderQuantity: variant.maxOnlineOrderQuantity,
          product: {
            id: product.id,
            name: product.name,
            slug: product.slug,
          },
        },
      };
    });

    return {
      id: cart.id,
      items,
      summary: {
        totalItems: items.length,
        totalQuantity: items.reduce((total, item) => total + item.quantity, 0),
        subtotal: items.reduce((total, item) => total + item.totalPrice, 0),
      },
    };
  }

  /**
   * Builds a consistent empty-cart response.
   *
   * This method is used when a customer does not have a persisted cart
   * or when an existing cart contains no items.
   *
   * @param cartId Optional existing cart identifier.
   * @returns Empty cart response with zeroed summary values.
   */
  private buildEmptyCart(cartId: number | null = null) {
    return {
      id: cartId,
      items: [],
      summary: {
        totalItems: 0,
        totalQuantity: 0,
        subtotal: 0,
      },
    };
  }
}
