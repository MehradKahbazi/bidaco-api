import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Reads and validates the COUNT(*) result returned by a migration query.
 *
 * @param result Raw result returned by QueryRunner.query.
 * @returns The validated count as a number.
 * @throws If the query result does not contain a valid count.
 */
function readCountResult(result: unknown): number {
  if (!Array.isArray(result) || result.length === 0) {
    throw new Error('Invalid COUNT query result.');
  }

  const firstRow: unknown = result[0];

  if (
    typeof firstRow !== 'object' ||
    firstRow === null ||
    !('count' in firstRow)
  ) {
    throw new Error('COUNT query result does not contain a count field.');
  }

  const countValue: unknown = firstRow.count;

  if (typeof countValue !== 'string' && typeof countValue !== 'number') {
    throw new Error('COUNT query returned an invalid count value.');
  }

  const count = Number(countValue);

  if (!Number.isSafeInteger(count) || count < 0) {
    throw new Error('COUNT query returned an invalid count value.');
  }

  return count;
}

/**
 * Adds support for gateway-independent manual payment records.
 *
 * Existing payments remain classified as GATEWAY payments.
 * Manual payments can be stored without a gateway provider.
 */
export class AddManualPaymentSupport1796537509839 implements MigrationInterface {
  name = 'AddManualPaymentSupport1796537509839';

  /**
   * Applies the manual payment schema changes.
   *
   * @param queryRunner TypeORM migration query runner.
   */
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`payments\`
      ADD COLUMN \`payment_method\`
        enum('MANUAL', 'GATEWAY')
        NOT NULL DEFAULT 'GATEWAY',
      MODIFY COLUMN \`gateway\`
        enum('ZARINPAL', 'IDPAY')
        NULL
    `);

    await queryRunner.query(`
      ALTER TABLE \`payments\`
      ADD CONSTRAINT \`CHK_payments_method_gateway_consistency\`
      CHECK (
        (\`payment_method\` = 'MANUAL' AND \`gateway\` IS NULL)
        OR
        (\`payment_method\` = 'GATEWAY' AND \`gateway\` IS NOT NULL)
      )
    `);

    await queryRunner.query(`
      ALTER TABLE \`payment_transactions\`
      ADD COLUMN \`performed_by_user_id\` int NULL,
      ADD COLUMN \`note\` text NULL,
      ADD INDEX \`IDX_fd7f2334b0d8699bea25ab7112\`
        (\`performed_by_user_id\`)
    `);
  }

  /**
   * Reverts the manual payment schema changes.
   *
   * Rollback is blocked if manual payment records or payment transaction
   * audit data exist, preventing irreversible data loss.
   *
   * @param queryRunner TypeORM migration query runner.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    const manualPaymentsResult: unknown = await queryRunner.query(`
      SELECT COUNT(*) AS count
      FROM \`payments\`
      WHERE \`payment_method\` = 'MANUAL'
    `);

    const manualPaymentsCount = readCountResult(manualPaymentsResult);

    if (manualPaymentsCount > 0) {
      throw new Error(
        `Cannot revert manual payment support: ${manualPaymentsCount} MANUAL payment record(s) exist.`,
      );
    }

    const notesResult: unknown = await queryRunner.query(`
      SELECT COUNT(*) AS count
      FROM \`payment_transactions\`
      WHERE \`note\` IS NOT NULL
    `);

    const notesCount = readCountResult(notesResult);

    if (notesCount > 0) {
      throw new Error(
        `Cannot revert manual payment support: ${notesCount} payment transaction note(s) exist.`,
      );
    }

    const performedByResult: unknown = await queryRunner.query(`
      SELECT COUNT(*) AS count
      FROM \`payment_transactions\`
      WHERE \`performed_by_user_id\` IS NOT NULL
    `);

    const performedByCount = readCountResult(performedByResult);

    if (performedByCount > 0) {
      throw new Error(
        `Cannot revert manual payment support: ${performedByCount} payment transaction audit record(s) exist.`,
      );
    }

    await queryRunner.query(`
      ALTER TABLE \`payment_transactions\`
      DROP INDEX \`IDX_fd7f2334b0d8699bea25ab7112\`,
      DROP COLUMN \`note\`,
      DROP COLUMN \`performed_by_user_id\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`payments\`
      DROP CHECK \`CHK_payments_method_gateway_consistency\`,
      MODIFY COLUMN \`gateway\`
        enum('ZARINPAL', 'IDPAY')
        NOT NULL,
      DROP COLUMN \`payment_method\`
    `);
  }
}
