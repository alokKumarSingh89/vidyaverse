import { randomUUID } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { ClientType } from '../../../generated/prisma/enums.js';

import type { RegisterDeviceInput } from '../types/device.types.js';

import {
  normalizeDeviceDisplayName,
  normalizeDeviceInput,
} from './device-metadata.util.js';

function createInput(
  overrides: Partial<RegisterDeviceInput> = {},
): RegisterDeviceInput {
  return {
    userId: randomUUID(),
    clientId: randomUUID(),
    clientType: ClientType.WEB,
    displayName: 'Chrome on Mac',
    ...overrides,
  };
}

describe('normalizeDeviceDisplayName', () => {
  it('trims surrounding whitespace', () => {
    expect(normalizeDeviceDisplayName('  Chrome on Mac  ')).toBe(
      'Chrome on Mac',
    );
  });

  it('returns null for an omitted name', () => {
    expect(normalizeDeviceDisplayName(undefined)).toBeNull();
  });

  it('returns null for an empty name', () => {
    expect(normalizeDeviceDisplayName('')).toBeNull();
  });

  it('returns null for a whitespace-only name', () => {
    expect(normalizeDeviceDisplayName('   ')).toBeNull();
  });

  it('supports Hindi display names', () => {
    expect(normalizeDeviceDisplayName('मेरा मोबाइल')).toBe('मेरा मोबाइल');
  });

  it('normalizes Unicode to NFC', () => {
    expect(normalizeDeviceDisplayName('Cafe\u0301')).toBe('Café');
  });

  it('accepts exactly 150 characters', () => {
    const name = 'a'.repeat(150);

    expect(normalizeDeviceDisplayName(name)).toBe(name);
  });

  it('rejects more than 150 characters', () => {
    expect(() => normalizeDeviceDisplayName('a'.repeat(151))).toThrow(
      RangeError,
    );
  });

  it('counts Unicode code points', () => {
    const name = '😀'.repeat(150);

    expect(normalizeDeviceDisplayName(name)).toBe(name);
  });

  it.each([
    'Device\nName',
    'Device\rName',
    'Device\u0000Name',
    'Device\u001bName',
    'Device\u007fName',
  ])('rejects control characters', (name) => {
    expect(() => normalizeDeviceDisplayName(name)).toThrow(RangeError);
  });
});

describe('normalizeDeviceInput', () => {
  it('normalizes valid device metadata', () => {
    const input = createInput();

    expect(normalizeDeviceInput(input)).toEqual(input);
  });

  it('normalizes UUIDs to lowercase', () => {
    const input = createInput({
      userId: randomUUID().toUpperCase(),
      clientId: randomUUID().toUpperCase(),
    });

    const result = normalizeDeviceInput(input);

    expect(result.userId).toBe(input.userId.toLowerCase());

    expect(result.clientId).toBe(input.clientId.toLowerCase());
  });

  it('rejects an invalid user identifier', () => {
    expect(() =>
      normalizeDeviceInput(
        createInput({
          userId: 'invalid',
        }),
      ),
    ).toThrow('Invalid user identifier');
  });

  it('rejects an invalid client identifier', () => {
    expect(() =>
      normalizeDeviceInput(
        createInput({
          clientId: 'invalid',
        }),
      ),
    ).toThrow('Invalid client identifier');
  });

  it('rejects a non-v4 client identifier', () => {
    expect(() =>
      normalizeDeviceInput(
        createInput({
          clientId: '00000000-0000-0000-0000-000000000000',
        }),
      ),
    ).toThrow('Invalid client identifier');
  });

  it.each(Object.values(ClientType))('accepts client type %s', (clientType) => {
    expect(
      normalizeDeviceInput(
        createInput({
          clientType,
        }),
      ).clientType,
    ).toBe(clientType);
  });

  it('rejects unsupported client types', () => {
    expect(() =>
      normalizeDeviceInput(
        createInput({
          clientType: 'UNSUPPORTED' as ClientType,
        }),
      ),
    ).toThrow('Unsupported client type');
  });
});
