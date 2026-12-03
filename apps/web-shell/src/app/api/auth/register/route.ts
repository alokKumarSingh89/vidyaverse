import {
  authJson,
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
      '/auth/register',

      result.body,
    );

    if (response.status === 202) {
      return authJson(
        {
          status: 'ACCEPTED',

          message: 'Your registration request has been received.',
        },

        202,
      );
    }

    if (response.status === 400) {
      return authJson(
        {
          message: 'Please check your registration details.',
        },

        400,
      );
    }

    if (response.status === 429) {
      return authJson(
        {
          message: 'Too many requests. Please try again later.',
        },

        429,
      );
    }
  } catch {
    // Do not expose upstream errors.
  }

  return authJson(
    {
      message: 'Registration is temporarily unavailable',
    },

    503,
  );
}
