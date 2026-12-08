export interface CurriculumSummary {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly status: string;
}

export interface CurriculumPage {
  readonly items: readonly CurriculumSummary[];
  readonly pagination: {
    readonly page: number;
    readonly limit: number;
    readonly total: number;
    readonly totalPages: number;
    readonly hasNext: boolean;
    readonly hasPrevious: boolean;
  };
}

export interface ExplorerPage<T> {
  readonly items: readonly T[];
  readonly pagination: CurriculumPage['pagination'];
}

export interface VersionSummary {
  readonly id: string;
  readonly curriculumId: string;
  readonly version: number;
  readonly title: string;
  readonly status: string;
  readonly defaultLocale: string;
}

export interface VersionDetails extends VersionSummary {
  readonly description: string | null;
  readonly curriculum: CurriculumSummary;
  readonly unitCount: number;
}

export interface UnitSummary {
  readonly id: string;
  readonly curriculumVersionId: string;
  readonly parentUnitId: string | null;
  readonly code: string;
  readonly title: string;
  readonly type: string;
  readonly childCount: number;
  readonly conceptCount: number;
}

export interface ConceptSummary {
  readonly id: string;
  readonly curriculumVersionId: string;
  readonly curriculumUnitId: string;
  readonly code: string;
  readonly title: string;
  readonly type: string;
  readonly difficulty: string;
  readonly objectiveCount: number;
  readonly experienceCount: number;
  readonly prerequisiteCount: number;
}

export interface ConceptDetails extends ConceptSummary {
  readonly description: string | null;
  readonly unitTitle: string;
  readonly translationCount: number;
}
