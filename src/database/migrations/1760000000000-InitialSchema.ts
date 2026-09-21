import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Creates the initial relational schema for the commerce application.
 */
export class InitialSchema1760000000000 implements MigrationInterface {
  name = 'InitialSchema1760000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`SET FOREIGN_KEY_CHECKS = 0`);

    await queryRunner.query(
      `CREATE TABLE \`users\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`mobile\` varchar(30) NULL,
    \`email\` varchar(255) NULL,

    \`role\` enum('CUSTOMER','ADMIN','STAFF') NOT NULL DEFAULT 'CUSTOMER',
    \`status\` enum('ACTIVE','BLOCKED') NOT NULL DEFAULT 'ACTIVE',

    \`first_name\` varchar(100) NULL,
    \`last_name\` varchar(100) NULL,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_users_mobile\` (\`mobile\`),
    UNIQUE KEY \`uq_users_email\` (\`email\`),

    KEY \`idx_users_status\` (\`status\`)
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`auth_accounts\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`user_id\` int NOT NULL,

    \`provider\` enum('PASSWORD','GOOGLE') NOT NULL,

    \`provider_account_id\` varchar(255) NULL,

    \`password_hash\` varchar(255) NULL,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_auth_accounts_user_provider\`
      (\`user_id\`, \`provider\`),

    UNIQUE KEY \`uq_auth_accounts_provider_account\`
      (\`provider\`, \`provider_account_id\`),

    KEY \`idx_auth_accounts_user\`
      (\`user_id\`),

    CONSTRAINT \`fk_auth_accounts_user\`
      FOREIGN KEY (\`user_id\`)
      REFERENCES \`users\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`addresses\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`user_id\` int NOT NULL,
    \`title\` varchar(100) NULL,
    \`receiver_name\` varchar(200) NOT NULL,
    \`mobile\` varchar(30) NOT NULL,
    \`province\` varchar(100) NOT NULL,
    \`city\` varchar(100) NOT NULL,
    \`postal_code\` varchar(30) NOT NULL,
    \`address\` text NOT NULL,
    \`is_default\` tinyint NOT NULL DEFAULT 0,

    PRIMARY KEY (\`id\`),

    KEY \`idx_addresses_user\` (\`user_id\`),
    KEY \`idx_addresses_user_default\` (\`user_id\`, \`is_default\`),

    CONSTRAINT \`fk_addresses_user\`
      FOREIGN KEY (\`user_id\`)
      REFERENCES \`users\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`otp_requests\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime(0) NULL,

    \`mobile\` varchar(30) NOT NULL,
    \`purpose\` enum('LOGIN','REGISTER') NOT NULL,
    \`code_hash\` varchar(255) NOT NULL,
    \`expires_at\` datetime(6) NOT NULL,
    \`attempts\` int NOT NULL DEFAULT 0,
    \`used_at\` datetime(6) NULL,

    PRIMARY KEY (\`id\`),

    KEY \`idx_otp_mobile_created\`
      (\`mobile\`, \`created_at\`),

    KEY \`idx_otp_mobile_purpose_expires\`
      (\`mobile\`, \`purpose\`, \`expires_at\`)
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`brands\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`name\` varchar(200) NOT NULL,
    \`slug\` varchar(220) NOT NULL,
    \`description\` text NULL,
    \`logo\` varchar(500) NULL,
    \`active\` tinyint NOT NULL DEFAULT 1,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_brands_slug\` (\`slug\`),
    KEY \`idx_brands_active\` (\`active\`)
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`attributes\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`name\` varchar(150) NOT NULL,
    \`slug\` varchar(170) NOT NULL,
    \`type\` enum('TEXT','NUMBER','BOOLEAN','COLOR','SELECT','MULTI_SELECT') NOT NULL,
    \`scope\` enum('PRODUCT','VARIANT') NOT NULL,
    \`unit\` varchar(50) NULL,
    \`filterable\` tinyint NOT NULL DEFAULT 0,
    \`searchable\` tinyint NOT NULL DEFAULT 0,
    \`sort_order\` int NOT NULL DEFAULT 0,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_attributes_slug\` (\`slug\`)
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`media\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`path\` varchar(1000) NOT NULL,
    \`mime_type\` varchar(100) NULL,
    \`width\` int NULL,
    \`height\` int NULL,
    \`size\` bigint NULL,

    PRIMARY KEY (\`id\`)
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`product_bundles\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`name\` varchar(250) NOT NULL,
    \`slug\` varchar(270) NOT NULL,
    \`description\` text NULL,
    \`type\` enum('FIXED','MIXED') NOT NULL,
    \`price\` decimal(15,0) NOT NULL,
    \`active\` tinyint NOT NULL DEFAULT 1,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_product_bundles_slug\` (\`slug\`),

    CONSTRAINT \`chk_product_bundles_price_nonnegative\`
      CHECK (\`price\` >= 0)
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`warehouses\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`name\` varchar(150) NOT NULL,
    \`code\` varchar(50) NOT NULL,
    \`active\` tinyint NOT NULL DEFAULT 1,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_warehouses_code\` (\`code\`)
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`shipping_methods\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`name\` varchar(150) NOT NULL,
    \`price\` decimal(15,0) NOT NULL,
    \`active\` tinyint NOT NULL DEFAULT 1,

    PRIMARY KEY (\`id\`),

    CONSTRAINT \`chk_shipping_methods_price_nonnegative\`
      CHECK (\`price\` >= 0)
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`coupons\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`code\` varchar(80) NOT NULL,
    \`type\` enum('PERCENTAGE','FIXED') NOT NULL,
    \`value\` decimal(15,0) NOT NULL,
    \`min_order_amount\` decimal(15,0) NULL,
    \`max_discount_amount\` decimal(15,0) NULL,
    \`usage_limit\` int NULL,
    \`used_count\` int NOT NULL DEFAULT 0,
    \`per_user_limit\` int NULL,
    \`starts_at\` datetime(6) NULL,
    \`expires_at\` datetime(6) NULL,
    \`active\` tinyint NOT NULL DEFAULT 1,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_coupons_code\` (\`code\`),

    CONSTRAINT \`chk_coupons_value_valid\`
      CHECK (
        (\`type\` = 'PERCENTAGE' AND \`value\` > 0 AND \`value\` <= 100)
        OR
        (\`type\` = 'FIXED' AND \`value\` > 0)
      ),

    CONSTRAINT \`chk_coupons_min_order_nonnegative\`
      CHECK (
        \`min_order_amount\` IS NULL
        OR \`min_order_amount\` >= 0
      ),

    CONSTRAINT \`chk_coupons_max_discount_nonnegative\`
      CHECK (
        \`max_discount_amount\` IS NULL
        OR \`max_discount_amount\` >= 0
      ),

    CONSTRAINT \`chk_coupons_usage_limit_positive\`
      CHECK (
        \`usage_limit\` IS NULL
        OR \`usage_limit\` > 0
      ),

    CONSTRAINT \`chk_coupons_used_count_nonnegative\`
      CHECK (\`used_count\` >= 0),

    CONSTRAINT \`chk_coupons_used_lte_limit\`
      CHECK (
        \`usage_limit\` IS NULL
        OR \`used_count\` <= \`usage_limit\`
      ),

    CONSTRAINT \`chk_coupons_per_user_limit_positive\`
      CHECK (
        \`per_user_limit\` IS NULL
        OR \`per_user_limit\` > 0
      ),

    CONSTRAINT \`chk_coupons_date_range\`
      CHECK (
        \`starts_at\` IS NULL
        OR \`expires_at\` IS NULL
        OR \`starts_at\` <= \`expires_at\`
      )
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`catalog_items\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`catalog_id\` int NOT NULL,
    \`product_id\` int NOT NULL,
    \`variant_id\` int NULL,
    \`sort_order\` int NOT NULL DEFAULT 0,
    \`custom_title\` varchar(250) NULL,
    \`custom_description\` text NULL,
    \`custom_image\` varchar(1000) NULL,

    PRIMARY KEY (\`id\`),

    KEY \`idx_catalog_items_catalog_sort\`
      (\`catalog_id\`, \`sort_order\`),

    KEY \`idx_catalog_items_product\`
      (\`product_id\`),

    KEY \`idx_catalog_items_variant\`
      (\`variant_id\`),

    CONSTRAINT \`fk_catalog_items_catalog\`
      FOREIGN KEY (\`catalog_id\`)
      REFERENCES \`catalogs\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE,

    CONSTRAINT \`fk_catalog_items_product\`
      FOREIGN KEY (\`product_id\`)
      REFERENCES \`products\` (\`id\`)
      ON DELETE RESTRICT
      ON UPDATE CASCADE,

    CONSTRAINT \`fk_catalog_items_variant\`
      FOREIGN KEY (\`variant_id\`)
      REFERENCES \`product_variants\` (\`id\`)
      ON DELETE SET NULL
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`pages\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`title\` varchar(250) NOT NULL,
    \`slug\` varchar(270) NOT NULL,
    \`content\` longtext NOT NULL,
    \`published\` tinyint NOT NULL DEFAULT 0,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_pages_slug\` (\`slug\`)
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`url_redirects\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`from_path\` varchar(600) NOT NULL,
    \`to_path\` varchar(1000) NOT NULL,
    \`status_code\` int NOT NULL DEFAULT 301,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_url_redirects_from_path\`
      (\`from_path\`)
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`search_index\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`entity_type\` varchar(50) NOT NULL,
    \`entity_id\` int NOT NULL,
    \`title\` varchar(500) NOT NULL,
    \`content\` longtext NULL,
    \`keywords\` text NULL,
    \`searchable\` tinyint NOT NULL DEFAULT 1,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_search_index_entity\`
      (\`entity_type\`, \`entity_id\`),

    KEY \`idx_search_index_type_searchable\`
      (\`entity_type\`, \`searchable\`)
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`blog_categories\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`name\` varchar(200) NOT NULL,
    \`slug\` varchar(220) NOT NULL,
    \`description\` text NULL,
    \`image\` varchar(500) NULL,
    \`active\` tinyint NOT NULL DEFAULT 1,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_blog_categories_slug\`
      (\`slug\`)
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`blog_tags\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`name\` varchar(150) NOT NULL,
    \`slug\` varchar(170) NOT NULL,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_blog_tags_slug\`
      (\`slug\`)
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`categories\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`name\` varchar(200) NOT NULL,
    \`slug\` varchar(220) NOT NULL,
    \`description\` text NULL,
    \`image\` varchar(500) NULL,
    \`active\` tinyint NOT NULL DEFAULT 1,
    \`parent_id\` int NULL,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_categories_slug\`
      (\`slug\`),

    KEY \`idx_categories_parent\`
      (\`parent_id\`),

    KEY \`idx_categories_active\`
      (\`active\`),

    CONSTRAINT \`fk_categories_parent\`
      FOREIGN KEY (\`parent_id\`)
      REFERENCES \`categories\` (\`id\`)
      ON DELETE SET NULL
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`attribute_values\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`attribute_id\` int NOT NULL,
    \`value\` varchar(250) NOT NULL,
    \`slug\` varchar(270) NULL,
    \`color_hex\` varchar(20) NULL,
    \`sort_order\` int NULL,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_attribute_values_attribute_value\`
      (\`attribute_id\`, \`value\`),

    CONSTRAINT \`fk_attribute_values_attribute\`
      FOREIGN KEY (\`attribute_id\`)
      REFERENCES \`attributes\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE NO ACTION
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`products\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`name\` varchar(250) NOT NULL,
    \`slug\` varchar(270) NOT NULL,
    \`description\` longtext NULL,
    \`short_description\` text NULL,
    \`status\` enum('DRAFT','ACTIVE','INACTIVE') NOT NULL DEFAULT 'DRAFT',
    \`featured\` tinyint NOT NULL DEFAULT 0,
    \`primary_category_id\` int NULL,
    \`brand_id\` int NULL,
    \`average_rating\` decimal(3,2) NOT NULL DEFAULT 0,
    \`review_count\` int NOT NULL DEFAULT 0,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_products_slug\`
      (\`slug\`),

    KEY \`idx_products_status_created\`
      (\`status\`, \`created_at\`),

    KEY \`idx_products_featured_status\`
      (\`featured\`, \`status\`),

    CONSTRAINT \`chk_products_average_rating_range\`
      CHECK (\`average_rating\` >= 0 AND \`average_rating\` <= 5),

    CONSTRAINT \`chk_products_review_count_nonnegative\`
      CHECK (\`review_count\` >= 0),

    CONSTRAINT \`fk_products_primary_category\`
      FOREIGN KEY (\`primary_category_id\`)
      REFERENCES \`categories\` (\`id\`)
      ON DELETE SET NULL
      ON UPDATE NO ACTION,

    CONSTRAINT \`fk_products_brand\`
      FOREIGN KEY (\`brand_id\`)
      REFERENCES \`brands\` (\`id\`)
      ON DELETE SET NULL
      ON UPDATE NO ACTION
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`product_categories\` (
    \`product_id\` int NOT NULL,
    \`category_id\` int NOT NULL,

    PRIMARY KEY (\`product_id\`, \`category_id\`),

    CONSTRAINT \`fk_product_categories_product\`
      FOREIGN KEY (\`product_id\`)
      REFERENCES \`products\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE NO ACTION,

    CONSTRAINT \`fk_product_categories_category\`
      FOREIGN KEY (\`category_id\`)
      REFERENCES \`categories\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE NO ACTION
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`product_variants\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`product_id\` int NOT NULL,
    \`sku\` varchar(100) NOT NULL,
    \`barcode\` varchar(100) NULL,
    \`price\` decimal(15,0) NOT NULL,
    \`compare_price\` decimal(15,0) NULL,
    \`active\` tinyint NOT NULL DEFAULT 1,
    \`is_default\` tinyint NOT NULL DEFAULT 0,
    \`min_order_quantity\` int NOT NULL DEFAULT 1,
    \`order_quantity_step\` int NOT NULL DEFAULT 1,
    \`sort_order\` int NULL,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_product_variants_sku\`
      (\`sku\`),

    KEY \`idx_product_variants_product\`
      (\`product_id\`),

    CONSTRAINT \`chk_product_variants_price_nonnegative\`
      CHECK (\`price\` >= 0),

    CONSTRAINT \`chk_product_variants_compare_price_nonnegative\`
      CHECK (
        \`compare_price\` IS NULL
        OR \`compare_price\` >= 0
      ),

    CONSTRAINT \`chk_product_variants_min_order_quantity_positive\`
      CHECK (\`min_order_quantity\` > 0),

    CONSTRAINT \`chk_product_variants_order_quantity_step_positive\`
      CHECK (\`order_quantity_step\` > 0),

    CONSTRAINT \`fk_product_variants_product\`
      FOREIGN KEY (\`product_id\`)
      REFERENCES \`products\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`variant_attribute_values\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`variant_id\` int NOT NULL,
    \`attribute_value_id\` int NOT NULL,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_variant_attribute_values\`
      (\`variant_id\`, \`attribute_value_id\`),

    CONSTRAINT \`fk_variant_attribute_values_variant\`
      FOREIGN KEY (\`variant_id\`)
      REFERENCES \`product_variants\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE NO ACTION,

    CONSTRAINT \`fk_variant_attribute_values_value\`
      FOREIGN KEY (\`attribute_value_id\`)
      REFERENCES \`attribute_values\` (\`id\`)
      ON DELETE RESTRICT
      ON UPDATE NO ACTION
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`product_media\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`product_id\` int NOT NULL,
    \`media_id\` int NOT NULL,
    \`alt\` varchar(500) NULL,
    \`sort_order\` int NOT NULL DEFAULT 0,
    \`is_primary\` tinyint NOT NULL DEFAULT 0,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_product_media\`
      (\`product_id\`, \`media_id\`),

    KEY \`idx_product_media_product_sort\`
      (\`product_id\`, \`sort_order\`),

    CONSTRAINT \`fk_product_media_product\`
      FOREIGN KEY (\`product_id\`)
      REFERENCES \`products\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE,

    CONSTRAINT \`fk_product_media_media\`
      FOREIGN KEY (\`media_id\`)
      REFERENCES \`media\` (\`id\`)
      ON DELETE RESTRICT
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`product_specifications\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`product_id\` int NOT NULL,
    \`attribute_id\` int NOT NULL,
    \`attribute_value_id\` int NULL,
    \`value\` varchar(500) NULL,
    \`numeric_value\` decimal(20,6) NULL,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_product_specifications_product_attribute\`
      (\`product_id\`, \`attribute_id\`),

    CONSTRAINT \`fk_product_specifications_product\`
      FOREIGN KEY (\`product_id\`)
      REFERENCES \`products\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE,

    CONSTRAINT \`fk_product_specifications_attribute\`
      FOREIGN KEY (\`attribute_id\`)
      REFERENCES \`attributes\` (\`id\`)
      ON DELETE RESTRICT
      ON UPDATE CASCADE,

    CONSTRAINT \`fk_product_specifications_value\`
      FOREIGN KEY (\`attribute_value_id\`)
      REFERENCES \`attribute_values\` (\`id\`)
      ON DELETE SET NULL
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`product_relations\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`product_id\` int NOT NULL,
    \`related_product_id\` int NOT NULL,
    \`relation_type\` varchar(50) NOT NULL,
    \`sort_order\` int NULL,

    PRIMARY KEY (\`id\`),

    KEY \`idx_product_relations_product\`
      (\`product_id\`),

    KEY \`idx_product_relations_related_product\`
      (\`related_product_id\`),

    CONSTRAINT \`fk_product_relations_product\`
      FOREIGN KEY (\`product_id\`)
      REFERENCES \`products\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE,

    CONSTRAINT \`fk_product_relations_related_product\`
      FOREIGN KEY (\`related_product_id\`)
      REFERENCES \`products\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`product_price_history\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`variant_id\` int NOT NULL,
    \`price\` decimal(15,0) NOT NULL,
    \`compare_price\` decimal(15,0) NULL,
    \`reason\` varchar(255) NULL,

    PRIMARY KEY (\`id\`),

    KEY \`idx_product_price_history_variant_created\`
      (\`variant_id\`, \`created_at\`),

    CONSTRAINT \`chk_product_price_history_price_nonnegative\`
      CHECK (\`price\` >= 0),

    CONSTRAINT \`chk_product_price_history_compare_price_nonnegative\`
      CHECK (
        \`compare_price\` IS NULL
        OR \`compare_price\` >= 0
      ),

    CONSTRAINT \`fk_product_price_history_variant\`
      FOREIGN KEY (\`variant_id\`)
      REFERENCES \`product_variants\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`product_bundle_items\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`bundle_id\` int NOT NULL,
    \`variant_id\` int NOT NULL,
    \`quantity\` int NOT NULL DEFAULT 1,

    PRIMARY KEY (\`id\`),

    CONSTRAINT \`chk_product_bundle_items_quantity_positive\`
      CHECK (\`quantity\` > 0),

    CONSTRAINT \`fk_product_bundle_items_bundle\`
      FOREIGN KEY (\`bundle_id\`)
      REFERENCES \`product_bundles\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE,

    CONSTRAINT \`fk_product_bundle_items_variant\`
      FOREIGN KEY (\`variant_id\`)
      REFERENCES \`product_variants\` (\`id\`)
      ON DELETE RESTRICT
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`carts\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`user_id\` int NOT NULL,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_carts_user\` (\`user_id\`),

    CONSTRAINT \`fk_carts_user\`
      FOREIGN KEY (\`user_id\`)
      REFERENCES \`users\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`cart_items\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`cart_id\` int NOT NULL,
    \`variant_id\` int NOT NULL,
    \`quantity\` int NOT NULL,
    \`unit_price\` decimal(15,0) NOT NULL,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_cart_items_cart_variant\` (\`cart_id\`, \`variant_id\`),

    CONSTRAINT \`chk_cart_items_quantity_positive\`
      CHECK (\`quantity\` > 0),

    CONSTRAINT \`fk_cart_items_cart\`
      FOREIGN KEY (\`cart_id\`)
      REFERENCES \`carts\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE,

    CONSTRAINT \`fk_cart_items_variant\`
      FOREIGN KEY (\`variant_id\`)
      REFERENCES \`product_variants\` (\`id\`)
      ON DELETE RESTRICT
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`wishlist_items\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`user_id\` int NOT NULL,
    \`product_id\` int NOT NULL,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_wishlist_items_user_product\`
      (\`user_id\`, \`product_id\`),

    CONSTRAINT \`fk_wishlist_items_user\`
      FOREIGN KEY (\`user_id\`)
      REFERENCES \`users\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE,

    CONSTRAINT \`fk_wishlist_items_product\`
      FOREIGN KEY (\`product_id\`)
      REFERENCES \`products\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`recently_viewed_products\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`user_id\` int NOT NULL,
    \`product_id\` int NOT NULL,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_recently_viewed_user_product\`
      (\`user_id\`, \`product_id\`),

    KEY \`idx_recently_viewed_user_created\`
      (\`user_id\`, \`created_at\`),

    CONSTRAINT \`fk_recently_viewed_user\`
      FOREIGN KEY (\`user_id\`)
      REFERENCES \`users\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE,

    CONSTRAINT \`fk_recently_viewed_product\`
      FOREIGN KEY (\`product_id\`)
      REFERENCES \`products\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`orders\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`user_id\` int NOT NULL,
    \`order_number\` varchar(80) NOT NULL,
    \`status\` enum('PENDING','CONFIRMED','PROCESSING','PACKED','SHIPPED','DELIVERED','CANCELED') NOT NULL DEFAULT 'PENDING',
    \`subtotal\` decimal(15,0) NOT NULL,
    \`shipping_amount\` decimal(15,0) NOT NULL,
    \`discount_amount\` decimal(15,0) NOT NULL,
    \`total_amount\` decimal(15,0) NOT NULL,
    \`note\` text NULL,
    \`confirmed_at\` datetime(6) NULL,
    \`shipped_at\` datetime(6) NULL,
    \`delivered_at\` datetime(6) NULL,
    \`canceled_at\` datetime(6) NULL,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_orders_number\` (\`order_number\`),

    KEY \`idx_orders_user_created\`
      (\`user_id\`, \`created_at\`),

    KEY \`idx_orders_status_created\`
      (\`status\`, \`created_at\`),

    CONSTRAINT \`chk_orders_subtotal_nonnegative\`
      CHECK (\`subtotal\` >= 0),

    CONSTRAINT \`chk_orders_shipping_nonnegative\`
      CHECK (\`shipping_amount\` >= 0),

    CONSTRAINT \`chk_orders_discount_nonnegative\`
      CHECK (\`discount_amount\` >= 0),

    CONSTRAINT \`chk_orders_total_nonnegative\`
      CHECK (\`total_amount\` >= 0),

    CONSTRAINT \`chk_orders_discount_lte_subtotal_shipping\`
      CHECK (\`discount_amount\` <= (\`subtotal\` + \`shipping_amount\`)),

    CONSTRAINT \`chk_orders_total_consistent\`
      CHECK (\`total_amount\` = (\`subtotal\` + \`shipping_amount\` - \`discount_amount\`)),

    CONSTRAINT \`fk_orders_user\`
      FOREIGN KEY (\`user_id\`)
      REFERENCES \`users\` (\`id\`)
      ON DELETE RESTRICT
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`order_items\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`order_id\` int NOT NULL,
    \`variant_id\` int NULL,
    \`product_id\` int NULL,
    \`product_name\` varchar(250) NOT NULL,
    \`sku\` varchar(100) NOT NULL,
    \`variant_title\` varchar(250) NULL,
    \`quantity\` int NOT NULL,
    \`unit_price\` decimal(15,0) NOT NULL,
    \`total_price\` decimal(15,0) NOT NULL,

    PRIMARY KEY (\`id\`),

    CONSTRAINT \`chk_order_items_quantity_positive\`
      CHECK (\`quantity\` > 0),

    CONSTRAINT \`chk_order_items_unit_price_nonnegative\`
      CHECK (\`unit_price\` >= 0),

    CONSTRAINT \`chk_order_items_total_price_nonnegative\`
      CHECK (\`total_price\` >= 0),

    CONSTRAINT \`chk_order_items_total_price_consistent\`
      CHECK (\`total_price\` = (\`quantity\` * \`unit_price\`)),

    CONSTRAINT \`fk_order_items_order\`
      FOREIGN KEY (\`order_id\`)
      REFERENCES \`orders\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE,

    CONSTRAINT \`fk_order_items_variant\`
      FOREIGN KEY (\`variant_id\`)
      REFERENCES \`product_variants\` (\`id\`)
      ON DELETE SET NULL
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`order_shipping_addresses\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`order_id\` int NOT NULL,
    \`receiver_name\` varchar(200) NOT NULL,
    \`mobile\` varchar(30) NOT NULL,
    \`province\` varchar(100) NOT NULL,
    \`city\` varchar(100) NOT NULL,
    \`postal_code\` varchar(30) NOT NULL,
    \`address\` text NOT NULL,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_order_shipping_addresses_order\`
      (\`order_id\`),

    CONSTRAINT \`fk_order_shipping_addresses_order\`
      FOREIGN KEY (\`order_id\`)
      REFERENCES \`orders\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(`
  CREATE TABLE \`payments\` (
    \`id\` int NOT NULL AUTO_INCREMENT,

    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`order_id\` int NOT NULL,
    \`gateway\` enum('ZARINPAL', 'IDPAY') NOT NULL,
    \`status\` enum('PENDING', 'SUCCESS', 'FAILED', 'REFUNDED') NOT NULL DEFAULT 'PENDING',
    \`amount\` decimal(15,0) NOT NULL,
    \`authority\` varchar(255) NULL,
    \`transaction_id\` varchar(255) NULL,
    \`paid_at\` datetime NULL,

    PRIMARY KEY (\`id\`),

    KEY \`idx_payments_order_id\` (\`order_id\`),
    KEY \`idx_payments_authority\` (\`authority\`),

    CONSTRAINT \`chk_payments_amount_positive\` CHECK (\`amount\` > 0),

    CONSTRAINT \`fk_payments_order\`
      FOREIGN KEY (\`order_id\`)
      REFERENCES \`orders\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;
`);

