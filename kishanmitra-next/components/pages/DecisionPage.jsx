'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Cpu,
  FlaskConical,
  Copy,
  Check,
  Download,
  RotateCcw,
  Trash2,
  Terminal,
  Calendar,
  MapPin,
  Droplets,
  Layers,
  CloudSun,
  IndianRupee,
  Award,
  Sprout,
  History,
  Printer,
  Bookmark,
  ChevronRight,
  ChevronLeft,
  Edit3,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
  CalendarDays,
  Warehouse,
  BookOpen,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../Provider';
import { db, getDiseaseText } from '../../lib/i18n';
import { DISEASE_META } from '../../lib/data';
import { INDIA_STATES_AND_UTS } from '../../lib/indiaLocations';
import { SUPPORTED_DECISION_CROPS } from '../../lib/decision/knowledgeBase';
import {
  listSavedDecisionPlans,
  saveDecisionPlan,
  toggleDecisionPlanTask,
  deleteSavedDecisionPlan,
  getPlanSyncStatus,
} from '../../lib/decision/planStorage';
import {
  sprayMath,
  validateAcreage,
  formatINR,
  isScanDiagnosisBlocked,
} from '../../lib/tools';
import { requestAiDecisionPlan, fetchDecisionHealth } from '../../lib/api';
import { Shell, Note, Field, SampleSelect, ErrorCard, Tag } from '../ui/NeoUI';
import { BrandLogo } from '../ui/BrandLogo';
import { VoiceControls, VoiceInputButton } from '../ui/VoiceControls';
import { LazyMiniatureFarm3D } from '../3d/Lazy3D';

const INITIAL_FARM = {
  cropType: 'tomato',
  customCrop: '',
  acres: '',
  stateName: 'Karnataka',
  location: 'Bengaluru',
  season: 'seasonKharif',
  sowingDate: '',
  growthStage: 'unknown',
  cropCondition: 'healthy_normal',
  previousCrop: 'Fallow',
  soilType: 'soilLoamy',
  waterAvailability: 'waterModerate',
  irrigationMethod: 'irrDrip',
  lastIrrigationDate: '',
  lastSprayDate: '',
  experience: 'expIntermediate',
  soilTest: {
    ph: '',
    organicCarbonPct: '',
    nitrogenLevel: 'unknown',
    phosphorusLevel: 'unknown',
    potassiumLevel: 'unknown',
  },
  budget: '',
  inputPrices: {
    seeds: '',
    fertilizers: '',
    irrigationWater: '',
    labor: '',
    other: '',
  },
  farmerConcerns: '',
};

function computeClientCropAgeDays(sowingDate, todayISO) {
  if (!sowingDate) return null;
  const s = new Date(`${sowingDate}T00:00:00Z`);
  const t = new Date(`${todayISO}T00:00:00Z`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(t.getTime())) return null;
  const diff = Math.floor((t.getTime() - s.getTime()) / 86_400_000);
  return diff >= 0 ? diff : -1;
}

function downloadText(filename, text) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function formatPlanAsPlainText(plan) {
  if (!plan) return '';
  const labels = plan.sectionLabels || {};
  const rec = plan.recommendations || {};
  const fp = plan.farmerProfile || {};
  const bm = plan.budgetManagement || {};

  const lines = [
    `KrishiMitra AI — Team AGRONEXUS | Hybrid Farm Decision Plan`,
    `Plan ID: ${plan.planId} | Generated: ${plan.generatedAt}`,
    `Mode: ${plan.generationMode} | Experimental V1 Pesticides: DISABLED`,
    '====================================================================',
    '',
    `${labels.A || 'A. Farm Overview'}`,
    rec.farmOverview?.summary || '',
    '',
    `${labels.B || 'B. Immediate Actions'}`,
    ...(rec.immediateActions?.length
      ? rec.immediateActions.map((a) => `  - [${a.priorityLabel || a.priority}] ${a.title} -> ${a.reason}`)
      : ['  - No urgent field alerts triggered today.']),
    '',
    `${labels.C || 'C. Irrigation Management'}`,
    ...(rec.irrigationManagement || []).map((x) => `  - ${x}`),
    '',
    `${labels.D || 'D. Nutrient Management'}`,
    ...(rec.nutrientManagement || []).map((x) => `  - ${x}`),
    '',
    `${labels.E || 'E. Weather-Based Precautions'}`,
    ...(rec.weatherPrecautions || []).map((x) => `  - ${x}`),
    '',
    `${labels.F || 'F. Disease Prevention'}`,
    `  - ${rec.diseasePrevention?.generalGuidance || ''}`,
    `  - ${rec.diseasePrevention?.experimentalScanNote || ''}`,
    ...(rec.diseasePrevention?.practices || []).map((x) => `  - ${x}`),
    '',
    `${labels.G || 'G. Seven-Day Farming Action Plan'}`,
    ...(plan.sevenDayPlan || []).map(
      (d) =>
        `  Day ${d.dayNumber} (${d.date}) [${d.priorityLabel || d.priority}] ${d.completed ? '[DONE]' : '[ ]'} ${d.activity} | Weather: ${d.forecastSummary || d.weatherCondition || 'Local visual check'} | Why: ${d.reason}`
    ),
    '',
    `${labels.H || 'H. Budget Management'}`,
    `  Available Budget: ${bm.availableBudgetINR != null ? `₹${bm.availableBudgetINR}` : 'Not entered'}`,
    `  Entered Expenses: ₹${bm.enteredExpensesTotalINR || 0} | Cost/Acre: ${bm.costPerAcreINR != null ? `₹${bm.costPerAcreINR}` : 'N/A'} | Remaining: ${bm.remainingBudgetINR != null ? `₹${bm.remainingBudgetINR}` : 'N/A'}`,
    '',
    `${labels.I || 'I. Harvest & Storage Planning'}`,
    `  - ${rec.harvestAndStorage || ''}`,
    '',
    `${labels.J || 'J. Sources & Limitations'}`,
    ...(plan.sources || []).map((s) => `  - ${s.title || s.sourceTitle} (${s.url || s.sourceUrl})`),
    ...((plan.safetyWarnings || []).map((w) => `  [!] ${w}`)),
  ];
  return lines.join('\n');
}

function PriorityBadge({ priority, label }) {
  const cls =
    priority === 'urgent'
      ? 'priority-urgent'
      : priority === 'high'
      ? 'priority-high'
      : priority === 'recommended'
      ? 'priority-recommended'
      : 'priority-optional';
  return <span className={`priority-badge ${cls}`}>{label || priority}</span>;
}

