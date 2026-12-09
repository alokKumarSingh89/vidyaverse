import 'reflect-metadata';

import { ConflictException, NotFoundException } from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../../database/prisma.service.js';

import { AcademicAuthorityService } from './academic-authority.service.js';
import { EducationStageService } from './education-stage.service.js';

const ID = '8d68b700-f851-4c5c-bd93-38464fd29b81';
const OTHER_ID = '9d68b700-f851-4c5c-bd93-38464fd29b81';

const authorityInput = {
  code: 'CBSE',
  name: 'Central Board of Secondary Education',
  educationSystemId: ID,
  type: 'SCHOOL_BOARD' as const,
  status: 'ACTIVE' as const,
};

const stageInput = {
  code: 'SECONDARY',
  name: 'Secondary education',
  sortOrder: 10,
  status: 'ACTIVE' as const,
};

function delegate() {
  return {
    count: vi.fn(),
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };
}

describe('Academic hierarchy lifecycle', () => {
  const tx = {
    educationSystem: delegate(),
    educationStage: delegate(),
    academicAuthority: delegate(),
    academicProgram: delegate(),
    subject: delegate(),
    $executeRaw: vi.fn(),
  };

  const prisma = {
    ...tx,
    $transaction: vi.fn(async (operation: (client: typeof tx) => Promise<unknown>) =>
      operation(tx),
    ),
  } as unknown as PrismaService;

  const authorities = new AcademicAuthorityService(prisma);
  const stages = new EducationStageService(prisma);

  beforeEach(() => {
    vi.clearAllMocks();

    tx.$executeRaw.mockResolvedValue(0);

    tx.educationSystem.findUnique.mockResolvedValue({
      status: 'ACTIVE',
    });

    tx.academicAuthority.findUnique.mockResolvedValue({
      educationSystemId: ID,
      _count: { programs: 0, subjects: 0 },
    });

    tx.educationStage.findUnique.mockResolvedValue({
      id: ID,
      _count: { programs: 0 },
    });

    tx.academicProgram.count.mockResolvedValue(0);
    tx.subject.count.mockResolvedValue(0);

    tx.academicAuthority.create.mockResolvedValue({
      id: ID,
      ...authorityInput,
      _count: { programs: 0, subjects: 0 },
    });

    tx.academicAuthority.update.mockResolvedValue({
      id: ID,
      ...authorityInput,
      _count: { programs: 0, subjects: 0 },
    });

    tx.educationStage.create.mockResolvedValue({
      id: ID,
      ...stageInput,
      _count: { programs: 0 },
    });
  });

  it('creates an authority under an active education system', async () => {
    await authorities.create(authorityInput);

    expect(tx.academicAuthority.create).toHaveBeenCalled();
    expect(tx.$executeRaw).toHaveBeenCalled();
  });

  it('rejects an unknown education system', async () => {
    tx.educationSystem.findUnique.mockResolvedValueOnce(null);

    await expect(authorities.create(authorityInput)).rejects.toBeInstanceOf(NotFoundException);

    expect(tx.academicAuthority.create).not.toHaveBeenCalled();
  });

  it('rejects an active authority under an inactive system', async () => {
    tx.educationSystem.findUnique.mockResolvedValueOnce({
      status: 'INACTIVE',
    });

    await expect(authorities.create(authorityInput)).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects changing the parent education system', async () => {
    await expect(
      authorities.update(ID, {
        ...authorityInput,
        educationSystemId: OTHER_ID,
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.academicAuthority.update).not.toHaveBeenCalled();
  });

  it('rejects authority deactivation with active subjects', async () => {
    tx.subject.count.mockResolvedValueOnce(1);

    await expect(
      authorities.update(ID, {
        ...authorityInput,
        status: 'INACTIVE',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects deletion of a referenced authority', async () => {
    tx.academicAuthority.findUnique.mockResolvedValueOnce({
      _count: { programs: 1, subjects: 0 },
    });

    await expect(authorities.remove(ID)).rejects.toBeInstanceOf(ConflictException);

    expect(tx.academicAuthority.delete).not.toHaveBeenCalled();
  });

  it('deletes an unreferenced authority', async () => {
    await authorities.remove(ID);

    expect(tx.academicAuthority.delete).toHaveBeenCalledWith({
      where: { id: ID },
    });
  });

  it('creates an education stage', async () => {
    const record = await stages.create(stageInput);

    expect(record.programCount).toBe(0);
  });

  it('rejects stage deactivation with active programs', async () => {
    tx.academicProgram.count.mockResolvedValueOnce(2);

    await expect(
      stages.update(ID, {
        ...stageInput,
        status: 'ARCHIVED',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects deletion of a referenced education stage', async () => {
    tx.educationStage.findUnique.mockResolvedValueOnce({
      _count: { programs: 2 },
    });

    await expect(stages.remove(ID)).rejects.toBeInstanceOf(ConflictException);

    expect(tx.educationStage.delete).not.toHaveBeenCalled();
  });

  it('deletes an unreferenced education stage', async () => {
    await stages.remove(ID);

    expect(tx.educationStage.delete).toHaveBeenCalledWith({
      where: { id: ID },
    });
  });
});
