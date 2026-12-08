import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds references to the customer's saved address and selected shipping
 * method for online orders and bulk order requests.
 *
 * @remarks
 * The address and shipping method references are nullable to preserve
 * compatibility with records created before this migration.
 *
 * Orders:
 * - Stores the selected saved address ID directly on the order.
 * - Keeps the existing immutable shipping address snapshot unchanged.
 * - Shipping method continues to be stored through OrderShipment.
 *
 * Bulk order requests:
 * - Stores the selected saved address ID.
 * - Stores the selected shipping method ID.
 *
 * Foreign keys use RESTRICT to prevent deletion of referenced records.
 */
export class AddCheckoutAddressAndShippingReferences1796718698621 implements MigrationInterface {
  /**
   * Migration identifier used by TypeORM.
   */
  name = 'AddCheckoutAddressAndShippingReferences1796718698621';

  /**
   * Adds delivery-related references to orders and bulk order requests.
   *
   * @param queryRunner TypeORM query runner used to execute migration queries.
   */
  public async up(queryRunner: QueryRunner): Promise<void> {
    /**
     * Add the saved address reference to regular orders.
     *
     * Nullable because existing orders may not have a corresponding
     * saved address identifier.
     */
    await queryRunner.query(
      `ALTER TABLE \`orders\` ADD \`address_id\` int NULL`,
    );

    /**
     * Add the saved address reference to bulk order requests.
     */
    await queryRunner.query(
      `ALTER TABLE \`bulk_order_requests\` ADD \`address_id\` int NULL`,
    );

    /**
     * Add the selected shipping method reference to bulk order requests.
     */
    await queryRunner.query(
      `ALTER TABLE \`bulk_order_requests\` ADD \`shipping_method_id\` int NULL`,
    );

    /**
     * Ensure that an order can only reference an existing saved address.
     *
     * RESTRICT prevents deleting an address while an order references it.
     */
    await queryRunner.query(
      `ALTER TABLE \`orders\`
       ADD CONSTRAINT \`FK_orders_address\`
       FOREIGN KEY (\`address_id\`)
       REFERENCES \`addresses\`(\`id\`)
       ON DELETE RESTRICT
       ON UPDATE NO ACTION`,
    );

    /**
     * Ensure that a bulk order request can only reference an existing
     * saved address.
     */
    await queryRunner.query(
      `ALTER TABLE \`bulk_order_requests\`
       ADD CONSTRAINT \`FK_bulk_order_requests_address\`
       FOREIGN KEY (\`address_id\`)
       REFERENCES \`addresses\`(\`id\`)
       ON DELETE RESTRICT
       ON UPDATE NO ACTION`,
    );

    /**
     * Ensure that a bulk order request can only reference an existing
     * shipping method.
     */
    await queryRunner.query(
      `ALTER TABLE \`bulk_order_requests\`
       ADD CONSTRAINT \`FK_bulk_order_requests_shipping_method\`
       FOREIGN KEY (\`shipping_method_id\`)
       REFERENCES \`shipping_methods\`(\`id\`)
       ON DELETE RESTRICT
       ON UPDATE NO ACTION`,
    );
  }

  /**
   * Reverts the delivery-related references added by this migration.
   *
   * @param queryRunner TypeORM query runner used to execute rollback queries.
   *
   * @remarks
   * Foreign key constraints must be dropped before their corresponding
   * columns can be removed.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    /**
     * Remove the shipping method foreign key from bulk order requests.
     */
    await queryRunner.query(
      `ALTER TABLE \`bulk_order_requests\`
       DROP FOREIGN KEY \`FK_bulk_order_requests_shipping_method\``,
    );

    /**
     * Remove the address foreign key from bulk order requests.
     */
    await queryRunner.query(
      `ALTER TABLE \`bulk_order_requests\`
       DROP FOREIGN KEY \`FK_bulk_order_requests_address\``,
    );

    /**
     * Remove the address foreign key from regular orders.
     */
    await queryRunner.query(
      `ALTER TABLE \`orders\`
       DROP FOREIGN KEY \`FK_orders_address\``,
    );

    /**
     * Remove the shipping method reference column.
     */
    await queryRunner.query(
      `ALTER TABLE \`bulk_order_requests\` DROP COLUMN \`shipping_method_id\``,
    );

    /**
     * Remove the address reference column from bulk order requests.
     */
    await queryRunner.query(
      `ALTER TABLE \`bulk_order_requests\` DROP COLUMN \`address_id\``,
    );

    /**
     * Remove the address reference column from regular orders.
     */
    await queryRunner.query(
      `ALTER TABLE \`orders\` DROP COLUMN \`address_id\``,
    );
  }
}
