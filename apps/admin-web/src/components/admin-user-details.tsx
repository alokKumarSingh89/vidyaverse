import Link from 'next/link';
import type { ReactNode } from 'react';

import {
  ArrowLeft,
  ChevronRight,
  ShieldCheck,
  Monitor,
  KeyRound,
  UserRound,
  CheckCircle2,
  LockKeyhole,
} from 'lucide-react';

import type { AdminUserDetails as UserDetails } from '@/lib/auth/admin-user.types';

import { UserStatusBadge } from './user-badges';
import { CopyUserId } from './copy-user-id';
import { AdminRoleManagement } from './admin-role-management';

interface Props {
  readonly user: UserDetails;
  readonly canListUsers: boolean;
  readonly canAssignRoles?: boolean;
  readonly canRevokeRoles?: boolean;
}

function formatDate(value: string | null): string {
  if (!value) return 'Not available';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Not available';
  }

  return (
    new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'UTC',
    }).format(date) + ' UTC'
  );
}

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/u)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => Array.from(part)[0]?.toUpperCase() ?? '')
      .join('') || '?'
  );
}

function SectionHeading({
  icon,
  title,
  description,
}: {
  readonly icon: ReactNode;
  readonly title: string;
  readonly description: string;
}) {
  return (
    <header className="flex min-w-0 items-start gap-3">
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"
      >
        {icon}
      </span>

      <div className="min-w-0">
        <h2 className="text-base font-semibold text-heading">{title}</h2>

        <p className="mt-1 text-xs leading-relaxed text-muted">{description}</p>
      </div>
    </header>
  );
}

function DetailField({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted">{label}</dt>

      <dd className="mt-1.5 text-sm leading-relaxed wrap-anywhere text-heading">{children}</dd>
    </div>
  );
}

