/**
 * Browser APIs unavailable in jsdom.
 * Used exclusively by Vitest.
 */

class TestIntersectionObserver {
  readonly root = null;
  readonly rootMargin = '0px';
  readonly thresholds = [0];

  observe(): void {}

  unobserve(): void {}

  disconnect(): void {}

  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}

class TestResizeObserver {
  observe(): void {}

  unobserve(): void {}

  disconnect(): void {}
}

if (typeof globalThis.IntersectionObserver === 'undefined') {
  Object.defineProperty(
    globalThis,
    'IntersectionObserver',
    {
      configurable: true,
      writable: true,
      value: TestIntersectionObserver,
    },
  );
}

if (typeof globalThis.ResizeObserver === 'undefined') {
  Object.defineProperty(
    globalThis,
    'ResizeObserver',
    {
      configurable: true,
      writable: true,
      value: TestResizeObserver,
    },
  );
}

if (typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string): MediaQueryList => ({
      matches: false,
      media: query,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() {
        return true;
      },
    }),
  });
}
