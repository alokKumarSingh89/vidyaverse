export const CATALOG_STATUSES = ['ACTIVE', 'INACTIVE', 'ARCHIVED'] as const;

export type CatalogStatus = (typeof CATALOG_STATUSES)[number];

export const ACADEMIC_RESOURCES = [
  {
    slug: 'education-systems',
    permission: 'education-system',
    label: 'Education systems',
    description: 'National and international education systems.',
  },
  {
    slug: 'academic-authorities',
    permission: 'academic-authority',
    label: 'Academic authorities',
    description: 'Education boards, universities and institutions.',
  },
  {
    slug: 'education-stages',
    permission: 'education-stage',
    label: 'Education stages',
    description: 'Preschool, school and higher education stages.',
  },
  {
    slug: 'academic-programs',
    permission: 'academic-program',
    label: 'Academic programs',
    description: 'School, undergraduate and postgraduate programs.',
  },
  {
    slug: 'academic-levels',
    permission: 'academic-level',
    label: 'Academic levels',
    description: 'Classes, grades and academic years.',
  },
  {
    slug: 'academic-terms',
    permission: 'academic-term',
    label: 'Academic terms',
    description: 'Annual terms and semesters.',
  },
  {
    slug: 'academic-specializations',
    permission: 'academic-specialization',
    label: 'Academic specializations',
    description: 'Program streams and specializations.',
  },
  {
    slug: 'subjects',
    permission: 'subject',
    label: 'Subjects',
    description: 'Academic subjects and disciplines.',
  },
  {
    slug: 'program-courses',
    permission: 'program-course',
    label: 'Program courses',
    description: 'Courses associated with academic programs.',
  },
] as const;

export type CatalogResource = (typeof ACADEMIC_RESOURCES)[number]['slug'];

export type CatalogAction = 'read' | 'create' | 'update' | 'delete';

export function catalogPermission(resource: CatalogResource, action: CatalogAction): string {
  const definition = ACADEMIC_RESOURCES.find((item) => item.slug === resource);

  if (!definition) {
    throw new Error('Unknown academic catalog resource');
  }

  return `curriculum.${definition.permission}.${action}`;
}

export function canManageCatalog(
  permissions: readonly string[],
  resource: CatalogResource,
  action: CatalogAction,
): boolean {
  return permissions.includes(catalogPermission(resource, action));
}

export function canAccessAcademicCatalog(permissions: readonly string[]): boolean {
  return ACADEMIC_RESOURCES.some((resource) =>
    (['read', 'create', 'update', 'delete'] as const).some((action) =>
      canManageCatalog(permissions, resource.slug, action),
    ),
  );
}

export interface EducationSystem {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly countryCode: string | null;
  readonly description: string | null;
  readonly status: CatalogStatus;
  readonly authorityCount: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface EducationSystemInput {
  readonly code: string;
  readonly name: string;
  readonly countryCode: string | null;
  readonly description: string | null;
  readonly status: CatalogStatus;
}

export interface CatalogPage<T> {
  readonly items: readonly T[];
  readonly pagination: {
    readonly page: number;
    readonly limit: number;
    readonly total: number;
    readonly totalPages: number;
    readonly hasNext: boolean;
    readonly hasPrevious: boolean;
  };
}

export interface CatalogFormState {
  readonly error?: string;
  readonly values?: EducationSystemInput;
}

export type CatalogFormAction = (
  state: CatalogFormState,
  data: FormData,
) => Promise<CatalogFormState>;

export function isCatalogStatus(value: unknown): value is CatalogStatus {
  return typeof value === 'string' && CATALOG_STATUSES.some((status) => status === value);
}

export function parseEducationSystemForm(data: FormData): EducationSystemInput | null {
  const read = (name: string) => {
    const value = data.get(name);

    return typeof value === 'string' ? value.normalize('NFC').trim() : null;
  };

  const code = read('code')?.toUpperCase();
  const name = read('name');
  const countryCode = read('countryCode')?.toUpperCase() || null;
  const description = read('description') || null;
  const status = read('status');

  if (
    !code ||
    !/^[A-Z0-9][A-Z0-9_-]{0,49}$/.test(code) ||
    !name ||
    name.length > 200 ||
    (countryCode !== null && !/^[A-Z]{2}$/.test(countryCode)) ||
    (description !== null && description.length > 2000) ||
    !isCatalogStatus(status)
  ) {
    return null;
  }

  return {
    code,
    name,
    countryCode,
    description,
    status,
  };
}
