'use client';
import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { SceneViewport } from './SceneViewport';

export function StaticMascotSvg() {
  return (
    <svg width="78" height="78" viewBox="0 0 100 100" fill="none" aria-hidden="true">
      <line x1="50" y1="22" x2="50" y2="10" stroke="#14532d" strokeWidth="4" />
      <ellipse cx="56" cy="11" rx="8" ry="4" fill="#84cc16" />
      <rect x="24" y="24" width="52" height="36" rx="14" fill="#f8f7f0" stroke="#14532d" strokeWidth="4" />
      <rect x="32" y="34" width="36" height="16" rx="8" fill="#17251b" />
      <circle cx="42" cy="42" r="4" fill="#84cc16" />
      <circle cx="58" cy="42" r="4" fill="#84cc16" />
      <rect x="32" y="64" width="36" height="24" rx="10" fill="#14532d" />
    </svg>
  );
}

function MascotMesh({ mode = 'idle', animate = true }) {
  const rootRef = useRef(null);
  const leftEyeRef = useRef(null);
  const rightEyeRef = useRef(null);
  const antennaRef = useRef(null);
  const haloRef = useRef(null);

  useFrame((state, delta) => {
    if (!animate || !rootRef.current) return;
    const t = state.clock.elapsedTime;

    if (mode === 'listening') {
      rootRef.current.position.y = Math.sin(t * 2.4) * 0.04;
      rootRef.current.rotation.x = 0.14;
      rootRef.current.rotation.y = Math.sin(t * 1.4) * 0.22;
    } else if (mode === 'processing') {
      rootRef.current.position.y = Math.sin(t * 3.2) * 0.055;
      rootRef.current.rotation.y += delta * 0.9;
      rootRef.current.rotation.x = 0;
    } else if (mode === 'speaking') {
      rootRef.current.position.y = Math.abs(Math.sin(t * 7.5)) * 0.065;
      rootRef.current.rotation.y = Math.sin(t * 2.2) * 0.18;
      rootRef.current.rotation.x = Math.sin(t * 6.5) * 0.06;
    } else {
      rootRef.current.position.y = Math.sin(t * 1.7) * 0.05;
      rootRef.current.rotation.y = Math.sin(t * 0.7) * 0.28;
      rootRef.current.rotation.x = 0;
    }

    // Periodic gentle eye blink every ~4 seconds
    const blinkCycle = t % 4.2;
    const blinkScale = blinkCycle > 4.02 ? 0.15 : 1.0;
    if (leftEyeRef.current) leftEyeRef.current.scale.y = blinkScale;
    if (rightEyeRef.current) rightEyeRef.current.scale.y = blinkScale;

    if (antennaRef.current) {
      antennaRef.current.rotation.z = -0.35 + Math.sin(t * (mode === 'processing' ? 6 : 2)) * 0.12;
    }
    if (haloRef.current) {
      haloRef.current.visible = mode === 'listening' || mode === 'speaking';
      if (haloRef.current.visible) {
        const s = 1 + Math.sin(t * 5) * 0.12;
        haloRef.current.scale.set(s, s, 1);
      }
    }
  });

  const eyeColor =
    mode === 'listening' ? '#38bdf8' : mode === 'processing' ? '#fde047' : '#84cc16';

  return (
    <group ref={rootRef} position={[0, -0.08, 0]}>
      {/* Forest Green rounded torso */}
      <mesh position={[0, -0.38, 0]}>
        <capsuleGeometry args={[0.32, 0.24, 8, 16]} />
        <meshStandardMaterial color="#14532d" roughness={0.35} metalness={0.15} />
      </mesh>
      {/* Glowing chest AI core */}
      <mesh position={[0, -0.34, 0.31]}>
        <circleGeometry args={[0.1, 16]} />
        <meshStandardMaterial color={eyeColor} emissive={eyeColor} emissiveIntensity={mode === 'processing' ? 1.5 : 0.75} />
      </mesh>

      {/* Warm Ivory robot head */}
      <mesh position={[0, 0.18, 0]} scale={[1.15, 0.92, 0.95]}>
        <sphereGeometry args={[0.42, 20, 16]} />
        <meshPhysicalMaterial color="#f8f7f0" clearcoat={0.5} roughness={0.25} />
      </mesh>

      {/* Dark Charcoal face visor */}
      <mesh position={[0, 0.18, 0.33]} scale={[1.05, 0.72, 0.45]}>
        <sphereGeometry args={[0.32, 16, 12]} />
        <meshStandardMaterial color="#17251b" roughness={0.2} metalness={0.35} />
      </mesh>

      {/* Friendly illuminated eyes */}
      <mesh ref={leftEyeRef} position={[-0.12, 0.2, 0.47]}>
        <sphereGeometry args={[0.055, 10, 10]} />
        <meshStandardMaterial color={eyeColor} emissive={eyeColor} emissiveIntensity={1.25} />
      </mesh>
      <mesh ref={rightEyeRef} position={[0.12, 0.2, 0.47]}>
        <sphereGeometry args={[0.055, 10, 10]} />
        <meshStandardMaterial color={eyeColor} emissive={eyeColor} emissiveIntensity={1.25} />
      </mesh>

      {/* Ear pods */}
      <mesh position={[-0.48, 0.18, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.09, 0.09, 0.08, 12]} />
        <meshStandardMaterial color="#14532d" />
      </mesh>
      <mesh position={[0.48, 0.18, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.09, 0.09, 0.08, 12]} />
        <meshStandardMaterial color="#14532d" />
      </mesh>

      {/* Sprout / Leaf Antenna */}
      <group ref={antennaRef} position={[0, 0.56, 0]}>
        <mesh position={[0, 0.1, 0]}>
          <cylinderGeometry args={[0.02, 0.025, 0.2, 8]} />
          <meshStandardMaterial color="#14532d" />
        </mesh>
        <mesh position={[0.12, 0.22, 0]} rotation={[0, 0, -0.45]} scale={[1.5, 0.35, 0.8]}>
          <sphereGeometry args={[0.11, 10, 8]} />
          <meshPhysicalMaterial color="#84cc16" emissive="#4d7c0f" emissiveIntensity={0.25} clearcoat={0.6} />
        </mesh>
      </group>

      {/* Subtle listening / speaking pulse ring */}
      <mesh ref={haloRef} visible={false} position={[0, -0.68, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.48, 0.025, 8, 32]} />
        <meshStandardMaterial color={eyeColor} emissive={eyeColor} emissiveIntensity={1.1} />
      </mesh>
    </group>
  );
}

export function AiMascot3D({ mode = 'idle' }) {
  const modeLabel =
    mode === 'listening'
      ? 'Listening...'
      : mode === 'processing'
      ? 'Thinking...'
      : mode === 'speaking'
      ? 'Speaking Audio'
      : 'Ready';

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <div style={{ width: 72, height: 72, flexShrink: 0 }}>
        <SceneViewport
          cameraPosition={[0, 0.05, 2.35]}
          fov={38}
          interactive
          fallback={<StaticMascotSvg />}
          style={{ width: '100%', height: '100%' }}
          ariaLabel={`KrishiMitra 3D AI mascot (${modeLabel})`}
        >
          {({ shouldAnimate }) => <MascotMesh mode={mode} animate={shouldAnimate} />}
        </SceneViewport>
      </div>
    </div>
  );
}
