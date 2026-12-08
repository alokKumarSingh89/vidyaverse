import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAdminSession: vi.fn(),
  createCurriculum: vi.fn(),
  createCurriculumVersion: vi.fn(),
  createCurriculumUnit: vi.fn(),
  createLearningConcept: vi.fn(),
  createLearningObjective: vi.fn(),
  getVersion: vi.fn(),
  redirect: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/navigation', () => ({
  redirect: mocks.redirect,
}));

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
}));

vi.mock('@/lib/server/session', () => ({
  requireAdminSession: mocks.requireAdminSession,
}));

vi.mock('@/lib/server/curriculum-client', () => ({
  getVersion: mocks.getVersion,
}));

vi.mock('@/lib/server/curriculum-authoring-client', () => ({
  createCurriculum: mocks.createCurriculum,
  createCurriculumVersion: mocks.createCurriculumVersion,
  createCurriculumUnit: mocks.createCurriculumUnit,
  createLearningConcept: mocks.createLearningConcept,
  createLearningObjective: mocks.createLearningObjective,
}));

import { submitAuthoring } from './authoring.actions';

const id = '11111111-1111-4111-8111-111111111111';

function authorize(permissions: string[]) {
  mocks.requireAdminSession.mockResolvedValue({
    token: 'server-only-test-token',
    principal: { permissions },
  });
}

function curriculumForm() {
  const data = new FormData();

  data.set('programCourseId', id);
  data.set('code', 'MATH');
  data.set('name', 'Mathematics');

  return data;
}

function unitForm() {
  const data = new FormData();

  data.set('code', 'GEOMETRY');
  data.set('title', 'Geometry');
  data.set('type', 'CHAPTER');
  data.set('sortOrder', '1');

  return data;
}

describe('Curriculum authoring actions', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    mocks.redirect.mockImplementation(() => {
      throw new Error('TEST_REDIRECT');
    });
  });

  it('rejects read-only administrators', async () => {
    authorize(['curriculum.read']);

    const result = await submitAuthoring({ kind: 'curriculum' }, {}, curriculumForm());

    expect(result.error).toBeDefined();

    expect(mocks.createCurriculum).not.toHaveBeenCalled();
  });

  it('creates a curriculum with a server-side token', async () => {
    authorize(['curriculum.read', 'curriculum.create']);

    mocks.createCurriculum.mockResolvedValue({
      id,
    });

    await expect(submitAuthoring({ kind: 'curriculum' }, {}, curriculumForm())).rejects.toThrow(
      'TEST_REDIRECT',
    );

    expect(mocks.createCurriculum).toHaveBeenCalledWith(
      'server-only-test-token',
      expect.objectContaining({
        programCourseId: id,
        code: 'MATH',
      }),
    );

    expect(mocks.redirect).toHaveBeenCalledWith(`/curricula/${id}/versions`);
  });

  it('rejects invalid form input before calling the service', async () => {
    authorize(['curriculum.create']);

    const result = await submitAuthoring({ kind: 'curriculum' }, {}, new FormData());

    expect(result.error).toBeDefined();

    expect(mocks.createCurriculum).not.toHaveBeenCalled();
  });

  it('rejects mutations against published versions', async () => {
    authorize(['curriculum.update']);

    mocks.getVersion.mockResolvedValue({
      id,
      curriculumId: id,
      status: 'PUBLISHED',
    });

    const result = await submitAuthoring(
      {
        kind: 'unit',
        curriculumId: id,
        versionId: id,
      },
      {},
      unitForm(),
    );

    expect(result.error).toBeDefined();

    expect(mocks.createCurriculumUnit).not.toHaveBeenCalled();
  });

  it('rejects versions belonging to another curriculum', async () => {
    authorize(['curriculum.update']);

    mocks.getVersion.mockResolvedValue({
      id,
      curriculumId: '22222222-2222-4222-8222-222222222222',
      status: 'DRAFT',
    });

    const result = await submitAuthoring(
      {
        kind: 'unit',
        curriculumId: id,
        versionId: id,
      },
      {},
      unitForm(),
    );

    expect(result.error).toBeDefined();

    expect(mocks.createCurriculumUnit).not.toHaveBeenCalled();
  });
});
