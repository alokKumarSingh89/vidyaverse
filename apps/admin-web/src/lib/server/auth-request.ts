import 'server-only';

import { NextResponse } from 'next/server';

export function authJson(body: unknown, status: number) {
  return NextResponse.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    },
  });
}

export function validateAuthRequest(request: Request): Response | null {
  const origin = process.env.ADMIN_APP_ORIGIN;

  if (!origin || request.headers.get('origin') !== origin) {
    return authJson({ message: 'Forbidden' }, 403);
  }

  const contentType = request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();

  if (contentType !== 'application/json') {
    return authJson({ message: 'Unsupported content type' }, 415);
  }

  return null;
}

export async function readAuthBody(
  request: Request,
  maxBytes = 8192,
): Promise<unknown> {
  if (!request.body) {
    throw new Error('Missing body');
  }

  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', {
    fatal: true,
  });

  let bytes = 0;
  let content = '';

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      bytes += value.byteLength;

      if (bytes > maxBytes) {
        throw new Error('Request too large');
      }

      content += decoder.decode(value, {
        stream: true,
      });
    }

    return JSON.parse(content + decoder.decode()) as unknown;
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
