'use client';
import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { SceneViewport } from './SceneViewport';

export function resolveCommodityType(cropName = '') {
  const s = String(cropName || '').toLowerCase();
  if (/tomato/.test(s)) return 'tomato';
  if (/onion/.test(s)) return 'onion';
  if (/potato/.test(s)) return 'potato';
  if (/rice|paddy/.test(s)) return 'rice';
  if (/wheat/.test(s)) return 'wheat';
  if (/maize|corn/.test(s)) return 'maize';
  if (/mango/.test(s)) return 'mango';
  return 'produce';
}

export function StaticCommoditySvg({ kind = 'tomato' }) {
  const fill =
    kind === 'tomato'
      ? '#dc2626'
      : kind === 'onion'
      ? '#a21caf'
      : kind === 'potato'
      ? '#b45309'
      : kind === 'mango'
      ? '#f59e0b'
      : '#eab308';
  return (
    <svg width="88" height="88" viewBox="0 0 100 100" fill="none" aria-hidden="true">
      <circle cx="50" cy="54" r="24" fill={fill} />
      <path d="M50 30 L42 20 L50 26 L58 20 Z" fill="#15803d" />
    </svg>
  );
}

function CommodityMesh({ kind = 'tomato', animate = true }) {
  const ref = useRef(null);

  useFrame((state, delta) => {
    if (!ref.current || !animate) return;
    ref.current.rotation.y += delta * 0.72;
    ref.current.position.y = Math.sin(state.clock.elapsedTime * 1.8) * 0.055;
  });

  return (
    <group ref={ref}>
      {kind === 'tomato' && (
        <group>
          <mesh scale={[1.08, 0.88, 1.08]}>
            <sphereGeometry args={[0.62, 22, 16]} />
            <meshPhysicalMaterial color="#dc2626" clearcoat={0.75} roughness={0.22} />
          </mesh>
          {[0, 1.25, 2.5, 3.75, 5.0].map((a, i) => (
            <mesh key={i} position={[Math.cos(a) * 0.16, 0.56, Math.sin(a) * 0.16]} rotation={[0.45, a, 0.45]}>
              <coneGeometry args={[0.08, 0.28, 5]} />
              <meshStandardMaterial color="#15803d" />
            </mesh>
          ))}
        </group>
      )}

      {kind === 'onion' && (
        <group>
          <mesh scale={[0.96, 1.08, 0.96]}>
            <sphereGeometry args={[0.58, 22, 16]} />
            <meshPhysicalMaterial color="#9d174d" clearcoat={0.45} roughness={0.34} />
          </mesh>
          <mesh position={[0, 0.62, 0]}>
            <coneGeometry args={[0.16, 0.34, 12]} />
            <meshStandardMaterial color="#be185d" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.8, 0]}>
            <cylinderGeometry args={[0.04, 0.06, 0.22, 8]} />
            <meshStandardMaterial color="#65a30d" />
          </mesh>
        </group>
      )}

      {kind === 'potato' && (
        <group rotation={[0.2, 0.3, -0.25]}>
          <mesh scale={[1.28, 0.82, 0.92]}>
            <sphereGeometry args={[0.58, 18, 14]} />
            <meshStandardMaterial color="#b4834c" roughness={0.82} />
          </mesh>
          {[
            [0.24, 0.22, 0.42],
            [-0.3, -0.1, 0.4],
            [0.05, 0.35, -0.32],
          ].map((pos, i) => (
            <mesh key={i} position={pos}>
              <sphereGeometry args={[0.045, 8, 8]} />
              <meshStandardMaterial color="#785028" roughness={0.9} />
            </mesh>
          ))}
        </group>
      )}

      {kind === 'maize' && (
        <group rotation={[0.1, 0, -0.22]}>
          <mesh position={[0, 0.06, 0]}>
            <capsuleGeometry args={[0.26, 0.78, 8, 16]} />
            <meshStandardMaterial color="#facc15" roughness={0.36} />
          </mesh>
          {[-1, 1].map((d, i) => (
            <mesh key={i} position={[d * 0.24, -0.28, 0.06]} rotation={[0.1, 0, d * -0.25]} scale={[0.5, 1.35, 0.85]}>
              <sphereGeometry args={[0.25, 12, 10]} />
              <meshStandardMaterial color="#16a34a" roughness={0.55} />
            </mesh>
          ))}
        </group>
      )}

      {(kind === 'rice' || kind === 'wheat') && (
        <group position={[0, -0.3, 0]}>
          {[-0.18, 0, 0.18].map((ox, i) => (
            <group key={i} position={[ox, 0, 0]} rotation={[0.08 * i, 0, ox * -0.5]}>
              <mesh position={[0, 0.35, 0]}>
                <cylinderGeometry args={[0.025, 0.035, 0.75, 6]} />
                <meshStandardMaterial color={kind === 'rice' ? '#65a30d' : '#ca8a04'} />
              </mesh>
              {[0.58, 0.74, 0.9, 1.04].map((gy, gi) => (
                <mesh key={gi} position={[ox * 0.15, gy, 0]} rotation={[0.2, gi * 0.7, 0.25]}>
                  <capsuleGeometry args={[0.068, 0.12, 4, 8]} />
                  <meshStandardMaterial color={kind === 'rice' ? '#fde047' : '#eab308'} roughness={0.42} />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      )}

      {kind === 'mango' && (
        <group rotation={[0.15, 0, -0.35]}>
          <mesh scale={[0.85, 1.18, 0.74]}>
            <sphereGeometry args={[0.56, 20, 16]} />
            <meshPhysicalMaterial color="#f59e0b" clearcoat={0.65} roughness={0.26} />
          </mesh>
          <mesh position={[0.08, 0.68, 0]} rotation={[0, 0, -0.3]}>
            <cylinderGeometry args={[0.028, 0.04, 0.22, 8]} />
            <meshStandardMaterial color="#15803d" />
          </mesh>
        </group>
      )}

      {kind === 'produce' && (
        <group>
          <mesh position={[0, -0.15, 0]}>
            <cylinderGeometry args={[0.62, 0.42, 0.44, 16]} />
            <meshStandardMaterial color="#92400e" roughness={0.8} />
          </mesh>
          <mesh position={[-0.18, 0.12, 0.08]}>
            <sphereGeometry args={[0.22, 14, 12]} />
            <meshPhysicalMaterial color="#dc2626" clearcoat={0.6} roughness={0.25} />
          </mesh>
          <mesh position={[0.2, 0.14, -0.05]}>
            <sphereGeometry args={[0.21, 14, 12]} />
            <meshPhysicalMaterial color="#f59e0b" clearcoat={0.6} roughness={0.25} />
          </mesh>
          <mesh position={[0.02, 0.22, 0.2]}>
            <sphereGeometry args={[0.19, 14, 12]} />
            <meshStandardMaterial color="#84cc16" roughness={0.4} />
          </mesh>
        </group>
      )}
    </group>
  );
}

export function MandiCommodity3D({ cropName = 'Tomato' }) {
  const kind = useMemo(() => resolveCommodityType(cropName), [cropName]);
  return (
    <div style={{ width: 92, height: 92, flexShrink: 0 }}>
      <SceneViewport
        cameraPosition={[0, 0.12, 2.55]}
        fov={38}
        interactive
        fallback={<StaticCommoditySvg kind={kind} />}
        style={{ width: '100%', height: '100%' }}
        ariaLabel={`3D commodity model for ${cropName || kind}`}
      >
        {({ shouldAnimate }) => <CommodityMesh kind={kind} animate={shouldAnimate} />}
      </SceneViewport>
    </div>
  );
}
