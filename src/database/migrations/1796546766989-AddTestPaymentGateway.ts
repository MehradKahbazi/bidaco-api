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
 * Adds TEST as a supported payment gateway.
 *
 * TEST is used only while a real payment gateway has not yet
 * been integrated.
 */
export class AddTestPaymentGateway1796546766989 implements MigrationInterface {
  name = 'AddTestPaymentGateway1796546766989';

  /**
   * Adds TEST to the supported payment gateway values.
   *
   * @param queryRunner TypeORM migration query runner.
   */
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`payments\`
      MODIFY COLUMN \`gateway\`
        enum('ZARINPAL', 'IDPAY', 'TEST')
        NULL
    `);
  }

  /**
   * Removes TEST from the supported payment gateway values.
   *
   * Rollback is blocked while TEST payment records exist.
   *
   * @param queryRunner TypeORM migration query runner.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    const result: unknown = await queryRunner.query(`
      SELECT COUNT(*) AS count
      FROM \`payments\`
      WHERE \`gateway\` = 'TEST'
    `);

    const testPaymentsCount = readCountResult(result);

    if (testPaymentsCount > 0) {
      throw new Error(
        `Cannot revert TEST payment gateway: ${testPaymentsCount} TEST payment record(s) exist.`,
      );
    }

    await queryRunner.query(`
      ALTER TABLE \`payments\`
      MODIFY COLUMN \`gateway\`
        enum('ZARINPAL', 'IDPAY')
        NULL
    `);
  }
}
