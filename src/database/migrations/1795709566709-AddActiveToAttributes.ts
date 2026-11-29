import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddActiveToAttributes1795709566709 implements MigrationInterface {
  name = 'AddActiveToAttributes1795709566709';

  /**
   * Adds the active column with a true default.
   */
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`attributes\`
      ADD COLUMN \`active\` tinyint NOT NULL DEFAULT 1
      AFTER \`searchable\`
    `);
  }

  /**
   * Removes the active column when rolling back.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`attributes\`
      DROP COLUMN \`active\`
    `);
  }
}
