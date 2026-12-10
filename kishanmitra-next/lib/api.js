const RAW_PUBLIC_MODEL_URL = (process.env.NEXT_PUBLIC_MODEL_API_URL || '').replace(/\/+$/, '');
const IS_LOCAL_ONLY_URL = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(RAW_PUBLIC_MODEL_URL);

function getModelApiBase() {
  // On browser clients (including LAN phones), route through Next.js same-origin /api/model proxy
  // whenever NEXT_PUBLIC_MODEL_API_URL is unset or points to loopback 127.0.0.1/localhost.
  if (typeof window !== 'undefined' && (!RAW_PUBLIC_MODEL_URL || IS_LOCAL_ONLY_URL)) {
    return '/api/model';
  }
  return RAW_PUBLIC_MODEL_URL ? `${RAW_PUBLIC_MODEL_URL}/api` : '/api/model';
}

const WEATHER_API_URL = (process.env.NEXT_PUBLIC_WEATHER_API_URL || '').replace(/\/+$/, '');
const MANDI_API_URL = (process.env.NEXT_PUBLIC_MANDI_API_URL || '').replace(/\/+$/, '');
const EXPERTS_API_URL = (process.env.NEXT_PUBLIC_EXPERTS_API_URL || '').replace(/\/+$/, '');

export const apiConfig = {
  hasModelApi: true,
  hasWeatherApi: Boolean(WEATHER_API_URL),
  hasMandiApi: Boolean(MANDI_API_URL),
  hasExpertsApi: Boolean(EXPERTS_API_URL),
};

const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000;
const weatherMemoryCache = new Map();

