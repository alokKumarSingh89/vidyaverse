import { describe, expect, it } from 'vitest';

import {
  calculateAssessmentResult,
  formatAssessmentTime,
  getSampleLeaderboard,
  remainingSeconds,
} from './assessment-engine';

import type { AssessmentDefinition } from './contracts';

const assessment = {
  id: 'test-assessment',
  durationSeconds: 300,

  questions: [
    {
      id: 'q1',
      subject: 'mathematics',
      prompt: { en: '2 + 2?', hi: '2 + 2?' },
      options: [
        { en: '3', hi: '3' },
        { en: '4', hi: '4' },
      ],
      correctIndex: 1,
      explanation: { en: 'Four', hi: 'चार' },
    },
    {
      id: 'q2',
      subject: 'mathematics',
      prompt: { en: '3 + 3?', hi: '3 + 3?' },
      options: [
        { en: '6', hi: '6' },
        { en: '7', hi: '7' },
      ],
      correctIndex: 0,
      explanation: { en: 'Six', hi: 'छह' },
    },
  ],
} as unknown as AssessmentDefinition;

describe('assessment engine', () => {
  it('calculates a perfect score', () => {
    expect(
      calculateAssessmentResult(
        assessment,
        { q1: 1, q2: 0 },
      ),
    ).toEqual({
      total: 2,
      attempted: 2,
      correct: 2,
      incorrect: 0,
      unanswered: 0,
      percentage: 100,
      accuracy: 100,
    });
  });

  it('distinguishes unanswered and incorrect questions', () => {
    const result = calculateAssessmentResult(
      assessment,
      { q1: 0 },
    );

    expect(result.attempted).toBe(1);
    expect(result.incorrect).toBe(1);
    expect(result.unanswered).toBe(1);
    expect(result.percentage).toBe(0);
  });

  it('ignores invalid answer indexes', () => {
    const result = calculateAssessmentResult(
      assessment,
      { q1: -1, q2: 100 },
    );

    expect(result.attempted).toBe(0);
    expect(result.accuracy).toBeNull();
  });

  it('handles an empty assessment', () => {
    const result = calculateAssessmentResult(
      { ...assessment, questions: [] },
      {},
    );

    expect(result.percentage).toBe(0);
    expect(result.accuracy).toBeNull();
  });

  it('calculates time using an absolute deadline', () => {
    expect(remainingSeconds(5000, 1000)).toBe(4);
    expect(remainingSeconds(5000, 4500)).toBe(1);
    expect(remainingSeconds(5000, 6000)).toBe(0);
  });

  it('formats countdown values', () => {
    expect(formatAssessmentTime(300)).toBe('05:00');
    expect(formatAssessmentTime(65)).toBe('01:05');
    expect(formatAssessmentTime(-1)).toBe('00:00');
  });

  it('returns a deterministic sorted leaderboard', () => {
    const entries = getSampleLeaderboard(
      'monthly',
      'mathematics',
    );

    expect(entries).toHaveLength(5);

    const points = entries.map((entry) => entry.points);

    expect(points).toEqual(
      [...points].sort((a, b) => b - a),
    );

    expect(
      getSampleLeaderboard('monthly', 'mathematics'),
    ).toEqual(entries);
  });
});