export function DecisionPage() {
  const { t, lang, tab, setTab, sample, latestScan } = useApp();
  const todayISO = new Date().toISOString().slice(0, 10);

  // Layer D health
  const [engineHealth, setEngineHealth] = useState(null);

  // Tab 1: Hybrid Multi-Step Wizard state
  const [wizardStep, setWizardStep] = useState(1);
  const [farm, setFarm] = useState(INITIAL_FARM);
  const [farmError, setFarmError] = useState('');
  const [farmBusy, setFarmBusy] = useState(false);
  const [planResult, setPlanResult] = useState(null);
  const [typedTerminal, setTypedTerminal] = useState('');
  const [copiedFarm, setCopiedFarm] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [savedPlans, setSavedPlans] = useState([]);
  const [activeSavedId, setActiveSavedId] = useState(null);
  const typingTimerRef = useRef(null);

  // Tab 2: Spray Calculator state
  const [sprayCrop, setSprayCrop] = useState(sample && db.includes(sample) ? sample : '');
  const [sprayAcres, setSprayAcres] = useState('');
  const [budgetLevel, setBudgetLevel] = useState('budgetMedium');
  const [productName, setProductName] = useState('');
  const [waterPerAcre, setWaterPerAcre] = useState('');
  const [labelDose, setLabelDose] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [sprayError, setSprayError] = useState('');
  const [sprayResult, setSprayResult] = useState(null);
  const [copiedSpray, setCopiedSpray] = useState(false);

  const syncStatus = useMemo(() => getPlanSyncStatus(), []);

  useEffect(() => {
    setSavedPlans(listSavedDecisionPlans());
    fetchDecisionHealth().then((res) => {
      if (res?.ok) setEngineHealth(res);
    });
    return () => {
      if (typingTimerRef.current) clearInterval(typingTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (latestScan && isScanDiagnosisBlocked(latestScan)) {
      if (sprayCrop === '__latest_scan__') setSprayCrop('');
      return;
    }
    if (sample && db.includes(sample)) {
      setSprayCrop(sample);
    } else if (latestScan && !sprayCrop) {
      if (db.includes(latestScan.diseaseKey)) {
        setSprayCrop(latestScan.diseaseKey);
      } else {
        setSprayCrop('__latest_scan__');
      }
    }
  }, [sample, latestScan]);

  const effectiveCropName = useMemo(() => {
    if (farm.cropType === '__other__') return farm.customCrop.trim();
    return farm.cropType;
  }, [farm.cropType, farm.customCrop]);

  const cropAgeDays = useMemo(
    () => computeClientCropAgeDays(farm.sowingDate, todayISO),
    [farm.sowingDate, todayISO]
  );

  const selectedStateObj = useMemo(
    () => INDIA_STATES_AND_UTS.find((s) => s.name === farm.stateName) || null,
    [farm.stateName]
  );

  function runTerminalAnimation(text) {
    if (typingTimerRef.current) clearInterval(typingTimerRef.current);
    setTypedTerminal('');
    let idx = 0;
    const step = 18;
    typingTimerRef.current = setInterval(() => {
      idx += step;
      if (idx >= text.length) {
        setTypedTerminal(text);
        clearInterval(typingTimerRef.current);
        typingTimerRef.current = null;
      } else {
        setTypedTerminal(text.slice(0, idx));
      }
    }, 14);
  }

  function validateStep(stepNum) {
    if (stepNum === 1) {
      if (!effectiveCropName) return `${t('fillAllRequired')} (${t('cropType')})`;
      const acresNum = Number(farm.acres);
      if (!farm.acres || Number.isNaN(acresNum) || acresNum < 0.1 || acresNum > 1000) {
        return t('acreageRangeErr');
      }
      if (!farm.location.trim()) return `${t('fillAllRequired')} (${t('location')})`;
      if (farm.sowingDate && farm.sowingDate > todayISO) return t('futureDateErr');
    }
    if (stepNum === 2) {
      if (farm.lastIrrigationDate && farm.lastIrrigationDate > todayISO) return t('futureDateErr');
      if (farm.lastSprayDate && farm.lastSprayDate > todayISO) return t('futureDateErr');
      if (farm.soilTest.ph !== '') {
        const ph = Number(farm.soilTest.ph);
        if (Number.isNaN(ph) || ph < 3 || ph > 10.5) return 'Soil pH must be between 3.0 and 10.5.';
      }
      if (farm.soilTest.organicCarbonPct !== '') {
        const oc = Number(farm.soilTest.organicCarbonPct);
        if (Number.isNaN(oc) || oc < 0 || oc > 10) return 'Organic carbon must be between 0% and 10%.';
      }
    }
    return '';
  }

  function buildRequestPayload(overrideForm = null) {
    const f = overrideForm || farm;
    const cropVal = f.cropType === '__other__' ? f.customCrop.trim() : f.cropType;
    const cityMatch = INDIA_STATES_AND_UTS.find((s) => s.name === f.stateName)?.cities?.find(
      (c) => f.location.toLowerCase().includes(c.name.toLowerCase())
    );
    return {
      crop: cropVal,
      cropType: cropVal,
      acres: Number(f.acres),
      location: f.location.trim() || f.stateName || 'Unknown',
      lat: cityMatch?.lat ?? null,
      lon: cityMatch?.lon ?? null,
      season: f.season,
      sowingDate: f.sowingDate || '',
      growthStage: f.growthStage,
      cropCondition: f.cropCondition,
      previousCrop: f.previousCrop,
      soilType: f.soilType,
      waterAvailability: f.waterAvailability,
      irrigationMethod: f.irrigationMethod,
      lastIrrigationDate: f.lastIrrigationDate || '',
      lastSprayDate: f.lastSprayDate || '',
      experience: f.experience,
      soilTest: f.soilTest,
      budget: f.budget === '' ? '' : Number(f.budget),
      inputPrices: f.inputPrices,
      farmerConcerns: f.farmerConcerns,
      lang,
      experimentalLatestScan: latestScan
        ? { predictedClass: latestScan.rawLabel || latestScan.diseaseKey, confidence: latestScan.confidence }
        : null,
    };
  }

  async function handleGenerateDecision(e, customForm = null) {
    if (e) e.preventDefault();
    setFarmError('');
    setSavedNotice(false);

    if (!customForm) {
      const err1 = validateStep(1);
      if (err1) {
        setWizardStep(1);
        setFarmError(err1);
        return;
      }
      const err2 = validateStep(2);
      if (err2) {
        setWizardStep(2);
        setFarmError(err2);
        return;
      }
    }

    setFarmBusy(true);
    const payload = buildRequestPayload(customForm);
    const res = await requestAiDecisionPlan(payload);
    setFarmBusy(false);

    if (!res?.ok) {
      setFarmError(res?.message || t('aiFailureMsg'));
      return;
    }

    setPlanResult(res);
    setActiveSavedId(res.planId);
    runTerminalAnimation(formatPlanAsPlainText(res));
  }

  function handleSaveCurrentPlan() {
    if (!planResult) return;
    saveDecisionPlan(planResult, farm);
    setSavedPlans(listSavedDecisionPlans());
    setActiveSavedId(planResult.planId);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2400);
  }

  function handleToggleChecklist(dayIndex) {
    if (!planResult) return;
    const updatedSevenDay = (planResult.sevenDayPlan || []).map((d, idx) =>
      idx === dayIndex ? { ...d, completed: !d.completed } : d
    );
    const updatedPlan = {
      ...planResult,
      sevenDayPlan: updatedSevenDay,
      recommendations: {
        ...(planResult.recommendations || {}),
        sevenDayPlan: updatedSevenDay,
      },
    };
    setPlanResult(updatedPlan);
    if (savedPlans.some((p) => p.planId === planResult.planId)) {
      toggleDecisionPlanTask(planResult.planId, dayIndex);
      setSavedPlans(listSavedDecisionPlans());
    }
  }

  function handleOpenSavedPlan(record) {
    if (!record?.plan) return;
    if (record.formInputs) setFarm(record.formInputs);
    setPlanResult(record.plan);
    setActiveSavedId(record.planId);
    runTerminalAnimation(formatPlanAsPlainText(record.plan));
    setFarmError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleRegenerateSavedPlan(record) {
    if (!record?.formInputs) {
      handleOpenSavedPlan(record);
      return;
    }
    setFarm(record.formInputs);
    await handleGenerateDecision(null, record.formInputs);
  }

  function handleClearForm() {
    if (typingTimerRef.current) clearInterval(typingTimerRef.current);
    setFarm(INITIAL_FARM);
    setWizardStep(1);
    setFarmError('');
    setPlanResult(null);
    setTypedTerminal('');
  }

  // Tab 2: Spray Calculator handler (strictly preserves verified safety rules)
  function handleCalculateSpray(e) {
    e.preventDefault();
    setSprayError('');
    setSprayResult(null);

    const usingLatest = sprayCrop === '__latest_scan__' && latestScan;
    if (usingLatest && isScanDiagnosisBlocked(latestScan)) {
      setSprayError(t('treatmentLockedNotice'));
      return;
    }
    if (!usingLatest && (!sprayCrop || !db.includes(sprayCrop))) {
      setSprayError(t('fillAllRequired'));
      return;
    }
    if (!validateAcreage(sprayAcres)) {
      setSprayError(t('acreageRangeErr'));
      return;
    }

    const isHealthy = usingLatest ? latestScan.healthy : Boolean(DISEASE_META[sprayCrop]?.healthy);
    if (isHealthy) {
      setSprayResult({
        healthy: true,
        diseaseKey: usingLatest ? latestScan.rawLabel : sprayCrop,
        acres: Number(sprayAcres),
        budgetLevel,
      });
      return;
    }

    if (!productName.trim()) {
      setSprayError(t('fillAllRequired'));
      return;
    }

    try {
      const math = sprayMath({
        acres: sprayAcres,
        water: waterPerAcre,
        dose: labelDose,
        price: unitPrice,
      });
      setSprayResult({
        healthy: false,
        diseaseKey: usingLatest ? latestScan.rawLabel : sprayCrop,
        productName: productName.trim(),
        acres: Number(sprayAcres),
        budgetLevel,
        ...math,
      });
    } catch {
      setSprayError(t('invalidNumberErr'));
    }
  }

  function formatSprayTerminalText() {
    if (!sprayResult) return '';
    const isDb = db.includes(sprayResult.diseaseKey);
    const diseaseName = isDb ? getDiseaseText(lang, sprayResult.diseaseKey, 'name') : sprayResult.diseaseKey;
    const prevTips = isDb ? getDiseaseText(lang, sprayResult.diseaseKey, 'prevention') : t('precautionsBody');
    if (sprayResult.healthy) {
      return [
        `${t('cropDisease')}: ${diseaseName}`,
        `${t('acres')}: ${sprayResult.acres}`,
        `${t('budgetLevel')}: ${t(sprayResult.budgetLevel)}`,
        '',
        `[STATUS] ${t('noSprayHealthy')}`,
        '',
        `${t('preventionMeasures')}:`,
        prevTips,
        '',
        t('labelOnly'),
      ].join('\n');
    }
    return [
      `${t('cropDisease')}: ${diseaseName}`,
      `${t('verifiedProduct')}: ${sprayResult.productName}`,
      `${t('acres')}: ${sprayResult.acres} | ${t('budgetLevel')}: ${t(sprayResult.budgetLevel)}`,
      '------------------------------------------------------------',
      `${t('totalProductQty')}: ${Number(sprayResult.product.toFixed(4))} L`,
      `${t('totalWaterReq')}: ${Number(sprayResult.water.toFixed(2)).toLocaleString()} L`,
      `${t('estSprayCost')}: ${formatINR(sprayResult.cost)}`,
      `${t('costPerAcre')}: ${formatINR(sprayResult.costPerAcre)}`,
      '------------------------------------------------------------',
      `${t('precautions')}: ${t('precautionsBody')}`,
      `${t('preventionMeasures')}: ${prevTips}`,
      '',
      `[!] ${t('labelOnly')}`,
    ].join('\n');
  }

  const budgetChartData = useMemo(() => {
    if (!planResult?.budgetManagement) return [];
    const bm = planResult.budgetManagement;
    const bd = bm.expenseBreakdownINR || {};
    const rows = [
      { label: 'Seeds', amount: bd.seeds || 0 },
      { label: 'Fertilizers', amount: bd.fertilizers || 0 },
      { label: 'Irrigation', amount: bd.irrigationWater || 0 },
      { label: 'Labour', amount: bd.labor || 0 },
      { label: 'Other', amount: bd.other || 0 },
    ].filter((r) => r.amount > 0);
    if (bm.availableBudgetINR != null) {
      rows.unshift({ label: 'Budget', amount: bm.availableBudgetINR });
    }
    return rows;
  }, [planResult]);

  const plainPlanText = useMemo(() => formatPlanAsPlainText(planResult), [planResult]);

  return (
    <Shell section="decision" badge={tab === 'farm' ? t('decHybridTitle') : t('spray')}>
      {/* Exact two primary tabs; AI FARM PLAN default */}
      <div className="tabs no-print" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'farm'}
          className={`btn ${tab === 'farm' ? 'active' : ''}`}
          onClick={() => setTab('farm')}
        >
          <Cpu size={16} />
          {t('tabFarmPlan')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'spray'}
          className={`btn ${tab === 'spray' ? 'active' : ''}`}
          onClick={() => setTab('spray')}
        >
          <FlaskConical size={16} />
          {t('tabSprayCalc')}
        </button>
      </div>

      {tab === 'farm' ? (
        <div className="stack">
          {/* Layer health + Experimental V1 guardrail banner */}
          <div className="notice limebg no-print">
            <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ fontSize: 13 }}>
              <strong>{t('decHybridTitle')}</strong> — Grounded in ICAR, UAS Bengaluru/Dharwad, Raithamitra, & Open-Meteo.
              {engineHealth && (
                <span>
                  {' '}
                  · KB Crops: {engineHealth.layers?.verifiedKnowledgeBase?.supportedCropsCount ?? 6} · AI Provider:{' '}
                  {engineHealth.layers?.generativeAiAdapter?.configured
                    ? 'Configured'
                    : 'Rule-based Verified Mode (No external AI key needed)'}
                </span>
              )}
            </div>
          </div>

          {latestScan && (
            <div className="notice pinkbg no-print">
              <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: 13 }}>
                <strong>Experimental Disease Detector V1 attached:</strong> {latestScan.rawLabel || latestScan.diseaseKey}
                {latestScan.confidence != null ? ` (${latestScan.confidence}%)` : ''}.{' '}
                <span>
                  Treated strictly as UNCONFIRMED until independent field validation completes; pesticide dosages are disabled.
                </span>
              </div>
            </div>
          )}

          {/* MULTI-STEP FARMER INPUT WIZARD (Hidden in print if plan exists, or toggleable) */}
          {!planResult ? (
            <form className="panel stack no-print" onSubmit={(e) => handleGenerateDecision(e)} noValidate>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ margin: 0 }}>{t('farm')}</h2>
                <button type="button" className="btn sm" onClick={handleClearForm}>
                  <Trash2 size={14} />
                  {t('clearForm')}
                </button>
              </div>

              {/* 3-Step Mobile-First Wizard Bar */}
              <div className="wizard-steps" role="navigation" aria-label="Form steps">
                {[
                  { id: 1, title: t('decStep1Title') },
                  { id: 2, title: t('decStep2Title') },
                  { id: 3, title: t('decStep3Title') },
                ].map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`wizard-step ${wizardStep === s.id ? 'active' : wizardStep > s.id ? 'done-step' : ''}`}
                    onClick={() => {
                      if (s.id <= wizardStep || !validateStep(wizardStep)) setWizardStep(s.id);
                    }}
                  >
                    <span>{s.title}</span>
                  </button>
                ))}
              </div>

              {wizardStep === 1 && (
                <div className="fields">
                  <Field label={t('cropType')} required>
                    <div className="stack" style={{ gap: 8 }}>
                      <select
                        value={farm.cropType}
                        onChange={(e) => setFarm({ ...farm, cropType: e.target.value })}
                      >
                        {SUPPORTED_DECISION_CROPS.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.en} (Verified KB)
                          </option>
                        ))}
                        <option value="__other__">Other Crop (Custom / Unverified KB check)</option>
                      </select>
                      {farm.cropType === '__other__' && (
                        <input
                          value={farm.customCrop}
                          onChange={(e) => setFarm({ ...farm, customCrop: e.target.value })}
                          placeholder="e.g. Arecanut, Sugarcane, Chilli"
                          maxLength={60}
                        />
                      )}
                    </div>
                  </Field>

                  <Field label={t('acres')} required>
                    <input
                      type="number"
                      step="any"
                      min="0.1"
                      max="1000"
                      value={farm.acres}
                      onChange={(e) => setFarm({ ...farm, acres: e.target.value })}
                      placeholder="0.1 - 1000"
                    />
                  </Field>

                  <Field label={t('state')}>
                    <select
                      value={farm.stateName}
                      onChange={(e) => {
                        const nextState = e.target.value;
                        const firstCity =
                          INDIA_STATES_AND_UTS.find((s) => s.name === nextState)?.cities?.[0]?.name || '';
                        setFarm({
                          ...farm,
                          stateName: nextState,
                          location: firstCity || (nextState === 'Unknown' ? 'Unknown' : farm.location),
                        });
                      }}
                    >
                      {INDIA_STATES_AND_UTS.map((s) => (
                        <option key={s.name} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                      <option value="Unknown">{t('decUnknownOption')}</option>
                    </select>
                  </Field>

                  <Field label={t('location')} required>
                    <div className="stack" style={{ gap: 6 }}>
                      <div className="row" style={{ flexWrap: 'nowrap' }}>
                        <MapPin size={16} />
                        <input
                          value={farm.location}
                          onChange={(e) => setFarm({ ...farm, location: e.target.value })}
                          maxLength={100}
                          placeholder="e.g. Bengaluru, Mandya, Hubballi or Unknown"
                        />
                      </div>
                      {selectedStateObj?.cities?.length > 0 && (
                        <div className="row" style={{ gap: 6 }}>
                          {selectedStateObj.cities.slice(0, 4).map((c) => (
                            <button
                              key={c.name}
                              type="button"
                              className="btn sm"
                              style={{ minHeight: 34, fontSize: 12 }}
                              onClick={() => setFarm({ ...farm, location: c.name })}
                            >
                              {c.name}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </Field>

                  <Field label={t('season')}>
                    <div className="row" style={{ flexWrap: 'nowrap' }}>
                      <CloudSun size={16} />
                      <select
                        value={farm.season}
                        onChange={(e) => setFarm({ ...farm, season: e.target.value })}
                      >
                        <option value="seasonKharif">{t('seasonKharif')}</option>
                        <option value="seasonRabi">{t('seasonRabi')}</option>
                        <option value="seasonZaid">{t('seasonZaid')}</option>
                        <option value="perennial">Perennial / Orchard</option>
                        <option value="unknown">{t('decUnknownOption')}</option>
                      </select>
                    </div>
                  </Field>

                  <Field label={t('decSowingDate')}>
                    <div className="stack" style={{ gap: 6 }}>
                      <div className="row" style={{ flexWrap: 'nowrap' }}>
                        <Calendar size={16} />
                        <input
                          type="date"
                          max={todayISO}
                          value={farm.sowingDate}
                          onChange={(e) => setFarm({ ...farm, sowingDate: e.target.value })}
                        />
                      </div>
                      {cropAgeDays !== null && cropAgeDays >= 0 && (
                        <Tag className="limebg">
                          {t('decCropAgeDays')}: {cropAgeDays} days
                        </Tag>
                      )}
                    </div>
                  </Field>

                  <Field label={t('decGrowthStage')}>
                    <select
                      value={farm.growthStage}
                      onChange={(e) => setFarm({ ...farm, growthStage: e.target.value })}
                    >
                      <option value="unknown">Auto-infer from Sowing Date / {t('decUnknownOption')}</option>
                      <option value="nursery_seedling">Nursery / Seedling / Establishment</option>
                      <option value="vegetative">Vegetative / Tillering Growth</option>
                      <option value="flowering">Flowering / Panicle Emergence</option>
                      <option value="fruiting_grain_fill">Fruiting / Pod / Grain Filling</option>
                      <option value="maturity_harvest">Maturity / Ready for Harvest</option>
                    </select>
                  </Field>

                  <Field label={t('decCropCondition')}>
                    <select
                      value={farm.cropCondition}
                      onChange={(e) => setFarm({ ...farm, cropCondition: e.target.value })}
                    >
                      <option value="healthy_normal">Normal / Healthy Visual Stand</option>
                      <option value="wilting_dry">Wilting / Moisture Stress</option>
                      <option value="leaf_spots_yellowing">Leaf Spots / Yellowing Observed</option>
                      <option value="pest_chewing">Visible Pest Chewing / Borers</option>
                      <option value="waterlogged">Waterlogged / Standing Excess Water</option>
                      <option value="unknown">{t('decUnknownOption')}</option>
                    </select>
                  </Field>

                  <Field label={t('previousCrop')}>
                    <div className="row" style={{ flexWrap: 'nowrap' }}>
                      <Sprout size={16} />
                      <select
                        value={farm.previousCrop}
                        onChange={(e) => setFarm({ ...farm, previousCrop: e.target.value })}
                      >
                        <option value="Fallow">Fallow</option>
                        <option value="Rice">Rice (Paddy)</option>
                        <option value="Tomato">Tomato / Solanaceous</option>
                        <option value="Maize">Maize</option>
                        <option value="Pulse">Pulses (Redgram / Blackgram)</option>
                        <option value="Oilseed">Groundnut / Oilseed</option>
                        <option value="Unknown">{t('decUnknownOption')}</option>
                      </select>
                    </div>
                  </Field>
                </div>
              )}

              {wizardStep === 2 && (
                <div className="stack">
                  <div className="fields">
                    <Field label={t('soilType')}>
                      <div className="row" style={{ flexWrap: 'nowrap' }}>
                        <Layers size={16} />
                        <select
                          value={farm.soilType}
                          onChange={(e) => setFarm({ ...farm, soilType: e.target.value })}
                        >
                          <option value="soilLoamy">{t('soilLoamy')}</option>
                          <option value="soilRed">{t('soilRed')}</option>
                          <option value="soilBlack">{t('soilBlack')}</option>
                          <option value="soilAlluvial">{t('soilAlluvial')}</option>
                          <option value="soilSandy">{t('soilSandy')}</option>
                          <option value="soilLaterite">Laterite Soil</option>
                          <option value="unknown">{t('decUnknownOption')}</option>
                        </select>
                      </div>
                    </Field>

                    <Field label={t('waterAvailability')}>
                      <div className="row" style={{ flexWrap: 'nowrap' }}>
                        <Droplets size={16} />
                        <select
                          value={farm.waterAvailability}
                          onChange={(e) => setFarm({ ...farm, waterAvailability: e.target.value })}
                        >
                          <option value="waterAbundant">{t('waterAbundant')}</option>
                          <option value="waterModerate">{t('waterModerate')}</option>
                          <option value="waterScarce">{t('waterLimited')}</option>
                          <option value="unknown">{t('decUnknownOption')}</option>
                        </select>
                      </div>
                    </Field>

                    <Field label={t('irrigationType')}>
                      <select
                        value={farm.irrigationMethod}
                        onChange={(e) => setFarm({ ...farm, irrigationMethod: e.target.value })}
                      >
                        <option value="irrDrip">{t('irrDrip')}</option>
                        <option value="irrSprinkler">{t('irrSprinkler')}</option>
                        <option value="irrFlood">{t('irrFlood')}</option>
                        <option value="irrRainfed">Rainfed (No Supplemental Irrigation)</option>
                        <option value="unknown">{t('decUnknownOption')}</option>
                      </select>
                    </Field>

                    <Field label={t('experience')}>
                      <div className="row" style={{ flexWrap: 'nowrap' }}>
                        <Award size={16} />
                        <select
                          value={farm.experience}
                          onChange={(e) => setFarm({ ...farm, experience: e.target.value })}
                        >
                          <option value="expBeginner">{t('expBeginner')}</option>
                          <option value="expIntermediate">{t('expIntermediate')}</option>
                          <option value="expExperienced">{t('expExperienced')}</option>
                          <option value="unknown">{t('decUnknownOption')}</option>
                        </select>
                      </div>
                    </Field>

                    <Field label={t('lastIrrigationDate')}>
                      <input
                        type="date"
                        max={todayISO}
                        value={farm.lastIrrigationDate}
                        onChange={(e) => setFarm({ ...farm, lastIrrigationDate: e.target.value })}
                      />
                    </Field>

                    <Field label={t('lastSprayDate')}>
                      <input
                        type="date"
                        max={todayISO}
                        value={farm.lastSprayDate}
                        onChange={(e) => setFarm({ ...farm, lastSprayDate: e.target.value })}
                      />
                    </Field>
                  </div>

                  {/* Optional Soil Health Card block */}
                  <div className="panel creambg stack">
                    <h3 style={{ margin: 0 }}>{t('decSoilTestOptional')}</h3>
                    <div className="fields">
                      <Field label="Soil pH (e.g. 6.5)">
                        <input
                          type="number"
                          step="0.1"
                          min="3"
                          max="10.5"
                          value={farm.soilTest.ph}
                          onChange={(e) =>
                            setFarm({ ...farm, soilTest: { ...farm.soilTest, ph: e.target.value } })
                          }
                          placeholder="Leave blank if unknown"
                        />
                      </Field>
                      <Field label="Organic Carbon (%)">
                        <input
                          type="number"
                          step="0.05"
                          min="0"
                          max="10"
                          value={farm.soilTest.organicCarbonPct}
                          onChange={(e) =>
                            setFarm({
                              ...farm,
                              soilTest: { ...farm.soilTest, organicCarbonPct: e.target.value },
                            })
                          }
                          placeholder="e.g. 0.55"
                        />
                      </Field>
                      <Field label="Nitrogen (N) Rating">
                        <select
                          value={farm.soilTest.nitrogenLevel}
                          onChange={(e) =>
                            setFarm({
                              ...farm,
                              soilTest: { ...farm.soilTest, nitrogenLevel: e.target.value },
                            })
                          }
                        >
                          <option value="unknown">{t('decUnknownOption')}</option>
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                        </select>
                      </Field>
                      <Field label="Phosphorus (P) Rating">
                        <select
                          value={farm.soilTest.phosphorusLevel}
                          onChange={(e) =>
                            setFarm({
                              ...farm,
                              soilTest: { ...farm.soilTest, phosphorusLevel: e.target.value },
                            })
                          }
                        >
                          <option value="unknown">{t('decUnknownOption')}</option>
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                        </select>
                      </Field>
                    </div>
                  </div>
                </div>
              )}

              {wizardStep === 3 && (
                <div className="stack">
                  <div className="fields">
                    <Field label={t('budget')}>
                      <div className="row" style={{ flexWrap: 'nowrap' }}>
                        <IndianRupee size={16} />
                        <input
                          type="number"
                          min="0"
                          max="100000000"
                          value={farm.budget}
                          onChange={(e) => setFarm({ ...farm, budget: e.target.value })}
                          placeholder="e.g. 25000"
                        />
                      </div>
                    </Field>
                    <Field label={t('decFarmerConcerns')}>
                      <div className="stack" style={{ gap: 6 }}>
                        <textarea
                          value={farm.farmerConcerns}
                          onChange={(e) => setFarm({ ...farm, farmerConcerns: e.target.value })}
                          placeholder="Optional: uneven flowering, borewell voltage drop, monkey/bird pressure..."
                          maxLength={400}
                        />
                        <VoiceInputButton
                          onTranscript={(txt) =>
                            setFarm((f) => ({
                              ...f,
                              farmerConcerns: f.farmerConcerns ? `${f.farmerConcerns} ${txt}` : txt,
                            }))
                          }
                        />
                      </div>
                    </Field>
                  </div>

                  <div className="panel creambg stack">
                    <h3 style={{ margin: 0 }}>{t('decInputPricesOptional')}</h3>
                    <div className="fields">
                      <Field label={t('decSeedsCost')}>
                        <input
                          type="number"
                          min="0"
                          value={farm.inputPrices.seeds}
                          onChange={(e) =>
                            setFarm({
                              ...farm,
                              inputPrices: { ...farm.inputPrices, seeds: e.target.value },
                            })
                          }
                          placeholder="0"
                        />
                      </Field>
                      <Field label={t('decFertilizersCost')}>
                        <input
                          type="number"
                          min="0"
                          value={farm.inputPrices.fertilizers}
                          onChange={(e) =>
                            setFarm({
                              ...farm,
                              inputPrices: { ...farm.inputPrices, fertilizers: e.target.value },
                            })
                          }
                          placeholder="0"
                        />
                      </Field>
                      <Field label={t('decIrrigationCost')}>
                        <input
                          type="number"
                          min="0"
                          value={farm.inputPrices.irrigationWater}
                          onChange={(e) =>
                            setFarm({
                              ...farm,
                              inputPrices: { ...farm.inputPrices, irrigationWater: e.target.value },
                            })
                          }
                          placeholder="0"
                        />
                      </Field>
                      <Field label={t('decLaborCost')}>
                        <input
                          type="number"
                          min="0"
                          value={farm.inputPrices.labor}
                          onChange={(e) =>
                            setFarm({
                              ...farm,
                              inputPrices: { ...farm.inputPrices, labor: e.target.value },
                            })
                          }
                          placeholder="0"
                        />
                      </Field>
                    </div>
                  </div>

                  {/* Farm Summary Preview before Generating */}
                  <div className="notice skybg">
                    <div className="stack" style={{ gap: 4, width: '100%' }}>
                      <strong>{t('decSummaryPreview')}</strong>
                      <div style={{ fontSize: 14 }}>
                        Crop: <strong>{effectiveCropName || '-'}</strong> · Area:{' '}
                        <strong>{farm.acres || '-'} acres</strong> · Location:{' '}
                        <strong>{farm.location || '-'}</strong> · Irrigation:{' '}
                        <strong>{farm.irrigationMethod}</strong> · Water: <strong>{farm.waterAvailability}</strong>
                        {cropAgeDays != null && cropAgeDays >= 0 ? ` · Age: ${cropAgeDays} days` : ''}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <ErrorCard message={farmError} onRetry={() => handleGenerateDecision(null)} />

              <div className="row" style={{ justifyContent: 'space-between' }}>
                {wizardStep > 1 ? (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setFarmError('');
                      setWizardStep((s) => Math.max(1, s - 1));
                    }}
                  >
                    <ChevronLeft size={16} />
                    {t('decPrevStep')}
                  </button>
                ) : (
                  <span />
                )}

                {wizardStep < 3 ? (
                  <button
                    type="button"
                    className="btn lime"
                    onClick={() => {
                      const err = validateStep(wizardStep);
                      if (err) {
                        setFarmError(err);
                        return;
                      }
                      setFarmError('');
                      setWizardStep((s) => Math.min(3, s + 1));
                    }}
                  >
                    {t('decNextStep')}
                    <ChevronRight size={16} />
                  </button>
                ) : (
                  <button type="submit" className="btn lime" disabled={farmBusy}>
                    <Cpu size={18} />
                    {farmBusy ? 'Querying Open-Meteo & Verifying ICAR Rules...' : t('generateDecision')}
                  </button>
                )}
              </div>
            </form>
          ) : (
            /* STRUCTURED WARM-IVORY AGRICULTURAL ADVISORY REPORT UI (PART 1 REDESIGN) */
            <div className="advisory-report-wrap">
              {/* Report Header & Toolbar */}
              <div className="advisory-card">
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <div className="row" style={{ alignItems: 'center', gap: 14 }}>
                    <BrandLogo variant="full" size="sm" />
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 800, color: '#14532D', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        {t('reportAdvisoryHeader')} · Team AGRONEXUS
                      </div>
                      <h2 style={{ margin: '2px 0', color: '#14532D', fontSize: 'clamp(20px, 2.6vw, 26px)' }}>
                        {planResult.farmerProfile?.crop} ({planResult.farmerProfile?.acres} acres)
                      </h2>
                      <div className="muted" style={{ fontSize: 14 }}>
                        Report #{planResult.planId} · {new Date(planResult.generatedAt).toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <div className="row">
                    <Tag className={planResult.generationMode === 'rule_based_verified' ? 'limebg' : 'skybg'}>
                      {planResult.generationMode === 'generative_ai_assisted'
                        ? 'Generative AI Assisted'
                        : planResult.generationMode === 'local_ai_assisted'
                        ? 'Local AI Assisted'
                        : 'Verified Rule-Based Plan'}
                    </Tag>
                    <button
                      type="button"
                      className="btn sm no-print"
                      onClick={() => setPlanResult(null)}
                    >
                      <Edit3 size={14} />
                      {t('decEditDetails')}
                    </button>
                  </div>
                </div>

                {planResult.aiStatus?.message && (
                  <div className="advisory-card advisory-card-highlight" style={{ padding: 12, fontSize: 14 }}>
                    <div>
                      <strong style={{ color: '#14532D' }}>Advisory Mode:</strong> {planResult.aiStatus.message}
                    </div>
                  </div>
                )}

                {planResult.translationMeta?.disclosure && (
                  <div className="advisory-card advisory-card-warn" style={{ padding: 12, fontSize: 14 }}>
                    {planResult.translationMeta.disclosure}
                  </div>
                )}

                <div className="ctas no-print">
                  <button type="button" className="btn sm lime" onClick={handleSaveCurrentPlan}>
                    <Bookmark size={14} />
                    {savedNotice ? t('decPlanSaved') : t('decSavePlan')}
                  </button>
                  <button
                    type="button"
                    className="btn sm dark"
                    onClick={() => {
                      navigator.clipboard?.writeText(plainPlanText);
                      setCopiedFarm(true);
                      setTimeout(() => setCopiedFarm(false), 1800);
                    }}
                  >
                    {copiedFarm ? <Check size={14} /> : <Copy size={14} />}
                    {copiedFarm ? t('copied') : t('copy')}
                  </button>
                  <button
                    type="button"
                    className="btn sm yellow"
                    onClick={() => downloadText(`krishimitra-${planResult.planId}.txt`, plainPlanText)}
                  >
                    <Download size={14} />
                    {t('downloadReport')}
                  </button>
                  <button type="button" className="btn sm" onClick={() => window.print()}>
                    <Printer size={14} />
                    {t('decPrintPlan')}
                  </button>
                  <button
                    type="button"
                    className="btn sm sky"
                    onClick={() => handleGenerateDecision(null, farm)}
                    disabled={farmBusy}
                  >
                    <RotateCcw size={14} />
                    {farmBusy ? '...' : t('decRegenFreshWeather')}
                  </button>
                </div>

                <div className="no-print">
                  <VoiceControls text={plainPlanText} label={t('listenFarmPlan')} />
                </div>
              </div>

              {planResult.aiNarrative && (
                <div className="advisory-card advisory-card-highlight">
                  <h3 className="advisory-heading">
                    <Cpu size={20} />
                    <span>AI Advisory Summary (Grounded in Verified ICAR/UAS Rules)</span>
                  </h3>
                  {typeof planResult.aiNarrative === 'string' ? (
                    <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{planResult.aiNarrative}</p>
                  ) : (
                    <div className="stack" style={{ gap: 8 }}>
                      <p style={{ margin: 0 }}>{planResult.aiNarrative.executiveSummary}</p>
                      {(planResult.aiNarrative.farmerAdviceNotes || []).map((note, idx) => (
                        <div key={idx}>• {note}</div>
                      ))}
                      {planResult.aiNarrative.concernResponse && (
                        <div className="muted" style={{ fontSize: 15 }}>{planResult.aiNarrative.concernResponse}</div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Section A: Farm Overview */}
              <div className="advisory-card">
                <h3 className="advisory-heading">
                  <Sprout size={20} />
                  <span>{planResult.sectionLabels?.A || 'Farm Overview'}</span>
                </h3>
                <p style={{ margin: 0, fontWeight: 500 }}>
                  {planResult.recommendations?.farmOverview?.summary}
                </p>
                {planResult.missingInformation?.length > 0 && (
                  <div className="advisory-card advisory-card-warn" style={{ padding: 12, fontSize: 15 }}>
                    <div>
                      <strong>{t('reportMissingData')}:</strong> {planResult.missingInformation.join(' · ')}
                    </div>
                  </div>
                )}
              </div>

              {/* Row 1 (2-Col Desktop): Immediate Actions + Weather Forecast & Precautions */}
              <div className="report-grid-2">
                <div className="advisory-card">
                  <h3 className="advisory-heading">
                    <AlertTriangle size={20} />
                    <span>{planResult.sectionLabels?.B || 'Immediate Actions'}</span>
                  </h3>
                  {planResult.prioritizedActivities?.length > 0 ? (
                    <div className="stack" style={{ gap: 10 }}>
                      {planResult.prioritizedActivities.map((act, i) => (
                        <div
                          key={i}
                          style={{
                            background: act.priority === 'urgent' ? '#FEF2F2' : '#E7F2DE',
                            border: '1px solid #DCE5D8',
                            borderRadius: 10,
                            padding: 12,
                          }}
                        >
                          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 4 }}>
                            <strong style={{ color: '#14532D' }}>{act.title}</strong>
                            <PriorityBadge priority={act.priority} label={act.priorityLabel} />
                          </div>
                          <div style={{ fontSize: 15, color: '#17251B' }}>{act.reason}</div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p style={{ margin: 0 }}>No urgent alerts triggered for today.</p>
                  )}
                </div>

                <div className="advisory-card">
                  <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', borderBottom: '1.5px solid #DCE5D8', paddingBottom: 8 }}>
                    <h3 className="row" style={{ margin: 0, color: '#14532D', fontSize: 18, fontWeight: 800 }}>
                      <CloudSun size={20} />
                      <span>{planResult.sectionLabels?.E || 'Weather Precautions'}</span>
                    </h3>
                    <Tag className={planResult.weatherData?.status === 'live' ? 'limebg' : 'pinkbg'}>
                      {planResult.weatherData?.status === 'live' ? t('reportWeatherLive') : t('reportWeatherUnavailable')}
                    </Tag>
                  </div>

                  <div style={{ fontWeight: 700, color: '#14532D' }}>
                    {planResult.weatherData?.locationResolved || planResult.farmerProfile?.location}
                  </div>

                  {planResult.weatherData?.status === 'live' && planResult.weatherData.current ? (
                    <div className="stack" style={{ gap: 10 }}>
                      <div className="row" style={{ gap: 12, fontSize: 15 }}>
                        <span>Temp: <strong>{planResult.weatherData.current.temperatureC}°C</strong></span>
                        <span>Humidity: <strong>{planResult.weatherData.current.humidityPct}%</strong></span>
                        <span>Wind: <strong>{planResult.weatherData.current.windSpeedKmh} km/h</strong></span>
                        {planResult.weatherData.current.et0TodayMm != null && (
                          <span>ET₀: <strong>{planResult.weatherData.current.et0TodayMm} mm/day</strong></span>
                        )}
                      </div>
                      <div className="forecast-strip">
                        {(planResult.weatherData.forecast || []).map((day) => (
                          <div key={day.date} className="forecast-day">
                            <strong>{day.date}</strong>
                            <div>{day.tempMin}° / {day.tempMax}°C</div>
                            <div style={{ fontSize: 13 }}>Rain: {day.rainProbPct}% ({day.rainSumMm}mm)</div>
                            <div className="muted" style={{ fontSize: 12 }}>Wind: {day.windMaxKmh} km/h</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="advisory-card advisory-card-warn" style={{ padding: 12, fontSize: 15 }}>
                      {planResult.weatherData?.reason || 'Weather data unavailable for this location. Visually check sky & topsoil before work.'}
                    </div>
                  )}

                  <div className="stack" style={{ gap: 6 }}>
                    {(planResult.recommendations?.weatherPrecautions || []).map((line, i) => (
                      <div key={i}>• {line}</div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Row 2 (2-Col Desktop): Irrigation Management + Nutrient Management */}
              <div className="report-grid-2">
                <div className="advisory-card">
                  <h3 className="advisory-heading">
                    <Droplets size={20} />
                    <span>{planResult.sectionLabels?.C || 'Irrigation Management'}</span>
                  </h3>
                  {(planResult.recommendations?.irrigationManagement || []).map((line, i) => (
                    <div key={i}>• {line}</div>
                  ))}
                </div>

                <div className="advisory-card">
                  <h3 className="advisory-heading">
                    <FlaskConical size={20} />
                    <span>{planResult.sectionLabels?.D || 'Nutrient Management'}</span>
                  </h3>
                  {(planResult.recommendations?.nutrientManagement || []).map((line, i) => (
                    <div key={i}>• {line}</div>
                  ))}
                </div>
              </div>

              {/* Row 3 (2-Col Desktop): Disease Prevention + Harvest & Storage */}
              <div className="report-grid-2">
                <div className="advisory-card">
                  <h3 className="advisory-heading">
                    <ShieldCheck size={20} />
                    <span>{planResult.sectionLabels?.F || 'Disease Prevention'}</span>
                  </h3>
                  <div>{planResult.recommendations?.diseasePrevention?.generalGuidance}</div>
                  <div className="advisory-card advisory-card-warn" style={{ padding: 12, fontSize: 15 }}>
                    {planResult.recommendations?.diseasePrevention?.experimentalScanNote}
                  </div>
                  {(planResult.recommendations?.diseasePrevention?.practices || []).map((line, i) => (
                    <div key={i}>• {line}</div>
                  ))}
                </div>

                <div className="advisory-card">
                  <h3 className="advisory-heading">
                    <Warehouse size={20} />
                    <span>{planResult.sectionLabels?.I || 'Harvest & Storage Planning'}</span>
                  </h3>
                  <p style={{ margin: 0 }}>{planResult.recommendations?.harvestAndStorage}</p>
                </div>
              </div>

              {/* Section G: Seven-Day Action Plan Checklist */}
              <div className="advisory-card">
                <h3 className="advisory-heading">
                  <CalendarDays size={20} />
                  <span>{planResult.sectionLabels?.G || 'Seven-Day Farming Action Plan'}</span>
                </h3>
                <div className="stack" style={{ gap: 10 }}>
                  {(planResult.sevenDayPlan || []).map((d, idx) => (
                    <label
                      key={d.date}
                      className={`checklist-item ${d.completed ? 'completed' : ''}`}
                      style={{ borderColor: '#DCE5D8' }}
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(d.completed)}
                        onChange={() => handleToggleChecklist(idx)}
                      />
                      <div className="stack" style={{ gap: 4, width: '100%' }}>
                        <div className="row" style={{ justifyContent: 'space-between' }}>
                          <strong style={{ color: '#14532D' }}>
                            Day {d.dayNumber} ({d.date}) — {d.activity}
                          </strong>
                          <PriorityBadge priority={d.priority} label={d.priorityLabel} />
                        </div>
                        <div style={{ fontSize: 15 }}>{d.reason}</div>
                        <div className="muted" style={{ fontSize: 14 }}>
                          Forecast: {d.forecastSummary || d.weatherCondition || 'Local check'} · Prerequisites: {d.prerequisites}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* Section H: Budget Management */}
              <div className="advisory-card">
                <h3 className="advisory-heading">
                  <IndianRupee size={20} />
                  <span>{planResult.sectionLabels?.H || 'Budget Management'}</span>
                </h3>
                <div className="row" style={{ gap: 14 }}>
                  <Tag className="creambg">
                    Budget:{' '}
                    {planResult.budgetManagement?.availableBudgetINR != null
                      ? formatINR(planResult.budgetManagement.availableBudgetINR)
                      : 'Not entered'}
                  </Tag>
                  <Tag className="skybg">
                    Entered Costs: {formatINR(planResult.budgetManagement?.enteredExpensesTotalINR || 0)}
                  </Tag>
                  <Tag className="limebg">
                    Remaining:{' '}
                    {planResult.budgetManagement?.remainingBudgetINR != null
                      ? formatINR(planResult.budgetManagement.remainingBudgetINR)
                      : 'N/A'}
                  </Tag>
                  {planResult.budgetManagement?.costPerAcreINR != null && (
                    <Tag className="yellow">
                      Cost/Acre: {formatINR(planResult.budgetManagement.costPerAcreINR)}
                    </Tag>
                  )}
                </div>
                <div className="muted" style={{ fontSize: 15 }}>
                  {planResult.recommendations?.budgetManagement?.notes}
                </div>
                {budgetChartData.length > 0 && (
                  <div style={{ width: '100%', height: 220 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={budgetChartData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="label" />
                        <YAxis />
                        <Tooltip />
                        <Bar dataKey="amount" fill="#14532D" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* Section J: Sources & Limitations */}
              <div className="advisory-card">
                <h3 className="advisory-heading">
                  <BookOpen size={20} />
                  <span>{planResult.sectionLabels?.J || 'Sources & Limitations'}</span>
                </h3>
                {(planResult.sources || []).length > 0 ? (
                  <div className="stack" style={{ gap: 8 }}>
                    <strong style={{ color: '#14532D' }}>{t('reportSourcesTitle')}:</strong>
                    {planResult.sources.map((s) => (
                      <div key={s.title || s.sourceTitle} style={{ fontSize: 15 }}>
                        <a href={s.url || s.sourceUrl} target="_blank" rel="noopener noreferrer" className="row" style={{ gap: 6, color: '#14532D', fontWeight: 600 }}>
                          <ExternalLink size={15} />
                          <span>{s.title || s.sourceTitle}</span>
                        </a>
                        <div className="muted" style={{ fontSize: 13 }}>Retrieved: {s.retrievedAt || s.retrievalDate}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="advisory-card advisory-card-warn" style={{ padding: 12 }}>
                    No crop-specific KB entry for this crop; general verified practices applied.
                  </div>
                )}
                <div className="stack" style={{ gap: 6, marginTop: 6 }}>
                  <strong style={{ color: '#14532D' }}>{t('reportAssumptionsTitle')}:</strong>
                  {(planResult.assumptions || []).map((a, i) => (
                    <div key={`a-${i}`} style={{ fontSize: 15 }}>• {a}</div>
                  ))}
                  {(planResult.safetyWarnings || []).map((w, i) => (
                    <div key={`w-${i}`} className="advisory-card advisory-card-warn" style={{ padding: 12, fontSize: 15 }}>
                      {w}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Interactive 3D Miniature Agricultural Farm Diorama (non-blocking visual aid) */}
          <div className="no-print">
            <LazyMiniatureFarm3D />
          </div>

          {/* Saved Local Plan History Section */}
          <div className="panel stack no-print">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 className="row" style={{ margin: 0, gap: 8 }}>
                <History size={18} />
                {t('decPlanHistory')} ({savedPlans.length})
              </h3>
              <span className="muted" style={{ fontSize: 12 }}>
                {syncStatus.message}
              </span>
            </div>

            {savedPlans.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>
                No locally saved farm plans yet. Generate a plan and click &ldquo;{t('decSavePlan')}&rdquo; to keep it here.
              </p>
            ) : (
              <div className="stack" style={{ gap: 10 }}>
                {savedPlans.map((rec) => {
                  const doneCount = (rec.plan?.sevenDayPlan || []).filter((d) => d.completed).length;
                  const totalTasks = (rec.plan?.sevenDayPlan || []).length;
                  return (
                    <div
                      key={rec.planId}
                      className={`panel creambg ${activeSavedId === rec.planId ? 'limebg' : ''}`}
                      style={{ padding: 12 }}
                    >
                      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <strong>
                            {rec.crop} · {rec.acres} acres · {rec.location}
                          </strong>
                          <div className="muted" style={{ fontSize: 12 }}>
                            ID: {rec.planId} · {new Date(rec.savedAt).toLocaleString()} · Tasks: {doneCount}/{totalTasks}
                          </div>
                        </div>
                        <div className="row" style={{ gap: 8 }}>
                          <button
                            type="button"
                            className="btn sm dark"
                            onClick={() => handleOpenSavedPlan(rec)}
                          >
                            {t('decReopenPlan')}
                          </button>
                          <button
                            type="button"
                            className="btn sm sky"
                            onClick={() => handleRegenerateSavedPlan(rec)}
                          >
                            <RotateCcw size={14} />
                            {t('decRegenFreshWeather')}
                          </button>
                          <button
                            type="button"
                            className="btn sm pink"
                            aria-label={`Delete ${rec.planId}`}
                            onClick={() => setSavedPlans(deleteSavedDecisionPlan(rec.planId))}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <Note tone="pinkbg">{t('aiPlanDisclaimer')}</Note>
        </div>
      ) : (
        /* TAB 2: SPRAY CALCULATOR (Preserved Safety Guard + Verified Dosage Math) */
        <div className="split">
          <form className="panel stack" onSubmit={handleCalculateSpray} noValidate>
            <h2>{t('spray')}</h2>
            <Note>{t('labelOnly')}</Note>
            {latestScan && (
              <div className={`notice ${isScanDiagnosisBlocked(latestScan) ? 'pinkbg' : 'limebg'}`}>
                <strong>
                  {t('result')}: {latestScan.cropName} — {latestScan.rawLabel || latestScan.diseaseKey}
                  {latestScan.confidence !== null ? ` (${latestScan.confidence}%)` : ''}
                  {isScanDiagnosisBlocked(latestScan) ? ` — ${t('diagnosisWithheldBadge')}` : ''}
                </strong>
                {isScanDiagnosisBlocked(latestScan) && (
                  <div className="muted" style={{ fontSize: 12 }}>
                    {t('treatmentLockedNotice')}
                  </div>
                )}
              </div>
            )}

            <div className="fields">
              <Field label={t('cropDisease')} required>
                {sprayCrop === '__latest_scan__' && latestScan ? (
                  <div className="stack" style={{ gap: 6 }}>
                    <input value={latestScan.rawLabel || latestScan.diseaseKey} readOnly />
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() => setSprayCrop('')}
                    >
                      {t('select')}
                    </button>
                  </div>
                ) : (
                  <SampleSelect
                    value={sprayCrop}
                    onChange={(e) => {
                      setSprayCrop(e.target.value);
                      setSprayResult(null);
                      setSprayError('');
                    }}
                  />
                )}
              </Field>

              <Field label={t('acres')} required>
                <input
                  type="number"
                  step="any"
                  min="0.1"
                  max="1000"
                  value={sprayAcres}
                  onChange={(e) => setSprayAcres(e.target.value)}
                  placeholder="0.1 - 1000"
                />
              </Field>

              <Field label={t('budgetLevel')}>
                <select value={budgetLevel} onChange={(e) => setBudgetLevel(e.target.value)}>
                  {['budgetLow', 'budgetMedium', 'budgetHigh'].map((b) => (
                    <option key={b} value={b}>
                      {t(b)}
                    </option>
                  ))}
                </select>
              </Field>

              <Field
                label={t('verifiedProduct')}
                required={
                  !(sprayCrop === '__latest_scan__'
                    ? latestScan?.healthy
                    : DISEASE_META[sprayCrop]?.healthy)
                }
              >
                <input
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  maxLength={100}
                  disabled={Boolean(
                    sprayCrop === '__latest_scan__'
                      ? latestScan?.healthy
                      : DISEASE_META[sprayCrop]?.healthy
                  )}
                  placeholder="Label-approved product"
                />
              </Field>

              <Field
                label={t('water')}
                required={
                  !(sprayCrop === '__latest_scan__'
                    ? latestScan?.healthy
                    : DISEASE_META[sprayCrop]?.healthy)
                }
              >
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  max="10000"
                  value={waterPerAcre}
                  onChange={(e) => setWaterPerAcre(e.target.value)}
                  disabled={Boolean(
                    sprayCrop === '__latest_scan__'
                      ? latestScan?.healthy
                      : DISEASE_META[sprayCrop]?.healthy
                  )}
                  placeholder="e.g. 200"
                />
              </Field>

              <Field
                label={t('dose')}
                required={
                  !(sprayCrop === '__latest_scan__'
                    ? latestScan?.healthy
                    : DISEASE_META[sprayCrop]?.healthy)
                }
              >
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  max="1000"
                  value={labelDose}
                  onChange={(e) => setLabelDose(e.target.value)}
                  disabled={Boolean(
                    sprayCrop === '__latest_scan__'
                      ? latestScan?.healthy
                      : DISEASE_META[sprayCrop]?.healthy
                  )}
                  placeholder="e.g. 2"
                />
              </Field>

              <Field
                label={t('cost')}
                required={
                  !(sprayCrop === '__latest_scan__'
                    ? latestScan?.healthy
                    : DISEASE_META[sprayCrop]?.healthy)
                }
              >
                <input
                  type="number"
                  step="any"
                  min="0"
                  max="1000000"
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value)}
                  disabled={Boolean(
                    sprayCrop === '__latest_scan__'
                      ? latestScan?.healthy
                      : DISEASE_META[sprayCrop]?.healthy
                  )}
                  placeholder="e.g. 500"
                />
              </Field>
            </div>

            <ErrorCard message={sprayError} />

            <button type="submit" className="btn lime">
              <FlaskConical size={16} />
              {t('calculate')}
            </button>
          </form>

          <div className="stack">
            <div className="terminal-box">
              <div className="terminal-head">
                <span className="row" style={{ gap: 6 }}>
                  <Terminal size={14} />
                  krishimitra@spray-calculator:~$
                </span>
                <Tag className="pinkbg">{t(budgetLevel)}</Tag>
              </div>
              <div className="terminal-body" aria-live="polite">
                {sprayResult ? formatSprayTerminalText() : `> ${t('empty')}\n> ${t('labelOnly')}`}
              </div>
            </div>

            {sprayResult && (
              <div className="ctas">
                <button
                  type="button"
                  className="btn sm dark"
                  onClick={() => {
                    navigator.clipboard?.writeText(formatSprayTerminalText());
                    setCopiedSpray(true);
                    setTimeout(() => setCopiedSpray(false), 1800);
                  }}
                >
                  {copiedSpray ? <Check size={14} /> : <Copy size={14} />}
                  {copiedSpray ? t('copied') : t('copy')}
                </button>
                <button
                  type="button"
                  className="btn sm yellow"
                  onClick={() =>
                    downloadText(
                      `krishimitra-spray-${sprayResult.diseaseKey}.txt`,
                      formatSprayTerminalText()
                    )
                  }
                >
                  <Download size={14} />
                  {t('downloadReport')}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </Shell>
  );
}
