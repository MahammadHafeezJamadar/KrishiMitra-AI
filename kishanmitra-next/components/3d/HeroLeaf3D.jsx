'use client';
import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { SceneViewport } from './SceneViewport';

export function StaticLeafSvg({ size = 88 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden="true"
      style={{ display: 'block', width: '100%', height: '100%' }}
    >
      <defs>
        <linearGradient id="kmLeafGrad" x1="15" y1="85" x2="85" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#14532d" />
          <stop offset="55%" stopColor="#22c55e" />
          <stop offset="100%" stopColor="#84cc16" />
        </linearGradient>
      </defs>
      <path
        d="M22 82 C16 50 38 20 82 14 C80 56 54 80 22 82 Z"
        fill="url(#kmLeafGrad)"
        stroke="#14532d"
        strokeWidth="2.5"
      />
      <path d="M16 88 C36 66 56 42 80 16" stroke="#ecfccb" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M36 66 L29 49 M48 52 L39 36 M60 39 L53 26 M42 61 L59 58 M54 48 L69 44" stroke="#dcfce7" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Generates procedural high-resolution botanical leaf albedo + bump CanvasTextures.
 */
function createLeafTextures() {
  const size = 512;
  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const ctx = albedo.getContext('2d');

  const grad = ctx.createLinearGradient(0, size, size * 0.2, 0);
  grad.addColorStop(0, '#14532d');
  grad.addColorStop(0.32, '#166534');
  grad.addColorStop(0.68, '#22c55e');
  grad.addColorStop(1, '#84cc16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle organic chlorophyll mottling
  for (let i = 0; i < 420; i++) {
    const x = (Math.sin(i * 12.9898) * 0.5 + 0.5) * size;
    const y = (Math.cos(i * 78.233) * 0.5 + 0.5) * size;
    const r = 4 + (i % 9);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(190, 242, 100, 0.08)' : 'rgba(20, 83, 45, 0.1)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Central midrib & crisp curved secondary veins
  const bump = document.createElement('canvas');
  bump.width = size;
  bump.height = size;
  const bctx = bump.getContext('2d');
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  const cx = size * 0.5;
  ctx.strokeStyle = 'rgba(220, 252, 231, 0.65)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx, size * 0.98);
  ctx.quadraticCurveTo(cx + 6, size * 0.5, cx, size * 0.03);
  ctx.stroke();

  bctx.strokeStyle = '#ffffff';
  bctx.lineWidth = 8;
  bctx.beginPath();
  bctx.moveTo(cx, size * 0.98);
  bctx.quadraticCurveTo(cx + 6, size * 0.5, cx, size * 0.03);
  bctx.stroke();

  for (let i = 1; i <= 8; i++) {
    const t = i / 9;
    const yBase = size * (0.9 - t * 0.78);
    const span = Math.sin(t * Math.PI) * size * 0.44;
    for (const dir of [-1, 1]) {
      ctx.strokeStyle = 'rgba(220, 252, 231, 0.46)';
      ctx.lineWidth = 3 - t * 1.4;
      ctx.beginPath();
      ctx.moveTo(cx, yBase);
      ctx.quadraticCurveTo(cx + dir * span * 0.55, yBase - 18, cx + dir * span, yBase - 46);
      ctx.stroke();

      bctx.strokeStyle = '#d4d4d4';
      bctx.lineWidth = 3.5;
      bctx.beginPath();
      bctx.moveTo(cx, yBase);
      bctx.quadraticCurveTo(cx + dir * span * 0.55, yBase - 18, cx + dir * span, yBase - 46);
      bctx.stroke();
    }
  }

  const mapTex = new THREE.CanvasTexture(albedo);
  mapTex.colorSpace = THREE.SRGBColorSpace;
  mapTex.needsUpdate = true;

  const bumpTex = new THREE.CanvasTexture(bump);
  bumpTex.needsUpdate = true;

  return { mapTex, bumpTex };
}

/**
 * Generates curved sculptural botanical leaf geometry + raised midrib & vein ridges.
 */
function buildBotanicalLeafGeometry() {
  const segX = 28;
  const segY = 40;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY; // 0 = base, 1 = tip
    // Natural mango/citrus leaf silhouette
    const widthProfile = Math.sin(Math.pow(v, 0.72) * Math.PI) * (0.72 + 0.18 * Math.sin(v * Math.PI * 2)) * 0.78;
    const y = (v - 0.46) * 2.05;
    // Gentle arched botanical droop along length + graceful tip curve
    const archZ = Math.sin(v * Math.PI) * 0.24 - Math.pow(Math.max(0, v - 0.6), 2) * 0.65;

    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX; // 0..1 across width
      const nx = (u - 0.5) * 2; // -1..1
      const x = nx * widthProfile;
      // V-shaped fold toward midrib + soft margin curl
      const midribCrease = Math.abs(nx) * 0.11 * Math.sin(v * Math.PI);
      const edgeCurl = -Math.pow(nx, 4) * 0.09 * Math.sin(v * Math.PI);
      const wave = Math.sin(v * 7.5 + nx * 1.2) * 0.014 * Math.abs(nx);
      const z = archZ + midribCrease + edgeCurl + wave;

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * (segX + 1) + ix;
      const b = a + 1;
      const c = a + (segX + 1);
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const bladeGeo = new THREE.BufferGeometry();
  bladeGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  bladeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  bladeGeo.setIndex(indices);
  bladeGeo.computeVertexNormals();

  // Sculpted 3D stem (petiole) + raised dorsal midrib spline
  const midribPoints = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24; // -0.18 to 0.96
    const v = -0.16 + t * 1.12;
    const y = (v - 0.46) * 2.05;
    const archZ =
      v < 0
        ? v * 0.45
        : Math.sin(v * Math.PI) * 0.24 - Math.pow(Math.max(0, v - 0.6), 2) * 0.65;
    midribPoints.push(new THREE.Vector3(0, y, archZ - 0.012));
  }
  const midribCurve = new THREE.CatmullRomCurve3(midribPoints);
  const stemGeo = new THREE.TubeGeometry(midribCurve, 28, 0.022, 8, false);

  return { bladeGeo, stemGeo };
}

export function BotanicalLeafMesh({ spinSpeed = 0.75, floatAmp = 0.055, animate = true, scanTint = false }) {
  const groupRef = useRef(null);

  const assets = useMemo(() => {
    const { bladeGeo, stemGeo } = buildBotanicalLeafGeometry();
    const { mapTex, bumpTex } = createLeafTextures();
    return { bladeGeo, stemGeo, mapTex, bumpTex };
  }, []);

  useEffect(() => {
    return () => {
      assets.bladeGeo.dispose();
      assets.stemGeo.dispose();
      assets.mapTex.dispose();
      assets.bumpTex.dispose();
    };
  }, [assets]);

  useFrame((state, delta) => {
    if (!groupRef.current || !animate) return;
    groupRef.current.rotation.y += delta * spinSpeed;
    groupRef.current.position.y = Math.sin(state.clock.elapsedTime * 1.7) * floatAmp;
    groupRef.current.rotation.z = -0.18 + Math.sin(state.clock.elapsedTime * 1.1) * 0.04;
  });

  return (
    <group ref={groupRef} rotation={[0.14, 0.3, -0.18]} scale={1.06}>
      <mesh geometry={assets.bladeGeo}>
        <meshPhysicalMaterial
          map={assets.mapTex}
          bumpMap={assets.bumpTex}
          bumpScale={0.028}
          roughness={0.28}
          metalness={0.04}
          clearcoat={0.72}
          clearcoatRoughness={0.22}
          emissive={scanTint ? '#16a34a' : '#052e16'}
          emissiveIntensity={scanTint ? 0.14 : 0.05}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={assets.stemGeo}>
        <meshStandardMaterial color="#a3e635" roughness={0.45} metalness={0.05} />
      </mesh>
    </group>
  );
}

export function HeroLeaf3D() {
  return (
    <SceneViewport
      cameraPosition={[0, 0.08, 3.15]}
      fov={39}
      interactive
      minPolarAngle={0.2}
      maxPolarAngle={Math.PI - 0.2}
      fallback={<StaticLeafSvg size={96} />}
      className="hero-leaf-canvas"
      style={{ width: '100%', height: '100%' }}
      ariaLabel="Interactive 360-degree rotating green crop leaf"
    >
      {({ shouldAnimate }) => <BotanicalLeafMesh spinSpeed={0.85} floatAmp={0.06} animate={shouldAnimate} />}
    </SceneViewport>
  );
}
