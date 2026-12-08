import { BadRequestException, ConflictException } from '@nestjs/common';

export interface DependencyEdge {
  readonly from: string;
  readonly to: string;
}

export function assertAcyclicGraph(
  nodeIds: readonly string[],
  edges: readonly DependencyEdge[],
): void {
  const nodes = new Set(nodeIds);

  if (nodes.size !== nodeIds.length) {
    throw new BadRequestException('Duplicate graph nodes');
  }

  const adjacency = new Map<string, Set<string>>();

  const incoming = new Map<string, number>();

  for (const node of nodes) {
    adjacency.set(node, new Set());
    incoming.set(node, 0);
  }

  for (const edge of edges) {
    if (!nodes.has(edge.from) || !nodes.has(edge.to)) {
      throw new BadRequestException('Invalid graph reference');
    }

    if (edge.from === edge.to) {
      throw new ConflictException('Self dependency is not allowed');
    }

    const children = adjacency.get(edge.from)!;

    if (!children.has(edge.to)) {
      children.add(edge.to);

      incoming.set(edge.to, incoming.get(edge.to)! + 1);
    }
  }

  const queue = [...nodes].filter((node) => incoming.get(node) === 0);

  let processed = 0;
  let cursor = 0;

  while (cursor < queue.length) {
    const node = queue[cursor++]!;

    processed++;

    for (const child of adjacency.get(node)!) {
      const count = incoming.get(child)! - 1;

      incoming.set(child, count);

      if (count === 0) {
        queue.push(child);
      }
    }
  }

  if (processed !== nodes.size) {
    throw new ConflictException('Circular dependency detected');
  }
}
