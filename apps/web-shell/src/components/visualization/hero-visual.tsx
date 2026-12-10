'use client';

import { SceneCanvas } from './scene-canvas';
import { SceneControls } from './scene-controls';
import { SceneErrorBoundary } from './scene-error-boundary';
import { HeroObject } from './scenes/hero-object';

export default function HeroVisual({
  playing,
}: Readonly<{ playing: boolean }>) {
  const fallback = (
    <div className="vv-hero-visual-fallback" aria-hidden="true">
      <div className="vv-hero-visual-shape" />
    </div>
  );

  return (
    <SceneErrorBoundary fallback={fallback}>
      <SceneCanvas
        active={playing}
        label="Interactive geometric model"
        fallback={fallback}
      >
        <HeroObject playing={playing} />
        <SceneControls enablePan={false} />
      </SceneCanvas>
    </SceneErrorBoundary>
  );
}
