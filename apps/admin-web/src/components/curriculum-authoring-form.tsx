'use client';

import { ProgramCourseSelector } from './program-course-selector';
import type { ProgramCourseOption } from '@/lib/server/program-course-options';

import Link from 'next/link';

import { useActionState } from 'react';

import { AlertCircle, LoaderCircle, Plus } from 'lucide-react';

import {
  CONCEPT_TYPES,
  DIFFICULTIES,
  OBJECTIVE_TYPES,
  UNIT_TYPES,
  type AuthoringAction,
  type AuthoringKind,
} from '@/lib/auth/curriculum-authoring';

interface Option {
  readonly value: string;
  readonly label: string;
}

interface Props {
  readonly kind: AuthoringKind;
  readonly action: AuthoringAction;
  readonly cancelHref: string;
  readonly units?: readonly Option[];
  readonly courses?: readonly ProgramCourseOption[];
}

const LABELS: Record<AuthoringKind, string> = {
  curriculum: 'curriculum',
  version: 'draft version',
  unit: 'learning unit',
  concept: 'learning concept',
  objective: 'learning objective',
};

function FieldLabel({ label, required }: { readonly label: string; readonly required: boolean }) {
  return (
    <span className="vv-label">
      {label}

      {required ? (
        <span aria-hidden="true" className="ml-1 text-red-700">
          *
        </span>
      ) : (
        <span aria-hidden="true" className="ml-1 text-xs font-normal text-muted">
          (optional)
        </span>
      )}
    </span>
  );
}

function Field({
  name,
  label,
  type = 'text',
  required = true,
  defaultValue,
  maxLength,
  min,
  max,
  placeholder,
  help,
}: {
  readonly name: string;
  readonly label: string;
  readonly type?: string;
  readonly required?: boolean;
  readonly defaultValue?: string | number;
  readonly maxLength?: number;
  readonly min?: number;
  readonly max?: number;
  readonly placeholder?: string;
  readonly help?: string;
}) {
  return (
    <div className="vv-field min-w-0">
      <label htmlFor={name}>
        <FieldLabel label={label} required={required} />
      </label>

      <input
        id={name}
        aria-label={label}
        aria-describedby={help ? `${name}-help` : undefined}
        className="vv-input"
        name={name}
        type={type}
        required={required}
        defaultValue={defaultValue}
        maxLength={maxLength}
        min={min}
        max={max}
        placeholder={placeholder}
      />

      {help && (
        <p id={`${name}-help`} className="vv-help-text">
          {help}
        </p>
      )}
    </div>
  );
}

