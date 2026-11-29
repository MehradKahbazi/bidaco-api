import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateProductSpecificationValues1795921162985 implements MigrationInterface {
  name = 'CreateProductSpecificationValues1795921162985';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE \`product_specification_values\` (\`product_specification_id\` int NOT NULL, \`attribute_value_id\` int NOT NULL, INDEX \`IDX_7a3a1b5c6b7463204e7accae59\` (\`product_specification_id\`), INDEX \`IDX_ba06e4263448d4133a04ff35d0\` (\`attribute_value_id\`), PRIMARY KEY (\`product_specification_id\`, \`attribute_value_id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_specification_values\` ADD CONSTRAINT \`FK_7a3a1b5c6b7463204e7accae594\` FOREIGN KEY (\`product_specification_id\`) REFERENCES \`product_specifications\`(\`id\`) ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_specification_values\` ADD CONSTRAINT \`FK_ba06e4263448d4133a04ff35d07\` FOREIGN KEY (\`attribute_value_id\`) REFERENCES \`attribute_values\`(\`id\`) ON DELETE CASCADE ON UPDATE CASCADE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE \`product_specification_values\` DROP FOREIGN KEY \`FK_ba06e4263448d4133a04ff35d07\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`product_specification_values\` DROP FOREIGN KEY \`FK_7a3a1b5c6b7463204e7accae594\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_ba06e4263448d4133a04ff35d0\` ON \`product_specification_values\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_7a3a1b5c6b7463204e7accae59\` ON \`product_specification_values\``,
    );
    await queryRunner.query(`DROP TABLE \`product_specification_values\``);
  }
}
