'use client';

import { OrbitControls } from '@react-three/drei';

interface SceneControlsProps {
  autoRotate?: boolean;
  enablePan?: boolean;
}

export function SceneControls({
  autoRotate = false,
  enablePan = true,
}: Readonly<SceneControlsProps>) {
  return (
    <OrbitControls
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enableRotate
      enableZoom
      enablePan={enablePan}
      autoRotate={autoRotate}
      autoRotateSpeed={0.65}
      minDistance={3}
      maxDistance={24}
      maxPolarAngle={Math.PI}
    />
  );
}
