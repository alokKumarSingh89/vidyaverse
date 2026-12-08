export const UNIT_TYPES = [
  'MODULE',
  'UNIT',
  'CHAPTER',
  'SECTION',
  'TOPIC',
  'SUBTOPIC',
  'LESSON',
] as const;

export const CONCEPT_TYPES = [
  'THEORY',
  'VISUAL',
  'INTERACTIVE',
  'SIMULATION',
  'EXPERIMENT',
  'PRACTICAL',
  'CASE_STUDY',
  'RESEARCH',
  'PROJECT',
  'GAME_BASED',
  'STORY_BASED',
] as const;

export const DIFFICULTIES = [
  'BEGINNER',
  'INTERMEDIATE',
  'ADVANCED',
  'EXPERT',
] as const;

export const OBJECTIVE_TYPES = [
  'KNOWLEDGE',
  'UNDERSTANDING',
  'APPLICATION',
  'ANALYSIS',
  'EVALUATION',
  'CREATION',
] as const;

export type AuthoringKind =
  | 'curriculum'
  | 'version'
  | 'unit'
  | 'concept'
  | 'objective';

export interface AuthoringContext {
  readonly kind: AuthoringKind;
  readonly curriculumId?: string;
  readonly versionId?: string;
  readonly conceptId?: string;
}

export interface AuthoringState {
  readonly error?: string;
  readonly success?: string;
}

export type AuthoringAction = (
  state: AuthoringState,
  data: FormData,
) => Promise<AuthoringState>;
