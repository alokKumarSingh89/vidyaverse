export type LearningLanguage = 'en' | 'hi';

export type LocalText = Readonly<
  Record<LearningLanguage, string>
>;

export type ConceptId =
  | 'fractions'
  | 'water'
  | 'earth'
  | 'nouns';

export interface LearningConcept {
  id: ConceptId;
  subject: LocalText;
  title: LocalText;
  question: LocalText;
  explanation: LocalText;
  takeaway: LocalText;
  steps: readonly LocalText[];
  practice: {
    question: LocalText;
    options: readonly LocalText[];
    correctIndex: number;
    feedback: LocalText;
  };
}

export interface LearningPreviewProvider {
  readonly kind: 'scripted';

  listConcepts(): readonly LearningConcept[];

  getConcept(id: ConceptId): LearningConcept;
}
