import {
  ForbiddenException,
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';

import { Reflector } from '@nestjs/core';

import { REQUIRED_PERMISSIONS_KEY } from '../decorators/require-permissions.decorator.js';

import type { CurriculumPermission } from '../constants/curriculum-permission.constants.js';

import type { AuthenticatedRequest } from '../types/authenticated-principal.types.js';

import { requireAuthenticatedPrincipal } from '../utils/authenticated-principal.util.js';

import { hasRequiredPermissions } from '../utils/permission.util.js';

@Injectable()
export class CurriculumPermissionGuard implements CanActivate {
  constructor(
    @Inject(Reflector)
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    const principal = requireAuthenticatedPrincipal(request);

    const requiredPermissions = this.reflector.getAllAndMerge<readonly CurriculumPermission[]>(
      REQUIRED_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermissions || requiredPermissions.length === 0) {
      throw new ForbiddenException('Permission policy is not configured');
    }

    if (!hasRequiredPermissions(principal.permissions, requiredPermissions)) {
      throw new ForbiddenException('Insufficient permissions');
    }

    return true;
  }
}
