import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds idempotency support to orders and bulk order requests.
 *
 * @remarks
 * This migration introduces an idempotency key and a payload hash
 * for both checkout resource types.
 *
 * The idempotency key prevents duplicate resource creation when
 * a client retries a request after a timeout or an uncertain response.
 *
 * The payload hash allows the application to detect requests that
 * reuse an existing idempotency key with different input data.
 *
 * Both columns are nullable to maintain compatibility with records
 * created before this migration.
 *
 * MySQL unique indexes allow multiple rows with NULL values, so
 * existing records do not conflict with the new unique constraints.
 *
 * @see Order
 * @see BulkOrderRequest
 */
export class AddCheckoutIdempotency1796633576199 implements MigrationInterface {
  /**
   * Identifies this migration in the TypeORM migration history.
   *
   * @remarks
   * This value must remain consistent with the migration class name.
   *
   * @defaultValue AddCheckoutIdempotency1796633576199
   */
  name = 'AddCheckoutIdempotency1796633576199';

  /**
   * Applies idempotency columns and unique indexes.
   *
   * @param queryRunner - Executes the migration queries.
   *
   * @returns A promise that resolves when all schema changes are applied.
   *
   * @remarks
   * Adds nullable idempotency fields to both resource tables and creates
   * composite unique indexes scoped to each resource owner.
   */
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`orders\`
      ADD \`idempotency_key\` varchar(36) NULL
    `);

    await queryRunner.query(`
      ALTER TABLE \`orders\`
      ADD \`idempotency_payload_hash\` char(64) NULL
    `);

    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      ADD \`idempotency_key\` varchar(36) NULL
    `);

    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      ADD \`idempotency_payload_hash\` char(64) NULL
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX \`UQ_orders_user_idempotency_key\`
      ON \`orders\` (\`user_id\`, \`idempotency_key\`)
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX \`UQ_bulk_order_requests_customer_idempotency_key\`
      ON \`bulk_order_requests\` (\`customer_id\`, \`idempotency_key\`)
    `);
  }

  /**
   * Reverts the idempotency schema changes.
   *
   * @param queryRunner - Executes the rollback queries.
   *
   * @returns A promise that resolves when all schema changes are reverted.
   *
   * @remarks
   * Drops the composite unique indexes before removing their associated
   * idempotency columns.
   *
   * This operation permanently removes the idempotency data stored
   * in these columns.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX \`UQ_bulk_order_requests_customer_idempotency_key\`
      ON \`bulk_order_requests\`
    `);

    await queryRunner.query(`
      DROP INDEX \`UQ_orders_user_idempotency_key\`
      ON \`orders\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      DROP COLUMN \`idempotency_payload_hash\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`bulk_order_requests\`
      DROP COLUMN \`idempotency_key\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`orders\`
      DROP COLUMN \`idempotency_payload_hash\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`orders\`
      DROP COLUMN \`idempotency_key\`
    `);
  }
}
