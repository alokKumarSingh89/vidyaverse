import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { Reflector } from '@nestjs/core';

import { IS_PUBLIC_ROUTE } from '../../authentication/constants/authentication.constants.js';

import type { AuthenticatedRequest } from '../../authentication/types/authenticated-request.types.js';

import {
  AUTHORIZATION_ERROR,
  AUTHORIZATION_METADATA,
} from '../constants/authorization.constants.js';

import { AuthorizationService } from '../services/authorization.service.js';

import type { AuthorizationRequirement } from '../types/authorization.types.js';

import { matchesRequirement } from '../utils/authorization-policy.util.js';

@Injectable()
export class AuthorizationGuard implements CanActivate {
  constructor(
    @Inject(Reflector)
    private readonly reflector: Reflector,

    @Inject(AuthorizationService)
    private readonly authorization: AuthorizationService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];

    const roleRequirements = this.getRequirements(
      AUTHORIZATION_METADATA.ROLES,

      targets,
    );

    const permissionRequirements = this.getRequirements(
      AUTHORIZATION_METADATA.PERMISSIONS,

      targets,
    );

    const hasRequirements =
      roleRequirements.length > 0 || permissionRequirements.length > 0;

    if (!hasRequirements) {
      return true;
    }

    const isPublic = this.reflector.getAllAndOverride<boolean>(
      IS_PUBLIC_ROUTE,

      targets,
    );

    if (isPublic === true) {
      throw new ForbiddenException(AUTHORIZATION_ERROR.FORBIDDEN);
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (!request.user?.userId) {
      throw new UnauthorizedException(AUTHORIZATION_ERROR.UNAUTHENTICATED);
    }

    const snapshot = await this.authorization.resolve(request.user.userId);

    const rolesAllowed = roleRequirements.every((requirement) =>
      matchesRequirement(
        snapshot.roles,

        requirement,
      ),
    );

    const permissionsAllowed = permissionRequirements.every((requirement) =>
      matchesRequirement(
        snapshot.permissions,

        requirement,
      ),
    );

    if (!rolesAllowed || !permissionsAllowed) {
      throw new ForbiddenException(AUTHORIZATION_ERROR.FORBIDDEN);
    }

    return true;
  }

  private getRequirements(
    metadataKey: string,

    targets: readonly Function[],
  ): AuthorizationRequirement[] {
    return targets
      .map((target) =>
        this.reflector.get<AuthorizationRequirement | undefined>(
          metadataKey,

          target,
        ),
      )
      .filter(
        (requirement): requirement is AuthorizationRequirement =>
          requirement !== undefined,
      );
  }
}
