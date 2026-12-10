'use client';
import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { SceneViewport } from './SceneViewport';

export function StaticFarmSvg() {
  return (
    <svg width="240" height="170" viewBox="0 0 240 170" fill="none" aria-hidden="true" style={{ margin: '0 auto', display: 'block' }}>
      <polygon points="120,25 220,82 120,138 20,82" fill="#e7f2de" stroke="#14532d" strokeWidth="3" />
      <polygon points="20,82 120,138 120,152 20,96" fill="#78350f" />
      <polygon points="220,82 120,138 120,152 220,96" fill="#92400e" />
      <rect x="65" y="72" width="46" height="18" rx="4" fill="#5c3a21" />
      <circle cx="76" cy="70" r="8" fill="#16a34a" />
      <circle cx="96" cy="70" r="8" fill="#84cc16" />
      <rect x="148" y="48" width="26" height="28" rx="6" fill="#0284c7" />
    </svg>
  );
}

function FarmDiorama({ animate = true }) {
  const rootRef = useRef(null);
  const waterRef = useRef(null);

  useFrame((state, delta) => {
    if (!animate) return;
    if (rootRef.current) {
      rootRef.current.rotation.y += delta * 0.24;
    }
    if (waterRef.current) {
      waterRef.current.position.y = -0.02 + Math.sin(state.clock.elapsedTime * 2.4) * 0.008;
    }
  });

  const bedZOffsets = [-0.62, -0.22, 0.22, 0.62];
  const cropXOffsets = [-0.82, -0.5, -0.18, 0.14];

  return (
    <group ref={rootRef} rotation={[0.12, -0.65, 0]} position={[0, -0.18, 0]}>
      {/* Isometric soil + turf island */}
      <mesh position={[0, -0.22, 0]}>
        <boxGeometry args={[2.9, 0.26, 2.3]} />
        <meshStandardMaterial color="#78350f" roughness={0.85} />
      </mesh>
      <mesh position={[0, -0.06, 0]}>
        <boxGeometry args={[2.96, 0.09, 2.36]} />
        <meshStandardMaterial color="#65a30d" roughness={0.75} />
      </mesh>

      {/* Main farm pathway */}
      <mesh position={[0.55, -0.005, 0]}>
        <boxGeometry args={[0.28, 0.03, 2.28]} />
        <meshStandardMaterial color="#e7d7b9" roughness={0.9} />
      </mesh>

      {/* Raised soil beds & ordered crop rows */}
      {bedZOffsets.map((bz, bi) => (
        <group key={bi}>
          <mesh position={[-0.36, 0.03, bz]}>
            <boxGeometry args={[1.45, 0.08, 0.24]} />
            <meshStandardMaterial color="#5c3a21" roughness={0.92} />
          </mesh>
          {cropXOffsets.map((cx, ci) => (
            <group key={ci} position={[cx, 0.12, bz]}>
              <mesh position={[0, 0, 0]}>
                <cylinderGeometry args={[0.02, 0.026, 0.14, 6]} />
                <meshStandardMaterial color="#15803d" />
              </mesh>
              <mesh position={[0, 0.09, 0]}>
                <dodecahedronGeometry args={[0.075, 0]} />
                <meshStandardMaterial color={ci % 2 === 0 ? '#16a34a' : '#84cc16'} roughness={0.45} />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* Irrigation main & feeder channels with glossy animated water */}
      <group ref={waterRef}>
        <mesh position={[0.37, 0.004, 0]}>
          <boxGeometry args={[0.1, 0.028, 2.15]} />
          <meshPhysicalMaterial color="#38bdf8" roughness={0.12} clearcoat={0.85} transparent opacity={0.88} />
        </mesh>
        <mesh position={[-0.35, 0.002, -0.42]}>
          <boxGeometry args={[1.4, 0.024, 0.06]} />
          <meshPhysicalMaterial color="#38bdf8" roughness={0.12} clearcoat={0.85} transparent opacity={0.86} />
        </mesh>
        <mesh position={[-0.35, 0.002, 0.42]}>
          <boxGeometry args={[1.4, 0.024, 0.06]} />
          <meshPhysicalMaterial color="#38bdf8" roughness={0.12} clearcoat={0.85} transparent opacity={0.86} />
        </mesh>
      </group>

      {/* Elevated Water Storage Tank */}
      <group position={[1.02, 0.18, -0.68]}>
        {[
          [-0.14, -0.06, -0.14],
          [0.14, -0.06, -0.14],
          [-0.14, -0.06, 0.14],
          [0.14, -0.06, 0.14],
        ].map((p, idx) => (
          <mesh key={idx} position={p}>
            <cylinderGeometry args={[0.022, 0.022, 0.24, 6]} />
            <meshStandardMaterial color="#475569" metalness={0.4} roughness={0.5} />
          </mesh>
        ))}
        <mesh position={[0, 0.24, 0]}>
          <cylinderGeometry args={[0.24, 0.24, 0.42, 16]} />
          <meshStandardMaterial color="#0284c7" roughness={0.3} metalness={0.15} />
        </mesh>
        <mesh position={[0, 0.47, 0]}>
          <cylinderGeometry args={[0.1, 0.12, 0.05, 12]} />
          <meshStandardMaterial color="#1e293b" />
        </mesh>
      </group>

      {/* Small Shade Trees */}
      {[
        [1.06, 0.06, 0.65],
        [-1.18, 0.06, -0.78],
      ].map((pos, idx) => (
        <group key={idx} position={pos}>
          <mesh position={[0, 0.16, 0]}>
            <cylinderGeometry args={[0.04, 0.055, 0.34, 8]} />
            <meshStandardMaterial color="#78350f" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.4, 0]}>
            <icosahedronGeometry args={[0.22, 1]} />
            <meshStandardMaterial color="#14532d" roughness={0.6} />
          </mesh>
          <mesh position={[0.08, 0.49, 0.05]}>
            <icosahedronGeometry args={[0.14, 1]} />
            <meshStandardMaterial color="#4d7c0f" roughness={0.55} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function MiniatureFarm3D() {
  return (
    <div
      className="panel creambg"
      style={{ padding: 14, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 10 }}
    >
      <div className="between">
        <strong style={{ color: '#14532d', fontSize: 15 }}>Interactive 3D Farm Overview (Drag to Rotate)</strong>
        <span className="muted" style={{ fontSize: 12 }}>Soil Beds · Irrigation Channels · Water Tank</span>
      </div>
      <div style={{ width: '100%', height: 220 }}>
        <SceneViewport
          cameraPosition={[0, 1.55, 3.35]}
          fov={38}
          interactive
          fallback={<StaticFarmSvg />}
          style={{ width: '100%', height: '100%' }}
          ariaLabel="Interactive 3D miniature farm with raised soil beds, green crops, trees, water tank, and irrigation channels"
        >
          {({ shouldAnimate }) => <FarmDiorama animate={shouldAnimate} />}
        </SceneViewport>
      </div>
    </div>
  );
}
