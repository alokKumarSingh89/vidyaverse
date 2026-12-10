'use client';

import { OrbitControls } from '@react-three/drei';

interface SceneControlsProps {
  autoRotate?: boolean;
  enablePan?: boolean;
  enableZoom?: boolean;
  enableRotate?: boolean;
  minDistance?: number;
  maxDistance?: number;
}

export function SceneControls({
  autoRotate = false,
  enablePan = true,
  enableZoom = true,
  enableRotate = true,
  minDistance = 3,
  maxDistance = 24,
}: Readonly<SceneControlsProps>) {
  return (
    <OrbitControls
      makeDefault
      enableDamping
      dampingFactor={0.09}
      enableRotate={enableRotate}
      enableZoom={enableZoom}
      enablePan={enablePan}
      autoRotate={autoRotate}
      autoRotateSpeed={0.65}
      rotateSpeed={0.7}
      zoomSpeed={0.8}
      panSpeed={0.65}
      minDistance={minDistance}
      maxDistance={maxDistance}
      minPolarAngle={0.05}
      maxPolarAngle={Math.PI - 0.05}
    />
  );
}
