import type { ReactNode } from 'react';

export default function WorkspaceTemplate({ children }: { readonly children: ReactNode }) {
  return <div className="vv-page-enter min-w-0">{children}</div>;
}
