import { describe, expect, it } from 'vitest';

import { calculateRetryDelay } from './retry-delay.util.js';

describe('calculateRetryDelay', () => {
  it('returns the minimum first retry delay', () => {
    expect(calculateRetryDelay(1, () => 0)).toBe(2500);
  });

  it('calculates deterministic equal jitter', () => {
    expect(calculateRetryDelay(1, () => 0.5)).toBe(3750);
  });

  it('increases delay exponentially', () => {
    expect(calculateRetryDelay(2, () => 0.5)).toBe(7500);

    expect(calculateRetryDelay(3, () => 0.5)).toBe(15000);

    expect(calculateRetryDelay(4, () => 0.5)).toBe(30000);
  });

  it('respects the maximum retry delay', () => {
    expect(calculateRetryDelay(100, () => 0.5)).toBe(225000);
  });

  it('does not exceed the calculated delay', () => {
    const result = calculateRetryDelay(1, () => 0.999999);

    expect(result).toBeGreaterThanOrEqual(2500);
    expect(result).toBeLessThan(5000);
  });

  it.each([0, -1, 1.5, NaN, Infinity])(
    'rejects invalid attempt: %s',
    (attempt) => {
      expect(() => calculateRetryDelay(attempt)).toThrow(RangeError);
    },
  );

  it.each([-0.1, 1, NaN, Infinity])(
    'rejects invalid randomness: %s',
    (value) => {
      expect(() => calculateRetryDelay(1, () => value)).toThrow(RangeError);
    },
  );

  it('supports production randomness', () => {
    for (let index = 0; index < 100; index++) {
      const delay = calculateRetryDelay(3);

      expect(delay).toBeGreaterThanOrEqual(10000);
      expect(delay).toBeLessThan(20000);
    }
  });
});
