'use client';

import {
  useEffect,
  useRef,
} from 'react';

import {
  Canvas,
  useFrame,
  useThree,
} from '@react-three/fiber';

import {
  OrbitControls,
} from '@react-three/drei';

import {
  Group,
  Vector3,
  Quaternion,
  DoubleSide,
} from 'three';

import type {
  ComponentRef,
  ReactNode,
} from 'react';

type OrbitControlsImpl =
  ComponentRef<typeof OrbitControls>;

import {
  getImmersiveStation,
} from '@/lib/public/immersive/stations';

import type {
  Position3D,
  StationId,
} from '@/lib/public/immersive/stations';

export interface ImmersiveSceneProps {
  station: StationId;
  playing: boolean;
  visible: boolean;
  reducedMotion: boolean;
  revision: number;
  onSelect: (station: StationId) => void;
  onUnavailable: () => void;
}

function CameraController({
  station,
  revision,
  reducedMotion,
}: Pick<
  ImmersiveSceneProps,
  'station' | 'revision' | 'reducedMotion'
>) {
  const { camera } = useThree();

  const controls =
    useRef<OrbitControlsImpl>(null);

  const moving = useRef(true);

  const destination = useRef(
    new Vector3(),
  );

  const target = useRef(
    new Vector3(),
  );

  useEffect(() => {
    const configuration =
      getImmersiveStation(station);

    destination.current.set(
      ...configuration.camera,
    );

    target.current.set(
      ...configuration.target,
    );

    if (reducedMotion) {
      camera.position.copy(
        destination.current,
      );

      controls.current?.target.copy(
        target.current,
      );

      controls.current?.update();

      moving.current = false;
    } else {
      moving.current = true;
    }
  }, [
    camera,
    station,
    revision,
    reducedMotion,
  ]);

  useFrame((_, delta) => {
    const orbit = controls.current;

    if (!orbit || !moving.current) return;

    const alpha =
      1 - Math.exp(-4 * Math.min(delta, 0.1));

    camera.position.lerp(
      destination.current,
      alpha,
    );

    orbit.target.lerp(
      target.current,
      alpha,
    );

    orbit.update();

    if (
      camera.position.distanceTo(
        destination.current,
      ) < 0.02 &&
      orbit.target.distanceTo(
        target.current,
      ) < 0.02
    ) {
      camera.position.copy(
        destination.current,
      );

      orbit.target.copy(target.current);

      orbit.update();

      moving.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping={!reducedMotion}
      dampingFactor={0.08}
      enablePan={false}
      enableZoom
      enableRotate
      minDistance={3}
      maxDistance={27}
      minPolarAngle={0.25}
      maxPolarAngle={Math.PI / 2 - 0.06}
      rotateSpeed={0.65}
      zoomSpeed={0.8}
      onStart={() => {
        moving.current = false;
      }}
    />
  );
}

function ContextMonitor({
  onUnavailable,
}: Pick<
  ImmersiveSceneProps,
  'onUnavailable'
>) {
  const { gl } = useThree();

  useEffect(() => {
    const canvas = gl.domElement;

    function handleContextLoss(
      event: Event,
    ) {
      event.preventDefault();
      onUnavailable();
    }

    canvas.addEventListener(
      'webglcontextlost',
      handleContextLoss,
    );

    return () => {
      canvas.removeEventListener(
        'webglcontextlost',
        handleContextLoss,
      );
    };
  }, [gl, onUnavailable]);

  return null;
}

function Architecture() {
  return (
    <group>
      <mesh
        position={[0, -0.18, 0]}
        receiveShadow
      >
        <boxGeometry args={[14, 0.35, 12]} />

        <meshStandardMaterial
          color="#53677f"
          roughness={0.85}
        />
      </mesh>

      <gridHelper
        args={[
          12,
          12,
          '#94a3b8',
          '#64748b',
        ]}
        position={[0, 0.005, 0]}
      />

      <mesh position={[0, 2.2, -5.8]}>
        <boxGeometry args={[14, 4.4, 0.2]} />

        <meshStandardMaterial
          color="#293d58"
          roughness={0.9}
        />
      </mesh>

      <mesh position={[-6.9, 2.2, 0]}>
        <boxGeometry args={[0.2, 4.4, 12]} />

        <meshStandardMaterial
          color="#334a65"
          roughness={0.9}
        />
      </mesh>

      {[-4.5, 0, 4.5].map((x) => (
        <group
          key={x}
          position={[x, 2.8, -5.65]}
        >
          <mesh>
            <boxGeometry
              args={[3.5, 1.9, 0.08]}
            />

            <meshStandardMaterial
              color="#172b48"
              roughness={0.25}
              metalness={0.2}
            />
          </mesh>

          <mesh position={[0, 0.94, 0.08]}>
            <boxGeometry
              args={[3.5, 0.035, 0.06]}
            />

            <meshStandardMaterial
              color="#93c5fd"
              emissive="#60a5fa"
              emissiveIntensity={1.3}
            />
          </mesh>

          <mesh position={[0, 0, 0.07]}>
            <boxGeometry
              args={[0.045, 1.8, 0.05]}
            />

            <meshStandardMaterial
              color="#64748b"
            />
          </mesh>
        </group>
      ))}

      {[-6.6, 6.6].map((x) => (
        <mesh
          key={x}
          position={[x, 0.06, 0]}
        >
          <boxGeometry
            args={[0.08, 0.08, 11.5]}
          />

          <meshStandardMaterial
            color="#93c5fd"
            emissive="#60a5fa"
            emissiveIntensity={0.9}
          />
        </mesh>
      ))}

      <mesh position={[0, 4.15, -5.6]}>
        <boxGeometry
          args={[13.5, 0.055, 0.12]}
        />

        <meshStandardMaterial
          color="#c7d2fe"
          emissive="#818cf8"
          emissiveIntensity={1.4}
        />
      </mesh>
    </group>
  );
}

function Platform({
  position,
  color,
  selected,
  onSelect,
  children,
}: Readonly<{
  position: Position3D;
  color: string;
  selected: boolean;
  onSelect: () => void;
  children: ReactNode;
}>) {
  return (
    <group
      position={position}
      onClick={(event) => {
        event.stopPropagation();

        if (event.delta < 5) {
          onSelect();
        }
      }}
    >
      <mesh position={[0, 0.23, 0]}>
        <cylinderGeometry
          args={[1.65, 1.8, 0.46, 48]}
        />

        <meshStandardMaterial
          color="#243650"
          metalness={0.35}
          roughness={0.4}
        />
      </mesh>

      <mesh position={[0, 0.48, 0]}>
        <cylinderGeometry
          args={[1.6, 1.6, 0.08, 48]}
        />

        <meshStandardMaterial
          color="#dbeafe"
          roughness={0.4}
        />
      </mesh>

      <mesh
        position={[0, 0.54, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry
          args={[1.4, 1.5, 64]}
        />

        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={
            selected ? 1.7 : 0.5
          }
          side={DoubleSide}
        />
      </mesh>

      <group position={[0, 1.75, 0]}>
        {children}
      </group>
    </group>
  );
}

function SpaceModel({
  playing,
}: Readonly<{
  playing: boolean;
}>) {
  const orbit = useRef<Group>(null);

  useFrame((_, delta) => {
    if (playing && orbit.current) {
      orbit.current.rotation.y +=
        Math.min(delta, 0.05) * 0.65;
    }
  });

  return (
    <group rotation={[0.15, 0, -0.12]}>
      <mesh>
        <sphereGeometry
          args={[0.48, 32, 24]}
        />

        <meshStandardMaterial
          color="#fbbf24"
          emissive="#f59e0b"
          emissiveIntensity={1.2}
        />
      </mesh>

      <pointLight
        color="#fbbf24"
        intensity={2}
        distance={3}
      />

      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry
          args={[1.04, 1.065, 64]}
        />

        <meshBasicMaterial
          color="#94a3b8"
          side={DoubleSide}
        />
      </mesh>

      <group ref={orbit}>
        <mesh position={[1.05, 0, 0]}>
          <sphereGeometry
            args={[0.2, 24, 20]}
          />

          <meshStandardMaterial
            color="#38bdf8"
            roughness={0.65}
          />
        </mesh>
      </group>
    </group>
  );
}

function Bond({
  from,
  to,
}: Readonly<{
  from: Position3D;
  to: Position3D;
}>) {
  const start = new Vector3(...from);
  const end = new Vector3(...to);

  const direction =
    end.clone().sub(start);

  const center =
    start.clone().add(end).multiplyScalar(0.5);

  const rotation =
    new Quaternion().setFromUnitVectors(
      new Vector3(0, 1, 0),
      direction.clone().normalize(),
    );

  return (
    <mesh
      position={center}
      quaternion={rotation}
    >
      <cylinderGeometry
        args={[
          0.09,
          0.09,
          direction.length(),
          16,
        ]}
      />

      <meshStandardMaterial
        color="#cbd5e1"
        roughness={0.35}
      />
    </mesh>
  );
}

function MolecularModel({
  playing,
}: Readonly<{
  playing: boolean;
}>) {
  const molecule = useRef<Group>(null);

  const angle =
    104.5 * Math.PI / 360;

  const length = 0.96;

  const oxygen: Position3D = [0, 0, 0];

  const hydrogenA: Position3D = [
    -Math.sin(angle) * length,
    -Math.cos(angle) * length,
    0,
  ];

  const hydrogenB: Position3D = [
    Math.sin(angle) * length,
    -Math.cos(angle) * length,
    0,
  ];

  useFrame((_, delta) => {
    if (playing && molecule.current) {
      molecule.current.rotation.y +=
        Math.min(delta, 0.05) * 0.4;
    }
  });

  return (
    <group ref={molecule}>
      <Bond
        from={oxygen}
        to={hydrogenA}
      />

      <Bond
        from={oxygen}
        to={hydrogenB}
      />

      <mesh>
        <sphereGeometry
          args={[0.43, 32, 24]}
        />

        <meshStandardMaterial
          color="#ef4444"
          roughness={0.25}
        />
      </mesh>

      {[hydrogenA, hydrogenB].map(
        (position, index) => (
          <mesh
            key={index}
            position={position}
          >
            <sphereGeometry
              args={[0.25, 24, 20]}
            />

            <meshStandardMaterial
              color="#f8fafc"
              roughness={0.25}
            />
          </mesh>
        ),
      )}
    </group>
  );
}

function Gear({
  radius,
  teeth,
  color,
}: Readonly<{
  radius: number;
  teeth: number;
  color: string;
}>) {
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry
          args={[radius, radius, 0.22, 48]}
        />

        <meshStandardMaterial
          color={color}
          metalness={0.65}
          roughness={0.32}
        />
      </mesh>

      {Array.from(
        { length: teeth },
        (_, index) => {
          const angle =
            index * Math.PI * 2 / teeth;

          return (
            <mesh
              key={index}
              position={[
                Math.cos(angle) * radius,
                Math.sin(angle) * radius,
                0,
              ]}
              rotation={[0, 0, angle]}
            >
              <boxGeometry
                args={[0.15, 0.12, 0.22]}
              />

              <meshStandardMaterial
                color={color}
                metalness={0.65}
                roughness={0.32}
              />
            </mesh>
          );
        },
      )}

      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry
          args={[0.14, 0.14, 0.38, 24]}
        />

        <meshStandardMaterial
          color="#334155"
          metalness={0.7}
          roughness={0.35}
        />
      </mesh>
    </group>
  );
}

function EngineeringModel({
  playing,
}: Readonly<{
  playing: boolean;
}>) {
  const driver = useRef<Group>(null);
  const driven = useRef<Group>(null);

  useFrame((_, delta) => {
    if (!playing) return;

    const step =
      Math.min(delta, 0.05) * 0.55;

    if (driver.current) {
      driver.current.rotation.z += step;
    }

    if (driven.current) {
      driven.current.rotation.z -=
        step * 20 / 12;
    }
  });

  return (
    <group rotation={[-0.12, 0, 0]}>
      <group
        ref={driver}
        position={[-0.57, 0, 0]}
      >
        <Gear
          radius={0.65}
          teeth={20}
          color="#fbbf24"
        />
      </group>

      <group
        ref={driven}
        position={[0.57, 0, 0]}
        rotation={[0, 0, Math.PI / 12]}
      >
        <Gear
          radius={0.39}
          teeth={12}
          color="#94a3b8"
        />
      </group>
    </group>
  );
}

function DiscoveryRoom({
  station,
  playing,
  onSelect,
}: Pick<
  ImmersiveSceneProps,
  'station' | 'playing' | 'onSelect'
>) {
  return (
    <>
      <Architecture />

      <Platform
        position={[-4.2, 0, -2.5]}
        color="#818cf8"
        selected={station === 'space'}
        onSelect={() => onSelect('space')}
      >
        <SpaceModel playing={playing} />
      </Platform>

      <Platform
        position={[0, 0, 2]}
        color="#2dd4bf"
        selected={station === 'science'}
        onSelect={() => onSelect('science')}
      >
        <MolecularModel playing={playing} />
      </Platform>

      <Platform
        position={[4.2, 0, -2.5]}
        color="#fbbf24"
        selected={station === 'engineering'}
        onSelect={() => onSelect('engineering')}
      >
        <EngineeringModel playing={playing} />
      </Platform>
    </>
  );
}

export default function ImmersiveScene(
  props: ImmersiveSceneProps,
) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      frameloop={
        props.visible ? 'always' : 'never'
      }
      camera={{
        position: [11, 9, 15],
        fov: 43,
        near: 0.1,
        far: 100,
      }}
      gl={{
        antialias: true,
        alpha: false,
        powerPreference: 'default',
      }}
    >
      <color
        attach="background"
        args={['#101c32']}
      />

      <ambientLight intensity={1.1} />

      <hemisphereLight
        args={['#e0e7ff', '#334155', 1.2]}
      />

      <directionalLight
        position={[5, 10, 7]}
        intensity={2.2}
        color="#ffffff"
      />

      <directionalLight
        position={[-6, 5, -4]}
        intensity={0.8}
        color="#93c5fd"
      />

      <CameraController
        station={props.station}
        revision={props.revision}
        reducedMotion={props.reducedMotion}
      />

      <ContextMonitor
        onUnavailable={props.onUnavailable}
      />

      <DiscoveryRoom
        station={props.station}
        playing={
          props.playing && props.visible
        }
        onSelect={props.onSelect}
      />
    </Canvas>
  );
}