function readWeatherCache(key) {
  const mem = weatherMemoryCache.get(key);
  if (mem && Date.now() - mem.ts < WEATHER_CACHE_TTL_MS) {
    return mem.value;
  }
  try {
    const raw = sessionStorage.getItem(`km-w-${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Date.now() - parsed.ts < WEATHER_CACHE_TTL_MS) {
      weatherMemoryCache.set(key, parsed);
      return parsed.value;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeWeatherCache(key, value) {
  const entry = { ts: Date.now(), value };
  weatherMemoryCache.set(key, entry);
  try {
    sessionStorage.setItem(`km-w-${key}`, JSON.stringify(entry));
  } catch {
    // ignore
  }
}

export const WARMUP_MAX_WINDOW_MS = 120_000;
export const HEALTH_CHECK_TIMEOUT_MS = 15_000;
export const WARMUP_BACKOFF_SCHEDULE_MS = [2500, 4000, 5000, 7000, 8000, 10_000];

export function sanitizeBackendDiagnostic(raw) {
  return String(raw || '')
    .replace(/https?:\/\/[^\s)]+/gi, '[endpoint]')
    .replace(/([?&](?:api[-_]?key|key|token)=)[^&\s]+/gi, '$1[redacted]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 15000, fetchImpl = fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { ...options, signal: controller.signal });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkFlaskModelHealth({
  timeoutMs = HEALTH_CHECK_TIMEOUT_MS,
  fetchImpl = fetch,
} = {}) {
  try {
    const res = await fetchWithTimeout(
      `${getModelApiBase()}/health`,
      {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
      },
      timeoutMs,
      fetchImpl
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const retryable = [408, 429, 500, 502, 503, 504].includes(res.status);
      const code =
        data?.errorCode === 'timeout' || res.status === 504
          ? 'timeout'
          : res.status >= 500
          ? 'upstream_5xx'
          : 'http_error';
      const detail = sanitizeBackendDiagnostic(data?.error) || `HTTP ${res.status} while waking backend`;
      return {
        configured: true,
        ok: false,
        dualModelReady: false,
        modelLoaded: false,
        leafValidatorLoaded: false,
        statusCode: res.status,
        retryable,
        diagnosticCode: code,
        diagnosticMessage:
          code === 'timeout'
            ? 'Backend health request timed out (server may be cold-starting).'
            : `${detail.replace(/\.+$/, '')}.`,
      };
    }

    const modelLoaded = Boolean(data.model_loaded ?? false);
    const leafValidatorLoaded = Boolean(data.leaf_validator_loaded ?? data.leaf_validator?.available ?? false);
    const dualModelReady = Boolean(data.dual_model_ready ?? (modelLoaded && leafValidatorLoaded));
    const backendError = sanitizeBackendDiagnostic(data.error || data.leaf_validator?.error || '');

    return {
      configured: true,
      ok: Boolean(data.ok ?? true),
      dualModelReady,
      modelLoaded,
      leafValidatorLoaded,
      statusCode: res.status,
      retryable: !dualModelReady && !backendError,
      diagnosticCode: dualModelReady
        ? 'ok'
        : backendError
        ? 'model_load_error'
        : 'models_loading',
      diagnosticMessage: dualModelReady
        ? 'Both Leaf Validator and Disease Detector models are ready.'
        : backendError
        ? `Model loading error: ${backendError}`
        : 'Backend responded; waiting for both trained models to finish loading.',
      architecture: data.architecture || 'MobileNetV2',
      numClasses: data.num_classes ?? data.classes ?? null,
      inputDimensions: data.input_dimensions || [224, 224, 3],
      activeFormat: data.active_format || null,
      activeFormats: data.active_formats || null,
      gradcamAvailable: Boolean(data.gradcam_available ?? false),
      convLayer: data.conv_layer || null,
      tfliteAvailable: Boolean(data.tflite_available ?? false),
      recordedMetrics: data.recorded_metrics || null,
      supportedCrops: Array.isArray(data.supported_crops) ? data.supported_crops : [],
      confidenceThresholds: data.confidence_thresholds || null,
      preprocessingSpec: data.preprocessing_spec || null,
      leafValidator: data.leaf_validator || null,
    };
  } catch (err) {
    const isTimeout = err?.name === 'AbortError';
    return {
      configured: true,
      ok: false,
      dualModelReady: false,
      modelLoaded: false,
      leafValidatorLoaded: false,
      statusCode: 0,
      retryable: true,
      diagnosticCode: isTimeout ? 'timeout' : 'network_error',
      diagnosticMessage: isTimeout
        ? 'Health check timed out while backend is cold-starting.'
        : 'Network error reaching AI backend (waking up or offline).',
    };
  }
}

export function createModelWarmupController({
  checkHealthFn = checkFlaskModelHealth,
  maxWindowMs = WARMUP_MAX_WINDOW_MS,
  backoffScheduleMs = WARMUP_BACKOFF_SCHEDULE_MS,
  nowFn = () => Date.now(),
  sleepFn = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
} = {}) {
  const listeners = new Set();
  let runId = 0;
  let inFlightPromise = null;
  let state = {
    status: 'idle', // 'idle' | 'warming_up' | 'connected' | 'unavailable'
    attempt: 0,
    startedAt: 0,
    elapsedMs: 0,
    maxWindowMs,
    dualModelReady: false,
    modelLoaded: false,
    leafValidatorLoaded: false,
    checking: false,
    diagnosticCode: 'idle',
    diagnosticMessage: '',
    health: null,
  };

  function emit(nextPatch) {
    state = { ...state, ...nextPatch };
    listeners.forEach((fn) => {
      try {
        fn(state);
      } catch {
        // ignore listener errors
      }
    });
  }

  async function runLoop(forceRestart = false) {
    if (!forceRestart && state.status === 'connected' && state.dualModelReady) {
      return state;
    }
    if (!forceRestart && inFlightPromise) {
      return inFlightPromise;
    }

    const myRun = ++runId;
    const startedAt = nowFn();
    emit({
      status: 'warming_up',
      attempt: 0,
      startedAt,
      elapsedMs: 0,
      maxWindowMs,
      checking: true,
      diagnosticCode: 'warming_up',
      diagnosticMessage: 'Waking up AI backend and verifying dual-model readiness...',
    });

    inFlightPromise = (async () => {
      let attempt = 0;
      let lastHealth = null;
      while (myRun === runId) {
        const elapsedBefore = Math.max(0, nowFn() - startedAt);
        const budgetBefore = maxWindowMs - elapsedBefore;
        if (attempt > 0 && budgetBefore <= 0) {
          emit({
            status: 'unavailable',
            attempt,
            elapsedMs: elapsedBefore,
            dualModelReady: false,
            modelLoaded: Boolean(lastHealth?.modelLoaded),
            leafValidatorLoaded: Boolean(lastHealth?.leafValidatorLoaded),
            checking: false,
            diagnosticCode: lastHealth?.diagnosticCode || 'timeout',
            diagnosticMessage:
              lastHealth?.diagnosticMessage ||
              'AI backend did not become ready within 120 seconds.',
            health: lastHealth,
          });
          return state;
        }

        attempt += 1;
        emit({ attempt, elapsedMs: elapsedBefore, checking: true });

        const probeTimeout = Math.min(
          HEALTH_CHECK_TIMEOUT_MS,
          Math.max(500, budgetBefore)
        );
        const health = await checkHealthFn({ timeoutMs: probeTimeout });
        lastHealth = health || null;
        if (myRun !== runId) return state;

        const elapsedAfter = Math.max(0, nowFn() - startedAt);
        if (health?.dualModelReady) {
          emit({
            status: 'connected',
            attempt,
            elapsedMs: elapsedAfter,
            dualModelReady: true,
            modelLoaded: Boolean(health.modelLoaded),
            leafValidatorLoaded: Boolean(health.leafValidatorLoaded),
            checking: false,
            diagnosticCode: 'ok',
            diagnosticMessage: health.diagnosticMessage || 'Both trained AI models connected.',
            health,
          });
          return state;
        }

        const timeRemaining = maxWindowMs - elapsedAfter;
        const canRetry = Boolean(health?.retryable !== false) && timeRemaining > 2000;
        if (!canRetry) {
          emit({
            status: 'unavailable',
            attempt,
            elapsedMs: elapsedAfter,
            dualModelReady: false,
            modelLoaded: Boolean(health?.modelLoaded),
            leafValidatorLoaded: Boolean(health?.leafValidatorLoaded),
            checking: false,
            diagnosticCode: health?.diagnosticCode || 'timeout',
            diagnosticMessage:
              health?.diagnosticMessage ||
              'AI backend did not become ready within 120 seconds.',
            health: health || null,
          });
          return state;
        }

        emit({
          status: 'warming_up',
          attempt,
          elapsedMs: elapsedAfter,
          dualModelReady: false,
          modelLoaded: Boolean(health?.modelLoaded),
          leafValidatorLoaded: Boolean(health?.leafValidatorLoaded),
          checking: false,
          diagnosticCode: health?.diagnosticCode || 'warming_up',
          diagnosticMessage:
            health?.diagnosticMessage || 'AI backend starting on Render free tier...',
          health: health || null,
        });

        const baseDelay =
          backoffScheduleMs[Math.min(attempt - 1, backoffScheduleMs.length - 1)] || 8000;
        const waitMs = Math.max(0, Math.min(baseDelay, timeRemaining - 500));
        if (waitMs <= 0) {
          emit({
            status: 'unavailable',
            attempt,
            elapsedMs: Math.max(0, nowFn() - startedAt),
            dualModelReady: false,
            checking: false,
            diagnosticCode: health?.diagnosticCode || 'timeout',
            diagnosticMessage:
              health?.diagnosticMessage ||
              'AI backend warm-up reached the 120-second limit.',
          });
          return state;
        }

        await sleepFn(waitMs);
      }
      return state;
    })().finally(() => {
      if (myRun === runId) {
        inFlightPromise = null;
      }
    });

    return inFlightPromise;
  }

  return {
    start: () => runLoop(false),
    restart: () => runLoop(true),
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      listener(state);
      return () => listeners.delete(listener);
    },
  };
}

const defaultWarmupController = createModelWarmupController();

export function startBackendWarmup() {
  return defaultWarmupController.start();
}

export function restartBackendWarmup() {
  return defaultWarmupController.restart();
}

export function getBackendWarmupState() {
  return defaultWarmupController.getState();
}

export function subscribeBackendWarmup(listener) {
  return defaultWarmupController.subscribe(listener);
}

export async function validateLeafWithFlask(file) {
  try {
    const form = new FormData();
    form.append('image', file);
    const res = await fetchWithTimeout(
      `${getModelApiBase()}/validate-leaf`,
      {
        method: 'POST',
        cache: 'no-store',
        body: form,
      },
      45000
    );
    const data = await res.json().catch(() => ({}));
    if (res.status === 422) {
      return {
        ok: false,
        accepted: false,
        statusCode: 422,
        errorCode: data?.errorCode || 'invalid_leaf_image',
        message: data?.error || 'Invalid Image — Please upload a clear crop leaf photograph.',
        leafValidation: data?.leaf_validation || null,
      };
    }
    if (!res.ok) {
      return {
        ok: false,
        accepted: false,
        statusCode: res.status,
        errorCode: data?.errorCode || 'leaf_validator_unavailable',
        message: sanitizeBackendDiagnostic(data?.error) || 'Leaf Validator unavailable.',
      };
    }
    return {
      ok: true,
      accepted: Boolean(data?.leaf_validation?.accepted),
      statusCode: res.status,
      leafValidation: data?.leaf_validation || null,
    };
  } catch (err) {
    const isTimeout = err?.name === 'AbortError';
    return {
      ok: false,
      accepted: false,
      statusCode: 0,
      errorCode: isTimeout ? 'timeout' : 'network_error',
      message: isTimeout
        ? 'Leaf validation timed out while backend was busy or waking up.'
        : 'Network error reaching Leaf Validator service.',
    };
  }
}

export async function fetchSupportedClasses() {
  try {
    const res = await fetchWithTimeout(
      `${getModelApiBase()}/classes`,
      {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
      },
      15000
    );
    if (!res.ok) return { ok: false, classes: [], crops: [] };
    const data = await res.json();
    return {
      ok: true,
      classes: Array.isArray(data.classes) ? data.classes : [],
      crops: Array.isArray(data.crops) ? data.crops : [],
    };
  } catch {
    return { ok: false, classes: [], crops: [] };
  }
}

export async function predictDiseaseWithFlask(file, options = {}) {
  try {
    const form = new FormData();
    form.append('image', file);
    if (options.selectedCrop) {
      form.append('crop', String(options.selectedCrop));
    }
    if (
      options.confidenceThreshold !== null &&
      options.confidenceThreshold !== undefined &&
      options.confidenceThreshold !== ''
    ) {
      form.append('confidence_threshold', String(options.confidenceThreshold));
    }
    const res = await fetchWithTimeout(
      `${getModelApiBase()}/predict`,
      {
        method: 'POST',
        cache: 'no-store',
        body: form,
      },
      45000
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        configured: true,
        ok: false,
        statusCode: res.status,
        rejectedByValidator: res.status === 422,
        errorCode: data?.errorCode || 'model_http_error',
        message: sanitizeBackendDiagnostic(data?.error) || '',
        leafValidation: data?.leaf_validation || null,
      };
    }
    const rawLabel =
      data.predicted_class || data.class || data.disease || data.label || data.prediction || '';
    const confidenceRaw = data.confidence ?? data.probability ?? data.score ?? null;
    const confidence =
      typeof confidenceRaw === 'number' && Number.isFinite(confidenceRaw)
        ? confidenceRaw <= 1
          ? Number((confidenceRaw * 100).toFixed(2))
          : Number(confidenceRaw.toFixed(2))
        : null;
    const normalized = String(rawLabel)
      .trim()
      .toLowerCase()
      .replace(/___+/g, '_')
      .replace(/[\s-]+/g, '_');
    const isHealthy =
      typeof data.is_healthy === 'boolean'
        ? data.is_healthy
        : normalized.includes('healthy') || String(data.status || '').toLowerCase() === 'healthy';

    const top3 = Array.isArray(data.top_3)
      ? data.top_3.map((item) => ({
          label: String(item.label || item.class || ''),
          crop: item.crop || '',
          disease: item.disease || '',
          confidence:
            typeof item.confidence === 'number'
              ? Number((item.confidence <= 1 ? item.confidence * 100 : item.confidence).toFixed(2))
              : 0,
        }))
      : [];

    return {
      configured: true,
      ok: true,
      mode: 'live',
      rawLabel: String(rawLabel),
      normalizedKey: normalized,
      crop: data.crop || null,
      disease: data.disease || null,
      confidence,
      top3,
      isHealthy,
      diagnosisConfirmed: Boolean(data.diagnosis_confirmed ?? !(data.uncertain || data.crop_mismatch || data.ood_warning)),
      treatmentAllowed: Boolean(data.treatment_allowed ?? data.diagnosis_confirmed ?? !(data.uncertain || data.crop_mismatch || data.ood_warning)),
      sprayHandoffAllowed: Boolean(data.spray_handoff_allowed ?? data.diagnosis_confirmed ?? !(data.uncertain || data.crop_mismatch || data.ood_warning)),
      selectedCrop: data.selected_crop || options.selectedCrop || 'auto',
      cropMatch: data.crop_match ?? null,
      cropMismatch: Boolean(data.crop_mismatch ?? false),
      cropMismatchReason: data.crop_mismatch_reason || '',
      uncertain: Boolean(data.uncertain ?? (confidence !== null && confidence < 60)),
      uncertaintyMessage: data.uncertainty_message || '',
      uncertaintyReason: data.uncertainty_reason || '',
      oodWarning: Boolean(data.ood_warning ?? false),
      oodReason: data.ood_reason || '',
      appliedThresholds: data.applied_thresholds || null,
      leafValidation: data.leaf_validation || null,
      gradcamAvailable: Boolean(data.gradcam_available && data.gradcam_heatmap_base64),
      gradcamBase64: data.gradcam_heatmap_base64 || '',
      gradcamOverlayBase64: data.gradcam_overlay_base64 || '',
      gradcamLayer: data.gradcam_layer || '',
      modelLimitations: data.model_limitations || '',
      raw: data,
    };
  } catch (err) {
    const isTimeout = err?.name === 'AbortError';
    return {
      configured: true,
      ok: false,
      errorCode: isTimeout ? 'timeout' : 'network_error',
      message: isTimeout
        ? 'Prediction timed out while AI backend was running.'
        : 'Network error communicating with AI model server.',
    };
  }
}

export async function requestAiDecisionPlan(payload) {
  try {
    const res = await fetchWithTimeout(
      '/api/decision',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      26_000
    );
    const data = await res.json();
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        configured: Boolean(data?.configured),
        errorCode: data?.errorCode || 'server_error',
        message: data?.message || 'Unable to generate farm decision plan.',
      };
    }
    return data;
  } catch (err) {
    return {
      ok: false,
      configured: true,
      errorCode: err?.name === 'AbortError' ? 'timeout' : 'network_error',
      message: err?.name === 'AbortError' ? 'Decision engine request timed out.' : 'Network error connecting to decision API.',
    };
  }
}

export async function fetchDecisionHealth() {
  try {
    const res = await fetchWithTimeout('/api/decision/health', { method: 'GET' }, 6_000);
    if (!res.ok) return { ok: false };
    return await res.json();
  } catch {
    return { ok: false };
  }
}

export async function fetchDecisionCrops() {
  try {
    const res = await fetchWithTimeout('/api/decision/crops', { method: 'GET' }, 6_000);
    if (!res.ok) return { ok: false, crops: [] };
    return await res.json();
  } catch {
    return { ok: false, crops: [] };
  }
}

export async function sendChatMessage(payload) {
  try {
    const res = await fetchWithTimeout('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      return { ok: false, configured: Boolean(data?.configured), errorCode: data?.errorCode || 'server_error' };
    }
    return data;
  } catch (err) {
    return {
      ok: false,
      configured: true,
      errorCode: err?.name === 'AbortError' ? 'timeout' : 'network_error',
    };
  }
}

export function mapWmoCodeToCategory(code) {
  const c = Number(code);
  if (c === 0) return 'clear';
  if (c >= 1 && c <= 3) return 'cloudy';
  if (c === 45 || c === 48) return 'fog';
  if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return 'rain';
  if (c >= 95) return 'storm';
  return 'cloudy';
}

export async function fetchWeatherByCoordsOrCity({ city, lat, lon, forceRefresh = false }) {
  const cacheKey =
    lat != null && lon != null
      ? `coord:${Number(lat).toFixed(2)},${Number(lon).toFixed(2)}`
      : `city:${String(city || '').trim().toLowerCase()}`;

  if (!forceRefresh) {
    const cached = readWeatherCache(cacheKey);
    if (cached) return { ok: true, source: 'live', cached: true, data: cached };
  }

  if (WEATHER_API_URL) {
    try {
      const qs =
        lat != null && lon != null
          ? `lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`
          : `city=${encodeURIComponent(city)}`;
      const res = await fetchWithTimeout(`${WEATHER_API_URL}?${qs}`);
      if (!res.ok) throw new Error('weather_http_error');
      const data = await res.json();
      writeWeatherCache(cacheKey, data);
      return { ok: true, source: 'live_custom', data };
    } catch {
      return { ok: false, source: 'unavailable', errorCode: 'weather_unavailable' };
    }
  }

  try {
    let targetLat = lat;
    let targetLon = lon;
    let resolvedName = city || 'GPS Location';
    if (targetLat == null || targetLon == null) {
      const geoRes = await fetchWithTimeout(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`,
        {},
        10000
      );
      if (!geoRes.ok) throw new Error('geo_failed');
      const geoJson = await geoRes.json();
      const first = geoJson?.results?.[0];
      if (!first) return { ok: false, source: 'unavailable', errorCode: 'city_not_found' };
      targetLat = first.latitude;
      targetLon = first.longitude;
      resolvedName = [first.name, first.admin1, first.country].filter(Boolean).join(', ');
    }

    const params = new URLSearchParams({
      latitude: String(targetLat),
      longitude: String(targetLon),
      current:
        'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,cloud_cover,wind_speed_10m,wind_direction_10m,weather_code',
      daily:
        'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,sunrise,sunset,wind_speed_10m_max',
      timezone: 'auto',
      forecast_days: '7',
    });

    const wRes = await fetchWithTimeout(
      `https://api.open-meteo.com/v1/forecast?${params.toString()}`,
      {},
      12000
    );
    if (!wRes.ok) throw new Error('open_meteo_failed');
    const w = await wRes.json();
    const cur = w.current || {};
    const daily = w.daily || {};

    const forecast = (daily.time || []).map((date, idx) => ({
      date,
      tempMax: daily.temperature_2m_max?.[idx] ?? null,
      tempMin: daily.temperature_2m_min?.[idx] ?? null,
      rainProb: daily.precipitation_probability_max?.[idx] ?? null,
      rainSum: daily.precipitation_sum?.[idx] ?? 0,
      windMax: daily.wind_speed_10m_max?.[idx] ?? null,
      sunrise: daily.sunrise?.[idx] ?? '',
      sunset: daily.sunset?.[idx] ?? '',
      code: daily.weather_code?.[idx] ?? 0,
    }));

    const data = {
      location: resolvedName,
      lat: targetLat,
      lon: targetLon,
      temperature: cur.temperature_2m ?? null,
      feelsLike: cur.apparent_temperature ?? null,
      tempMin: forecast[0]?.tempMin ?? null,
      tempMax: forecast[0]?.tempMax ?? null,
      humidity: cur.relative_humidity_2m ?? null,
      windSpeed: cur.wind_speed_10m ?? null,
      windDirection: cur.wind_direction_10m ?? null,
      precipitation: cur.precipitation ?? 0,
      cloudCover: cur.cloud_cover ?? null,
      weatherCode: cur.weather_code ?? 0,
      conditionKey: mapWmoCodeToCategory(cur.weather_code ?? 0),
      rainProb: forecast[0]?.rainProb ?? null,
      sunrise: daily.sunrise?.[0] || '',
      sunset: daily.sunset?.[0] || '',
      forecast,
      fetchedAt: new Date().toISOString(),
    };

    writeWeatherCache(cacheKey, data);
    return { ok: true, source: 'live', data };
  } catch {
    return { ok: false, source: 'unavailable', errorCode: 'weather_unavailable' };
  }
}

