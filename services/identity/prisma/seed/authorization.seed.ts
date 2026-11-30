import type { PrismaClient } from '../../src/generated/prisma/client.js';

import { RoleCode } from '../../src/generated/prisma/enums.js';

const permissions = [
  {
    code: 'profile.read.self',
    name: 'Read own profile',
  },
  {
    code: 'profile.update.self',
    name: 'Update own profile',
  },
  {
    code: 'learning.access',
    name: 'Access learning resources',
  },
  {
    code: 'guardian.children.read',
    name: 'Read authorized child profiles',
  },
  {
    code: 'guardian.children.manage',
    name: 'Manage authorized child profiles',
  },
] as const;

type PermissionCode = (typeof permissions)[number]['code'];

interface RoleDefinition {
  code: RoleCode;
  name: string;
  description: string;
  permissions: readonly PermissionCode[];
}

const roles: readonly RoleDefinition[] = [
  {
    code: RoleCode.STUDENT,
    name: 'Student',
    description: 'Independent or guardian-managed learner',
    permissions: [
      'profile.read.self',
      'profile.update.self',
      'learning.access',
    ],
  },
  {
    code: RoleCode.PARENT,
    name: 'Parent',
    description: 'Authorized parent or guardian',
    permissions: [
      'profile.read.self',
      'profile.update.self',
      'guardian.children.read',
      'guardian.children.manage',
    ],
  },
  {
    code: RoleCode.ADMIN,
    name: 'Administrator',
    description: 'Platform administrator',
    permissions: [],
  },
  {
    code: RoleCode.CONTENT_MANAGER,
    name: 'Content Manager',
    description: 'Manages educational content',
    permissions: [],
  },
  {
    code: RoleCode.EXAM_MANAGER,
    name: 'Exam Manager',
    description: 'Manages examination operations',
    permissions: [],
  },
  {
    code: RoleCode.CONTENT_REVIEWER,
    name: 'Content Reviewer',
    description: 'Reviews educational content',
    permissions: [],
  },
  {
    code: RoleCode.SUPPORT_AGENT,
    name: 'Support Agent',
    description: 'Provides authorized platform support',
    permissions: [],
  },
  {
    code: RoleCode.SUPER_ADMIN,
    name: 'Super Administrator',
    description: 'Privileged platform administration',
    permissions: [],
  },
];

export async function seedAuthorization(prisma: PrismaClient): Promise<void> {
  await prisma.$transaction(async (transaction) => {
    const permissionIds = new Map<PermissionCode, string>();

    for (const permission of permissions) {
      const record = await transaction.permission.upsert({
        where: {
          code: permission.code,
        },

        update: {
          name: permission.name,
        },

        create: {
          code: permission.code,
          name: permission.name,
        },
      });

      permissionIds.set(permission.code, record.id);
    }

    for (const definition of roles) {
      const role = await transaction.role.upsert({
        where: {
          code: definition.code,
        },

        update: {
          name: definition.name,
          description: definition.description,
        },

        create: {
          code: definition.code,
          name: definition.name,
          description: definition.description,
        },
      });

      for (const code of definition.permissions) {
        const permissionId = permissionIds.get(code);

        if (!permissionId) {
          throw new Error(`Missing permission definition: ${code}`);
        }

        await transaction.rolePermission.upsert({
          where: {
            roleId_permissionId: {
              roleId: role.id,
              permissionId,
            },
          },

          update: {},

          create: {
            roleId: role.id,
            permissionId,
          },
        });
      }
    }
  });
}
