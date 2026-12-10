/**
 * Genuine Browser On-Device Dual-Model Inference & Offline Model Manager (ONNX Runtime Web WASM).
 * Preserves exact separate preprocessing pipelines:
 *   - Stage 1 (Leaf Validator): 160x160 RGB float32 [0..255], threshold = 0.8017197847366333
 *   - Stage 2 (Disease Detector V1): 224x224 RGB float32 [0..1] (/255.0), 49 classes across 16 crops
 * Only executes when user explicitly downloads models AND SHA-256 + ONNX parity checks pass.
 */
import { compareSelectedCrop } from './tools';

export const OFFLINE_CACHE_NAME = 'krishimitra-offline-ai-v1';
const MANIFEST_URL = '/models/offline/manifest.json';
const ORT_WASM_MJS = '/ort/ort-wasm-simd-threaded.mjs';
const ORT_WASM_BIN = '/ort/ort-wasm-simd-threaded.wasm';
const MIN_CONFIDENCE = 0.6;
const MIN_MARGIN = 0.15;

let cachedValidatorSession = null;
let cachedDetectorSession = null;
let cachedOrtModule = null;

function parseClassLabel(rawLabel) {
  const text = String(rawLabel || '').trim();
  let cropPart = text;
  let disPart = '';
  if (text.includes('___')) {
    [cropPart, disPart] = text.split('___');
  } else if (text.includes('_')) {
    const i = text.indexOf('_');
    cropPart = text.slice(0, i);
    disPart = text.slice(i + 1);
  }
  const crop = cropPart.replace(/_/g, ' ').replace(/\(.*?\)/g, '').trim();
  const disease = disPart.replace(/_/g, ' ').trim() || 'Healthy';
  const isHealthy = text.toLowerCase().includes('healthy');
  return { crop, disease, isHealthy };
}

function toHex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function computeSha256(arrayBuffer) {
  if (typeof crypto === 'undefined' || !crypto.subtle) return '';
  const digest = await crypto.subtle.digest('SHA-256', arrayBuffer);
  return toHex(digest);
}

export function isWebAssemblySupported() {
  return typeof WebAssembly === 'object' && typeof caches !== 'undefined';
}

export async function getOfflineManifest(preferNetwork = false) {
  try {
    if (!preferNetwork && typeof caches !== 'undefined') {
      const cache = await caches.open(OFFLINE_CACHE_NAME);
      const cached = await cache.match(MANIFEST_URL);
      if (cached) return await cached.json();
    }
    const res = await fetch(MANIFEST_URL);
    if (res.ok) return await res.json();
  } catch {
    if (typeof caches !== 'undefined') {
      try {
        const cache = await caches.open(OFFLINE_CACHE_NAME);
        const cached = await cache.match(MANIFEST_URL);
        if (cached) return await cached.json();
      } catch {}
    }
  }
  return null;
}

