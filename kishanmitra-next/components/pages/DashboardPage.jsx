'use client';
import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
} from 'recharts';
import {
  Activity,
  CheckCircle2,
  AlertTriangle,
  ScanLine,
  Cpu,
  Wallet,
  CalendarDays,
  CloudSun,
  Trash2,
  HeartPulse,
  Plus,
  Download,
  Upload,
  HelpCircle,
} from 'lucide-react';
import { useApp, Action } from '../Provider';
import { db, getDiseaseText } from '../../lib/i18n';
import { calcProfitMetrics, formatINR } from '../../lib/tools';
import { saveRecoveryCase, deleteRecoveryCase } from '../../lib/recoveryDb';
import { apiConfig } from '../../lib/api';
import { Shell, EmptyState, Tag, Note, Field, ErrorCard } from '../ui/NeoUI';
import { BrandLogo } from '../ui/BrandLogo';

export function DashboardPage() {
  const {
    t,
    lang,
    history,
    clearScanHistory,
    profitData,
    calendarTasks,
    recoveryCases,
    refreshRecoveryCases,
  } = useApp();

  const [mounted, setMounted] = useState(false);
  const [selectedCaseId, setSelectedCaseId] = useState('');

  // Manual new recovery case form
  const [newCaseCrop, setNewCaseCrop] = useState('');
  const [newCaseDisease, setNewCaseDisease] = useState('');
  const [newCasePhoto, setNewCasePhoto] = useState('');

  // Follow-up entry form
  const [fuDate, setFuDate] = useState(new Date().toISOString().slice(0, 10));
  const [fuType, setFuType] = useState('treatment');
  const [fuNotes, setFuNotes] = useState('');
  const [fuPhoto, setFuPhoto] = useState('');
  const [recErr, setRecErr] = useState('');

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!selectedCaseId && recoveryCases.length > 0) {
      setSelectedCaseId(recoveryCases[0].id);
    }
  }, [recoveryCases, selectedCaseId]);

  const totalScans = history.length;
  const uncertainScans = history.filter((h) => h.uncertain).length;
  const healthyScans = history.filter((h) => h.healthy && !h.uncertain).length;
  const infectedScans = history.filter((h) => !h.healthy && !h.uncertain).length;

  // Crop-wise disease distribution from actual history
  const distMap = {};
  for (const item of history) {
    const label = db.includes(item.diseaseKey)
      ? getDiseaseText(lang, item.diseaseKey, 'name')
      : item.rawLabel || item.diseaseKey;
    distMap[label] = (distMap[label] || 0) + 1;
  }
  const diseaseDistData = Object.entries(distMap).map(([name, count]) => ({
    name: name.length > 18 ? name.slice(0, 16) + '…' : name,
    count,
  }));

  let cumHealthy = 0;
  let cumInfected = 0;
  const healthTrendData = history.slice(-15).map((item, idx) => {
    if (item.healthy) cumHealthy += 1;
    else cumInfected += 1;
    return { scan: `#${idx + 1}`, healthy: cumHealthy, infected: cumInfected };
  });

  const profitMetrics = calcProfitMetrics(profitData);
  const upcomingTasks = calendarTasks
    .filter((task) => !task.completed)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .slice(0, 5);

  const activeCase = recoveryCases.find((c) => c.id === selectedCaseId) || null;
  const latestEntryWithPhoto = activeCase
    ? [...(activeCase.entries || [])].reverse().find((e) => e.photo)
    : null;

  function readPhotoFile(file, setter) {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setRecErr(t('fileError'));
      return;
    }
    setRecErr('');
    const reader = new FileReader();
    reader.onload = () => setter(String(reader.result || ''));
    reader.readAsDataURL(file);
  }

  async function handleCreateManualCase(e) {
    e.preventDefault();
    setRecErr('');
    if (!newCaseCrop.trim() || !newCaseDisease.trim()) {
      setRecErr(t('fillAllRequired'));
      return;
    }
    const obj = {
      id: `rec-${Date.now()}`,
      cropName: newCaseCrop.trim(),
      initialDisease: newCaseDisease.trim(),
      initialConfidence: null,
      initialHealthy: false,
      initialPhoto: newCasePhoto,
      createdAt: new Date().toISOString(),
      entries: [
        {
          id: `ent-${Date.now()}`,
          date: new Date().toISOString().slice(0, 10),
          type: 'observation',
          notes: newCaseDisease.trim(),
          photo: newCasePhoto,
        },
      ],
    };
    await saveRecoveryCase(obj);
    await refreshRecoveryCases();
    setSelectedCaseId(obj.id);
    setNewCaseCrop('');
    setNewCaseDisease('');
    setNewCasePhoto('');
  }

  async function handleAddFollowUp(e) {
    e.preventDefault();
    setRecErr('');
    if (!activeCase || !fuNotes.trim() || !fuDate) {
      setRecErr(t('fillAllRequired'));
      return;
    }
    const updated = {
      ...activeCase,
      entries: [
        ...(activeCase.entries || []),
        {
          id: `ent-${Date.now()}`,
          date: fuDate,
          type: fuType,
          notes: fuNotes.trim(),
          photo: fuPhoto,
        },
      ],
    };
    await saveRecoveryCase(updated);
    await refreshRecoveryCases();
    setFuNotes('');
    setFuPhoto('');
  }

  function downloadRecoveryReport(c) {
    if (!c) return;
    const lines = [
      'KRISHIMITRA AI — CROP RECOVERY REPORT',
      `${t('teamName')} · ${t('teamTagline')}`,
      `Crop: ${c.cropName}`,
      `Initial Observation: ${c.initialDisease}`,
      `Created: ${new Date(c.createdAt).toLocaleString()}`,
      '------------------------------------------------------------',
      ...(c.entries || []).map(
        (e, i) => `${i + 1}. [${e.date}] (${e.type.toUpperCase()}) ${e.notes}`
      ),
      '------------------------------------------------------------',
      t('recoveryDisclaimer'),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `krishimitra-recovery-${c.cropName.toLowerCase().replace(/\s+/g, '-')}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <Shell section="dashboard" badge={t('teamName')}>
      <div className="stack">
        {/* Dashboard Identity Header with Concept 1 Logo */}
        <div className="panel between creambg">
          <div className="row">
            <BrandLogo variant="icon" size="md" />
            <div>
              <h2 style={{ margin: 0 }}>{t('dashboard')}</h2>
              <div className="muted">KrishiMitra AI · {t('teamName')}</div>
            </div>
          </div>
          <Action to="detect" kind="dark sm">
            <ScanLine size={16} />
            {t('scanYourCrop')}
          </Action>
        </div>

        {/* Top 4 Real Scan KPIs (Mobile 2x2 Bento Grid) */}
        <div className="grid-4 bento-compact-2col">
          <div className="panel limebg stack">
            <div className="between">
              <span>{t('totalScans')}</span>
              <Activity size={20} />
            </div>
            <div className="stats">{totalScans}</div>
          </div>
          <div className="panel bluebg stack">
            <div className="between">
              <span>{t('healthyScans')}</span>
              <CheckCircle2 size={20} />
            </div>
            <div className="stats">{healthyScans}</div>
          </div>
          <div className="panel pinkbg stack">
            <div className="between">
              <span>{t('infectedScans')}</span>
              <AlertTriangle size={20} />
            </div>
            <div className="stats">{infectedScans}</div>
          </div>
          <div className="panel yellowbg stack">
            <div className="between">
              <span>{t('uncertainScans')}</span>
              <HelpCircle size={20} />
            </div>
            <div className="stats">{uncertainScans}</div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="panel yellowbg stack">
          <h3>{t('quickActions')}</h3>
          <div className="ctas">
            <Action to="detect" kind="dark">
              <ScanLine size={16} />
              {t('detect')}
            </Action>
            <Action to="decision" kind="lime">
              <Cpu size={16} />
              {t('decision')}
            </Action>
            <Action to="farm-economics" kind="creambg">
              <Wallet size={16} />
              {t('farm-economics')}
            </Action>
            <Action to="crop-calendar" kind="blue">
              <CalendarDays size={16} />
              {t('crop-calendar')}
            </Action>
            <Action to="weather" kind="pink">
              <CloudSun size={16} />
              {t('weather')}
            </Action>
          </div>
        </div>

        {/* Charts Row: Crop-wise Disease Distribution & Health Trends */}
        <div className="split">
          <div className="panel stack">
            <h3>{t('diseaseDist')}</h3>
            {diseaseDistData.length === 0 ? (
              <EmptyState
                icon={<ScanLine size={32} />}
                message={t('noScansYet')}
                action={
                  <Action to="detect" kind="sm lime">
                    {t('detect')}
                  </Action>
                }
              />
            ) : (
              <div className="chart-box">
                {mounted && (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={diseaseDistData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#D1DFCA" />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#17251B' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#17251B' }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#84CC16" stroke="#14532D" strokeWidth={1.5} radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            )}
          </div>

          <div className="panel stack">
            <h3>{t('healthTrends')}</h3>
            {healthTrendData.length === 0 ? (
              <EmptyState icon={<Activity size={32} />} message={t('noScansYet')} />
            ) : (
              <div className="chart-box">
                {mounted && (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={healthTrendData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#D1DFCA" />
                      <XAxis dataKey="scan" tick={{ fontSize: 11, fill: '#17251B' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#17251B' }} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="healthy"
                        name={t('healthyScans')}
                        stroke="#14532D"
                        fill="#84CC16"
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="infected"
                        name={t('infectedScans')}
                        stroke="#92400E"
                        fill="#FCA5A5"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Crop Recovery Tracking (IndexedDB Persisted) */}
        <div className="panel stack">
          <div className="between">
            <div className="row">
              <HeartPulse size={22} />
              <h2>{t('recoveryTracker')}</h2>
            </div>
            <Tag className="bluebg">
              {recoveryCases.length} CASES (IndexedDB)
            </Tag>
          </div>
          <Note tone="pinkbg">{t('recoveryDisclaimer')}</Note>

          <ErrorCard message={recErr} />

          <div className="split">
            {/* Create Recovery Case + Case List */}
            <div className="stack">
              <form className="panel creambg stack" onSubmit={handleCreateManualCase} noValidate>
                <h3>{t('createRecoveryCase')}</h3>
                <div className="fields">
                  <Field label={t('cropName')} required>
                    <input
                      value={newCaseCrop}
                      onChange={(e) => setNewCaseCrop(e.target.value)}
                      maxLength={60}
                    />
                  </Field>
                  <Field label={t('predictedDisease')} required>
                    <input
                      value={newCaseDisease}
                      onChange={(e) => setNewCaseDisease(e.target.value)}
                      maxLength={80}
                    />
                  </Field>
                </div>
                <div className="row">
                  <label className="btn sm">
                    <Upload size={14} />
                    <span>{t('attachCropImage')}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      hidden
                      onChange={(e) => readPhotoFile(e.target.files?.[0], setNewCasePhoto)}
                    />
                  </label>
                  <button type="submit" className="btn sm dark">
                    <Plus size={14} />
                    {t('createRecoveryCase')}
                  </button>
                </div>
              </form>

              {recoveryCases.length === 0 ? (
                <EmptyState icon={<HeartPulse size={28} />} message={t('empty')} />
              ) : (
                <div className="stack" style={{ gap: 8 }}>
                  {recoveryCases.map((c) => (
                    <div
                      key={c.id}
                      className={`panel between ${selectedCaseId === c.id ? 'limebg' : 'creambg'}`}
                      style={{ padding: 12 }}
                    >
                      <button
                        type="button"
                        style={{
                          background: 'none',
                          border: 0,
                          textAlign: 'left',
                          flex: 1,
                        }}
                        onClick={() => setSelectedCaseId(c.id)}
                      >
                        <strong>
                          {c.cropName} — {c.initialDisease}
                        </strong>
                        <div className="muted">
                          {(c.entries || []).length} entries ·{' '}
                          {new Date(c.createdAt).toLocaleDateString()}
                        </div>
                      </button>
                      <button
                        type="button"
                        className="btn sm pink"
                        aria-label={t('delete')}
                        onClick={async () => {
                          await deleteRecoveryCase(c.id);
                          if (selectedCaseId === c.id) setSelectedCaseId('');
                          await refreshRecoveryCases();
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Active Case Timeline, Side-by-Side Comparison & Follow-up Form */}
            <div className="stack">
              {!activeCase ? (
                <EmptyState icon={<HeartPulse size={28} />} message={t('empty')} />
              ) : (
                <div className="panel creambg stack">
                  <div className="between">
                    <h3>
                      {activeCase.cropName} — {activeCase.initialDisease}
                    </h3>
                    <button
                      type="button"
                      className="btn sm dark"
                      onClick={() => downloadRecoveryReport(activeCase)}
                    >
                      <Download size={14} />
                      {t('downloadReport')}
                    </button>
                  </div>

                  {/* Previous vs Latest Photo Comparison */}
                  {(activeCase.initialPhoto || latestEntryWithPhoto?.photo) && (
                    <div className="grid-2">
                      <div className="stack" style={{ gap: 4 }}>
                        <small className="muted">Initial Photo</small>
                        {activeCase.initialPhoto ? (
                          <img
                            src={activeCase.initialPhoto}
                            alt="Initial crop leaf"
                            style={{ width: '100%', maxHeight: 150, objectFit: 'cover', border: '2px solid var(--ink)' }}
                          />
                        ) : (
                          <div className="panel">—</div>
                        )}
                      </div>
                      <div className="stack" style={{ gap: 4 }}>
                        <small className="muted">Latest Follow-up Photo</small>
                        {latestEntryWithPhoto?.photo ? (
                          <img
                            src={latestEntryWithPhoto.photo}
                            alt="Latest follow-up leaf"
                            style={{ width: '100%', maxHeight: 150, objectFit: 'cover', border: '2px solid var(--ink)' }}
                          />
                        ) : (
                          <div className="panel">—</div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Chronological Timeline */}
                  <div className="stack" style={{ gap: 8 }}>
                    {(activeCase.entries || []).map((ent) => (
                      <div key={ent.id} className="panel" style={{ padding: 10 }}>
                        <div className="between">
                          <Tag className="yellowbg">{ent.type.toUpperCase()}</Tag>
                          <small className="muted">{ent.date}</small>
                        </div>
                        <p style={{ marginTop: 6 }}>{ent.notes}</p>
                      </div>
                    ))}
                  </div>

                  {/* Add Follow-up Entry */}
                  <form className="panel yellowbg stack" onSubmit={handleAddFollowUp} noValidate>
                    <h3>{t('addFollowUp')}</h3>
                    <div className="fields">
                      <Field label={t('taskDate')} required>
                        <input
                          type="date"
                          value={fuDate}
                          onChange={(e) => setFuDate(e.target.value)}
                        />
                      </Field>
                      <Field label={t('taskCategory')}>
                        <select value={fuType} onChange={(e) => setFuType(e.target.value)}>
                          <option value="treatment">Treatment</option>
                          <option value="irrigation">{t('irrigation')}</option>
                          <option value="fertilizer">{t('fertilizers')}</option>
                          <option value="observation">Observation</option>
                        </select>
                      </Field>
                    </div>
                    <Field label={t('notes')} required>
                      <textarea
                        value={fuNotes}
                        onChange={(e) => setFuNotes(e.target.value)}
                        maxLength={350}
                      />
                    </Field>
                    <div className="row">
                      <label className="btn sm creambg">
                        <Upload size={14} />
                        <span>{t('attachCropImage')}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          hidden
                          onChange={(e) => readPhotoFile(e.target.files?.[0], setFuPhoto)}
                        />
                      </label>
                      <button type="submit" className="btn sm dark">
                        <Plus size={14} />
                        {t('addFollowUp')}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Farm Economics Summary + Upcoming Tasks */}
        <div className="split">
          <div className="panel stack">
            <div className="between">
              <h3>{t('farm-economics')}</h3>
              <Action to="farm-economics" kind="sm yellow">
                {t('farm-economics')}
              </Action>
            </div>
            <div className="grid-2">
              <div className="panel creambg">
                <div className="muted">{t('totalInvestment')}</div>
                <strong>{formatINR(profitMetrics.totalInvestment)}</strong>
              </div>
              <div className="panel creambg">
                <div className="muted">{t('totalRevenue')}</div>
                <strong>{formatINR(profitMetrics.totalRevenue)}</strong>
              </div>
              <div className={`panel ${profitMetrics.netProfit >= 0 ? 'limebg' : 'pinkbg'}`}>
                <div className="muted">{t('netProfitLoss')}</div>
                <strong>{formatINR(profitMetrics.netProfit)}</strong>
              </div>
              <div className="panel bluebg">
                <div className="muted">{t('roi')}</div>
                <strong>{profitMetrics.roi.toFixed(1)}%</strong>
              </div>
            </div>
          </div>

          <div className="panel stack">
            <div className="between">
              <h3>{t('upcomingTasks')}</h3>
              <Action to="crop-calendar" kind="sm blue">
                {t('crop-calendar')}
              </Action>
            </div>
            {upcomingTasks.length === 0 ? (
              <EmptyState
                icon={<CalendarDays size={32} />}
                message={t('noTasksYet')}
                action={
                  <Action to="crop-calendar" kind="sm lime">
                    {t('addTask')}
                  </Action>
                }
              />
            ) : (
              <div className="stack" style={{ gap: 10 }}>
                {upcomingTasks.map((task) => (
                  <div key={task.id} className="panel creambg between" style={{ padding: 12 }}>
                    <div>
                      <strong>{task.titleKey ? t(task.titleKey) : task.title}</strong>
                      <div className="muted">
                        {task.date} · {task.crop}
                      </div>
                    </div>
                    <Tag className="yellowbg">{t(task.category) || task.category}</Tag>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Weather Alerts & Recent Scan History */}
        <div className="split">
          <div className="panel stack">
            <div className="between">
              <h3>{t('weatherAlerts')}</h3>
              <Action to="weather" kind="sm yellow">
                {t('weather')}
              </Action>
            </div>
            <Note tone="bluebg">
              {apiConfig.hasWeatherApi ? t('configured') : 'Open-Meteo Live API Ready'} —{' '}
              {t('weatherRiskDisclaimer')}
            </Note>
          </div>

          <div className="panel stack">
            <div className="between">
              <h3>{t('recentHistory')}</h3>
              {history.length > 0 && (
                <button type="button" className="btn sm pink" onClick={clearScanHistory}>
                  <Trash2 size={14} />
                  {t('clearHistory')}
                </button>
              )}
            </div>
            {history.length === 0 ? (
              <p className="muted">{t('noScansYet')}</p>
            ) : (
              <div className="stack" style={{ gap: 8 }}>
                {history
                  .slice(-6)
                  .reverse()
                  .map((h) => {
                    const isDb = db.includes(h.diseaseKey);
                    const name = isDb
                      ? getDiseaseText(lang, h.diseaseKey, 'name')
                      : h.rawLabel || h.diseaseKey;
                    return (
                      <div key={h.id} className="panel creambg between" style={{ padding: 12 }}>
                        <div>
                          <strong>{name}</strong>
                          <div className="muted">
                            {h.confidence !== null ? `${h.confidence}% · ` : ''}
                            {new Date(h.timestamp).toLocaleDateString()}
                          </div>
                        </div>
                        <Tag className={h.uncertain ? 'yellowbg' : h.healthy ? 'limebg' : 'pinkbg'}>
                          {h.uncertain
                            ? t('uncertainScans')
                            : h.healthy
                            ? t('statusHealthy')
                            : t('statusInfected')}
                        </Tag>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
      </div>
    </Shell>
  );
}
