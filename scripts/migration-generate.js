const { execFileSync } = require('node:child_process');

const name = process.argv[2];

if (!name) {
  console.error('لطفاً نام migration را وارد کنید');
  process.exit(1);
}

execFileSync(
  'pnpm',
  [
    'exec',
    'typeorm-ts-node-commonjs',
    'migration:generate',
    `src/database/migrations/${name}`,
    '-d',
    'src/database/data-source.ts',
  ],
  {
    stdio: 'inherit',
    shell: true,
  },
);
