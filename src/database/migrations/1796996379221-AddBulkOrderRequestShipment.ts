import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds shipment and delivery lifecycle information to bulk order requests.
 *
 * @remarks
 * Adds shipment tracking information, shipment and delivery timestamps,
 * and administrator relations for shipment and delivery confirmation.
 *
 * Also extends the bulk order request status enum with SHIPPED and DELIVERED.
 *
 * The existing delivery_snapshot column is managed by the
 * AddBulkOrderRequestDeliverySnapshot migration and is intentionally
 * not modified here.
 */
export class AddBulkOrderRequestShipment1796996379221 implements MigrationInterface {
  /**
   * Migration identifier used by TypeORM.
   */
  name = 'AddBulkOrderRequestShipment1796996379221';

  /**
   * Adds shipment and delivery information to bulk order requests.
   *
   * @param queryRunner - TypeORM query runner.
   *
   * @remarks
   * The status index is temporarily dropped and recreated because
   * the indexed enum column is being modified.
   */
  public async up(queryRunner: QueryRunner): Promise<void> {
    /**
     * Adds the shipment tracking number.
     */
    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      ADD \`tracking_number\` varchar(150) NULL
    `);

    /**
     * Stores the date and time when the request was shipped.
     */
    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      ADD \`shipped_at\` datetime(6) NULL
    `);

    /**
     * Stores the date and time when the request was delivered.
     */
    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      ADD \`delivered_at\` datetime(6) NULL
    `);

    /**
     * Stores the administrator responsible for registering the shipment.
     */
    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      ADD \`shipped_by\` int NULL
    `);

    /**
     * Stores the administrator responsible for confirming delivery.
     */
    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      ADD \`delivered_by\` int NULL
    `);

    /**
     * Drops the existing status index before modifying its indexed column.
     */
    await queryRunner.query(`
      DROP INDEX \`IDX_bulk_order_requests_status_created_at\`
      ON \`bulk_order_requests\`
    `);

    /**
     * Adds SHIPPED and DELIVERED to the request lifecycle statuses.
     */
    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      CHANGE \`status\` \`status\`
      enum(
        'AWAITING_PAYMENT',
        'PAYMENT_UNDER_REVIEW',
        'CONFIRMED',
        'SHIPPED',
        'DELIVERED',
        'REJECTED',
        'CANCELLED'
      )
      NOT NULL DEFAULT 'AWAITING_PAYMENT'
    `);

    /**
     * Restores the index used for filtering requests by status and creation date.
     */
    await queryRunner.query(`
      CREATE INDEX \`IDX_bulk_order_requests_status_created_at\`
      ON \`bulk_order_requests\` (\`status\`, \`created_at\`)
    `);

    /**
     * Links the shipment administrator to the users table.
     *
     * If the administrator account is deleted, the reference is set to NULL.
     */
    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      ADD CONSTRAINT \`FK_bulk_order_requests_shipped_by\`
      FOREIGN KEY (\`shipped_by\`)
      REFERENCES \`users\`(\`id\`)
      ON DELETE SET NULL
      ON UPDATE NO ACTION
    `);

    /**
     * Links the delivery confirmation administrator to the users table.
     *
     * If the administrator account is deleted, the reference is set to NULL.
     */
    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      ADD CONSTRAINT \`FK_bulk_order_requests_delivered_by\`
      FOREIGN KEY (\`delivered_by\`)
      REFERENCES \`users\`(\`id\`)
      ON DELETE SET NULL
      ON UPDATE NO ACTION
    `);
  }

  /**
   * Reverts shipment and delivery lifecycle changes.
   *
   * @param queryRunner - TypeORM query runner.
   *
   * @remarks
   * Existing SHIPPED and DELIVERED requests are converted to CONFIRMED
   * before removing those enum values. This prevents MySQL enum conversion
   * errors when rolling back after shipment records have been created.
   *
   * Shipment metadata is permanently removed by this rollback.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    /**
     * Removes the delivery administrator foreign key.
     */
    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      DROP FOREIGN KEY \`FK_bulk_order_requests_delivered_by\`
    `);

    /**
     * Removes the shipment administrator foreign key.
     */
    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      DROP FOREIGN KEY \`FK_bulk_order_requests_shipped_by\`
    `);

    /**
     * Drops the status index before restoring the previous enum definition.
     */
    await queryRunner.query(`
      DROP INDEX \`IDX_bulk_order_requests_status_created_at\`
      ON \`bulk_order_requests\`
    `);

    /**
     * Maps shipment-related statuses to CONFIRMED before removing them.
     */
    await queryRunner.query(`
      UPDATE \`bulk_order_requests\`
      SET \`status\` = 'CONFIRMED'
      WHERE \`status\` IN ('SHIPPED', 'DELIVERED')
    `);

    /**
     * Restores the original request status enum.
     */
    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      CHANGE \`status\` \`status\`
      enum(
        'AWAITING_PAYMENT',
        'PAYMENT_UNDER_REVIEW',
        'CONFIRMED',
        'REJECTED',
        'CANCELLED'
      )
      NOT NULL DEFAULT 'AWAITING_PAYMENT'
    `);

    /**
     * Restores the original status index.
     */
    await queryRunner.query(`
      CREATE INDEX \`IDX_bulk_order_requests_status_created_at\`
      ON \`bulk_order_requests\` (\`status\`, \`created_at\`)
    `);

    /**
     * Removes the delivery administrator reference.
     */
    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      DROP COLUMN \`delivered_by\`
    `);

    /**
     * Removes the shipment administrator reference.
     */
    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      DROP COLUMN \`shipped_by\`
    `);

    /**
     * Removes the delivery timestamp.
     */
    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      DROP COLUMN \`delivered_at\`
    `);

    /**
     * Removes the shipment timestamp.
     */
    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      DROP COLUMN \`shipped_at\`
    `);

    /**
     * Removes the shipment tracking number.
     */
    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      DROP COLUMN \`tracking_number\`
    `);
  }
}
