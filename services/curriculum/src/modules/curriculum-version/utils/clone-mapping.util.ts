import { randomUUID } from 'node:crypto';

import { ConflictException } from '@nestjs/common';

export function createCloneMapping(ids: readonly string[]): Map<string, string> {
  const mapping = new Map<string, string>();

  for (const id of ids) {
    if (typeof id !== 'string' || id.trim().length === 0) {
      throw new ConflictException('Invalid source identifier');
    }

    if (mapping.has(id)) {
      throw new ConflictException('Duplicate source identifier');
    }

    mapping.set(id, randomUUID());
  }

  return mapping;
}

export function requireMappedId(mapping: ReadonlyMap<string, string>, sourceId: string): string {
  const targetId = mapping.get(sourceId);

  if (!targetId) {
    throw new ConflictException('Unresolved curriculum clone reference');
  }

  return targetId;
}

export function mapNullableId(
  mapping: ReadonlyMap<string, string>,
  sourceId: string | null,
): string | null {
  return sourceId === null ? null : requireMappedId(mapping, sourceId);
}
