import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialMigration1794823870592 implements MigrationInterface {
  name = 'InitialMigration1794823870592';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE \`addresses\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`title\` varchar(100) NULL, \`receiver_name\` varchar(200) NOT NULL, \`mobile\` varchar(30) NOT NULL, \`province\` varchar(100) NOT NULL, \`city\` varchar(100) NOT NULL, \`postal_code\` varchar(30) NOT NULL, \`address\` text NOT NULL, \`is_default\` tinyint NOT NULL DEFAULT 0, \`user_id\` int NULL, INDEX \`IDX_c26acfca231112e71ea52d1be8\` (\`user_id\`, \`is_default\`), INDEX \`IDX_16aac8a9f6f9c1dd6bcb75ec02\` (\`user_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`product_relations\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`type\` enum ('RELATED', 'SIMILAR', 'COMPLEMENTARY', 'FREQUENTLY_BOUGHT_TOGETHER') NOT NULL, \`sort_order\` int NOT NULL DEFAULT '0', \`product_id\` int NULL, \`related_product_id\` int NULL, UNIQUE INDEX \`IDX_ee58f4788f86b7c3b2269e69c1\` (\`product_id\`, \`related_product_id\`, \`type\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`product_price_history\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`price\` decimal(15,0) NOT NULL, \`compare_price\` decimal(15,0) NULL, \`reason\` varchar(255) NULL, \`variant_id\` int NULL, INDEX \`IDX_c2c61e56a722b738d34d7feae4\` (\`variant_id\`, \`created_at\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`product_bundle_items\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`quantity\` int NOT NULL DEFAULT '1', \`bundle_id\` int NULL, \`variant_id\` int NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`product_bundles\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`name\` varchar(250) NOT NULL, \`slug\` varchar(270) NOT NULL, \`description\` text NULL, \`type\` enum ('FIXED', 'MIXED') NOT NULL, \`price\` decimal(15,0) NOT NULL, \`active\` tinyint NOT NULL DEFAULT 1, UNIQUE INDEX \`IDX_073808b7329692790ef8d0f51d\` (\`slug\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`coupon_products\` (\`coupon_id\` int NOT NULL, \`product_id\` int NOT NULL, PRIMARY KEY (\`coupon_id\`, \`product_id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`coupons\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`code\` varchar(80) NOT NULL, \`type\` enum ('PERCENTAGE', 'FIXED') NOT NULL, \`value\` decimal(15,0) NOT NULL, \`min_order_amount\` decimal(15,0) NULL, \`max_discount_amount\` decimal(15,0) NULL, \`usage_limit\` int NULL, \`used_count\` int NOT NULL DEFAULT '0', \`per_user_limit\` int NULL, \`starts_at\` datetime(6) NULL, \`expires_at\` datetime(6) NULL, \`active\` tinyint NOT NULL DEFAULT 1, UNIQUE INDEX \`IDX_e025109230e82925843f2a14c4\` (\`code\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`coupon_categories\` (\`coupon_id\` int NOT NULL, \`category_id\` int NOT NULL, PRIMARY KEY (\`coupon_id\`, \`category_id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`categories\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`name\` varchar(200) NOT NULL, \`slug\` varchar(220) NOT NULL, \`description\` text NULL, \`image\` varchar(500) NULL, \`active\` tinyint NOT NULL DEFAULT 1, \`parent_id\` int NULL, INDEX \`IDX_1d39e869586075f4d4f22fe901\` (\`active\`), INDEX \`IDX_88cea2dc9c31951d06437879b4\` (\`parent_id\`), UNIQUE INDEX \`IDX_420d9f679d41281f282f5bc7d0\` (\`slug\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`brands\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`name\` varchar(200) NOT NULL, \`slug\` varchar(220) NOT NULL, \`description\` text NULL, \`logo\` varchar(500) NULL, \`active\` tinyint NOT NULL DEFAULT 1, INDEX \`IDX_add3b321a51ea6876d532b7371\` (\`active\`), UNIQUE INDEX \`IDX_b15428f362be2200922952dc26\` (\`slug\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`media\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`path\` varchar(1000) NOT NULL, \`mime_type\` varchar(100) NULL, \`width\` int NULL, \`height\` int NULL, \`size\` bigint NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`product_media\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`alt\` varchar(500) NULL, \`sort_order\` int NOT NULL DEFAULT '0', \`is_primary\` tinyint NOT NULL DEFAULT 0, \`product_id\` int NULL, \`media_id\` int NULL, INDEX \`IDX_eef4bb9523ff6a73e3433e4511\` (\`product_id\`, \`sort_order\`), UNIQUE INDEX \`IDX_9cd87ddf6e55e7eb21ca22901b\` (\`product_id\`, \`media_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`reviews\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`rating\` int NOT NULL, \`title\` varchar(250) NULL, \`comment\` text NULL, \`status\` enum ('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING', \`verified_purchase\` tinyint NOT NULL DEFAULT 0, \`user_id\` int NULL, \`product_id\` int NULL, INDEX \`IDX_aa17633b6f91f0856429b1ed0e\` (\`product_id\`, \`status\`), UNIQUE INDEX \`IDX_43968e5855f331f4f1355a3fb2\` (\`user_id\`, \`product_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`catalogs\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`title\` varchar(250) NOT NULL, \`slug\` varchar(270) NOT NULL, \`description\` text NULL, \`cover_image\` varchar(1000) NULL, \`pdf_url\` varchar(1000) NULL, \`version\` varchar(50) NULL, \`active\` tinyint NOT NULL DEFAULT 1, \`published_at\` datetime(6) NULL, \`sort_order\` int NOT NULL DEFAULT '0', INDEX \`IDX_1f45f6b9434dd4232a6dea7cb9\` (\`active\`, \`published_at\`), UNIQUE INDEX \`IDX_1b212137ae6edc1d4a705ab5ce\` (\`slug\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`catalog_items\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`sort_order\` int NOT NULL DEFAULT '0', \`custom_title\` varchar(250) NULL, \`custom_description\` text NULL, \`custom_image\` varchar(1000) NULL, \`catalog_id\` int NULL, \`product_id\` int NULL, \`variant_id\` int NULL, INDEX \`IDX_25dfa6e9e23791a6a8d4ed903b\` (\`variant_id\`), INDEX \`IDX_f727c22f3c1af3da5c6ade04f0\` (\`product_id\`), INDEX \`IDX_1f9f71536dd8d2c6c3b949d02e\` (\`catalog_id\`, \`sort_order\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`recently_viewed_products\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`user_id\` int NULL, \`product_id\` int NULL, INDEX \`IDX_b6fed2e866ec9acc58149a0501\` (\`user_id\`, \`created_at\`), UNIQUE INDEX \`IDX_a331ee479ca45a981563b24ea9\` (\`user_id\`, \`product_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`products\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`name\` varchar(250) NOT NULL, \`slug\` varchar(270) NOT NULL, \`description\` longtext NULL, \`short_description\` text NULL, \`status\` enum ('DRAFT', 'ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'DRAFT', \`featured\` tinyint NOT NULL DEFAULT 0, \`average_rating\` decimal(3,2) NOT NULL DEFAULT '0.00', \`review_count\` int NOT NULL DEFAULT '0', \`primary_category_id\` int NULL, \`brand_id\` int NULL, INDEX \`IDX_a2028e8a2287f1fc8dfc106e65\` (\`featured\`, \`status\`), INDEX \`IDX_a10d2d8dc937d588cc4b221838\` (\`status\`, \`created_at\`), UNIQUE INDEX \`IDX_464f927ae360106b783ed0b410\` (\`slug\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`product_specifications\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`value\` varchar(500) NULL, \`numeric_value\` decimal(20,6) NULL, \`product_id\` int NULL, \`attribute_id\` int NULL, \`attribute_value_id\` int NULL, UNIQUE INDEX \`IDX_3d20863abb127e8c9bdfa7a07c\` (\`product_id\`, \`attribute_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`attributes\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`name\` varchar(150) NOT NULL, \`slug\` varchar(170) NOT NULL, \`type\` enum ('TEXT', 'NUMBER', 'BOOLEAN', 'COLOR', 'SELECT', 'MULTI_SELECT') NOT NULL, \`scope\` enum ('PRODUCT', 'VARIANT') NOT NULL, \`unit\` varchar(50) NULL, \`filterable\` tinyint NOT NULL DEFAULT 0, \`searchable\` tinyint NOT NULL DEFAULT 0, \`sort_order\` int NOT NULL DEFAULT '0', UNIQUE INDEX \`IDX_8723dbad2f74effbdc23b05620\` (\`slug\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`attribute_values\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`value\` varchar(250) NOT NULL, \`slug\` varchar(270) NULL, \`color_hex\` varchar(20) NULL, \`sort_order\` int NULL, \`attribute_id\` int NULL, UNIQUE INDEX \`IDX_e1f06829f9d8ec2b764be5ab9f\` (\`attribute_id\`, \`value\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`variant_attribute_values\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`variant_id\` int NULL, \`attribute_value_id\` int NULL, UNIQUE INDEX \`IDX_82eb016987ab53367e1a442c9a\` (\`variant_id\`, \`attribute_value_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`inventory_stocks\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`quantity\` int NOT NULL DEFAULT '0', \`reserved_quantity\` int NOT NULL DEFAULT '0', \`variant_id\` int NULL, \`warehouse_id\` int NULL, UNIQUE INDEX \`IDX_5a5b489abf9da82b3176b14906\` (\`variant_id\`, \`warehouse_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`warehouses\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`name\` varchar(150) NOT NULL, \`code\` varchar(50) NOT NULL, \`active\` tinyint NOT NULL DEFAULT 1, UNIQUE INDEX \`IDX_d8b96d60ff9a288f5ed862280d\` (\`code\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`inventory_movements\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`variant_id\` int NOT NULL, \`warehouse_id\` int NOT NULL, \`type\` enum ('PURCHASE', 'SALE', 'RETURN', 'ADJUSTMENT', 'RESERVE', 'RELEASE') NOT NULL, \`quantity\` int NOT NULL, \`before_quantity\` int NOT NULL, \`after_quantity\` int NOT NULL, \`reference_type\` varchar(100) NULL, \`reference_id\` int NULL, \`reason\` varchar(255) NULL, INDEX \`idx_inventory_movements_warehouse_created\` (\`warehouse_id\`, \`created_at\`), INDEX \`idx_inventory_movements_variant_created\` (\`variant_id\`, \`created_at\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`order_shipping_addresses\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`receiver_name\` varchar(200) NOT NULL, \`mobile\` varchar(30) NOT NULL, \`province\` varchar(100) NOT NULL, \`city\` varchar(100) NOT NULL, \`postal_code\` varchar(30) NOT NULL, \`address\` text NOT NULL, \`order_id\` int NULL, UNIQUE INDEX \`REL_9bef1cd4593bca3e156dbeeb81\` (\`order_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`payment_transactions\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`action\` varchar(80) NOT NULL, \`gateway_reference\` varchar(255) NULL, \`status\` varchar(50) NULL, \`response\` json NULL, \`payment_id\` int NULL, INDEX \`IDX_96ea934f4b13efa9e517ad3122\` (\`gateway_reference\`), INDEX \`IDX_d30368a13da5f56189b8cb8a1f\` (\`payment_id\`, \`created_at\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`payments\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`gateway\` enum ('ZARINPAL', 'IDPAY') NOT NULL, \`status\` enum ('PENDING', 'SUCCESS', 'FAILED', 'REFUNDED') NOT NULL DEFAULT 'PENDING', \`amount\` decimal(15,0) NOT NULL, \`authority\` varchar(255) NULL, \`transaction_id\` varchar(255) NULL, \`paid_at\` datetime NULL, \`order_id\` int NULL, INDEX \`IDX_539438bb24f0ae596bc58deeb1\` (\`authority\`), INDEX \`IDX_b2f7b823a21562eeca20e72b00\` (\`order_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`shipping_methods\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`name\` varchar(150) NOT NULL, \`price\` decimal(15,0) NOT NULL, \`active\` tinyint NOT NULL DEFAULT 1, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`order_shipments\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`status\` enum ('PENDING', 'PREPARING', 'SHIPPED', 'DELIVERED', 'CANCELED') NOT NULL DEFAULT 'PENDING', \`tracking_number\` varchar(150) NULL, \`shipped_at\` datetime(6) NULL, \`delivered_at\` datetime(6) NULL, \`order_id\` int NULL, \`shipping_method_id\` int NULL, INDEX \`IDX_2b9ea202e8ed0c57ae7896f658\` (\`order_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`orders\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`order_number\` varchar(80) NOT NULL, \`status\` enum ('PENDING', 'CONFIRMED', 'PROCESSING', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELED') NOT NULL DEFAULT 'PENDING', \`subtotal\` decimal(15,0) NOT NULL, \`shipping_amount\` decimal(15,0) NOT NULL, \`discount_amount\` decimal(15,0) NOT NULL, \`total_amount\` decimal(15,0) NOT NULL, \`note\` text NULL, \`confirmed_at\` datetime(6) NULL, \`shipped_at\` datetime(6) NULL, \`delivered_at\` datetime(6) NULL, \`canceled_at\` datetime(6) NULL, \`user_id\` int NULL, INDEX \`IDX_d39dd89d89fe12aa86872b7865\` (\`status\`, \`created_at\`), INDEX \`IDX_fbfc1475fc6797244d160068cb\` (\`user_id\`, \`created_at\`), UNIQUE INDEX \`IDX_75eba1c6b1a66b09f2a97e6927\` (\`order_number\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`order_items\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`product_id\` int NULL, \`variant_id\` int NULL, \`product_name\` varchar(250) NOT NULL, \`sku\` varchar(100) NOT NULL, \`variant_title\` varchar(250) NULL, \`quantity\` int NOT NULL, \`unit_price\` decimal(15,0) NOT NULL, \`total_price\` decimal(15,0) NOT NULL, \`order_id\` int NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`product_variants\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`product_id\` int NOT NULL, \`sku\` varchar(100) NOT NULL, \`barcode\` varchar(100) NULL, \`price\` decimal(15,0) NOT NULL, \`compare_price\` decimal(15,0) NULL, \`active\` tinyint NOT NULL DEFAULT 1, \`is_default\` tinyint NOT NULL DEFAULT 0, \`min_order_quantity\` int NOT NULL DEFAULT '1', \`order_quantity_step\` int NOT NULL DEFAULT '1', \`sort_order\` int NULL, UNIQUE INDEX \`uq_product_variants_sku\` (\`sku\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`cart_items\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`quantity\` int NOT NULL, \`unit_price\` decimal(15,0) NOT NULL, \`cart_id\` int NULL, \`variant_id\` int NULL, UNIQUE INDEX \`IDX_d1a62275445322e93824d33dbf\` (\`cart_id\`, \`variant_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`carts\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`user_id\` int NULL, UNIQUE INDEX \`IDX_2ec1c94a977b940d85a4f498ae\` (\`user_id\`), UNIQUE INDEX \`REL_2ec1c94a977b940d85a4f498ae\` (\`user_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`blog_categories\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`name\` varchar(200) NOT NULL, \`slug\` varchar(220) NOT NULL, \`description\` text NULL, \`image\` varchar(500) NULL, \`active\` tinyint NOT NULL DEFAULT 1, UNIQUE INDEX \`IDX_903a6ea496e83ba9bec10af583\` (\`slug\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`blog_tags\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`name\` varchar(150) NOT NULL, \`slug\` varchar(170) NOT NULL, UNIQUE INDEX \`IDX_afc33ebb304bb6ee9dc0a26c5d\` (\`slug\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`blog_post_media\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`url\` varchar(1000) NOT NULL, \`alt\` varchar(500) NULL, \`caption\` varchar(500) NULL, \`sort_order\` int NOT NULL DEFAULT '0', \`post_id\` int NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`blog_comments\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`name\` varchar(200) NOT NULL, \`email\` varchar(255) NULL, \`content\` text NOT NULL, \`status\` enum ('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING', \`post_id\` int NULL, \`user_id\` int NULL, INDEX \`IDX_46e1775482b4b40e43c7f83522\` (\`post_id\`, \`status\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`blog_posts\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`title\` varchar(250) NOT NULL, \`slug\` varchar(270) NOT NULL, \`excerpt\` text NULL, \`content\` longtext NOT NULL, \`status\` enum ('DRAFT', 'PUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT', \`featured_image\` varchar(1000) NULL, \`featured_image_alt\` varchar(500) NULL, \`published_at\` datetime(6) NULL, \`view_count\` int NOT NULL DEFAULT '0', \`reading_time\` int NULL, \`author_id\` int NULL, INDEX \`IDX_c3fc4a3a656aad74331acfcf2a\` (\`author_id\`), INDEX \`IDX_3afb038910c292e0fea4557445\` (\`status\`, \`created_at\`), INDEX \`IDX_25b58df8fe79e9dce9cc4c770d\` (\`status\`, \`published_at\`), UNIQUE INDEX \`IDX_5b2818a2c45c3edb9991b1c7a5\` (\`slug\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`auth_accounts\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`user_id\` int NOT NULL, \`provider\` enum ('PASSWORD', 'GOOGLE') NOT NULL, \`provider_account_id\` varchar(255) NULL, \`password_hash\` varchar(255) NULL, UNIQUE INDEX \`uq_auth_accounts_provider_account\` (\`provider\`, \`provider_account_id\`), UNIQUE INDEX \`uq_auth_accounts_user_provider\` (\`user_id\`, \`provider\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`users\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`mobile\` varchar(30) NULL, \`email\` varchar(255) NULL, \`role\` enum ('CUSTOMER', 'ADMIN', 'STAFF') NOT NULL DEFAULT 'CUSTOMER', \`status\` enum ('ACTIVE', 'BLOCKED') NOT NULL DEFAULT 'ACTIVE', \`first_name\` varchar(100) NULL, \`last_name\` varchar(100) NULL, INDEX \`IDX_3676155292d72c67cd4e090514\` (\`status\`), UNIQUE INDEX \`IDX_97672ac88f789774dd47f7c8be\` (\`email\`), UNIQUE INDEX \`IDX_d376a9f93bba651f32a2c03a7d\` (\`mobile\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`wishlist_items\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`user_id\` int NULL, \`product_id\` int NULL, UNIQUE INDEX \`IDX_e0584a3664156caa678765afad\` (\`user_id\`, \`product_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`url_redirects\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`from_path\` varchar(600) NOT NULL, \`to_path\` varchar(1000) NOT NULL, \`status_code\` int NOT NULL DEFAULT '301', PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`seo_metadata\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`entity_type\` enum ('PRODUCT', 'CATEGORY', 'BLOG_POST', 'BLOG_CATEGORY', 'PAGE') NOT NULL, \`entity_id\` int NOT NULL, \`meta_title\` varchar(255) NULL, \`meta_description\` text NULL, \`canonical_url\` varchar(2048) NULL, \`og_title\` varchar(255) NULL, \`og_description\` text NULL, \`og_image\` varchar(2048) NULL, \`twitter_title\` varchar(255) NULL, \`twitter_description\` text NULL, \`twitter_image\` varchar(2048) NULL, \`index\` tinyint NOT NULL DEFAULT 1, \`follow\` tinyint NOT NULL DEFAULT 1, \`structured_data_override\` json NULL, UNIQUE INDEX \`IDX_0758d5f4ab2584bb7d56e05494\` (\`entity_type\`, \`entity_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`search_index\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`entity_type\` varchar(50) NOT NULL, \`entity_id\` int NOT NULL, \`title\` varchar(500) NOT NULL, \`content\` longtext NULL, \`keywords\` text NULL, \`searchable\` tinyint NOT NULL DEFAULT 1, INDEX \`IDX_5b6729fcf1db8a4f89fe8d1b5b\` (\`entity_type\`, \`searchable\`), UNIQUE INDEX \`IDX_c8e2e03f6ca601b6e2c70e5caa\` (\`entity_type\`, \`entity_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`pages\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`title\` varchar(250) NOT NULL, \`slug\` varchar(270) NOT NULL, \`content\` longtext NOT NULL, \`published\` tinyint NOT NULL DEFAULT 0, UNIQUE INDEX \`IDX_fe66ca6a86dc94233e5d778953\` (\`slug\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`otp_requests\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`mobile\` varchar(30) NOT NULL, \`purpose\` enum ('LOGIN', 'REGISTER') NOT NULL, \`code_hash\` varchar(255) NOT NULL, \`expires_at\` datetime(6) NOT NULL, \`attempts\` int NOT NULL DEFAULT '0', \`used_at\` datetime(6) NULL, INDEX \`IDX_a20e504abc643e0958b55a4e7a\` (\`mobile\`, \`purpose\`, \`expires_at\`), INDEX \`IDX_cc8fedf2abf0ac6c445385a8f9\` (\`mobile\`, \`created_at\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`auth_policies\` (\`id\` int NOT NULL AUTO_INCREMENT, \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, \`deleted_at\` datetime(0) NULL, \`password_login_enabled\` tinyint NOT NULL DEFAULT 1, \`password_register_enabled\` tinyint NOT NULL DEFAULT 1, \`otp_login_enabled\` tinyint NOT NULL DEFAULT 1, \`otp_register_enabled\` tinyint NOT NULL DEFAULT 1, \`google_login_enabled\` tinyint NOT NULL DEFAULT 1, \`google_register_enabled\` tinyint NOT NULL DEFAULT 1, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`product_categories\` (\`product_id\` int NOT NULL, \`category_id\` int NOT NULL, INDEX \`IDX_8748b4a0e8de6d266f2bbc877f\` (\`product_id\`), INDEX \`IDX_9148da8f26fc248e77a387e311\` (\`category_id\`), PRIMARY KEY (\`product_id\`, \`category_id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`blog_post_categories\` (\`post_id\` int NOT NULL, \`category_id\` int NOT NULL, INDEX \`IDX_06befd65b826e8f5df00b129ef\` (\`post_id\`), INDEX \`IDX_1e83d05fe2947bde8fb0fb758c\` (\`category_id\`), PRIMARY KEY (\`post_id\`, \`category_id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`blog_post_tags\` (\`post_id\` int NOT NULL, \`tag_id\` int NOT NULL, INDEX \`IDX_1de71966ca7ba3f4d0225db125\` (\`post_id\`), INDEX \`IDX_92c39b2147baa669d0a77344bd\` (\`tag_id\`), PRIMARY KEY (\`post_id\`, \`tag_id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `ALTER TABLE \`addresses\` ADD CONSTRAINT \`FK_16aac8a9f6f9c1dd6bcb75ec023\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_relations\` ADD CONSTRAINT \`FK_b355e289844b41b0a41dd425bf4\` FOREIGN KEY (\`product_id\`) REFERENCES \`products\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_relations\` ADD CONSTRAINT \`FK_4b1d79cf6757f8cb7559f79e5a3\` FOREIGN KEY (\`related_product_id\`) REFERENCES \`products\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_price_history\` ADD CONSTRAINT \`FK_a16d35fd18ba21ee968a0081625\` FOREIGN KEY (\`variant_id\`) REFERENCES \`product_variants\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_bundle_items\` ADD CONSTRAINT \`FK_96f2b7ad84c43fa154aa15f9292\` FOREIGN KEY (\`bundle_id\`) REFERENCES \`product_bundles\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_bundle_items\` ADD CONSTRAINT \`FK_44e25517746aea4e043d0cbe459\` FOREIGN KEY (\`variant_id\`) REFERENCES \`product_variants\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`coupon_products\` ADD CONSTRAINT \`FK_edd5b3b5e912ada7e6d28277e2c\` FOREIGN KEY (\`coupon_id\`) REFERENCES \`coupons\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`coupon_products\` ADD CONSTRAINT \`FK_4897e96fb4b70bd6ac1d4735bae\` FOREIGN KEY (\`product_id\`) REFERENCES \`products\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`coupon_categories\` ADD CONSTRAINT \`FK_4746aa0d652b072947823dbaf48\` FOREIGN KEY (\`coupon_id\`) REFERENCES \`coupons\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`coupon_categories\` ADD CONSTRAINT \`FK_c53cdd152a176ce12653afe1aa6\` FOREIGN KEY (\`category_id\`) REFERENCES \`categories\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`categories\` ADD CONSTRAINT \`FK_88cea2dc9c31951d06437879b40\` FOREIGN KEY (\`parent_id\`) REFERENCES \`categories\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_media\` ADD CONSTRAINT \`FK_e6bb4a69096db4f6a1f5bada151\` FOREIGN KEY (\`product_id\`) REFERENCES \`products\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_media\` ADD CONSTRAINT \`FK_b0895b1d84d747625a54b7fe9cf\` FOREIGN KEY (\`media_id\`) REFERENCES \`media\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`reviews\` ADD CONSTRAINT \`FK_728447781a30bc3fcfe5c2f1cdf\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`reviews\` ADD CONSTRAINT \`FK_9482e9567d8dcc2bc615981ef44\` FOREIGN KEY (\`product_id\`) REFERENCES \`products\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`catalog_items\` ADD CONSTRAINT \`FK_4a23ef26306953669479aa94a73\` FOREIGN KEY (\`catalog_id\`) REFERENCES \`catalogs\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`catalog_items\` ADD CONSTRAINT \`FK_f727c22f3c1af3da5c6ade04f04\` FOREIGN KEY (\`product_id\`) REFERENCES \`products\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`catalog_items\` ADD CONSTRAINT \`FK_25dfa6e9e23791a6a8d4ed903b6\` FOREIGN KEY (\`variant_id\`) REFERENCES \`product_variants\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`recently_viewed_products\` ADD CONSTRAINT \`FK_6d04fcf6986d4836d4d5984a80a\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`recently_viewed_products\` ADD CONSTRAINT \`FK_54000f3a17e4dd121dec5f4277e\` FOREIGN KEY (\`product_id\`) REFERENCES \`products\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`products\` ADD CONSTRAINT \`FK_25d4cf615a46adad6cf294939ba\` FOREIGN KEY (\`primary_category_id\`) REFERENCES \`categories\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`products\` ADD CONSTRAINT \`FK_1530a6f15d3c79d1b70be98f2be\` FOREIGN KEY (\`brand_id\`) REFERENCES \`brands\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_specifications\` ADD CONSTRAINT \`FK_e1acdfdecfde64e57b91b7256e8\` FOREIGN KEY (\`product_id\`) REFERENCES \`products\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_specifications\` ADD CONSTRAINT \`FK_a2642241be0276b5ebc89928fb6\` FOREIGN KEY (\`attribute_id\`) REFERENCES \`attributes\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_specifications\` ADD CONSTRAINT \`FK_9c55c148c55e4332b693ca405ab\` FOREIGN KEY (\`attribute_value_id\`) REFERENCES \`attribute_values\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`attribute_values\` ADD CONSTRAINT \`FK_be02d0f6a15bc7a0d835f832b62\` FOREIGN KEY (\`attribute_id\`) REFERENCES \`attributes\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`variant_attribute_values\` ADD CONSTRAINT \`FK_5df07e5f75117c9eca2c2ba5051\` FOREIGN KEY (\`variant_id\`) REFERENCES \`product_variants\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`variant_attribute_values\` ADD CONSTRAINT \`FK_c714239ff4355d5e4dbfed5d196\` FOREIGN KEY (\`attribute_value_id\`) REFERENCES \`attribute_values\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`inventory_stocks\` ADD CONSTRAINT \`FK_b90dfb572267237b900aa97624d\` FOREIGN KEY (\`variant_id\`) REFERENCES \`product_variants\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`inventory_stocks\` ADD CONSTRAINT \`FK_e289482eb84af9a1b6cae82be36\` FOREIGN KEY (\`warehouse_id\`) REFERENCES \`warehouses\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`inventory_movements\` ADD CONSTRAINT \`FK_1bb851d7c7ef2435fad91cae453\` FOREIGN KEY (\`variant_id\`) REFERENCES \`product_variants\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`inventory_movements\` ADD CONSTRAINT \`FK_944a043fd68cb41c7a9f6db160c\` FOREIGN KEY (\`warehouse_id\`) REFERENCES \`warehouses\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`order_shipping_addresses\` ADD CONSTRAINT \`FK_9bef1cd4593bca3e156dbeeb81e\` FOREIGN KEY (\`order_id\`) REFERENCES \`orders\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`payment_transactions\` ADD CONSTRAINT \`FK_1f4dd90aece142a3a591cf4334b\` FOREIGN KEY (\`payment_id\`) REFERENCES \`payments\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`payments\` ADD CONSTRAINT \`FK_b2f7b823a21562eeca20e72b006\` FOREIGN KEY (\`order_id\`) REFERENCES \`orders\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`order_shipments\` ADD CONSTRAINT \`FK_2b9ea202e8ed0c57ae7896f6581\` FOREIGN KEY (\`order_id\`) REFERENCES \`orders\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`order_shipments\` ADD CONSTRAINT \`FK_fcfe8a92f562f53bd249c8bb42c\` FOREIGN KEY (\`shipping_method_id\`) REFERENCES \`shipping_methods\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`orders\` ADD CONSTRAINT \`FK_a922b820eeef29ac1c6800e826a\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`order_items\` ADD CONSTRAINT \`FK_145532db85752b29c57d2b7b1f1\` FOREIGN KEY (\`order_id\`) REFERENCES \`orders\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`order_items\` ADD CONSTRAINT \`FK_db2d0ea722e16e0fe8ab3bce111\` FOREIGN KEY (\`variant_id\`) REFERENCES \`product_variants\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_variants\` ADD CONSTRAINT \`FK_6343513e20e2deab45edfce1316\` FOREIGN KEY (\`product_id\`) REFERENCES \`products\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`cart_items\` ADD CONSTRAINT \`FK_6385a745d9e12a89b859bb25623\` FOREIGN KEY (\`cart_id\`) REFERENCES \`carts\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`cart_items\` ADD CONSTRAINT \`FK_ede780fc2b865d1d1323e598038\` FOREIGN KEY (\`variant_id\`) REFERENCES \`product_variants\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`carts\` ADD CONSTRAINT \`FK_2ec1c94a977b940d85a4f498aea\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`blog_post_media\` ADD CONSTRAINT \`FK_a0dc931968e74a7e9db575ba168\` FOREIGN KEY (\`post_id\`) REFERENCES \`blog_posts\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`blog_comments\` ADD CONSTRAINT \`FK_4e0b8959256b08ceb3d001f616b\` FOREIGN KEY (\`post_id\`) REFERENCES \`blog_posts\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`blog_comments\` ADD CONSTRAINT \`FK_c34a2a0bf1dcc3687871de1ff1e\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`blog_posts\` ADD CONSTRAINT \`FK_c3fc4a3a656aad74331acfcf2a9\` FOREIGN KEY (\`author_id\`) REFERENCES \`users\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`auth_accounts\` ADD CONSTRAINT \`FK_ec59c6a7dc808a04c4ae2f603f7\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`wishlist_items\` ADD CONSTRAINT \`FK_549f44d8b756e2690deb099f83b\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`wishlist_items\` ADD CONSTRAINT \`FK_177397e044732e7e9c0215cd5b7\` FOREIGN KEY (\`product_id\`) REFERENCES \`products\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_categories\` ADD CONSTRAINT \`FK_8748b4a0e8de6d266f2bbc877f6\` FOREIGN KEY (\`product_id\`) REFERENCES \`products\`(\`id\`) ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_categories\` ADD CONSTRAINT \`FK_9148da8f26fc248e77a387e3112\` FOREIGN KEY (\`category_id\`) REFERENCES \`categories\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`blog_post_categories\` ADD CONSTRAINT \`FK_06befd65b826e8f5df00b129efc\` FOREIGN KEY (\`post_id\`) REFERENCES \`blog_posts\`(\`id\`) ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE \`blog_post_categories\` ADD CONSTRAINT \`FK_1e83d05fe2947bde8fb0fb758ce\` FOREIGN KEY (\`category_id\`) REFERENCES \`blog_categories\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`blog_post_tags\` ADD CONSTRAINT \`FK_1de71966ca7ba3f4d0225db1255\` FOREIGN KEY (\`post_id\`) REFERENCES \`blog_posts\`(\`id\`) ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE \`blog_post_tags\` ADD CONSTRAINT \`FK_92c39b2147baa669d0a77344bd9\` FOREIGN KEY (\`tag_id\`) REFERENCES \`blog_tags\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE \`blog_post_tags\` DROP FOREIGN KEY \`FK_92c39b2147baa669d0a77344bd9\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`blog_post_tags\` DROP FOREIGN KEY \`FK_1de71966ca7ba3f4d0225db1255\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`blog_post_categories\` DROP FOREIGN KEY \`FK_1e83d05fe2947bde8fb0fb758ce\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`blog_post_categories\` DROP FOREIGN KEY \`FK_06befd65b826e8f5df00b129efc\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_categories\` DROP FOREIGN KEY \`FK_9148da8f26fc248e77a387e3112\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_categories\` DROP FOREIGN KEY \`FK_8748b4a0e8de6d266f2bbc877f6\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`wishlist_items\` DROP FOREIGN KEY \`FK_177397e044732e7e9c0215cd5b7\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`wishlist_items\` DROP FOREIGN KEY \`FK_549f44d8b756e2690deb099f83b\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`auth_accounts\` DROP FOREIGN KEY \`FK_ec59c6a7dc808a04c4ae2f603f7\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`blog_posts\` DROP FOREIGN KEY \`FK_c3fc4a3a656aad74331acfcf2a9\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`blog_comments\` DROP FOREIGN KEY \`FK_c34a2a0bf1dcc3687871de1ff1e\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`blog_comments\` DROP FOREIGN KEY \`FK_4e0b8959256b08ceb3d001f616b\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`blog_post_media\` DROP FOREIGN KEY \`FK_a0dc931968e74a7e9db575ba168\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`carts\` DROP FOREIGN KEY \`FK_2ec1c94a977b940d85a4f498aea\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`cart_items\` DROP FOREIGN KEY \`FK_ede780fc2b865d1d1323e598038\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`cart_items\` DROP FOREIGN KEY \`FK_6385a745d9e12a89b859bb25623\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_variants\` DROP FOREIGN KEY \`FK_6343513e20e2deab45edfce1316\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`order_items\` DROP FOREIGN KEY \`FK_db2d0ea722e16e0fe8ab3bce111\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`order_items\` DROP FOREIGN KEY \`FK_145532db85752b29c57d2b7b1f1\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`orders\` DROP FOREIGN KEY \`FK_a922b820eeef29ac1c6800e826a\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`order_shipments\` DROP FOREIGN KEY \`FK_fcfe8a92f562f53bd249c8bb42c\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`order_shipments\` DROP FOREIGN KEY \`FK_2b9ea202e8ed0c57ae7896f6581\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`payments\` DROP FOREIGN KEY \`FK_b2f7b823a21562eeca20e72b006\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`payment_transactions\` DROP FOREIGN KEY \`FK_1f4dd90aece142a3a591cf4334b\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`order_shipping_addresses\` DROP FOREIGN KEY \`FK_9bef1cd4593bca3e156dbeeb81e\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`inventory_movements\` DROP FOREIGN KEY \`FK_944a043fd68cb41c7a9f6db160c\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`inventory_movements\` DROP FOREIGN KEY \`FK_1bb851d7c7ef2435fad91cae453\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`inventory_stocks\` DROP FOREIGN KEY \`FK_e289482eb84af9a1b6cae82be36\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`inventory_stocks\` DROP FOREIGN KEY \`FK_b90dfb572267237b900aa97624d\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`variant_attribute_values\` DROP FOREIGN KEY \`FK_c714239ff4355d5e4dbfed5d196\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`variant_attribute_values\` DROP FOREIGN KEY \`FK_5df07e5f75117c9eca2c2ba5051\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`attribute_values\` DROP FOREIGN KEY \`FK_be02d0f6a15bc7a0d835f832b62\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_specifications\` DROP FOREIGN KEY \`FK_9c55c148c55e4332b693ca405ab\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_specifications\` DROP FOREIGN KEY \`FK_a2642241be0276b5ebc89928fb6\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_specifications\` DROP FOREIGN KEY \`FK_e1acdfdecfde64e57b91b7256e8\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`products\` DROP FOREIGN KEY \`FK_1530a6f15d3c79d1b70be98f2be\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`products\` DROP FOREIGN KEY \`FK_25d4cf615a46adad6cf294939ba\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`recently_viewed_products\` DROP FOREIGN KEY \`FK_54000f3a17e4dd121dec5f4277e\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`recently_viewed_products\` DROP FOREIGN KEY \`FK_6d04fcf6986d4836d4d5984a80a\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`catalog_items\` DROP FOREIGN KEY \`FK_25dfa6e9e23791a6a8d4ed903b6\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`catalog_items\` DROP FOREIGN KEY \`FK_f727c22f3c1af3da5c6ade04f04\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`catalog_items\` DROP FOREIGN KEY \`FK_4a23ef26306953669479aa94a73\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`reviews\` DROP FOREIGN KEY \`FK_9482e9567d8dcc2bc615981ef44\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`reviews\` DROP FOREIGN KEY \`FK_728447781a30bc3fcfe5c2f1cdf\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_media\` DROP FOREIGN KEY \`FK_b0895b1d84d747625a54b7fe9cf\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_media\` DROP FOREIGN KEY \`FK_e6bb4a69096db4f6a1f5bada151\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`categories\` DROP FOREIGN KEY \`FK_88cea2dc9c31951d06437879b40\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`coupon_categories\` DROP FOREIGN KEY \`FK_c53cdd152a176ce12653afe1aa6\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`coupon_categories\` DROP FOREIGN KEY \`FK_4746aa0d652b072947823dbaf48\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`coupon_products\` DROP FOREIGN KEY \`FK_4897e96fb4b70bd6ac1d4735bae\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`coupon_products\` DROP FOREIGN KEY \`FK_edd5b3b5e912ada7e6d28277e2c\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_bundle_items\` DROP FOREIGN KEY \`FK_44e25517746aea4e043d0cbe459\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_bundle_items\` DROP FOREIGN KEY \`FK_96f2b7ad84c43fa154aa15f9292\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_price_history\` DROP FOREIGN KEY \`FK_a16d35fd18ba21ee968a0081625\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_relations\` DROP FOREIGN KEY \`FK_4b1d79cf6757f8cb7559f79e5a3\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_relations\` DROP FOREIGN KEY \`FK_b355e289844b41b0a41dd425bf4\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`addresses\` DROP FOREIGN KEY \`FK_16aac8a9f6f9c1dd6bcb75ec023\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_92c39b2147baa669d0a77344bd\` ON \`blog_post_tags\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_1de71966ca7ba3f4d0225db125\` ON \`blog_post_tags\``,
    );
    await queryRunner.query(`DROP TABLE \`blog_post_tags\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_1e83d05fe2947bde8fb0fb758c\` ON \`blog_post_categories\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_06befd65b826e8f5df00b129ef\` ON \`blog_post_categories\``,
    );
    await queryRunner.query(`DROP TABLE \`blog_post_categories\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_9148da8f26fc248e77a387e311\` ON \`product_categories\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_8748b4a0e8de6d266f2bbc877f\` ON \`product_categories\``,
    );
    await queryRunner.query(`DROP TABLE \`product_categories\``);
    await queryRunner.query(`DROP TABLE \`auth_policies\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_cc8fedf2abf0ac6c445385a8f9\` ON \`otp_requests\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_a20e504abc643e0958b55a4e7a\` ON \`otp_requests\``,
    );
    await queryRunner.query(`DROP TABLE \`otp_requests\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_fe66ca6a86dc94233e5d778953\` ON \`pages\``,
    );
    await queryRunner.query(`DROP TABLE \`pages\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_c8e2e03f6ca601b6e2c70e5caa\` ON \`search_index\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_5b6729fcf1db8a4f89fe8d1b5b\` ON \`search_index\``,
    );
    await queryRunner.query(`DROP TABLE \`search_index\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_0758d5f4ab2584bb7d56e05494\` ON \`seo_metadata\``,
    );
    await queryRunner.query(`DROP TABLE \`seo_metadata\``);
    await queryRunner.query(`DROP TABLE \`url_redirects\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_e0584a3664156caa678765afad\` ON \`wishlist_items\``,
    );
    await queryRunner.query(`DROP TABLE \`wishlist_items\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_d376a9f93bba651f32a2c03a7d\` ON \`users\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_97672ac88f789774dd47f7c8be\` ON \`users\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_3676155292d72c67cd4e090514\` ON \`users\``,
    );
    await queryRunner.query(`DROP TABLE \`users\``);
    await queryRunner.query(
      `DROP INDEX \`uq_auth_accounts_user_provider\` ON \`auth_accounts\``,
    );
    await queryRunner.query(
      `DROP INDEX \`uq_auth_accounts_provider_account\` ON \`auth_accounts\``,
    );
    await queryRunner.query(`DROP TABLE \`auth_accounts\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_5b2818a2c45c3edb9991b1c7a5\` ON \`blog_posts\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_25b58df8fe79e9dce9cc4c770d\` ON \`blog_posts\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_3afb038910c292e0fea4557445\` ON \`blog_posts\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_c3fc4a3a656aad74331acfcf2a\` ON \`blog_posts\``,
    );
    await queryRunner.query(`DROP TABLE \`blog_posts\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_46e1775482b4b40e43c7f83522\` ON \`blog_comments\``,
    );
    await queryRunner.query(`DROP TABLE \`blog_comments\``);
    await queryRunner.query(`DROP TABLE \`blog_post_media\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_afc33ebb304bb6ee9dc0a26c5d\` ON \`blog_tags\``,
    );
    await queryRunner.query(`DROP TABLE \`blog_tags\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_903a6ea496e83ba9bec10af583\` ON \`blog_categories\``,
    );
    await queryRunner.query(`DROP TABLE \`blog_categories\``);
    await queryRunner.query(
      `DROP INDEX \`REL_2ec1c94a977b940d85a4f498ae\` ON \`carts\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_2ec1c94a977b940d85a4f498ae\` ON \`carts\``,
    );
    await queryRunner.query(`DROP TABLE \`carts\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_d1a62275445322e93824d33dbf\` ON \`cart_items\``,
    );
    await queryRunner.query(`DROP TABLE \`cart_items\``);
    await queryRunner.query(
      `DROP INDEX \`uq_product_variants_sku\` ON \`product_variants\``,
    );
    await queryRunner.query(`DROP TABLE \`product_variants\``);
    await queryRunner.query(`DROP TABLE \`order_items\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_75eba1c6b1a66b09f2a97e6927\` ON \`orders\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_fbfc1475fc6797244d160068cb\` ON \`orders\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_d39dd89d89fe12aa86872b7865\` ON \`orders\``,
    );
    await queryRunner.query(`DROP TABLE \`orders\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_2b9ea202e8ed0c57ae7896f658\` ON \`order_shipments\``,
    );
    await queryRunner.query(`DROP TABLE \`order_shipments\``);
    await queryRunner.query(`DROP TABLE \`shipping_methods\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_b2f7b823a21562eeca20e72b00\` ON \`payments\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_539438bb24f0ae596bc58deeb1\` ON \`payments\``,
    );
    await queryRunner.query(`DROP TABLE \`payments\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_d30368a13da5f56189b8cb8a1f\` ON \`payment_transactions\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_96ea934f4b13efa9e517ad3122\` ON \`payment_transactions\``,
    );
    await queryRunner.query(`DROP TABLE \`payment_transactions\``);
    await queryRunner.query(
      `DROP INDEX \`REL_9bef1cd4593bca3e156dbeeb81\` ON \`order_shipping_addresses\``,
    );
    await queryRunner.query(`DROP TABLE \`order_shipping_addresses\``);
    await queryRunner.query(
      `DROP INDEX \`idx_inventory_movements_variant_created\` ON \`inventory_movements\``,
    );
    await queryRunner.query(
      `DROP INDEX \`idx_inventory_movements_warehouse_created\` ON \`inventory_movements\``,
    );
    await queryRunner.query(`DROP TABLE \`inventory_movements\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_d8b96d60ff9a288f5ed862280d\` ON \`warehouses\``,
    );
    await queryRunner.query(`DROP TABLE \`warehouses\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_5a5b489abf9da82b3176b14906\` ON \`inventory_stocks\``,
    );
    await queryRunner.query(`DROP TABLE \`inventory_stocks\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_82eb016987ab53367e1a442c9a\` ON \`variant_attribute_values\``,
    );
    await queryRunner.query(`DROP TABLE \`variant_attribute_values\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_e1f06829f9d8ec2b764be5ab9f\` ON \`attribute_values\``,
    );
    await queryRunner.query(`DROP TABLE \`attribute_values\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_8723dbad2f74effbdc23b05620\` ON \`attributes\``,
    );
    await queryRunner.query(`DROP TABLE \`attributes\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_3d20863abb127e8c9bdfa7a07c\` ON \`product_specifications\``,
    );
    await queryRunner.query(`DROP TABLE \`product_specifications\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_464f927ae360106b783ed0b410\` ON \`products\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_a10d2d8dc937d588cc4b221838\` ON \`products\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_a2028e8a2287f1fc8dfc106e65\` ON \`products\``,
    );
    await queryRunner.query(`DROP TABLE \`products\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_a331ee479ca45a981563b24ea9\` ON \`recently_viewed_products\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_b6fed2e866ec9acc58149a0501\` ON \`recently_viewed_products\``,
    );
    await queryRunner.query(`DROP TABLE \`recently_viewed_products\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_1f9f71536dd8d2c6c3b949d02e\` ON \`catalog_items\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_f727c22f3c1af3da5c6ade04f0\` ON \`catalog_items\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_25dfa6e9e23791a6a8d4ed903b\` ON \`catalog_items\``,
    );
    await queryRunner.query(`DROP TABLE \`catalog_items\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_1b212137ae6edc1d4a705ab5ce\` ON \`catalogs\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_1f45f6b9434dd4232a6dea7cb9\` ON \`catalogs\``,
    );
    await queryRunner.query(`DROP TABLE \`catalogs\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_43968e5855f331f4f1355a3fb2\` ON \`reviews\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_aa17633b6f91f0856429b1ed0e\` ON \`reviews\``,
    );
    await queryRunner.query(`DROP TABLE \`reviews\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_9cd87ddf6e55e7eb21ca22901b\` ON \`product_media\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_eef4bb9523ff6a73e3433e4511\` ON \`product_media\``,
    );
    await queryRunner.query(`DROP TABLE \`product_media\``);
    await queryRunner.query(`DROP TABLE \`media\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_b15428f362be2200922952dc26\` ON \`brands\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_add3b321a51ea6876d532b7371\` ON \`brands\``,
    );
    await queryRunner.query(`DROP TABLE \`brands\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_420d9f679d41281f282f5bc7d0\` ON \`categories\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_88cea2dc9c31951d06437879b4\` ON \`categories\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_1d39e869586075f4d4f22fe901\` ON \`categories\``,
    );
    await queryRunner.query(`DROP TABLE \`categories\``);
    await queryRunner.query(`DROP TABLE \`coupon_categories\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_e025109230e82925843f2a14c4\` ON \`coupons\``,
    );
    await queryRunner.query(`DROP TABLE \`coupons\``);
    await queryRunner.query(`DROP TABLE \`coupon_products\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_073808b7329692790ef8d0f51d\` ON \`product_bundles\``,
    );
    await queryRunner.query(`DROP TABLE \`product_bundles\``);
    await queryRunner.query(`DROP TABLE \`product_bundle_items\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_c2c61e56a722b738d34d7feae4\` ON \`product_price_history\``,
    );
    await queryRunner.query(`DROP TABLE \`product_price_history\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_ee58f4788f86b7c3b2269e69c1\` ON \`product_relations\``,
    );
    await queryRunner.query(`DROP TABLE \`product_relations\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_16aac8a9f6f9c1dd6bcb75ec02\` ON \`addresses\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_c26acfca231112e71ea52d1be8\` ON \`addresses\``,
    );
    await queryRunner.query(`DROP TABLE \`addresses\``);
  }
}
