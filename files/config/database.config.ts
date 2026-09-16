import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { DataSourceOptions } from 'typeorm';

export const databaseConfig = (): TypeOrmModuleOptions => ({
  type: 'mysql',

  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT ?? 3306),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_DATABASE,

  entities: [__dirname + '/../**/*.entity{.ts,.js}'],

  synchronize: false,

  logging: process.env.DB_LOGGING === 'true',

  charset: 'utf8mb4',
  timezone: 'Z',

  migrationsRun: false,

  retryAttempts: 10,
  retryDelay: 3000,

  extra: {
    connectionLimit: 10,
    enableKeepAlive: true,
  },
});

export const migrationDataSourceConfig = (): DataSourceOptions => ({
  type: 'mysql',

  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT ?? 3306),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_DATABASE,

  charset: 'utf8mb4',

  entities: [__dirname + '/../**/*.entity{.ts,.js}'],

  migrations: [__dirname + '/migrations/*{.ts,.js}'],

  migrationsTableName: 'migrations',

  synchronize: false,

  logging: process.env.DB_LOGGING === 'true',
});
