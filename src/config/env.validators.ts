import Joi from 'joi';

/**
 * Validates the environment variables required to start the application.
 *
 * Production environments enforce stricter security settings:
 * wildcard CORS, Swagger, database synchronization, database query logging,
 * and simulated payment processing are not allowed.
 */
export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'test', 'production')
    .default('development'),

  PORT: Joi.number().port().default(3000),

  API_PREFIX: Joi.string().default('api'),

  API_VERSION: Joi.string().default('1'),

  CORS_ORIGIN: Joi.string()
    .required()
    .when('NODE_ENV', {
      is: 'production',
      then: Joi.string().custom((value: string, helpers) => {
        const origins = value
          .split(',')
          .map((origin) => origin.trim())
          .filter(Boolean);

        if (!origins.length || origins.includes('*')) {
          return helpers.error('any.invalid');
        }

        const allOriginsAreValid = origins.every((origin) => {
          try {
            const parsedOrigin = new URL(origin);

            return (
              ['http:', 'https:'].includes(parsedOrigin.protocol) &&
              parsedOrigin.origin === origin
            );
          } catch {
            return false;
          }
        });

        if (!allOriginsAreValid) {
          return helpers.error('any.invalid');
        }

        return value;
      }, 'Production CORS origin validation'),
    }),

  DB_HOST: Joi.string().required(),

  DB_PORT: Joi.number().port().default(3306),

  DB_USERNAME: Joi.string().required(),

  DB_PASSWORD: Joi.string().allow('').required(),

  DB_DATABASE: Joi.string().required(),

  DB_LOGGING: Joi.boolean()
    .truthy('true')
    .falsy('false')
    .default(false)
    .when('NODE_ENV', {
      is: 'production',
      then: Joi.valid(false).default(false),
    }),

  DB_SYNCHRONIZE: Joi.boolean()
    .truthy('true')
    .falsy('false')
    .default(false)
    .when('NODE_ENV', {
      is: 'production',
      then: Joi.valid(false).default(false),
    }),

  JWT_ACCESS_SECRET: Joi.string().min(32).required(),

  JWT_ACCESS_EXPIRES_IN: Joi.string().default('15m'),

  SWAGGER_ENABLED: Joi.boolean()
    .truthy('true')
    .falsy('false')
    .default(false)
    .when('NODE_ENV', {
      is: 'production',
      then: Joi.valid(false).default(false),
    }),

  SWAGGER_PATH: Joi.string().default('docs'),

  GOOGLE_CLIENT_ID: Joi.string().required(),

  PAYMENT_TEST_MODE: Joi.boolean()
    .truthy('true')
    .falsy('false')
    .default(false)
    .when('NODE_ENV', {
      is: 'production',
      then: Joi.valid(false).default(false),
    }),
});
