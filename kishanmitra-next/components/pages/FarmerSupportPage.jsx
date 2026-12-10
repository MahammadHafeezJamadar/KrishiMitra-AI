'use client';
import { useState } from 'react';
import { Landmark, LifeBuoy } from 'lucide-react';
import { useApp } from '../Provider';
import { Shell } from '../ui/NeoUI';
import { SchemesPage } from './SchemesPage';
import { ExpertsPage } from './ExpertsPage';

export function FarmerSupportPage({ initialTab = 'schemes' }) {
  const { t } = useApp();
  const [tab, setTab] = useState(initialTab);

  return (
    <Shell section="farmer-support" badge={t('teamName')}>
      <div className="tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'schemes'}
          className={`btn ${tab === 'schemes' ? 'active' : ''}`}
          onClick={() => setTab('schemes')}
        >
          <Landmark size={16} />
          {t('govt-schemes')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'assistance'}
          className={`btn ${tab === 'assistance' ? 'active' : ''}`}
          onClick={() => setTab('assistance')}
        >
          <LifeBuoy size={16} />
          {t('experts')}
        </button>
      </div>

      {tab === 'schemes' ? <SchemesPage embedded /> : <ExpertsPage embedded />}
    </Shell>
  );
}
