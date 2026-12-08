import Joi from 'joi';

export const environmentValidationSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),

  PORT: Joi.number().integer().min(1).max(65535).default(3002),

  HOST: Joi.string().valid('127.0.0.1', '0.0.0.0', 'localhost').default('127.0.0.1'),

  SERVICE_NAME: Joi.string().valid('curriculum').default('curriculum'),

  API_PREFIX: Joi.string()
    .pattern(/^[a-z0-9]+(?:\/[a-z0-9]+)*$/)
    .default('api/v1'),

  CORS_ORIGINS: Joi.string().default('http://localhost:3000'),

  JWT_ISSUER: Joi.string().trim().min(1).max(512).when('NODE_ENV', {
    is: 'production',
    // oxlint-disable-next-line unicorn/no-thenable -- Joi conditional validation
    then: Joi.required(),
    otherwise: Joi.optional(),
  }),

  JWT_AUDIENCE: Joi.string().trim().min(1).max(128).when('NODE_ENV', {
    is: 'production',
    // oxlint-disable-next-line unicorn/no-thenable -- Joi conditional validation
    then: Joi.required(),
    otherwise: Joi.optional(),
  }),

  IDENTITY_BASE_URL: Joi.string()
    .uri({
      scheme: ['http', 'https'],
    })
    .when('NODE_ENV', {
      is: 'production',
      // oxlint-disable-next-line unicorn/no-thenable -- Joi conditional validation
      then: Joi.required(),
      otherwise: Joi.optional(),
    }),

  DATABASE_URL: Joi.string()
    .uri({
      scheme: ['postgres', 'postgresql'],
    })
    .required(),

  DATABASE_POOL_MAX: Joi.number().integer().min(1).max(50).default(10),

  DATABASE_CONNECTION_TIMEOUT_MS: Joi.number().integer().min(100).max(30000).default(5000),

  DATABASE_IDLE_TIMEOUT_MS: Joi.number().integer().min(1000).max(120000).default(30000),

  DATABASE_QUERY_TIMEOUT_MS: Joi.number().integer().min(100).max(60000).default(5000),
});
