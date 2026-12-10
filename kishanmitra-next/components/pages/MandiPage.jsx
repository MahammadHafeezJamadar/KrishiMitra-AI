'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { RefreshCw, IndianRupee, Search, Upload, Plus, ArrowRight, Trash2, TrendingUp } from 'lucide-react';
import { useApp, read, write } from '../Provider';
import { INDIAN_STATES, MANDI_DIRECTORY } from '../../lib/data';
import { parseAgmarknetCsv, computeMandiIntelligence } from '../../lib/mandiHelpers';
import { formatINR } from '../../lib/tools';
import { Shell, Note, Field, Tag, EmptyState, SkeletonCard, ErrorCard } from '../ui/NeoUI';
import { LazyMandiCommodity3D } from '../3d/Lazy3D';

const MANUAL_STORAGE_KEY = 'km-mandi-manual';
export const SELECTED_MANDI_PRICE_KEY = 'km-selected-mandi-price';

export function MandiPage() {
  const { t, setTab } = useApp();
  const router = useRouter();
  const fileRef = useRef(null);

  const [cropSearch, setCropSearch] = useState('');
  const [selectedState, setSelectedState] = useState('Karnataka');
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [selectedMandi, setSelectedMandi] = useState('');
  const [sortOrder, setSortOrder] = useState('desc');

  // Data modes: 'live' | 'csv' | 'manual' | 'unconfigured' | 'error'
  const [dataMode, setDataMode] = useState('unconfigured');
  const [statusMessage, setStatusMessage] = useState('');
  const [sourceLabel, setSourceLabel] = useState('Open Government Data Platform (data.gov.in AGMARKNET)');
  const [liveRecords, setLiveRecords] = useState([]);
  const [csvRecords, setCsvRecords] = useState([]);
  const [manualRecords, setManualRecords] = useState([]);
  const [updatedAt, setUpdatedAt] = useState('');
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Manual entry state
  const [manCrop, setManCrop] = useState('Maize');
  const [manDist, setManDist] = useState('Bagalkot');
  const [manMandi, setManMandi] = useState('Bagalkot APMC');
  const [manVariety, setManVariety] = useState('Hybrid / FAQ');
  const [manMin, setManMin] = useState('');
  const [manModal, setManModal] = useState('');
  const [manMax, setManMax] = useState('');
  const [manError, setManError] = useState('');

  async function loadLiveMandi() {
    setLoading(true);
    setStatusMessage('');
    try {
      const qs = new URLSearchParams({ limit: '200' });
      if (selectedState) qs.set('state', selectedState);
      const res = await fetch(`/api/mandi?${qs.toString()}`);
      const json = await res.json();
      if (res.ok && json?.ok) {
        setLiveRecords(json.records || []);
        setDataMode('live');
        setSourceLabel(json.source || 'AGMARKNET (data.gov.in)');
        setUpdatedAt(json.updatedAt || new Date().toISOString());
        setStatusMessage(json.note || 'Reported daily APMC wholesale market prices (not real-time streaming).');
      } else {
        setLiveRecords([]);
        setDataMode(json?.mode === 'credentials_missing' ? 'unconfigured' : 'error');
        setStatusMessage(
          json?.message || 'Live mandi API unavailable. Upload an official AGMARKNET CSV or enter local APMC prices manually.'
        );
      }
    } catch {
      setLiveRecords([]);
      setDataMode('error');
      setStatusMessage('Unable to reach server /api/mandi route. Use CSV import or manual entry.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setMounted(true);
    const savedManual = read(MANUAL_STORAGE_KEY, []);
    if (Array.isArray(savedManual)) setManualRecords(savedManual);
    loadLiveMandi();
  }, []);

  function handleCsvUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setManError('');
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseAgmarknetCsv(String(reader.result || ''));
      if (!parsed.ok) {
        setManError(parsed.error);
        return;
      }
      setCsvRecords(parsed.records);
      setDataMode('csv');
      setSourceLabel(`Imported CSV: ${file.name}`);
      setUpdatedAt(new Date().toISOString());
      setStatusMessage(
        `Loaded ${parsed.records.length} ₹/Quintal market records from CSV.${
          parsed.skippedIncompatibleUnit ? ` Skipped ${parsed.skippedIncompatibleUnit} non-quintal row(s).` : ''
        }`
      );
    };
    reader.readAsText(file);
  }

  function handleAddManual(e) {
    e.preventDefault();
    setManError('');
    const modalNum = Number(manModal);
    const minNum = manMin ? Number(manMin) : modalNum;
    const maxNum = manMax ? Number(manMax) : modalNum;
    if (!manCrop.trim() || !manMandi.trim() || !Number.isFinite(modalNum) || modalNum <= 0) {
      setManError(t('invalidNumberErr'));
      return;
    }
    const row = {
      id: `man-${Date.now()}`,
      crop: manCrop.trim(),
      variety: manVariety.trim() || 'FAQ',
      state: selectedState || 'Karnataka',
      district: manDist.trim() || 'Bagalkot',
      mandi: manMandi.trim(),
      minPrice: Number.isFinite(minNum) && minNum > 0 ? minNum : modalNum,
      maxPrice: Number.isFinite(maxNum) && maxNum > 0 ? maxNum : modalNum,
      modalPrice: modalNum,
      unit: '₹/Quintal',
      arrivalDate: new Date().toISOString().slice(0, 10),
    };
    const next = [row, ...manualRecords].slice(0, 30);
    setManualRecords(next);
    write(MANUAL_STORAGE_KEY, next);
    if (dataMode === 'unconfigured' || dataMode === 'error') setDataMode('manual');
    setManMin('');
    setManModal('');
    setManMax('');
  }

  function handleSendToSellStrategy(record) {
    try {
      localStorage.setItem(
        SELECTED_MANDI_PRICE_KEY,
        JSON.stringify({
          crop: record.crop,
          location: `${record.mandi}, ${record.district}`,
          modalPrice: record.modalPrice,
          arrivalDate: record.arrivalDate || '',
          sourceMode: dataMode,
          selectedAt: new Date().toISOString(),
        })
      );
      setTab('sell');
    } catch {}
    router.push('/farm-economics?tab=sell');
  }

  const activeRecords = useMemo(() => {
    if (dataMode === 'live' && liveRecords.length > 0) return liveRecords;
    if (dataMode === 'csv' && csvRecords.length > 0) return csvRecords;
    if (manualRecords.length > 0 && (dataMode === 'manual' || dataMode === 'unconfigured' || dataMode === 'error')) {
      return manualRecords;
    }
    return liveRecords;
  }, [dataMode, liveRecords, csvRecords, manualRecords]);

  const districts = selectedState ? Object.keys(MANDI_DIRECTORY[selectedState] || {}) : [];
  const mandis = selectedState && selectedDistrict ? MANDI_DIRECTORY[selectedState]?.[selectedDistrict] || [] : [];

  const filtered = activeRecords
    .filter((r) => {
      if (cropSearch && !`${r.crop} ${r.variety || ''} ${t(r.crop)}`.toLowerCase().includes(cropSearch.toLowerCase())) {
        return false;
      }
      if (selectedState && r.state && dataMode !== 'csv' && r.state !== selectedState) return false;
      if (selectedDistrict && r.district && !r.district.toLowerCase().includes(selectedDistrict.toLowerCase())) return false;
      if (selectedMandi && r.mandi && !r.mandi.toLowerCase().includes(selectedMandi.toLowerCase())) return false;
      return true;
    })
    .sort((a, b) => (sortOrder === 'desc' ? b.modalPrice - a.modalPrice : a.modalPrice - b.modalPrice));

  const intelligence = useMemo(() => computeMandiIntelligence(filtered), [filtered]);

  const chartData = filtered.slice(0, 12).map((r) => ({
    name: `${t(r.crop) || r.crop} (${String(r.mandi).split(' ')[0]})`,
    min: r.minPrice,
    modal: r.modalPrice,
    max: r.maxPrice,
  }));

  const modeBadgeLabel =
    dataMode === 'live'
      ? 'Live Daily AGMARKNET'
      : dataMode === 'csv'
      ? 'Imported Official CSV'
      : manualRecords.length > 0
      ? 'Farmer-Entered Market Price'
      : t('unavailable');

  return (
    <Shell section="mandi" badge={modeBadgeLabel}>
      <div className="stack">
        <Note tone={dataMode === 'live' ? 'limebg' : 'pinkbg'}>
          <div className="stack" style={{ gap: 4 }}>
            <strong>Mode: {modeBadgeLabel} · Source: {sourceLabel}</strong>
            <div>
              {statusMessage ||
                'Live daily prices require server-side DATA_GOV_API_KEY (AGMARKNET resource 9ef84268-d588-465a-a308-a864a43d0070). Never displays invented market prices.'}
            </div>
          </div>
        </Note>

        {/* Controls & Filters */}
        <div className="panel stack">
          <div className="grid-4">
            <Field label={t('crop')}>
              <div className="row" style={{ flexWrap: 'nowrap' }}>
                <Search size={15} />
                <input
                  type="search"
                  value={cropSearch}
                  onChange={(e) => setCropSearch(e.target.value)}
                  placeholder="Maize, Tomato, Onion..."
                />
              </div>
            </Field>

            <Field label={t('state')}>
              <select
                value={selectedState}
                onChange={(e) => {
                  setSelectedState(e.target.value);
                  setSelectedDistrict('');
                  setSelectedMandi('');
                }}
              >
                <option value="">{t('all')}</option>
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </Field>

            <Field label={t('district')}>
              <select
                value={selectedDistrict}
                disabled={!selectedState}
                onChange={(e) => {
                  setSelectedDistrict(e.target.value);
                  setSelectedMandi('');
                }}
              >
                <option value="">{t('all')}</option>
                {districts.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </Field>

            <Field label={t('mandiName')}>
              <select
                value={selectedMandi}
                disabled={!selectedDistrict}
                onChange={(e) => setSelectedMandi(e.target.value)}
              >
                <option value="">{t('all')}</option>
                {mandis.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </Field>
          </div>

          <div className="between">
            <Field label={t('sortBy')}>
              <select value={sortOrder} onChange={(e) => setSortOrder(e.target.value)}>
                <option value="desc">{t('highToLow')}</option>
                <option value="asc">{t('lowToHigh')}</option>
              </select>
            </Field>

            <div className="row">
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                style={{ display: 'none' }}
                onChange={handleCsvUpload}
              />
              <button type="button" className="btn sky" onClick={() => fileRef.current?.click()}>
                <Upload size={15} />
                Import AGMARKNET CSV
              </button>
              <button type="button" className="btn dark" onClick={loadLiveMandi} disabled={loading}>
                <RefreshCw size={15} />
                {t('refresh')}
              </button>
            </div>
          </div>

          {updatedAt && (
            <div className="muted" style={{ fontSize: 13 }}>
              {t('lastUpdated')}: {new Date(updatedAt).toLocaleString()} · <Tag className="limebg">{modeBadgeLabel}</Tag>
            </div>
          )}

          <div
            className="row"
            style={{
              gap: 14,
              alignItems: 'center',
              paddingTop: 8,
              borderTop: '1px solid var(--border-subtle, #dce5d8)',
            }}
          >
            <LazyMandiCommodity3D cropName={cropSearch.trim() || filtered[0]?.crop || manCrop || 'Tomato'} />
            <div className="stack" style={{ gap: 2 }}>
              <strong style={{ color: '#14532d', fontSize: 14 }}>
                3D Commodity Preview: {cropSearch.trim() || filtered[0]?.crop || manCrop || 'Agricultural Produce'}
              </strong>
              <small className="muted">
                {filtered[0]
                  ? `${filtered[0].mandi} (${filtered[0].district}): Modal ${formatINR(filtered[0].modalPrice)} ${filtered[0].unit}`
                  : 'Select or search Tomato, Onion, Potato, Rice, Wheat, Maize, or Mango.'}
              </small>
            </div>
          </div>
        </div>

        {/* Manual Mandi Price Entry (works offline / when API key absent) */}
        <form className="panel creambg stack" onSubmit={handleAddManual} noValidate>
          <div className="between">
            <h3 style={{ margin: 0 }}>Enter Local APMC / Mandi Price (Farmer-Entered Mode)</h3>
            <Tag className="yellow">₹ / Quintal (100 kg)</Tag>
          </div>
          <div className="fields" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
            <Field label={t('crop')} required>
              <input value={manCrop} onChange={(e) => setManCrop(e.target.value)} placeholder="Maize, Ragi, Onion" />
            </Field>
            <Field label={t('district')}>
              <input value={manDist} onChange={(e) => setManDist(e.target.value)} placeholder="Bagalkot" />
            </Field>
            <Field label={t('mandiName')} required>
              <input value={manMandi} onChange={(e) => setManMandi(e.target.value)} placeholder="Bagalkot APMC" />
            </Field>
            <Field label="Variety">
              <input value={manVariety} onChange={(e) => setManVariety(e.target.value)} placeholder="FAQ" />
            </Field>
            <Field label={t('minPrice')}>
              <input type="number" min="1" value={manMin} onChange={(e) => setManMin(e.target.value)} placeholder="2000" />
            </Field>
            <Field label={t('modalPrice')} required>
              <input type="number" min="1" value={manModal} onChange={(e) => setManModal(e.target.value)} placeholder="2250" />
            </Field>
            <Field label={t('maxPrice')}>
              <input type="number" min="1" value={manMax} onChange={(e) => setManMax(e.target.value)} placeholder="2400" />
            </Field>
          </div>
          <ErrorCard message={manError} />
          <div>
            <button type="submit" className="btn lime sm">
              <Plus size={15} />
              Save Local Market Price
            </button>
          </div>
        </form>

        {/* Market Intelligence Summary Cards */}
        {intelligence && (
          <div className="grid-3">
            <div className="panel limebg stack" style={{ padding: 14 }}>
              <Tag className="dark">Highest Reported Modal (₹/qtl)</Tag>
              <div className="stats">{formatINR(intelligence.highest.modalPrice)}</div>
              <div className="muted" style={{ fontSize: 13 }}>
                {intelligence.highest.crop} · {intelligence.highest.mandi}, {intelligence.highest.district}
              </div>
            </div>
            <div className="panel yellowbg stack" style={{ padding: 14 }}>
              <Tag>Lowest Comparable Modal (₹/qtl)</Tag>
              <div className="stats">{formatINR(intelligence.lowest.modalPrice)}</div>
              <div className="muted" style={{ fontSize: 13 }}>
                {intelligence.lowest.crop} · {intelligence.lowest.mandi}, {intelligence.lowest.district}
              </div>
            </div>
            <div className="panel skybg stack" style={{ padding: 14 }}>
              <Tag>Comparable Markets Average</Tag>
              <div className="stats">{formatINR(intelligence.averageModal)}</div>
              <div className="muted" style={{ fontSize: 13 }}>
                Across {intelligence.count} normalized ₹/Quintal record(s)
              </div>
            </div>
          </div>
        )}

        {loading ? (
          <SkeletonCard lines={5} />
        ) : filtered.length === 0 ? (
          <div className="stack">
            <EmptyState
              icon={<IndianRupee size={32} />}
              message={
                activeRecords.length > 0 && (selectedDistrict || selectedMandi || cropSearch)
                  ? `0 AGMARKNET records posted for ${selectedDistrict || selectedMandi || cropSearch} right now (${activeRecords.length} live record(s) loaded in ${selectedState || 'India'}).`
                  : 'No market records loaded yet. Import an official AGMARKNET CSV or enter your local mandi price above.'
              }
            />
            {activeRecords.length > 0 && (selectedDistrict || selectedMandi || cropSearch) && (
              <div style={{ textAlign: 'center' }}>
                <button
                  type="button"
                  className="btn lime sm"
                  onClick={() => {
                    setSelectedDistrict('');
                    setSelectedMandi('');
                    setCropSearch('');
                  }}
                >
                  Show All {selectedState || ''} Live Records ({activeRecords.length})
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="panel stack">
              <div className="between">
                <h3>{t('mandi')} (₹ / Quintal)</h3>
                <Tag className={dataMode === 'live' ? 'limebg' : 'yellow'}>{modeBadgeLabel}</Tag>
              </div>
              <div className="tablewrap">
                <table>
                  <thead>
                    <tr>
                      <th>{t('crop')}</th>
                      <th>Variety</th>
                      <th>{t('district')}</th>
                      <th>{t('mandiName')}</th>
                      <th>{t('minPrice')}</th>
                      <th>{t('maxPrice')}</th>
                      <th>{t('modalPrice')}</th>
                      <th>Date</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((r, i) => (
                      <tr key={r.id || i}>
                        <td>{t(r.crop) || r.crop}</td>
                        <td>{r.variety || 'FAQ'}</td>
                        <td>{r.district}</td>
                        <td>{r.mandi}</td>
                        <td>{formatINR(r.minPrice)}</td>
                        <td>{formatINR(r.maxPrice)}</td>
                        <td><strong>{formatINR(r.modalPrice)}</strong></td>
                        <td>{r.arrivalDate || '—'}</td>
                        <td>
                          <div className="row" style={{ gap: 6 }}>
                            <button
                              type="button"
                              className="btn sm lime"
                              onClick={() => handleSendToSellStrategy(r)}
                            >
                              <TrendingUp size={13} />
                              Sell Strategy <ArrowRight size={12} />
                            </button>
                            {String(r.id).startsWith('man-') && (
                              <button
                                type="button"
                                className="btn sm pink"
                                aria-label="Remove"
                                onClick={() => {
                                  const next = manualRecords.filter((x) => x.id !== r.id);
                                  setManualRecords(next);
                                  write(MANUAL_STORAGE_KEY, next);
                                }}
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="panel stack">
              <h3>{t('marketComparison')}</h3>
              <div className="chart-box">
                {mounted && (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#D1DFCA" />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#17251B' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#17251B' }} />
                      <Tooltip formatter={(v) => formatINR(v)} />
                      <Bar dataKey="min" name={t('minPrice')} fill="#38BDF8" stroke="#14532D" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="modal" name={t('modalPrice')} fill="#84CC16" stroke="#14532D" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="max" name={t('maxPrice')} fill="#EAB308" stroke="#14532D" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </Shell>
  );
}
