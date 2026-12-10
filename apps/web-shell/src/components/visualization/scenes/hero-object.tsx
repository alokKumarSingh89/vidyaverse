'use client';

import { useFrame } from '@react-three/fiber';
import { Edges } from '@react-three/drei';
import { useRef } from 'react';
import type { Group } from 'three';

export function HeroObject({
  playing,
}: Readonly<{ playing: boolean }>) {
  const group = useRef<Group>(null);

  useFrame((_, delta) => {
    if (!playing || !group.current) return;

    const step = Math.min(delta, 0.05);

    group.current.rotation.x += step * 0.18;
    group.current.rotation.y += step * 0.35;
  });

  return (
    <group ref={group} rotation={[0.35, 0.5, 0]}>
      <mesh>
        <boxGeometry args={[2, 2, 2]} />
        <meshStandardMaterial
          color="#6366f1"
          transparent
          opacity={0.8}
          roughness={0.25}
          metalness={0.15}
        />
        <Edges color="#c7d2fe" />
      </mesh>

      <mesh>
        <sphereGeometry args={[0.55, 32, 24]} />
        <meshStandardMaterial
          color="#2dd4bf"
          emissive="#0f766e"
          emissiveIntensity={0.5}
        />
      </mesh>
    </group>
  );
}
