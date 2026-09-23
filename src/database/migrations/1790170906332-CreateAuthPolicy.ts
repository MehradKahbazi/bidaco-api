import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Creates the singleton authentication-policy table.
 *
 * The record with ID `1` stores the application-wide authentication
 * settings. Login and registration are controlled independently for
 * password, OTP, and Google authentication.
 *
 * @class CreateAuthPolicy1760000001000
 */
export class CreateAuthPolicy1760000001000 implements MigrationInterface {
  name = 'CreateAuthPolicy1760000001000';

  /**
   * Creates the authentication-policy table and inserts the default policy.
   *
   * All authentication methods are enabled by default.
   *
   * @param queryRunner TypeORM query runner used to execute the migration.
   */
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE \`auth_policies\` (
        \`id\` int NOT NULL AUTO_INCREMENT,

        \`created_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP
          ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` datetime NULL,

        \`password_login_enabled\` tinyint NOT NULL DEFAULT 1,
        \`password_register_enabled\` tinyint NOT NULL DEFAULT 1,

        \`otp_login_enabled\` tinyint NOT NULL DEFAULT 1,
        \`otp_register_enabled\` tinyint NOT NULL DEFAULT 1,

        \`google_login_enabled\` tinyint NOT NULL DEFAULT 1,
        \`google_register_enabled\` tinyint NOT NULL DEFAULT 1,

        PRIMARY KEY (\`id\`)
      )
      ENGINE=InnoDB
      DEFAULT CHARACTER SET utf8mb4
      COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      INSERT INTO \`auth_policies\` (
        \`id\`,
        \`password_login_enabled\`,
        \`password_register_enabled\`,
        \`otp_login_enabled\`,
        \`otp_register_enabled\`,
        \`google_login_enabled\`,
        \`google_register_enabled\`
      )
      VALUES (
        1,
        1,
        1,
        1,
        1,
        1,
        1
      )
    `);
  }

  /**
   * Removes the authentication-policy table.
   *
   * @param queryRunner TypeORM query runner used to revert the migration.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE \`auth_policies\`
    `);
  }
}
