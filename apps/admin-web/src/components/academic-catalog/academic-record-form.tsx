'use client';

import { useActionState, useState } from 'react';

import Link from 'next/link';

import { LoaderCircle } from 'lucide-react';

import type { CatalogFormAction } from '@/lib/auth/academic-catalog';

import {
  initialCatalogValues,
  type CatalogRecordInput,
} from '@/lib/academic-catalog/record-validation';

import type {
  CatalogField,
  FieldOption,
  ResourceConfig,
} from '@/lib/academic-catalog/resource-config';

interface Props {
  readonly config: ResourceConfig;
  readonly action: CatalogFormAction;
  readonly cancelHref: string;
  readonly initial?: CatalogRecordInput;
  readonly relationOptions: Record<string, readonly FieldOption[]>;
}

interface FieldProps {
  readonly field: CatalogField;
  readonly value: string;
  readonly options: readonly FieldOption[];
  readonly editing: boolean;
  readonly onChange: (value: string) => void;
}

function DynamicField({ field, value, options, editing, onChange }: FieldProps) {
  const id = `catalog-${field.name}`;

  const immutable = editing && field.immutable;

  return (
    <div className="vv-field min-w-0">
      <label htmlFor={id} className="vv-label">
        {field.label}
        {field.required ? ' *' : ''}
      </label>

      {immutable ? (
        <>
          <input
            id={id}
            className="vv-input"
            value={options.find((option) => option.value === value)?.label ?? value}
            readOnly
            aria-describedby={`${id}-help`}
          />

          <input type="hidden" name={field.name} value={value} />

          <p id={`${id}-help`} className="vv-help-text">
            This relationship cannot be changed after creation.
          </p>
        </>
      ) : field.kind === 'textarea' ? (
        <textarea
          id={id}
          name={field.name}
          className="vv-textarea"
          value={value}
          required={field.required}
          maxLength={field.maxLength}
          rows={4}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : field.kind === 'select' || field.kind === 'relation' ? (
        <select
          id={id}
          name={field.name}
          className="vv-select"
          value={value}
          required={field.required}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">Select {field.label.toLowerCase()}</option>

          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={id}
          name={field.name}
          type={field.kind === 'number' ? 'number' : field.kind === 'url' ? 'url' : 'text'}
          className="vv-input"
          value={value}
          required={field.required}
          maxLength={field.maxLength}
          min={field.min}
          max={field.max}
          step={field.kind === 'number' ? 1 : undefined}
          onChange={(event) =>
            onChange(field.name === 'code' ? event.target.value.toUpperCase() : event.target.value)
          }
        />
      )}
    </div>
  );
}

export function AcademicRecordForm({
  config,
  action,
  cancelHref,
  initial,
  relationOptions,
}: Props) {
  const [state, formAction, pending] = useActionState(action, {});

  const [values, setValues] = useState(() => initialCatalogValues(config, initial));

  const editing = initial !== undefined;

  const missingParent = config.fields.some(
    (field) =>
      field.kind === 'relation' &&
      field.required &&
      !(editing && field.immutable) &&
      (relationOptions[field.name]?.length ?? 0) === 0,
  );

  return (
    <form
      action={formAction}
      className="vv-panel vv-form-wide space-y-5 p-4 sm:p-6"
      aria-busy={pending}
    >
      <p className="vv-help-text">Fields marked * are required.</p>

      {state.error && (
        <div role="alert" className="vv-alert vv-alert-danger">
          {state.error}
        </div>
      )}

      {missingParent && (
        <div role="alert" className="vv-alert vv-alert-warning">
          No eligible parent records are available. Create or activate the required parent record
          first.
        </div>
      )}

      <fieldset disabled={pending} className="min-w-0 space-y-4">
        <legend className="sr-only">{config.singular} information</legend>

        {config.fields.map((field) => (
          <DynamicField
            key={field.name}
            field={field}
            value={values[field.name] ?? ''}
            options={
              field.kind === 'relation'
                ? (relationOptions[field.name] ?? [])
                : (field.options ?? [])
            }
            editing={editing}
            onChange={(value) =>
              setValues((previous) => ({
                ...previous,
                [field.name]: value,
              }))
            }
          />
        ))}
      </fieldset>

      <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
        {pending ? (
          <span className="vv-button-secondary" aria-disabled="true">
            Cancel
          </span>
        ) : (
          <Link href={cancelHref} className="vv-button-secondary">
            Cancel
          </Link>
        )}

        <button type="submit" className="vv-button" disabled={pending || missingParent}>
          {pending && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}

          {pending
            ? 'Saving...'
            : editing
              ? 'Save changes'
              : `Create ${config.singular.toLowerCase()}`}
        </button>
      </div>
    </form>
  );
}
