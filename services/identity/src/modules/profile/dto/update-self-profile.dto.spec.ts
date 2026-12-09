import { describe, expect, it } from 'vitest';

import { plainToInstance } from 'class-transformer';

import { validate } from 'class-validator';

import { UpdateSelfProfileDto } from './update-self-profile.dto.js';

describe('UpdateSelfProfileDto', () => {
  const validateBody = async (body: Record<string, unknown>) => {
    const dto = plainToInstance(UpdateSelfProfileDto, body);

    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

    return { dto, errors };
  };

  it.each(['Alok Singh', 'आलोक सिंह', 'José García', '李明', 'a'.repeat(150)])(
    'accepts valid display name: %s',
    async (name) => {
      const { errors } = await validateBody({
        displayName: name,
      });

      expect(errors).toHaveLength(0);
    },
  );

  it('normalizes surrounding whitespace', async () => {
    const { dto, errors } = await validateBody({
      displayName: '  Alok Singh  ',
    });

    expect(errors).toHaveLength(0);

    expect(dto.displayName).toBe('Alok Singh');
  });

  it.each([
    {},
    { displayName: null },
    { displayName: 123 },
    { displayName: [] },
    { displayName: {} },
    { displayName: '' },
    { displayName: 'A' },
    { displayName: '   ' },
    { displayName: 'a'.repeat(151) },
    { displayName: 'Invalid\nName' },
    { displayName: 'Invalid\u0000Name' },
  ])('rejects invalid input: %j', async (body) => {
    const { errors } = await validateBody(body);

    expect(errors.length).toBeGreaterThan(0);
  });

  it.each([
    'userId',
    'email',
    'status',
    'roles',
    'permissions',
    'deletedAt',
    'authVersion',
    'password',
  ])('rejects protected property: %s', async (property) => {
    const { errors } = await validateBody({
      displayName: 'Updated Name',
      [property]: 'unauthorized-value',
    });

    expect(errors.length).toBeGreaterThan(0);
  });
});
