'use client';
import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { SceneViewport } from './SceneViewport';

export function StaticEconomicsSvg() {
  return (
    <svg width="110" height="90" viewBox="0 0 110 90" fill="none" aria-hidden="true">
      <rect x="16" y="54" width="14" height="24" rx="2" fill="#84cc16" />
      <rect x="34" y="42" width="14" height="36" rx="2" fill="#16a34a" />
      <rect x="52" y="28" width="14" height="50" rx="2" fill="#14532d" />
      <circle cx="84" cy="58" r="14" fill="#eab308" stroke="#78350f" strokeWidth="2" />
    </svg>
  );
}

function EconomicsScene({ animate = true }) {
  const groupRef = useRef(null);
  useFrame((state, delta) => {
    if (!groupRef.current || !animate) return;
    groupRef.current.rotation.y += delta * 0.4;
    groupRef.current.position.y = Math.sin(state.clock.elapsedTime * 1.5) * 0.04;
  });

  return (
    <group ref={groupRef} rotation={[0.14, -0.4, 0]}>
      {/* Financial Growth Ascending Bars */}
      {[
        [-0.78, -0.18, 0, 0.34, '#84cc16'],
        [-0.48, -0.06, 0, 0.58, '#16a34a'],
        [-0.18, 0.08, 0, 0.86, '#14532d'],
      ].map(([x, y, z, h, color], idx) => (
        <mesh key={idx} position={[x, y, z]}>
          <boxGeometry args={[0.2, h, 0.2]} />
          <meshStandardMaterial color={color} roughness={0.35} />
        </mesh>
      ))}
      {/* Sprout leaf atop highest bar */}
      <mesh position={[-0.18, 0.62, 0]} rotation={[0, 0, -0.35]} scale={[1.4, 0.35, 0.8]}>
        <sphereGeometry args={[0.13, 10, 8]} />
        <meshStandardMaterial color="#84cc16" />
      </mesh>

      {/* Stacked Indian Rupee Coins */}
      {[0, 0.1, 0.2, 0.3].map((cy, idx) => (
        <mesh key={idx} position={[0.38, -0.28 + cy, 0.18]}>
          <cylinderGeometry args={[0.22, 0.22, 0.065, 20]} />
          <meshStandardMaterial color="#eab308" metalness={0.55} roughness={0.28} />
        </mesh>
      ))}

      {/* Produce Harvest Basket */}
      <group position={[0.48, -0.1, -0.32]}>
        <mesh position={[0, -0.12, 0]}>
          <cylinderGeometry args={[0.28, 0.2, 0.24, 14]} />
          <meshStandardMaterial color="#92400e" roughness={0.8} />
        </mesh>
        <mesh position={[-0.08, 0.04, 0.04]}>
          <sphereGeometry args={[0.11, 10, 10]} />
          <meshPhysicalMaterial color="#dc2626" clearcoat={0.6} />
        </mesh>
        <mesh position={[0.09, 0.05, -0.03]}>
          <sphereGeometry args={[0.11, 10, 10]} />
          <meshPhysicalMaterial color="#f59e0b" clearcoat={0.6} />
        </mesh>
      </group>
    </group>
  );
}

export function Economics3D() {
  return (
    <div style={{ width: '100%', height: 150 }}>
      <SceneViewport
        cameraPosition={[0, 0.42, 2.7]}
        fov={38}
        interactive
        fallback={<StaticEconomicsSvg />}
        style={{ width: '100%', height: '100%' }}
        ariaLabel="3D agricultural investment coins, produce basket, and growth pillars"
      >
        {({ shouldAnimate }) => <EconomicsScene animate={shouldAnimate} />}
      </SceneViewport>
    </div>
  );
}
