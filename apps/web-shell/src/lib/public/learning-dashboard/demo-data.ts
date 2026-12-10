export type DashboardLocale = 'en' | 'hi';

export type LocalizedText = Record<
  DashboardLocale,
  string
>;

export type DashboardRole =
  | 'student'
  | 'parent';

export type SubjectId =
  | 'mathematics'
  | 'english'
  | 'hindi';

export type ActivityPeriod =
  | 'current'
  | 'previous';

export interface DemoSubject {
  id: SubjectId;
  name: LocalizedText;
  lesson: LocalizedText;
  description: LocalizedText;
  question: LocalizedText;
  options: readonly LocalizedText[];
  correctAnswer: number;
  explanation: LocalizedText;
  progress: number;
  score: number;
  duration: number;
  color: string;
  background: string;
}

export const demoProfile = {
  name: {
    en: 'Aarav',
    hi: 'आरव',
  },
  grade: 7,
  board: 'CBSE',
  completedLessons: 12,
  learningMinutes: 270,
  practiceScore: 82,
  streak: 5,
} as const;

export const demoSubjects:
  readonly DemoSubject[] = [
    {
      id: 'mathematics',
      name: {
        en: 'Mathematics',
        hi: 'गणित',
      },
      lesson: {
        en: 'Understanding triangles',
        hi: 'त्रिभुज को समझें',
      },
      description: {
        en: 'Explore angles and properties of triangles.',
        hi: 'त्रिभुज के कोणों और गुणों को समझें।',
      },
      question: {
        en: 'Two angles of a triangle are 60° and 70°. What is the third angle?',
        hi: 'त्रिभुज के दो कोण 60° और 70° हैं। तीसरा कोण कितना है?',
      },
      options: [
        { en: '40°', hi: '40°' },
        { en: '50°', hi: '50°' },
        { en: '60°', hi: '60°' },
      ],
      correctAnswer: 1,
      explanation: {
        en: 'The angles of a triangle add up to 180°. Therefore, 180 − 60 − 70 = 50°.',
        hi: 'त्रिभुज के कोणों का योग 180° होता है। इसलिए 180 − 60 − 70 = 50°।',
      },
      progress: 78,
      score: 88,
      duration: 8,
      color: '#4338ca',
      background: '#eef2ff',
    },
    {
      id: 'english',
      name: {
        en: 'English',
        hi: 'अंग्रेज़ी',
      },
      lesson: {
        en: 'Parts of speech',
        hi: 'शब्द भेद',
      },
      description: {
        en: 'Discover how words work together in a sentence.',
        hi: 'वाक्य में शब्दों की भूमिका समझें।',
      },
      question: {
        en: 'Which word is the adjective in: The bright sun shines?',
        hi: 'The bright sun shines वाक्य में विशेषण कौन-सा शब्द है?',
      },
      options: [
        { en: 'Sun', hi: 'Sun' },
        { en: 'Shines', hi: 'Shines' },
        { en: 'Bright', hi: 'Bright' },
      ],
      correctAnswer: 2,
      explanation: {
        en: 'Bright is an adjective because it describes the noun sun.',
        hi: 'Bright विशेषण है क्योंकि यह sun की विशेषता बताता है।',
      },
      progress: 64,
      score: 84,
      duration: 6,
      color: '#0f766e',
      background: '#f0fdfa',
    },
    {
      id: 'hindi',
      name: {
        en: 'Hindi',
        hi: 'हिंदी',
      },
      lesson: {
        en: 'Nouns and pronouns',
        hi: 'संज्ञा और सर्वनाम',
      },
      description: {
        en: 'Identify nouns and pronouns through examples.',
        hi: 'उदाहरणों से संज्ञा और सर्वनाम पहचानें।',
      },
      question: {
        en: 'Which of these Hindi words is a pronoun?',
        hi: 'इनमें से कौन-सा शब्द सर्वनाम है?',
      },
      options: [
        { en: 'वह', hi: 'वह' },
        { en: 'विद्यालय', hi: 'विद्यालय' },
        { en: 'पुस्तक', hi: 'पुस्तक' },
      ],
      correctAnswer: 0,
      explanation: {
        en: 'वह is a pronoun because it can replace a noun.',
        hi: 'वह सर्वनाम है क्योंकि इसका प्रयोग संज्ञा के स्थान पर होता है।',
      },
      progress: 52,
      score: 74,
      duration: 7,
      color: '#b45309',
      background: '#fffbeb',
    },
  ];

export const weeklyActivity:
  Record<ActivityPeriod, readonly number[]> = {
    current: [35, 60, 45, 60, 70, 0, 0],
    previous: [20, 45, 35, 50, 65, 30, 0],
  };

export const weekDays = {
  en: [
    'Mon', 'Tue', 'Wed', 'Thu',
    'Fri', 'Sat', 'Sun',
  ],
  hi: [
    'सोम', 'मंगल', 'बुध', 'गुरु',
    'शुक्र', 'शनि', 'रवि',
  ],
} as const;

export function getDemoSubject(
  id: SubjectId,
): DemoSubject {
  return demoSubjects.find(
    (subject) => subject.id === id,
  ) ?? demoSubjects[0];
}

export function getSubjectProgress(
  subject: DemoSubject,
  completed: readonly SubjectId[],
): number {
  return Math.min(
    100,
    subject.progress +
      (completed.includes(subject.id) ? 10 : 0),
  );
}
