'use client';

import { useMemo } from 'react';

export function StarField() {
  const positions = useMemo(() => {
    const count = 450;
    const values = new Float32Array(count * 3);

    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    for (let index = 0; index < count; index += 1) {
      const y = 1 - (index / (count - 1)) * 2;

      const radius = Math.sqrt(1 - y * y);
      const angle = goldenAngle * index;

      const distance = 45 + (index % 7) * 3;

      values[index * 3] =
        Math.cos(angle) * radius * distance;

      values[index * 3 + 1] =
        y * distance;

      values[index * 3 + 2] =
        Math.sin(angle) * radius * distance;
    }

    return values;
  }, []);

  return (
    <points>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[positions, 3]}
        />
      </bufferGeometry>

      <pointsMaterial
        color="#cbd5e1"
        size={0.16}
        sizeAttenuation
        transparent
        opacity={0.65}
        depthWrite={false}
      />
    </points>
  );
}
