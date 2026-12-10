import { cleanup, render, screen } from '@testing-library/react';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MotionProvider } from './motion-provider';
import { AnimatedHeading } from './animated-heading';
import { Reveal } from './reveal';
import { FloatingElement } from './floating-element';

class IntersectionObserverMock {
  readonly root = null;
  readonly rootMargin = '0px';
  readonly thresholds = [0];

  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();

  takeRecords = vi.fn(() => []);
}

describe('motion foundation', () => {
  beforeEach(() => {
    vi.stubGlobal('IntersectionObserver', IntersectionObserverMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('preserves accessible heading content', () => {
    render(
      <MotionProvider>
        <h2>
          <AnimatedHeading text="Discover knowledge" />
        </h2>
      </MotionProvider>,
    );

    expect(
      screen.getByRole('heading', {
        name: 'Discover knowledge',
      }),
    ).toBeVisible();
  });

  it('preserves content inside reveal animations', () => {
    render(
      <MotionProvider>
        <Reveal>
          <p>Explore interactive learning</p>
        </Reveal>
      </MotionProvider>,
    );

    expect(screen.getByText('Explore interactive learning')).toBeVisible();
  });

  it('preserves content inside floating elements', () => {
    render(
      <MotionProvider>
        <FloatingElement>
          <span>Interactive 3D</span>
        </FloatingElement>
      </MotionProvider>,
    );

    expect(screen.getByText('Interactive 3D')).toBeVisible();
  });

  it('preserves content when floating motion is paused', () => {
    render(
      <MotionProvider>
        <FloatingElement paused>
          <span>Paused animation</span>
        </FloatingElement>
      </MotionProvider>,
    );

    expect(screen.getByText('Paused animation')).toBeVisible();
  });
});
