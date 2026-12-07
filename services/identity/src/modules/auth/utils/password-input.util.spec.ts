import { describe, expect, it } from 'vitest';

import { isWellFormedPassword } from './password-input.util.js';

describe('isWellFormedPassword', () => {
  it.each([
    'SecurePassword123!',
    'सुरक्षितपासवर्ड123!',
    'SecurePassword🔐123!',
    '密码安全Password123!',
    '',
    'Password with spaces',
    '🔐🔑',
  ])('accepts well-formed Unicode: %s', (value) => {
    expect(isWellFormedPassword(value)).toBe(true);
  });

  it.each([
    '\uD800',
    '\uDC00',
    'Password\uD800',
    'Password\uDC00',
    '\uDC00\uD800',
    null,
    undefined,
    123,
    {},
    [],
    true,
  ])('rejects malformed input: %s', (value) => {
    expect(isWellFormedPassword(value)).toBe(false);
  });
});
