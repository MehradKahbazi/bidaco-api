import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds coupon usage tracking and coupon snapshots to customer orders.
 *
 * @remarks
 * Creates the coupon_usages table to track coupon reservations,
 * successful consumption, and released reservations.
 *
 * Adds coupon references and a coupon code snapshot to orders so
 * the applied discount can be traced even if coupon details change.
 *
 * Foreign keys use RESTRICT to preserve historical coupon usage,
 * order, and user records.
 */
export class AddCouponUsageAndOrderCouponSnapshot1797072185511 implements MigrationInterface {
  /**
   * Migration identifier used by TypeORM.
   */
  name = 'AddCouponUsageAndOrderCouponSnapshot1797072185511';

  /**
   * Applies coupon usage tracking and order coupon snapshot changes.
   *
   * @param queryRunner - TypeORM query runner used to execute migration queries.
   * @returns Promise resolved after all schema changes are applied.
   */
  public async up(queryRunner: QueryRunner): Promise<void> {
    /**
     * Creates the coupon usage history table.
     *
     * Each record represents a coupon reservation associated with
     * a customer and an order.
     *
     * The unique coupon/order index prevents the same coupon from
     * being recorded more than once for the same order.
     *
     * Status values:
     * - RESERVED: Coupon usage is reserved for a pending order.
     * - CONSUMED: Coupon usage has been finalized.
     * - RELEASED: Coupon reservation has been released.
     */
    await queryRunner.query(`
      CREATE TABLE \`coupon_usages\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`coupon_id\` int NOT NULL,
        \`order_id\` int NOT NULL,
        \`user_id\` int NOT NULL,
        \`discount_amount\` decimal(15,0) NOT NULL,
        \`status\` enum ('RESERVED', 'CONSUMED', 'RELEASED') NOT NULL DEFAULT 'RESERVED',
        \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        INDEX \`IDX_coupon_usages_user_status\` (\`user_id\`, \`status\`),
        INDEX \`IDX_coupon_usages_coupon_status\` (\`coupon_id\`, \`status\`),
        UNIQUE INDEX \`UQ_coupon_usages_coupon_order\` (\`coupon_id\`, \`order_id\`),
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB
    `);

    /**
     * Adds the coupon relation to orders.
     *
     * The nullable column allows existing orders and orders without
     * an applied coupon to remain valid.
     */
    await queryRunner.query(`
      ALTER TABLE \`orders\`
      ADD \`coupon_id\` int NULL
    `);

    /**
     * Stores the coupon code as an immutable order snapshot.
     *
     * This preserves the applied code even if the coupon code is
     * modified or the coupon is deactivated later.
     */
    await queryRunner.query(`
      ALTER TABLE \`orders\`
      ADD \`coupon_code\` varchar(80) NULL
    `);

    /**
     * Links orders to their applied coupons.
     *
     * RESTRICT prevents deleting a coupon that is referenced
     * by an existing order.
     */
    await queryRunner.query(`
      ALTER TABLE \`orders\`
      ADD CONSTRAINT \`FK_6284f0f60e4cb96c12ff96f0f15\`
      FOREIGN KEY (\`coupon_id\`)
      REFERENCES \`coupons\`(\`id\`)
      ON DELETE RESTRICT
      ON UPDATE NO ACTION
    `);

    /**
     * Links coupon usage records to their coupon definitions.
     *
     * RESTRICT preserves coupon definitions while usage history exists.
     */
    await queryRunner.query(`
      ALTER TABLE \`coupon_usages\`
      ADD CONSTRAINT \`FK_56491a0d0010feb079b964e23b4\`
      FOREIGN KEY (\`coupon_id\`)
      REFERENCES \`coupons\`(\`id\`)
      ON DELETE RESTRICT
      ON UPDATE NO ACTION
    `);

    /**
     * Links coupon usage records to their associated orders.
     *
     * RESTRICT prevents deleting orders that have coupon usage history.
     */
    await queryRunner.query(`
      ALTER TABLE \`coupon_usages\`
      ADD CONSTRAINT \`FK_f017af60a02209a6b045f673ca1\`
      FOREIGN KEY (\`order_id\`)
      REFERENCES \`orders\`(\`id\`)
      ON DELETE RESTRICT
      ON UPDATE NO ACTION
    `);

    /**
     * Links coupon usage records to the customers who used the coupons.
     *
     * RESTRICT preserves customer references in historical usage records.
     */
    await queryRunner.query(`
      ALTER TABLE \`coupon_usages\`
      ADD CONSTRAINT \`FK_579f1e1f0ccf35785bbbdebeb85\`
      FOREIGN KEY (\`user_id\`)
      REFERENCES \`users\`(\`id\`)
      ON DELETE RESTRICT
      ON UPDATE NO ACTION
    `);
  }

  /**
   * Reverts coupon usage tracking and order coupon snapshot changes.
   *
   * @param queryRunner - TypeORM query runner used to execute rollback queries.
   * @returns Promise resolved after all schema changes are reverted.
   *
   * @remarks
   * Foreign keys and indexes are removed before their underlying columns
   * and table to preserve dependency order.
   *
   * This operation permanently removes coupon usage history.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    /**
     * Removes the customer foreign key from coupon usage records.
     */
    await queryRunner.query(`
      ALTER TABLE \`coupon_usages\`
      DROP FOREIGN KEY \`FK_579f1e1f0ccf35785bbbdebeb85\`
    `);

    /**
     * Removes the order foreign key from coupon usage records.
     */
    await queryRunner.query(`
      ALTER TABLE \`coupon_usages\`
      DROP FOREIGN KEY \`FK_f017af60a02209a6b045f673ca1\`
    `);

    /**
     * Removes the coupon foreign key from coupon usage records.
     */
    await queryRunner.query(`
      ALTER TABLE \`coupon_usages\`
      DROP FOREIGN KEY \`FK_56491a0d0010feb079b964e23b4\`
    `);

    /**
     * Removes the coupon foreign key from orders.
     */
    await queryRunner.query(`
      ALTER TABLE \`orders\`
      DROP FOREIGN KEY \`FK_6284f0f60e4cb96c12ff96f0f15\`
    `);

    /**
     * Removes the coupon code snapshot column from orders.
     */
    await queryRunner.query(`
      ALTER TABLE \`orders\`
      DROP COLUMN \`coupon_code\`
    `);

    /**
     * Removes the coupon relation column from orders.
     */
    await queryRunner.query(`
      ALTER TABLE \`orders\`
      DROP COLUMN \`coupon_id\`
    `);

    /**
     * Removes the unique coupon/order usage index.
     */
    await queryRunner.query(`
      DROP INDEX \`UQ_coupon_usages_coupon_order\`
      ON \`coupon_usages\`
    `);

    /**
     * Removes the coupon/status lookup index.
     */
    await queryRunner.query(`
      DROP INDEX \`IDX_coupon_usages_coupon_status\`
      ON \`coupon_usages\`
    `);

    /**
     * Removes the user/status lookup index.
     */
    await queryRunner.query(`
      DROP INDEX \`IDX_coupon_usages_user_status\`
      ON \`coupon_usages\`
    `);

    /**
     * Drops the coupon usage table and its historical records.
     */
    await queryRunner.query(`
      DROP TABLE \`coupon_usages\`
    `);
  }
}
