import 'reflect-metadata';
import 'dotenv/config';

import { DataSource } from 'typeorm';

import { migrationDataSourceConfig } from '../config/database.config';

/**
 * TypeORM data source used by the migration CLI.
 */
export const AppDataSource = new DataSource(migrationDataSourceConfig());