    await queryRunner.query(
      `CREATE TABLE \`payment_transactions\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`payment_id\` int NOT NULL,
    \`action\` varchar(80) NOT NULL,
    \`gateway_reference\` varchar(255) NULL,
    \`status\` varchar(50) NULL,
    \`response\` json NULL,

    PRIMARY KEY (\`id\`),

    KEY \`idx_payment_transactions_payment_created\`
      (\`payment_id\`, \`created_at\`),

    KEY \`idx_payment_transactions_gateway_reference\`
      (\`gateway_reference\`),

    CONSTRAINT \`fk_payment_transactions_payment\`
      FOREIGN KEY (\`payment_id\`)
      REFERENCES \`payments\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE NO ACTION
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`order_shipments\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`order_id\` int NOT NULL,
    \`shipping_method_id\` int NOT NULL,
    \`status\` enum('PENDING','PREPARING','SHIPPED','DELIVERED','CANCELED') NOT NULL DEFAULT 'PENDING',
    \`tracking_number\` varchar(150) NULL,
    \`shipped_at\` datetime(6) NULL,
    \`delivered_at\` datetime(6) NULL,

    PRIMARY KEY (\`id\`),

    KEY \`idx_order_shipments_order\`
      (\`order_id\`),

    CONSTRAINT \`fk_order_shipments_order\`
      FOREIGN KEY (\`order_id\`)
      REFERENCES \`orders\` (\`id\`)
      ON DELETE RESTRICT
      ON UPDATE CASCADE,

    CONSTRAINT \`fk_order_shipments_method\`
      FOREIGN KEY (\`shipping_method_id\`)
      REFERENCES \`shipping_methods\` (\`id\`)
      ON DELETE RESTRICT
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`reviews\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`user_id\` int NOT NULL,
    \`product_id\` int NOT NULL,
    \`rating\` int NOT NULL,
    \`title\` varchar(250) NULL,
    \`comment\` text NULL,
    \`status\` enum('PENDING','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING',
    \`verified_purchase\` tinyint NOT NULL DEFAULT 0,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_reviews_user_product\`
      (\`user_id\`, \`product_id\`),

    KEY \`idx_reviews_product_status\`
      (\`product_id\`, \`status\`),

    CONSTRAINT \`chk_reviews_rating_range\`
      CHECK (\`rating\` BETWEEN 1 AND 5),

    CONSTRAINT \`fk_reviews_user\`
      FOREIGN KEY (\`user_id\`)
      REFERENCES \`users\` (\`id\`)
      ON DELETE RESTRICT
      ON UPDATE CASCADE,

    CONSTRAINT \`fk_reviews_product\`
      FOREIGN KEY (\`product_id\`)
      REFERENCES \`products\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`coupon_products\` (
    \`coupon_id\` int NOT NULL,
    \`product_id\` int NOT NULL,
    PRIMARY KEY (\`coupon_id\`,\`product_id\`),
    CONSTRAINT \`fk_coupon_products_coupon\`
      FOREIGN KEY (\`coupon_id\`)
      REFERENCES \`coupons\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE,
    CONSTRAINT \`fk_coupon_products_product\`
      FOREIGN KEY (\`product_id\`)
      REFERENCES \`products\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`coupon_categories\` (
    \`coupon_id\` int NOT NULL,
    \`category_id\` int NOT NULL,
    PRIMARY KEY (\`coupon_id\`,\`category_id\`),
    CONSTRAINT \`fk_coupon_categories_coupon\`
      FOREIGN KEY (\`coupon_id\`)
      REFERENCES \`coupons\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE,
    CONSTRAINT \`fk_coupon_categories_category\`
      FOREIGN KEY (\`category_id\`)
      REFERENCES \`categories\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`inventory_stocks\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`variant_id\` int NOT NULL,
    \`warehouse_id\` int NOT NULL,
    \`quantity\` int NOT NULL DEFAULT 0,
    \`reserved_quantity\` int NOT NULL DEFAULT 0,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_inventory_stocks_variant_warehouse\`
      (\`variant_id\`, \`warehouse_id\`),

    CONSTRAINT \`chk_inventory_stocks_quantity_nonnegative\`
      CHECK (\`quantity\` >= 0),

    CONSTRAINT \`chk_inventory_stocks_reserved_nonnegative\`
      CHECK (\`reserved_quantity\` >= 0),

    CONSTRAINT \`chk_inventory_stocks_reserved_lte_quantity\`
      CHECK (\`reserved_quantity\` <= \`quantity\`),

    CONSTRAINT \`fk_inventory_stocks_variant\`
      FOREIGN KEY (\`variant_id\`)
      REFERENCES \`product_variants\` (\`id\`)
      ON DELETE RESTRICT
      ON UPDATE NO ACTION,

    CONSTRAINT \`fk_inventory_stocks_warehouse\`
      FOREIGN KEY (\`warehouse_id\`)
      REFERENCES \`warehouses\` (\`id\`)
      ON DELETE RESTRICT
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`inventory_movements\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`variant_id\` int NOT NULL,
    \`warehouse_id\` int NOT NULL,
    \`type\` enum('PURCHASE','SALE','RETURN','ADJUSTMENT','RESERVE','RELEASE') NOT NULL,
    \`quantity\` int NOT NULL,
    \`before_quantity\` int NOT NULL,
    \`after_quantity\` int NOT NULL,
    \`reference_type\` varchar(100) NULL,
    \`reference_id\` int NULL,
    \`reason\` varchar(255) NULL,

    PRIMARY KEY (\`id\`),

    KEY \`idx_inventory_movements_variant_created\`
      (\`variant_id\`, \`created_at\`),

    KEY \`idx_inventory_movements_warehouse_created\`
      (\`warehouse_id\`, \`created_at\`),

    CONSTRAINT \`chk_inventory_movements_quantity_positive\`
      CHECK (\`quantity\` > 0),

    CONSTRAINT \`chk_inventory_movements_before_nonnegative\`
      CHECK (\`before_quantity\` >= 0),

    CONSTRAINT \`chk_inventory_movements_after_nonnegative\`
      CHECK (\`after_quantity\` >= 0),

    CONSTRAINT \`fk_inventory_movements_variant\`
      FOREIGN KEY (\`variant_id\`)
      REFERENCES \`product_variants\` (\`id\`)
      ON DELETE RESTRICT
      ON UPDATE NO ACTION,

    CONSTRAINT \`fk_inventory_movements_warehouse\`
      FOREIGN KEY (\`warehouse_id\`)
      REFERENCES \`warehouses\` (\`id\`)
      ON DELETE RESTRICT
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`blog_posts\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`title\` varchar(250) NOT NULL,
    \`slug\` varchar(270) NOT NULL,
    \`excerpt\` text NULL,
    \`content\` longtext NOT NULL,
    \`status\` enum('DRAFT','PUBLISHED','ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    \`featured_image\` varchar(1000) NULL,
    \`featured_image_alt\` varchar(500) NULL,
    \`published_at\` datetime(6) NULL,
    \`view_count\` int NOT NULL DEFAULT 0,
    \`reading_time\` int NULL,
    \`author_id\` int NULL,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_blog_posts_slug\`
      (\`slug\`),

    KEY \`idx_blog_posts_status_published\`
      (\`status\`, \`published_at\`),

    KEY \`idx_blog_posts_status_created\`
      (\`status\`, \`created_at\`),

    KEY \`idx_blog_posts_author\`
      (\`author_id\`),

    CONSTRAINT \`fk_blog_posts_author\`
      FOREIGN KEY (\`author_id\`)
      REFERENCES \`users\` (\`id\`)
      ON DELETE SET NULL
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`blog_post_categories\` (
    \`post_id\` int NOT NULL,
    \`category_id\` int NOT NULL,
    PRIMARY KEY (\`post_id\`, \`category_id\`),
    KEY \`idx_blog_post_categories_category\` (\`category_id\`, \`post_id\`),
    CONSTRAINT \`fk_blog_post_categories_post\`
      FOREIGN KEY (\`post_id\`)
      REFERENCES \`blog_posts\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE,
    CONSTRAINT \`fk_blog_post_categories_category\`
      FOREIGN KEY (\`category_id\`)
      REFERENCES \`blog_categories\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`blog_post_tags\` (
    \`post_id\` int NOT NULL,
    \`tag_id\` int NOT NULL,
    PRIMARY KEY (\`post_id\`, \`tag_id\`),
    KEY \`idx_blog_post_tags_tag\` (\`tag_id\`, \`post_id\`),
    CONSTRAINT \`fk_blog_post_tags_post\`
      FOREIGN KEY (\`post_id\`)
      REFERENCES \`blog_posts\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE,
    CONSTRAINT \`fk_blog_post_tags_tag\`
      FOREIGN KEY (\`tag_id\`)
      REFERENCES \`blog_tags\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`blog_post_media\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`post_id\` int NOT NULL,
    \`url\` varchar(1000) NOT NULL,
    \`alt\` varchar(500) NULL,
    \`caption\` varchar(500) NULL,
    \`sort_order\` int NOT NULL DEFAULT 0,

    PRIMARY KEY (\`id\`),

    KEY \`idx_blog_post_media_post_sort\`
      (\`post_id\`, \`sort_order\`),

    CONSTRAINT \`fk_blog_post_media_post\`
      FOREIGN KEY (\`post_id\`)
      REFERENCES \`blog_posts\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(
      `CREATE TABLE \`blog_comments\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`post_id\` int NOT NULL,
    \`user_id\` int NULL,
    \`name\` varchar(200) NOT NULL,
    \`email\` varchar(255) NULL,
    \`content\` text NOT NULL,
    \`status\` enum('PENDING','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING',

    PRIMARY KEY (\`id\`),

    KEY \`idx_blog_comments_post_status\`
      (\`post_id\`, \`status\`),

    CONSTRAINT \`fk_blog_comments_post\`
      FOREIGN KEY (\`post_id\`)
      REFERENCES \`blog_posts\` (\`id\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE,

    CONSTRAINT \`fk_blog_comments_user\`
      FOREIGN KEY (\`user_id\`)
      REFERENCES \`users\` (\`id\`)
      ON DELETE SET NULL
      ON UPDATE CASCADE
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci`,
    );

