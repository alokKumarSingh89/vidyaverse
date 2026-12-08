import { randomUUID } from 'node:crypto';

import { plainToInstance } from 'class-transformer';

import { validate } from 'class-validator';

import { describe, expect, it } from 'vitest';

import { CloneCurriculumVersionDto } from './clone-curriculum-version.dto.js';

import { CurriculumVersionParamDto } from './curriculum-version-param.dto.js';

import { CurriculumUnitParamDto } from './curriculum-unit-param.dto.js';

import { MoveCurriculumUnitDto } from './move-curriculum-unit.dto.js';

import { LearningConceptParamDto } from './learning-concept-param.dto.js';

import { AddConceptPrerequisiteDto } from './add-concept-prerequisite.dto.js';

const options = {
  whitelist: true,
  forbidNonWhitelisted: true,
  forbidUnknownValues: true,
};

describe('Curriculum DTO validation', () => {
  describe('CloneCurriculumVersionDto', () => {
    it('accepts an empty request body', async () => {
      const dto = plainToInstance(CloneCurriculumVersionDto, {});

      expect(await validate(dto, options)).toHaveLength(0);
    });

    it('normalizes clone metadata', async () => {
      const dto = plainToInstance(CloneCurriculumVersionDto, {
        title: '  Mathematics V2  ',
        changeSummary: '  Updated geometry  ',
      });

      expect(await validate(dto, options)).toHaveLength(0);

      expect(dto.title).toBe('Mathematics V2');

      expect(dto.changeSummary).toBe('Updated geometry');
    });

    it.each(['', '   ', null, 123, true, [], {}, 'a'.repeat(201), 'Invalid\u0000title'])(
      'rejects invalid titles: %j',
      async (title) => {
        const dto = plainToInstance(CloneCurriculumVersionDto, { title });

        expect((await validate(dto, options)).length).toBeGreaterThan(0);
      },
    );

    it.each(['', '   ', null, 123, 'a'.repeat(5001), 'Invalid\u0000summary'])(
      'rejects invalid change summaries: %j',
      async (changeSummary) => {
        const dto = plainToInstance(CloneCurriculumVersionDto, { changeSummary });

        expect((await validate(dto, options)).length).toBeGreaterThan(0);
      },
    );

    it.each(['actorUserId', 'sourceVersionId', 'status', 'publishedAt', 'curriculumId', 'version'])(
      'rejects client-controlled field %s',
      async (field) => {
        const dto = plainToInstance(CloneCurriculumVersionDto, {
          [field]: randomUUID(),
        });

        expect((await validate(dto, options)).length).toBeGreaterThan(0);
      },
    );
  });

  describe('CurriculumVersionParamDto', () => {
    it('accepts and normalizes UUIDs', async () => {
      const id = randomUUID();

      const dto = plainToInstance(CurriculumVersionParamDto, {
        versionId: id.toUpperCase(),
      });

      expect(await validate(dto, options)).toHaveLength(0);

      expect(dto.versionId).toBe(id);
    });

    it.each(['', 'invalid', null, undefined, 123])(
      'rejects invalid version identifiers: %j',
      async (versionId) => {
        const dto = plainToInstance(CurriculumVersionParamDto, { versionId });

        expect((await validate(dto, options)).length).toBeGreaterThan(0);
      },
    );
  });

  describe('CurriculumUnitParamDto', () => {
    it('accepts valid version and unit identifiers', async () => {
      const dto = plainToInstance(CurriculumUnitParamDto, {
        versionId: randomUUID(),
        unitId: randomUUID(),
      });

      expect(await validate(dto, options)).toHaveLength(0);
    });

    it('rejects invalid unit identifiers', async () => {
      const dto = plainToInstance(CurriculumUnitParamDto, {
        versionId: randomUUID(),
        unitId: 'invalid',
      });

      expect((await validate(dto, options)).length).toBeGreaterThan(0);
    });

    it('validates inherited version identifiers', async () => {
      const dto = plainToInstance(CurriculumUnitParamDto, {
        versionId: 'invalid',
        unitId: randomUUID(),
      });

      expect((await validate(dto, options)).length).toBeGreaterThan(0);
    });
  });

  describe('MoveCurriculumUnitDto', () => {
    it('accepts a valid parent identifier', async () => {
      const dto = plainToInstance(MoveCurriculumUnitDto, {
        parentUnitId: randomUUID(),
      });

      expect(await validate(dto, options)).toHaveLength(0);
    });

    it('accepts null when moving a unit to the root', async () => {
      const dto = plainToInstance(MoveCurriculumUnitDto, {
        parentUnitId: null,
      });

      expect(await validate(dto, options)).toHaveLength(0);
    });

    it.each([undefined, '', 'invalid', 123, {}, []])(
      'rejects invalid parent identifiers: %j',
      async (parentUnitId) => {
        const dto = plainToInstance(MoveCurriculumUnitDto, { parentUnitId });

        expect((await validate(dto, options)).length).toBeGreaterThan(0);
      },
    );
  });

  describe('LearningConceptParamDto', () => {
    it('accepts valid concept parameters', async () => {
      const dto = plainToInstance(LearningConceptParamDto, {
        versionId: randomUUID(),
        conceptId: randomUUID(),
      });

      expect(await validate(dto, options)).toHaveLength(0);
    });

    it('rejects invalid concept parameters', async () => {
      const dto = plainToInstance(LearningConceptParamDto, {
        versionId: randomUUID(),
        conceptId: 'invalid',
      });

      expect((await validate(dto, options)).length).toBeGreaterThan(0);
    });
  });

  describe('AddConceptPrerequisiteDto', () => {
    it('accepts a valid prerequisite identifier', async () => {
      const dto = plainToInstance(AddConceptPrerequisiteDto, {
        prerequisiteConceptId: randomUUID(),
      });

      expect(await validate(dto, options)).toHaveLength(0);
    });

    it.each([undefined, null, '', 'invalid', 123])(
      'rejects invalid prerequisite identifiers: %j',
      async (prerequisiteConceptId) => {
        const dto = plainToInstance(AddConceptPrerequisiteDto, { prerequisiteConceptId });

        expect((await validate(dto, options)).length).toBeGreaterThan(0);
      },
    );
  });
});
