'use client';

import { useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';

interface TabItem {
  id: string;
  label: string;
  content: ReactNode;
}

interface TabsProps {
  label: string;
  items: readonly TabItem[];
}

export function Tabs({ label, items }: Readonly<TabsProps>) {
  const id = useId();
  const [selected, setSelected] = useState(items[0]?.id);
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);

  const active = items.find((item) => item.id === selected)
    ?? items[0];

  if (!active) return null;

  function handleKey(event: KeyboardEvent, index: number) {
    let next: number;

    switch (event.key) {
      case 'ArrowRight':
        next = (index + 1) % items.length;
        break;
      case 'ArrowLeft':
        next = (index - 1 + items.length) % items.length;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = items.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    setSelected(items[next].id);
    buttons.current[next]?.focus();
  }

  return (
    <div>
      <div role="tablist" aria-label={label} className="vv-tab-list">
        {items.map((item, index) => (
          <button
            key={item.id}
            ref={(element) => {
              buttons.current[index] = element;
            }}
            type="button"
            role="tab"
            id={`${id}-tab-${item.id}`}
            aria-selected={item.id === active.id}
            aria-controls={`${id}-panel-${item.id}`}
            tabIndex={item.id === active.id ? 0 : -1}
            className="vv-tab"
            onClick={() => setSelected(item.id)}
            onKeyDown={(event) => handleKey(event, index)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {items.map((item) => (
        <div
          key={item.id}
          role="tabpanel"
          id={`${id}-panel-${item.id}`}
          aria-labelledby={`${id}-tab-${item.id}`}
          hidden={item.id !== active.id}
          tabIndex={0}
          className="pt-6"
        >
          {item.content}
        </div>
      ))}
    </div>
  );
}
