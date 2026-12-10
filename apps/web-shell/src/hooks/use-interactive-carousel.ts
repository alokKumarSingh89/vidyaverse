'use client';

import useEmblaCarousel from 'embla-carousel-react';
import { useCallback, useEffect, useState } from 'react';

export function useInteractiveCarousel() {
  const [viewportRef, api] = useEmblaCarousel({
    align: 'start',
    containScroll: 'trimSnaps',
    dragFree: false,
    loop: false,
    slidesToScroll: 1,
    skipSnaps: false,
  });

  const [navigation, setNavigation] = useState({
    previous: false,
    next: false,
    selected: 0,
    count: 0,
  });

  const sync = useCallback(() => {
    if (!api) return;

    setNavigation({
      previous: api.canScrollPrev(),
      next: api.canScrollNext(),
      selected: api.selectedScrollSnap(),
      count: api.scrollSnapList().length,
    });
  }, [api]);

  useEffect(() => {
    if (!api) return;

    const frame = window.requestAnimationFrame(sync);

    api.on('select', sync);
    api.on('reInit', sync);

    return () => {
      window.cancelAnimationFrame(frame);
      api.off('select', sync);
      api.off('reInit', sync);
    };
  }, [api, sync]);

  const previous = useCallback(() => {
    api?.scrollPrev();
  }, [api]);

  const next = useCallback(() => {
    api?.scrollNext();
  }, [api]);

  const scrollTo = useCallback((index: number) => {
    api?.scrollTo(index);
  }, [api]);

  return {
    viewportRef,
    navigation,
    previous,
    next,
    scrollTo,
  };
}
