import Link from 'next/link';

import {
  ADMIN_PERMISSION,
  hasPermission,
} from '@/lib/auth/permissions';

import { requireAdminSession } from '@/lib/server/session';

interface Props {
  readonly href: string;
  readonly label: string;
  readonly operation: 'create' | 'update';
  readonly status?: string;
}

export async function CurriculumCreateLink({
  href,
  label,
  operation,
  status,
}: Props) {
  const session = await requireAdminSession();

  const permission =
    operation === 'create'
      ? ADMIN_PERMISSION.CURRICULUM_CREATE
      : ADMIN_PERMISSION.CURRICULUM_UPDATE;

  if (
    !hasPermission(
      session.principal.permissions,
      permission,
    ) ||
    (operation === 'update' && status !== 'DRAFT')
  ) {
    return null;
  }

  return (
    <div className="flex justify-end">
      <Link
        href={href}
        className="admin-button"
      >
        {label}
      </Link>
    </div>
  );
}
