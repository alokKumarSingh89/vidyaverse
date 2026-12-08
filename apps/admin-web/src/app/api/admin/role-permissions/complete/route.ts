import {
  authJson,
  readAuthBody,
  validateAuthRequest,
} from '@/lib/server/auth-request';

import {
  parsePermissionVerification,
} from '@/lib/auth/role-permission.validation';

import {
  authorizePermissionManagement,
} from '@/lib/server/role-permission-access';

import {
  verifyAndUpdatePermissions,
} from '@/lib/server/role-permission-client';

import { stepUpError } from '@/lib/server/step-up-request';

export async function POST(request: Request) {
  const rejected = validateAuthRequest(request);

  if (rejected) return rejected;

  const input = parsePermissionVerification(
    await readAuthBody(request, 262144).catch(() => null),
  );

  if (!input) {
    return authJson(
      { message: 'Invalid permission verification request.' },
      400,
    );
  }

  try {
    const token = await authorizePermissionManagement();

    const result = await verifyAndUpdatePermissions(token, input);

    return authJson(result, 200);
  } catch (error) {
    return stepUpError(error);
  }
}
