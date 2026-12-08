import { ConflictException } from '@nestjs/common';

export interface CloneableUnit {
  readonly id: string;
  readonly parentUnitId: string | null;
}

export function orderUnitsForCloning<T extends CloneableUnit>(units: readonly T[]): T[] {
  const byId = new Map<string, T>();

  const children = new Map<string, T[]>();

  const roots: T[] = [];

  for (const unit of units) {
    if (byId.has(unit.id)) {
      throw new ConflictException('Duplicate curriculum unit');
    }

    byId.set(unit.id, unit);
  }

  for (const unit of units) {
    if (unit.parentUnitId === null) {
      roots.push(unit);
      continue;
    }

    if (!byId.has(unit.parentUnitId)) {
      throw new ConflictException('Missing parent curriculum unit');
    }

    const siblings = children.get(unit.parentUnitId) ?? [];

    siblings.push(unit);

    children.set(unit.parentUnitId, siblings);
  }

  const ordered: T[] = [];

  const queue = [...roots];

  const visited = new Set<string>();

  for (let index = 0; index < queue.length; index++) {
    const unit = queue[index];

    if (!unit) {
      throw new ConflictException('Invalid curriculum hierarchy');
    }

    if (visited.has(unit.id)) {
      throw new ConflictException('Circular curriculum hierarchy');
    }

    visited.add(unit.id);

    ordered.push(unit);

    for (const child of children.get(unit.id) ?? []) {
      queue.push(child);
    }
  }

  if (ordered.length !== units.length) {
    throw new ConflictException('Circular curriculum hierarchy');
  }

  return ordered;
}
