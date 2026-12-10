'use client';

import { OrbitControls } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import type { ComponentRef } from 'react';
import { Spherical, Vector3 } from 'three';

type OrbitControlsInstance = ComponentRef<typeof OrbitControls>;

export type CameraAction =
  | 'zoom-in'
  | 'zoom-out'
  | 'rotate-left'
  | 'rotate-right'
  | 'top'
  | 'perspective'
  | 'reset';

export interface CameraCommand {
  action: CameraAction;
  sequence: number;
}

interface SceneControlsProps {
  autoRotate?: boolean;
  enablePan?: boolean;
  command?: CameraCommand;
}

export function SceneControls({
  autoRotate = false,
  enablePan = false,
  command,
}: Readonly<SceneControlsProps>) {
  const controls = useRef<OrbitControlsInstance>(null);

  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    const orbit = controls.current;

    if (!orbit || !command) return;

    const offset = new Vector3()
      .copy(camera.position)
      .sub(orbit.target);

    const spherical = new Spherical()
      .setFromVector3(offset);

    switch (command.action) {
      case 'zoom-in':
        spherical.radius = Math.max(
          3,
          spherical.radius * 0.82,
        );
        break;

      case 'zoom-out':
        spherical.radius = Math.min(
          24,
          spherical.radius * 1.22,
        );
        break;

      case 'rotate-left':
        spherical.theta -= Math.PI / 8;
        break;

      case 'rotate-right':
        spherical.theta += Math.PI / 8;
        break;

      case 'top':
        spherical.phi = 0.025;
        break;

      case 'perspective':
        spherical.phi = Math.PI / 3;
        spherical.theta = Math.PI / 5;
        break;

      case 'reset':
        orbit.target.set(0, 0, 0);
        camera.position.set(0, 5, 11);
        orbit.update();
        invalidate();
        return;
    }

    spherical.makeSafe();

    camera.position
      .setFromSpherical(spherical)
      .add(orbit.target);

    orbit.update();
    invalidate();
  }, [camera, command, invalidate]);

  return (
    <OrbitControls
      ref={controls}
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
      minPolarAngle={0.01}
      maxPolarAngle={Math.PI - 0.01}
    />
  );
}
