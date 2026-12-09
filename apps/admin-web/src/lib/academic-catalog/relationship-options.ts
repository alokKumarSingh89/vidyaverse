import type { FieldOption, ResourceConfig } from './resource-config';

type RelationOptions = Readonly<Record<string, readonly FieldOption[]>>;

type FormValues = Readonly<Record<string, string>>;

export function getContextualRelationOptions(
  resource: ResourceConfig['resource'],
  fieldName: string,
  values: FormValues,
  options: RelationOptions,
  editing: boolean,
): readonly FieldOption[] {
  const available = options[fieldName] ?? [];

  if (editing || resource !== 'program-courses') {
    return available;
  }

  if (fieldName !== 'subjectId' && fieldName !== 'academicSpecializationId') {
    return available;
  }

  const term = options.academicTermId?.find((option) => option.value === values.academicTermId);

  if (!term) {
    return [];
  }

  if (fieldName === 'subjectId') {
    if (!term.academicAuthorityId) {
      return [];
    }

    return available.filter((option) => option.academicAuthorityId === term.academicAuthorityId);
  }

  if (!term.academicProgramId) {
    return [];
  }

  return available.filter((option) => option.academicProgramId === term.academicProgramId);
}

export function updateContextualFormValues(
  resource: ResourceConfig['resource'],
  previous: FormValues,
  fieldName: string,
  value: string,
): Record<string, string> {
  const next = {
    ...previous,
    [fieldName]: value,
  };

  if (
    resource === 'program-courses' &&
    fieldName === 'academicTermId' &&
    previous.academicTermId !== value
  ) {
    next.subjectId = '';
    next.academicSpecializationId = '';
  }

  return next;
}
