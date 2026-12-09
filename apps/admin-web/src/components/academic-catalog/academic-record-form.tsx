'use client';

import {
  getContextualRelationOptions,
  updateContextualFormValues,
} from '@/lib/academic-catalog/relationship-options';

import { useActionState, useState } from 'react';

import Link from 'next/link';

import { LoaderCircle, LockKeyhole } from 'lucide-react';
import { AdminFormSection } from '@/components/admin-form-section';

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
  readonly disabled?: boolean;
  readonly onChange: (value: string) => void;
}

function DynamicField({ field, value, options, editing, disabled = false, onChange }: FieldProps) {
  const id = `catalog-${field.name}`;

  const immutable = editing && field.immutable;

  return (
    <div
      className={`vv-field min-w-0 ${
        field.kind === 'textarea' ||
        field.kind === 'relation' ||
        field.name === 'name' ||
        field.kind === 'url'
          ? 'md:col-span-2'
          : ''
      }`}
    >
      <label htmlFor={id} className="vv-label">
        {field.label}
        {field.required ? ' *' : ''}
      </label>

      {immutable ? (
        <>
          <div className="relative">
            <LockKeyhole
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
            />
            <input
              id={id}
              className="vv-input bg-slate-100 pl-10 text-slate-600"
              value={
                options.find((option) => option.value === value)?.label ??
                (value || 'Not specified')
              }
              readOnly
              aria-describedby={`${id}-help`}
            />
          </div>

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
          disabled={disabled}
          value={value}
          required={field.required}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">
            {field.required
              ? `Select ${field.label.toLowerCase()}`
              : field.name === 'academicSpecializationId'
                ? 'No specialization'
                : 'Not specified'}
          </option>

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
          step={field.kind === 'number' ? 10 ** -(field.decimalPlaces ?? 0) : undefined}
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

  const isCourseCreation = !editing && config.resource === 'program-courses';

  const getOptions = (fieldName: string) =>
    getContextualRelationOptions(config.resource, fieldName, values, relationOptions, editing);

  const missingCompatibleSubject =
    isCourseCreation && Boolean(values.academicTermId) && getOptions('subjectId').length === 0;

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
      className="vv-panel w-full max-w-[800px] space-y-6 p-4 sm:p-6"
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

      {missingCompatibleSubject && (
        <div role="alert" className="vv-alert vv-alert-warning">
          No active subjects are available for the selected academic authority.
        </div>
      )}

      <fieldset disabled={pending} className="min-w-0 divide-y divide-slate-200 space-y-6">
        <legend className="sr-only">{config.singular} information</legend>

        {[
          {
            title: 'Academic relationships',
            description: 'Define where this record belongs.',
            fields: config.fields.filter((field) => field.kind === 'relation'),
          },
          {
            title: 'Basic information',
            description: 'Identify and configure this record.',
            fields: config.fields
              .filter(
                (field) =>
                  field.kind !== 'relation' && field.kind !== 'textarea' && field.kind !== 'url',
              )
              .sort((left, right) => {
                const order = ['name', 'code', 'shortName', 'type', 'status'];

                const rank = (name: string) => {
                  const index = order.indexOf(name);
                  return index === -1 ? order.length : index;
                };

                return rank(left.name) - rank(right.name);
              }),
          },
          {
            title: 'Additional information',
            fields: config.fields
              .filter((field) => field.kind === 'textarea' || field.kind === 'url')
              .sort((left, right) => Number(right.kind === 'url') - Number(left.kind === 'url')),
          },
        ]
          .filter((section) => section.fields.length > 0)
          .map((section, index) => (
            <div key={section.title} className={index > 0 ? 'pt-6' : undefined}>
              <AdminFormSection title={section.title} description={section.description}>
                {section.fields.map((field) => (
                  <DynamicField
                    key={field.name}
                    field={field}
                    value={values[field.name] ?? ''}
                    options={
                      field.kind === 'relation' ? getOptions(field.name) : (field.options ?? [])
                    }
                    editing={editing}
                    disabled={
                      isCourseCreation &&
                      !values.academicTermId &&
                      (field.name === 'subjectId' || field.name === 'academicSpecializationId')
                    }
                    onChange={(value) =>
                      setValues((previous) =>
                        updateContextualFormValues(config.resource, previous, field.name, value),
                      )
                    }
                  />
                ))}
              </AdminFormSection>
            </div>
          ))}
      </fieldset>

      <div className="flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
        {pending ? (
          <span className="vv-button-secondary" aria-disabled="true">
            Cancel
          </span>
        ) : (
          <Link href={cancelHref} className="vv-button-secondary">
            Cancel
          </Link>
        )}

        <button
          type="submit"
          className="vv-button"
          disabled={
            pending ||
            missingParent ||
            missingCompatibleSubject ||
            (isCourseCreation && !values.academicTermId)
          }
        >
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
