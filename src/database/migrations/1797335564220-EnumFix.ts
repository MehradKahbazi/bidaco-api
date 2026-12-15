import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds RECEIPT and ISSUE to the inventory movement type enum.
 *
 * These movement types distinguish manual stock receipts and issues
 * from corrective inventory adjustments.
 */
export class EnumFix1797335564220 implements MigrationInterface {
  name = 'EnumFix1797335564220';

  /**
   * Adds the RECEIPT and ISSUE values to the inventory movement enum.
   *
   * Existing movement types and records are preserved.
   *
   * @param queryRunner TypeORM query runner.
   * @returns A promise that resolves when the enum is updated.
   */
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE \`inventory_movements\` CHANGE \`type\` \`type\` enum ('PURCHASE', 'SALE', 'RETURN', 'RECEIPT', 'ISSUE', 'ADJUSTMENT', 'RESERVE', 'RELEASE') NOT NULL`,
    );
  }

  /**
   * Removes RECEIPT and ISSUE from the inventory movement enum.
   *
   * This rollback requires that no records use either of the removed
   * movement types, otherwise the migration may fail or lose data.
   *
   * @param queryRunner TypeORM query runner.
   * @returns A promise that resolves when the enum is reverted.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE \`inventory_movements\` CHANGE \`type\` \`type\` enum ('PURCHASE', 'SALE', 'RETURN', 'ADJUSTMENT', 'RESERVE', 'RELEASE') NOT NULL`,
    );
  }
}
