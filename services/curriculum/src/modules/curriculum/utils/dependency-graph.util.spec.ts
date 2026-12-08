import { BadRequestException, ConflictException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { assertAcyclicGraph } from './dependency-graph.util.js';

describe('Curriculum dependency graph', () => {
  it('supports an empty graph', () => {
    expect(() => assertAcyclicGraph([], [])).not.toThrow();
  });

  it('supports independent learning concepts', () => {
    expect(() => assertAcyclicGraph(['A', 'B'], [])).not.toThrow();
  });

  it('supports a linear dependency chain', () => {
    expect(() =>
      assertAcyclicGraph(
        ['A', 'B', 'C'],
        [
          { from: 'A', to: 'B' },
          { from: 'B', to: 'C' },
        ],
      ),
    ).not.toThrow();
  });

  it('supports multiple prerequisites', () => {
    expect(() =>
      assertAcyclicGraph(
        ['A', 'B', 'C', 'D'],
        [
          { from: 'A', to: 'B' },
          { from: 'A', to: 'C' },
          { from: 'B', to: 'D' },
          { from: 'C', to: 'D' },
        ],
      ),
    ).not.toThrow();
  });

  it('rejects self dependencies', () => {
    expect(() => assertAcyclicGraph(['A'], [{ from: 'A', to: 'A' }])).toThrow(ConflictException);
  });

  it('rejects two-node cycles', () => {
    expect(() =>
      assertAcyclicGraph(
        ['A', 'B'],
        [
          { from: 'A', to: 'B' },
          { from: 'B', to: 'A' },
        ],
      ),
    ).toThrow(ConflictException);
  });

  it('rejects indirect circular dependencies', () => {
    expect(() =>
      assertAcyclicGraph(
        ['A', 'B', 'C'],
        [
          { from: 'A', to: 'B' },
          { from: 'B', to: 'C' },
          { from: 'C', to: 'A' },
        ],
      ),
    ).toThrow(ConflictException);
  });

  it('rejects unknown source nodes', () => {
    expect(() => assertAcyclicGraph(['A'], [{ from: 'B', to: 'A' }])).toThrow(BadRequestException);
  });

  it('rejects unknown destination nodes', () => {
    expect(() => assertAcyclicGraph(['A'], [{ from: 'A', to: 'B' }])).toThrow(BadRequestException);
  });

  it('rejects duplicate graph nodes', () => {
    expect(() => assertAcyclicGraph(['A', 'A'], [])).toThrow(BadRequestException);
  });

  it('handles duplicate dependency edges', () => {
    expect(() =>
      assertAcyclicGraph(
        ['A', 'B'],
        [
          { from: 'A', to: 'B' },
          { from: 'A', to: 'B' },
        ],
      ),
    ).not.toThrow();
  });

  it('supports large graphs without recursive stack overflow', () => {
    const nodes = Array.from({ length: 10000 }, (_, index) => String(index));

    const edges = nodes.slice(1).map((node, index) => ({
      from: nodes[index]!,
      to: node,
    }));

    expect(() => assertAcyclicGraph(nodes, edges)).not.toThrow();
  });
});
