'use client';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { useApp } from '../components/Provider';

export default function ErrorPage({ reset }) {
  const { t } = useApp();
  return (
    <section className="shell pagebody">
      <div className="panel pinkbg stack">
        <div className="row">
          <AlertTriangle size={28} />
          <h2>{t('unexpectedError')}</h2>
        </div>
        <div>
          <button className="btn dark" onClick={reset}>
            <RotateCcw size={16} />
            {t('retry')}
          </button>
        </div>
      </div>
    </section>
  );
}
