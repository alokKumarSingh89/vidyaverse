import 'reflect-metadata';

import { ConflictException, NotFoundException } from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../../database/prisma.service.js';

import { EducationSystemService } from './education-system.service.js';

const ID = '8d68b700-f851-4c5c-bd93-38464fd29b81';

const record = {
  id: ID,
  code: 'INDIA',
  name: 'Indian education system',
  countryCode: 'IN',
  description: null,
  status: 'ACTIVE' as const,
  createdAt: new Date(),
  updatedAt: new Date(),
  _count: {
    authorities: 0,
  },
};

const input = {
  code: 'INDIA',
  name: 'Indian education system',
  countryCode: 'IN',
  status: 'ACTIVE' as const,
};

describe('EducationSystemService', () => {
  const educationSystem = {
    count: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };

  const academicAuthority = {
    count: vi.fn(),
  };

  const transactionClient = {
    educationSystem,
    academicAuthority,
    $executeRaw: vi.fn().mockResolvedValue(0),
  };

  const prisma = {
    educationSystem,
    $transaction: vi.fn(async (callback: (tx: typeof transactionClient) => Promise<unknown>) =>
      callback(transactionClient),
    ),
  };

  const service = new EducationSystemService(prisma as unknown as PrismaService);

  beforeEach(() => {
    vi.clearAllMocks();
    academicAuthority.count.mockResolvedValue(0);

    educationSystem.findUnique.mockResolvedValue(record);
    educationSystem.findMany.mockResolvedValue([record]);
    educationSystem.count.mockResolvedValue(1);
    educationSystem.create.mockResolvedValue(record);
    educationSystem.update.mockResolvedValue(record);
    educationSystem.delete.mockResolvedValue(record);
  });

  it('returns paginated education systems', async () => {
    const result = await service.list({
      page: 1,
      limit: 20,
    });

    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.authorityCount).toBe(0);
    expect(result.pagination.total).toBe(1);
    expect(result.pagination.hasNext).toBe(false);
  });

  it('filters records by status', async () => {
    await service.list({
      page: 1,
      limit: 20,
      status: 'ACTIVE',
    });

    expect(educationSystem.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: 'ACTIVE',
        },
      }),
    );
  });

  it('supports case-insensitive search', async () => {
    await service.list({
      page: 1,
      limit: 20,
      search: 'India',
    });

    expect(educationSystem.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: expect.arrayContaining([
            {
              name: {
                contains: 'India',
                mode: 'insensitive',
              },
            },
          ]),
        },
      }),
    );
  });

  it('returns an education system by ID', async () => {
    const result = await service.get(ID);

    expect(result.id).toBe(ID);
    expect(result.authorityCount).toBe(0);
  });

  it('rejects an unknown education system', async () => {
    educationSystem.findUnique.mockResolvedValueOnce(null);

    await expect(service.get(ID)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('creates an education system', async () => {
    const result = await service.create(input);

    expect(result.code).toBe('INDIA');

    expect(educationSystem.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          ...input,
          description: null,
        },
      }),
    );
  });

  it('updates an education system', async () => {
    await service.update(ID, {
      ...input,
      name: 'Updated name',
    });

    expect(educationSystem.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: ID },
        data: expect.objectContaining({
          name: 'Updated name',
        }),
      }),
    );
  });

  it('physically deletes an unreferenced system', async () => {
    await service.remove(ID);

    expect(educationSystem.delete).toHaveBeenCalledWith({
      where: { id: ID },
    });
  });

  it('rejects deletion when authorities reference the system', async () => {
    educationSystem.findUnique.mockResolvedValueOnce({
      ...record,
      _count: {
        authorities: 3,
      },
    });

    await expect(service.remove(ID)).rejects.toBeInstanceOf(ConflictException);

    expect(educationSystem.delete).not.toHaveBeenCalled();
  });

  it('rejects deletion of an unknown system', async () => {
    educationSystem.findUnique.mockResolvedValueOnce(null);

    await expect(service.remove(ID)).rejects.toBeInstanceOf(NotFoundException);

    expect(educationSystem.delete).not.toHaveBeenCalled();
  });

  it('rejects deactivation when active authorities exist', async () => {
    academicAuthority.count.mockResolvedValueOnce(2);

    await expect(
      service.update(ID, {
        ...input,
        status: 'INACTIVE',
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(educationSystem.update).not.toHaveBeenCalled();
  });

  it('allows deactivation without active authorities', async () => {
    await service.update(ID, {
      ...input,
      status: 'INACTIVE',
    });

    expect(educationSystem.update).toHaveBeenCalled();
  });
});
