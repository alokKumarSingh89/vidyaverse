import {
  authJson,
  createRateLimitResponse,
  postToIdentity,
  readAuthBody,
  validateAuthRequest,
} from '@/lib/server/auth-request';

export async function POST(request: Request): Promise<Response> {
  const rejected = validateAuthRequest(request);

  if (rejected) {
    return rejected;
  }

  const result = await readAuthBody(request);

  if (!result.ok) {
    return result.response;
  }

  try {
    const response = await postToIdentity(
      '/auth/verify-email',

      result.body,
    );

    if (response.status === 200) {
      return authJson(
        {
          status: 'VERIFIED',
        },

        200,
      );
    }

    if (response.status === 400) {
      return authJson(
        {
          message:
            'Account setup could not be completed. Check your details or request another verification link.',
        },

        400,
      );
    }

    if (response.status === 429) {
      return createRateLimitResponse(response);
    }
  } catch {
    // Do not expose upstream errors.
  }

  return authJson(
    {
      message: 'Account setup is temporarily unavailable.',
    },

    503,
  );
}
