'use client';

import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group, Mesh } from 'three';

export const planets = [
  {
    name: 'Mercury',
    hi: 'बुध',
    orbit: 1.05,
    radius: 0.08,
    speed: 1.4,
    color: '#a8a29e',
  },
  {
    name: 'Venus',
    hi: 'शुक्र',
    orbit: 1.45,
    radius: 0.13,
    speed: 1.05,
    color: '#e7c68a',
  },
  {
    name: 'Earth',
    hi: 'पृथ्वी',
    orbit: 1.9,
    radius: 0.15,
    speed: 0.8,
    color: '#3b82f6',
  },
  {
    name: 'Mars',
    hi: 'मंगल',
    orbit: 2.35,
    radius: 0.11,
    speed: 0.6,
    color: '#c2410c',
  },
  {
    name: 'Jupiter',
    hi: 'बृहस्पति',
    orbit: 3.05,
    radius: 0.34,
    speed: 0.32,
    color: '#c9a47b',
  },
  {
    name: 'Saturn',
    hi: 'शनि',
    orbit: 3.9,
    radius: 0.27,
    speed: 0.23,
    color: '#e7c68a',
  },
  {
    name: 'Uranus',
    hi: 'अरुण',
    orbit: 4.65,
    radius: 0.19,
    speed: 0.14,
    color: '#67e8f9',
  },
  {
    name: 'Neptune',
    hi: 'वरुण',
    orbit: 5.3,
    radius: 0.18,
    speed: 0.1,
    color: '#6366f1',
  },
] as const;

interface SolarSystemProps {
  playing: boolean;
  speed: number;
  labels?: boolean;
  selected?: string;
  onInspect?: (name: string) => void;
}

function Planet({
  planet,
  index,
  playing,
  speed,
  labels,
  selected,
  onInspect,
}: Readonly<
  SolarSystemProps & {
    planet: (typeof planets)[number];
    index: number;
  }
>) {
  const orbit = useRef<Group>(null);
  const sphere = useRef<Mesh>(null);

  useFrame((_, delta) => {
    if (!playing) return;

    const elapsed = Math.min(delta, 0.05);

    if (orbit.current) {
      orbit.current.rotation.y +=
        elapsed * planet.speed * speed * 0.4;
    }

    if (sphere.current) {
      sphere.current.rotation.y +=
        elapsed * speed * 0.7;
    }
  });

  const active = selected === planet.name;

  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry
          args={[
            planet.orbit - 0.008,
            planet.orbit + 0.008,
            128,
          ]}
        />

        <meshBasicMaterial
          color="#64748b"
          transparent
          opacity={0.35}
          depthWrite={false}
        />
      </mesh>

      <group
        ref={orbit}
        rotation={[0, index * 0.9, 0]}
      >
        <group position={[planet.orbit, 0, 0]}>
          <mesh
            ref={sphere}
            onClick={(event) => {
              event.stopPropagation();
              onInspect?.(planet.name);
            }}
          >
            <sphereGeometry
              args={[planet.radius, 32, 24]}
            />

            <meshStandardMaterial
              color={planet.color}
              roughness={0.82}
              emissive={
                active ? planet.color : '#000000'
              }
              emissiveIntensity={active ? 0.3 : 0}
            />
          </mesh>

          {planet.name === 'Saturn' && (
            <mesh rotation={[-Math.PI / 2.4, 0, 0]}>
              <ringGeometry
                args={[0.34, 0.56, 64]}
              />

              <meshStandardMaterial
                color="#d6bc8a"
                side={2}
                transparent
                opacity={0.8}
              />
            </mesh>
          )}

          {active && (
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry
                args={[
                  planet.radius * 1.45,
                  planet.radius * 1.6,
                  48,
                ]}
              />

              <meshBasicMaterial color="#5eead4" />
            </mesh>
          )}

          {labels && (
            <Html
              center
              position={[0, planet.radius + 0.2, 0]}
              style={{ pointerEvents: 'none' }}
            >
              <span className="vv-studio-object-label">
                {planet.name}
              </span>
            </Html>
          )}
        </group>
      </group>
    </>
  );
}

export function SolarSystem({
  playing,
  speed,
  labels = false,
  selected,
  onInspect,
}: Readonly<SolarSystemProps>) {
  return (
    <group scale={0.8}>
      <mesh
        onClick={(event) => {
          event.stopPropagation();
          onInspect?.('Sun');
        }}
      >
        <sphereGeometry args={[0.65, 48, 32]} />

        <meshStandardMaterial
          color="#fbbf24"
          emissive="#f59e0b"
          emissiveIntensity={2.2}
          roughness={1}
        />
      </mesh>

      <mesh>
        <sphereGeometry args={[0.75, 32, 24]} />

        <meshBasicMaterial
          color="#fbbf24"
          transparent
          opacity={0.08}
          depthWrite={false}
        />
      </mesh>

      <pointLight
        color="#fff1c1"
        intensity={20}
        distance={20}
        decay={2}
      />

      {labels && (
        <Html
          center
          position={[0, 0.9, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <span className="vv-studio-object-label">
            Sun
          </span>
        </Html>
      )}

      {planets.map((planet, index) => (
        <Planet
          key={planet.name}
          planet={planet}
          index={index}
          playing={playing}
          speed={speed}
          labels={labels}
          selected={selected}
          onInspect={onInspect}
        />
      ))}
    </group>
  );
}
