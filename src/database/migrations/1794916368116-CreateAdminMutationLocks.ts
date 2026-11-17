import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAdminMutationLocks1794916368116 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE \`admin_mutation_locks\` (
        \`id\` int NOT NULL,
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB
        DEFAULT CHARSET=utf8mb4
        COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      INSERT INTO \`admin_mutation_locks\` (\`id\`)
      VALUES (1)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE \`admin_mutation_locks\`
    `);
  }
}
