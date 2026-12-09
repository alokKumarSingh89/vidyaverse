import type { ReactNode } from 'react';

type AdminPageWidth = 'workspace' | 'reading' | 'form' | 'wide-form';

interface AdminPageProps {
  readonly children: ReactNode;
  readonly width?: AdminPageWidth;
}

const widthClasses: Record<AdminPageWidth, string> = {
  workspace: 'vv-workspace',
  reading: 'vv-reading',
  form: 'vv-form',
  'wide-form': 'vv-form-wide',
};

export function AdminPage({ children, width = 'workspace' }: AdminPageProps) {
  return <div className={['vv-page', widthClasses[width]].join(' ')}>{children}</div>;
}