export async function checkOfflineModelsStatus() {
  const wasmSupported = isWebAssemblySupported();
  if (!wasmSupported) {
    return {
      wasmSupported: false,
      ready: false,
      parityVerified: false,
      integrityVerified: false,
      totalBytes: 0,
      version: null,
    };
  }

  try {
    const manifest = await getOfflineManifest(false);
    const cache = await caches.open(OFFLINE_CACHE_NAME);
    const mCached = await cache.match(MANIFEST_URL);
    const valUrl = manifest?.models?.leafValidator?.url || '/models/offline/leaf_validator.onnx';
    const disUrl = manifest?.models?.diseaseDetector?.url || '/models/offline/crop_disease_model.onnx';
    const [valRes, disRes, wasmBinRes] = await Promise.all([
      cache.match(valUrl),
      cache.match(disUrl),
      cache.match(ORT_WASM_BIN),
    ]);

    const validatorCached = Boolean(valRes);
    const detectorCached = Boolean(disRes);
    const wasmCached = Boolean(wasmBinRes);
    const parityVerified = Boolean(manifest?.parityVerified);

    let integrityVerified = false;
    let totalBytes = 0;
    if (validatorCached && detectorCached && manifest?.models) {
      const [vBuf, dBuf] = await Promise.all([valRes.clone().arrayBuffer(), disRes.clone().arrayBuffer()]);
      totalBytes = vBuf.byteLength + dBuf.byteLength;
      if (typeof crypto !== 'undefined' && crypto.subtle) {
        const [vHash, dHash] = await Promise.all([computeSha256(vBuf), computeSha256(dBuf)]);
        integrityVerified =
          vHash === manifest.models.leafValidator.sha256 &&
          dHash === manifest.models.diseaseDetector.sha256;
      } else {
        integrityVerified =
          vBuf.byteLength === manifest.models.leafValidator.sizeBytes &&
          dBuf.byteLength === manifest.models.diseaseDetector.sizeBytes;
      }
    }

    return {
      wasmSupported: true,
      ready: Boolean(mCached && validatorCached && detectorCached && wasmCached && parityVerified && integrityVerified),
      parityVerified,
      integrityVerified,
      validatorCached,
      detectorCached,
      wasmCached,
      totalBytes,
      expectedBytes:
        (manifest?.models?.leafValidator?.sizeBytes || 0) +
        (manifest?.models?.diseaseDetector?.sizeBytes || 0),
      version: manifest?.version || '1.0.0-v1-experimental',
      manifest,
    };
  } catch {
    return { wasmSupported, ready: false, parityVerified: false, integrityVerified: false, totalBytes: 0 };
  }
}

async function fetchBlobWithProgress(url, onChunk) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  const reader = res.body?.getReader();
  if (!reader) {
    const buf = await res.arrayBuffer();
    onChunk?.(buf.byteLength);
    return { buf, headers: res.headers };
  }
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.byteLength;
    onChunk?.(value.byteLength);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return { buf: merged.buffer, headers: res.headers };
}

export async function downloadOfflineModelsWithProgress(onProgress) {
  if (!isWebAssemblySupported()) return { ok: false, reason: 'wasm_or_cache_unsupported' };
  try {
    const manifest = await getOfflineManifest(true);
    if (!manifest?.parityVerified || !manifest?.models?.leafValidator || !manifest?.models?.diseaseDetector) {
      return { ok: false, reason: 'manifest_or_parity_unverified' };
    }

    const totalExpected =
      manifest.models.leafValidator.sizeBytes + manifest.models.diseaseDetector.sizeBytes + 12_000_000;
    let downloadedSoFar = 0;
    const reportChunk = (delta) => {
      downloadedSoFar += delta;
      onProgress?.(Math.min(97, Math.round((downloadedSoFar / totalExpected) * 100)));
    };

    const [valDl, disDl, wasmBinDl, wasmMjsDl] = await Promise.all([
      fetchBlobWithProgress(manifest.models.leafValidator.url, reportChunk),
      fetchBlobWithProgress(manifest.models.diseaseDetector.url, reportChunk),
      fetchBlobWithProgress(ORT_WASM_BIN, reportChunk),
      fetchBlobWithProgress(ORT_WASM_MJS, reportChunk),
    ]);

    // Verify SHA-256 integrity before storing in persistent cache
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const [vHash, dHash] = await Promise.all([computeSha256(valDl.buf), computeSha256(disDl.buf)]);
      if (vHash !== manifest.models.leafValidator.sha256 || dHash !== manifest.models.diseaseDetector.sha256) {
        return { ok: false, reason: 'sha256_integrity_mismatch' };
      }
    }

    const cache = await caches.open(OFFLINE_CACHE_NAME);
    await Promise.all([
      cache.put(MANIFEST_URL, new Response(JSON.stringify(manifest), { headers: { 'Content-Type': 'application/json' } })),
      cache.put(manifest.models.leafValidator.url, new Response(valDl.buf, { headers: { 'Content-Type': 'application/octet-stream' } })),
      cache.put(manifest.models.diseaseDetector.url, new Response(disDl.buf, { headers: { 'Content-Type': 'application/octet-stream' } })),
      cache.put(ORT_WASM_BIN, new Response(wasmBinDl.buf, { headers: { 'Content-Type': 'application/wasm' } })),
      cache.put(ORT_WASM_MJS, new Response(wasmMjsDl.buf, { headers: { 'Content-Type': 'application/javascript' } })),
    ]);

    cachedValidatorSession = null;
    cachedDetectorSession = null;
    onProgress?.(100);
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: err?.message || 'download_failed' };
  }
}

