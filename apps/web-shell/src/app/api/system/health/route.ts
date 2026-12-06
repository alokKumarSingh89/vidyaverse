import { NextResponse } from 'next/server';

import { getIdentitySystemHealth } from '@/lib/server/identity-client';

export async function GET() {
  const headers = {
    'Cache-Control': 'no-store',
  };

  if (process.env.NODE_ENV !== 'development') {
    return NextResponse.json(
      {
        message: 'Not found',
      },
      {
        status: 404,
        headers,
      },
    );
  }

  const result = await getIdentitySystemHealth();

  return NextResponse.json(result, {
    status: result.status === 'operational' ? 200 : 503,
    headers,
  });
}
