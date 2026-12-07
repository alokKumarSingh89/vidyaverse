import {
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import type { CanActivate, ExecutionContext } from '@nestjs/common';

import { Reflector } from '@nestjs/core';

import {
  AUTHORIZATION_ERROR,
  AUTHORIZATION_METADATA,
} from '../constants/authorization.constants.js';

import { IS_PUBLIC_ROUTE } from '../../authentication/constants/authentication.constants.js';

import { AuthorizationService } from '../services/authorization.service.js';

import { matchesRequirement } from '../utils/authorization-policy.util.js';

import { isValidAuthorizationRequirement } from '../utils/authorization-requirement-validation.util.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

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

    const roleRequirements = targets
      .map((target): unknown =>
        this.reflector.get(AUTHORIZATION_METADATA.ROLES, target),
      )
      .filter((value) => value !== undefined);

    const permissionRequirements = targets
      .map((target): unknown =>
        this.reflector.get(AUTHORIZATION_METADATA.PERMISSIONS, target),
      )
      .filter((value) => value !== undefined);

    if (roleRequirements.length === 0 && permissionRequirements.length === 0) {
      return true;
    }

    const publicRoute = this.reflector.getAllAndOverride<boolean>(
      IS_PUBLIC_ROUTE,
      targets,
    );

    if (publicRoute === true) {
      throw new ForbiddenException(AUTHORIZATION_ERROR.FORBIDDEN);
    }

    const request = context.switchToHttp().getRequest<{
      user?: AuthenticatedPrincipal;
    }>();

    const userId = request.user?.userId;

    if (typeof userId !== 'string' || userId.length === 0) {
      throw new UnauthorizedException(AUTHORIZATION_ERROR.UNAUTHENTICATED);
    }

    const validRoles = roleRequirements.filter(isValidAuthorizationRequirement);

    const validPermissions = permissionRequirements.filter(
      isValidAuthorizationRequirement,
    );

    if (
      validRoles.length !== roleRequirements.length ||
      validPermissions.length !== permissionRequirements.length
    ) {
      throw new ForbiddenException(AUTHORIZATION_ERROR.FORBIDDEN);
    }

    const snapshot = await this.authorization.resolve(userId);

    const rolesSatisfied = validRoles.every((requirement) =>
      matchesRequirement(snapshot.roles, requirement),
    );

    const permissionsSatisfied = validPermissions.every((requirement) =>
      matchesRequirement(snapshot.permissions, requirement),
    );

    if (!rolesSatisfied || !permissionsSatisfied) {
      throw new ForbiddenException(AUTHORIZATION_ERROR.FORBIDDEN);
    }

    return true;
  }
}
