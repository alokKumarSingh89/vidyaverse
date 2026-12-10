'use client';

import { Canvas, useFrame } from '@react-three/fiber';
import { Edges, OrbitControls } from '@react-three/drei';
import { useInView } from 'motion/react';
import { useRef } from 'react';
import type { Group } from 'three';
import type { ReactNode } from 'react';

import { SceneErrorBoundary } from './scene-error-boundary';
import { SolarSystem } from './scenes/solar-system';
import { WaterMolecule } from './scenes/water-molecule';

export type HeroSceneMode = 'cube' | 'space' | 'molecule';

interface HeroLearningSceneProps {
  mode: HeroSceneMode;
  playing: boolean;
  rotation: number;
  zoom: number;
  label: string;
  fallback: ReactNode;
}

function LearningCube({
  playing,
  rotation,
  zoom,
}: Readonly<{
  playing: boolean;
  rotation: number;
  zoom: number;
}>) {
  const animated = useRef<Group>(null);

  useFrame((_, delta) => {
    if (!animated.current || !playing) return;

    animated.current.rotation.y += Math.min(delta, 0.05) * 0.4;
  });

  return (
    <group
      rotation={[0.15, rotation * Math.PI / 180, 0]}
      scale={zoom}
    >
      <group ref={animated}>
        <mesh>
          <boxGeometry args={[2.6, 2.6, 2.6]} />

          <meshStandardMaterial
            color="#6366f1"
            roughness={0.3}
            metalness={0.2}
            transparent
            opacity={0.86}
          />

          <Edges
            color="#e0e7ff"
            threshold={15}
          />
        </mesh>

        {[-1.3, 1.3].flatMap((x) =>
          [-1.3, 1.3].flatMap((y) =>
            [-1.3, 1.3].map((z) => (
              <mesh
                key={[x, y, z].join(':')}
                position={[x, y, z]}
              >
                <sphereGeometry args={[0.075, 16, 12]} />

                <meshStandardMaterial
                  color="#5eead4"
                  emissive="#0f766e"
                  emissiveIntensity={0.6}
                />
              </mesh>
            )),
          ),
        )}
      </group>
    </group>
  );
}

export default function HeroLearningScene({
  mode,
  playing,
  rotation,
  zoom,
  label,
  fallback,
}: Readonly<HeroLearningSceneProps>) {
  const container = useRef<HTMLDivElement>(null);

  const visible = useInView(container, {
    amount: 0.1,
  });

  const cameraDistance = mode === 'space' ? 12 : 7;

  return (
    <div
      ref={container}
      className="vv-learning-hero-renderer"
      role="group"
      aria-label={label}
    >
      <SceneErrorBoundary fallback={fallback}>
        <Canvas
          camera={{
            position: [
              cameraDistance * 0.55,
              cameraDistance * 0.4,
              cameraDistance,
            ],
            fov: 42,
            near: 0.1,
            far: 100,
          }}
          dpr={[1, 1.5]}
          frameloop={
            !visible
              ? 'never'
              : playing
                ? 'always'
                : 'demand'
          }
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: 'default',
          }}
          fallback={fallback}
        >
          <ambientLight intensity={1.3} />

          <directionalLight
            position={[5, 7, 5]}
            intensity={3}
            color="#ffffff"
          />

          <directionalLight
            position={[-5, 2, -4]}
            intensity={2}
            color="#818cf8"
          />

          <pointLight
            position={[0, -3, 3]}
            intensity={12}
            color="#2dd4bf"
          />

          <OrbitControls
            makeDefault
            enablePan={false}
            enableDamping
            dampingFactor={0.08}
            rotateSpeed={0.65}
            zoomSpeed={0.8}
            minDistance={3}
            maxDistance={24}
          />

          {mode === 'cube' && (
            <LearningCube
              playing={playing}
              rotation={rotation}
              zoom={zoom}
            />
          )}

          {mode === 'space' && (
            <SolarSystem playing={playing} speed={1} />
          )}

          {mode === 'molecule' && (
            <WaterMolecule playing={playing} speed={1} />
          )}
        </Canvas>
      </SceneErrorBoundary>
    </div>
  );
}
