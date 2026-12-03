import 'server-only';

import { NextResponse } from 'next/server';

const MAX_BODY_BYTES = 8192;

class BodyTooLargeError extends Error {}

export function authJson(body: object, status: number): Response {
  return NextResponse.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    },
  });
}

export function validateAuthRequest(request: Request): Response | null {
  if (process.env.NODE_ENV !== 'development') {
    return new Response(null, {
      status: 404,
    });
  }

  const origin = request.headers.get('origin');

  const expectedOrigin = process.env.WEB_APP_ORIGIN;

  if (!expectedOrigin || origin !== expectedOrigin) {
    return authJson(
      {
        message: 'Request origin is not allowed',
      },

      403,
    );
  }

  const contentType = request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();

  if (contentType !== 'application/json') {
    return authJson(
      {
        message: 'Expected application/json',
      },

      415,
    );
  }

  return null;
}

export async function readAuthBody(request: Request): Promise<
  | {
      ok: true;
      body: unknown;
    }
  | {
      ok: false;
      response: Response;
    }
> {
  const reader = request.body?.getReader();

  if (!reader) {
    return {
      ok: false,

      response: authJson(
        {
          message: 'Request body is required',
        },

        400,
      ),
    };
  }

  const decoder = new TextDecoder('utf-8', {
    fatal: true,
  });

  let size = 0;

  let body = '';

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      size += value.byteLength;

      if (size > MAX_BODY_BYTES) {
        await reader.cancel();

        throw new BodyTooLargeError();
      }

      body += decoder.decode(value, {
        stream: true,
      });
    }

    body += decoder.decode();

    return {
      ok: true,

      body: JSON.parse(body),
    };
  } catch (error) {
    return {
      ok: false,

      response:
        error instanceof BodyTooLargeError
          ? authJson(
              {
                message: 'Request body is too large',
              },

              413,
            )
          : authJson(
              {
                message: 'Invalid request body',
              },

              400,
            ),
    };
  } finally {
    reader.releaseLock();
  }
}

export async function postToIdentity(
  path: '/auth/register' | '/auth/verify-email',

  body: unknown,
): Promise<Response> {
  const baseUrl = process.env.IDENTITY_SERVICE_URL;

  if (!baseUrl) {
    throw new Error('Identity service is not configured');
  }

  const url = new URL(
    `/api/v1${path}`,

    baseUrl,
  );

  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error('Invalid identity service URL');
  }

  return fetch(url, {
    method: 'POST',

    cache: 'no-store',

    redirect: 'error',

    signal: AbortSignal.timeout(10000),

    headers: {
      'Content-Type': 'application/json',

      Accept: 'application/json',
    },

    body: JSON.stringify(body),
  });
}
