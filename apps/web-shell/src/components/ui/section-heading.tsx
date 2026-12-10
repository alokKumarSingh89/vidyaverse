import type { ReactNode } from 'react';

interface SectionHeadingProps {
  title: string;
  description?: string;
  eyebrow?: string;
  align?: 'left' | 'center';
  action?: ReactNode;
  id?: string;
}

export function SectionHeading({
  title,
  description,
  eyebrow,
  align = 'left',
  action,
  id,
}: Readonly<SectionHeadingProps>) {
  return (
    <div
      className={[
        'flex flex-wrap items-end justify-between gap-4',
        align === 'center' ? 'text-center' : '',
      ].join(' ')}
    >
      <div className={align === 'center' ? 'mx-auto' : ''}>
        {eyebrow && <p className="vv-eyebrow mb-3">{eyebrow}</p>}

        <h2 id={id} className="vv-display-section-heading">
          {title}
        </h2>

        {description && (
          <p className="vv-marketing-description mt-3">
            {description}
          </p>
        )}
      </div>

      {action}
    </div>
  );
}
