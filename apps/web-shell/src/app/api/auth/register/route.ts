import { NextResponse } from 'next/server';

const MAX_BODY_BYTES = 8192;

class BodyTooLargeError extends Error {}

async function readLimitedBody(request: Request): Promise<string> {
  const reader = request.body?.getReader();

  if (!reader) {
    return '';
  }

  const decoder = new TextDecoder('utf-8', {
    fatal: true,
  });

  let bytes = 0;

  let result = '';

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      bytes += value.byteLength;

      if (bytes > MAX_BODY_BYTES) {
        await reader.cancel();

        throw new BodyTooLargeError();
      }

      result += decoder.decode(value, {
        stream: true,
      });
    }

    return result + decoder.decode();
  } finally {
    reader.releaseLock();
  }
}

function jsonResponse(body: object, status: number): Response {
  return NextResponse.json(body, {
    status,

    headers: {
      'Cache-Control': 'no-store',
    },
  });
}

export async function POST(request: Request): Promise<Response> {
  const expectedOrigin = process.env.WEB_APP_ORIGIN;

  const origin = request.headers.get('origin');

  if (!expectedOrigin || origin !== expectedOrigin) {
    return jsonResponse({ message: 'Request origin is not allowed' }, 403);
  }

  const contentType = request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();

  if (contentType !== 'application/json') {
    return jsonResponse({ message: 'Expected application/json' }, 415);
  }

  let body: unknown;

  try {
    const rawBody = await readLimitedBody(request);

    body = JSON.parse(rawBody);
  } catch (error) {
    if (error instanceof BodyTooLargeError) {
      return jsonResponse({ message: 'Request body is too large' }, 413);
    }

    return jsonResponse({ message: 'Invalid request body' }, 400);
  }

  const serviceUrl = process.env.IDENTITY_SERVICE_URL;

  if (!serviceUrl) {
    return jsonResponse(
      {
        message: 'Registration is temporarily unavailable',
      },
      503,
    );
  }

  try {
    const url = new URL('/api/v1/auth/register', serviceUrl);

    if (!['http:', 'https:'].includes(url.protocol)) {
      throw new Error('Invalid service configuration');
    }

    const response = await fetch(url, {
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

    if (response.status === 202) {
      return jsonResponse(
        {
          status: 'ACCEPTED',

          message:
            'Your registration request has been received. ' +
            'Account verification is required before signing in.',
        },
        202,
      );
    }

    if (response.status === 400) {
      return jsonResponse(
        {
          message: 'Please check your registration details.',
        },
        400,
      );
    }

    if (response.status === 429) {
      return jsonResponse(
        {
          message: 'Too many requests. Please try again later.',
        },
        429,
      );
    }

    return jsonResponse(
      {
        message: 'Registration is temporarily unavailable',
      },
      503,
    );
  } catch {
    return jsonResponse(
      {
        message: 'Registration is temporarily unavailable',
      },
      503,
    );
  }
}
