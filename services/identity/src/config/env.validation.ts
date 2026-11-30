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
    (typeof raw === 'string' && raw.trim() === '')
  ) {
    throw new Error(`${key} must be an integer`);
  }

  const value = Number(raw);

  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${key} must be between ${min} and ${max}`);
  }

  return value;
}

function readDatabaseUrl(config: Record<string, unknown>): string {
  const value = config.DATABASE_URL;

  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error('DATABASE_URL is required');
  }

  let url: URL;

  try {
    url = new URL(value);
  } catch {
    throw new Error('DATABASE_URL must be a valid URL');
  }

  if (
    !['postgresql:', 'postgres:'].includes(url.protocol) ||
    !url.hostname ||
    !url.username ||
    url.pathname.length <= 1
  ) {
    throw new Error('DATABASE_URL must identify a PostgreSQL database');
  }

  return value;
}

export function validateEnvironment(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const nodeEnv = config.NODE_ENV ?? 'development';

  if (
    nodeEnv !== 'development' &&
    nodeEnv !== 'test' &&
    nodeEnv !== 'production'
  ) {
    throw new Error('Invalid NODE_ENV');
  }

  const host = config.HOST ?? '127.0.0.1';

  if (typeof host !== 'string' || host.trim() === '') {
    throw new Error('HOST must be a non-empty string');
  }

  return {
    ...config,

    NODE_ENV: nodeEnv,

    HOST: host,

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
  };
}