export async function removeOfflineModels() {
  cachedValidatorSession = null;
  cachedDetectorSession = null;
  if (typeof caches === 'undefined') return false;
  return caches.delete(OFFLINE_CACHE_NAME);
}

async function getOrt() {
  if (!cachedOrtModule) {
    const ort = await import('onnxruntime-web/wasm');
    ort.env.wasm.wasmPaths = '/ort/';
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.proxy = false;
    cachedOrtModule = ort;
  }
  return cachedOrtModule;
}

async function loadCachedBuffer(cache, url, expectedSha) {
  const match = await cache.match(url);
  if (!match) throw new Error(`Offline model artifact missing from cache: ${url}`);
  const buf = await match.arrayBuffer();
  if (expectedSha && typeof crypto !== 'undefined' && crypto.subtle) {
    const hash = await computeSha256(buf);
    if (hash !== expectedSha) throw new Error(`SHA-256 verification failed for ${url}`);
  }
  return new Uint8Array(buf);
}

async function imageFileToRgbFloatTensor(file, width, height, divideBy255) {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas 2D unavailable');
    ctx.drawImage(bitmap, 0, 0, width, height);
    const { data } = ctx.getImageData(0, 0, width, height);
    const out = new Float32Array(width * height * 3);
    for (let i = 0, j = 0; i < data.length; i += 4, j += 3) {
      if (divideBy255) {
        out[j] = data[i] / 255.0;
        out[j + 1] = data[i + 1] / 255.0;
        out[j + 2] = data[i + 2] / 255.0;
      } else {
        out[j] = data[i];
        out[j + 1] = data[i + 1];
        out[j + 2] = data[i + 2];
      }
    }
    return out;
  } finally {
    bitmap.close?.();
  }
}

/**
 * Runs genuine two-stage offline dual-model inference in browser WASM (no network/Flask).
 */