function SelectField({
  name,
  label,
  options,
  required = true,
}: {
  readonly name: string;
  readonly label: string;
  readonly options: readonly Option[];
  readonly required?: boolean;
}) {
  return (
    <div className="vv-field min-w-0">
      <label htmlFor={name}>
        <FieldLabel label={label} required={required} />
      </label>

      <select
        id={name}
        aria-label={label}
        name={name}
        required={required}
        defaultValue=""
        className="vv-select"
      >
        <option value="">{required ? 'Select an option' : 'None'}</option>

        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function enumOptions(values: readonly string[]) {
  return values.map((value) => ({
    value,
    label: value.replaceAll('_', ' '),
  }));
}

export function CurriculumAuthoringForm({
  kind,
  action,
  cancelHref,
  units = [],
  courses = [],
}: Props) {
  const [state, formAction, pending] = useActionState(action, {});

  const isContent = kind === 'unit' || kind === 'concept' || kind === 'objective';

  const missingUnits = kind === 'concept' && units.length === 0;

  const missingCourses = kind === 'curriculum' && courses.length === 0;

  return (
    <form
      action={formAction}
      aria-busy={pending}
      className="vv-panel vv-form-wide min-w-0 space-y-5 p-4 sm:p-6"
    >
      <header className="border-b border-line pb-4">
        <h2 className="text-base font-semibold text-heading">
          {kind === 'curriculum' ? 'Curriculum information' : 'Content information'}
        </h2>

        <p className="mt-1 text-sm text-muted">Fields marked with * are required.</p>
      </header>

      {state.error && (
        <div role="alert" className="vv-alert vv-alert-danger flex items-start gap-2">
          <AlertCircle size={18} aria-hidden="true" className="mt-0.5 shrink-0" />

          <p className="wrap-anywhere text-sm">{state.error}</p>
        </div>
      )}

      {state.success && (
        <p role="status" className="vv-alert vv-alert-success text-sm">
          {state.success}
        </p>
      )}

      {missingUnits && (
        <div className="vv-alert vv-alert-warning text-sm">
          Create a learning unit before adding a learning concept.
        </div>
      )}

      <fieldset disabled={pending} className="min-w-0 space-y-5">
        <legend className="sr-only">Create {LABELS[kind]}</legend>

        {kind === 'curriculum' && <ProgramCourseSelector courses={courses} />}

        <Field
          name={kind === 'curriculum' ? 'name' : 'title'}
          label={kind === 'curriculum' ? 'Curriculum name' : 'Title'}
          maxLength={200}
          placeholder={`Enter ${LABELS[kind]} ${kind === 'curriculum' ? 'name' : 'title'}`}
        />

        {kind !== 'version' && (
          <Field name="code" label="Code" maxLength={80} placeholder="Enter a unique code" />
        )}

        {kind === 'version' && (
          <>
            <Field
              name="defaultLocale"
              label="Default locale"
              defaultValue="en"
              maxLength={35}
              help="Language code for the default learning content, for example en or hi."
            />

            <Field name="changeSummary" label="Change summary" required={false} maxLength={5000} />
          </>
        )}

        {kind === 'unit' && (
          <>
            <SelectField name="type" label="Unit type" options={enumOptions(UNIT_TYPES)} />

            <SelectField
              name="parentUnitId"
              label="Parent learning unit"
              options={units}
              required={false}
            />
          </>
        )}

        {kind === 'concept' && (
          <>
            <SelectField name="curriculumUnitId" label="Learning unit" options={units} />

            <div className="grid gap-5 sm:grid-cols-2">
              <SelectField name="type" label="Concept type" options={enumOptions(CONCEPT_TYPES)} />

              <SelectField
                name="difficulty"
                label="Difficulty"
                options={enumOptions(DIFFICULTIES)}
              />
            </div>
          </>
        )}

        {kind === 'objective' && (
          <SelectField name="type" label="Objective type" options={enumOptions(OBJECTIVE_TYPES)} />
        )}

        {isContent && (
          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              name="sortOrder"
              label="Sort order"
              type="number"
              defaultValue={1}
              min={0}
              max={100000}
              help="Controls the display order."
            />

            {(kind === 'unit' || kind === 'concept') && (
              <Field
                name="estimatedMinutes"
                label="Estimated learning minutes"
                type="number"
                required={false}
                min={1}
                max={10000}
              />
            )}
          </div>
        )}

        <div className="vv-field">
          <label htmlFor="description">
            <FieldLabel label="Description" required={false} />
          </label>

          <textarea
            id="description"
            aria-label="Description"
            name="description"
            rows={5}
            maxLength={5000}
            placeholder="Describe the learning content..."
            className="vv-textarea"
          />
        </div>
      </fieldset>

      <div className="flex flex-col-reverse gap-2 border-t border-line pt-5 sm:flex-row sm:justify-end">
        {pending ? (
          <span aria-disabled="true" className="vv-button-secondary opacity-50">
            Cancel
          </span>
        ) : (
          <Link href={cancelHref} className="vv-button-secondary">
            Cancel
          </Link>
        )}

        <button
          type="submit"
          disabled={pending || missingUnits || missingCourses}
          className="vv-button"
        >
          {pending ? (
            <LoaderCircle
              size={17}
              aria-hidden="true"
              className="animate-spin motion-reduce:animate-none"
            />
          ) : (
            <Plus size={17} aria-hidden="true" />
          )}

          {pending ? 'Creating...' : `Create ${LABELS[kind]}`}
        </button>
      </div>
    </form>
  );
}
