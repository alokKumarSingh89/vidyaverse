import 'reflect-metadata';

import { Test } from '@nestjs/testing';

import type { TestingModule } from '@nestjs/testing';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { ReadinessService } from '../src/modules/health/readiness.service.js';

describe('PostgreSQL integration', () => {
  let module: TestingModule;

  let prisma: PrismaService;

  let readiness: ReadinessService;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    await module.init();

    prisma = module.get(PrismaService);

    readiness = module.get(ReadinessService);
  });

  afterAll(async () => {
    await module?.close();
  });

  it('executes a real PostgreSQL query', async () => {
    await expect(prisma.checkConnection()).resolves.toBeUndefined();
  });
  it('connects to the isolated test database', async () => {
    const result = await prisma.$queryRaw<Array<{ database: string }>>`
      SELECT current_database() AS database
    `;

    expect(result[0]?.database).toBe('identity_test_db');
  });

  it('can query the migrated User model', async () => {
    const count = await prisma.user.count();

    expect(Number.isInteger(count)).toBe(true);

    expect(count).toBeGreaterThanOrEqual(0);
  });

  it('reports actual database readiness', async () => {
    const result = await readiness.getReadiness();

    expect(result.status).toBe('ok');

    expect(result.checks.database.status).toBe('up');
  });
});
