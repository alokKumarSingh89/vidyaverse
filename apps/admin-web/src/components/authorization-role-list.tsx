import Link from 'next/link';

import {
  ChevronRight,
  Shield,
  ShieldCheck,
  GraduationCap,
  Users,
  BookOpen,
  ClipboardCheck,
  Headphones,
  LockKeyhole,
} from 'lucide-react';

import type { RoleCatalogItem } from '@/lib/auth/authorization-catalog.types';

interface Props {
  readonly roles: readonly RoleCatalogItem[];
}

function RoleIcon({ code }: { readonly code: string }) {
  switch (code) {
    case 'SUPER_ADMIN':
      return <ShieldCheck size={20} />;

    case 'STUDENT':
      return <GraduationCap size={20} />;

    case 'PARENT':
      return <Users size={20} />;

    case 'CONTENT_MANAGER':
      return <BookOpen size={20} />;

    case 'CONTENT_REVIEWER':
    case 'EXAM_MANAGER':
      return <ClipboardCheck size={20} />;

    case 'SUPPORT_AGENT':
      return <Headphones size={20} />;

    default:
      return <Shield size={20} />;
  }
}

function RoleCard({ role }: { readonly role: RoleCatalogItem }) {
  const protectedRole = role.code === 'SUPER_ADMIN';

  return (
    <li className="min-w-0">
      <Link
        href={'/access-management/roles/' + encodeURIComponent(role.code)}
        prefetch={false}
        aria-label={'View role: ' + role.name}
        className="admin-panel group flex h-full min-w-0 flex-col p-4 transition-colors hover:border-primary sm:p-5"
      >
        <div className="flex min-w-0 items-start gap-3">
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"
          >
            <RoleIcon code={role.code} />
          </span>

          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold wrap-anywhere text-heading sm:text-base">
              {role.name}
            </h2>

            <p className="mt-1 text-xs wrap-anywhere text-muted">{role.code}</p>

            {protectedRole && (
              <span className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-primary-soft px-2 py-1 text-xs font-medium text-primary">
                <LockKeyhole size={12} aria-hidden="true" />
                Protected role
              </span>
            )}
          </div>
        </div>

        <p className="mt-3 flex-1 text-sm leading-relaxed wrap-anywhere text-muted">
          {role.description?.trim() || 'No description available.'}
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-surface-muted px-2 py-1 text-xs font-medium text-body">
            <ShieldCheck size={14} aria-hidden="true" />
            {role.permissions.length} assigned permissions
          </span>

          <span className="inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-primary group-hover:underline">
            View role
            <ChevronRight size={15} aria-hidden="true" />
          </span>
        </div>
      </Link>
    </li>
  );
}

export function AuthorizationRoleList({ roles }: Props) {
  if (roles.length === 0) {
    return (
      <section className="admin-panel min-w-0 px-4 py-10 text-center">
        <span className="mx-auto mb-3 flex size-12 items-center justify-center rounded-xl bg-surface-muted text-muted">
          <ShieldCheck size={24} aria-hidden="true" />
        </span>

        <h2 className="text-sm font-semibold text-heading">No roles found</h2>

        <p className="mt-2 text-sm text-muted">Try another search term.</p>

        <Link href="/access-management/roles" className="vv-button-secondary mt-4">
          Reset search
        </Link>
      </section>
    );
  }

  return (
    <ul aria-label="Platform roles" className="grid min-w-0 gap-3 sm:grid-cols-2 lg:gap-4">
      {roles.map((role) => (
        <RoleCard key={role.id} role={role} />
      ))}
    </ul>
  );
}
