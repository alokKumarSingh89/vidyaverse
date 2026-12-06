import { validateAccessTokenOptions } from '../modules/token/utils/access-token-claims.util.js';

function readInteger(
  config: Record<string, unknown>,
  key: string,
  defaultValue: number,
  min: number,
  max: number,
): number {
  const raw = config[key] ?? defaultValue;

  if (
    (typeof raw !== 'string' && typeof raw !== 'number') ||
    String(raw).trim() === ''
  ) {
    throw new Error(`${key} must be an integer`);
  }

  const value = Number(raw);

  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${key} must be between ${min} and ${max}`);
  }

  return value;
}

function readString(
  config: Record<string, unknown>,
  key: string,
  defaultValue?: string,
): string {
  const value = config[key] ?? defaultValue;

  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${key} is required`);
  }

  return value.trim();
}

function readOptionalString(
  config: Record<string, unknown>,
  key: string,
): string | undefined {
  const value = config[key];

  if (value === undefined) {
    return undefined;
  }

  return readString(config, key);
}

function readBoolean(
  config: Record<string, unknown>,
  key: string,
  defaultValue: boolean,
): boolean {
  const value = config[key] ?? defaultValue;

  if (value === true || value === 'true') {
    return true;
  }

  if (value === false || value === 'false') {
    return false;
  }

  throw new Error(`${key} must be true or false`);
}

function readDatabaseUrl(config: Record<string, unknown>): string {
  const value = readString(config, 'DATABASE_URL');

  try {
    const url = new URL(value);

    if (
      !['postgres:', 'postgresql:'].includes(url.protocol) ||
      !url.hostname ||
      !url.username ||
      url.pathname.length <= 1
    ) {
      throw new Error();
    }

    return value;
  } catch {
    throw new Error('DATABASE_URL is invalid');
  }
}

function readWebAppUrl(config: Record<string, unknown>): string {
  const value = readString(config, 'WEB_APP_URL', 'http://localhost:3000');

  try {
    const url = new URL(value);

    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.pathname !== '/' ||
      url.search ||
      url.hash
    ) {
      throw new Error();
    }

    return url.origin;
  } catch {
    throw new Error('WEB_APP_URL is invalid');
  }
}

function readEncryptionKey(config: Record<string, unknown>): string {
  const value = readString(config, 'OUTBOX_ENCRYPTION_KEY');

  const decoded = Buffer.from(value, 'base64');

  if (decoded.length !== 32 || decoded.toString('base64') !== value) {
    throw new Error(
      'OUTBOX_ENCRYPTION_KEY must be a base64 encoded 32-byte key',
    );
  }

  return value;
}

export function validateEnvironment(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const nodeEnv = readString(config, 'NODE_ENV', 'development');

  if (!['development', 'test', 'production'].includes(nodeEnv)) {
    throw new Error('NODE_ENV is invalid');
  }

  const registrationEnabled = readBoolean(
    config,
    'REGISTRATION_ENABLED',
    false,
  );

  const workerEnabled = readBoolean(config, 'OUTBOX_WORKER_ENABLED', false);

  if (nodeEnv === 'production' && (registrationEnabled || workerEnabled)) {
    throw new Error(
      'Registration and email worker are not enabled for production yet',
    );
  }

  const jwtOptions = validateAccessTokenOptions({
    issuer: readString(
      config,
      'JWT_ISSUER',
      nodeEnv === 'production'
        ? undefined
        : `urn:vidyaverse:identity:${nodeEnv}`,
    ),

    audience: readString(
      config,
      'JWT_AUDIENCE',
      nodeEnv === 'production' ? undefined : 'vidyaverse-api',
    ),
  });

  return {
    ...config,

    NODE_ENV: nodeEnv,

    HOST: readString(config, 'HOST', '127.0.0.1'),

    PORT: readInteger(config, 'PORT', 3001, 1, 65535),

    DATABASE_URL: readDatabaseUrl(config),

    DATABASE_POOL_MAX: readInteger(config, 'DATABASE_POOL_MAX', 10, 1, 100),

    DATABASE_POOL_IDLE_TIMEOUT_MS: readInteger(
      config,
      'DATABASE_POOL_IDLE_TIMEOUT_MS',
      30000,
      1000,
      300000,
    ),

    DATABASE_CONNECTION_TIMEOUT_MS: readInteger(
      config,
      'DATABASE_CONNECTION_TIMEOUT_MS',
      5000,
      100,
      30000,
    ),

    DATABASE_QUERY_TIMEOUT_MS: readInteger(
      config,
      'DATABASE_QUERY_TIMEOUT_MS',
      2000,
      100,
      30000,
    ),

    WEB_APP_URL: readWebAppUrl(config),

    REGISTRATION_ENABLED: registrationEnabled,

    EMAIL_VERIFICATION_TTL_MINUTES: readInteger(
      config,
      'EMAIL_VERIFICATION_TTL_MINUTES',
      30,
      5,
      1440,
    ),

    OUTBOX_ENCRYPTION_KEY: readEncryptionKey(config),

    OUTBOX_WORKER_ENABLED: workerEnabled,

    OUTBOX_POLL_INTERVAL_MS: readInteger(
      config,
      'OUTBOX_POLL_INTERVAL_MS',
      2000,
      500,
      60000,
    ),

    SMTP_HOST: readString(config, 'SMTP_HOST', '127.0.0.1'),

    SMTP_PORT: readInteger(config, 'SMTP_PORT', 1025, 1, 65535),

    SMTP_SECURE: readBoolean(config, 'SMTP_SECURE', false),

    EMAIL_FROM: readString(
      config,
      'EMAIL_FROM',
      'VidyaVerse <no-reply@vidyaverse.local>',
    ),

    JWT_ISSUER: jwtOptions.issuer,

    JWT_AUDIENCE: jwtOptions.audience,

    JWT_PRIVATE_KEY_PATH: readOptionalString(config, 'JWT_PRIVATE_KEY_PATH'),

    JWT_PUBLIC_KEY_PATH: readOptionalString(config, 'JWT_PUBLIC_KEY_PATH'),
  };
}
