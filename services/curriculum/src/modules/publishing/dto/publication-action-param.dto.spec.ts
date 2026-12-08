import { randomUUID } from 'node:crypto';

import { plainToInstance } from 'class-transformer';

import { validate } from 'class-validator';

import { describe, expect, it } from 'vitest';

import { PUBLICATION_ACTION } from '../constants/publication-action.constants.js';

import { PublicationActionParamDto } from './publication-action-param.dto.js';

const options = {
  whitelist: true,
  forbidNonWhitelisted: true,
  forbidUnknownValues: true,
};

describe('PublicationActionParamDto', () => {
  it.each(Object.values(PUBLICATION_ACTION))('accepts publication action %s', async (action) => {
    const dto = plainToInstance(PublicationActionParamDto, {
      versionId: randomUUID(),
      action,
    });

    expect(await validate(dto, options)).toHaveLength(0);
  });

  it.each(['', 'delete', 'force-publish', 'PUBLISHED', 'PUBLISH', null, undefined, 123])(
    'rejects unsupported publication action: %j',
    async (action) => {
      const dto = plainToInstance(PublicationActionParamDto, {
        versionId: randomUUID(),
        action,
      });

      expect((await validate(dto, options)).length).toBeGreaterThan(0);
    },
  );

  it('rejects invalid version identifiers', async () => {
    const dto = plainToInstance(PublicationActionParamDto, {
      versionId: 'invalid',
      action: PUBLICATION_ACTION.PUBLISH,
    });

    expect((await validate(dto, options)).length).toBeGreaterThan(0);
  });

  it('rejects client-controlled actor identifiers', async () => {
    const dto = plainToInstance(PublicationActionParamDto, {
      versionId: randomUUID(),
      action: PUBLICATION_ACTION.PUBLISH,
      actorUserId: randomUUID(),
    });

    expect((await validate(dto, options)).length).toBeGreaterThan(0);
  });
});
