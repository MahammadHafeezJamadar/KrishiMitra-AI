'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { WifiOff, CheckCircle2, AlertTriangle, Home, CalendarDays, Cpu, Wallet, ScanLine } from 'lucide-react';
import { useApp } from '../../components/Provider';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { checkOfflineModelsStatus } from '../../lib/offlineModel';

export default function OfflinePage() {
  const { t } = useApp();
  const [aiStatus, setAiStatus] = useState({ ready: false, totalBytes: 0 });

  useEffect(() => {
    checkOfflineModelsStatus().then(setAiStatus).catch(() => {});
  }, []);

  return (
    <main className="shell pagebody" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <div className="panel stack" style={{ maxWidth: 780, margin: '0 auto' }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <BrandLogo variant="full" size="sm" />
          <span className="tag pinkbg row" style={{ gap: 6 }}>
            <WifiOff size={14} />
            PWA Offline Shell
          </span>
        </div>

        <h1 style={{ margin: 0, color: '#14532D' }}>{t('offlinePageTitle')}</h1>

        <div className="notice limebg">
          <CheckCircle2 size={20} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>{t('offlineAvailableList')}</div>
        </div>

        <div className={`notice ${aiStatus.ready ? 'limebg' : 'pinkbg'}`}>
          {aiStatus.ready ? (
            <CheckCircle2 size={20} style={{ flexShrink: 0, marginTop: 2 }} />
          ) : (
            <AlertTriangle size={20} style={{ flexShrink: 0, marginTop: 2 }} />
          )}
          <div>
            {aiStatus.ready ? (
              <>
                <strong>Offline AI Dual-Model Ready (Browser WASM):</strong> Leaf Validator + Experimental Disease Detector V1 ({(aiStatus.totalBytes / 1048576).toFixed(1)} MB, SHA-256 verified) can screen leaves offline in AI Detect. Grad-CAM &amp; chemical prescriptions remain disabled offline.
              </>
            ) : (
              t('offlineUnavailableList')
            )}
          </div>
        </div>

        <div className="ctas">
          <Link href="/" className="btn dark">
            <Home size={16} />
            {t('home')}
          </Link>
          <Link href="/detect" className="btn sky">
            <ScanLine size={16} />
            {t('detect')}
          </Link>
          <Link href="/decision" className="btn lime">
            <Cpu size={16} />
            {t('decision')}
          </Link>
          <Link href="/crop-calendar" className="btn yellow">
            <CalendarDays size={16} />
            {t('crop-calendar')}
          </Link>
          <Link href="/farm-economics" className="btn">
            <Wallet size={16} />
            {t('farm-economics')}
          </Link>
        </div>
      </div>
    </main>
  );
}
