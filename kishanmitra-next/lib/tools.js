import { db } from './i18n.js';

export function matchFilename(name) {
  const n = String(name).trim().toLowerCase();
  if (!/\.(jpe?g|png|webp)$/.test(n)) return '';
  const key = n.replace(/\.(jpe?g|png|webp)$/, '').replace(/[\s-]+/g, '_');
  return db.includes(key) ? key : '';
}

export function validateAcreage(acres) {
  if (acres === '' || acres === null || acres === undefined) return false;
  const a = Number(acres);
  return Number.isFinite(a) && a >= 0.1 && a <= 1000;
}

export function sprayMath({ acres, water, dose, price }) {
  const a = Number(acres);
  const w = Number(water);
  const d = Number(dose);
  const p = Number(price);
  if (
    [acres, water, dose, price].some((v) => v === '' || v === null || v === undefined) ||
    ![a, w, d, p].every(Number.isFinite) ||
    a < 0.1 ||
    a > 1000 ||
    w <= 0 ||
    w > 10000 ||
    d <= 0 ||
    d > 1000 ||
    p < 0 ||
    p > 1000000
  ) {
    throw new Error('invalid');
  }
  const totalWater = a * w;
  const product = (totalWater * d) / 1000;
  const cost = product * p;
  const costPerAcre = cost / a;
  return {
    water: totalWater,
    product,
    cost,
    costPerAcre,
  };
}

export function validateFarmPlanInput(data, todayISO) {
  const today = todayISO || new Date().toISOString().slice(0, 10);
  const required = ['crop', 'acres', 'location'];
  for (const key of required) {
    if (!String(data[key] ?? '').trim()) {
      return { ok: false, code: 'missing_required' };
    }
  }
  const a = Number(data.acres);
  if (!Number.isFinite(a) || a < 0.1 || a > 1000) {
    return { ok: false, code: 'invalid_acres' };
  }
  if (data.budget !== '' && data.budget !== undefined && data.budget !== null) {
    const b = Number(data.budget);
    if (!Number.isFinite(b) || b < 0 || b > 100000000) {
      return { ok: false, code: 'invalid_number' };
    }
  }
  if (data.lastIrrigationDate && data.lastIrrigationDate > today) {
    return { ok: false, code: 'future_date' };
  }
  if (data.lastSprayDate && data.lastSprayDate > today) {
    return { ok: false, code: 'future_date' };
  }
  return { ok: true };
}

export function calcProfitMetrics({ expenses = [], incomes = [], acres = 1 }) {
  const totalInvestment = expenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const totalRevenue = incomes.reduce((sum, item) => {
    const qty = Number(item.quantity) || 0;
    const price = Number(item.price) || 0;
    const other = Number(item.otherIncome) || 0;
    return sum + qty * price + other;
  }, 0);
  const totalHarvestQty = incomes.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  const netProfit = totalRevenue - totalInvestment;
  const profitMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;
  const validAcres = Number(acres) > 0 ? Number(acres) : 0;
  const costPerAcre = validAcres > 0 ? totalInvestment / validAcres : 0;
  const breakEvenPrice = totalHarvestQty > 0 ? totalInvestment / totalHarvestQty : 0;
  const roi = totalInvestment > 0 ? (netProfit / totalInvestment) * 100 : 0;
  return {
    totalInvestment,
    totalRevenue,
    netProfit,
    profitMargin,
    costPerAcre,
    breakEvenPrice,
    roi,
    totalHarvestQty,
  };
}

