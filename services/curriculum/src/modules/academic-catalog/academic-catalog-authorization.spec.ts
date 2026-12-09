import { describe, expect, it } from 'vitest';

import { EducationSystemController } from './controllers/education-system.controller.js';
import { AcademicAuthorityController } from './controllers/academic-authority.controller.js';
import { EducationStageController } from './controllers/education-stage.controller.js';
import { AcademicProgramController } from './controllers/academic-program.controller.js';
import { AcademicLevelController } from './controllers/academic-level.controller.js';
import { AcademicTermController } from './controllers/academic-term.controller.js';
import { AcademicSpecializationController } from './controllers/academic-specialization.controller.js';
import { SubjectController } from './controllers/subject.controller.js';
import { ProgramCourseController } from './controllers/program-course.controller.js';

const resources = [
  ['education-system', EducationSystemController],
  ['academic-authority', AcademicAuthorityController],
  ['education-stage', EducationStageController],
  ['academic-program', AcademicProgramController],
  ['academic-level', AcademicLevelController],
  ['academic-term', AcademicTermController],
  ['academic-specialization', AcademicSpecializationController],
  ['subject', SubjectController],
  ['program-course', ProgramCourseController],
] as const;

// NestJS RequestMethod values.
const methods = [
  { method: 0, action: 'read' },
  { method: 1, action: 'create' },
  { method: 2, action: 'update' },
  { method: 3, action: 'delete' },
] as const;

describe.each(resources)('Academic catalog authorization: %s', (resource, controller) => {
  const prototype = controller.prototype;

  const handlers = Object.getOwnPropertyNames(prototype)
    .filter((name) => name !== 'constructor')
    .map((name) => ({
      name,
      handler: Object.getOwnPropertyDescriptor(prototype, name)?.value,
    }))
    .filter((entry) => typeof entry.handler === 'function');

  it.each(methods)('requires the independent $action permission', ({ method, action }) => {
    const matchingHandlers = handlers.filter(
      ({ handler }) => Reflect.getMetadata('method', handler) === method,
    );

    expect(matchingHandlers.length).toBeGreaterThan(0);

    const expected = `curriculum.${resource}.${action}`;

    for (const { handler } of matchingHandlers) {
      const metadata = Reflect.getMetadataKeys(handler).map((key) =>
        Reflect.getMetadata(key, handler),
      );

      const permissions = metadata.flatMap((value: unknown): string[] => {
        if (typeof value === 'string') {
          return value.startsWith('curriculum.') ? [value] : [];
        }

        if (Array.isArray(value)) {
          return value.filter(
            (item): item is string => typeof item === 'string' && item.startsWith('curriculum.'),
          );
        }

        return [];
      });

      expect([...new Set(permissions)]).toEqual([expected]);
    }
  });
});
