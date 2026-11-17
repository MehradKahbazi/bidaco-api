import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateUserPermissions1794893903737 implements MigrationInterface {
  name = 'CreateUserPermissions1794893903737';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
    CREATE TABLE \`user_permissions\` (
      \`user_id\` int NOT NULL,
      \`permission_code\` varchar(100) NOT NULL,
      \`granted_by\` int NULL,

      \`created_at\` datetime(0) NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

      PRIMARY KEY (\`user_id\`, \`permission_code\`),

      KEY \`idx_user_permissions_permission_code\`
        (\`permission_code\`),

      KEY \`idx_user_permissions_granted_by\`
        (\`granted_by\`),

      CONSTRAINT \`fk_user_permissions_user\`
        FOREIGN KEY (\`user_id\`)
        REFERENCES \`users\` (\`id\`)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

      CONSTRAINT \`fk_user_permissions_granted_by\`
        FOREIGN KEY (\`granted_by\`)
        REFERENCES \`users\` (\`id\`)
        ON DELETE SET NULL
        ON UPDATE CASCADE
    )
    ENGINE=InnoDB
    DEFAULT CHARSET=utf8mb4
    COLLATE=utf8mb4_unicode_ci
  `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
    DROP TABLE \`user_permissions\`
  `);
  }
}
