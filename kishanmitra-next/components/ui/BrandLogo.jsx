'use client';
import { useEffect, useState } from 'react';

/**
 * Renders the official KrishiMitra AI Concept No. 1 logo variants
 * directly from /public/branding without altering colors or proportions.
 */
export function BrandLogo({
  variant = 'full', // 'full' | 'icon' | 'dark' | 'wordmark'
  size = 'md',      // 'sm' | 'md' | 'lg' | 'xl'
  className = '',
  alt = 'KrishiMitra AI — Team AGRONEXUS',
}) {
  const srcMap = {
    icon: '/branding/logo-icon.png',
    dark: '/branding/logo-on-dark.png',
    wordmark: '/branding/logo-wordmark.png',
    full: '/branding/logo-transparent.png',
  };
  const heightMap = {
    sm: variant === 'icon' ? 32 : 34,
    md: variant === 'icon' ? 40 : 44,
    lg: variant === 'icon' ? 56 : 64,
    xl: variant === 'icon' ? 84 : 96,
  };

  return (
    <img
      src={srcMap[variant] || srcMap.full}
      alt={alt}
      className={`brand-logo brand-logo--${variant} brand-logo--${size} ${className}`.trim()}
      style={{
        height: heightMap[size] || 44,
        width: variant === 'icon' ? heightMap[size] || 44 : 'auto',
        objectFit: 'contain',
        display: 'block',
      }}
      decoding="async"
    />
  );
}

/**
 * Lightweight animated entrance splash screen on initial load (~450ms fade,
 * never blocking user interaction or delaying startup).
 */
export function BrandSplash() {
  const [phase, setPhase] = useState('visible'); // 'visible' | 'fading' | 'done'

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPhase('done');
      return;
    }
    try {
      if (sessionStorage.getItem('km-splash-shown') === '1') {
        setPhase('done');
        return;
      }
      sessionStorage.setItem('km-splash-shown', '1');
    } catch {
      // ignore storage errors
    }
    const t1 = setTimeout(() => setPhase('fading'), 380);
    const t2 = setTimeout(() => setPhase('done'), 720);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  if (phase === 'done') return null;

  return (
    <div
      className={`brand-splash ${phase === 'fading' ? 'is-fading' : ''}`}
      role="status"
      aria-label="Loading KrishiMitra AI"
    >
      <div className="brand-splash-inner">
        <BrandLogo variant="full" size="xl" />
        <div className="brand-splash-tag">TEAM AGRONEXUS · APNI FASAL KI RAKSHA KARO</div>
      </div>
    </div>
  );
}
