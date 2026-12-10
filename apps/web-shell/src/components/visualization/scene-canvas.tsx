'use client';

import { Canvas, useThree } from '@react-three/fiber';
import { useInView } from 'motion/react';
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';

interface SceneCanvasProps {
  children: ReactNode;
  active: boolean;
  label: string;
  fallback: ReactNode;
  onUnavailable?: () => void;
}

function RenderLifecycle({
  visible,
  active,
}: Readonly<{
  visible: boolean;
  active: boolean;
}>) {
  const invalidate = useThree(
    (state) => state.invalidate
  );

  useEffect(() => {
    if (!visible) {
      return;
    }

    invalidate();

    const frame = window.requestAnimationFrame(() => {
      invalidate();
    });

    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [visible, active, invalidate]);

  return null;
}

function ContextMonitor({
  onUnavailable,
}: Readonly<{
  onUnavailable?: () => void;
}>) {
  const canvas = useThree(
    (state) => state.gl.domElement
  );

  useEffect(() => {
    function handleLoss(event: Event) {
      event.preventDefault();

      console.error(
        '[VidyaVerse Studio] WebGL context lost.',
        event,
      );

      onUnavailable?.();
    }

    canvas.addEventListener(
      'webglcontextlost',
      handleLoss,
    );

    return () => {
      canvas.removeEventListener(
        'webglcontextlost',
        handleLoss,
      );
    };
  }, [canvas, onUnavailable]);

  return null;
}

export function SceneCanvas({
  children,
  active,
  label,
  fallback,
  onUnavailable,
}: Readonly<SceneCanvasProps>) {
  const ref = useRef<HTMLDivElement>(null);

  const visible = useInView(ref, {
    amount: 0.05,
  });

  return (
    <div
      ref={ref}
      role="group"
      aria-label={label}
      className="vv-studio-canvas"
      style={{
        width: '100%',
        height: '100%',
        minHeight: 260,
      }}
    >
      <Canvas
        camera={{
          position: [0, 5, 11],
          fov: 45,
          near: 0.1,
          far: 200,
        }}
        dpr={[1, 1.5]}
        frameloop={
          visible && active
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
        <color
          attach="background"
          args={['#101b30']}
        />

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

        <RenderLifecycle
          visible={visible}
          active={active}
        />

        <ContextMonitor
          onUnavailable={onUnavailable}
        />

        {children}
      </Canvas>
    </div>
  );
}
