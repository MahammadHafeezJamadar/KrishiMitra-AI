'use client';
import { useState } from 'react';
import { Wallet, TrendingUp } from 'lucide-react';
import { useApp } from '../Provider';
import { Shell } from '../ui/NeoUI';
import { ProfitTrackerPage } from './ProfitTrackerPage';
import { SellStrategyPage } from './SellStrategyPage';
import { LazyEconomics3D } from '../3d/Lazy3D';

export function FarmEconomicsPage({ initialTab = 'profit' }) {
  const { t, tab: appTab } = useApp();
  const [tab, setTab] = useState(() => (appTab === 'sell' ? 'sell' : initialTab));

  return (
    <Shell section="farm-economics" badge={t('teamName')}>
      <div className="tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'profit'}
          className={`btn ${tab === 'profit' ? 'active' : ''}`}
          onClick={() => setTab('profit')}
        >
          <Wallet size={16} />
          {t('profit-tracker')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'sell'}
          className={`btn ${tab === 'sell' ? 'active' : ''}`}
          onClick={() => setTab('sell')}
        >
          <TrendingUp size={16} />
          {t('sell-strategy')}
        </button>
      </div>

      <div className="panel creambg split" style={{ alignItems: 'center', marginBottom: 16, gap: 14 }}>
        <LazyEconomics3D />
        <div className="stack" style={{ gap: 4 }}>
          <strong style={{ color: '#14532d', fontSize: 15 }}>3D Farm Investment &amp; Harvest Value Visualizer</strong>
          <small className="muted">
            Decorative exhibition scene representing Indian rupee farm capital, fresh produce baskets, and net growth tracking. Financial charts and calculations below use your entered figures only.
          </small>
        </div>
      </div>

      {tab === 'profit' ? <ProfitTrackerPage embedded /> : <SellStrategyPage embedded />}
    </Shell>
  );
}
