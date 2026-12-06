import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Updates payment-related database constraints and indexes.
 *
 * Changes:
 * - Changes the PaymentTransaction -> Payment relation from CASCADE to RESTRICT.
 * - Changes the Payment -> Order relation from CASCADE to RESTRICT.
 * - Adds a unique composite index for gateway + transaction_id.
 * - Adds a unique composite index for gateway + authority.
 *
 * The RESTRICT relations protect financial records from being
 * accidentally deleted when their parent records are deleted.
 *
 * The composite unique indexes prevent duplicate gateway references
 * within the same payment gateway.
 */
export class UpdatePaymentConstraints1796549429288 implements MigrationInterface {
  /**
   * Migration identifier used by TypeORM.
   */
  name = 'UpdatePaymentConstraints1796549429288';

  /**
   * Applies the payment constraint and index updates.
   *
   * The foreign keys are dropped first so their ON DELETE behavior
   * can be changed safely.
   *
   * The unique indexes are then created before the foreign keys
   * are recreated with RESTRICT behavior.
   *
   * @param queryRunner TypeORM query runner used to execute SQL statements.
   */
  public async up(queryRunner: QueryRunner): Promise<void> {
    /**
     * Remove the existing foreign key from payment_transactions
     * to payments.
     *
     * The existing relation uses ON DELETE CASCADE.
     */
    await queryRunner.query(
      `ALTER TABLE \`payment_transactions\` DROP FOREIGN KEY \`FK_1f4dd90aece142a3a591cf4334b\``,
    );

    /**
     * Remove the existing foreign key from payments
     * to orders.
     *
     * The existing relation uses ON DELETE CASCADE.
     */
    await queryRunner.query(
      `ALTER TABLE \`payments\` DROP FOREIGN KEY \`FK_b2f7b823a21562eeca20e72b006\``,
    );

    /**
     * Prevent duplicate transaction IDs within the same gateway.
     *
     * The composite index allows different gateways to use the same
     * transaction ID without creating a conflict.
     *
     * MySQL also permits multiple NULL values in a unique index,
     * which is required for payments without a transaction ID yet.
     */
    await queryRunner.query(
      `CREATE UNIQUE INDEX \`UQ_payments_gateway_transaction_id\` ON \`payments\` (\`gateway\`, \`transaction_id\`)`,
    );

    /**
     * Prevent duplicate payment authorities within the same gateway.
     *
     * The gateway is included because different payment providers
     * may generate identical authority values.
     *
     * Multiple NULL authority values remain allowed by MySQL.
     */
    await queryRunner.query(
      `CREATE UNIQUE INDEX \`UQ_payments_gateway_authority\` ON \`payments\` (\`gateway\`, \`authority\`)`,
    );

    /**
     * Recreate the payment_transactions -> payments relation
     * with ON DELETE RESTRICT.
     *
     * A payment cannot be physically deleted while transaction
     * history references it.
     */
    await queryRunner.query(
      `ALTER TABLE \`payment_transactions\` ADD CONSTRAINT \`FK_1f4dd90aece142a3a591cf4334b\` FOREIGN KEY (\`payment_id\`) REFERENCES \`payments\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );

    /**
     * Recreate the payments -> orders relation
     * with ON DELETE RESTRICT.
     *
     * An order cannot be physically deleted while payment records
     * reference it.
     */
    await queryRunner.query(
      `ALTER TABLE \`payments\` ADD CONSTRAINT \`FK_b2f7b823a21562eeca20e72b006\` FOREIGN KEY (\`order_id\`) REFERENCES \`orders\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  /**
   * Reverts the changes made by the up method.
   *
   * The unique indexes are removed and both foreign keys are
   * restored to their original ON DELETE CASCADE behavior.
   *
   * @param queryRunner TypeORM query runner used to execute SQL statements.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    /**
     * Drop the updated payments -> orders foreign key
     * before restoring its original behavior.
     */
    await queryRunner.query(
      `ALTER TABLE \`payments\` DROP FOREIGN KEY \`FK_b2f7b823a21562eeca20e72b006\``,
    );

    /**
     * Drop the updated payment_transactions -> payments foreign key
     * before restoring its original behavior.
     */
    await queryRunner.query(
      `ALTER TABLE \`payment_transactions\` DROP FOREIGN KEY \`FK_1f4dd90aece142a3a591cf4334b\``,
    );

    /**
     * Remove the unique authority index.
     */
    await queryRunner.query(
      `DROP INDEX \`UQ_payments_gateway_authority\` ON \`payments\``,
    );

    /**
     * Remove the unique transaction ID index.
     */
    await queryRunner.query(
      `DROP INDEX \`UQ_payments_gateway_transaction_id\` ON \`payments\``,
    );

    /**
     * Restore the original payments -> orders relation.
     *
     * ON DELETE CASCADE means deleting an order can also delete
     * its associated payment records.
     */
    await queryRunner.query(
      `ALTER TABLE \`payments\` ADD CONSTRAINT \`FK_b2f7b823a21562eeca20e72b006\` FOREIGN KEY (\`order_id\`) REFERENCES \`orders\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    /**
     * Restore the original payment_transactions -> payments relation.
     *
     * ON DELETE CASCADE means deleting a payment can also delete
     * its associated transaction history.
     */
    await queryRunner.query(
      `ALTER TABLE \`payment_transactions\` ADD CONSTRAINT \`FK_1f4dd90aece142a3a591cf4334b\` FOREIGN KEY (\`payment_id\`) REFERENCES \`payments\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }
}
