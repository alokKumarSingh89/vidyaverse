'use client';

import { Canvas, useThree } from '@react-three/fiber';
import { useInView } from 'motion/react';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';

interface SceneCanvasProps {
  children: ReactNode;
  active: boolean;
  label: string;
  fallback: ReactNode;
  onUnavailable?: () => void;
}

function subscribeVisibility(onChange: () => void) {
  document.addEventListener('visibilitychange', onChange);

  return () => {
    document.removeEventListener(
      'visibilitychange',
      onChange,
    );
  };
}

function getVisibility() {
  return document.visibilityState === 'visible';
}

function getServerVisibility() {
  return false;
}

function RenderLifecycle({
  active,
  visible,
}: Readonly<{
  active: boolean;
  visible: boolean;
}>) {
  const invalidate = useThree(
    (state) => state.invalidate,
  );

  useEffect(() => {
    if (!visible) return;

    invalidate();

    const frame = window.requestAnimationFrame(() => {
      invalidate();
    });

    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [active, visible, invalidate]);

  return null;
}

function ContextMonitor({
  onUnavailable,
}: Readonly<{
  onUnavailable?: () => void;
}>) {
  const gl = useThree((state) => state.gl);

  useEffect(() => {
    const canvas = gl.domElement;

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

    if (gl.getContext().isContextLost()) {
      console.error(
        '[VidyaVerse Studio] Context already lost.',
      );

      onUnavailable?.();
    }

    return () => {
      canvas.removeEventListener(
        'webglcontextlost',
        handleLoss,
      );
    };
  }, [gl, onUnavailable]);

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

  const ready = useInView(ref, {
    once: true,
    margin: '200px',
  });

  const visible = useInView(ref, {
    amount: 0.05,
  });

  const documentVisible = useSyncExternalStore(
    subscribeVisibility,
    getVisibility,
    getServerVisibility,
  );

  const running =
    visible && documentVisible && active;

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
      {ready && (
        <Canvas
          camera={{
            position: [0, 5, 11],
            fov: 45,
            near: 0.1,
            far: 200,
          }}
          dpr={[1, 1.5]}
          frameloop={running ? 'always' : 'demand'}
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
            active={running}
            visible={visible && documentVisible}
          />

          <ContextMonitor
            onUnavailable={onUnavailable}
          />

          {children}
        </Canvas>
      )}
    </div>
  );
}
