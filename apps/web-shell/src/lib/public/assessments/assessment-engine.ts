import type {
  AssessmentAnswers,
  AssessmentDefinition,
  AssessmentResult,
  CompetitionPeriod,
  CompetitionSubject,
  LeaderboardEntry,
} from './contracts';

export function calculateAssessmentResult(
  assessment: AssessmentDefinition,
  answers: AssessmentAnswers,
): AssessmentResult {
  let attempted = 0;
  let correct = 0;

  for (const question of assessment.questions) {
    const answer = answers[question.id];

    if (
      !Number.isInteger(answer) ||
      answer < 0 ||
      answer >= question.options.length
    ) {
      continue;
    }

    attempted += 1;

    if (answer === question.correctIndex) {
      correct += 1;
    }
  }

  const total = assessment.questions.length;

  return {
    total,
    attempted,
    correct,
    incorrect: attempted - correct,
    unanswered: total - attempted,

    percentage:
      total === 0
        ? 0
        : Math.round(correct / total * 100),

    accuracy:
      attempted === 0
        ? null
        : Math.round(correct / attempted * 100),
  };
}

export function remainingSeconds(
  deadline: number,
  now: number,
): number {
  return Math.max(
    0,
    Math.ceil((deadline - now) / 1000),
  );
}

export function formatAssessmentTime(
  seconds: number,
): string {
  const safeSeconds = Math.max(
    0,
    Math.floor(seconds),
  );

  const minutes = Math.floor(safeSeconds / 60);
  const remainder = safeSeconds % 60;

  return (
    String(minutes).padStart(2, '0') +
    ':' +
    String(remainder).padStart(2, '0')
  );
}

const leaderboardFixtures: Record<
  CompetitionPeriod,
  Record<CompetitionSubject, readonly number[]>
> = {
  monthly: {
    mathematics: [98, 94, 91, 87, 82],
    english: [97, 95, 90, 86, 81],
    hindi: [99, 96, 92, 88, 84],
  },

  quarterly: {
    mathematics: [99, 96, 93, 89, 84],
    english: [98, 94, 92, 87, 83],
    hindi: [97, 95, 91, 86, 80],
  },
};

export function getSampleLeaderboard(
  period: CompetitionPeriod,
  subject: CompetitionSubject,
): readonly LeaderboardEntry[] {
  return leaderboardFixtures[period][subject]
    .map((points, index) => {
      const offset = period === 'monthly' ? 0 : 5;

      const letter = String.fromCharCode(
        65 + index + offset,
      );

      return {
        id: period + '-' + subject + '-' + letter,

        name: {
          en: 'Learner ' + letter,
          hi: 'विद्यार्थी ' + letter,
        },

        points,
      };
    })
    .sort((a, b) => b.points - a.points);
}
