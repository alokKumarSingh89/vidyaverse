const STATUS_STYLES: Readonly<Record<string, string>> = {
  DRAFT: 'bg-amber-50 text-amber-800',
  IN_REVIEW: 'bg-indigo-50 text-indigo-700',
  UNDER_REVIEW: 'bg-indigo-50 text-indigo-700',
  CHANGES_REQUESTED: 'bg-orange-50 text-orange-800',
  APPROVED: 'bg-teal-50 text-teal-800',
  PUBLISHED: 'bg-emerald-50 text-emerald-800',
  ARCHIVED: 'bg-slate-100 text-slate-600',
};

export function CurriculumVersionStatus({ status }: { readonly status: string }) {
  const label = status
    .toLowerCase()
    .replaceAll('_', ' ')
    .replace(/^./, (character) => character.toUpperCase());

  return (
    <span
      className={[
        'inline-flex max-w-full items-center gap-1.5 rounded-md px-2.5 py-1',
        'text-xs font-medium',
        STATUS_STYLES[status] ?? 'bg-surface-muted text-muted',
      ].join(' ')}
    >
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
      {label}
    </span>
  );
}
