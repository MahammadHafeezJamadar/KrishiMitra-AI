'use client';
import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { SceneViewport } from './SceneViewport';
import { BotanicalLeafMesh, StaticLeafSvg } from './HeroLeaf3D';

function ScannerScene({ stage = 'idle', animate = true }) {
  const isScanning = stage === 'validating' || stage === 'analyzing' || stage === 'reference';
  const beamRef = useRef(null);
  const ringRef = useRef(null);
  const ptsRef = useRef(null);

  const particleGeo = useMemo(() => {
    const count = 42;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const r = 0.55 + (i % 5) * 0.16;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = ((i % 7) - 3) * 0.28;
      pos[i * 3 + 2] = Math.sin(a) * r * 0.7;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  useEffect(() => () => particleGeo.dispose(), [particleGeo]);

  useFrame((state, delta) => {
    if (!animate) return;
    const t = state.clock.elapsedTime;
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * (isScanning ? 1.45 : 0.25);
    }
    if (beamRef.current) {
      if (isScanning) {
        beamRef.current.visible = true;
        beamRef.current.position.y = Math.sin(t * 2.8) * 0.92;
      } else {
        beamRef.current.visible = false;
      }
    }
    if (ptsRef.current) {
      ptsRef.current.visible = isScanning;
      if (isScanning) {
        ptsRef.current.rotation.y += delta * 0.9;
      }
    }
  });

  return (
    <group>
      <BotanicalLeafMesh
        spinSpeed={isScanning ? 0.55 : 0.22}
        floatAmp={0.04}
        animate={animate && (isScanning || stage === 'idle')}
        scanTint={isScanning}
      />

      {/* Glowing circular analysis reticle */}
      <group ref={ringRef} rotation={[Math.PI / 2 - 0.18, 0, 0]} position={[0, -0.05, 0]}>
        <mesh>
          <torusGeometry args={[1.18, 0.018, 12, 64]} />
          <meshStandardMaterial
            color={isScanning ? '#84cc16' : '#14532d'}
            emissive={isScanning ? '#22c55e' : '#14532d'}
            emissiveIntensity={isScanning ? 0.95 : 0.2}
          />
        </mesh>
      </group>

      {/* Active emerald laser scanning plane during genuine validation / disease inference */}
      <mesh ref={beamRef} visible={isScanning} position={[0, 0, 0.08]}>
        <boxGeometry args={[1.72, 0.032, 0.72]} />
        <meshStandardMaterial
          color="#4ade80"
          emissive="#22c55e"
          emissiveIntensity={1.6}
          transparent
          opacity={0.72}
        />
      </mesh>

      {/* Subtle digital telemetry points while processing */}
      <points ref={ptsRef} geometry={particleGeo} visible={isScanning}>
        <pointsMaterial color="#84cc16" size={0.055} transparent opacity={0.85} />
      </points>
    </group>
  );
}

export function DetectScanner3D({ stage = 'idle', progress = 0 }) {
  const isScanning = stage === 'validating' || stage === 'analyzing' || stage === 'reference';
  const stageText =
    stage === 'reference'
      ? `Loading Reference Assessment... ${Math.round(progress)}%`
      : stage === 'validating'
      ? `Stage 1 Active: Leaf Validator Scanning... ${Math.round(progress)}%`
      : stage === 'analyzing'
      ? `Stage 2 Active: Disease Model Processing... ${Math.round(progress)}%`
      : stage === 'complete'
      ? 'Analysis Complete (Visual Indicator Only)'
      : '3D Botanical Leaf Visualizer';

  return (
    <div
      className="panel creambg"
      style={{
        padding: '10px 12px',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <div style={{ width: 92, height: 92, flexShrink: 0 }}>
        <SceneViewport
          cameraPosition={[0, 0.15, 3.2]}
          fov={40}
          interactive
          fallback={<StaticLeafSvg size={82} />}
          style={{ width: '100%', height: '100%' }}
          ariaLabel="3D leaf analysis visualizer"
        >
          {({ shouldAnimate }) => <ScannerScene stage={stage} animate={shouldAnimate} />}
        </SceneViewport>
      </div>
      <div className="stack" style={{ gap: 2, minWidth: 0 }}>
        <div className="row" style={{ gap: 6 }}>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: 999,
              background: isScanning ? '#22c55e' : '#14532d',
              display: 'inline-block',
            }}
          />
          <strong style={{ fontSize: 13, color: '#14532d' }}>{stageText}</strong>
        </div>
        <small className="muted" style={{ fontSize: 12 }}>
          Synced to real inference lifecycle. Decorative 3D aid only — never replaces model confidence or Grad-CAM.
        </small>
      </div>
    </div>
  );
}
