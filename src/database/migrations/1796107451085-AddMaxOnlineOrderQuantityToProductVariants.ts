import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMaxOnlineOrderQuantityToProductVariants1796107451085 implements MigrationInterface {
  name = 'AddMaxOnlineOrderQuantityToProductVariants1796107451085';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
    ALTER TABLE \`product_variants\`
    ADD \`max_online_order_quantity\` int NOT NULL
  `);

    await queryRunner.query(`
    ALTER TABLE \`product_variants\`
    ADD CONSTRAINT \`chk_product_variants_max_online_order_quantity_positive\`
    CHECK (\`max_online_order_quantity\` > 0)
  `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
    ALTER TABLE \`product_variants\`
    DROP CHECK \`chk_product_variants_max_online_order_quantity_positive\`
  `);

    await queryRunner.query(`
    ALTER TABLE \`product_variants\`
    DROP COLUMN \`max_online_order_quantity\`
  `);
  }
}
