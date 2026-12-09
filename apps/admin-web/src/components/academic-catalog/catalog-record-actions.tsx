import Link from 'next/link';

import { Eye, Pencil } from 'lucide-react';

import type { CatalogFormAction } from '@/lib/auth/academic-catalog';

import { CatalogDeleteForm } from './catalog-delete-form';

interface Props {
  readonly name: string;
  readonly viewHref?: string;
  readonly editHref?: string;
  readonly deleteAction?: CatalogFormAction;
  readonly deletionBlocked?: boolean;
}

export function CatalogRecordActions({
  name,
  viewHref,
  editHref,
  deleteAction,
  deletionBlocked,
}: Props) {
  return (
    <div
      role="group"
      aria-label={`Actions for ${name}`}
      className="flex flex-wrap items-center gap-1"
    >
      {viewHref && (
        <Link href={viewHref} className="vv-button-ghost" aria-label={`View ${name}`}>
          <Eye size={16} aria-hidden="true" />
          View
        </Link>
      )}

      {editHref && (
        <Link href={editHref} className="vv-button-ghost" aria-label={`Edit ${name}`}>
          <Pencil size={16} aria-hidden="true" />
          Edit
        </Link>
      )}

      {deleteAction && (
        <CatalogDeleteForm name={name} action={deleteAction} blocked={deletionBlocked} />
      )}
    </div>
  );
}
