import Link from 'next/link';
import { Plus } from 'lucide-react';

import { ADMIN_PERMISSION, hasPermission } from '@/lib/auth/permissions';

import { requireAdminSession } from '@/lib/server/session';

interface Props {
  readonly href: string;
  readonly label: string;
  readonly operation: 'create' | 'update';
  readonly status?: string;
}

export async function CurriculumCreateLink({ href, label, operation, status }: Props) {
  const session = await requireAdminSession();

  const permission =
    operation === 'create'
      ? ADMIN_PERMISSION.CURRICULUM_CREATE
      : ADMIN_PERMISSION.CURRICULUM_UPDATE;

  if (
    !hasPermission(session.principal.permissions, permission) ||
    (operation === 'update' && status !== 'DRAFT')
  ) {
    return null;
  }

  return (
    <Link href={href} className="vv-button">
      <Plus size={17} aria-hidden="true" />
      {label}
    </Link>
  );
}
