'use client';
import Link from 'next/link';
import { ArrowLeft, Compass } from 'lucide-react';
import { useApp } from '../components/Provider';

export default function NotFound() {
  const { t } = useApp();
  return (
    <section className="shell pagebody">
      <div className="panel yellowbg stack">
        <div className="row">
          <Compass size={32} />
          <h1>404 — {t('notFoundTitle')}</h1>
        </div>
        <p className="muted">KishanMitra
           AI</p>
        <div>
          <Link className="btn dark" href="/">
            <ArrowLeft size={16} />
            {t('backHome')}
          </Link>
        </div>
      </div>
    </section>
  );
}
