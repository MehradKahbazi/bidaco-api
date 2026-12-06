import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTestPaymentGateway1796546766989 implements MigrationInterface {
  name = 'AddTestPaymentGateway1796546766989';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE \`payments\` CHANGE \`gateway\` \`gateway\` enum ('ZARINPAL', 'IDPAY', 'TEST') NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE \`payments\` CHANGE \`gateway\` \`gateway\` enum ('ZARINPAL', 'IDPAY') NULL`,
    );
  }
}
