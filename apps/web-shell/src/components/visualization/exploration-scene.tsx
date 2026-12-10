'use client';

import { useEffect } from 'react';

import { SceneCanvas } from './scene-canvas';

import {
  SceneControls,
  type CameraCommand,
} from './scene-controls';

import { SceneErrorBoundary } from './scene-error-boundary';

import { SolarSystem } from './scenes/solar-system';
import { WaterMolecule } from './scenes/water-molecule';
import { MechanicalGears } from './scenes/mechanical-gears';
import { StarField } from './scenes/star-field';

export type SceneMode =
  | 'space'
  | 'chemistry'
  | 'engineering';

interface ExplorationSceneProps {
  mode: SceneMode;
  playing: boolean;
  speed: number;
  label: string;
  labels: boolean;
  command?: CameraCommand;
  selected?: string;
  onInspect: (name: string) => void;
  onUnavailable: () => void;
}

function Unavailable({
  onUnavailable,
}: Readonly<{
  onUnavailable: () => void;
}>) {
  useEffect(() => {
    onUnavailable();
  }, [onUnavailable]);

  return null;
}

export default function ExplorationScene({
  mode,
  playing,
  speed,
  label,
  labels,
  command,
  selected,
  onInspect,
  onUnavailable,
}: Readonly<ExplorationSceneProps>) {
  const fallback = (
    <Unavailable onUnavailable={onUnavailable} />
  );

  return (
    <SceneErrorBoundary fallback={fallback}>
      <SceneCanvas
        active={playing}
        label={label}
        fallback={fallback}
        onUnavailable={onUnavailable}
      >
        <SceneControls command={command} />

        {mode === 'space' && (
          <>
            <StarField />

            <SolarSystem
              playing={playing}
              speed={speed}
              labels={labels}
              selected={selected}
              onInspect={onInspect}
            />
          </>
        )}

        {mode === 'chemistry' && (
          <>
            <gridHelper
              args={[12, 24, '#334155', '#1e293b']}
              position={[0, -1.6, 0]}
            />

            <WaterMolecule
              playing={playing}
              speed={speed}
            />
          </>
        )}

        {mode === 'engineering' && (
          <>
            <gridHelper
              args={[12, 24, '#334155', '#1e293b']}
              position={[0, -2, 0]}
            />

            <MechanicalGears
              playing={playing}
              speed={speed}
            />
          </>
        )}
      </SceneCanvas>
    </SceneErrorBoundary>
  );
}
