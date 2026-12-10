import {
  fireEvent,
  render,
  screen,
} from '@testing-library/react';

import type { ComponentType } from 'react';

import { describe, expect, it, vi } from 'vitest';

interface MockSceneProps {
  mode: string;
  onUnavailable: () => void;
}

vi.mock('next/dynamic', () => ({
  default: () => {
    const MockScene: ComponentType<MockSceneProps> = ({
      mode,
      onUnavailable,
    }) => (
      <div>
        <span>Mock 3D scene: {mode}</span>

        <button
          type="button"
          onClick={onUnavailable}
        >
          Simulate WebGL failure
        </button>
      </div>
    );

    return MockScene;
  },
}));

vi.mock('@/hooks/use-safe-reduced-motion', () => ({
  useSafeReducedMotion: () => false,
}));

import { ExplorationWorkspace } from './exploration-workspace';

describe('Exploration Studio', () => {
  function mount() {
    return render(
      <ExplorationWorkspace
        mode="space"
        locale="en"
        fallback={<div>Interactive fallback model</div>}
      />,
    );
  }

  it('starts in 3D mode', () => {
    mount();

    expect(
      screen.getByRole('button', { name: '3D' }),
    ).toHaveAttribute('aria-pressed', 'true');

    expect(
      screen.getByText('Mock 3D scene: space'),
    ).toBeVisible();
  });

  it('supports manual switching between 2D and 3D', () => {
    mount();

    fireEvent.click(
      screen.getByRole('button', { name: '2D' }),
    );

    expect(
      screen.getByText('Interactive fallback model'),
    ).toBeVisible();

    fireEvent.click(
      screen.getByRole('button', { name: '3D' }),
    );

    expect(
      screen.getByText('Mock 3D scene: space'),
    ).toBeVisible();
  });

  it('falls back to 2D when WebGL fails', () => {
    mount();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Simulate WebGL failure',
      }),
    );

    expect(
      screen.getByRole('status'),
    ).toHaveTextContent('3D rendering is unavailable');

    expect(
      screen.getByText('Interactive fallback model'),
    ).toBeVisible();
  });

  it('allows retrying 3D after a rendering failure', () => {
    mount();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Simulate WebGL failure',
      }),
    );

    fireEvent.click(
      screen.getByRole('button', { name: '3D' }),
    );

    expect(
      screen.queryByText(/3D rendering is unavailable/),
    ).not.toBeInTheDocument();

    expect(
      screen.getByText('Mock 3D scene: space'),
    ).toBeVisible();
  });

  it('supports play and pause', () => {
    mount();

    fireEvent.click(
      screen.getByRole('button', { name: 'Play' }),
    );

    expect(
      screen.getByRole('button', { name: 'Pause' }),
    ).toBeVisible();

    fireEvent.click(
      screen.getByRole('button', { name: 'Pause' }),
    );

    expect(
      screen.getByRole('button', { name: 'Play' }),
    ).toBeVisible();
  });
});
