import Joi from 'joi';

/**
 * Validates the environment variables required to start the application.
 *
 * Defaults are applied for optional operational settings while credentials
 * and external service identifiers remain required.
 */
export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'test', 'production')
    .default('development'),

  PORT: Joi.number().port().default(3000),

  API_PREFIX: Joi.string().default('api'),

  API_VERSION: Joi.string().default('1'),

  CORS_ORIGIN: Joi.string().required(),

  DB_HOST: Joi.string().required(),

  DB_PORT: Joi.number().port().default(3306),

  DB_USERNAME: Joi.string().required(),

  DB_PASSWORD: Joi.string().allow('').required(),

  DB_DATABASE: Joi.string().required(),

  DB_LOGGING: Joi.boolean().truthy('true').falsy('false').default(false),

  DB_SYNCHRONIZE: Joi.boolean().truthy('true').falsy('false').default(false),

  JWT_ACCESS_SECRET: Joi.string().min(32).required(),

  JWT_ACCESS_EXPIRES_IN: Joi.string().default('15m'),

  SWAGGER_ENABLED: Joi.boolean().truthy('true').falsy('false').default(true),

  SWAGGER_PATH: Joi.string().default('docs'),

  GOOGLE_CLIENT_ID: Joi.string().required(),
});
