'use client';
import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { SceneViewport } from './SceneViewport';

const STAGE_ORDER = ['sowing', 'germination', 'seedling', 'vegetative', 'flowering', 'fruiting', 'harvest'];

export function StaticGrowthSvg() {
  return (
    <svg width="110" height="110" viewBox="0 0 100 100" fill="none" aria-hidden="true">
      <ellipse cx="50" cy="84" rx="28" ry="8" fill="#78350f" />
      <path d="M50 82 L50 38" stroke="#15803d" strokeWidth="4" strokeLinecap="round" />
      <ellipse cx="38" cy="54" rx="12" ry="7" transform="rotate(-25 38 54)" fill="#22c55e" />
      <ellipse cx="62" cy="48" rx="12" ry="7" transform="rotate(25 62 48)" fill="#84cc16" />
    </svg>
  );
}

function PlantGrowthScene({ stage = 'vegetative', animate = true }) {
  const groupRef = useRef(null);
  const idx = useMemo(() => {
    const pos = STAGE_ORDER.indexOf(String(stage || 'vegetative').toLowerCase());
    return pos === -1 ? 3 : pos;
  }, [stage]);

  useFrame((state, delta) => {
    if (!groupRef.current || !animate) return;
    groupRef.current.rotation.y += delta * 0.45;
    groupRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 1.4) * 0.03;
  });

  const stemHeight = [0.05, 0.28, 0.56, 0.92, 1.12, 1.2, 1.24][idx];
  const foliageScale = [0.0, 0.35, 0.65, 1.0, 1.1, 1.15, 1.18][idx];

  return (
    <group ref={groupRef} position={[0, -0.58, 0]}>
      {/* Soil mound base */}
      <mesh position={[0, -0.04, 0]}>
        <cylinderGeometry args={[0.72, 0.86, 0.18, 20]} />
        <meshStandardMaterial color="#5c3a21" roughness={0.92} />
      </mesh>

      {/* Stage 0-1: Seed / Cracking Seed Coat */}
      {idx <= 1 && (
        <mesh position={[0, 0.1, 0]} scale={[1, 0.72, 0.8]}>
          <sphereGeometry args={[0.16, 12, 10]} />
          <meshStandardMaterial color={idx === 0 ? '#a16207' : '#ca8a04'} roughness={0.55} />
        </mesh>
      )}

      {/* Stem */}
      {idx >= 1 && (
        <mesh position={[0, 0.05 + stemHeight / 2, 0]}>
          <cylinderGeometry args={[0.032, 0.055, stemHeight, 8]} />
          <meshStandardMaterial color={idx === 6 ? '#65a30d' : '#15803d'} roughness={0.55} />
        </mesh>
      )}

      {/* Emergence Hook / Cotyledons (Germination + Seedling+) */}
      {idx >= 1 && (
        <group position={[0, 0.06 + stemHeight * 0.55, 0]} scale={Math.min(1, foliageScale)}>
          <mesh position={[-0.22, 0.06, 0]} rotation={[0, 0, 0.42]} scale={[1.3, 0.35, 0.7]}>
            <sphereGeometry args={[0.14, 10, 8]} />
            <meshStandardMaterial color="#84cc16" roughness={0.35} />
          </mesh>
          <mesh position={[0.22, 0.08, 0]} rotation={[0, 0, -0.42]} scale={[1.3, 0.35, 0.7]}>
            <sphereGeometry args={[0.14, 10, 8]} />
            <meshStandardMaterial color="#22c55e" roughness={0.35} />
          </mesh>
        </group>
      )}

      {/* Vegetative+ Whorled Leaf Crown */}
      {idx >= 3 && (
        <group position={[0, 0.08 + stemHeight * 0.82, 0]} scale={foliageScale * 0.92}>
          {[0, 1.57, 3.14, 4.71].map((ang, i) => (
            <group key={i} rotation={[0, ang, 0]}>
              <mesh position={[0.26, 0.04, 0]} rotation={[0.2, 0, -0.35]} scale={[1.5, 0.3, 0.8]}>
                <sphereGeometry args={[0.16, 12, 8]} />
                <meshStandardMaterial color={idx === 6 ? '#84cc16' : '#16a34a'} roughness={0.32} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* Flowering Stage Blossoms */}
      {idx === 4 && (
        <group position={[0, 0.14 + stemHeight, 0]}>
          {[
            [0.16, 0.05, 0.12],
            [-0.18, 0.0, -0.1],
            [0.02, 0.14, -0.14],
          ].map((pos, i) => (
            <mesh key={i} position={pos}>
              <dodecahedronGeometry args={[0.095, 0]} />
              <meshStandardMaterial color="#fde047" emissive="#eab308" emissiveIntensity={0.35} />
            </mesh>
          ))}
        </group>
      )}

      {/* Fruiting & Harvest Ripe Produce */}
      {idx >= 5 && (
        <group position={[0, 0.04 + stemHeight * 0.68, 0]}>
          {[
            [0.24, 0, 0.16],
            [-0.22, -0.08, 0.18],
            [0.04, 0.12, -0.24],
          ].map((pos, i) => (
            <mesh key={i} position={pos}>
              <sphereGeometry args={[idx === 6 ? 0.145 : 0.11, 14, 12]} />
              <meshPhysicalMaterial
                color={idx === 6 ? '#dc2626' : '#f97316'}
                clearcoat={0.7}
                roughness={0.25}
              />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}

export function CropGrowth3D({ stage = 'vegetative' }) {
  return (
    <div style={{ width: '100%', height: 185 }}>
      <SceneViewport
        cameraPosition={[0, 0.32, 2.75]}
        fov={38}
        interactive
        fallback={<StaticGrowthSvg />}
        style={{ width: '100%', height: '100%' }}
        ariaLabel={`3D plant growth model for stage: ${stage}`}
      >
        {({ shouldAnimate }) => <PlantGrowthScene stage={stage} animate={shouldAnimate} />}
      </SceneViewport>
    </div>
  );
}
