/**
 * Layer A (Farmer Context) & Layer C (Deterministic Rule Engine) for KrishiMitra AI.
 * Strictly deterministic: never invents chemical doses, yields, prices, or weather data.
 */
import { retrieveVerifiedKnowledge, normalizeDecisionCropId } from './knowledgeBase.js';

export const PRIORITY_ORDER = ['urgent', 'high', 'recommended', 'optional'];

export function sanitizeShortText(val, maxLen = 200) {
  return String(val ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function daysBetweenISO(startISO, endISO) {
  if (!startISO || !endISO) return null;
  const a = new Date(`${startISO}T00:00:00Z`);
  const b = new Date(`${endISO}T00:00:00Z`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
  return Math.floor((b.getTime() - a.getTime()) / 86400000);
}

function isValidISODate(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(str || ''))) return false;
  const d = new Date(`${str}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === str;
}

export function addDaysUTC(baseISO, offset) {
  const d = new Date(`${baseISO}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return baseISO;
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

export function validateHybridDecisionInput(body, todayISO) {
  const today = todayISO || new Date().toISOString().slice(0, 10);
  if (!body || typeof body !== 'object') {
    return { ok: false, code: 'invalid_input', message: 'Invalid request payload.' };
  }

  const cropRaw = sanitizeShortText(body.crop || body.cropType, 80);
  const locRaw = sanitizeShortText(body.location, 120);
  if (!cropRaw || !locRaw) {
    return { ok: false, code: 'missing_required', message: 'Crop and Location are required.' };
  }

  const acres = Number(body.acres);
  if (body.acres === '' || body.acres === null || body.acres === undefined || !Number.isFinite(acres) || acres < 0.1 || acres > 1000) {
    return { ok: false, code: 'invalid_acres', message: 'Land area must be between 0.1 and 1000 acres.' };
  }

  if (body.budget !== '' && body.budget !== null && body.budget !== undefined) {
    const b = Number(body.budget);
    if (!Number.isFinite(b) || b < 0 || b > 100000000) {
      return { ok: false, code: 'invalid_number', message: 'Budget must be a non-negative number.' };
    }
  }

  const dateFields = [
    ['lastIrrigationDate', 'Last irrigation date'],
    ['lastSprayDate', 'Last spray date'],
    ['sowingDate', 'Sowing date'],
  ];
  for (const [k, label] of dateFields) {
    const v = String(body[k] || '').trim();
    if (!v || v.toLowerCase() === 'unknown') continue;
    if (!isValidISODate(v)) {
      return { ok: false, code: 'invalid_date', message: `${label} must be a valid YYYY-MM-DD date.` };
    }
    if (v > today) {
      return { ok: false, code: 'future_date', message: `${label} cannot be in the future.` };
    }
  }

  if (body.soilTest && typeof body.soilTest === 'object') {
    const phRaw = body.soilTest.ph;
    if (phRaw !== '' && phRaw !== null && phRaw !== undefined) {
      const ph = Number(phRaw);
      if (!Number.isFinite(ph) || ph < 2.5 || ph > 10.5) {
        return { ok: false, code: 'invalid_soil_ph', message: 'Soil pH must be between 2.5 and 10.5.' };
      }
    }
    const ocRaw = body.soilTest.organicCarbonPct;
    if (ocRaw !== '' && ocRaw !== null && ocRaw !== undefined) {
      const oc = Number(ocRaw);
      if (!Number.isFinite(oc) || oc < 0 || oc > 15) {
        return { ok: false, code: 'invalid_number', message: 'Organic carbon (%) must be between 0 and 15.' };
      }
    }
  }

  if (body.inputPrices && typeof body.inputPrices === 'object') {
    for (const k of ['seeds', 'fertilizers', 'irrigationWater', 'labor', 'other']) {
      const v = body.inputPrices[k];
      if (v !== '' && v !== null && v !== undefined) {
        const num = Number(v);
        if (!Number.isFinite(num) || num < 0 || num > 50000000) {
          return { ok: false, code: 'invalid_number', message: `Expense value for ${k} must be non-negative.` };
        }
      }
    }
  }

  return { ok: true };
}

function estimateStageFromAge(cropId, ageDays) {
  if (ageDays === null || ageDays < 0) return null;
  if (cropId === 'mango') return null; // Perennial orchard trees depend on pruning/season, not sowing age
  if (ageDays <= 25) return 'nursery_sowing';
  if (ageDays <= 55) return 'vegetative';
  if (ageDays <= 80) return 'flowering';
  if (ageDays <= 105) return 'fruiting_grain_fill';
  return 'maturity_harvest';
}

export function buildDeterministicDecisionPlan({ input, weatherData, todayISO }) {
  const today = todayISO || new Date().toISOString().slice(0, 10);
  const acres = Number(input.acres);
  const cropRaw = sanitizeShortText(input.crop || input.cropType, 80);
  const cropId = normalizeDecisionCropId(cropRaw);
  const locationRaw = sanitizeShortText(input.location, 120);
  const soilType = sanitizeShortText(input.soilType || 'unknown', 40) || 'unknown';
  const waterAvailability = sanitizeShortText(input.waterAvailability || 'unknown', 40) || 'unknown';
  const season = sanitizeShortText(input.season || 'unknown', 40) || 'unknown';
  const experience = sanitizeShortText(input.experience || 'unknown', 40) || 'unknown';
  const irrigationMethod = sanitizeShortText(input.irrigationMethod || 'unknown', 40) || 'unknown';
  const previousCrop = sanitizeShortText(input.previousCrop || 'unknown', 80) || 'unknown';
  const cropCondition = sanitizeShortText(input.cropCondition || 'unknown', 60) || 'unknown';
  const farmerConcerns = sanitizeShortText(input.farmerConcerns || '', 500);

  const sowingDate = input.sowingDate && input.sowingDate !== 'unknown' ? String(input.sowingDate) : '';
  const lastIrrigationDate =
    input.lastIrrigationDate && input.lastIrrigationDate !== 'unknown' ? String(input.lastIrrigationDate) : '';
  const lastSprayDate =
    input.lastSprayDate && input.lastSprayDate !== 'unknown' ? String(input.lastSprayDate) : '';

  const cropAgeDays = sowingDate ? daysBetweenISO(sowingDate, today) : null;
  const daysSinceIrrigation = lastIrrigationDate ? daysBetweenISO(lastIrrigationDate, today) : null;
  const daysSinceSpray = lastSprayDate ? daysBetweenISO(lastSprayDate, today) : null;

  const missingInformation = [];
  const assumptions = [];
  const safetyWarnings = [
    'Agricultural decision support only — verify chemical labels and consult your local Raitha Samparka Kendra (RSK) / KVK officer (1800-180-1551) before applying treatments.',
  ];

  let growthStage = sanitizeShortText(input.growthStage || 'unknown', 40) || 'unknown';
  let growthStageSource = 'user_selected';
  if (growthStage === 'unknown' && cropAgeDays !== null) {
    const inferred = estimateStageFromAge(cropId, cropAgeDays);
    if (inferred) {
      growthStage = inferred;
      growthStageSource = 'inferred_from_sowing_date';
      assumptions.push(
        `Growth stage (${inferred}) inferred approximately from ${cropAgeDays} days since sowing (${sowingDate}). Confirm visually in field.`
      );
    }
  }
  if (growthStage === 'unknown') missingInformation.push('Current crop growth stage');
  if (!sowingDate) missingInformation.push('Sowing / plantation date (exact crop age unavailable)');
  if (!lastIrrigationDate) missingInformation.push('Last irrigation date');
  if (!lastSprayDate) missingInformation.push('Last spray date');
  if (soilType === 'unknown') missingInformation.push('Soil type');
  if (waterAvailability === 'unknown') missingInformation.push('Water availability level');
  if (irrigationMethod === 'unknown') missingInformation.push('Irrigation method');
  if (locationRaw.toLowerCase() === 'unknown') missingInformation.push('Exact farm location');

  // Soil test context
  const soilTestInput = input.soilTest && typeof input.soilTest === 'object' ? input.soilTest : {};
  const soilPh = soilTestInput.ph !== '' && soilTestInput.ph !== undefined && soilTestInput.ph !== null ? Number(soilTestInput.ph) : null;
  const soilOc =
    soilTestInput.organicCarbonPct !== '' &&
    soilTestInput.organicCarbonPct !== undefined &&
    soilTestInput.organicCarbonPct !== null
      ? Number(soilTestInput.organicCarbonPct)
      : null;
  const hasSoilLab = soilPh !== null || soilOc !== null || Boolean(soilTestInput.nitrogenLevel || soilTestInput.phosphorusLevel || soilTestInput.potassiumLevel);
  if (!hasSoilLab) {
    missingInformation.push('Laboratory soil test values (Soil Health Card)');
  }

  // Layer B: Retrieve Verified Knowledge Base Guidance
  const kb = retrieveVerifiedKnowledge({ crop: cropRaw, growthStage });
  if (!kb.cropSupported) {
    safetyWarnings.push(
      `Crop "${cropRaw}" is outside the verified crop Knowledge Base (${kb.cropId}). Only general soil, water, and scouting practices are provided; no crop-specific chemical or fertilizer dose is generated.`
    );
  }

  // Weather analysis (live Open-Meteo or unavailable)
  const wLive = weatherData?.status === 'live' && weatherData?.current;
  const fc = Array.isArray(weatherData?.forecast) ? weatherData.forecast : [];
  if (!wLive) {
    missingInformation.push('Live location weather forecast (API unavailable or location unrecognized)');
  }

  const cur = wLive ? weatherData.current : {};
  const maxRainProb48h = fc.slice(0, 2).reduce((mx, d) => Math.max(mx, Number(d.rainProbPct || 0)), 0);
  const sumRain48hMm = fc.slice(0, 2).reduce((sm, d) => sm + Number(d.rainSumMm || 0), 0);
  const maxTemp48h = fc.slice(0, 2).reduce((mx, d) => Math.max(mx, Number(d.tempMax ?? -99)), -99);
  const maxWind48h = fc.slice(0, 2).reduce((mx, d) => Math.max(mx, Number(d.windMaxKmh || 0)), 0);

  const rainLikely = wLive && (maxRainProb48h >= 60 || sumRain48hMm >= 10);
  const heatStress = wLive && maxTemp48h >= 36;
  const highWind = wLive && maxWind48h >= 20;
  const highHumidity = wLive && Number(cur.humidityPct || 0) >= 80;

  // Immediate & Prioritized Activities (Deterministic Priority Rules)
  const prioritizedActivities = [];
  const addActivity = (priority, title, reason, category) => {
    prioritizedActivities.push({ priority, title, reason, category });
  };

  if (cropCondition === 'wilting_dry') {
    addActivity(
      rainLikely ? 'high' : 'urgent',
      rainLikely
        ? 'Inspect topsoil moisture before irrigating (rain forecasted within 48h)'
        : 'Immediate root-zone moisture check and light supplementary irrigation',
      rainLikely
        ? `Crop shows wilting stress, but live forecast shows ${maxRainProb48h}% rain probability (${sumRain48hMm.toFixed(1)} mm/48h); check if rain provides adequate recharge first.`
        : 'Crop condition reported as wilting/dry; immediate root-zone moisture restoration prevents permanent stress.',
      'irrigation'
    );
  } else if (cropCondition === 'leaf_spots_yellowing' || cropCondition === 'pest_chewing') {
    addActivity(
      'urgent',
      'Inspect leaf undersides and isolate affected stems; consult RSK/KVK before spraying',
      `Visible field symptoms reported (${cropCondition.replace(/_/g, ' ')}). Experimental AI detection does NOT authorize pesticide selection; physical diagnosis confirms the true causal agent.`,
      'monitoring'
    );
  }

  if (rainLikely) {
    addActivity(
      'urgent',
      'Defer routine flood/sprinkler irrigation and clear surface drainage furrows',
      `Live Open-Meteo forecast indicates ${maxRainProb48h}% rain probability (${sumRain48hMm.toFixed(1)} mm over next 48h). Excess waterlogging damages feeder roots and washes away fertilizers.`,
      'weather'
    );
  }

  if (heatStress) {
    addActivity(
      'high',
      'Shift irrigation to early morning or evening and apply organic mulch cover',
      `Forecast peak temperature reaches ${maxTemp48h}°C (>= 36°C heat threshold), increasing midday evaporation and flower drop risk.`,
      'weather'
    );
  }

  if (highWind) {
    addActivity(
      'high',
      'Postpone foliar sprays until wind speed drops below 15 km/h',
      `Forecast wind speed reaches ${maxWind48h} km/h (>= 20 km/h drift risk).`,
      'weather'
    );
  }

  if (highHumidity) {
    addActivity(
      'high',
      'Increase physical foliage scouting under high humidity (meteorological watch)',
      `Ambient relative humidity is ${cur.humidityPct}% (>= 80%). Humid microclimates favor fungal spore germination — inspect lower canopy without assuming an outbreak.`,
      'disease_prevention'
    );
  }

  if (waterAvailability === 'waterScarce' && irrigationMethod === 'irrFlood') {
    addActivity(
      'high',
      'Switch from full surface flooding to alternate furrow / basin or micro-irrigation scheduling',
      'Water scarcity combined with flood irrigation causes high percolation/evaporation loss.',
      'water_conservation'
    );
  }

  if (!hasSoilLab) {
    addActivity(
      'recommended',
      'Collect representative topsoil sample for a government Soil Health Card test',
      'No laboratory Soil Health Card values were supplied; verified nutrient rates depend on soil pH, EC, and organic carbon.',
      'nutrition'
    );
  }

  if (!lastIrrigationDate) {
    addActivity(
      'recommended',
      'Check soil moisture manually at 5-8 cm root depth and log irrigation dates',
      'Last irrigation date was not supplied; physical finger-feel root-zone verification is required before irrigating.',
      'irrigation'
    );
  }

  // Experimental V1 disease scan safety integration
  const expScan = input.experimentalLatestScan && typeof input.experimentalLatestScan === 'object'
    ? input.experimentalLatestScan
    : null;
  let experimentalDiseaseNote = 'No experimental disease scan attached.';
  if (expScan && expScan.predictedClass) {
    experimentalDiseaseNote = `Experimental Disease Detector V1 attached (${expScan.predictedClass}, ${expScan.confidence ?? 'N/A'}%). Strictly UNCONFIRMED for chemical/pesticide decisions until independent field validation completes.`;
    safetyWarnings.push(
      'Experimental Disease Detector V1 output is displayed for awareness only. Pesticide choice and dosage require official agronomy confirmation.'
    );
  }

  // Budget Calculations (Deterministic, User-Entered Only)
  const availBudget =
    input.budget !== '' && input.budget !== null && input.budget !== undefined ? Number(input.budget) : null;
  const rawPrices = input.inputPrices && typeof input.inputPrices === 'object' ? input.inputPrices : {};
  const expenseItems = {
    seeds: Number(rawPrices.seeds) || 0,
    fertilizers: Number(rawPrices.fertilizers) || 0,
    irrigationWater: Number(rawPrices.irrigationWater) || 0,
    labor: Number(rawPrices.labor) || 0,
    other: Number(rawPrices.other) || 0,
  };
  const enteredExpensesTotal = Object.values(expenseItems).reduce((s, v) => s + v, 0);
  const anyExpensesEntered = Object.values(rawPrices).some(
    (v) => v !== '' && v !== null && v !== undefined && Number(v) > 0
  );
  if (availBudget === null) missingInformation.push('Available farm budget (INR)');
  if (!anyExpensesEntered) missingInformation.push('User-entered input costs (seeds, fertilizers, irrigation, labor)');

  const remainingBudget = availBudget !== null ? availBudget - enteredExpensesTotal : null;
  const costPerAcre = enteredExpensesTotal > 0 ? enteredExpensesTotal / acres : null;

  // Section C: Irrigation Management
  const irrigationGuidance = [];
  if (rainLikely) {
    irrigationGuidance.push(
      `Rainfall adjustment: Skip or reduce scheduled irrigation over the next 48 hours due to forecasted rain (${maxRainProb48h}% prob, ${sumRain48hMm.toFixed(1)} mm).`
    );
  } else if (wLive && cur.et0TodayMm != null) {
    irrigationGuidance.push(
      `Ambient Reference Evapotranspiration (FAO ET₀ today): ${cur.et0TodayMm} mm/day. We omit fixed liter/acre prescriptions unless site-specific crop coefficients (Kc) and emitter discharge rates are measured.`
    );
  } else {
    irrigationGuidance.push(
      'Weather ET₀ unavailable: perform a root-zone finger-feel check at 5-8 cm depth before starting irrigation.'
    );
  }

  if (cropId === 'rice') {
    irrigationGuidance.push(
      waterAvailability === 'waterScarce'
        ? 'Under limited water, adopt Alternate Wetting and Drying (AWD) rather than continuous standing water per ICAR-NRRI / UAS guidelines.'
        : 'Maintain shallow 2-5 cm depth during vegetative/reproductive stages and drain 7-10 days prior to harvest.'
    );
  } else if (cropId === 'mango' && growthStage === 'vegetative') {
    irrigationGuidance.push(
      'For mature bearing mango prior to flowering, withhold heavy irrigation to check excess vegetative flush (do not starve young non-bearing saplings).'
    );
  } else if (cropId === 'tomato' && (growthStage === 'flowering' || growthStage === 'fruiting_grain_fill')) {
    irrigationGuidance.push(
      'Flowering/fruit-set is critical: deliver even drip moisture without drought-then-flood cycles that trigger flower drop or fruit cracking.'
    );
  }

  irrigationGuidance.push(
    irrigationMethod === 'irrDrip'
      ? 'Check drip lateral pressure and flush emitter sub-mains weekly; keep foliage dry.'
      : `Current irrigation method (${irrigationMethod}): mulch crop rows with dry straw where feasible to cut soil evaporation.`
  );

  // Section D: Nutrient Management
  const nutrientGuidance = [];
  if (soilPh !== null) {
    if (soilPh < 5.5) {
      nutrientGuidance.push(
        `Soil pH ${soilPh} is strongly acidic (< 5.5): prioritize agricultural lime amendment advisories via RSK/SHC before applying chemical P-fertilizers.`
      );
    } else if (soilPh <= 7.5) {
      nutrientGuidance.push(`Soil pH ${soilPh} lies within the optimal 5.5-7.5 nutrient availability window.`);
    } else {
      nutrientGuidance.push(
        `Soil pH ${soilPh} is alkaline (> 7.5): verify salinity/sodicity (EC/ESP) and organic gypsum/compost correction with your Soil Health Card office.`
      );
    }
  }
  if (soilOc !== null && soilOc < 0.5) {
    nutrientGuidance.push(
      `Low Soil Organic Carbon (${soilOc}% < 0.5%): incorporate decomposed FYM/vermicompost before top-dressing nitrogen.`
    );
  }
  nutrientGuidance.push(
    'Verified caution: Exact NPK kg/acre quantities are NOT invented automatically — match split N/P/K applications to your government Soil Health Card (STCR targets) and crop stage.'
  );
  if (previousCrop.toLowerCase().includes('legume')) {
    nutrientGuidance.push(
      `Previous crop (${previousCrop}) contributes biological residual nitrogen credit; adjust basal nitrogen conservatively per STCR.`
    );
  }

  // Section G: 7-Day Action Plan
  const sevenDayPlan = Array.from({ length: 7 }).map((_, idx) => {
    const date = addDaysUTC(today, idx);
    const dayFc = fc[idx] || null;
    const dayRain = dayFc && (Number(dayFc.rainProbPct || 0) >= 60 || Number(dayFc.rainSumMm || 0) >= 8);
    const dayHot = dayFc && Number(dayFc.tempMax ?? -99) >= 36;
    const dayWindy = dayFc && Number(dayFc.windMaxKmh || 0) >= 20;

    let activity = '';
    let priority = 'recommended';
    let reason = '';
    let prerequisites = 'Field walk & moisture observation';

    if (idx === 0) {
      priority = rainLikely || cropCondition !== 'healthy_vigorous' ? 'urgent' : 'high';
      activity = rainLikely
        ? 'Clear field drainage outlets and check 5-8 cm root-zone moisture (skip irrigation ahead of rain)'
        : 'Perform baseline field walk: verify topsoil moisture (5-8 cm), emitter/bund integrity, and tag any symptomatic plants';
      reason = rainLikely
        ? `Today/tomorrow shows ${maxRainProb48h}% rain chance.`
        : 'Establishes verified baseline before scheduling water or nutrients.';
      prerequisites = 'Spade/moisture probe & crop notebook';
    } else if (idx === 1) {
      priority = dayHot ? 'high' : 'recommended';
      activity = dayRain
        ? 'Inspect rainwater drainage after showers; defer fertilizer top-dressing to avoid leaching'
        : dayHot
        ? 'Apply early-morning or evening light irrigation only if root zone is dry; check organic mulch cover'
        : 'Weed management around root basin and log crop canopy vigor';
      reason = dayHot ? `High daytime max temperature (${dayFc.tempMax}°C).` : 'Reduces early nutrient & moisture competition.';
      prerequisites = 'Manual weeder / mulch material';
    } else if (idx === 2) {
      priority = highHumidity ? 'high' : 'recommended';
      activity = 'Scout leaf undersides, growing whorls, and stem bases for early pest eggs or lesions';
      reason = highHumidity
        ? `High humidity (${cur.humidityPct}%) increases fungal scouting priority.`
        : 'Early manual detection minimizes future input costs.';
      prerequisites = 'Daylight visual check';
    } else if (idx === 3) {
      priority = 'recommended';
      activity = !hasSoilLab
        ? 'Collect composite 0-15 cm topsoil sample for Soil Health Card lab analysis'
        : 'Review soil nutrient status and prepare split-dose organic/mineral plan aligned to crop stage';
      reason = !hasSoilLab ? 'No lab soil test recorded in farm profile.' : 'Aligns nutrient timing with active uptake stage.';
      prerequisites = 'Clean bucket & Soil Health Card sample bag';
    } else if (idx === 4) {
      priority = dayWindy ? 'high' : 'recommended';
      activity = dayWindy
        ? 'Avoid any foliar operations due to elevated wind speeds; inspect support stakes/trellis ties'
        : 'Maintain irrigation channels/drip lateral flush and re-check root-zone moisture balance';
      reason = dayWindy ? `Forecast wind reaches ${dayFc.windMaxKmh} km/h.` : 'Keeps irrigation delivery uniform across all acres.';
      prerequisites = 'Check valve & lateral end-caps';
    } else if (idx === 5) {
      priority = 'optional';
      activity = 'Update Farm Economics expense log (labor, water, seeds, inputs) and review cost per acre';
      reason = 'Tracks real-time budget remaining against seasonal target.';
      prerequisites = 'Actual bills / input receipts';
    } else {
      priority = 'recommended';
      activity = 'Weekly progress review: compare crop growth against expectations and regenerate next 7-day plan with fresh weather';
      reason = 'Weather and crop stage shift weekly; refreshed plans avoid stale decisions.';
      prerequisites = 'Updated irrigation & crop condition observations';
    }

    const forecastSummary = dayFc
      ? `${dayFc.tempMin ?? '?'}–${dayFc.tempMax ?? '?'}°C · Rain ${dayFc.rainProbPct ?? 0}% (${dayFc.rainSumMm ?? 0} mm) · Wind ${dayFc.windMaxKmh ?? '?'} km/h${
          dayFc.et0Mm != null ? ` · ET₀ ${dayFc.et0Mm} mm` : ''
        }`
      : 'Forecast unavailable — inspect local sky/soil';

    return {
      dayNumber: idx + 1,
      date,
      activity,
      priority,
      reason,
      forecastSummary,
      prerequisites,
      completed: false,
    };
  });

  // Section I: Harvest & Storage Planning
  let harvestGuidance =
    'Monitor physiological crop maturity indicators rather than calendar guesses alone. Arrange clean tarpaulins, ventilated crates, and dry rodent-proof storage prior to harvest.';
  if (cropId === 'tomato') {
    harvestGuidance =
      'Pick tomato at mature-green/breaker stage for distant markets or red-ripe stage for local immediate sale; pack in ventilated plastic crates in shade (no yield volume or date guaranteed without cultivar & fruit-load data).';
  } else if (cropId === 'rice') {
    harvestGuidance =
      'Drain fields 7-10 days before harvest; cut when 80-85% of panicles turn golden yellow and sun-dry threshed grain cleanly down to ~14% moisture before bagging.';
  } else if (cropId === 'mango') {
    harvestGuidance =
      'Verify mature shoulder flattening and specific-gravity sink check; harvest with short pedicel/stalk intact to prevent sap burn and sort into ventilated crates.';
  } else if (cropId === 'potato') {
    harvestGuidance =
      'Cut haulms ~10 days prior once tubers reach desired skin-set maturity; cure harvested tubers in shaded well-ventilated heaps and avoid bruised storage.';
  }

  return {
    farmerProfile: {
      crop: cropRaw,
      cropId,
      cropSupportedInKB: kb.cropSupported,
      acres,
      location: locationRaw,
      locationResolved: weatherData?.locationResolved || null,
      soilType,
      waterAvailability,
      season,
      irrigationMethod,
      experience,
      previousCrop,
      sowingDate: sowingDate || null,
      cropAgeDays,
      growthStage,
      growthStageSource,
      cropCondition,
      lastIrrigationDate: lastIrrigationDate || null,
      daysSinceIrrigation,
      lastSprayDate: lastSprayDate || null,
      daysSinceSpray,
      soilTest: {
        provided: hasSoilLab,
        ph: soilPh,
        organicCarbonPct: soilOc,
        nitrogenLevel: sanitizeShortText(soilTestInput.nitrogenLevel || '', 20) || null,
        phosphorusLevel: sanitizeShortText(soilTestInput.phosphorusLevel || '', 20) || null,
        potassiumLevel: sanitizeShortText(soilTestInput.potassiumLevel || '', 20) || null,
      },
      farmerConcerns: farmerConcerns || null,
    },
    knowledgeCoverage: {
      status: kb.knowledgeStatus,
      cropSupported: kb.cropSupported,
      entriesMatchedCount: kb.entries.length,
      entries: kb.entries,
    },
    recommendations: {
      farmOverview: {
        summary: `${cropRaw} across ${acres} acre(s) in ${weatherData?.locationResolved || locationRaw} · Stage: ${growthStage.replace(/_/g, ' ')}${
          cropAgeDays !== null ? ` (Crop age: ${cropAgeDays} days)` : ''
        } · Soil: ${soilType} · Water: ${waterAvailability} · Budget: ${
          availBudget !== null ? `₹${availBudget.toLocaleString('en-IN')}` : 'Not entered'
        }.`,
        missingCount: missingInformation.length,
        missingInformation,
      },
      immediateActions: prioritizedActivities.filter((a) => a.priority === 'urgent' || a.priority === 'high'),
      irrigationManagement: irrigationGuidance,
      nutrientManagement: nutrientGuidance,
      weatherPrecautions: wLive
        ? [
            rainLikely
              ? `Rain alert (next 48h): up to ${maxRainProb48h}% probability (${sumRain48hMm.toFixed(1)} mm) — avoid irrigation and fertilizer runoff.`
              : `No heavy rain trigger (>60% / 10 mm) detected in next 48h (max ${maxRainProb48h}%, ${sumRain48hMm.toFixed(1)} mm).`,
            heatStress
              ? `Heat precaution: high ${maxTemp48h}°C forecast — irrigate outside 11:00–15:30 peak heat.`
              : `Peak 48h temperature (${maxTemp48h > -90 ? `${maxTemp48h}°C` : 'N/A'}) within moderate thermal bounds (< 36°C).`,
            highHumidity
              ? `Humidity watch: current humidity ${cur.humidityPct}% (>= 80%) — weather-driven disease scouting advisory only (not a confirmed outbreak).`
              : `Current relative humidity: ${cur.humidityPct ?? 'N/A'}%.`,
          ]
        : [
            `Weather data unavailable (${weatherData?.reason || 'service unreachable'}). Visually verify sky conditions and root-zone soil moisture before field operations.`,
          ],
      diseasePrevention: {
        practices: kb.entries
          .filter((e) => e.topic.includes('scouting') || e.topic.includes('ipm') || e.topic.includes('blight') || e.topic.includes('harvest'))
          .map((e) => e.recommendation),
        generalGuidance:
          'Practice clean weed-free field sanitation, avoid overhead leaf wetness at dusk, use certified seed/planting material, and remove isolated severely symptomatic foliage without extrapolating an experimental visual scan into pesticide use.',
        experimentalScanNote: experimentalDiseaseNote,
        pesticideAuthorized: false,
      },
      sevenDayPlan,
      budgetManagement: {
        availableBudgetINR: availBudget,
        enteredExpensesTotalINR: enteredExpensesTotal,
        expenseBreakdownINR: expenseItems,
        remainingBudgetINR: remainingBudget,
        costPerAcreINR: costPerAcre !== null ? Number(costPerAcre.toFixed(2)) : null,
        notes: anyExpensesEntered
          ? 'Calculated strictly from your entered expense figures and farm area. Market prices and seasonal returns are not forecast or guaranteed.'
          : 'No input costs entered yet. Enter optional seed, fertilizer, irrigation, and labor prices to compute cost per acre and remaining budget.',
      },
      harvestAndStorage: harvestGuidance,
      sourcesAndLimitations: {
        sources: kb.sources,
        weatherSource: weatherData?.source || 'Open-Meteo API',
        weatherRetrievedAt: weatherData?.retrievedAt || null,
        assumptions,
        missingInformation,
        safetyWarnings,
      },
    },
    prioritizedActivities,
    sevenDayPlan,
    budgetManagement: {
      availableBudgetINR: availBudget,
      enteredExpensesTotalINR: enteredExpensesTotal,
      expenseBreakdownINR: expenseItems,
      remainingBudgetINR: remainingBudget,
      costPerAcreINR: costPerAcre !== null ? Number(costPerAcre.toFixed(2)) : null,
    },
    sources: kb.sources,
    assumptions,
    missingInformation,
    safetyWarnings,
  };
}
