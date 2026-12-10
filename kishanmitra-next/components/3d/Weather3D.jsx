'use client';
import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { SceneViewport } from './SceneViewport';

export function StaticWeatherSvg({ category = 'clear' }) {
  return (
    <svg width="104" height="104" viewBox="0 0 100 100" fill="none" aria-hidden="true">
      <circle cx="50" cy="46" r="22" fill={category === 'rain' ? '#64748b' : '#eab308'} />
      <ellipse cx="48" cy="64" rx="26" ry="12" fill="#e2e8f0" />
    </svg>
  );
}

function PuffCloud({ position = [0, 0, 0], color = '#f8fafc', scale = 1 }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0, 0]}>
        <sphereGeometry args={[0.42, 16, 12]} />
        <meshStandardMaterial color={color} roughness={0.75} />
      </mesh>
      <mesh position={[-0.36, -0.06, 0.04]}>
        <sphereGeometry args={[0.31, 14, 12]} />
        <meshStandardMaterial color={color} roughness={0.78} />
      </mesh>
      <mesh position={[0.38, -0.05, -0.02]}>
        <sphereGeometry args={[0.32, 14, 12]} />
        <meshStandardMaterial color={color} roughness={0.78} />
      </mesh>
    </group>
  );
}

function WeatherScene({ category = 'clear', windSpeed = 8, isNight = false, animate = true }) {
  const sunRef = useRef(null);
  const cloudRef = useRef(null);
  const rainGroupRef = useRef(null);
  const leavesRef = useRef(null);
  const moonRef = useRef(null);

  const isWindy = Number(windSpeed || 0) >= 15;
  const rainCoords = useMemo(
    () => [
      [-0.45, 0.1, 0.1],
      [-0.18, -0.15, -0.06],
      [0.08, 0.05, 0.12],
      [0.32, -0.2, 0.0],
      [-0.3, -0.45, 0.06],
      [0.18, -0.5, -0.08],
      [-0.02, -0.35, 0.14],
    ],
    []
  );

  useFrame((state, delta) => {
    if (!animate) return;
    const t = state.clock.elapsedTime;
    if (sunRef.current) {
      sunRef.current.rotation.z += delta * 0.45;
      sunRef.current.rotation.y += delta * 0.25;
    }
    if (cloudRef.current) {
      cloudRef.current.position.x = Math.sin(t * 0.8) * 0.22;
      cloudRef.current.position.y = Math.cos(t * 1.1) * 0.05;
    }
    if (rainGroupRef.current) {
      rainGroupRef.current.children.forEach((drop, idx) => {
        drop.position.y -= delta * (1.8 + (idx % 3) * 0.35);
        if (drop.position.y < -0.95) drop.position.y = 0.05;
      });
    }
    if (leavesRef.current) {
      leavesRef.current.children.forEach((leaf, idx) => {
        leaf.position.x += delta * (0.9 + (idx % 2) * 0.3);
        leaf.position.y += Math.sin(t * 3 + idx) * 0.004;
        leaf.rotation.z += delta * 2.2;
        if (leaf.position.x > 1.2) leaf.position.x = -1.2;
      });
    }
    if (moonRef.current) {
      moonRef.current.rotation.y += delta * 0.22;
    }
  });

  return (
    <group>
      {/* Clear Daytime Sun */}
      {category === 'clear' && !isNight && (
        <group ref={sunRef}>
          <mesh>
            <sphereGeometry args={[0.56, 20, 16]} />
            <meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.85} roughness={0.2} />
          </mesh>
          {Array.from({ length: 8 }).map((_, idx) => {
            const angle = (idx / 8) * Math.PI * 2;
            return (
              <mesh
                key={idx}
                position={[Math.cos(angle) * 0.86, Math.sin(angle) * 0.86, 0]}
                rotation={[0, 0, angle]}
              >
                <coneGeometry args={[0.09, 0.24, 6]} />
                <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={0.6} />
              </mesh>
            );
          })}
        </group>
      )}

      {/* Clear Night Moon + Stars */}
      {category === 'clear' && isNight && (
        <group ref={moonRef}>
          <mesh position={[0, 0.05, 0]}>
            <sphereGeometry args={[0.5, 20, 16]} />
            <meshStandardMaterial color="#e2e8f0" emissive="#cbd5e1" emissiveIntensity={0.45} roughness={0.6} />
          </mesh>
          {[
            [-0.85, 0.55, -0.2],
            [0.78, 0.62, -0.1],
            [0.82, -0.45, 0.1],
            [-0.75, -0.52, 0.15],
            [0.18, 0.82, -0.15],
          ].map((pos, idx) => (
            <mesh key={idx} position={pos}>
              <octahedronGeometry args={[0.07, 0]} />
              <meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={1.1} />
            </mesh>
          ))}
        </group>
      )}

      {/* Cloudy / Fog */}
      {(category === 'cloudy' || category === 'fog') && (
        <group ref={cloudRef}>
          <PuffCloud position={[-0.1, 0.08, 0]} color={category === 'fog' ? '#cbd5e1' : '#ffffff'} scale={1.1} />
          <PuffCloud position={[0.38, -0.12, 0.22]} color="#e2e8f0" scale={0.75} />
        </group>
      )}

      {/* Rain / Storm */}
      {(category === 'rain' || category === 'storm') && (
        <group>
          <group ref={cloudRef} position={[0, 0.34, 0]}>
            <PuffCloud position={[0, 0, 0]} color="#64748b" scale={1.05} />
          </group>
          <group ref={rainGroupRef}>
            {rainCoords.map((p, idx) => (
              <mesh key={idx} position={p} rotation={[0, 0, -0.12]}>
                <capsuleGeometry args={[0.025, 0.11, 4, 6]} />
                <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.5} />
              </mesh>
            ))}
          </group>
          {category === 'storm' && (
            <mesh position={[0.05, -0.18, 0.25]} rotation={[0, 0, -0.2]}>
              <coneGeometry args={[0.08, 0.42, 4]} />
              <meshStandardMaterial color="#fde047" emissive="#eab308" emissiveIntensity={1.3} />
            </mesh>
          )}
        </group>
      )}

      {/* Wind Gust Leaf Stream when forecast windSpeed >= 15 km/h */}
      {isWindy && (
        <group ref={leavesRef}>
          {[
            [-0.8, 0.35, 0.35],
            [-0.2, -0.25, 0.4],
            [0.3, 0.15, 0.38],
          ].map((pos, idx) => (
            <mesh key={idx} position={pos} rotation={[0.4, 0.2, 0.6]}>
              <boxGeometry args={[0.16, 0.06, 0.02]} />
              <meshStandardMaterial color="#84cc16" />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}

export function Weather3D({ category = 'clear', windSpeed = 8, isNight = false }) {
  return (
    <div style={{ width: 96, height: 96, flexShrink: 0 }}>
      <SceneViewport
        cameraPosition={[0, 0.05, 2.7]}
        fov={40}
        interactive
        fallback={<StaticWeatherSvg category={category} />}
        style={{ width: '100%', height: '100%' }}
        ariaLabel={`3D ${category} weather visualization`}
      >
        {({ shouldAnimate }) => (
          <WeatherScene
            category={category}
            windSpeed={windSpeed}
            isNight={isNight}
            animate={shouldAnimate}
          />
        )}
      </SceneViewport>
    </div>
  );
}
