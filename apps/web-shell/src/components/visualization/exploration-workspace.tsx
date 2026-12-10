'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useReducedMotion } from 'motion/react';

import type { SceneMode } from './exploration-scene';

const ExplorationScene = dynamic(() => import('./exploration-scene'), {
  ssr: false,
  loading: () => (
    <div role="status" className="vv-webgl-loading">
      Loading 3D workspace…
    </div>
  ),
});

interface ExplorationWorkspaceProps {
  mode: SceneMode;
  locale: 'en' | 'hi';
  fallback: ReactNode;
}

export function ExplorationWorkspace({
  mode,
  locale,
  fallback,
}: Readonly<ExplorationWorkspaceProps>) {
  const hi = locale === 'hi';

  const reduced = useReducedMotion();

  const [requestedPlaying, setRequestedPlaying] = useState<boolean | null>(null);

  const [speed, setSpeed] = useState(1);
  const [revision, setRevision] = useState(0);

  const playing = requestedPlaying ?? reduced === false;

  return (
    <div className="vv-webgl-workspace">
      <div className="vv-webgl-stage">
        <ExplorationScene
          key={mode + '-' + revision}
          mode={mode}
          playing={playing}
          speed={speed}
          label={hi ? 'त्रिआयामी मॉडल' : 'Interactive 3D model'}
          fallback={fallback}
        />
      </div>

      <div className="vv-webgl-controls">
        <button type="button" onClick={() => setRequestedPlaying(!playing)}>
          {playing ? (hi ? 'रोकें' : 'Pause') : hi ? 'चलाएँ' : 'Play'}
        </button>

        <label>
          {hi ? 'गति' : 'Speed'}

          <select value={speed} onChange={(event) => setSpeed(Number(event.target.value))}>
            <option value={0.5}>0.5×</option>
            <option value={1}>1×</option>
            <option value={2}>2×</option>
            <option value={4}>4×</option>
          </select>
        </label>

        <button type="button" onClick={() => setRevision((value) => value + 1)}>
          {hi ? 'रीसेट करें' : 'Reset view'}
        </button>
      </div>

      <p className="vv-webgl-hint">
        {hi
          ? 'घुमाने के लिए खींचें और ज़ूम करने के लिए स्क्रॉल करें।'
          : 'Drag to orbit · Scroll or pinch to zoom'}
      </p>
    </div>
  );
}
