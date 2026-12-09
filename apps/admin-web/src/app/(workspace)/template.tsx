import type { ReactNode } from 'react';

export default function WorkspaceTemplate({
  children,
}: {
  readonly children: ReactNode;
}) {
  return (
    <div className="admin-page-enter">
      {children}
    </div>
  );
}
