export interface RedisConfiguration {
  url: string;
  connectTimeoutMs: number;
  commandTimeoutMs: number;
  namespace: string;
  passwordHashMaxConcurrency: number;
}

function readInteger(
  value: unknown,
  name: string,
  defaultValue: number,
  minimum: number,
  maximum: number,
): number {
  const raw = value ?? defaultValue;

  if (
    (typeof raw !== 'string' && typeof raw !== 'number') ||
    String(raw).trim() === ''
  ) {
    throw new Error(`${name} must be an integer`);
  }

  const parsed = Number(raw);

  if (!Number.isInteger(parsed) || parsed < minimum || parsed > maximum) {
    throw new Error(`${name} is invalid`);
  }

  return parsed;
}

export function readRedisConfiguration(
  env: Record<string, unknown>,
): RedisConfiguration {
  const url = env.REDIS_URL;

  if (typeof url !== 'string' || !url) {
    throw new Error('REDIS_URL is required');
  }

  try {
    const parsed = new URL(url);

    if (!['redis:', 'rediss:'].includes(parsed.protocol) || !parsed.hostname) {
      throw new Error();
    }

    if (env.NODE_ENV === 'production' && parsed.protocol !== 'rediss:') {
      throw new Error();
    }
  } catch {
    throw new Error('REDIS_URL is invalid');
  }

  const namespace = env.RATE_LIMIT_NAMESPACE;

  if (
    typeof namespace !== 'string' ||
    !/^[a-zA-Z0-9:_-]{1,100}$/.test(namespace)
  ) {
    throw new Error('RATE_LIMIT_NAMESPACE is invalid');
  }

  return {
    url,

    namespace,

    connectTimeoutMs: readInteger(
      env.REDIS_CONNECT_TIMEOUT_MS,
      'REDIS_CONNECT_TIMEOUT_MS',
      2000,
      100,
      30000,
    ),

    commandTimeoutMs: readInteger(
      env.REDIS_COMMAND_TIMEOUT_MS,
      'REDIS_COMMAND_TIMEOUT_MS',
      1000,
      100,
      10000,
    ),

    passwordHashMaxConcurrency: readInteger(
      env.PASSWORD_HASH_MAX_CONCURRENCY,
      'PASSWORD_HASH_MAX_CONCURRENCY',
      4,
      1,
      32,
    ),
  };
}
