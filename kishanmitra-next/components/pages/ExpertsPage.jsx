'use client';
import { useEffect, useMemo, useState } from 'react';
import {
  PhoneCall,
  ExternalLink,
  Download,
  Trash2,
  CheckCircle2,
  LifeBuoy,
  AlertTriangle,
  HelpCircle,
  ChevronDown,
  Mail,
  MapPin,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useApp, read, write } from '../Provider';
import { apiConfig, fetchVerifiedExperts } from '../../lib/api';
import { VERIFIED_EXPERT_INSTITUTIONS } from '../../lib/verifiedExperts';
import { Shell, Note, Field, Tag, ErrorCard, EmptyState } from '../ui/NeoUI';
import { VoiceControls, VoiceInputButton } from '../ui/VoiceControls';

const SUPPORT_FAQS = [
  {
    q: 'Why does AI Detect withhold treatment when confidence is low or crop mismatches?',
    a: 'KrishiMitra AI treats Disease Detector V1 as experimental until independent field validation completes. When a scan has low confidence or does not match the selected crop, withholding chemical recommendations prevents harmful wrong sprays.',
  },
  {
    q: 'How do farmers in Bagalkot & Karnataka contact official agronomists?',
    a: 'Use the verified Bagalkot KVK (08354-223543 / +91-9448495347), UAS Dharwad Extension (+91-836-2214420), Karnataka State Agriculture Helpline (1800-425-3553), hobli Raitha Samparka Kendras (RSK), or the toll-free Kisan Call Centre (1800-180-1551).',
  },
  {
    q: 'How soon should weather-related crop damage be reported for PMFBY?',
    a: 'Under Pradhan Mantri Fasal Bima Yojana (PMFBY) guidelines, localized calamity losses should generally be reported within 72 hours via the Krishi Rakshak helpline (14447), bank branch, or PMFBY portal.',
  },
  {
    q: 'When should I test my soil instead of guessing fertilizer doses?',
    a: 'Before basal application or whenever stunted growth appears across multiple rows. Collect a composite 0-15 cm zig-zag topsoil sample for a government Soil Health Card laboratory test.',
  },
];

