import { notFound } from 'next/navigation';
import { Landmark, LockKeyhole } from 'lucide-react';

import { AdminPageHeader } from '@/components/admin-page-header';
import { AdminStatusIndicator } from '@/components/admin-status-indicator';
import { CatalogRecordActions } from '@/components/academic-catalog/catalog-record-actions';

import { canManageCatalog } from '@/lib/auth/academic-catalog';
import { requireAdminSession } from '@/lib/server/session';

import {
  getEducationSystem,
  isCatalogId,
} from '@/lib/server/education-system-client';

import { ServiceError } from '@/lib/server/service-client';

import { removeEducationSystem } from '../actions';

const BASE = '/academic-catalog/education-systems';

export default async function EducationSystemDetailsPage({
  params,
}: {
  readonly params: Promise<{ id: string }>;
}) {
  const session = await requireAdminSession();
  const permissions = session.principal.permissions;

  if (!canManageCatalog(permissions, 'education-systems', 'read')) {
    notFound();
  }

  const { id } = await params;

  if (!isCatalogId(id)) notFound();

  const system = await getEducationSystem(
    session.token,
    id,
  ).catch((error: unknown) => {
    if (error instanceof ServiceError && error.status === 404) {
      notFound();
    }

    throw error;
  });

  const canEdit = canManageCatalog(
    permissions,
    'education-systems',
    'update',
  );

  const canDelete = canManageCatalog(
    permissions,
    'education-systems',
    'delete',
  );

  const deletionBlocked = system.authorityCount > 0;

  return (
    <div className="vv-page min-w-0">
      <AdminPageHeader
        title={system.name}
        description="Education system information and relationships."
        breadcrumbs={[
          { label: 'Workspace', href: '/' },
          {
            label: 'Academic catalog',
            href: '/academic-catalog',
          },
          {
            label: 'Education systems',
            href: BASE,
          },
          { label: system.name },
        ]}
        actions={
          <CatalogRecordActions
            name={system.name}
            editHref={canEdit ? `${BASE}/${id}/edit` : undefined}
            deleteAction={
              canDelete
                ? removeEducationSystem.bind(null, id)
                : undefined
            }
            deletionBlocked={deletionBlocked}
          />
        }
      />

      <section className="vv-panel space-y-5 p-4 sm:p-6">
        <h2 className="vv-section-title">
          System information
        </h2>

        <dl className="grid gap-5 sm:grid-cols-2">
          {[
            ['System name', system.name],
            ['System code', system.code],
            ['Country code', system.countryCode ?? 'Not specified'],
          ].map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="vv-help-text">{label}</dt>

              <dd className="mt-1 font-medium break-words">
                {value}
              </dd>
            </div>
          ))}

          <div>
            <dt className="vv-help-text">Status</dt>

            <dd className="mt-1">
              <AdminStatusIndicator status={system.status} />
            </dd>
          </div>

          <div className="min-w-0 border-t border-slate-200 pt-4 sm:col-span-2">
            <dt className="vv-help-text">Description</dt>

            <dd className="mt-2 text-sm whitespace-pre-wrap break-words text-slate-600">
              {system.description ?? 'No description provided.'}
            </dd>
          </div>
        </dl>
      </section>

      <section className="vv-panel space-y-4 p-4 sm:p-6">
        <h2 className="vv-section-title">
          Related records
        </h2>

        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <Landmark size={20} aria-hidden="true" />
          </span>

          <dl className="flex min-w-0 flex-1 items-center justify-between gap-4">
            <div className="min-w-0">
              <dt className="text-sm font-medium text-heading">
                Academic authorities
              </dt>

              <dd className="vv-help-text">
                Education boards, universities and institutions
              </dd>
            </div>

            <dd className="text-xl font-semibold tabular-nums text-heading">
              {system.authorityCount}
            </dd>
          </dl>
        </div>

        {deletionBlocked && (
          <div className="flex items-start gap-2 border-t border-slate-200 pt-4">
            <LockKeyhole
              size={16}
              aria-hidden="true"
              className="mt-0.5 shrink-0 text-slate-500"
            />

            <p className="vv-help-text">
              Permanent deletion is unavailable while academic
              authorities reference this system.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