export function calcSellStrategy({
  quantity,
  currentPrice,
  storageAvailable,
  storageCost,
  transportCost,
  futurePrice,
  expectedLossPct = 0,
}) {
  const qty = Number(quantity);
  const cur = Number(currentPrice);
  const stCost = storageAvailable ? Number(storageCost || 0) : 0;
  const trCost = Number(transportCost || 0);
  const fut = Number(futurePrice);
  const lossPct = storageAvailable ? Number(expectedLossPct || 0) : 0;
  if (
    ![qty, cur, stCost, trCost, fut, lossPct].every(Number.isFinite) ||
    qty <= 0 ||
    cur < 0 ||
    stCost < 0 ||
    trCost < 0 ||
    fut < 0 ||
    lossPct < 0 ||
    lossPct >= 100
  ) {
    throw new Error('invalid');
  }
  const grossNow = qty * cur;
  const netNow = grossNow - trCost;
  const effectiveQty = qty * (1 - lossPct / 100);
  const grossFuture = effectiveQty * fut;
  const netFuture = storageAvailable ? grossFuture - stCost - trCost : null;
  const breakEvenFuturePrice =
    storageAvailable && effectiveQty > 0 ? (grossNow + stCost) / effectiveQty : cur;
  const difference = netFuture !== null ? netFuture - netNow : 0;
  return {
    grossNow,
    netNow,
    effectiveQty,
    lossPct,
    grossFuture: storageAvailable ? grossFuture : null,
    netFuture,
    storageCost: stCost,
    transportCost: trCost,
    breakEvenFuturePrice,
    difference,
  };
}

export function addDaysISO(baseISO, days) {
  const base = new Date(baseISO + 'T00:00:00Z');
  if (Number.isNaN(base.getTime())) return baseISO;
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

export function generateCalendarTasks({ crop, sowingDate, location, season, acres }) {
  if (!sowingDate) return [];
  const normCrop = normalizeCropKey(crop);
  const offsetMap = normCrop.includes('tomato')
    ? [0, 7, 14, 25, 35, 50, 65, 80]
    : normCrop.includes('potato')
    ? [0, 10, 18, 28, 40, 55, 70, 95]
    : normCrop.includes('rice') || normCrop.includes('paddy')
    ? [0, 10, 18, 25, 42, 60, 80, 120]
    : [0, 7, 15, 22, 30, 45, 60, 105];

  const stages = [
    { offset: offsetMap[0], kind: 'sowing', stage: 'sowing', labelKey: 'calTaskSowing' },
    { offset: offsetMap[1], kind: 'inspection', stage: 'germination', labelKey: 'calTaskEmergence' },
    { offset: offsetMap[2], kind: 'irrigation', stage: 'vegetative', labelKey: 'calTaskIrrigation1' },
    { offset: offsetMap[3], kind: 'fertilizer', stage: 'vegetative', labelKey: 'calTaskFertilizer1' },
    { offset: offsetMap[4], kind: 'pest', stage: 'flowering', labelKey: 'calTaskPestMonitor' },
    { offset: offsetMap[5], kind: 'irrigation', stage: 'flowering', labelKey: 'calTaskIrrigation2' },
    { offset: offsetMap[6], kind: 'inspection', stage: 'fruiting', labelKey: 'calTaskMidInspection' },
    { offset: offsetMap[7], kind: 'harvest', stage: 'harvest', labelKey: 'calTaskHarvest' },
  ];
  return stages.map((st, idx) => ({
    id: `tpl-${sowingDate}-${idx}`,
    titleKey: st.labelKey,
    crop: crop || 'Crop',
    location: location || '',
    season: season || '',
    acres: acres || '',
    category: st.kind,
    stage: st.stage,
    date: addDaysISO(sowingDate, st.offset),
    completed: false,
    reminder: true,
    isTemplate: true,
  }));
}

export function formatINR(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '₹0';
  return '₹' + num.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

export function normalizeCropKey(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function compareSelectedCrop(selectedCrop, predictedCrop) {
  const rawSel = String(selectedCrop || 'auto').trim();
  const selNorm = normalizeCropKey(rawSel);
  if (!selNorm || selNorm === 'auto' || selNorm === 'auto detect' || selNorm === 'auto_detect') {
    return { selectedCrop: 'auto', cropMatch: null, cropMismatch: false };
  }
  const predNorm = normalizeCropKey(predictedCrop);
  if (!predNorm) {
    return { selectedCrop: rawSel, cropMatch: null, cropMismatch: false };
  }
  const matched = selNorm === predNorm;
  return {
    selectedCrop: rawSel,
    cropMatch: matched,
    cropMismatch: !matched,
  };
}

export function isScanDiagnosisBlocked(scan) {
  if (!scan) return true;
  return Boolean(
    scan.uncertain ||
      scan.cropMismatch ||
      scan.oodWarning ||
      scan.leafValidation?.is_leaf === false ||
      scan.diagnosisConfirmed === false
  );
}
