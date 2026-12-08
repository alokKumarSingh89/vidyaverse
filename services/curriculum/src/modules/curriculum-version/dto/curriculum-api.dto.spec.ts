import { randomUUID } from 'node:crypto';

import { plainToInstance } from 'class-transformer';

import { validate } from 'class-validator';

import { describe, expect, it } from 'vitest';

import { CloneCurriculumVersionDto } from './clone-curriculum-version.dto.js';

import { CurriculumVersionParamDto } from './curriculum-version-param.dto.js';

import { CurriculumUnitParamDto } from './curriculum-unit-param.dto.js';

import { MoveCurriculumUnitDto } from './move-curriculum-unit.dto.js';

import { AddConceptPrerequisiteDto } from './add-concept-prerequisite.dto.js';

import { LearningConceptParamDto } from './learning-concept-param.dto.js';

import { PublicationActionParamDto } from '../../publishing/dto/publication-action-param.dto.js';

import { ListCurriculaQueryDto } from '../../curriculum/dto/list-curricula-query.dto.js';

async function validateDto(instance: object) {
  return validate(instance, {
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: true,
  });
}

describe('Curriculum API DTO validation', () => {
  describe('CloneCurriculumVersionDto', () => {
    it('accepts an empty request', async () => {
      const dto = plainToInstance(CloneCurriculumVersionDto, {});

      expect(await validateDto(dto)).toHaveLength(0);
    });

    it('normalizes title and change summary', async () => {
      const dto = plainToInstance(CloneCurriculumVersionDto, {
        title: '  Mathematics V2  ',
        changeSummary: '  Updated geometry  ',
      });

      expect(await validateDto(dto)).toHaveLength(0);
      expect(dto.title).toBe('Mathematics V2');
      expect(dto.changeSummary).toBe('Updated geometry');
    });

    it('supports Hindi titles', async () => {
      const dto = plainToInstance(CloneCurriculumVersionDto, {
        title: 'इंटरैक्टिव गणित',
      });

      expect(await validateDto(dto)).toHaveLength(0);
    });

    it('rejects empty titles', async () => {
      const dto = plainToInstance(CloneCurriculumVersionDto, { title: '   ' });

      expect(await validateDto(dto)).not.toHaveLength(0);
    });

    it('rejects oversized titles', async () => {
      const dto = plainToInstance(CloneCurriculumVersionDto, { title: 'a'.repeat(201) });

      expect(await validateDto(dto)).not.toHaveLength(0);
    });

    it('rejects oversized change summaries', async () => {
      const dto = plainToInstance(CloneCurriculumVersionDto, { changeSummary: 'a'.repeat(5001) });

      expect(await validateDto(dto)).not.toHaveLength(0);
    });

    it('rejects null titles', async () => {
      const dto = plainToInstance(CloneCurriculumVersionDto, { title: null });

      expect(await validateDto(dto)).not.toHaveLength(0);
    });

    it('rejects non-string titles', async () => {
      const dto = plainToInstance(CloneCurriculumVersionDto, { title: 123 });

      expect(await validateDto(dto)).not.toHaveLength(0);
    });

    it('rejects control characters', async () => {
      const dto = plainToInstance(CloneCurriculumVersionDto, { title: 'Invalid\u0000Title' });

      expect(await validateDto(dto)).not.toHaveLength(0);
    });

    it('rejects client-supplied actor identifiers', async () => {
      const dto = plainToInstance(CloneCurriculumVersionDto, { actorUserId: randomUUID() });

      expect(await validateDto(dto)).not.toHaveLength(0);
    });

    it('rejects client-supplied status', async () => {
      const dto = plainToInstance(CloneCurriculumVersionDto, { status: 'PUBLISHED' });

      expect(await validateDto(dto)).not.toHaveLength(0);
    });
  });

  describe('CurriculumVersionParamDto', () => {
    it('accepts a UUID', async () => {
      const dto = plainToInstance(CurriculumVersionParamDto, { versionId: randomUUID() });

      expect(await validateDto(dto)).toHaveLength(0);
    });

    it('rejects invalid identifiers', async () => {
      const dto = plainToInstance(CurriculumVersionParamDto, { versionId: 'invalid' });

      expect(await validateDto(dto)).not.toHaveLength(0);
    });
  });

  describe('CurriculumUnitParamDto', () => {
    it('accepts valid identifiers', async () => {
      const dto = plainToInstance(CurriculumUnitParamDto, {
        versionId: randomUUID(),
        unitId: randomUUID(),
      });

      expect(await validateDto(dto)).toHaveLength(0);
    });

    it('rejects missing unit identifiers', async () => {
      const dto = plainToInstance(CurriculumUnitParamDto, { versionId: randomUUID() });

      expect(await validateDto(dto)).not.toHaveLength(0);
    });
  });

  describe('MoveCurriculumUnitDto', () => {
    it('accepts a parent UUID', async () => {
      const dto = plainToInstance(MoveCurriculumUnitDto, { parentUnitId: randomUUID() });

      expect(await validateDto(dto)).toHaveLength(0);
    });

    it('accepts moving a unit to the root', async () => {
      const dto = plainToInstance(MoveCurriculumUnitDto, { parentUnitId: null });

      expect(await validateDto(dto)).toHaveLength(0);
    });

    it('rejects missing parent identifiers', async () => {
      const dto = plainToInstance(MoveCurriculumUnitDto, {});

      expect(await validateDto(dto)).not.toHaveLength(0);
    });

    it('rejects invalid parent identifiers', async () => {
      const dto = plainToInstance(MoveCurriculumUnitDto, { parentUnitId: 'invalid' });

      expect(await validateDto(dto)).not.toHaveLength(0);
    });
  });

  describe('AddConceptPrerequisiteDto', () => {
    it('accepts a prerequisite UUID', async () => {
      const dto = plainToInstance(AddConceptPrerequisiteDto, {
        prerequisiteConceptId: randomUUID(),
      });

      expect(await validateDto(dto)).toHaveLength(0);
    });

    it('rejects invalid prerequisite identifiers', async () => {
      const dto = plainToInstance(AddConceptPrerequisiteDto, { prerequisiteConceptId: 'invalid' });

      expect(await validateDto(dto)).not.toHaveLength(0);
    });
  });

  describe('LearningConceptParamDto', () => {
    it('accepts valid concept parameters', async () => {
      const dto = plainToInstance(LearningConceptParamDto, {
        versionId: randomUUID(),
        conceptId: randomUUID(),
      });

      expect(await validateDto(dto)).toHaveLength(0);
    });

    it('rejects missing concept identifiers', async () => {
      const dto = plainToInstance(LearningConceptParamDto, { versionId: randomUUID() });

      expect(await validateDto(dto)).not.toHaveLength(0);
    });
  });

  describe('PublicationActionParamDto', () => {
    it.each([
      'submit-for-review',
      'approve',
      'request-changes',
      'reopen-draft',
      'publish',
      'archive',
    ])('accepts %s', async (action) => {
      const dto = plainToInstance(PublicationActionParamDto, {
        versionId: randomUUID(),
        action,
      });

      expect(await validateDto(dto)).toHaveLength(0);
    });

    it('rejects unsupported publication actions', async () => {
      const dto = plainToInstance(PublicationActionParamDto, {
        versionId: randomUUID(),
        action: 'delete',
      });

      expect(await validateDto(dto)).not.toHaveLength(0);
    });
  });

  describe('ListCurriculaQueryDto', () => {
    it('provides default pagination', async () => {
      const dto = plainToInstance(ListCurriculaQueryDto, {});

      expect(await validateDto(dto)).toHaveLength(0);
      expect(dto.page).toBe(1);
      expect(dto.limit).toBe(20);
    });

    it('converts query parameters to integers', async () => {
      const dto = plainToInstance(ListCurriculaQueryDto, {
        page: '2',
        limit: '50',
      });

      expect(await validateDto(dto)).toHaveLength(0);
      expect(dto.page).toBe(2);
      expect(dto.limit).toBe(50);
    });

    it.each([
      { page: '0' },
      { page: '-1' },
      { page: '1.5' },
      { page: '1e2' },
      { page: '10001' },
      { limit: '101' },
      { limit: '0' },
      { limit: '' },
      { limit: 'invalid' },
      { limit: ['10', '20'] },
      { limit: true },
      { limit: null },
    ])('rejects invalid pagination %j', async (query) => {
      const dto = plainToInstance(ListCurriculaQueryDto, query);

      expect(await validateDto(dto)).not.toHaveLength(0);
    });

    it('accepts valid catalog filters', async () => {
      const dto = plainToInstance(ListCurriculaQueryDto, {
        programCourseId: randomUUID(),
        status: 'ACTIVE',
        search: '  Mathematics  ',
      });

      expect(await validateDto(dto)).toHaveLength(0);
      expect(dto.search).toBe('Mathematics');
    });

    it('rejects invalid catalog status', async () => {
      const dto = plainToInstance(ListCurriculaQueryDto, { status: 'PUBLISHED' });

      expect(await validateDto(dto)).not.toHaveLength(0);
    });

    it('rejects unsupported query properties', async () => {
      const dto = plainToInstance(ListCurriculaQueryDto, { includeDeleted: true });

      expect(await validateDto(dto)).not.toHaveLength(0);
    });

    it('rejects empty search values', async () => {
      const dto = plainToInstance(ListCurriculaQueryDto, { search: '   ' });

      expect(await validateDto(dto)).not.toHaveLength(0);
    });

    it('rejects oversized search values', async () => {
      const dto = plainToInstance(ListCurriculaQueryDto, { search: 'a'.repeat(101) });

      expect(await validateDto(dto)).not.toHaveLength(0);
    });

    it('rejects invalid program course identifiers', async () => {
      const dto = plainToInstance(ListCurriculaQueryDto, { programCourseId: 'invalid' });

      expect(await validateDto(dto)).not.toHaveLength(0);
    });
  });
});
