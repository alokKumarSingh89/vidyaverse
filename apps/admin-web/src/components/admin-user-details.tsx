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
  CalendarDays,
  Mail,
} from 'lucide-react';

import type { AdminUserDetails as UserDetails } from '@/lib/auth/admin-user.types';

import { UserRoleBadges, UserStatusBadge } from './user-badges';
import { CopyUserId } from './copy-user-id';
import { AdminRoleManagement } from './admin-role-management';

function formatDate(value: string | null, dateOnly = false): string {
  if (!value) return 'Not available';

  return (
    new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      ...(dateOnly ? {} : { timeStyle: 'short' }),
      timeZone: 'UTC',
    }).format(new Date(value)) + (dateOnly ? '' : ' UTC')
  );
}

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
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
  icon: ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
        {icon}
      </div>

      <div className="min-w-0">
        <h2 className="text-base font-semibold text-heading">{title}</h2>

        <p className="mt-1 text-xs leading-5 text-muted">{description}</p>
      </div>
    </div>
  );
}

function DetailField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted">{label}</dt>

      <dd className="mt-2 break-words text-sm font-medium leading-6 text-heading">{children}</dd>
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
  title: string;
  icon: ReactNode;
  active: number;
  total: number;
  metrics: readonly {
    label: string;
    value: number;
  }[];
}) {
  return (
    <section className="admin-panel min-w-0 p-5 sm:p-6">
      <div className="flex items-center gap-4">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
          {icon}
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-medium text-muted">{title}</h2>

          <div className="mt-1 flex flex-wrap items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-heading tabular-nums">
              {active}
            </span>

            <span className="text-xs text-muted">/ {total} total</span>
          </div>
        </div>

        <span
          className={[
            'size-2.5 shrink-0 rounded-full',
            active > 0 ? 'bg-success' : 'bg-line-strong',
          ].join(' ')}
          aria-hidden="true"
        />
      </div>

      <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3 border-t border-line pt-4">
        {metrics.map((metric) => (
          <div key={metric.label} className="flex items-center gap-2">
            <dt className="text-xs text-muted">{metric.label}</dt>

            <dd className="text-sm font-semibold text-heading tabular-nums">{metric.value}</dd>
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
}: {
  user: UserDetails;
  canListUsers: boolean;
  canAssignRoles?: boolean;
  canRevokeRoles?: boolean;
}) {
  return (
    <div className="min-w-0 space-y-6">
      {/* Page navigation */}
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

      {/* Page heading */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-heading sm:text-3xl">
            User details
          </h1>

          <p className="mt-2 text-sm leading-6 text-muted">
            Review account information, access privileges and security.
          </p>
        </div>

        <Link href={canListUsers ? '/users' : '/'} className="admin-secondary-button">
          <ArrowLeft size={16} />

          {canListUsers ? 'All users' : 'Back to overview'}
        </Link>
      </header>

      {/* Profile */}
      <section aria-label="User profile" className="admin-panel overflow-hidden">
        <div className="h-1 bg-primary" aria-hidden="true" />

        <div className="p-5 sm:p-6 lg:p-7">
          <div className="flex flex-wrap items-start gap-4 sm:items-center sm:gap-5">
            <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl border border-indigo-100 bg-primary-soft text-2xl font-bold text-primary sm:size-20">
              {getInitials(user.displayName)}
            </div>

            <div className="min-w-0 flex-1">
              <h2 className="break-words text-xl font-bold tracking-tight text-heading sm:text-2xl">
                {user.displayName}
              </h2>

              <p className="mt-1 break-all text-sm text-muted">
                {user.email ?? 'No email address'}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <UserStatusBadge status={user.status} />

                <UserRoleBadges roles={user.roles} />
              </div>
            </div>
          </div>

          <dl className="mt-6 grid gap-5 border-t border-line pt-6 sm:grid-cols-3">
            <div className="flex items-start gap-3">
              <CalendarDays size={19} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />

              <DetailField label="Member since">{formatDate(user.createdAt, true)}</DetailField>
            </div>

            <div className="flex items-start gap-3">
              <Mail size={19} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />

              <DetailField label="Email verification">
                {user.emailVerifiedAt ? (
                  <span className="inline-flex items-center gap-1.5 text-success">
                    <CheckCircle2 size={15} aria-hidden="true" />
                    Verified
                  </span>
                ) : (
                  <span className="text-warning">Not verified</span>
                )}
              </DetailField>
            </div>

            <div className="flex items-start gap-3">
              <LockKeyhole size={19} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />

              <DetailField label="Password">
                {user.hasCredential ? 'Configured' : 'Not configured'}
              </DetailField>
            </div>
          </dl>
        </div>
      </section>

      {/* Security statistics */}
      <div className="grid gap-5 lg:grid-cols-2">
        <SummaryCard
          title="Active sessions"
          icon={<KeyRound size={22} />}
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
          icon={<Monitor size={22} />}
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

      {/* Account information and authorization */}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="admin-panel min-w-0 p-5 sm:p-6">
          <SectionHeading
            icon={<UserRound size={20} />}
            title="Account information"
            description="Personal details and account metadata."
          />

          <dl className="mt-6 grid gap-x-6 gap-y-6 border-t border-line pt-6 sm:grid-cols-2">
            <DetailField label="Display name">{user.displayName}</DetailField>

            <DetailField label="Email address">{user.email ?? 'Not available'}</DetailField>

            <DetailField label="Created at">{formatDate(user.createdAt)}</DetailField>

            <DetailField label="Last updated">{formatDate(user.updatedAt)}</DetailField>

            <div className="sm:col-span-2">
              <DetailField label="Email verified at">
                {formatDate(user.emailVerifiedAt)}
              </DetailField>
            </div>
          </dl>

          <div className="mt-6 border-t border-line pt-5">
            <p className="mb-2 text-xs font-medium text-muted">User ID</p>

            <CopyUserId userId={user.id} />
          </div>
        </section>

        <section className="admin-panel min-w-0 p-5 sm:p-6">
          <SectionHeading
            icon={<ShieldCheck size={20} />}
            title="Roles & permissions"
            description="Assigned roles and authorization access."
          />

          <div className="mt-6 flex items-center justify-between gap-3 border-t border-line pt-5">
            <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
              Assigned roles
            </h3>

            <span className="rounded-md bg-surface-muted px-2 py-1 text-xs font-semibold text-heading">
              {user.roles.length}
            </span>
          </div>

          {user.roles.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-line p-5 text-center">
              <ShieldCheck size={24} className="mx-auto text-muted" />

              <p className="mt-3 text-sm font-medium text-heading">No roles assigned</p>

              <p className="mt-1 text-xs text-muted">
                This account has no assigned authorization roles.
              </p>
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {user.roles.map((role) => (
                <li
                  key={role.code}
                  className="flex items-center gap-3 rounded-xl border border-line p-3"
                >
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                    <ShieldCheck size={19} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-semibold text-heading">{role.name}</p>

                    <p className="mt-1 break-all text-xs text-muted">{role.code}</p>
                  </div>

                  <span className="text-xs font-medium text-muted">Assigned</span>
                </li>
              ))}
            </ul>
          )}

          <AdminRoleManagement
            key={user.id}
            userId={user.id}
            targetLabel={user.email ?? user.displayName}
            roles={user.roles}
            canAssign={canAssignRoles}
            canRevoke={canRevokeRoles}
          />

          <div className="mt-6 flex items-start gap-3 rounded-xl bg-surface-muted p-4">
            <LockKeyhole size={17} className="mt-0.5 shrink-0 text-muted" />

            <div>
              <p className="text-xs font-semibold text-heading">Protected role management</p>

              <p className="mt-1 text-xs leading-5 text-muted">
                Role changes require password confirmation and email verification. Changes to access
                may revoke existing user sessions.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
