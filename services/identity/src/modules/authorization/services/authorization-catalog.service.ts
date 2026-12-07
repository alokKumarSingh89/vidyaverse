import {
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import type { RoleCode } from '../../../generated/prisma/enums.js';

import type { Prisma } from '../../../generated/prisma/client.js';

import { PrismaService } from '../../database/prisma.service.js';

import { AUTHORIZATION_ERROR } from '../constants/authorization.constants.js';

import type {
  PermissionCatalogResponseDto,
  RoleCatalogItemDto,
  RoleCatalogResponseDto,
} from '../dto/authorization-catalog.dto.js';

const permissionSelect = {
  id: true,

  code: true,

  name: true,

  description: true,
} as const satisfies Prisma.PermissionSelect;

const roleSelect = {
  id: true,

  code: true,

  name: true,

  description: true,

  permissions: {
    select: {
      permission: {
        select: permissionSelect,
      },
    },
  },
} as const satisfies Prisma.RoleSelect;

type RoleRecord = Prisma.RoleGetPayload<{
  select: typeof roleSelect;
}>;

@Injectable()
export class AuthorizationCatalogService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async listRoles(): Promise<RoleCatalogResponseDto> {
    const roles = await this.execute(() =>
      this.prisma.role.findMany({
        select: roleSelect,
      }),
    );

    const items = roles
      .map((role) => this.mapRole(role))
      .sort((first, second) => first.code.localeCompare(second.code));

    return {
      items,
    };
  }

  async getRole(code: RoleCode): Promise<RoleCatalogItemDto> {
    const role = await this.execute(() =>
      this.prisma.role.findUnique({
        where: {
          code,
        },

        select: roleSelect,
      }),
    );

    if (!role) {
      throw new NotFoundException('Authorization role not found');
    }

    return this.mapRole(role);
  }

  async listPermissions(): Promise<PermissionCatalogResponseDto> {
    const permissions = await this.execute(() =>
      this.prisma.permission.findMany({
        select: permissionSelect,

        orderBy: {
          code: 'asc',
        },
      }),
    );

    return {
      items: permissions,
    };
  }

  private mapRole(role: RoleRecord): RoleCatalogItemDto {
    return {
      id: role.id,

      code: role.code,

      name: role.name,

      description: role.description,

      permissions: role.permissions
        .map((assignment) => assignment.permission)
        .sort((first, second) => first.code.localeCompare(second.code)),
    };
  }

  private async execute<TResult>(
    operation: () => Promise<TResult>,
  ): Promise<TResult> {
    try {
      return await operation();
    } catch {
      throw new ServiceUnavailableException(AUTHORIZATION_ERROR.UNAVAILABLE);
    }
  }
}
