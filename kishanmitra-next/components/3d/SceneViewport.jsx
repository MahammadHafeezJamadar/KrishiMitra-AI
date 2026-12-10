'use client';
import React, { Component, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';

class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch() {
    // Gracefully fall back to lightweight static SVG without crashing page
  }
  render() {
    if (this.state.hasError) {
      return this.props.fallback || null;
    }
    return this.props.children;
  }
}

function detectWebGLSupport() {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

/**
 * Shared performance-aware R3F Canvas container:
 * - Auto-pauses rendering (`frameloop="demand"`) when scrolled offscreen or browser tab is hidden.
 * - Caps DPR [1, 1.5] for budget Android phones and omits expensive shadow maps.
 * - Respects prefers-reduced-motion.
 * - Provides automatic OrbitControls rotation resume after user drag interaction.
 */
export function SceneViewport({
  children,
  fallback,
  cameraPosition = [0, 0.25, 3.2],
  fov = 38,
  interactive = true,
  minPolarAngle = 0.35,
  maxPolarAngle = Math.PI - 0.35,
  className = '',
  style = {},
  ariaLabel = 'Interactive 3D view',
}) {
  const hostRef = useRef(null);
  const controlsRef = useRef(null);
  const [webglOk, setWebglOk] = useState(null);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isInteracting, setIsInteracting] = useState(false);

  useEffect(() => {
    setWebglOk(detectWebGLSupport());

    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (mq) {
      setReducedMotion(mq.matches);
      const onMq = (e) => setReducedMotion(e.matches);
      mq.addEventListener?.('change', onMq);
      return () => mq.removeEventListener?.('change', onMq);
    }
  }, []);

  useEffect(() => {
    const onVis = () => setTabVisible(document.visibilityState !== 'hidden');
    onVis();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setInView(entry.isIntersecting);
        }
      },
      { threshold: 0.05 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const shouldAnimate = Boolean(webglOk && inView && tabVisible && !reducedMotion);

  if (webglOk === false) {
    return (
      <div ref={hostRef} className={className} style={style} role="img" aria-label={ariaLabel}>
        {fallback}
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      className={className}
      style={{
        position: 'relative',
        background: 'transparent',
        touchAction: interactive ? 'pan-y' : 'auto',
        ...style,
      }}
      role="img"
      aria-label={ariaLabel}
    >
      <WebGLErrorBoundary fallback={fallback}>
        {webglOk === null ? (
          fallback
        ) : (
          <Canvas
            dpr={[1, 1.5]}
            frameloop={shouldAnimate || isInteracting ? 'always' : 'demand'}
            camera={{ position: cameraPosition, fov, near: 0.1, far: 40 }}
            gl={{
              alpha: true,
              antialias: true,
              powerPreference: 'high-performance',
            }}
            style={{ width: '100%', height: '100%', background: 'transparent', display: 'block' }}
          >
            <ambientLight intensity={0.78} />
            <directionalLight position={[3.2, 4.5, 3.8]} intensity={1.45} color="#fffef5" />
            <directionalLight position={[-3.0, -1.5, -2.5]} intensity={0.55} color="#bef264" />
            <hemisphereLight args={['#f8fafc', '#14532d', 0.45]} />

            {typeof children === 'function'
              ? children({ shouldAnimate: shouldAnimate && !isInteracting, reducedMotion, inView, tabVisible })
              : children}

            {interactive && (
              <OrbitControls
                ref={controlsRef}
                enableZoom={false}
                enablePan={false}
                enableDamping
                dampingFactor={0.07}
                rotateSpeed={0.8}
                minPolarAngle={minPolarAngle}
                maxPolarAngle={maxPolarAngle}
                onStart={() => setIsInteracting(true)}
                onEnd={() => setIsInteracting(false)}
              />
            )}
          </Canvas>
        )}
      </WebGLErrorBoundary>
    </div>
  );
}