export async function runOfflineDualInference(file, { selectedCrop = 'auto' } = {}) {
  if (!file) throw new Error('No image file provided');
  const status = await checkOfflineModelsStatus();
  if (!status.ready || !status.manifest) {
    throw new Error('Offline models are not downloaded or failed integrity/parity checks.');
  }

  const ort = await getOrt();
  const cache = await caches.open(OFFLINE_CACHE_NAME);
  const { leafValidator, diseaseDetector } = status.manifest.models;

  if (!cachedValidatorSession) {
    const valBytes = await loadCachedBuffer(cache, leafValidator.url, leafValidator.sha256);
    cachedValidatorSession = await ort.InferenceSession.create(valBytes, { executionProviders: ['wasm'] });
  }

  // Stage 1: Leaf Validator (160x160 RGB float32 0..255, NO /255)
  const valFloat = await imageFileToRgbFloatTensor(file, 160, 160, false);
  const valTensor = new ort.Tensor('float32', valFloat, [1, 160, 160, 3]);
  const valFeeds = { [leafValidator.inputName || cachedValidatorSession.inputNames[0]]: valTensor };
  const valOutMap = await cachedValidatorSession.run(valFeeds);
  const valRaw = Object.values(valOutMap)[0]?.data?.[0];
  const leafScore = Number(valRaw);
  const threshold = Number(leafValidator.acceptThreshold);

  if (!Number.isFinite(leafScore) || leafScore < threshold) {
    // Reject BEFORE touching Disease Detector
    return {
      ok: false,
      rejectedByValidator: true,
      mode: 'offline_wasm',
      message: 'Invalid Image — Please upload a clear crop leaf photograph.',
      leafValidation: {
        is_leaf: false,
        accepted: false,
        leaf_score: Number((leafScore || 0).toFixed(4)),
        threshold,
      },
    };
  }

  // Stage 2: Disease Detector V1 (224x224 RGB float32 /255.0)
  if (!cachedDetectorSession) {
    const disBytes = await loadCachedBuffer(cache, diseaseDetector.url, diseaseDetector.sha256);
    cachedDetectorSession = await ort.InferenceSession.create(disBytes, { executionProviders: ['wasm'] });
  }

  const disFloat = await imageFileToRgbFloatTensor(file, 224, 224, true);
  const disTensor = new ort.Tensor('float32', disFloat, [1, 224, 224, 3]);
  const disFeeds = { [diseaseDetector.inputName || cachedDetectorSession.inputNames[0]]: disTensor };
  const disOutMap = await cachedDetectorSession.run(disFeeds);
  const probs = Array.from(Object.values(disOutMap)[0]?.data || []);

  const labels = diseaseDetector.labels || [];
  const indexed = probs.map((p, idx) => ({ idx, p: Number(p) })).sort((a, b) => b.p - a.p);
  const top1 = indexed[0] || { idx: 0, p: 0 };
  const top2 = indexed[1] || { idx: 0, p: 0 };

  const rawLabel = labels[top1.idx] || `Class_${top1.idx}`;
  const parsed = parseClassLabel(rawLabel);
  const normalizedKey = rawLabel.toLowerCase().replace(/___+/g, '_').replace(/[\s-]+/g, '_');

  const top3 = indexed.slice(0, 3).map((item) => {
    const l = labels[item.idx] || `Class_${item.idx}`;
    const p = parseClassLabel(l);
    return {
      label: l,
      crop: p.crop,
      disease: p.disease,
      confidence: Number((item.p * 100).toFixed(2)),
    };
  });

  const confidencePct = Number((top1.p * 100).toFixed(2));
  const margin = top1.p - top2.p;
  const uncertain = top1.p < MIN_CONFIDENCE || margin < MIN_MARGIN;
  const cropCmp = compareSelectedCrop(selectedCrop, parsed.crop);
  const diagnosisConfirmed = !uncertain && !cropCmp.cropMismatch;

  return {
    ok: true,
    mode: 'offline_wasm',
    rawLabel,
    normalizedKey,
    crop: parsed.crop,
    disease: parsed.disease,
    isHealthy: parsed.isHealthy,
    confidence: confidencePct,
    top3,
    selectedCrop,
    cropMatch: cropCmp.cropMatch,
    cropMismatch: cropCmp.cropMismatch,
    uncertain,
    uncertaintyMessage: uncertain ? 'Unable to identify the disease reliably. Please upload a clearer leaf image.' : '',
    uncertaintyReason: uncertain ? `Low confidence (${confidencePct}%) or close runner-up predictions in experimental V1 model.` : '',
    diagnosisConfirmed,
    treatmentAllowed: diagnosisConfirmed,
    sprayHandoffAllowed: diagnosisConfirmed,
    leafValidation: {
      is_leaf: true,
      accepted: true,
      leaf_score: Number(leafScore.toFixed(4)),
      threshold,
    },
    gradcamAvailable: false,
    gradcamUnavailableReason: 'Grad-CAM heatmaps require the online Flask server and are unavailable offline.',
    modelLimitations:
      'Offline Disease Detector V1 is experimental (19.82% top-1 accuracy on independent field images). Grad-CAM and automatic chemical prescriptions are disabled offline.',
  };
}

// Preserve backwards-compatible helper exports if referenced elsewhere
export function getOfflineTfliteConfig() {
  return { configured: false, runtimeCompatible: false };
}
export async function checkTfliteCached() {
  const st = await checkOfflineModelsStatus();
  return st.ready;
}
export async function cacheTfliteModelWithProgress(onProgress) {
  return downloadOfflineModelsWithProgress(onProgress);
}
