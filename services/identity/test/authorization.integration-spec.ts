import 'reflect-metadata';

import { Test } from '@nestjs/testing';

import type { TestingModule } from '@nestjs/testing';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { RoleCode } from '../src/generated/prisma/enums.js';

import { seedAuthorization } from '../prisma/seed/authorization.seed.js';

describe('Authorization integration', () => {
  let module: TestingModule;

  let prisma: PrismaService;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    await module.init();

    prisma = module.get(PrismaService);

    await seedAuthorization(prisma);
  });

  afterAll(async () => {
    await module?.close();
  });

  it('creates the student role', async () => {
    const role = await prisma.role.findUnique({
      where: {
        code: RoleCode.STUDENT,
      },
    });

    expect(role).not.toBeNull();
  });

  it('creates the parent role', async () => {
    const role = await prisma.role.findUnique({
      where: {
        code: RoleCode.PARENT,
      },
    });

    expect(role).not.toBeNull();
  });

  it('assigns learning access to students', async () => {
    const role = await prisma.role.findUniqueOrThrow({
      where: {
        code: RoleCode.STUDENT,
      },

      include: {
        permissions: {
          include: {
            permission: true,
          },
        },
      },
    });

    const codes = role.permissions.map((item) => item.permission.code);

    expect(codes).toContain('learning.access');

    expect(codes).not.toContain('guardian.children.manage');
  });

  it('assigns guardian permissions to parents', async () => {
    const role = await prisma.role.findUniqueOrThrow({
      where: {
        code: RoleCode.PARENT,
      },

      include: {
        permissions: {
          include: {
            permission: true,
          },
        },
      },
    });

    const codes = role.permissions.map((item) => item.permission.code);

    expect(codes).toContain('guardian.children.read');

    expect(codes).toContain('guardian.children.manage');
  });

  it('does not duplicate records when seeding again', async () => {
    const before = {
      roles: await prisma.role.count(),

      permissions: await prisma.permission.count(),

      mappings: await prisma.rolePermission.count(),
    };

    await seedAuthorization(prisma);

    const after = {
      roles: await prisma.role.count(),

      permissions: await prisma.permission.count(),

      mappings: await prisma.rolePermission.count(),
    };

    expect(after).toEqual(before);
  });
});
