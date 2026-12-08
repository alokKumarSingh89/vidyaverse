import {
  authJson,
  readAuthBody,
  validateAuthRequest,
} from '@/lib/server/auth-request';

import {
  parsePermissionChallenge,
} from '@/lib/auth/role-permission.validation';

import {
  authorizePermissionManagement,
} from '@/lib/server/role-permission-access';

import {
  createPermissionChallenge,
} from '@/lib/server/role-permission-client';

import { stepUpError } from '@/lib/server/step-up-request';

export async function POST(request: Request) {
  const rejected = validateAuthRequest(request);

  if (rejected) return rejected;

  const input = parsePermissionChallenge(
    await readAuthBody(request, 262144).catch(() => null),
  );

  if (!input) {
    return authJson(
      { message: 'Invalid permission change request.' },
      400,
    );
  }

  try {
    const token = await authorizePermissionManagement();

    const result = await createPermissionChallenge(token, input);

    return authJson(result, 201);
  } catch (error) {
    return stepUpError(error);
  }
}
