import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds an immutable delivery information snapshot to bulk order requests.
 *
 * @remarks
 * The snapshot preserves the address and shipping method selected at the
 * time of request creation. The column is nullable to keep existing
 * requests compatible with the new schema.
 */
export class AddBulkOrderRequestDeliverySnapshot1796828301696 implements MigrationInterface {
  /**
   * Migration identifier used by TypeORM.
   */
  name = 'AddBulkOrderRequestDeliverySnapshot1796828301696';

  /**
   * Adds the JSON column used to store delivery snapshots.
   *
   * @param queryRunner TypeORM query runner.
   */
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      ADD \`delivery_snapshot\` json NULL
    `);
  }

  /**
   * Removes the delivery snapshot column.
   *
   * @param queryRunner TypeORM query runner.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      DROP COLUMN \`delivery_snapshot\`
    `);
  }
}
