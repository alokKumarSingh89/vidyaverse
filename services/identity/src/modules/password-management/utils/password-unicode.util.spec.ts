import { describe, expect, it } from 'vitest';

import { isWellFormedPassword } from './password-unicode.util.js';

describe('isWellFormedPassword', () => {
  it.each([
    ['empty string', ''],
    ['ASCII', 'SecurePassword123!'],
    ['Hindi', 'मेरा सुरक्षित पासवर्ड'],
    ['Chinese', '安全密码'],
    ['emoji', 'Password🔐123'],
    ['multiple emojis', '🔐🚀🎓'],
    ['valid surrogate pair', '\uD83D\uDE00'],
    ['replacement character', '\uFFFD'],
    ['minimum surrogate pair', '\uD800\uDC00'],
    ['maximum surrogate pair', '\uDBFF\uDFFF'],
  ])('accepts %s', (_name, value) => {
    expect(isWellFormedPassword(value)).toBe(true);
  });

  it.each([
    ['isolated high surrogate', '\uD800'],
    ['isolated low surrogate', '\uDC00'],
    ['high surrogate at end', 'Password\uD800'],
    ['low surrogate at start', '\uDC00Password'],
    ['two high surrogates', '\uD800\uD800'],
    ['two low surrogates', '\uDC00\uDC00'],
    ['reversed surrogate pair', '\uDC00\uD800'],
    ['high surrogate before ASCII', '\uD800A'],
    ['high surrogate before space', '\uD800 '],
    ['valid pair followed by invalid surrogate', '😀\uD800'],
  ])('rejects %s', (_name, value) => {
    expect(isWellFormedPassword(value)).toBe(false);
  });
});
