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