    await queryRunner.query(`
  CREATE TABLE \`seo_metadata\` (
    \`id\` int NOT NULL AUTO_INCREMENT,

    \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    \`deleted_at\` datetime NULL,

    \`entity_type\` enum(
      'PRODUCT',
      'CATEGORY',
      'BLOG_POST',
      'BLOG_CATEGORY',
      'PAGE'
    ) NOT NULL,

    \`entity_id\` int NOT NULL,

    \`meta_title\` varchar(255) NULL,
    \`meta_description\` text NULL,

    \`canonical_url\` varchar(2048) NULL,

    \`og_title\` varchar(255) NULL,
    \`og_description\` text NULL,
    \`og_image\` varchar(2048) NULL,

    \`twitter_title\` varchar(255) NULL,
    \`twitter_description\` text NULL,
    \`twitter_image\` varchar(2048) NULL,

    \`index\` tinyint NOT NULL DEFAULT 1,
    \`follow\` tinyint NOT NULL DEFAULT 1,

    \`structured_data_override\` json NULL,

    PRIMARY KEY (\`id\`),

    UNIQUE KEY \`uq_seo_metadata_entity\`
      (\`entity_type\`, \`entity_id\`)
  )
  ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;
`);

    await queryRunner.query(`SET FOREIGN_KEY_CHECKS = 1`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`SET FOREIGN_KEY_CHECKS = 0`);
    for (const table of [
      'seo_metadata',
      'blog_comments',
      'blog_post_media',
      'blog_post_tags',
      'blog_post_categories',
      'blog_posts',
      'blog_tags',
      'blog_categories',
      'reviews',
      'order_shipments',
      'payment_transactions',
      'payments',
      'order_shipping_addresses',
      'order_items',
      'orders',
      'recently_viewed_products',
      'wishlist_items',
      'cart_items',
      'carts',
      'catalog_items',
      'product_bundle_items',
      'product_price_history',
      'product_relations',
      'product_specifications',
      'product_media',
      'variant_attribute_values',
      'product_variants',
      'product_categories',
      'products',
      'attribute_values',
      'categories',
      'catalogs',
      'coupon_categories',
      'coupon_products',
      'coupons',
      'inventory_movements',
      'inventory_stocks',
      'warehouses',
      'shipping_methods',
      'pages',
      'url_redirects',
      'search_index',
      'product_bundles',
      'media',
      'attributes',
      'brands',
      'auth_accounts',
      'otp_requests',
      'addresses',
      'users',
    ]) {
      await queryRunner.query(`DROP TABLE IF EXISTS \`${table}\``);
    }
    await queryRunner.query(`SET FOREIGN_KEY_CHECKS = 1`);
  }
}