export async function fetchStateCitiesWeather(stateName, cities, forceRefresh = false) {
  if (!cities?.length) return { ok: false, items: [] };
  const cacheKey = `state:${stateName.toLowerCase()}`;
  if (!forceRefresh) {
    const cached = readWeatherCache(cacheKey);
    if (cached) return { ok: true, items: cached };
  }

  try {
    const lats = cities.map((c) => c.lat).join(',');
    const lons = cities.map((c) => c.lon).join(',');
    const params = new URLSearchParams({
      latitude: lats,
      longitude: lons,
      current: 'temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code',
      daily: 'precipitation_probability_max',
      timezone: 'auto',
      forecast_days: '1',
    });

    const res = await fetchWithTimeout(
      `https://api.open-meteo.com/v1/forecast?${params.toString()}`,
      {},
      12000
    );
    if (!res.ok) throw new Error('batch_weather_failed');
    const json = await res.json();
    const list = Array.isArray(json) ? json : [json];

    const items = cities.map((c, idx) => {
      const row = list[idx] || {};
      const cur = row.current || {};
      const daily = row.daily || {};
      return {
        name: c.name,
        lat: c.lat,
        lon: c.lon,
        temperature: cur.temperature_2m ?? null,
        humidity: cur.relative_humidity_2m ?? null,
        windSpeed: cur.wind_speed_10m ?? null,
        rainProb: daily.precipitation_probability_max?.[0] ?? null,
        weatherCode: cur.weather_code ?? 0,
        conditionKey: mapWmoCodeToCategory(cur.weather_code ?? 0),
      };
    });

    writeWeatherCache(cacheKey, items);
    return { ok: true, items };
  } catch {
    return { ok: false, items: [] };
  }
}

export async function fetchMandiPrices(params = {}) {
  if (!MANDI_API_URL) {
    return { ok: false, configured: false, source: 'unconfigured', records: [] };
  }
  try {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== '' && v != null)
    ).toString();
    const res = await fetchWithTimeout(`${MANDI_API_URL}${qs ? '?' + qs : ''}`);
    if (!res.ok) throw new Error('mandi_http_error');
    const data = await res.json();
    return {
      ok: true,
      configured: true,
      source: 'live',
      records: Array.isArray(data.records) ? data.records : Array.isArray(data) ? data : [],
      updatedAt: data.updatedAt || new Date().toISOString(),
    };
  } catch {
    return { ok: false, configured: true, source: 'error', records: [] };
  }
}

export async function fetchVerifiedExperts() {
  if (!EXPERTS_API_URL) {
    return { ok: false, configured: false, experts: [] };
  }
  try {
    const res = await fetchWithTimeout(EXPERTS_API_URL);
    if (!res.ok) throw new Error('experts_http_error');
    const data = await res.json();
    return {
      ok: true,
      configured: true,
      experts: Array.isArray(data.experts) ? data.experts : Array.isArray(data) ? data : [],
    };
  } catch {
    return { ok: false, configured: true, experts: [] };
  }
}