function SummaryCard({
  title,
  icon,
  active,
  total,
  metrics,
}: {
  readonly title: string;
  readonly icon: ReactNode;
  readonly active: number;
  readonly total: number;
  readonly metrics: readonly {
    label: string;
    value: number;
  }[];
}) {
  return (
    <section className="admin-panel min-w-0 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-medium text-muted">{title}</h2>

          <div className="mt-2 flex flex-wrap items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight text-heading tabular-nums">
              {active}
            </span>

            <span className="text-xs text-muted">/ {total} total</span>
          </div>
        </div>

        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"
        >
          {icon}
        </span>
      </div>

      <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-3">
        {metrics.map((metric) => (
          <div key={metric.label} className="flex items-center gap-2">
            <dt className="text-xs text-muted">{metric.label}</dt>

            <dd className="text-sm font-medium text-heading tabular-nums">{metric.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function AdminUserDetails({
  user,
  canListUsers,
  canAssignRoles = false,
  canRevokeRoles = false,
}: Props) {
  const emailVerified = Boolean(user.email && user.emailVerifiedAt);

  const protectedAccount = user.roles.some((role) => role.code === 'SUPER_ADMIN');

  return (
    <div className="min-w-0 space-y-5 sm:space-y-6">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <Link href="/" className="hover:text-primary">
          Administration
        </Link>

        <ChevronRight size={14} aria-hidden="true" />

        {canListUsers && (
          <>
            <Link href="/users" className="hover:text-primary">
              Users
            </Link>

            <ChevronRight size={14} aria-hidden="true" />
          </>
        )}

        <span aria-current="page" className="font-medium text-heading">
          User details
        </span>
      </nav>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-heading sm:text-2xl">
            User details
          </h1>

          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            Review account information, access and security.
          </p>
        </div>

        <Link href={canListUsers ? '/users' : '/'} className="vv-button-secondary">
          <ArrowLeft size={16} aria-hidden="true" />

          {canListUsers ? 'All users' : 'Back to overview'}
        </Link>
      </header>

      <section aria-label="User profile" className="admin-panel min-w-0 overflow-hidden">
        <div className="p-4 sm:p-5">
          <div className="flex min-w-0 items-start gap-3 sm:items-center sm:gap-4">
            <div
              aria-hidden="true"
              className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary-soft text-lg font-semibold text-primary sm:size-14"
            >
              {getInitials(user.displayName)}
            </div>

            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-semibold tracking-tight wrap-anywhere text-heading sm:text-xl">
                {user.displayName}
              </h2>

              <p className="mt-1 text-sm wrap-anywhere text-muted">
                {user.email ?? 'No email address'}
              </p>

              <div className="mt-2 flex flex-wrap items-center gap-2">
                <UserStatusBadge status={user.status} />

                {protectedAccount && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-primary-soft px-2 py-1 text-xs font-medium text-primary">
                    <LockKeyhole size={12} aria-hidden="true" />
                    Protected account
                  </span>
                )}
              </div>
            </div>
          </div>

          <dl className="mt-4 grid min-w-0 grid-cols-2 gap-4 border-t border-line pt-4 sm:grid-cols-3">
            <DetailField label="Email verification">
              {emailVerified ? (
                <span className="inline-flex items-center gap-1.5 text-success">
                  <CheckCircle2 size={15} aria-hidden="true" />
                  Verified
                </span>
              ) : (
                <span className="text-warning">Not verified</span>
              )}
            </DetailField>

            <DetailField label="Password">
              {user.hasCredential ? 'Configured' : 'Not configured'}
            </DetailField>

            <DetailField label="Assigned roles">{user.roles.length}</DetailField>
          </dl>
        </div>
      </section>

      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <SummaryCard
          title="Active sessions"
          icon={<KeyRound size={18} />}
          active={user.sessions.active}
          total={user.sessions.total}
          metrics={[
            {
              label: 'Revoked',
              value: user.sessions.revoked,
            },
            {
              label: 'Expired',
              value: user.sessions.expired,
            },
          ]}
        />

        <SummaryCard
          title="Active devices"
          icon={<Monitor size={18} />}
          active={user.devices.active}
          total={user.devices.total}
          metrics={[
            {
              label: 'Revoked',
              value: user.devices.revoked,
            },
          ]}
        />
      </div>

      <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="admin-panel min-w-0 p-4 sm:p-5">
          <SectionHeading
            icon={<UserRound size={18} />}
            title="Account information"
            description="Account identity and registration details."
          />

          <dl className="mt-4 grid min-w-0 gap-x-4 gap-y-5 border-t border-line pt-4 sm:grid-cols-2">
            <DetailField label="Display name">{user.displayName}</DetailField>

            <DetailField label="Email address">{user.email ?? 'Not available'}</DetailField>

            <DetailField label="Created at">{formatDate(user.createdAt)}</DetailField>

            <DetailField label="Last updated">{formatDate(user.updatedAt)}</DetailField>

            <div className="min-w-0 sm:col-span-2">
              <DetailField label="Email verified at">
                {formatDate(emailVerified ? user.emailVerifiedAt : null)}
              </DetailField>
            </div>
          </dl>

          <div className="mt-4 min-w-0 border-t border-line pt-4">
            <p className="mb-2 text-xs font-medium text-muted">User ID</p>

            <CopyUserId userId={user.id} />
          </div>
        </section>

        <section className="admin-panel min-w-0 p-4 sm:p-5">
          <SectionHeading
            icon={<ShieldCheck size={18} />}
            title="Roles & permissions"
            description="Review and manage authorization access."
          />

          <div className="mt-4 border-t border-line pt-4">
            <h3 className="text-sm font-semibold text-heading">Assigned roles</h3>

            {user.roles.length === 0 ? (
              <div className="mt-3 rounded-lg border border-dashed border-line p-4 text-center">
                <ShieldCheck size={22} aria-hidden="true" className="mx-auto text-muted" />

                <p className="mt-2 text-sm font-medium text-heading">No roles assigned</p>

                <p className="mt-1 text-xs text-muted">This account has no authorization roles.</p>
              </div>
            ) : (
              <ul
                aria-label="Assigned authorization roles"
                className="mt-3 divide-y divide-line rounded-lg border border-line"
              >
                {user.roles.map((role) => (
                  <li key={role.code} className="flex min-w-0 items-center gap-3 p-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-surface-muted text-muted">
                      <ShieldCheck size={16} aria-hidden="true" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium wrap-anywhere text-heading">{role.name}</p>

                      <p className="mt-0.5 text-xs wrap-anywhere text-muted">{role.code}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <AdminRoleManagement
            key={user.id}
            userId={user.id}
            targetLabel={user.email ?? user.displayName}
            roles={user.roles}
            canAssign={canAssignRoles && !protectedAccount}
            canRevoke={canRevokeRoles && !protectedAccount}
          />

          <div className="mt-4 flex min-w-0 items-start gap-2.5 rounded-lg bg-surface-muted p-3">
            <LockKeyhole size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-muted" />

            <div className="min-w-0">
              <p className="text-xs font-semibold text-heading">Protected role management</p>

              <p className="mt-1 text-xs leading-relaxed text-muted">
                Role changes require administrator password confirmation and email verification.
                Changes to access may revoke existing user sessions.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
