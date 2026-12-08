'use client';

import Link from 'next/link';

import { useActionState } from 'react';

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
}

const LABELS: Record<AuthoringKind, string> = {
  curriculum: 'curriculum',
  version: 'draft version',
  unit: 'learning unit',
  concept: 'learning concept',
  objective: 'learning objective',
};

function Field({
  name,
  label,
  type = 'text',
  required = true,
  defaultValue,
  maxLength,
  min,
  max,
}: {
  readonly name: string;
  readonly label: string;
  readonly type?: string;
  readonly required?: boolean;
  readonly defaultValue?: string | number;
  readonly maxLength?: number;
  readonly min?: number;
  readonly max?: number;
}) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-medium text-heading">
        {label}
      </span>

      <input
        className="admin-input w-full"
        name={name}
        type={type}
        required={required}
        defaultValue={defaultValue}
        maxLength={maxLength}
        min={min}
        max={max}
      />
    </label>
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
    <label className="block space-y-2">
      <span className="text-sm font-medium text-heading">
        {label}
      </span>

      <select
        name={name}
        required={required}
        defaultValue=""
        className="admin-input w-full"
      >
        <option value="">
          {required ? 'Select an option' : 'None'}
        </option>

        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
          >
            {option.label}
          </option>
        ))}
      </select>
    </label>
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
}: Props) {
  const [state, formAction, pending] =
    useActionState(action, {});

  const isContent =
    kind === 'unit' ||
    kind === 'concept' ||
    kind === 'objective';

  return (
    <form
      action={formAction}
      className="admin-panel max-w-3xl space-y-6 p-6"
    >
      {state.error && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          {state.error}
        </p>
      )}

      {state.success && (
        <p role="status" className="text-sm">
          {state.success}
        </p>
      )}

      <fieldset
        disabled={pending}
        className="space-y-5"
      >
        {kind === 'curriculum' && (
          <Field
            name="programCourseId"
            label="Program course ID"
            maxLength={36}
          />
        )}

        <Field
          name={
            kind === 'curriculum'
              ? 'name'
              : 'title'
          }
          label={
            kind === 'curriculum'
              ? 'Curriculum name'
              : 'Title'
          }
          maxLength={200}
        />

        {kind !== 'version' && (
          <Field
            name="code"
            label="Code"
            maxLength={80}
          />
        )}

        {kind === 'version' && (
          <>
            <Field
              name="defaultLocale"
              label="Default locale"
              defaultValue="en"
              maxLength={35}
            />

            <Field
              name="changeSummary"
              label="Change summary"
              required={false}
              maxLength={5000}
            />
          </>
        )}

        {kind === 'unit' && (
          <>
            <SelectField
              name="type"
              label="Unit type"
              options={enumOptions(UNIT_TYPES)}
            />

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
            <SelectField
              name="curriculumUnitId"
              label="Learning unit"
              options={units}
            />

            <SelectField
              name="type"
              label="Concept type"
              options={enumOptions(CONCEPT_TYPES)}
            />

            <SelectField
              name="difficulty"
              label="Difficulty"
              options={enumOptions(DIFFICULTIES)}
            />
          </>
        )}

        {kind === 'objective' && (
          <SelectField
            name="type"
            label="Objective type"
            options={enumOptions(OBJECTIVE_TYPES)}
          />
        )}

        {isContent && (
          <Field
            name="sortOrder"
            label="Sort order"
            type="number"
            defaultValue={1}
            min={0}
            max={100000}
          />
        )}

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

        <label className="block space-y-2">
          <span className="text-sm font-medium text-heading">
            Description
          </span>

          <textarea
            name="description"
            rows={5}
            maxLength={5000}
            className="admin-input w-full"
          />
        </label>
      </fieldset>

      <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-5">
        <Link
          href={cancelHref}
          className="admin-secondary-button"
        >
          Cancel
        </Link>

        <button
          type="submit"
          disabled={pending}
          className="admin-button disabled:opacity-50"
        >
          {pending
            ? 'Creating...'
            : `Create ${LABELS[kind]}`}
        </button>
      </div>
    </form>
  );
}
