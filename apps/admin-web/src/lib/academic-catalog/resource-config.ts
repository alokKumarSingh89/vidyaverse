import type { CatalogResource } from '@/lib/auth/academic-catalog';

export type FieldKind = 'text' | 'textarea' | 'number' | 'select' | 'relation' | 'url';

export interface FieldOption {
  readonly value: string;
  readonly label: string;
}

export interface CatalogField {
  readonly name: string;
  readonly label: string;
  readonly kind: FieldKind;
  readonly required?: boolean;
  readonly maxLength?: number;
  readonly min?: number;
  readonly max?: number;
  readonly immutable?: boolean;
  readonly options?: readonly FieldOption[];
  readonly relation?: CatalogResource;
  readonly defaultValue?: string;
}

export interface ResourceConfig {
  readonly resource: CatalogResource;
  readonly singular: string;
  readonly plural: string;
  readonly description: string;
  readonly fields: readonly CatalogField[];
  readonly dependencies: readonly {
    readonly field: string;
    readonly label: string;
  }[];
}

export const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
  { value: 'ARCHIVED', label: 'Archived' },
] as const;

export const AUTHORITY_TYPE_OPTIONS = [
  { value: 'SCHOOL_BOARD', label: 'School board' },
  { value: 'UNIVERSITY', label: 'University' },
  { value: 'INSTITUTION', label: 'Institution' },
  { value: 'GOVERNMENT', label: 'Government' },
  { value: 'INDEPENDENT', label: 'Independent' },
] as const;

const COMMON_FIELDS: readonly CatalogField[] = [
  {
    name: 'name',
    label: 'Name',
    kind: 'text',
    required: true,
    maxLength: 200,
  },
  {
    name: 'code',
    label: 'Code',
    kind: 'text',
    required: true,
    maxLength: 50,
  },
  {
    name: 'description',
    label: 'Description',
    kind: 'textarea',
    maxLength: 2000,
  },
  {
    name: 'status',
    label: 'Status',
    kind: 'select',
    required: true,
    options: STATUS_OPTIONS,
    defaultValue: 'ACTIVE',
  },
];

function enumOptions(values: readonly string[]): readonly FieldOption[] {
  return values.map((value) => ({
    value,
    label: value
      .toLowerCase()
      .replaceAll('_', ' ')
      .replace(/^./, (letter) => letter.toUpperCase()),
  }));
}

function parentField(name: string, label: string, relation: CatalogResource): CatalogField {
  return {
    name,
    label,
    relation,
    kind: 'relation',
    required: true,
    immutable: true,
  };
}

const NAMED_FIELDS = COMMON_FIELDS.filter((field) => field.name !== 'description');

const SORT_ORDER_FIELD: CatalogField = {
  name: 'sortOrder',
  label: 'Sort order',
  kind: 'number',
  required: true,
  min: 0,
  max: 10000,
  defaultValue: '0',
};

