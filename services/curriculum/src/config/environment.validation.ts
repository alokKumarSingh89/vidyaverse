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
}).prefs({
  allowUnknown: true,
  abortEarly: false,
});
