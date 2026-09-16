import 'reflect-metadata';
import 'dotenv/config';

import { DataSource } from 'typeorm';

import { migrationDataSourceConfig } from '../config/database.config';

export const AppDataSource = new DataSource(migrationDataSourceConfig());
