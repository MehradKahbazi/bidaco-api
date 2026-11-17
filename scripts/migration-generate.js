const { spawnSync } = require('node:child_process');
const path = require('node:path');

const migrationName = process.argv[2];

if (!migrationName) {
  console.error('\x1b[31m✖ Please provide a migration name.\x1b[0m');
  process.exit(1);
}

const migrationPath = path.join('src', 'database', 'migrations', migrationName);

const result = spawnSync(
  'pnpm',
  [
    'exec',
    'typeorm-ts-node-commonjs',
    'migration:generate',
    migrationPath,
    '-d',
    'src/database/data-source.ts',
  ],
  {
    encoding: 'utf8',
    shell: process.platform === 'win32',
  },
);

const output = [result.stdout ?? '', result.stderr ?? ''].join('\n');

const noChanges = /No changes in database schema were found/i.test(output);

if (noChanges) {
  console.log(
    '\x1b[32m✔ Database schema is up to date. No migration needed.\x1b[0m',
  );
  process.exit(0);
}

if (result.status === 0) {
  if (output.trim()) {
    console.log(output.trim());
  }

  console.log('\x1b[32m✔ Migration generated successfully.\x1b[0m');
  process.exit(0);
}

if (output.trim()) {
  console.error(output.trim());
}

if (result.error) {
  console.error(result.error);
}

console.error('\x1b[31m✖ Migration generation failed.\x1b[0m');
process.exit(result.status || 1);
