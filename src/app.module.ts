import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import configuration from './config/configuration';
import { envValidationSchema } from './config/env.validators';
import { databaseConfig } from './config/database.config';

import { DatabaseModule } from './common/database/database.module';
import { SecurityModule } from './common/security/security.module';

import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { CurrentUserGuard } from './common/guards/current-user.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { PermissionsGuard } from './common/guards/permissions.guard';

import { AuthModule } from './auth/auth.module';
import { HealthModule } from './health/health.module';
import { PermissionsModule } from './permissions/permissions.module';
import { UsersModule } from './users/users.module';
import { CategoriesModule } from './categories/categories.module';
import { ProductsModule } from './products/products.module';
import { InventoryModule } from './inventory/inventory.module';
import { CartModule } from './cart/cart.module';
import { AttributesModule } from './attributes/attributes.module';
import { BrandsModule } from './brands/brands.module';
import { MediaModule } from './media/media.module';
import { SeoModule } from './seo/seo.module';

import { User } from './users/entities';
import { BulkOrderRequestsModule } from './bulk-order-requests/bulk-order-requests.module';
import { OrdersModule } from './orders/orders.module';
import { PaymentsModule } from './payments/payments.module';
import { ShippingModule } from './shipping/shipping.module';
import { DiscountsModule } from './discounts/discounts.module';

/**
 * Root application module.
 *
 * Composes the application's global infrastructure and feature modules.
 * It is the central registration point for configuration, database
 * connectivity, security, authentication, authorization, and domain APIs.
 *
 * Global request guards are registered through APP_GUARD. Nest applies
 * these guards across the application, allowing authentication and
 * authorization policies to be enforced consistently at the route level.
 *
 * Feature modules keep domain responsibilities isolated:
 *
 * - AuthModule: Authentication and identity-related operations.
 * - HealthModule: Application health and availability endpoints.
 * - PermissionsModule: Permission catalog and permission management.
 * - UsersModule: User management.
 * - CategoriesModule: Category administration and public category endpoints.
 * - ProductsModule: Product administration and public product endpoints.
 * - InventoryModule: Warehouse and inventory management.
 * - CartModule: Customer shopping cart management.
 * - AttributesModule: Attribute definitions and selectable attribute values.
 * - BrandsModule: Brand management and product-brand associations.
 * - MediaModule: Media-library management and uploaded file handling.
 * - SeoModule: Search engine optimization metadata and URL redirect management.
 *
 * Shared infrastructure is initialized centrally so feature modules can
 * consume consistent configuration, database, and security dependencies.
 */
