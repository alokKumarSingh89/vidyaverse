import { authJson, readAuthBody, validateAuthRequest } from '@/lib/server/auth-request';

import { parseChallengeInput } from '@/lib/auth/step-up.validation';

import { createStepUpChallenge } from '@/lib/server/step-up-client';

import { authorizeStepUp, stepUpError } from '@/lib/server/step-up-request';

export async function POST(request: Request) {
  const rejected = validateAuthRequest(request);

  if (rejected) return rejected;

  const input = parseChallengeInput(await readAuthBody(request).catch(() => null));

  if (!input) {
    return authJson({ message: 'Invalid verification request.' }, 400);
  }

  try {
    const token = await authorizeStepUp(input);

    const result = await createStepUpChallenge(token, input);

    return authJson(result, 201);
  } catch (error) {
    return stepUpError(error);
  }
}
