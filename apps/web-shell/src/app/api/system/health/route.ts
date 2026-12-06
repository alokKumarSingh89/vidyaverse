import { NextResponse } from 'next/server';

import { getIdentityHealth } from '@/lib/server/identity-client';

export async function GET(): Promise<Response> {
  if (process.env.NODE_ENV !== 'development') {
    return new Response(null, {
      status: 404,
    });
  }

  const health = await getIdentityHealth();

  return NextResponse.json(health, {
    status: health.status === 'operational' ? 200 : 503,

    headers: {
      'Cache-Control': 'no-store',
    },
  });
}