@Module({
  imports: [
    /**
     * Loads and validates application configuration.
     *
     * Configuration is globally available through ConfigService.
     * The configuration factory maps environment variables into the
     * application's configuration structure, while the validation schema
     * rejects invalid or missing environment values during startup.
     *
     * Variable expansion allows environment values to reference other
     * environment variables where supported by the configuration setup.
     */
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      expandVariables: true,
      load: [configuration],
      validationSchema: envValidationSchema,
    }),

    /**
     * Initializes the application's primary TypeORM connection.
     *
     * Database connection options are created by the centralized
     * database configuration factory, keeping connection settings
     * consistent across the application.
     */
    TypeOrmModule.forRoot(databaseConfig()),

    /**
     * Registers the User repository in the root module's dependency
     * injection context.
     *
     * Feature modules should normally register their own repositories
     * through TypeOrmModule.forFeature().
     */
    TypeOrmModule.forFeature([User]),

    /**
     * Shared infrastructure modules.
     *
     * DatabaseModule and SecurityModule provide reusable application
     * infrastructure consumed by domain and authentication modules.
     */
    DatabaseModule,
    SecurityModule,

    /**
     * Authentication and application monitoring.
     */
    AuthModule,
    HealthModule,

    /**
     * Authorization and user-management features.
     *
     * PermissionsModule provides the permission definitions and related
     * authorization functionality used by the global PermissionsGuard.
     */
    PermissionsModule,
    UsersModule,

    /**
     * Catalog, inventory, and shopping-cart domain features.
     *
     * These modules provide the core functionality required to manage the
     * product catalog, its classification, product characteristics, brands,
     * physical inventory, customer shopping carts, bulk order requests,
     * regular customer orders, shipping methods, discount coupons, and
     * payment processing.
     *
     * CategoriesModule:
     * Manages the hierarchical category structure used to organize products.
     * Categories can be assigned to products and used for storefront
     * navigation and catalog filtering.
     *
     * ProductsModule:
     * Manages product records and their variants, including product
     * information, pricing, media associations, specifications, and
     * product-related operations.
     * Also exposes public storefront product queries and permission-protected
     * administrative product management endpoints.
     *
     * InventoryModule:
     * Manages warehouses, stock quantities, reserved quantities, and
     * inventory movements associated with product variants.
     * Provides the inventory infrastructure required to track stock
     * availability across active warehouses.
     *
     * CartModule:
     * Manages authenticated customers' shopping carts and cart items.
     * Provides endpoints for retrieving carts, adding product variants,
     * updating item quantities, removing items, and clearing carts.
     *
     * Cart quantities are validated against each variant's minimum order
     * quantity and quantity step. The online purchase limit is exposed
     * separately so customers can choose between an eligible online
     * purchase and submitting the entire cart item as a bulk order request.
     *
     * OrdersModule:
     * Manages regular online orders created from eligible customer cart items.
     * Each order stores snapshots of purchased product information, variant
     * details, prices, and the customer's delivery address.
     *
     * Online orders validate product availability and ordering constraints,
     * allocate available inventory across active warehouses, and reserve
     * the required stock within a single database transaction.
     *
     * Customers can retrieve their order history, view individual order
     * details, and cancel eligible pending orders.
     * Inventory reservations are released when an order is canceled.
     *
     * PaymentsModule:
     * Manages payment records and transaction histories associated with
     * regular customer orders.
     * Supports gateway-independent payment processing and internal manual
     * test payments, while keeping payment records independent of any
     * specific payment provider.
     *
     * Administrators with the required permissions can create and review
     * manual test payments, including approving or rejecting pending
     * payment attempts.
     *
     * Successful payment confirmation and the transition of the associated
     * order to the confirmed state are performed within a single database
     * transaction to maintain payment and order consistency.
     *
     * Failed payment attempts leave the order pending and preserve its
     * inventory reservations, allowing subsequent payment attempts.
     * Gateway-specific integrations can be added independently without
     * changing the core payment lifecycle.
     *
     * ShippingModule:
     * Manages shipping methods and their associated delivery costs.
     * Provides administrative operations for creating, retrieving,
     * updating, activating, deactivating, and removing shipping methods.
     *
     * Shipping methods are used during checkout to calculate delivery costs
     * and are associated with customer orders and their shipments.
     * Shipment records track delivery progress, including preparation,
     * shipment, delivery status, and tracking information.
     *
     * DiscountsModule:
     * Manages discount coupons and their eligibility rules.
     * Supports percentage-based and fixed-amount discounts, minimum order
     * requirements, maximum discount amounts, usage limits, and validity
     * periods.
     *
     * Coupons can optionally be restricted to selected products or
     * categories, allowing administrators to define targeted promotions.
     * Administrative coupon management operations are protected by
     * dedicated discount permissions.
     *
     * Coupon validation and discount calculation are performed on the
     * server to prevent customers from manipulating discount amounts.
     * Coupon usage is tracked against customer orders to enforce global
     * and per-customer usage limits.
     *
     * BulkOrderRequestsModule:
     * Manages customer requests for purchasing product quantities that
     * exceed the maximum online order limit of individual product variants.
     * Each request stores a snapshot of the requested product information,
     * variant details, quantities, and prices at the time of submission.
     *
     * Bulk order requests are created independently of regular orders and
     * do not reserve or deduct inventory upon submission.
     * All requested items are validated and persisted within a single
     * database transaction to prevent partial request creation.
     *
     * Supports payment evidence submissions by both customers and
     * administrators, including payment tracking numbers, receipt images,
     * and submission metadata.
     * Administrators can review payment evidence and confirm or reject
     * requests through the dedicated bulk order request lifecycle.
     *
     * AttributesModule:
     * Manages reusable product and variant attribute definitions and their
     * predefined selectable values.
     * Product-level attributes are used for specifications, while
     * variant-level attributes distinguish purchasable variants.
     *
     * BrandsModule:
     * Manages reusable brand records that can be assigned to multiple
     * products.
     * Provides administrative operations for creating, updating,
     * activating, deactivating, and deleting brands while protecting
     * existing product-brand relationships.
     */
    CategoriesModule,
    ProductsModule,
    InventoryModule,
    CartModule,
    OrdersModule,
    PaymentsModule,
    ShippingModule,
    DiscountsModule,
    BulkOrderRequestsModule,
    AttributesModule,
    BrandsModule,

    /**
     * Media-library and file-storage features.
     *
     * MediaModule:
     * Manages uploaded media records and their associated files.
     * Provides permission-protected administrative endpoints for listing,
     * retrieving, uploading, and deleting media assets.
     *
     * Uploaded files are stored locally under `public/static/media` and
     * exposed through the `/static/` URL prefix.
     * Media records can be associated with product images and brand logos.
     * Deletion is restricted while a media record is still referenced by
     * a product-media association or a brand logo.
     */
    MediaModule,

    /**
     * Search engine optimization and URL management.
     *
     * SeoModule:
     * Provides the SEO functionality shared by the administrative API and
     * public-facing storefront integration.
     *
     * Its responsibilities include managing SEO metadata associated with
     * supported content entities and maintaining URL redirect records.
     * SEO metadata can contain search-result titles and descriptions,
     * canonical URLs, Open Graph and Twitter Card information, indexing
     * directives, and structured-data overrides.
     *
     * Redirect management allows outdated storefront URLs to point to their
     * replacement locations using supported HTTP redirect status codes.
     *
     * Route-level access to administrative SEO operations is controlled by
     * the application's global authentication and authorization guards.
     */
    SeoModule,
  ],

  /**
   * Registers application-wide HTTP guards.
   *
   * Guards are evaluated in registration order:
   *
   * 1. JwtAuthGuard:
   *    Authenticates incoming requests and establishes the authenticated
   *    user context. Routes marked with the Public decorator may bypass
   *    authentication according to the guard implementation.
   *
   * 2. CurrentUserGuard:
   *    Resolves and validates the current authenticated user context
   *    required by subsequent authorization checks.
   *
   * 3. RolesGuard:
   *    Enforces route-level role restrictions when role metadata is present.
   *
   * 4. PermissionsGuard:
   *    Enforces route-level permission requirements using the application's
   *    permission metadata and the authenticated user's assigned permissions.
   */
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: CurrentUserGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PermissionsGuard,
    },
  ],
})
export class AppModule {}
