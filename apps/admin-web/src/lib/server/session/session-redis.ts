import 'server-only';

import Redis from 'ioredis';

const globalRedis = globalThis as typeof globalThis & {
  vidyaverseAdminRedis?: Redis;
};

export function getSessionRedis(): Redis {
  if (globalRedis.vidyaverseAdminRedis) {
    return globalRedis.vidyaverseAdminRedis;
  }

  const configured = process.env.ADMIN_REDIS_URL;

  if (!configured) {
    throw new Error('ADMIN_REDIS_URL is required');
  }

  const url = new URL(configured);

  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);

  if (url.protocol !== 'rediss:' && !(url.protocol === 'redis:' && loopback)) {
    throw new Error('Insecure admin Redis configuration');
  }

  const client = new Redis(configured, {
    connectTimeout: 3000,
    commandTimeout: 3000,
    maxRetriesPerRequest: 0,
    enableOfflineQueue: false,
    autoResendUnfulfilledCommands: false,
    retryStrategy: (attempt) => Math.min(attempt * 200, 3000),
  });

  client.on('error', () => {
    // Never log Redis URLs, session contents or credentials.
  });

  globalRedis.vidyaverseAdminRedis = client;

  return client;
}

export async function readySessionRedis(): Promise<Redis> {
  const redis = getSessionRedis();

  const deadline = Date.now() + 3000;

  while (redis.status !== 'ready') {
    if (redis.status === 'end' || Date.now() >= deadline) {
      throw new Error('Admin session storage unavailable');
    }

    await new Promise((resolve) => setTimeout(resolve, 50));
  }

  return redis;
}

export function sessionKey(id: string): string {
  const namespace = process.env.ADMIN_SESSION_NAMESPACE;

  if (!namespace || !/^[a-zA-Z0-9:_-]{1,100}$/.test(namespace)) {
    throw new Error('Invalid admin session namespace');
  }

  return `${namespace}:session:{${id}}`;
}