export const RESOURCE_CONFIGS = {
  'education-stages': {
    resource: 'education-stages',
    singular: 'Education stage',
    plural: 'Education stages',
    description: 'Manage stages from preschool through higher education.',
    fields: [
      ...COMMON_FIELDS,
      {
        name: 'sortOrder',
        label: 'Sort order',
        kind: 'number',
        required: true,
        min: 0,
        max: 10000,
        defaultValue: '0',
      },
    ],
    dependencies: [{ field: 'programCount', label: 'Academic programs' }],
  },
  'academic-authorities': {
    resource: 'academic-authorities',
    singular: 'Academic authority',
    plural: 'Academic authorities',
    description: 'Manage education boards, universities and institutions.',
    fields: [
      {
        name: 'educationSystemId',
        label: 'Education system',
        kind: 'relation',
        required: true,
        immutable: true,
        relation: 'education-systems',
      },
      ...COMMON_FIELDS,
      {
        name: 'shortName',
        label: 'Short name',
        kind: 'text',
        maxLength: 50,
      },
      {
        name: 'type',
        label: 'Authority type',
        kind: 'select',
        required: true,
        options: AUTHORITY_TYPE_OPTIONS,
        defaultValue: 'SCHOOL_BOARD',
      },
      {
        name: 'website',
        label: 'Official website',
        kind: 'url',
        maxLength: 500,
      },
    ],
    dependencies: [
      { field: 'programCount', label: 'Academic programs' },
      { field: 'subjectCount', label: 'Subjects' },
    ],
  },

  'academic-programs': {
    resource: 'academic-programs',
    singular: 'Academic program',
    plural: 'Academic programs',
    description: 'Manage school programs, degrees and qualifications.',
    fields: [
      parentField('academicAuthorityId', 'Academic authority', 'academic-authorities'),
      parentField('educationStageId', 'Education stage', 'education-stages'),
      ...COMMON_FIELDS,
      {
        name: 'type',
        label: 'Program type',
        kind: 'select',
        required: true,
        options: enumOptions([
          'EARLY_CHILDHOOD',
          'SCHOOL',
          'CERTIFICATE',
          'DIPLOMA',
          'BACHELOR',
          'INTEGRATED_DEGREE',
          'POSTGRADUATE_DIPLOMA',
          'MASTER',
          'PROFESSIONAL',
        ]),
        defaultValue: 'SCHOOL',
      },
      {
        name: 'deliveryMode',
        label: 'Delivery mode',
        kind: 'select',
        required: true,
        options: enumOptions(['FULL_TIME', 'PART_TIME', 'DISTANCE', 'ONLINE', 'HYBRID']),
        defaultValue: 'FULL_TIME',
      },
      {
        name: 'durationMonths',
        label: 'Duration (months)',
        kind: 'number',
        min: 1,
        max: 240,
      },
    ],
    dependencies: [
      { field: 'levelCount', label: 'Levels' },
      { field: 'specializationCount', label: 'Specializations' },
      { field: 'translationCount', label: 'Translations' },
    ],
  },
  'academic-levels': {
    resource: 'academic-levels',
    singular: 'Academic level',
    plural: 'Academic levels',
    description: 'Manage classes, academic years and qualification levels.',
    fields: [
      parentField('academicProgramId', 'Academic program', 'academic-programs'),
      ...NAMED_FIELDS,
      {
        name: 'type',
        label: 'Level type',
        kind: 'select',
        required: true,
        options: enumOptions(['KINDERGARTEN', 'GRADE', 'YEAR', 'LEVEL', 'FOUNDATION']),
        defaultValue: 'GRADE',
      },
      SORT_ORDER_FIELD,
    ],
    dependencies: [
      { field: 'termCount', label: 'Terms' },
      { field: 'translationCount', label: 'Translations' },
    ],
  },
  'academic-terms': {
    resource: 'academic-terms',
    singular: 'Academic term',
    plural: 'Academic terms',
    description: 'Manage annual terms, semesters and academic periods.',
    fields: [
      parentField('academicLevelId', 'Academic level', 'academic-levels'),
      ...NAMED_FIELDS,
      {
        name: 'type',
        label: 'Term type',
        kind: 'select',
        required: true,
        options: enumOptions(['ANNUAL', 'SEMESTER', 'TRIMESTER', 'QUARTER', 'MODULE', 'FLEXIBLE']),
        defaultValue: 'ANNUAL',
      },
      SORT_ORDER_FIELD,
    ],
    dependencies: [{ field: 'programCourseCount', label: 'Program courses' }],
  },
} as const satisfies Partial<Record<CatalogResource, ResourceConfig>>;

export type ManagedResource = keyof typeof RESOURCE_CONFIGS;

export function isManagedResource(value: string): value is ManagedResource {
  return Object.hasOwn(RESOURCE_CONFIGS, value);
}

export function getResourceConfig(resource: ManagedResource): ResourceConfig {
  return RESOURCE_CONFIGS[resource];
}

export function resourceHref(resource: ManagedResource): string {
  return `/academic-catalog/${resource}`;
}
