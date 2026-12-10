import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dict, db, primaryPages, secondaryPages, answer } from '../lib/i18n.js';
import { INDIA_STATES_AND_UTS } from '../lib/indiaLocations.js';
import { V3_SCHEMES } from '../lib/v3data.js';
import {
  sprayMath,
  validateFarmPlanInput,
  calcProfitMetrics,
  calcSellStrategy,
  generateCalendarTasks,
  compareSelectedCrop,
  isScanDiagnosisBlocked,
} from '../lib/tools.js';

test('nine languages cover the exact same translation keys and chatbot answers', () => {
  assert.equal(Object.keys(dict).length, 9);
  assert.equal(Object.keys(answer).length, 9);
  const enKeys = Object.keys(dict.en).sort();
  assert.ok(enKeys.length > 230);
  for (const [lang, d] of Object.entries(dict)) {
    assert.deepEqual(Object.keys(d).sort(), enKeys, `Key mismatch in ${lang}`);
    assert.ok(Object.values(d).every(Boolean), `Empty value in ${lang}`);
  }
});

test('primary navigation has exact 9 pages in order plus preserved routes', () => {
  assert.deepEqual(primaryPages, [
    'home',
    'detect',
    'dashboard',
    'decision',
    'weather',
    'mandi',
    'crop-calendar',
    'farm-economics',
    'farmer-support',
  ]);
  for (const req of ['live', 'profit-tracker', 'sell-strategy', 'govt-schemes', 'experts', 'store', 'chatbot', 'login', 'profile', 'settings', 'alerts', 'admin']) {
    assert.ok(secondaryPages.includes(req), `Missing secondary route ${req}`);
  }
});

test('label based spray arithmetic and acreage bounds 0.1 to 1000', () => {
  assert.equal(db.length, 15);
  assert.deepEqual(sprayMath({ acres: 2, water: 100, dose: 2, price: 500 }), {
    water: 200,
    product: 0.4,
    cost: 200,
    costPerAcre: 100,
  });
  assert.throws(() => sprayMath({ acres: -2, water: 100, dose: 2, price: 500 }));
  assert.throws(() => sprayMath({ acres: 0.05, water: 100, dose: 2, price: 500 }));
  assert.throws(() => sprayMath({ acres: 1001, water: 100, dose: 2, price: 500 }));
  assert.throws(() => sprayMath({ acres: 2, water: 100, dose: 2, price: '' }));
});

test('farm plan validation checks mandatory fields, acreage, and future dates', () => {
  assert.deepEqual(
    validateFarmPlanInput({ crop: '', acres: 2, location: 'Nashik' }, '2026-04-01'),
    { ok: false, code: 'missing_required' }
  );
  assert.deepEqual(
    validateFarmPlanInput({ crop: 'Wheat', acres: 1500, location: 'Karnal' }, '2026-04-01'),
    { ok: false, code: 'invalid_acres' }
  );
  assert.deepEqual(
    validateFarmPlanInput(
      { crop: 'Wheat', acres: 3, location: 'Karnal', lastIrrigationDate: '2026-04-05' },
      '2026-04-01'
    ),
    { ok: false, code: 'future_date' }
  );
  assert.deepEqual(
    validateFarmPlanInput(
      { crop: 'Wheat', acres: 3, location: 'Karnal', lastIrrigationDate: '2026-03-20' },
      '2026-04-01'
    ),
    { ok: true }
  );
});

test('profit tracker, sell strategy with expected loss %, and calendar math', () => {
  const pm = calcProfitMetrics({
    acres: 2,
    expenses: [{ amount: 5000 }, { amount: 3000 }],
    incomes: [{ quantity: 10, price: 1200, otherIncome: 500 }],
  });
  assert.equal(pm.totalInvestment, 8000);
  assert.equal(pm.totalRevenue, 12500);
  assert.equal(pm.netProfit, 4500);
  assert.equal(pm.costPerAcre, 4000);
  assert.equal(pm.breakEvenPrice, 800);

  const ss = calcSellStrategy({
    quantity: 10,
    currentPrice: 2000,
    storageAvailable: true,
    storageCost: 1500,
    transportCost: 500,
    futurePrice: 2500,
    expectedLossPct: 10,
  });
  assert.equal(ss.netNow, 19500);
  assert.equal(ss.effectiveQty, 9);
  assert.equal(ss.netFuture, 20500);

  const tasks = generateCalendarTasks({ crop: 'Rice', sowingDate: '2026-06-15' });
  assert.equal(tasks.length, 8);
  assert.equal(tasks[0].date, '2026-06-15');
});

test('all 36 states/UTs and 18 verified schemes exist with valid assets', () => {
  assert.equal(INDIA_STATES_AND_UTS.length, 36);
  assert.equal(INDIA_STATES_AND_UTS.filter((s) => s.type === 'state').length, 28);
  assert.equal(INDIA_STATES_AND_UTS.filter((s) => s.type === 'ut').length, 8);
  assert.ok(V3_SCHEMES.length >= 18);
  for (const s of V3_SCHEMES) {
    assert.ok(s.url.startsWith('https://'));
    assert.ok(s.image.startsWith('/images/schemes/'));
  }
});

test('crop selection comparison and uncertainty/mismatch treatment locking', () => {
  assert.deepEqual(compareSelectedCrop('auto', 'Tomato'), {
    selectedCrop: 'auto',
    cropMatch: null,
    cropMismatch: false,
  });
  assert.deepEqual(compareSelectedCrop('Tomato', 'Tomato'), {
    selectedCrop: 'Tomato',
    cropMatch: true,
    cropMismatch: false,
  });
  assert.deepEqual(compareSelectedCrop('Rice', 'Tomato'), {
    selectedCrop: 'Rice',
    cropMatch: false,
    cropMismatch: true,
  });

  assert.equal(isScanDiagnosisBlocked({ uncertain: true, cropMismatch: false, oodWarning: false }), true);
  assert.equal(isScanDiagnosisBlocked({ uncertain: false, cropMismatch: true, oodWarning: false }), true);
  assert.equal(isScanDiagnosisBlocked({ uncertain: false, cropMismatch: false, oodWarning: true }), true);
  assert.equal(isScanDiagnosisBlocked({ uncertain: false, cropMismatch: false, oodWarning: false, diagnosisConfirmed: true }), false);
});
