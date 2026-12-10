export type AssessmentLocale = 'en' | 'hi';

export type LocalText = Readonly<
  Record<AssessmentLocale, string>
>;

export interface AssessmentQuestion {
  id: string;
  subject: 'mathematics' | 'english' | 'hindi';
  prompt: LocalText;
  options: readonly LocalText[];
  correctIndex: number;
  explanation: LocalText;
  visual?: 'triangle' | 'fraction';
}

export interface AssessmentDefinition {
  id: string;
  title: LocalText;
  durationSeconds: number;
  questions: readonly AssessmentQuestion[];
}

export type AssessmentAnswers = Readonly<
  Record<string, number>
>;

export interface AssessmentResult {
  total: number;
  attempted: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  percentage: number;
  accuracy: number | null;
}

export type CompetitionPeriod =
  | 'monthly'
  | 'quarterly';

export type CompetitionSubject =
  | 'mathematics'
  | 'english'
  | 'hindi';

export interface LeaderboardEntry {
  id: string;
  name: LocalText;
  points: number;
}
