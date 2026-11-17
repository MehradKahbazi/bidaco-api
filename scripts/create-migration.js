const { spawnSync } = require('node:child_process');
const path = require('node:path');

/**
 * Creates a new TypeORM migration inside the project's migrations directory.
 *
 * @remarks
 * Accepts the migration name as the first CLI argument and constructs
 * the required migration path automatically.
 *
 * @example
 * pnpm migration:create CreateAdminMutationLocks
 */
const migrationName = process.argv[2];

if (!migrationName) {
  console.error('Please provide a migration name.');
  process.exit(1);
}

if (!/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(migrationName)) {
  console.error('Invalid migration name.');
  process.exit(1);
}

const migrationPath = path.join('src', 'database', 'migrations', migrationName);

const result = spawnSync(
  'pnpm',
  ['exec', 'typeorm-ts-node-commonjs', 'migration:create', migrationPath],
  {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  },
);

process.exit(result.status ?? 1);
