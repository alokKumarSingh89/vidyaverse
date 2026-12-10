'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';

import { useInteractiveCarousel } from '@/hooks/use-interactive-carousel';

interface InteractiveCarouselProps {
  children: ReactNode[];
  label: string;
  heading?: ReactNode;
  previousLabel?: string;
  nextLabel?: string;
  emptyMessage?: string;
}

export function InteractiveCarousel({
  children,
  label,
  heading,
  previousLabel = 'Previous',
  nextLabel = 'Next',
  emptyMessage = 'No items available.',
}: Readonly<InteractiveCarouselProps>) {
  const {
    viewportRef,
    navigation,
    previous,
    next,
    scrollTo,
  } = useInteractiveCarousel();

  if (!children.length) {
    return <p>{emptyMessage}</p>;
  }

  return (
    <section className="vv-embla" aria-label={label}>
      {heading}

      <div className="vv-embla-shell">
        <div
          className="vv-embla-viewport"
          ref={viewportRef}
          tabIndex={0}
          role="group"
          aria-label={label}
          onKeyDown={(event) => {
            if (event.target !== event.currentTarget) return;

            if (event.key === 'ArrowLeft') {
              event.preventDefault();
              previous();
            }

            if (event.key === 'ArrowRight') {
              event.preventDefault();
              next();
            }
          }}
        >
          <div className="vv-embla-track">
            {children.map((child, index) => (
              <div className="vv-embla-slide" key={index}>
                {child}
              </div>
            ))}
          </div>
        </div>

        {navigation.count > 1 && (
          <>
            <button
              type="button"
              className="vv-embla-arrow vv-embla-previous"
              aria-label={previousLabel}
              disabled={!navigation.previous}
              onClick={previous}
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </button>

            <button
              type="button"
              className="vv-embla-arrow vv-embla-next"
              aria-label={nextLabel}
              disabled={!navigation.next}
              onClick={next}
            >
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {navigation.count > 1 && (
        <div className="vv-embla-pagination">
          {Array.from(
            { length: navigation.count },
            (_, index) => (
              <button
                key={index}
                type="button"
                aria-label={String(index + 1)}
                aria-current={
                  navigation.selected === index
                    ? 'true'
                    : undefined
                }
                onClick={() => scrollTo(index)}
              />
            ),
          )}
        </div>
      )}
    </section>
  );
}
