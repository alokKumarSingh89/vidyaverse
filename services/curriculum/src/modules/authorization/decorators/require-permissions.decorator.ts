import { SetMetadata } from '@nestjs/common';

import type { CurriculumPermission } from '../constants/curriculum-permission.constants.js';

export const REQUIRED_PERMISSIONS_KEY = 'vidyaverse:curriculum:required-permissions';

export function RequirePermissions(...permissions: CurriculumPermission[]) {
  if (permissions.length === 0) {
    throw new Error('At least one curriculum permission is required');
  }

  return SetMetadata(REQUIRED_PERMISSIONS_KEY, Object.freeze([...new Set(permissions)]));
}
