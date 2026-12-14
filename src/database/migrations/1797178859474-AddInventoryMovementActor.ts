import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds the user responsible for creating an inventory movement.
 *
 * The actor reference is nullable because system-generated movements
 * do not necessarily have an associated authenticated user.
 */
export class AddInventoryMovementActor1797178859474 implements MigrationInterface {
  name = 'AddInventoryMovementActor1797178859474';

  /**
   * Adds the actor column, its index, and its foreign key.
   *
   * Deleting a user preserves historical inventory movements by setting
   * the actor reference to null.
   *
   * @param queryRunner TypeORM query runner.
   */
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE \`inventory_movements\` ADD \`performed_by_user_id\` int NULL`,
    );

    await queryRunner.query(
      `CREATE INDEX \`idx_inventory_movements_performed_by_user\` ON \`inventory_movements\` (\`performed_by_user_id\`)`,
    );

    await queryRunner.query(
      `ALTER TABLE \`inventory_movements\` ADD CONSTRAINT \`FK_7021a9f94ae1fcfbc33056414d6\` FOREIGN KEY (\`performed_by_user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  /**
   * Removes the actor foreign key, index, and column.
   *
   * @param queryRunner TypeORM query runner.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE \`inventory_movements\` DROP FOREIGN KEY \`FK_7021a9f94ae1fcfbc33056414d6\``,
    );

    await queryRunner.query(
      `DROP INDEX \`idx_inventory_movements_performed_by_user\` ON \`inventory_movements\``,
    );

    await queryRunner.query(
      `ALTER TABLE \`inventory_movements\` DROP COLUMN \`performed_by_user_id\``,
    );
  }
}
