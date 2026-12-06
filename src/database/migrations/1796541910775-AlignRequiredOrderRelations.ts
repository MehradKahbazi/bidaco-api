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

  if (!Number.isFinite(count)) {
    throw new Error('COUNT query returned a non-finite count value.');
  }

  return count;
}

/**
 * Aligns required order relations with the current Order entities.
 *
 * The initial migration allowed NULL values for three relations that are
 * required by the current domain model.
 *
 * Existing data is checked before applying the schema changes.
 */
export class AlignRequiredOrderRelations1796541910775 implements MigrationInterface {
  name = 'AlignRequiredOrderRelations1796541910775';

  /**
   * Makes the order ownership and snapshot relations mandatory.
   *
   * Foreign keys are dropped, columns are modified, and foreign keys are
   * recreated in separate statements to avoid duplicate constraint errors.
   * Existing indexes are preserved.
   *
   * @param queryRunner TypeORM migration query runner.
   */
  public async up(queryRunner: QueryRunner): Promise<void> {
    const requiredRelations: Array<[string, string]> = [
      ['orders', 'user_id'],
      ['order_items', 'order_id'],
      ['order_shipping_addresses', 'order_id'],
    ];

    const nullChecks: Array<{
      table: string;
      column: string;
      count: number;
    }> = [];

    for (const [table, column] of requiredRelations) {
      const result: unknown = await queryRunner.query(`
        SELECT COUNT(*) AS count
        FROM \`${table}\`
        WHERE \`${column}\` IS NULL
      `);

      nullChecks.push({
        table,
        column,
        count: readCountResult(result),
      });
    }

    const invalidRelations = nullChecks.filter((item) => item.count > 0);

    if (invalidRelations.length > 0) {
      const details = invalidRelations
        .map(({ table, column, count }) => `${table}.${column}: ${count}`)
        .join(', ');

      throw new Error(
        `Cannot enforce required order relations while NULL values exist: ${details}`,
      );
    }

    await queryRunner.query(`
      ALTER TABLE \`orders\`
      DROP FOREIGN KEY \`FK_a922b820eeef29ac1c6800e826a\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`orders\`
      MODIFY COLUMN \`user_id\` int NOT NULL
    `);

    await queryRunner.query(`
      ALTER TABLE \`orders\`
      ADD CONSTRAINT \`FK_a922b820eeef29ac1c6800e826a\`
      FOREIGN KEY (\`user_id\`)
      REFERENCES \`users\`(\`id\`)
      ON DELETE RESTRICT
      ON UPDATE NO ACTION
    `);

    await queryRunner.query(`
      ALTER TABLE \`order_items\`
      DROP FOREIGN KEY \`FK_145532db85752b29c57d2b7b1f1\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`order_items\`
      MODIFY COLUMN \`order_id\` int NOT NULL
    `);

    await queryRunner.query(`
      ALTER TABLE \`order_items\`
      ADD CONSTRAINT \`FK_145532db85752b29c57d2b7b1f1\`
      FOREIGN KEY (\`order_id\`)
      REFERENCES \`orders\`(\`id\`)
      ON DELETE CASCADE
      ON UPDATE NO ACTION
    `);

    await queryRunner.query(`
      ALTER TABLE \`order_shipping_addresses\`
      DROP FOREIGN KEY \`FK_9bef1cd4593bca3e156dbeeb81e\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`order_shipping_addresses\`
      MODIFY COLUMN \`order_id\` int NOT NULL
    `);

    await queryRunner.query(`
      ALTER TABLE \`order_shipping_addresses\`
      ADD CONSTRAINT \`FK_9bef1cd4593bca3e156dbeeb81e\`
      FOREIGN KEY (\`order_id\`)
      REFERENCES \`orders\`(\`id\`)
      ON DELETE CASCADE
      ON UPDATE NO ACTION
    `);
  }

  /**
   * Restores the previous nullable schema.
   *
   * Foreign keys are dropped, columns are modified, and foreign keys are
   * recreated in separate statements. Existing indexes are preserved.
   *
   * @param queryRunner TypeORM migration query runner.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`order_shipping_addresses\`
      DROP FOREIGN KEY \`FK_9bef1cd4593bca3e156dbeeb81e\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`order_shipping_addresses\`
      MODIFY COLUMN \`order_id\` int NULL
    `);

    await queryRunner.query(`
      ALTER TABLE \`order_shipping_addresses\`
      ADD CONSTRAINT \`FK_9bef1cd4593bca3e156dbeeb81e\`
      FOREIGN KEY (\`order_id\`)
      REFERENCES \`orders\`(\`id\`)
      ON DELETE CASCADE
      ON UPDATE NO ACTION
    `);

    await queryRunner.query(`
      ALTER TABLE \`order_items\`
      DROP FOREIGN KEY \`FK_145532db85752b29c57d2b7b1f1\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`order_items\`
      MODIFY COLUMN \`order_id\` int NULL
    `);

    await queryRunner.query(`
      ALTER TABLE \`order_items\`
      ADD CONSTRAINT \`FK_145532db85752b29c57d2b7b1f1\`
      FOREIGN KEY (\`order_id\`)
      REFERENCES \`orders\`(\`id\`)
      ON DELETE CASCADE
      ON UPDATE NO ACTION
    `);

    await queryRunner.query(`
      ALTER TABLE \`orders\`
      DROP FOREIGN KEY \`FK_a922b820eeef29ac1c6800e826a\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`orders\`
      MODIFY COLUMN \`user_id\` int NULL
    `);

    await queryRunner.query(`
      ALTER TABLE \`orders\`
      ADD CONSTRAINT \`FK_a922b820eeef29ac1c6800e826a\`
      FOREIGN KEY (\`user_id\`)
      REFERENCES \`users\`(\`id\`)
      ON DELETE RESTRICT
      ON UPDATE NO ACTION
    `);
  }
}
