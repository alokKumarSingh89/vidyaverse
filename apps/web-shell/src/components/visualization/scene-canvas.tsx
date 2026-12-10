'use client';

import { Canvas } from '@react-three/fiber';
import { useInView } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

interface SceneCanvasProps {
  children: ReactNode;
  active: boolean;
  label: string;
  fallback: ReactNode;
}

export function SceneCanvas({
  children,
  active,
  label,
  fallback,
}: Readonly<SceneCanvasProps>) {
  const ref = useRef<HTMLDivElement>(null);

  const visible = useInView(ref, {
    amount: 0.05,
  });

  const [pageVisible, setPageVisible] = useState(true);

  useEffect(() => {
    const updateVisibility = () => {
      setPageVisible(!document.hidden);
    };

    updateVisibility();

    document.addEventListener(
      'visibilitychange',
      updateVisibility,
    );

    return () => {
      document.removeEventListener(
        'visibilitychange',
        updateVisibility,
      );
    };
  }, []);

  const rendering = visible && pageVisible;

  return (
    <div
      ref={ref}
      role="group"
      aria-label={label}
      style={{
        width: '100%',
        height: '100%',
        minHeight: 260,
      }}
    >
      <Canvas
        camera={{
          position: [0, 4, 9],
          fov: 45,
          near: 0.1,
          far: 200,
        }}
        dpr={[1, 1.5]}
        frameloop={
          !rendering
            ? 'never'
            : active
              ? 'always'
              : 'demand'
        }
        gl={{
          antialias: true,
          alpha: false,
          powerPreference: 'default',
        }}
        fallback={fallback}
      >
        <color attach="background" args={['#101b30']} />

        <ambientLight intensity={0.9} />

        <directionalLight
          position={[5, 8, 5]}
          intensity={2.5}
        />

        <directionalLight
          position={[-5, 2, -5]}
          color="#818cf8"
          intensity={1.5}
        />

        {children}
      </Canvas>
    </div>
  );
}
