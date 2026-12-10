'use client';

import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';

interface GearProps {
  teeth: number;
  radius: number;
  x: number;
  rotation: number;
  color: string;
}

function Gear({ teeth, radius, x, rotation, color }: Readonly<GearProps>) {
  return (
    <group position-x={x} rotation-z={rotation}>
      <mesh rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[radius, radius, 0.45, 64]} />
        <meshStandardMaterial color={color} metalness={0.75} roughness={0.3} />
      </mesh>

      {Array.from({ length: teeth }, (_, index) => {
        const angle = (index / teeth) * Math.PI * 2;

        return (
          <mesh
            key={index}
            position={[Math.cos(angle) * radius, Math.sin(angle) * radius, 0]}
            rotation-z={angle}
          >
            <boxGeometry args={[0.28, 0.16, 0.45]} />
            <meshStandardMaterial color={color} metalness={0.75} roughness={0.3} />
          </mesh>
        );
      })}

      <mesh rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.22, 0.22, 0.55, 32]} />
        <meshStandardMaterial color="#334155" metalness={0.8} />
      </mesh>
    </group>
  );
}

export function MechanicalGears({
  playing,
  speed,
}: Readonly<{
  playing: boolean;
  speed: number;
}>) {
  const driver = useRef<Group>(null);
  const driven = useRef<Group>(null);

  useFrame((_, delta) => {
    if (!playing || !driver.current || !driven.current) {
      return;
    }

    const movement = Math.min(delta, 0.05) * speed * 0.6;

    driver.current.rotation.z += movement;
    driven.current.rotation.z -= movement * (20 / 12);
  });

  return (
    <group>
      <group ref={driver} position-x={-1.1}>
        <Gear teeth={20} radius={1.4} x={0} rotation={0} color="#94a3b8" />
      </group>

      <group ref={driven} position-x={1.24}>
        <Gear teeth={12} radius={0.84} x={0} rotation={Math.PI / 12} color="#d4a85c" />
      </group>
    </group>
  );
}
