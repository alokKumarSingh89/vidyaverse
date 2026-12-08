import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { resolve } from 'node:path';

export function loadTestEnvironment(service) {
  if (!['identity', 'curriculum'].includes(service)) {
    throw new Error('Unsupported service');
  }

  const cwd = resolve('services', service);

  const config = parseEnv(
    readFileSync(resolve(cwd, '.env.test'), 'utf8'),
  );

  if (config.NODE_ENV !== 'test') {
    throw new Error(`${service} must run in test mode`);
  }

  const url = new URL(config.DATABASE_URL);

  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.pathname !== `/${service}_test_db` ||
    url.hash
  ) {
    throw new Error(`Unsafe ${service} database`);
  }

  for (const [key, value] of url.searchParams) {
    if (key !== 'schema' || value !== 'public') {
      throw new Error('Unsupported database configuration');
    }
  }

  if (url.searchParams.getAll('schema').length > 1) {
    throw new Error('Duplicate database schema');
  }

  url.searchParams.delete('schema');

  const env = {
    ...process.env,
    ...config,
    NODE_ENV: 'test',
    HOST: '127.0.0.1',
    PORT: service === 'identity' ? '33101' : '33102',
  };

  if (service === 'identity') {
    env.OUTBOX_WORKER_ENABLED = 'false';
    env.REGISTRATION_ENABLED = 'false';
  }

  if (service === 'curriculum') {
    env.IDENTITY_BASE_URL = 'http://127.0.0.1:33101'\;
    env.API_PREFIX = 'api/v1';
  }

  return {
    cwd,
    env,
    databaseUrl: url.toString(),
    baseUrl: `http://127.0.0.1:${env.PORT}`,
  };
}
