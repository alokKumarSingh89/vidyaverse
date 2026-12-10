import { act, renderHook } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useSafeReducedMotion } from './use-safe-reduced-motion';

function MotionPreference() {
  const reduced = useSafeReducedMotion();

  return <span>{reduced ? 'paused' : 'playing'}</span>;
}

describe('hydration-safe motion preferences', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders a deterministic paused server state', () => {
    expect(
      renderToString(<MotionPreference />),
    ).toContain('paused');
  });

  it('reads and subscribes to browser motion preferences', () => {
    let reduced = false;

    const listeners = new Set<() => void>();

    const media = {
      get matches() {
        return reduced;
      },

      addEventListener: (
        _type: string,
        listener: () => void,
      ) => {
        listeners.add(listener);
      },

      removeEventListener: (
        _type: string,
        listener: () => void,
      ) => {
        listeners.delete(listener);
      },
    };

    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => media),
    );

    const { result, unmount } = renderHook(
      () => useSafeReducedMotion(),
    );

    expect(result.current).toBe(false);

    act(() => {
      reduced = true;

      listeners.forEach((listener) => listener());
    });

    expect(result.current).toBe(true);

    unmount();

    expect(listeners.size).toBe(0);
  });

  it('defaults to reduced motion when matchMedia is unavailable', () => {
    vi.stubGlobal('matchMedia', undefined);

    const { result } = renderHook(
      () => useSafeReducedMotion(),
    );

    expect(result.current).toBe(true);
  });
});
