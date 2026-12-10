'use client';
import dynamic from 'next/dynamic';
import { StaticLeafSvg } from './HeroLeaf3D';
import { StaticFarmSvg } from './MiniatureFarm3D';
import { StaticWeatherSvg } from './Weather3D';
import { StaticGrowthSvg } from './CropGrowth3D';
import { StaticCommoditySvg } from './MandiCommodity3D';
import { StaticMascotSvg } from './AiMascot3D';
import { StaticEconomicsSvg } from './Economics3D';

export const LazyHeroLeaf3D = dynamic(() => import('./HeroLeaf3D').then((m) => m.HeroLeaf3D), {
  ssr: false,
  loading: () => <StaticLeafSvg size={96} />,
});

export const LazyDetectScanner3D = dynamic(
  () => import('./DetectScanner3D').then((m) => m.DetectScanner3D),
  {
    ssr: false,
    loading: () => (
      <div className="panel creambg" style={{ padding: '10px 12px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ width: 92, height: 92 }}><StaticLeafSvg size={82} /></div>
        <small className="muted">Loading 3D Botanical Leaf Visualizer...</small>
      </div>
    ),
  }
);

export const LazyMiniatureFarm3D = dynamic(
  () => import('./MiniatureFarm3D').then((m) => m.MiniatureFarm3D),
  {
    ssr: false,
    loading: () => (
      <div className="panel creambg" style={{ padding: 14 }}>
        <StaticFarmSvg />
      </div>
    ),
  }
);

export const LazyWeather3D = dynamic(() => import('./Weather3D').then((m) => m.Weather3D), {
  ssr: false,
  loading: () => (
    <div style={{ width: 96, height: 96 }}>
      <StaticWeatherSvg />
    </div>
  ),
});

export const LazyCropGrowth3D = dynamic(
  () => import('./CropGrowth3D').then((m) => m.CropGrowth3D),
  {
    ssr: false,
    loading: () => (
      <div style={{ width: '100%', height: 185, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <StaticGrowthSvg />
      </div>
    ),
  }
);

export const LazyMandiCommodity3D = dynamic(
  () => import('./MandiCommodity3D').then((m) => m.MandiCommodity3D),
  {
    ssr: false,
    loading: () => (
      <div style={{ width: 92, height: 92 }}>
        <StaticCommoditySvg />
      </div>
    ),
  }
);

export const LazyAiMascot3D = dynamic(() => import('./AiMascot3D').then((m) => m.AiMascot3D), {
  ssr: false,
  loading: () => (
    <div style={{ width: 72, height: 72 }}>
      <StaticMascotSvg />
    </div>
  ),
});

export const LazyEconomics3D = dynamic(
  () => import('./Economics3D').then((m) => m.Economics3D),
  {
    ssr: false,
    loading: () => (
      <div style={{ width: '100%', height: 150, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <StaticEconomicsSvg />
      </div>
    ),
  }
);
