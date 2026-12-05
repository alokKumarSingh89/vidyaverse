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
      '/auth/resend-verification',

      result.body,
    );

    if (response.status === 202) {
      return authJson(
        {
          status: 'ACCEPTED',

          message: 'If your account requires verification, a new email will be sent when eligible.',
        },

        202,
      );
    }

    if (response.status === 400) {
      return authJson(
        {
          message: 'Please enter a valid email address.',
        },

        400,
      );
    }

    if (response.status === 429) {
      return createRateLimitResponse(response);
    }
  } catch {
    // Do not expose upstream errors or credentials.
  }

  return authJson(
    {
      message: 'Email verification is temporarily unavailable.',
    },

    503,
  );
}