export function ExpertsPage({ embedded = false }) {
  const { t, latestScan, profile } = useApp();
  const [verifiedApiExperts, setVerifiedApiExperts] = useState([]);
  const [districtFilter, setDistrictFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Consultation Packet Builder
  const [farmerName, setFarmerName] = useState(profile.name || '');
  const [crop, setCrop] = useState(latestScan?.cropName || '');
  const [location, setLocation] = useState(profile.location || 'Bagalkot, Karnataka');
  const [problem, setProblem] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);
  const [drafts, setDrafts] = useState([]);
  const [err, setErr] = useState('');

  useEffect(() => {
    setDrafts(read('km-support-packets', []));
    if (apiConfig.hasExpertsApi) {
      fetchVerifiedExperts().then((res) => {
        if (res.ok) setVerifiedApiExperts(res.experts);
      });
    }
  }, []);

  const districts = useMemo(
    () => ['All', 'Bagalkot', 'Belagavi', 'Vijayapura', 'Dharwad', 'Gadag', 'Koppal', 'Bengaluru', 'All India'],
    []
  );

  const filteredInstitutions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return VERIFIED_EXPERT_INSTITUTIONS.filter((inst) => {
      if (districtFilter !== 'All' && !inst.district.toLowerCase().includes(districtFilter.toLowerCase())) {
        return false;
      }
      if (!q) return true;
      const haystack = `${inst.name} ${inst.district} ${inst.specializations.join(' ')} ${inst.cropsSupported.join(' ')}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [districtFilter, searchQuery]);

  function buildPacketText(item) {
    return [
      'KRISHIMITRA AI (TEAM AGRONEXUS, BEC BAGALKOT) — AGRICULTURAL CONSULTATION REPORT',
      `Created: ${new Date(item.createdAt).toLocaleString()}`,
      `${t('farmerName')}: ${item.farmerName}`,
      `${t('location')}: ${item.location || '—'}`,
      `${t('crop')}: ${item.crop}`,
      `Reported Field Symptoms / Question: ${item.problem}`,
      item.scanSummary
        ? `Attached AI Screen (STRICTLY EXPERIMENTAL V1 — NOT CONFIRMED DIAGNOSIS): ${item.scanSummary}`
        : 'No experimental scan attached.',
      '------------------------------------------------------------',
      'Bagalkot KVK: 08354-223543 / +91-9448495347 (kvk.bagalkot@icar.gov.in)',
      'Karnataka Agriculture Helpline: 1800-425-3553 | Kisan Call Centre: 1800-180-1551',
    ].join('\n');
  }

  function handleSaveAndPrepare(e) {
    e.preventDefault();
    setErr('');
    if (!farmerName.trim() || !crop.trim() || !problem.trim()) {
      setErr(t('fillAllRequired'));
      return;
    }
    if (!consentChecked) {
      setErr('Please confirm sharing consent before generating/saving your consultation summary packet.');
      return;
    }
    const scanSummary = latestScan
      ? `${latestScan.cropName} — ${latestScan.rawLabel || latestScan.diseaseKey} (${
          latestScan.confidence !== null ? `${latestScan.confidence}%` : 'N/A'
        }) [Experimental V1]`
      : '';
    const item = {
      id: `pkt-${Date.now()}`,
      farmerName: farmerName.trim(),
      crop: crop.trim(),
      location: location.trim(),
      problem: problem.trim(),
      scanSummary,
      createdAt: new Date().toISOString(),
    };
    const next = [item, ...drafts].slice(0, 20);
    setDrafts(next);
    write('km-support-packets', next);
    setProblem('');
  }

  function downloadPacket(item) {
    const blob = new Blob([buildPacketText(item)], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `krishimitra-consultation-${item.crop.toLowerCase().replace(/\s+/g, '-')}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const body = (
    <div className="stack">
      {/* Toll-Free Helplines */}
      <div className="grid-2">
        <div className="panel limebg between">
          <div className="stack" style={{ gap: 6 }}>
            <div className="row">
              <PhoneCall size={22} />
              <h3 style={{ margin: 0 }}>{t('kccInfoTitle')}</h3>
            </div>
            <p style={{ margin: 0 }}>{t('kccInfoBody')}</p>
          </div>
          <a href="tel:18001801551" className="btn dark">
            <PhoneCall size={16} />
            1800-180-1551
          </a>
        </div>

        <div className="panel yellowbg between">
          <div className="stack" style={{ gap: 6 }}>
            <div className="row">
              <PhoneCall size={22} />
              <h3 style={{ margin: 0 }}>Karnataka Agriculture &amp; Bagalkot KVK</h3>
            </div>
            <p style={{ margin: 0 }}>
              State Helpline: <strong>1800-425-3553</strong> · ICAR–KVK Bagalkot: <strong>08354-223543</strong>
            </p>
          </div>
          <a href="tel:+919448495347" className="btn dark">
            <PhoneCall size={16} />
            +91-9448495347
          </a>
        </div>
      </div>

      {/* Verified Agricultural Extension & KVK Directory */}
      <div className="panel stack">
        <div className="between">
          <div className="row">
            <LifeBuoy size={20} />
            <h3 style={{ margin: 0 }}>{t('verifiedSupportOrgs')}</h3>
          </div>
          <Tag className="limebg">Verified Institutions · No Fake Experts</Tag>
        </div>

        <div className="fields">
          <Field label="Search Crop, Specialization or District">
            <div className="row" style={{ flexWrap: 'nowrap' }}>
              <Search size={15} />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="e.g. Bagalkot, Maize, Soil, Pest, Rice, UASD..."
              />
            </div>
          </Field>
          <Field label={t('district')}>
            <select value={districtFilter} onChange={(e) => setDistrictFilter(e.target.value)}>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d === 'All' ? t('all') : d}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="grid-2">
          {filteredInstitutions.map((inst) => (
            <div key={inst.id} className="panel creambg stack" style={{ padding: 16, gap: 8 }}>
              <div className="between">
                <Tag className="skybg">{inst.district}</Tag>
                <small className="muted">Verified: {inst.verifiedDate}</small>
              </div>
              <strong style={{ color: '#14532D', fontSize: 16 }}>{inst.name}</strong>
              <div className="muted" style={{ fontSize: 13 }}>{inst.parentOrg}</div>
              <div className="row muted" style={{ fontSize: 13 }}>
                <MapPin size={14} />
                <span>{inst.location}</span>
              </div>
              <div style={{ fontSize: 13 }}>
                <strong>Specialization:</strong> {inst.specializations.join(' · ')}
              </div>
              <div style={{ fontSize: 13 }}>
                <strong>Crops:</strong> {inst.cropsSupported.join(', ')} · <strong>Method:</strong> {inst.consultationMethod}
              </div>

              <div className="row" style={{ gap: 8, marginTop: 'auto', paddingTop: 6 }}>
                {inst.phone && (
                  <a href={`tel:${inst.phone.replace(/[^+\d]/g, '')}`} className="btn sm lime">
                    <PhoneCall size={13} />
                    {inst.phone}
                  </a>
                )}
                {inst.mobile && (
                  <a href={`tel:${inst.mobile.replace(/[^+\d]/g, '')}`} className="btn sm yellow">
                    <PhoneCall size={13} />
                    {inst.mobile}
                  </a>
                )}
                {inst.email && (
                  <a href={`mailto:${inst.email}`} className="btn sm">
                    <Mail size={13} />
                    {inst.email}
                  </a>
                )}
                <a
                  href={inst.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn sm dark"
                >
                  {t('officialWebsite')}
                  <ExternalLink size={13} />
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Live Appointment Booking Status + Consultation Request Packet Builder */}
      <div className="split">
        <div className="panel stack">
          <h3>Live Appointment Booking Status</h3>
          {!apiConfig.hasExpertsApi || verifiedApiExperts.length === 0 ? (
            <Note tone="pinkbg">
              Online slot booking requires an authorized appointment backend (`NEXT_PUBLIC_EXPERTS_API_URL`). Fictional expert profiles and simulated appointments are strictly disabled — please use the official KVK phone/email directory above or prepare a consultation packet alongside.
            </Note>
          ) : (
            <div className="stack">
              {verifiedApiExperts.map((ex, idx) => (
                <div key={ex.id || idx} className="panel creambg">
                  <strong>{ex.name}</strong>
                  <div className="muted">{ex.specialization}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <form className="panel yellowbg stack" onSubmit={handleSaveAndPrepare} noValidate>
          <h3>{t('exportForExpert')}</h3>
          <div className="fields">
            <Field label={t('farmerName')} required>
              <input value={farmerName} onChange={(e) => setFarmerName(e.target.value)} maxLength={80} />
            </Field>
            <Field label={t('crop')} required>
              <input value={crop} onChange={(e) => setCrop(e.target.value)} maxLength={60} />
            </Field>
          </div>
          <Field label={t('location')}>
            <input value={location} onChange={(e) => setLocation(e.target.value)} maxLength={100} />
          </Field>
          <Field label={t('notes')} required>
            <textarea value={problem} onChange={(e) => setProblem(e.target.value)} maxLength={500} placeholder="Describe yellowing, spots, wilting, days since sowing..." />
          </Field>

          {latestScan && (
            <div className="notice limebg">
              <CheckCircle2 size={16} />
              <span>
                Will attach Experimental V1 scan note: {latestScan.cropName} — {latestScan.rawLabel || latestScan.diseaseKey} (unconfirmed).
              </span>
            </div>
          )}

          <label className="row" style={{ gap: 8, cursor: 'pointer', fontSize: 13 }}>
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              style={{ width: 20, height: 20, accentColor: '#14532D' }}
            />
            <span>
              <ShieldCheck size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              I confirm preparing this crop health summary locally for sharing with an official KVK / RSK officer when I choose to contact them.
            </span>
          </label>

          <ErrorCard message={err} />

          <div className="stack" style={{ gap: 10 }}>
            <VoiceInputButton onTranscript={(txt) => setProblem((p) => (p ? `${p} ${txt}` : txt))} />
            <div>
              <button type="submit" className="btn dark">
                <CheckCircle2 size={15} />
                {t('save')} Consultation Packet
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* When to Contact an Agronomist Immediately */}
      <div className="panel pinkbg stack">
        <div className="row">
          <AlertTriangle size={20} />
          <h3 style={{ margin: 0 }}>{t('supportWhenContactExpert')}</h3>
        </div>
        <div className="fields">
          <div>• Sudden leaf wilting, stem oozing, or mosaic virus spread across &gt;15% of plants.</div>
          <div>• Uncertain AI Detect result or crop mismatch where symptoms keep worsening.</div>
          <div>• Unsure pesticide tank-mix compatibility or pre-harvest waiting interval (PHI).</div>
          <div>• Hailstorm/flood damage within 72 hours (intimate crop insurance officer &amp; RSK immediately).</div>
        </div>
      </div>

      {/* Saved Consultation Packets */}
      <div className="panel stack">
        <h3>{t('savedLocalRequests')}</h3>
        {drafts.length === 0 ? (
          <EmptyState icon={<LifeBuoy size={28} />} message={t('empty')} />
        ) : (
          <div className="grid-2">
            {drafts.map((item) => (
              <div key={item.id} className="panel creambg stack">
                <div className="between">
                  <Tag className="limebg">{item.crop}</Tag>
                  <small className="muted">{new Date(item.createdAt).toLocaleDateString()}</small>
                </div>
                <strong>{item.farmerName} ({item.location})</strong>
                <p>{item.problem}</p>
                {item.scanSummary && <small className="muted">{item.scanSummary}</small>}
                <div className="row" style={{ gap: 8 }}>
                  <button type="button" className="btn sm dark" onClick={() => downloadPacket(item)}>
                    <Download size={14} />
                    {t('downloadReport')}
                  </button>
                  <a
                    href={`mailto:kvk.bagalkot@icar.gov.in?subject=${encodeURIComponent(
                      `KrishiMitra Farmer Query — ${item.crop} (${item.location})`
                    )}&body=${encodeURIComponent(buildPacketText(item))}`}
                    className="btn sm sky"
                  >
                    <Mail size={14} />
                    Email Bagalkot KVK
                  </a>
                  <button
                    type="button"
                    className="btn sm pink"
                    onClick={() => {
                      const next = drafts.filter((x) => x.id !== item.id);
                      setDrafts(next);
                      write('km-support-packets', next);
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Expandable Farmer Support FAQs */}
      <div className="panel stack">
        <div className="row">
          <HelpCircle size={20} />
          <h3 style={{ margin: 0 }}>{t('supportFaqTitle')}</h3>
        </div>
        <div className="stack" style={{ gap: 10 }}>
          {SUPPORT_FAQS.map((faq, idx) => (
            <details key={idx} className="accordion-card" open={idx === 0}>
              <summary>
                <span>{faq.q}</span>
                <ChevronDown size={18} />
              </summary>
              <div className="accordion-body">
                <div>{faq.a}</div>
                <VoiceControls text={`${faq.q} ${faq.a}`} label={t('listenReport')} />
              </div>
            </details>
          ))}
        </div>
      </div>
    </div>
  );

  return embedded ? (
    body
  ) : (
    <Shell section="experts" badge="KCC · KVK Bagalkot · UASD">
      {body}
    </Shell>
  );
}
