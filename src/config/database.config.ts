import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { DataSourceOptions } from 'typeorm';

export const databaseConfig = (): TypeOrmModuleOptions => ({
  type: 'mysql',

  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT ?? 3306),

  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,

  autoLoadEntities: true,

  synchronize: false,

  logging: process.env.DB_LOGGING === 'true',

  charset: 'utf8mb4',

  timezone: 'Z',

  migrationsRun: false,
});

export const migrationDataSourceConfig = (): DataSourceOptions => ({
  type: 'mysql',

  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT ?? 3306),

  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,

  charset: 'utf8mb4',

  migrations: ['dist/database/migrations/*.js'],

  migrationsTableName: 'migrations',

  synchronize: false,

  logging: process.env.DB_LOGGING === 'true',
});
