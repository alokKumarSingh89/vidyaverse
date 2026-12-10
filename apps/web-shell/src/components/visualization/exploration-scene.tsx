'use client';

import type { ReactNode } from 'react';

import { SceneCanvas } from './scene-canvas';
import { SceneControls } from './scene-controls';
import { SceneErrorBoundary } from './scene-error-boundary';

import { SolarSystem } from './scenes/solar-system';
import { WaterMolecule } from './scenes/water-molecule';
import { MechanicalGears } from './scenes/mechanical-gears';

export type SceneMode = 'space' | 'chemistry' | 'engineering';

interface ExplorationSceneProps {
  mode: SceneMode;
  playing: boolean;
  speed: number;
  label: string;
  fallback: ReactNode;
}

export default function ExplorationScene({
  mode,
  playing,
  speed,
  label,
  fallback,
}: Readonly<ExplorationSceneProps>) {
  return (
    <SceneErrorBoundary fallback={fallback}>
      <SceneCanvas active={playing} label={label} fallback={fallback}>
        <SceneControls />

        {mode === 'space' && <SolarSystem playing={playing} speed={speed} />}

        {mode === 'chemistry' && <WaterMolecule playing={playing} speed={speed} />}

        {mode === 'engineering' && <MechanicalGears playing={playing} speed={speed} />}
      </SceneCanvas>
    </SceneErrorBoundary>
  );
}
