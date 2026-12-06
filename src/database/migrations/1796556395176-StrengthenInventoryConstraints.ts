import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Strengthens inventory stock database constraints.
 *
 * Changes:
 * - Makes variant_id and warehouse_id non-nullable.
 * - Enforces unique variant/warehouse combinations.
 * - Restricts deletion of referenced variants and warehouses.
 * - Prevents negative stock quantities.
 * - Prevents reserved quantities from exceeding physical quantities.
 */
export class StrengthenInventoryConstraints1796556395176 implements MigrationInterface {
  name = 'StrengthenInventoryConstraints1796556395176';

  /**
   * Applies inventory stock constraints.
   */
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE \`inventory_stocks\` DROP FOREIGN KEY \`FK_b90dfb572267237b900aa97624d\``,
    );

    await queryRunner.query(
      `ALTER TABLE \`inventory_stocks\` DROP FOREIGN KEY \`FK_e289482eb84af9a1b6cae82be36\``,
    );

    await queryRunner.query(
      `DROP INDEX \`IDX_5a5b489abf9da82b3176b14906\` ON \`inventory_stocks\``,
    );

    await queryRunner.query(
      `ALTER TABLE \`inventory_stocks\` CHANGE \`variant_id\` \`variant_id\` int NOT NULL`,
    );

    await queryRunner.query(
      `ALTER TABLE \`inventory_stocks\` CHANGE \`warehouse_id\` \`warehouse_id\` int NOT NULL`,
    );

    await queryRunner.query(
      `CREATE UNIQUE INDEX \`IDX_5a5b489abf9da82b3176b14906\` ON \`inventory_stocks\` (\`variant_id\`, \`warehouse_id\`)`,
    );

    await queryRunner.query(
      `ALTER TABLE \`inventory_stocks\` ADD CONSTRAINT \`FK_b90dfb572267237b900aa97624d\` FOREIGN KEY (\`variant_id\`) REFERENCES \`product_variants\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );

    await queryRunner.query(
      `ALTER TABLE \`inventory_stocks\` ADD CONSTRAINT \`FK_e289482eb84af9a1b6cae82be36\` FOREIGN KEY (\`warehouse_id\`) REFERENCES \`warehouses\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );

    await queryRunner.query(
      `ALTER TABLE \`inventory_stocks\` ADD CONSTRAINT \`CHK_inventory_stocks_quantity_non_negative\` CHECK (\`quantity\` >= 0)`,
    );

    await queryRunner.query(
      `ALTER TABLE \`inventory_stocks\` ADD CONSTRAINT \`CHK_inventory_stocks_reserved_quantity_non_negative\` CHECK (\`reserved_quantity\` >= 0)`,
    );

    await queryRunner.query(
      `ALTER TABLE \`inventory_stocks\` ADD CONSTRAINT \`CHK_inventory_stocks_reserved_quantity_lte_quantity\` CHECK (\`reserved_quantity\` <= \`quantity\`)`,
    );
  }

  /**
   * Reverts all inventory stock constraints.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE \`inventory_stocks\` DROP CHECK \`CHK_inventory_stocks_reserved_quantity_lte_quantity\``,
    );

    await queryRunner.query(
      `ALTER TABLE \`inventory_stocks\` DROP CHECK \`CHK_inventory_stocks_reserved_quantity_non_negative\``,
    );

    await queryRunner.query(
      `ALTER TABLE \`inventory_stocks\` DROP CHECK \`CHK_inventory_stocks_quantity_non_negative\``,
    );

    await queryRunner.query(
      `ALTER TABLE \`inventory_stocks\` DROP FOREIGN KEY \`FK_e289482eb84af9a1b6cae82be36\``,
    );

    await queryRunner.query(
      `ALTER TABLE \`inventory_stocks\` DROP FOREIGN KEY \`FK_b90dfb572267237b900aa97624d\``,
    );

    await queryRunner.query(
      `DROP INDEX \`IDX_5a5b489abf9da82b3176b14906\` ON \`inventory_stocks\``,
    );

    await queryRunner.query(
      `ALTER TABLE \`inventory_stocks\` CHANGE \`warehouse_id\` \`warehouse_id\` int NULL`,
    );

    await queryRunner.query(
      `ALTER TABLE \`inventory_stocks\` CHANGE \`variant_id\` \`variant_id\` int NULL`,
    );

    await queryRunner.query(
      `CREATE UNIQUE INDEX \`IDX_5a5b489abf9da82b3176b14906\` ON \`inventory_stocks\` (\`variant_id\`, \`warehouse_id\`)`,
    );

    await queryRunner.query(
      `ALTER TABLE \`inventory_stocks\` ADD CONSTRAINT \`FK_e289482eb84af9a1b6cae82be36\` FOREIGN KEY (\`warehouse_id\`) REFERENCES \`warehouses\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );

    await queryRunner.query(
      `ALTER TABLE \`inventory_stocks\` ADD CONSTRAINT \`FK_b90dfb572267237b900aa97624d\` FOREIGN KEY (\`variant_id\`) REFERENCES \`product_variants\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }
}
