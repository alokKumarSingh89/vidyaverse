import 'server-only';

import { NextResponse } from 'next/server';

const MAX_AUTH_BODY_BYTES = 8192;

const IDENTITY_TIMEOUT_MS = 10_000;

type IdentityAuthPath = '/auth/register' | '/auth/verify-email' | '/auth/resend-verification';

type AuthBodyResult =
  | {
      ok: true;

      body: unknown;
    }
  | {
      ok: false;

      response: Response;
    };

export function authJson(
  body: unknown,

  status: number,
): NextResponse {
  return NextResponse.json(body, {
    status,

    headers: {
      'Cache-Control': 'no-store',

      'Referrer-Policy': 'no-referrer',
    },
  });
}

export function validateAuthRequest(request: Request): Response | null {
  // Public registration remains disabled.
  if (process.env.NODE_ENV !== 'development') {
    return authJson({ message: 'Not found' }, 404);
  }

  const expectedOrigin = process.env.WEB_APP_ORIGIN;

  const actualOrigin = request.headers.get('origin');

  if (!expectedOrigin || actualOrigin !== expectedOrigin) {
    return authJson({ message: 'Forbidden' }, 403);
  }

  const contentType = request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();

  if (contentType !== 'application/json') {
    return authJson(
      {
        message: 'Unsupported content type',
      },
      415,
    );
  }

  return null;
}

export async function readAuthBody(request: Request): Promise<AuthBodyResult> {
  if (!request.body) {
    return {
      ok: false,

      response: authJson({ message: 'Invalid request body' }, 400),
    };
  }

  const reader = request.body.getReader();

  const decoder = new TextDecoder('utf-8', {
    fatal: true,
  });

  let bytesRead = 0;

  let body = '';

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      bytesRead += value.byteLength;

      if (bytesRead > MAX_AUTH_BODY_BYTES) {
        await reader.cancel().catch(() => undefined);

        return {
          ok: false,

          response: authJson({ message: 'Request body is too large' }, 413),
        };
      }

      body += decoder.decode(value, {
        stream: true,
      });
    }

    body += decoder.decode();

    return {
      ok: true,

      body: JSON.parse(body) as unknown,
    };
  } catch {
    return {
      ok: false,

      response: authJson({ message: 'Invalid request body' }, 400),
    };
  } finally {
    reader.releaseLock();
  }
}

export async function postToIdentity(
  path: IdentityAuthPath,

  body: unknown,
): Promise<Response> {
  const configuredUrl = process.env.IDENTITY_SERVICE_URL;

  if (!configuredUrl) {
    throw new Error('Identity service is not configured');
  }

  const baseUrl = new URL(configuredUrl);

  if (
    !['http:', 'https:'].includes(baseUrl.protocol) ||
    baseUrl.username ||
    baseUrl.password ||
    baseUrl.pathname !== '/' ||
    baseUrl.search ||
    baseUrl.hash
  ) {
    throw new Error('Identity service configuration is invalid');
  }

  const url = new URL(`/api/v1${path}`, baseUrl);

  return fetch(url, {
    method: 'POST',

    headers: {
      'Content-Type': 'application/json',

      Accept: 'application/json',
    },

    body: JSON.stringify(body),

    cache: 'no-store',

    redirect: 'error',

    signal: AbortSignal.timeout(IDENTITY_TIMEOUT_MS),
  });
}

export function createRateLimitResponse(upstream: Response): Response {
  const header = upstream.headers.get('Retry-After');

  const parsed = Number(header);

  const seconds =
    header !== null && Number.isSafeInteger(parsed) && parsed > 0 && parsed <= 3600 ? parsed : 60;

  const response = authJson(
    {
      message: 'Too many requests. Please try again later.',

      retryAfterSeconds: seconds,
    },

    429,
  );

  response.headers.set(
    'Retry-After',

    String(seconds),
  );

  return response;
}
