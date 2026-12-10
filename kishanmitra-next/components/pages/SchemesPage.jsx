'use client';
import { useEffect, useState } from 'react';
import {
  ExternalLink,
  Search,
  Bookmark,
  BookmarkCheck,
  Calculator,
  CheckCircle2,
  X,
  Landmark,
  Info,
  Sparkles,
} from 'lucide-react';
import { useApp, read, write } from '../Provider';
import { V3_SCHEMES, SCHEME_CATEGORIES, OFFICIAL_SCHEME_UPDATES } from '../../lib/v3data';
import { INDIA_STATES_AND_UTS } from '../../lib/indiaLocations';
import { formatINR } from '../../lib/tools';
import { Shell, Note, Field, Tag, EmptyState } from '../ui/NeoUI';
import { SafeImg } from '../ui/SafeImg';

export function SchemesPage({ embedded = false }) {
  const { t } = useApp();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [selectedState, setSelectedState] = useState('All');
  const [savedOnly, setSavedOnly] = useState(false);
  const [savedIds, setSavedIds] = useState([]);
  const [modalScheme, setModalScheme] = useState(null);

  // Eligibility Checker state
  const [eligLand, setEligLand] = useState('2');
  const [eligCrop, setEligCrop] = useState('Rice');
  const [eligCat, setEligCat] = useState('small');
  const [eligChecked, setEligChecked] = useState(false);

  // Verified Benefit Calculator state
  const [calcRule, setCalcRule] = useState('pmkisan'); // 'pmkisan' | 'pmfby' | 'aif'
  const [pmfbySeason, setPmfbySeason] = useState('kharif'); // 'kharif' (2%) | 'rabi' (1.5%) | 'commercial' (5%)
  const [sumInsured, setSumInsured] = useState('50000');
  const [aifLoan, setAifLoan] = useState('1000000');

  useEffect(() => {
    const saved = read('km-saved-schemes', []);
    if (Array.isArray(saved)) setSavedIds(saved);
  }, []);

  function toggleSaveScheme(id) {
    setSavedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      write('km-saved-schemes', next);
      return next;
    });
  }

  const filtered = V3_SCHEMES.filter((s) => {
    if (category !== 'all' && s.category !== category) return false;
    if (savedOnly && !savedIds.includes(s.id)) return false;
    if (eligChecked && !s.eligibleCategories.includes(eligCat)) return false;
    const text = `${s.shortName} ${t(s.fullNameKey)} ${t(s.descKey)} ${t(s.benefitKey)} ${t(s.eligKey)}`.toLowerCase();
    return text.includes(query.toLowerCase());
  });

  function computeVerifiedBenefit() {
    if (calcRule === 'pmkisan') {
      return eligCat === 'tenant'
        ? 'PM-KISAN requires landholding family records on pmkisan.gov.in.'
        : `${formatINR(6000)} / year (3 × ${formatINR(2000)} DBT installments, subject to PM-KISAN exclusion checks).`;
    }
    if (calcRule === 'pmfby') {
      const si = Math.max(0, Number(sumInsured) || 0);
      const rate = pmfbySeason === 'kharif' ? 0.02 : pmfbySeason === 'rabi' ? 0.015 : 0.05;
      const cap = si * rate;
      return `Max farmer premium share (${(rate * 100).toFixed(1)}%): ${formatINR(cap)} on Sum Insured ${formatINR(si)}.`;
    }
    const loan = Math.min(20000000, Math.max(0, Number(aifLoan) || 0));
    const annualSubvention = loan * 0.03;
    return `3% annual interest subvention on ${formatINR(loan)}: ${formatINR(annualSubvention)} / year (up to 7 years, per bank & AIF approval).`;
  }

  const body = (
    <div className="stack">
        <Note>
          {t('disclaimer')}
        </Note>

        {/* Latest Official Portal Updates + Karnataka Agricultural Hub */}
        <div className="panel yellowbg stack">
          <div className="row">
            <Landmark size={20} />
            <h3>{t('officialUpdates')}</h3>
          </div>
          <div className="grid">
            {OFFICIAL_SCHEME_UPDATES.map((u) => (
              <a
                key={u.id}
                href={u.url}
                target="_blank"
                rel="noopener noreferrer"
                className="panel creambg between"
                style={{ textDecoration: 'none', padding: 14 }}
              >
                <div>
                  <strong style={{ fontSize: 13 }}>{t(u.titleKey)}</strong>
                  <div className="muted">{u.portalName}</div>
                </div>
                <ExternalLink size={16} />
              </a>
            ))}
          </div>
          <div className="panel limebg stack" style={{ padding: 14 }}>
            <strong>{t('supportKarnatakaHub')}</strong>
            <div style={{ fontSize: 13 }}>
              Central schemes (PM-KISAN, PMFBY, KCC, Soil Health Card, PMKSY, PM-KUSUM) operate in Karnataka via Farmer FRUITS ID &amp; Raitha Samparka Kendra (RSK). Verify state-specific subsidy notices directly on official portals:
            </div>
            <div className="row" style={{ gap: 8 }}>
              <a href="https://raitamitra.karnataka.gov.in/" target="_blank" rel="noopener noreferrer" className="btn sm dark">
                Raithamitra Karnataka <ExternalLink size={13} />
              </a>
              <a href="https://fruits.karnataka.gov.in/" target="_blank" rel="noopener noreferrer" className="btn sm">
                FRUITS Karnataka ID <ExternalLink size={13} />
              </a>
            </div>
          </div>
          {selectedState !== 'All' && (
            <div className="notice creambg" style={{ fontSize: 13 }}>
              Showing verified Central / All-India schemes applicable in <strong>{selectedState}</strong>. Check your state agriculture portal for additional state top-ups.
            </div>
          )}
        </div>

        {/* Eligibility Checker + Verified Benefit Calculator */}
        <div className="split">
          <div className="panel limebg stack">
            <div className="row">
              <CheckCircle2 size={20} />
              <h3>{t('eligibilityChecker')}</h3>
            </div>
            <div className="fields">
              <Field label={t('acres')}>
                <input
                  type="number"
                  min="0.1"
                  max="1000"
                  step="any"
                  value={eligLand}
                  onChange={(e) => setEligLand(e.target.value)}
                />
              </Field>
              <Field label={t('crop')}>
                <input value={eligCrop} onChange={(e) => setEligCrop(e.target.value)} maxLength={60} />
              </Field>
              <Field label={t('stateSelect')}>
                <select value={selectedState} onChange={(e) => setSelectedState(e.target.value)}>
                  <option value="All">{t('all')}</option>
                  {INDIA_STATES_AND_UTS.map((st) => (
                    <option key={st.name} value={st.name}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t('farmerCategory')}>
                <select value={eligCat} onChange={(e) => setEligCat(e.target.value)}>
                  <option value="marginal">{t('catMarginal')}</option>
                  <option value="small">{t('catSmall')}</option>
                  <option value="medium">{t('catMedium')}</option>
                  <option value="tenant">{t('catTenant')}</option>
                </select>
              </Field>
            </div>
            <div className="row">
              <button
                type="button"
                className="btn dark sm"
                onClick={() => setEligChecked(true)}
              >
                <Sparkles size={14} />
                {t('checkEligibility')}
              </button>
              {eligChecked && (
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => setEligChecked(false)}
                >
                  {t('reset')}
                </button>
              )}
            </div>
          </div>

          {/* Verified Benefit Calculator */}
          <div className="panel bluebg stack">
            <div className="row">
              <Calculator size={20} />
              <h3>{t('benefitCalculator')}</h3>
            </div>
            <div className="fields">
              <Field label={t('govt-schemes')}>
                <select value={calcRule} onChange={(e) => setCalcRule(e.target.value)}>
                  <option value="pmkisan">PM-KISAN (₹6,000/yr)</option>
                  <option value="pmfby">PMFBY (2% / 1.5% / 5% Premium Cap)</option>
                  <option value="aif">AIF (3% Interest Subvention)</option>
                </select>
              </Field>

              {calcRule === 'pmfby' && (
                <>
                  <Field label={t('season')}>
                    <select value={pmfbySeason} onChange={(e) => setPmfbySeason(e.target.value)}>
                      <option value="kharif">{t('seasonKharif')} (2%)</option>
                      <option value="rabi">{t('seasonRabi')} (1.5%)</option>
                      <option value="commercial">Commercial / Horticulture (5%)</option>
                    </select>
                  </Field>
                  <Field label={t('sumInsured')}>
                    <input
                      type="number"
                      min="1000"
                      value={sumInsured}
                      onChange={(e) => setSumInsured(e.target.value)}
                    />
                  </Field>
                </>
              )}

              {calcRule === 'aif' && (
                <Field label={t('loanAmount')}>
                  <input
                    type="number"
                    min="10000"
                    max="20000000"
                    value={aifLoan}
                    onChange={(e) => setAifLoan(e.target.value)}
                  />
                </Field>
              )}
            </div>
            <div className="panel creambg" style={{ padding: 14 }}>
              <div className="muted">{t('estimatedBenefit')}</div>
              <strong>{computeVerifiedBenefit()}</strong>
            </div>
          </div>
        </div>

        {/* Search, Category & Saved Filters */}
        <div className="panel stack">
          <div className="tabs" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`btn sm ${category === 'all' && !savedOnly ? 'active' : ''}`}
              onClick={() => {
                setCategory('all');
                setSavedOnly(false);
              }}
            >
              {t('all')} ({V3_SCHEMES.length})
            </button>
            {SCHEME_CATEGORIES.map((cat) => (
              <button
                type="button"
                key={cat}
                className={`btn sm ${category === cat ? 'active' : ''}`}
                onClick={() => {
                  setCategory(cat);
                  setSavedOnly(false);
                }}
              >
                {t(cat)}
              </button>
            ))}
            <button
              type="button"
              className={`btn sm ${savedOnly ? 'pink' : ''}`}
              onClick={() => setSavedOnly((v) => !v)}
            >
              <BookmarkCheck size={14} />
              {t('savedSchemes')} ({savedIds.length})
            </button>
          </div>

          <Field label={t('search')}>
            <div className="row" style={{ flexWrap: 'nowrap' }}>
              <Search size={16} />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="PM-KISAN, e-NAM, Drip, Solar, Soil..."
              />
            </div>
          </Field>
        </div>

        {/* 2-3 Column Scheme Cards Grid */}
        {filtered.length === 0 ? (
          <EmptyState icon={<Landmark size={32} />} message={t('empty')} />
        ) : (
          <div className="grid">
            {filtered.map((s) => {
              const isSaved = savedIds.includes(s.id);
              return (
                <article key={s.id} className="panel stack clip-reveal" style={{ padding: 16 }}>
                  <SafeImg
                    src={s.image}
                    alt={t(s.fullNameKey)}
                    className="card-media"
                  />

                  <div className="between">
                    <Tag className="limebg">{t(s.category)}</Tag>
                    <small className="muted">
                      {t('lastVerified')}: {s.verifiedDate}
                    </small>
                  </div>

                  <h3>{t(s.fullNameKey)}</h3>
                  <p className="muted">{t(s.descKey)}</p>

                  <div className="panel creambg" style={{ padding: 10, fontSize: 13 }}>
                    <strong>{t('benefits')}:</strong> {t(s.benefitKey)}
                  </div>

                  <div style={{ fontSize: 12 }}>
                    <strong>{t('eligibility')}:</strong>{' '}
                    <span className="muted">{t(s.eligKey)}</span>
                  </div>
                  <div style={{ fontSize: 12 }}>
                    <strong>{t('documentsReq')}:</strong>{' '}
                    <span className="muted">{t(s.docsKey)}</span>
                  </div>

                  <div className="ctas" style={{ marginTop: 'auto' }}>
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn sm dark"
                    >
                      {t('applyNow')}
                      <ExternalLink size={13} />
                    </a>
                    <button
                      type="button"
                      className="btn sm yellow"
                      onClick={() => setModalScheme(s)}
                    >
                      <Info size={13} />
                      {t('schemeDetails')}
                    </button>
                    <button
                      type="button"
                      className={`btn sm ${isSaved ? 'pink' : ''}`}
                      onClick={() => toggleSaveScheme(s.id)}
                      aria-label={t('saveScheme')}
                    >
                      {isSaved ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Scheme Details Modal */}
        {modalScheme && (
          <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={t(modalScheme.fullNameKey)}
            onClick={() => setModalScheme(null)}
          >
            <div className="modal-card stack" onClick={(e) => e.stopPropagation()}>
              <div className="between">
                <Tag className="limebg">{t(modalScheme.category)}</Tag>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => setModalScheme(null)}
                  aria-label={t('close')}
                >
                  <X size={16} />
                </button>
              </div>
              <SafeImg
                src={modalScheme.image}
                alt={t(modalScheme.fullNameKey)}
                className="card-media"
              />
              <h2>{t(modalScheme.fullNameKey)}</h2>
              <p>{t(modalScheme.descKey)}</p>
              <div>
                <strong>{t('benefits')}</strong>
                <p className="muted">{t(modalScheme.benefitKey)}</p>
              </div>
              <div>
                <strong>{t('eligibility')}</strong>
                <p className="muted">{t(modalScheme.eligKey)}</p>
              </div>
              <div>
                <strong>{t('documentsReq')}</strong>
                <p className="muted">{t(modalScheme.docsKey)}</p>
              </div>
              <div>
                <strong>{t('applicationProcedure')}</strong>
                <p className="muted">{t(modalScheme.procKey)}</p>
              </div>
              <div className="between">
                <small className="muted">
                  {t('lastVerified')}: {modalScheme.verifiedDate}
                </small>
                <a
                  href={modalScheme.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn dark"
                >
                  {t('officialWebsite')}
                  <ExternalLink size={15} />
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
  );

  return embedded ? (
    body
  ) : (
    <Shell section="govt-schemes" badge={`${V3_SCHEMES.length} SCHEMES · VERIFIED PORTALS`}>
      {body}
    </Shell>
  );
}
