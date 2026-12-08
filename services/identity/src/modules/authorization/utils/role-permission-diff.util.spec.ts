import { describe, expect, it } from 'vitest';

import {
  calculateRolePermissionDiff,
  equalPermissionSets,
} from './role-permission-diff.util.js';

describe('Role permission differences', () => {
  it('calculates newly granted permissions', () => {
    const result = calculateRolePermissionDiff(
      ['curriculum.read'],
      ['curriculum.read', 'curriculum.create'],
    );

    expect(result.added).toEqual(['curriculum.create']);

    expect(result.removed).toEqual([]);
    expect(result.changed).toBe(true);
  });

  it('calculates revoked permissions', () => {
    const result = calculateRolePermissionDiff(
      ['curriculum.read', 'curriculum.create'],
      ['curriculum.read'],
    );

    expect(result.removed).toEqual(['curriculum.create']);

    expect(result.added).toEqual([]);
  });

  it('calculates simultaneous grants and revocations', () => {
    const result = calculateRolePermissionDiff(
      ['curriculum.read'],
      ['curriculum.create'],
    );

    expect(result.added).toEqual(['curriculum.create']);

    expect(result.removed).toEqual(['curriculum.read']);
  });

  it('detects unchanged permission sets', () => {
    const result = calculateRolePermissionDiff(
      ['curriculum.read', 'curriculum.create'],
      ['curriculum.create', 'curriculum.read'],
    );

    expect(result.changed).toBe(false);
    expect(result.added).toEqual([]);
    expect(result.removed).toEqual([]);
  });

  it('supports removing every permission', () => {
    const result = calculateRolePermissionDiff(['curriculum.read'], []);

    expect(result.removed).toEqual(['curriculum.read']);
  });

  it('compares permission sets independently of ordering', () => {
    expect(
      equalPermissionSets(
        ['curriculum.read', 'curriculum.create'],
        ['curriculum.create', 'curriculum.read'],
      ),
    ).toBe(true);
  });

  it('detects stale permission snapshots', () => {
    expect(
      equalPermissionSets(['curriculum.read'], ['curriculum.create']),
    ).toBe(false);
  });

  it('does not mutate input arrays', () => {
    const previous = ['curriculum.read', 'curriculum.create'];

    const requested = ['curriculum.update', 'curriculum.read'];

    calculateRolePermissionDiff(previous, requested);

    expect(previous).toEqual(['curriculum.read', 'curriculum.create']);

    expect(requested).toEqual(['curriculum.update', 'curriculum.read']);
  });
});
