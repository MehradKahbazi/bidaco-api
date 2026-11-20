import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';

import { AdminProductsController } from './admin-products.controller';
import { AdminProductsService } from './admin-products.service';

import { AdminProductRelationsController } from './admin-product-relations.controller';
import { AdminProductRelationsService } from './admin-product-relations.service';

import { AdminProductBundlesController } from './admin-product-bundles.controller';
import { AdminProductBundlesService } from './admin-product-bundles.service';

import { AdminProductsCreateService } from './admin-products/admin-products-create.service';
import { AdminProductsQueryService } from './admin-products/admin-products-query.service';
import { AdminProductsUpdateService } from './admin-products/admin-products-update.service';

import {
  Product,
  ProductVariant,
  ProductPriceHistory,
  ProductSpecification,
  ProductRelation,
  ProductBundle,
  ProductBundleItem,
} from './entities';

import { Category } from '../categories/entities/category.entity';
import { Brand } from '../brands/entities/brand.entity';

import { Attribute } from '../attributes/entities/attribute.entity';
import { AttributeValue } from '../attributes/entities/attribute-value.entity';
import { VariantAttributeValue } from '../attributes/entities/variant-attribute-value.entity';

import { InventoryStock } from '../inventory/entities/inventory-stock.entity';
import { InventoryMovement } from '../inventory/entities/inventory-movement.entity';
import { Warehouse } from '../inventory/entities/warehouse.entity';

import { Media } from '../media/entities/media.entity';
import { ProductMedia } from '../media/entities/product-media.entity';

/**
 * Registers public and administrative product APIs.
 *
 * The public product API remains separate from administrative operations.
 * Administrative product creation, querying, and updating are delegated
 * to focused services.
 *
 * Product relationship management supports directed relationships.
 * Fixed bundle management is registered as a separate administrative
 * feature with its own controller and service.
 *
 * Bundle inventory availability is calculated from existing inventory
 * stock records and active warehouses. No duplicate bundle stock balance
 * is persisted.
 *
 * @class ProductsModule
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Product,
      ProductVariant,
      ProductPriceHistory,
      ProductSpecification,
      ProductRelation,
      ProductBundle,
      ProductBundleItem,

      Category,
      Brand,

      Attribute,
      AttributeValue,
      VariantAttributeValue,

      InventoryStock,
      InventoryMovement,
      Warehouse,

      Media,
      ProductMedia,
    ]),
  ],
  controllers: [
    ProductsController,
    AdminProductsController,
    AdminProductRelationsController,
    AdminProductBundlesController,
  ],
  providers: [
    ProductsService,

    AdminProductsService,
    AdminProductsCreateService,
    AdminProductsQueryService,
    AdminProductsUpdateService,

    AdminProductRelationsService,
    AdminProductBundlesService,
  ],
  exports: [ProductsService],
})
export class ProductsModule {}
