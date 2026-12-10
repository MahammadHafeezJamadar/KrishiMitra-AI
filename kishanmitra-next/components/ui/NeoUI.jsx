'use client';
import { AlertTriangle, Info, RotateCcw } from 'lucide-react';
import { useApp } from '../Provider';
import { db } from '../../lib/i18n';

export function Tag({ children, className = '' }) {
  return <span className={`tag ${className}`.trim()}>{children}</span>;
}

export function Note({ children, tone = '' }) {
  const { t } = useApp();
  return (
    <div className={`notice ${tone}`.trim()}>
      <Info size={18} style={{ flexShrink: 0, marginTop: 2 }} />
      <div>{children ?? t('disclaimer')}</div>
    </div>
  );
}

export function ErrorCard({ message, onRetry }) {
  const { t } = useApp();
  if (!message) return null;
  return (
    <div className="notice pinkbg" role="alert">
      <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
      <div className="stack" style={{ gap: 8, width: '100%' }}>
        <strong>{message}</strong>
        {onRetry && (
          <div>
            <button type="button" className="btn sm dark" onClick={onRetry}>
              <RotateCcw size={14} />
              {t('retry')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function Field({ label, children, required = false }) {
  return (
    <label className="field">
      <span>
        {label}
        {required ? ' *' : ''}
      </span>
      {children}
    </label>
  );
}

export function SampleSelect(props) {
  const { t } = useApp();
  return (
    <select {...props}>
      <option value="">{t('select')}</option>
      {db.map((d) => (
        <option key={d} value={d}>
          {t(`dis_${d}_name`)} ({d}.jpg)
        </option>
      ))}
    </select>
  );
}

export function EmptyState({ icon, message, action }) {
  return (
    <div className="panel creambg stack" style={{ textAlign: 'center', placeItems: 'center' }}>
      {icon}
      <p className="muted">{message}</p>
      {action}
    </div>
  );
}

export function SkeletonCard({ lines = 3 }) {
  return (
    <div className="panel stack" aria-busy="true">
      {Array.from({ length: lines }).map((_, idx) => (
        <div
          key={idx}
          className="skeleton"
          style={{ height: idx === 0 ? 28 : 16, width: idx === lines - 1 ? '65%' : '100%' }}
        />
      ))}
    </div>
  );
}

export function Shell({ section, badge, children }) {
  const { t } = useApp();
  return (
    <>
      <section className="pagehead">
        <div className="shell">
          <Tag className="yellowbg">{badge || t('demo')}</Tag>
          <h1>{t(section)}</h1>
          <p>
            {t('toolkit')} / {t(section)}
          </p>
        </div>
      </section>
      <div className="shell pagebody">{children}</div>
    </>
  );
}
