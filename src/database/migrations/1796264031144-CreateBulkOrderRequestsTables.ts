import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateBulkOrderRequestsTables1796264031144 implements MigrationInterface {
  name = 'CreateBulkOrderRequestsTables1796264031144';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE \`bulk_order_requests\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` datetime(0) NULL,

        \`request_number\` varchar(80) NOT NULL,
        \`status\` enum(
          'AWAITING_PAYMENT',
          'PAYMENT_UNDER_REVIEW',
          'CONFIRMED',
          'REJECTED',
          'CANCELLED'
        ) NOT NULL DEFAULT 'AWAITING_PAYMENT',

        \`subtotal\` decimal(15,0) NOT NULL,

        \`customer_note\` text NULL,
        \`admin_note\` text NULL,
        \`rejection_reason\` text NULL,

        \`reviewed_at\` datetime NULL,

        \`customer_id\` int NOT NULL,
        \`reviewed_by\` int NULL,

        PRIMARY KEY (\`id\`),
        UNIQUE INDEX \`UQ_bulk_order_requests_request_number\` (\`request_number\`),
        INDEX \`IDX_bulk_order_requests_customer_created_at\` (\`customer_id\`, \`created_at\`),
        INDEX \`IDX_bulk_order_requests_status_created_at\` (\`status\`, \`created_at\`)
      ) ENGINE=InnoDB
    `);

    await queryRunner.query(`
      CREATE TABLE \`bulk_order_request_items\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` datetime(0) NULL,

        \`product_id\` int NOT NULL,
        \`variant_id\` int NULL,

        \`product_name\` varchar(250) NOT NULL,
        \`sku\` varchar(100) NOT NULL,
        \`variant_title\` varchar(250) NULL,

        \`quantity\` int NOT NULL,
        \`unit_price\` decimal(15,0) NOT NULL,
        \`total_price\` decimal(15,0) NOT NULL,

        \`request_id\` int NOT NULL,

        PRIMARY KEY (\`id\`),
        INDEX \`IDX_bulk_order_request_items_request_created_at\` (\`request_id\`, \`created_at\`)
      ) ENGINE=InnoDB
    `);

    await queryRunner.query(`
      CREATE TABLE \`bulk_order_request_payment_evidences\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` datetime(0) NULL,

        \`source\` enum('CUSTOMER', 'ADMIN') NOT NULL,

        \`tracking_number\` varchar(150) NULL,
        \`receipt_media_id\` int NULL,
        \`description\` text NULL,

        \`status\` enum('PENDING', 'VERIFIED', 'REJECTED')
          NOT NULL DEFAULT 'PENDING',

        \`reviewed_at\` datetime NULL,
        \`review_note\` text NULL,

        \`request_id\` int NOT NULL,
        \`submitted_by_user_id\` int NOT NULL,
        \`reviewed_by_user_id\` int NULL,

        PRIMARY KEY (\`id\`),
        INDEX \`IDX_bulk_order_request_payment_evidences_request_created_at\`
          (\`request_id\`, \`created_at\`),
        INDEX \`IDX_bulk_order_request_payment_evidences_status_created_at\`
          (\`status\`, \`created_at\`)
      ) ENGINE=InnoDB
    `);

    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      ADD CONSTRAINT \`CHK_bulk_order_requests_subtotal_non_negative\`
      CHECK (\`subtotal\` >= 0)
    `);

    await queryRunner.query(`
      ALTER TABLE \`bulk_order_request_items\`
      ADD CONSTRAINT \`CHK_bulk_order_request_items_quantity_positive\`
      CHECK (\`quantity\` > 0),

      ADD CONSTRAINT \`CHK_bulk_order_request_items_unit_price_non_negative\`
      CHECK (\`unit_price\` >= 0),

      ADD CONSTRAINT \`CHK_bulk_order_request_items_total_price_non_negative\`
      CHECK (\`total_price\` >= 0),

      ADD CONSTRAINT \`CHK_bulk_order_request_items_total_matches\`
      CHECK (\`total_price\` = \`quantity\` * \`unit_price\`)
    `);

    await queryRunner.query(`
      ALTER TABLE \`bulk_order_request_payment_evidences\`
      ADD CONSTRAINT \`CHK_bulk_order_request_payment_evidences_has_proof\`
      CHECK (
        NULLIF(TRIM(\`tracking_number\`), '') IS NOT NULL
        OR \`receipt_media_id\` IS NOT NULL
      )
    `);

    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      ADD CONSTRAINT \`FK_bulk_order_requests_customer\`
      FOREIGN KEY (\`customer_id\`)
      REFERENCES \`users\`(\`id\`)
      ON DELETE RESTRICT
      ON UPDATE NO ACTION
    `);

    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      ADD CONSTRAINT \`FK_bulk_order_requests_reviewer\`
      FOREIGN KEY (\`reviewed_by\`)
      REFERENCES \`users\`(\`id\`)
      ON DELETE SET NULL
      ON UPDATE NO ACTION
    `);

    await queryRunner.query(`
      ALTER TABLE \`bulk_order_request_items\`
      ADD CONSTRAINT \`FK_bulk_order_request_items_request\`
      FOREIGN KEY (\`request_id\`)
      REFERENCES \`bulk_order_requests\`(\`id\`)
      ON DELETE CASCADE
      ON UPDATE NO ACTION
    `);

    await queryRunner.query(`
      ALTER TABLE \`bulk_order_request_items\`
      ADD CONSTRAINT \`FK_bulk_order_request_items_variant\`
      FOREIGN KEY (\`variant_id\`)
      REFERENCES \`product_variants\`(\`id\`)
      ON DELETE SET NULL
      ON UPDATE NO ACTION
    `);

    await queryRunner.query(`
      ALTER TABLE \`bulk_order_request_payment_evidences\`
      ADD CONSTRAINT \`FK_bulk_order_request_payment_evidences_request\`
      FOREIGN KEY (\`request_id\`)
      REFERENCES \`bulk_order_requests\`(\`id\`)
      ON DELETE CASCADE
      ON UPDATE NO ACTION
    `);

    await queryRunner.query(`
      ALTER TABLE \`bulk_order_request_payment_evidences\`
      ADD CONSTRAINT \`FK_bulk_order_request_payment_evidences_submitter\`
      FOREIGN KEY (\`submitted_by_user_id\`)
      REFERENCES \`users\`(\`id\`)
      ON DELETE RESTRICT
      ON UPDATE NO ACTION
    `);

    await queryRunner.query(`
      ALTER TABLE \`bulk_order_request_payment_evidences\`
      ADD CONSTRAINT \`FK_bulk_order_request_payment_evidences_media\`
      FOREIGN KEY (\`receipt_media_id\`)
      REFERENCES \`media\`(\`id\`)
      ON DELETE RESTRICT
      ON UPDATE NO ACTION
    `);

    await queryRunner.query(`
      ALTER TABLE \`bulk_order_request_payment_evidences\`
      ADD CONSTRAINT \`FK_bulk_order_request_payment_evidences_reviewer\`
      FOREIGN KEY (\`reviewed_by_user_id\`)
      REFERENCES \`users\`(\`id\`)
      ON DELETE SET NULL
      ON UPDATE NO ACTION
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE \`bulk_order_request_payment_evidences\`
    `);

    await queryRunner.query(`
      DROP TABLE \`bulk_order_request_items\`
    `);

    await queryRunner.query(`
      DROP TABLE \`bulk_order_requests\`
    `);
  }
}
