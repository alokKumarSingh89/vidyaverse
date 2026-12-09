'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import { LoaderCircle } from 'lucide-react';

import { AdminFormSection } from '@/components/admin-form-section';

import {
  CATALOG_STATUSES,
  isCatalogStatus,
  type CatalogFormAction,
  type EducationSystemInput,
} from '@/lib/auth/academic-catalog';

interface Props {
  readonly action: CatalogFormAction;
  readonly initial?: EducationSystemInput;
  readonly cancelHref: string;
}

const EMPTY: EducationSystemInput = {
  code: '',
  name: '',
  countryCode: null,
  description: null,
  status: 'ACTIVE',
};

export function EducationSystemForm({ action, initial, cancelHref }: Props) {
  const [state, formAction, pending] = useActionState(action, {});

  const [values, setValues] = useState(initial ?? EMPTY);

  function update<K extends keyof EducationSystemInput>(field: K, value: EducationSystemInput[K]) {
    setValues((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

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

      <fieldset disabled={pending} className="min-w-0 space-y-6 divide-y divide-slate-200">
        <legend className="sr-only">Education system information</legend>

        <AdminFormSection
          title="Basic information"
          description="Identify and configure the education system."
        >
          <div className="vv-field min-w-0 md:col-span-2">
            <label className="vv-label" htmlFor="system-name">
              System name *
            </label>

            <input
              id="system-name"
              name="name"
              className="vv-input"
              value={values.name}
              onChange={(event) => update('name', event.target.value)}
              required
              maxLength={200}
              placeholder="Indian Education System"
            />
          </div>

          <div className="vv-field min-w-0">
            <label className="vv-label" htmlFor="system-code">
              System code *
            </label>

            <input
              id="system-code"
              name="code"
              className="vv-input"
              value={values.code}
              onChange={(event) => update('code', event.target.value.toUpperCase())}
              required
              maxLength={50}
              pattern="[A-Z0-9][A-Z0-9_\\-]{0,49}"
              placeholder="IN"
              aria-describedby="system-code-help"
            />

            <p id="system-code-help" className="vv-help-text">
              Unique letters, numbers, underscores or hyphens.
            </p>
          </div>

          <div className="vv-field min-w-0">
            <label className="vv-label" htmlFor="country-code">
              Country code
            </label>

            <input
              id="country-code"
              name="countryCode"
              className="vv-input"
              value={values.countryCode ?? ''}
              onChange={(event) => update('countryCode', event.target.value.toUpperCase())}
              maxLength={2}
              pattern="[A-Z]{2}"
              placeholder="IN"
              aria-describedby="country-code-help"
            />

            <p id="country-code-help" className="vv-help-text">
              Two-letter country code. Leave blank if not applicable.
            </p>
          </div>

          <div className="vv-field min-w-0">
            <label className="vv-label" htmlFor="system-status">
              Status *
            </label>

            <select
              id="system-status"
              name="status"
              className="vv-select"
              value={values.status}
              required
              onChange={(event) => {
                if (isCatalogStatus(event.target.value)) {
                  update('status', event.target.value);
                }
              }}
            >
              {CATALOG_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status[0] + status.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
          </div>
        </AdminFormSection>

        <div className="pt-6">
          <AdminFormSection
            title="Additional information"
            description="Provide optional context about this education system."
          >
            <div className="vv-field min-w-0 md:col-span-2">
              <label className="vv-label" htmlFor="system-description">
                Description
              </label>

              <textarea
                id="system-description"
                name="description"
                className="vv-textarea"
                value={values.description ?? ''}
                onChange={(event) => update('description', event.target.value)}
                maxLength={2000}
                rows={4}
                placeholder="Enter a description..."
                aria-describedby="system-description-help"
              />

              <p id="system-description-help" className="vv-help-text text-right tabular-nums">
                {(values.description ?? '').length} / 2000
              </p>
            </div>
          </AdminFormSection>
        </div>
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

        <button type="submit" className="vv-button" disabled={pending}>
          {pending && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}

          {pending ? 'Saving...' : initial ? 'Save changes' : 'Create education system'}
        </button>
      </div>
    </form>
  );
}
