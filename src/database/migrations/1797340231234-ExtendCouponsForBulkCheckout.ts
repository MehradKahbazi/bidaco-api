import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Extends coupon support to mixed retail and bulk checkouts.
 *
 * @remarks
 * Adds purchase-type applicability to coupons and stores coupon discounts
 * for bulk order requests.
 *
 * Coupon usage records can now reference an online order, a bulk request,
 * or both, while sharing one checkout idempotency key.
 */
export class ExtendCouponsForBulkCheckout1797340231234 implements MigrationInterface {
  name = 'ExtendCouponsForBulkCheckout1797340231234';

  /**
   * Applies the schema changes required for shared coupon usage
   * across retail and bulk checkout operations.
   *
   * @param queryRunner TypeORM query runner used to execute migration queries.
   * @returns A promise that resolves when all schema changes are applied.
   */
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      ADD \`coupon_id\` int NULL
    `);

    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      ADD \`coupon_code\` varchar(80) NULL
    `);

    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      ADD \`discount_amount\` decimal(15,0) NOT NULL DEFAULT '0'
    `);

    await queryRunner.query(`
      ALTER TABLE \`coupon_usages\`
      ADD \`bulk_order_request_id\` int NULL
    `);

    await queryRunner.query(`
      ALTER TABLE \`coupon_usages\`
      ADD \`checkout_idempotency_key\` varchar(36) NULL
    `);

    await queryRunner.query(`
      ALTER TABLE \`coupon_usages\`
      ADD \`retail_discount_amount\` decimal(15,0) NOT NULL DEFAULT '0'
    `);

    await queryRunner.query(`
      ALTER TABLE \`coupon_usages\`
      ADD \`bulk_discount_amount\` decimal(15,0) NOT NULL DEFAULT '0'
    `);

    await queryRunner.query(`
      ALTER TABLE \`coupons\`
      ADD \`applicability\` enum ('RETAIL', 'BULK', 'BOTH')
      NOT NULL DEFAULT 'BOTH'
    `);

    await queryRunner.query(`
      ALTER TABLE \`coupon_usages\`
      DROP FOREIGN KEY \`FK_f017af60a02209a6b045f673ca1\`
    `);

    await queryRunner.query(`
      DROP INDEX \`UQ_coupon_usages_coupon_order\`
      ON \`coupon_usages\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`coupon_usages\`
      CHANGE \`order_id\` \`order_id\` int NULL
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX \`UQ_coupon_usages_coupon_user_checkout\`
      ON \`coupon_usages\`
      (\`coupon_id\`, \`user_id\`, \`checkout_idempotency_key\`)
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX \`UQ_coupon_usages_coupon_order\`
      ON \`coupon_usages\`
      (\`coupon_id\`, \`order_id\`)
    `);

    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      ADD CONSTRAINT \`FK_bulk_order_requests_coupon\`
      FOREIGN KEY (\`coupon_id\`)
      REFERENCES \`coupons\`(\`id\`)
      ON DELETE RESTRICT
      ON UPDATE NO ACTION
    `);

    await queryRunner.query(`
      ALTER TABLE \`coupon_usages\`
      ADD CONSTRAINT \`FK_f017af60a02209a6b045f673ca1\`
      FOREIGN KEY (\`order_id\`)
      REFERENCES \`orders\`(\`id\`)
      ON DELETE RESTRICT
      ON UPDATE NO ACTION
    `);

    await queryRunner.query(`
      ALTER TABLE \`coupon_usages\`
      ADD CONSTRAINT \`FK_f2d571ed2d47b4dfd459c3e29d7\`
      FOREIGN KEY (\`bulk_order_request_id\`)
      REFERENCES \`bulk_order_requests\`(\`id\`)
      ON DELETE RESTRICT
      ON UPDATE NO ACTION
    `);
  }

  /**
   * Reverts the coupon changes introduced by this migration.
   *
   * @remarks
   * Rollback is blocked when a coupon usage has no associated online order.
   * Such records may represent valid bulk-only checkouts and cannot be
   * represented by the previous non-null order_id schema.
   *
   * @param queryRunner TypeORM query runner used to execute migration queries.
   * @returns A promise that resolves when the schema changes are reverted.
   * @throws Error when bulk-only coupon usage records prevent a safe rollback.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    const rawResult: unknown = await queryRunner.query(`
      SELECT COUNT(*) AS \`count\`
      FROM \`coupon_usages\`
      WHERE \`order_id\` IS NULL
    `);

    if (
      !Array.isArray(rawResult) ||
      rawResult.length === 0 ||
      typeof rawResult[0] !== 'object' ||
      rawResult[0] === null ||
      !('count' in rawResult[0])
    ) {
      throw new Error(
        'Failed to verify coupon usage records before migration rollback.',
      );
    }

    const countValue: unknown = rawResult[0].count;

    if (
      (typeof countValue === 'number' && countValue > 0) ||
      (typeof countValue === 'string' && Number(countValue) > 0)
    ) {
      throw new Error(
        'Cannot revert ExtendCouponsForBulkCheckout: coupon usage records without an online order exist. Resolve these records before rollback.',
      );
    }

    await queryRunner.query(`
      ALTER TABLE \`coupon_usages\`
      DROP FOREIGN KEY \`FK_f2d571ed2d47b4dfd459c3e29d7\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`coupon_usages\`
      DROP FOREIGN KEY \`FK_f017af60a02209a6b045f673ca1\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      DROP FOREIGN KEY \`FK_bulk_order_requests_coupon\`
    `);

    await queryRunner.query(`
      DROP INDEX \`UQ_coupon_usages_coupon_order\`
      ON \`coupon_usages\`
    `);

    await queryRunner.query(`
      DROP INDEX \`UQ_coupon_usages_coupon_user_checkout\`
      ON \`coupon_usages\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`coupon_usages\`
      CHANGE \`order_id\` \`order_id\` int NOT NULL
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX \`UQ_coupon_usages_coupon_order\`
      ON \`coupon_usages\`
      (\`coupon_id\`, \`order_id\`)
    `);

    await queryRunner.query(`
      ALTER TABLE \`coupon_usages\`
      ADD CONSTRAINT \`FK_f017af60a02209a6b045f673ca1\`
      FOREIGN KEY (\`order_id\`)
      REFERENCES \`orders\`(\`id\`)
      ON DELETE RESTRICT
      ON UPDATE NO ACTION
    `);

    await queryRunner.query(`
      ALTER TABLE \`coupons\`
      DROP COLUMN \`applicability\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`coupon_usages\`
      DROP COLUMN \`bulk_discount_amount\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`coupon_usages\`
      DROP COLUMN \`retail_discount_amount\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`coupon_usages\`
      DROP COLUMN \`checkout_idempotency_key\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`coupon_usages\`
      DROP COLUMN \`bulk_order_request_id\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      DROP COLUMN \`discount_amount\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      DROP COLUMN \`coupon_code\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      DROP COLUMN \`coupon_id\`
    `);
  }
}
