'use client';

import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';
import { Vector3 } from 'three';

const halfAngle = (104.5 / 2) * (Math.PI / 180);

const hydrogenPositions = [-1, 1].map(
  (direction) =>
    new Vector3(direction * Math.sin(halfAngle) * 1.65, -Math.cos(halfAngle) * 1.65, 0),
);

export function WaterMolecule({
  playing,
  speed,
}: Readonly<{
  playing: boolean;
  speed: number;
}>) {
  const ref = useRef<Group>(null);

  useFrame((_, delta) => {
    if (playing && ref.current) {
      ref.current.rotation.y += Math.min(delta, 0.05) * 0.45 * speed;
    }
  });

  return (
    <group ref={ref}>
      <mesh>
        <sphereGeometry args={[0.85, 48, 32]} />
        <meshStandardMaterial color="#dc2626" roughness={0.3} metalness={0.1} />
      </mesh>

      {hydrogenPositions.map((position, index) => {
        const midpoint = position.clone().multiplyScalar(0.5);

        const direction = position.clone().normalize();

        return (
          <group key={index}>
            <mesh
              position={midpoint}
              onUpdate={(mesh) => {
                mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), direction);
              }}
            >
              <cylinderGeometry args={[0.13, 0.13, position.length(), 24]} />
              <meshStandardMaterial color="#94a3b8" />
            </mesh>

            <mesh position={position}>
              <sphereGeometry args={[0.48, 40, 28]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.25} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
