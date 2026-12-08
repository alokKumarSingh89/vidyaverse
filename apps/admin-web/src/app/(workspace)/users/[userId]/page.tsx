import Link from 'next/link';

import { notFound } from 'next/navigation';

import { ArrowLeft, ShieldCheck, Monitor, KeyRound } from 'lucide-react';

import { AccessDenied } from '@/components/access-denied';

import { UserRoleBadges, UserStatusBadge } from '@/components/user-badges';

import { ADMIN_PERMISSION, hasPermission } from '@/lib/auth/permissions';

import { isUuid } from '@/lib/auth/admin-user.validation';

import { getAdminUser } from '@/lib/server/admin-user-client';
import { requireAdminSession } from '@/lib/server/session';
import { ServiceError } from '@/lib/server/service-client';

function formatDate(value: string | null): string {
  if (!value) return 'Not available';

  return (
    new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'UTC',
    }).format(new Date(value)) + ' UTC'
  );
}

export default async function UserDetailsPage({ params }: { params: Promise<{ userId: string }> }) {
  const { token, principal } = await requireAdminSession();

  if (!hasPermission(principal.permissions, ADMIN_PERMISSION.USER_READ)) {
    return <AccessDenied />;
  }

  const { userId } = await params;

  if (!isUuid(userId)) notFound();

  const user = await getAdminUser(token, userId).catch((error: unknown) => {
    if (error instanceof ServiceError) {
      if (error.status === 404) notFound();
      if (error.status === 403) return null;
    }

    throw error;
  });

  if (!user) return <AccessDenied />;

  const canListUsers = hasPermission(principal.permissions, ADMIN_PERMISSION.USER_LIST);

  const fields = [
    ['User ID', user.id],
    ['Email address', user.email ?? 'Not available'],
    ['Email verified', formatDate(user.emailVerifiedAt)],
    ['Created at', formatDate(user.createdAt)],
    ['Updated at', formatDate(user.updatedAt)],
    ['Password configured', user.hasCredential ? 'Yes' : 'No'],
  ];

  return (
    <div className="space-y-6">
      <Link
        href={canListUsers ? '/users' : '/'}
        className="inline-flex items-center gap-2 text-sm font-medium text-primary"
      >
        <ArrowLeft size={17} />
        {canListUsers ? 'Back to users' : 'Back to overview'}
      </Link>

      <section className="admin-panel">
        <div className="flex flex-wrap items-center gap-5">
          <div className="flex size-16 items-center justify-center rounded-2xl bg-primary-soft text-2xl font-bold text-primary">
            {Array.from(user.displayName)[0]?.toUpperCase() ?? '?'}
          </div>

          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold text-heading">{user.displayName}</h1>

            <p className="mt-1 break-all text-sm text-muted">{user.email ?? 'No email address'}</p>

            <div className="mt-3">
              <UserRoleBadges roles={user.roles} />
            </div>
          </div>

          <UserStatusBadge status={user.status} />
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-3">
        <section className="admin-panel xl:col-span-2">
          <h2 className="text-lg font-semibold text-heading">Account information</h2>

          <dl className="mt-5 grid gap-5 sm:grid-cols-2">
            {fields.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs font-medium text-muted">{label}</dt>

                <dd className="mt-1 break-all text-sm font-medium text-heading">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="admin-panel">
          <div className="flex items-center gap-2">
            <ShieldCheck className="text-primary" size={20} />

            <h2 className="text-lg font-semibold text-heading">Assigned roles</h2>
          </div>

          <div className="mt-5">
            <UserRoleBadges roles={user.roles} />
          </div>

          <p className="mt-5 text-xs leading-relaxed text-muted">
            Role changes require additional administrator verification. Secure role management will
            be enabled in a subsequent release.
          </p>
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="admin-panel">
          <div className="mb-5 flex items-center gap-2">
            <KeyRound size={20} className="text-primary" />

            <h2 className="text-lg font-semibold text-heading">Session summary</h2>
          </div>

          <dl className="grid grid-cols-2 gap-5">
            {Object.entries(user.sessions).map(([label, value]) => (
              <div key={label} className="rounded-xl bg-surface-muted p-4">
                <dt className="text-xs text-muted capitalize">{label}</dt>

                <dd className="mt-2 text-2xl font-bold text-heading">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="admin-panel">
          <div className="mb-5 flex items-center gap-2">
            <Monitor size={20} className="text-primary" />

            <h2 className="text-lg font-semibold text-heading">Device summary</h2>
          </div>

          <dl className="grid grid-cols-2 gap-5">
            {Object.entries(user.devices).map(([label, value]) => (
              <div key={label} className="rounded-xl bg-surface-muted p-4">
                <dt className="text-xs text-muted capitalize">{label}</dt>

                <dd className="mt-2 text-2xl font-bold text-heading">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}
