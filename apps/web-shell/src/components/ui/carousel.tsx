'use client';

import { useRef } from 'react';
import type { ReactNode } from 'react';

import { ChevronLeft, ChevronRight } from 'lucide-react';

import { Button } from './button';

interface CarouselItem {
  id: string;
  content: ReactNode;
}

interface CarouselProps {
  label: string;
  items: readonly CarouselItem[];
  previousLabel?: string;
  nextLabel?: string;
  emptyMessage?: string;
}

export function Carousel({
  label,
  items,
  previousLabel = 'Previous items',
  nextLabel = 'Next items',
  emptyMessage = 'No items available.',
}: Readonly<CarouselProps>) {
  const track = useRef<HTMLDivElement>(null);

  function move(direction: -1 | 1) {
    const element = track.current;
    const first = element?.firstElementChild;

    if (!element || !first) return;

    const distance = first.getBoundingClientRect().width + 16;
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    element.scrollBy({
      left: direction * distance,
      behavior: reducedMotion ? 'instant' : 'smooth',
    });
  }

  if (items.length === 0) {
    return <p className="text-muted">{emptyMessage}</p>;
  }

  return (
    <section aria-label={label} aria-roledescription="carousel">
      <div className="mb-4 flex items-center justify-end gap-2">
        <Button
          variant="secondary"
          aria-label={previousLabel}
          onClick={() => move(-1)}
          className="min-h-11 min-w-11"
        >
          <ChevronLeft size={20} aria-hidden="true" />
        </Button>

        <Button
          variant="secondary"
          aria-label={nextLabel}
          onClick={() => move(1)}
          className="min-h-11 min-w-11"
        >
          <ChevronRight size={20} aria-hidden="true" />
        </Button>
      </div>

      <div
        ref={track}
        className="vv-carousel-track"
        tabIndex={0}
        role="group"
        aria-label={label}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;

          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            move(event.key === 'ArrowLeft' ? -1 : 1);
          }
        }}
      >
        {items.map((item) => (
          <div key={item.id} className="vv-carousel-item">
            {item.content}
          </div>
        ))}
      </div>
    </section>
  );
}
