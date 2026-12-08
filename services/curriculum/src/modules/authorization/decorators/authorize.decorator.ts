import { applyDecorators, UseGuards } from '@nestjs/common';

import { CurriculumAuthenticationGuard } from '../../authentication/guards/curriculum-authentication.guard.js';

import { CurriculumPermissionGuard } from '../guards/curriculum-permission.guard.js';

import type { CurriculumPermission } from '../constants/curriculum-permission.constants.js';

import { RequirePermissions } from './require-permissions.decorator.js';

export function Authorize(...permissions: CurriculumPermission[]) {
  return applyDecorators(
    RequirePermissions(...permissions),

    UseGuards(
      CurriculumAuthenticationGuard,

      CurriculumPermissionGuard,
    ),
  );
}
