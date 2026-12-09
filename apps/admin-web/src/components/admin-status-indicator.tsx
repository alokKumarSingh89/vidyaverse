interface Props {
  readonly status: string;
}

function statusTone(status: string): string {
  switch (status) {
    case 'ACTIVE':
    case 'PUBLISHED':
    case 'APPROVED':
      return 'bg-teal-50 text-teal-800';

    case 'DRAFT':
    case 'PENDING':
    case 'CHANGES_REQUESTED':
      return 'bg-amber-50 text-amber-800';

    case 'IN_REVIEW':
    case 'UNDER_REVIEW':
      return 'bg-indigo-50 text-indigo-800';

    case 'SUSPENDED':
    case 'REJECTED':
    case 'DELETED':
      return 'bg-red-50 text-red-800';

    default:
      return 'bg-slate-100 text-slate-600';
  }
}

export function AdminStatusIndicator({ status }: Props) {
  const label = status
    .toLowerCase()
    .replaceAll('_', ' ')
    .replace(/^./, (character) => character.toUpperCase());

  return (
    <span
      className={`inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${statusTone(status)}`}
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
      {label}
    </span>
  );
}
