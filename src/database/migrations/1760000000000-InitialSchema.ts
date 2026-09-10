import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableColumn,
  TableForeignKey,
  TableIndex,
  TableUnique,
} from 'typeorm';

export class InitialSchema1760000000000 implements MigrationInterface {
  name = 'InitialSchema1760000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const metadatas = queryRunner.connection.entityMetadatas;
    const created = new Set<string>();

    for (const metadata of metadatas) {
      if (created.has(metadata.tableName)) continue;
      const columns = metadata.columns.map((column) => {
        const rawType =
          typeof column.type === 'string'
            ? column.type
            : this.typeName(column.type);
        const type = rawType === 'enum' || column.enum ? 'enum' : rawType;
        const tableColumn = new TableColumn({
          name: column.databaseName,
          type,
          length: column.length,
          isNullable: column.isNullable,
          isPrimary: column.isPrimary,
          isGenerated: column.isGenerated,
          generationStrategy:
            column.generationStrategy === 'increment' ? 'increment' : undefined,
          precision: column.precision,
          scale: column.scale,
          enum: column.enum?.map(String),
          default: this.defaultValue(column.default),
        });
        return tableColumn;
      });
      const table = new Table({ name: metadata.tableName, columns });
      await queryRunner.createTable(table, true);
      created.add(metadata.tableName);

      for (const index of metadata.indices) {
        const table = await queryRunner.getTable(metadata.tableName);
        const columnNames = index.columns.map((column) =>
          typeof column === 'string'
            ? (metadata.findColumnWithPropertyName(column)?.databaseName ??
              column)
            : column.databaseName,
        );
        if (
          table?.indices.some(
            (existing) =>
              existing.isUnique === index.isUnique &&
              existing.columnNames.join(',') === columnNames.join(','),
          )
        )
          continue;
        await queryRunner.createIndex(
          metadata.tableName,
          new TableIndex({
            name: index.name,
            columnNames,
            isUnique: index.isUnique,
          }),
        );
      }
      for (const unique of metadata.uniques) {
        const table = await queryRunner.getTable(metadata.tableName);
        const columnNames = unique.columns.map((column) =>
          typeof column === 'string'
            ? (metadata.findColumnWithPropertyName(column)?.databaseName ??
              column)
            : column.databaseName,
        );
        if (
          table?.indices.some(
            (existing) =>
              existing.isUnique &&
              existing.columnNames.join(',') === columnNames.join(','),
          ) ||
          table?.uniques.some(
            (existing) =>
              existing.columnNames.join(',') === columnNames.join(','),
          )
        )
          continue;
        await queryRunner.createUniqueConstraint(
          metadata.tableName,
          new TableUnique({
            name: unique.name,
            columnNames,
          }),
        );
      }
    }

    for (const metadata of metadatas) {
      for (const relation of metadata.relations) {
        if (
          (!relation.isManyToOne && !relation.isOneToOne) ||
          !relation.joinColumns.length
        )
          continue;
        const referenced = relation.inverseEntityMetadata;
        const columns = relation.joinColumns.map((join) => join.databaseName);
        const referencedColumns = relation.joinColumns.map(
          (join) => join.referencedColumn!.databaseName,
        );
        if (
          !columns.every((column) =>
            metadata.columns.some((item) => item.databaseName === column),
          )
        )
          continue;
        const foreignKey = new TableForeignKey({
          name: `fk_${metadata.tableName}_${columns.join('_')}`,
          columnNames: columns,
          referencedTableName: referenced.tableName,
          referencedColumnNames: referencedColumns,
          onDelete: relation.onDelete ?? 'NO ACTION',
          onUpdate: relation.onUpdate ?? 'NO ACTION',
        });
        const table = await queryRunner.getTable(metadata.tableName);
        if (
          table &&
          !table.foreignKeys.some((key) => key.name === foreignKey.name)
        ) {
          await queryRunner.createForeignKey(metadata.tableName, foreignKey);
        }
      }
    }
  }
  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const metadata of [
      ...queryRunner.connection.entityMetadatas,
    ].reverse()) {
      const table = await queryRunner.getTable(metadata.tableName);
      if (table) await queryRunner.dropTable(table, true);
    }
  }

  private typeName(type: unknown): string {
    if (type === Number) return 'int';
    if (type === String) return 'varchar';
    if (type === Boolean) return 'tinyint';
    if (type === Date) return 'datetime';
    return 'varchar';
  }

  private defaultValue(value: unknown): string | undefined {
    if (value === undefined || value === null) return undefined;
    if (typeof value === 'boolean') return value ? '1' : '0';
    if (typeof value === 'number') return String(value);
    if (typeof value === 'string') {
      return `'${value.replace(/'/g, "''")}'`;
    }
    return JSON.stringify(value);
  }
}
