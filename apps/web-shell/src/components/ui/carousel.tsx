'use client';

import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { ChevronLeft, ChevronRight } from 'lucide-react';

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
  heading?: ReactNode;
}

interface NavigationState {
  canGoPrevious: boolean;
  canGoNext: boolean;
}

const SCROLL_TOLERANCE = 2;

export function Carousel({
  label,
  items,
  previousLabel = 'Previous items',
  nextLabel = 'Next items',
  emptyMessage = 'No items available.',
  heading,
}: Readonly<CarouselProps>) {
  const track = useRef<HTMLDivElement>(null);

  const [navigation, setNavigation] = useState<NavigationState>({
    canGoPrevious: false,
    canGoNext: true,
  });

  useEffect(() => {
    const element = track.current;

    if (!element) return;

    function updateNavigation() {
      if (!element) return;

      const maximumScroll = Math.max(0, element.scrollWidth - element.clientWidth);

      const nextState = {
        canGoPrevious: element.scrollLeft > SCROLL_TOLERANCE,
        canGoNext: maximumScroll - element.scrollLeft > SCROLL_TOLERANCE,
      };

      setNavigation((current) => {
        if (
          current.canGoPrevious === nextState.canGoPrevious &&
          current.canGoNext === nextState.canGoNext
        ) {
          return current;
        }

        return nextState;
      });
    }

    element.addEventListener('scroll', updateNavigation, {
      passive: true,
    });

    window.addEventListener('resize', updateNavigation);

    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateNavigation) : null;

    observer?.observe(element);

    for (const child of Array.from(element.children)) {
      observer?.observe(child);
    }

    const frame = window.requestAnimationFrame(updateNavigation);

    return () => {
      window.cancelAnimationFrame(frame);
      element.removeEventListener('scroll', updateNavigation);
      window.removeEventListener('resize', updateNavigation);
      observer?.disconnect();
    };
  }, [items.length]);

  function move(direction: -1 | 1) {
    const element = track.current;
    const first = element?.firstElementChild;

    if (!element || !first) return;

    const styles = window.getComputedStyle(element);
    const gap = Number.parseFloat(styles.columnGap);

    const distance = first.getBoundingClientRect().width + (Number.isFinite(gap) ? gap : 16);

    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    element.scrollBy({
      left: direction * distance,
      behavior: reducedMotion ? 'instant' : 'smooth',
    });
  }

  if (items.length === 0) {
    return <p className="text-muted">{emptyMessage}</p>;
  }

  const hasNavigation = navigation.canGoPrevious || navigation.canGoNext;

  return (
    <section className="vv-carousel" aria-label={label} aria-roledescription="carousel">
      {heading && <div className="vv-carousel-heading">{heading}</div>}

      <div className="vv-carousel-viewport">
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

        {hasNavigation && (
          <>
            <button
              type="button"
              aria-label={previousLabel}
              disabled={!navigation.canGoPrevious}
              onClick={() => move(-1)}
              className="vv-carousel-arrow vv-carousel-arrow-previous"
            >
              <ChevronLeft size={22} aria-hidden="true" />
            </button>

            <button
              type="button"
              aria-label={nextLabel}
              disabled={!navigation.canGoNext}
              onClick={() => move(1)}
              className="vv-carousel-arrow vv-carousel-arrow-next"
            >
              <ChevronRight size={22} aria-hidden="true" />
            </button>
          </>
        )}
      </div>
    </section>
  );
}
