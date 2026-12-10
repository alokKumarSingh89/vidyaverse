'use client';

import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';

const planets = [
  { name: 'Mercury', orbit: 1.05, radius: 0.08, speed: 1.4, color: '#a8a29e' },
  { name: 'Venus', orbit: 1.45, radius: 0.13, speed: 1.05, color: '#d6b37c' },
  { name: 'Earth', orbit: 1.9, radius: 0.15, speed: 0.8, color: '#2563eb' },
  { name: 'Mars', orbit: 2.35, radius: 0.11, speed: 0.6, color: '#c2410c' },
  { name: 'Jupiter', orbit: 3.05, radius: 0.34, speed: 0.32, color: '#c4a484' },
  { name: 'Saturn', orbit: 3.9, radius: 0.27, speed: 0.23, color: '#e8cc91' },
  { name: 'Uranus', orbit: 4.65, radius: 0.19, speed: 0.14, color: '#67e8f9' },
  { name: 'Neptune', orbit: 5.3, radius: 0.18, speed: 0.1, color: '#6366f1' },
] as const;

interface PlanetProps {
  planet: (typeof planets)[number];
  index: number;
  playing: boolean;
  speed: number;
}

function Planet({ planet, index, playing, speed }: Readonly<PlanetProps>) {
  const ref = useRef<Group>(null);

  useFrame((_, delta) => {
    if (playing && ref.current) {
      ref.current.rotation.y += Math.min(delta, 0.05) * planet.speed * speed;
    }
  });

  return (
    <>
      <mesh rotation-x={-Math.PI / 2}>
        <ringGeometry args={[planet.orbit - 0.008, planet.orbit + 0.008, 96]} />
        <meshBasicMaterial color="#475569" />
      </mesh>

      <group ref={ref} rotation-y={index * 0.9}>
        <group position={[planet.orbit, 0, 0]}>
          <mesh>
            <sphereGeometry args={[planet.radius, 32, 24]} />
            <meshStandardMaterial color={planet.color} roughness={0.8} />
          </mesh>

          {planet.name === 'Saturn' && (
            <mesh rotation-x={-Math.PI / 2.5}>
              <ringGeometry args={[0.34, 0.48, 64]} />
              <meshStandardMaterial color="#c4ad80" side={2} roughness={0.9} />
            </mesh>
          )}
        </group>
      </group>
    </>
  );
}

export function SolarSystem({
  playing,
  speed,
}: Readonly<{
  playing: boolean;
  speed: number;
}>) {
  return (
    <group scale={0.8}>
      <mesh>
        <sphereGeometry args={[0.65, 48, 32]} />
        <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={2} />
      </mesh>

      <pointLight color="#ffce73" intensity={30} distance={20} />

      {planets.map((planet, index) => (
        <Planet key={planet.name} planet={planet} index={index} playing={playing} speed={speed} />
      ))}
    </group>
  );
}
