export interface CloneCurriculumVersionInput {
  readonly sourceVersionId: string;
  readonly actorUserId: string;
  readonly title?: string;
  readonly changeSummary?: string;
}

export interface CloneCurriculumVersionResult {
  readonly sourceVersionId: string;
  readonly versionId: string;
  readonly version: number;
  readonly clonedUnits: number;
  readonly clonedConcepts: number;
  readonly clonedObjectives: number;
  readonly clonedExperiences: number;
  readonly clonedPrerequisites: number;
  readonly clonedTranslations: number;
}

export interface CurriculumCloneMappings {
  readonly units: Map<string, string>;
  readonly concepts: Map<string, string>;
  readonly objectives: Map<string, string>;
  readonly experiences: Map<string, string>;
}
