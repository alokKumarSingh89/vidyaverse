import 'server-only';

type ServiceName = 'identity' | 'curriculum';

const SERVICE_ENV = {
  identity: 'IDENTITY_SERVICE_URL',
  curriculum: 'CURRICULUM_SERVICE_URL',
} as const;

export class ServiceError extends Error {
  constructor(public readonly status: number) {
    super('Service request failed');
    this.name = 'ServiceError';
  }
}

function serviceUrl(service: ServiceName, path: string): URL {
  const configured = process.env[SERVICE_ENV[service]];

  if (!configured) {
    throw new ServiceError(503);
  }

  const base = new URL(configured);

  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname);

  if (
    base.username ||
    base.password ||
    base.pathname !== '/' ||
    base.search ||
    base.hash ||
    (base.protocol !== 'https:' && !(base.protocol === 'http:' && loopback))
  ) {
    throw new ServiceError(503);
  }

  if (!path.startsWith('/api/v1/') || path.startsWith('//')) {
    throw new ServiceError(503);
  }

  const url = new URL(path, base);

  if (url.origin !== base.origin) {
    throw new ServiceError(503);
  }

  return url;
}

export async function serviceRequest(
  service: ServiceName,
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    token?: string;
    stepUpAuthorization?: string;
    body?: unknown;
  } = {},
): Promise<Response> {
  try {
    const headers = new Headers({
      Accept: 'application/json',
    });

    if (options.token) {
      headers.set('Authorization', `Bearer ${options.token}`);
    }

    if (options.stepUpAuthorization !== undefined) {
      if (service !== 'identity' || !/^[A-Za-z0-9_-]{43}$/.test(options.stepUpAuthorization)) {
        throw new ServiceError(503);
      }

      headers.set('X-Step-Up-Authorization', options.stepUpAuthorization);
    }

    if (options.body !== undefined) {
      headers.set('Content-Type', 'application/json');
    }

    return await fetch(serviceUrl(service, path), {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new ServiceError(503);
  }
}

export async function readServiceJson(
  response: Response,
  maximumBytes = 1_048_576,
): Promise<unknown> {
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    throw new ServiceError(response.status);
  }

  if (
    !response.headers.get('content-type')?.toLowerCase().startsWith('application/json') ||
    !response.body
  ) {
    throw new ServiceError(503);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', {
    fatal: true,
  });

  let total = 0;
  let content = '';

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      total += value.byteLength;

      if (total > maximumBytes) {
        throw new ServiceError(503);
      }

      content += decoder.decode(value, {
        stream: true,
      });
    }

    content += decoder.decode();

    return JSON.parse(content) as unknown;
  } catch {
    throw new ServiceError(503);
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
