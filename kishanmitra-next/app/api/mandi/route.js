/**
 * Server-side Official AGMARKNET / data.gov.in Mandi Price API Route.
 * Uses resource ID 9ef84268-d588-465a-a308-a864a43d0070 ("Current Daily Price of Various Commodities").
 * Supports:
 *   1. Direct server-side data.gov.in AGMARKNET integration (default in local / direct mode).
 *   2. Render Flask backend alternative provider (`MANDI_BACKEND_URL` / `NEXT_PUBLIC_MODEL_API_URL` / fallback `https://krishimitra-ai-m43c.onrender.com`)
 *      when `MANDI_PROVIDER=render` (explicit switch after Render verification) or automatically on direct network failure (`ECONNREFUSED` / timeout).
 * Never disables TLS verification and never fabricates market prices.
 */
import https from 'node:https';
import http from 'node:http';
import zlib from 'node:zlib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 25;

const OGD_RESOURCE_ID = '9ef84268-d588-465a-a308-a864a43d0070';
const DEFAULT_RENDER_BACKEND_URL = 'https://krishimitra-ai-m43c.onrender.com';
const CACHE_TTL_MS = 15 * 60 * 1000;
const mandiCache = new Map();

const REQUEST_HEADERS = {
  Accept: 'application/json, text/plain, */*',
  'Accept-Language': 'en-IN,en;q=0.9',
  'User-Agent': 'KrishiMitraAI/1.0 (+https://krishimitra.ai; Node.js HTTPS)',
};

function sanitizeEnvValue(raw) {
  return String(raw || '')
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .trim();
}

function redactForLog(input, secret = '') {
  let out = String(input || '').replace(/([?&]api-key=)[^&\s]+/gi, '$1[REDACTED]');
  if (secret && secret.length >= 6) {
    out = out.split(secret).join('[REDACTED]');
  }
  return out;
}

function decodeBodyBuffer(buf, contentEncoding = '') {
  const enc = String(contentEncoding || '').toLowerCase();
  if (enc.includes('gzip')) return zlib.gunzipSync(buf).toString('utf8');
  if (enc.includes('deflate')) return zlib.inflateSync(buf).toString('utf8');
  if (enc.includes('br') && typeof zlib.brotliDecompressSync === 'function') {
    return zlib.brotliDecompressSync(buf).toString('utf8');
  }
  return buf.toString('utf8');
}

function fetchViaNodeHttpIpv4(targetUrl, { timeoutMs = 9000 } = {}) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(targetUrl);
    const transport = parsed.protocol === 'https:' ? https : http;
    const req = transport.request(
      parsed,
      {
        method: 'GET',
        family: 4,
        rejectUnauthorized: true,
        headers: {
          ...REQUEST_HEADERS,
          'Accept-Encoding': 'gzip, deflate, br',
          Connection: 'close',
        },
        timeout: timeoutMs,
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          try {
            const rawText = decodeBodyBuffer(Buffer.concat(chunks), res.headers['content-encoding']);
            resolve({ status: res.statusCode || 502, text: rawText });
          } catch (decodeErr) {
            reject(decodeErr);
          }
        });
      }
    );
    req.on('timeout', () => {
      const err = new Error(`Upstream timeout after ${timeoutMs}ms`);
      err.name = 'AbortError';
      err.code = 'ETIMEDOUT';
      req.destroy(err);
    });
    req.on('error', (err) => reject(err));
    req.end();
  });
}

async function fetchViaWebFetch(targetUrl, { timeoutMs = 8500 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(targetUrl, {
      method: 'GET',
      cache: 'no-store',
      headers: REQUEST_HEADERS,
      signal: controller.signal,
    });
    const text = await res.text();
    return { status: res.status, text };
  } finally {
    clearTimeout(timer);
  }
}

function extractErrorCode(err) {
  return err?.cause?.code || err?.code || (err?.name === 'AbortError' ? 'ETIMEDOUT' : 'NETWORK_ERROR');
}

async function fetchUpstreamWithRetry(targetUrl, { secretForLog = '', safeTargetDesc = '' } = {}) {
  const attempts = [
    { transport: 'fetch', timeoutMs: 7500, backoffMs: 300 },
    { transport: 'https-ipv4', timeoutMs: 8500, backoffMs: 500 },
  ];

  let lastResult = null;
  let lastError = null;

  for (let i = 0; i < attempts.length; i++) {
    const spec = attempts[i];
    try {
      const res =
        spec.transport === 'fetch'
          ? await fetchViaWebFetch(targetUrl, { timeoutMs: spec.timeoutMs })
          : await fetchViaNodeHttpIpv4(targetUrl, { timeoutMs: spec.timeoutMs });

      if (res.status >= 200 && res.status < 300) {
        return { ok: true, status: res.status, text: res.text, transport: spec.transport };
      }

      lastResult = { ...res, transport: spec.transport };
      const snippet = redactForLog(res.text.slice(0, 180).replace(/\s+/g, ' '), secretForLog);
      console.warn(
        `[mandi-api] attempt=${i + 1}/${attempts.length} transport=${spec.transport} status=${res.status} target=${safeTargetDesc} detail=${JSON.stringify(snippet)}`
      );

      const retryableHttp = [429, 500, 502, 503, 504].includes(res.status) || (res.status === 403 && i === 0);
      if (!retryableHttp) {
        return { ok: false, kind: 'upstream_error', status: res.status, snippet, transport: spec.transport };
      }
    } catch (err) {
      lastError = err;
      const code = extractErrorCode(err);
      const cleanMsg = redactForLog(err?.message || '', secretForLog);
      console.warn(
        `[mandi-api] attempt=${i + 1}/${attempts.length} transport=${spec.transport} errorCode=${code} target=${safeTargetDesc} msg=${JSON.stringify(cleanMsg)}`
      );
    }

    if (spec.backoffMs > 0 && i < attempts.length - 1) {
      await new Promise((r) => setTimeout(r, spec.backoffMs));
    }
  }

  if (lastResult) {
    const snippet = redactForLog(lastResult.text.slice(0, 180).replace(/\s+/g, ' '), secretForLog);
    return { ok: false, kind: 'upstream_error', status: lastResult.status, snippet, transport: lastResult.transport };
  }

  const errCode = extractErrorCode(lastError);
  return {
    ok: false,
    kind: lastError?.name === 'AbortError' || errCode === 'ETIMEDOUT' ? 'timeout' : 'network_error',
    errorCode: errCode,
  };
}

function normalizeRecords(data) {
  const rawList = Array.isArray(data?.records) ? data.records : Array.isArray(data) ? data : [];
  return rawList
    .map((r, idx) => ({
      id: `ogd-${idx}-${r.market || r.mandi || idx}`,
      crop: String(r.commodity || r.crop || '').trim(),
      variety: String(r.variety || 'Standard').trim(),
      grade: String(r.grade || 'FAQ').trim(),
      state: String(r.state || '').trim(),
      district: String(r.district || '').trim(),
      mandi: String(r.market || r.mandi || '').trim(),
      minPrice: Number(r.min_price ?? r.minPrice ?? 0),
      maxPrice: Number(r.max_price ?? r.maxPrice ?? 0),
      modalPrice: Number(r.modal_price ?? r.modalPrice ?? 0),
      unit: '₹/Quintal',
      arrivalDate: String(r.arrival_date || r.date || '').trim(),
    }))
    .filter((r) => r.crop && Number.isFinite(r.modalPrice) && r.modalPrice > 0);
}

function resolveRenderBaseUrl() {
  const explicit = sanitizeEnvValue(process.env.MANDI_BACKEND_URL || process.env.RENDER_BACKEND_URL);
  if (explicit && /^https?:\/\//i.test(explicit)) return explicit.replace(/\/+$/, '');
  const modelUrl = sanitizeEnvValue(process.env.NEXT_PUBLIC_MODEL_API_URL);
  if (modelUrl && /onrender\.com/i.test(modelUrl)) return modelUrl.replace(/\/+$/, '');
  return DEFAULT_RENDER_BACKEND_URL;
}

async function fetchFromRenderBackend({ state, district, commodity, market, limit }) {
  const baseUrl = resolveRenderBaseUrl();
  const qs = new URLSearchParams({ limit: String(limit) });
  if (state) qs.set('state', state);
  if (district) qs.set('district', district);
  if (commodity) qs.set('commodity', commodity);
  if (market) qs.set('market', market);

  const renderUrl = `${baseUrl}/api/mandi?${qs.toString()}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14000);
  try {
    const res = await fetch(renderUrl, {
      method: 'GET',
      cache: 'no-store',
      headers: REQUEST_HEADERS,
      signal: controller.signal,
    });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text || '{}');
    } catch {
      json = null;
    }
    if (!res.ok || !json?.ok) {
      console.warn(
        `[mandi-api] render-provider status=${res.status} ok=${Boolean(json?.ok)} mode=${json?.mode || 'http_error'} target=${baseUrl}/api/mandi`
      );
      return {
        ok: false,
        status: res.status,
        mode: json?.mode || 'upstream_error',
        errorCode: json?.errorCode || `HTTP_${res.status}`,
        message: json?.message || `Render backend returned HTTP ${res.status}.`,
      };
    }
    return { ok: true, payload: { ...json, via: 'render_backend' } };
  } catch (err) {
    const code = extractErrorCode(err);
    console.warn(`[mandi-api] render-provider errorCode=${code} target=${baseUrl}/api/mandi`);
    return {
      ok: false,
      status: 504,
      mode: err?.name === 'AbortError' || code === 'ETIMEDOUT' ? 'timeout' : 'network_error',
      errorCode: code,
      message: 'Could not reach Render Mandi backend.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const state = (searchParams.get('state') || '').trim();
  const district = (searchParams.get('district') || '').trim();
  const commodity = (searchParams.get('commodity') || '').trim();
  const market = (searchParams.get('market') || '').trim();
  const limit = Math.min(200, Math.max(10, Number(searchParams.get('limit') || 100) || 100));

  const dataGovKey = sanitizeEnvValue(process.env.DATA_GOV_API_KEY);
  const customMandiUrl = sanitizeEnvValue(process.env.NEXT_PUBLIC_MANDI_API_URL);
  const mandiProvider = sanitizeEnvValue(process.env.MANDI_PROVIDER || 'auto').toLowerCase();
  const hasExplicitRenderConfig = Boolean(
    sanitizeEnvValue(process.env.MANDI_BACKEND_URL || process.env.RENDER_BACKEND_URL) ||
      mandiProvider === 'render'
  );

  if (!dataGovKey && !customMandiUrl && !hasExplicitRenderConfig) {
    return Response.json(
      {
        ok: false,
        mode: 'credentials_missing',
        source: 'Open Government Data Platform (data.gov.in AGMARKNET)',
        message:
          'DATA_GOV_API_KEY is not configured. Upload an official AGMARKNET CSV or enter local APMC prices manually.',
        records: [],
      },
      { status: 200 }
    );
  }

  const cacheKey = `${mandiProvider}|${state}|${district}|${commodity}|${market}|${limit}`;
  const cached = mandiCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return Response.json({ ...cached.payload, cached: true }, { status: 200 });
  }

  // Explicit Render mode (enable via MANDI_PROVIDER=render only after Render /api/mandi verification passes)
  if (mandiProvider === 'render') {
    const renderRes = await fetchFromRenderBackend({ state, district, commodity, market, limit });
    if (renderRes.ok) {
      mandiCache.set(cacheKey, { ts: Date.now(), payload: renderRes.payload });
      return Response.json(renderRes.payload, { status: 200 });
    }
    return Response.json(
      {
        ok: false,
        mode: renderRes.mode,
        errorCode: renderRes.errorCode,
        source: 'Open Government Data Platform (data.gov.in via Render)',
        message: `${renderRes.message} Upload CSV or enter local prices manually.`,
        records: [],
      },
      { status: renderRes.status === 504 ? 504 : 502 }
    );
  }

  // Direct AGMARKNET / Custom Mandi URL flow (default on localhost & auto mode)
  let url = '';
  let safeTargetDesc = '';
  if (customMandiUrl) {
    const params = new URLSearchParams();
    if (state) params.set('state', state);
    if (district) params.set('district', district);
    if (commodity) params.set('commodity', commodity);
    if (market) params.set('market', market);
    url = `${customMandiUrl}${customMandiUrl.includes('?') ? '&' : '?'}${params.toString()}`;
    safeTargetDesc = 'custom_mandi_url';
  } else if (dataGovKey) {
    const params = new URLSearchParams({
      'api-key': dataGovKey,
      format: 'json',
      limit: String(limit),
    });
    if (state) params.set('filters[state]', state);
    if (district) params.set('filters[district]', district);
    if (commodity) params.set('filters[commodity]', commodity);
    if (market) params.set('filters[market]', market);
    url = `https://api.data.gov.in/resource/${OGD_RESOURCE_ID}?${params.toString()}`;
    safeTargetDesc = `api.data.gov.in/resource/${OGD_RESOURCE_ID}(keyLen=${dataGovKey.length},state=${state || 'all'},market=${market || 'all'})`;
  }

  let directUpstream = null;
  if (url) {
    directUpstream = await fetchUpstreamWithRetry(url, {
      secretForLog: dataGovKey,
      safeTargetDesc,
    });

    if (directUpstream.ok) {
      try {
        const data = JSON.parse(directUpstream.text || '{}');
        const records = normalizeRecords(data);
        const payload = {
          ok: true,
          cached: false,
          mode: 'live_daily_mandi',
          source: customMandiUrl
            ? 'Configured Authorized Mandi API'
            : 'AGMARKNET — Open Government Data Platform (data.gov.in)',
          updatedAt: new Date().toISOString(),
          note: 'Reported daily APMC wholesale market prices (not real-time streaming).',
          records,
        };
        mandiCache.set(cacheKey, { ts: Date.now(), payload });
        return Response.json(payload, { status: 200 });
      } catch (parseErr) {
        console.error(`[mandi-api] invalid JSON from ${safeTargetDesc}: ${parseErr?.message}`);
        directUpstream = { ok: false, kind: 'upstream_error', status: 502 };
      }
    }
  }

  // Automatic Render fallback when direct data.gov.in is blocked/refused (e.g. Vercel AWS ECONNREFUSED) or explicit backend URL is set
  const shouldTryRenderFallback =
    hasExplicitRenderConfig ||
    (directUpstream && (directUpstream.kind === 'network_error' || directUpstream.kind === 'timeout'));

  if (shouldTryRenderFallback) {
    const renderRes = await fetchFromRenderBackend({ state, district, commodity, market, limit });
    if (renderRes.ok) {
      const payload = { ...renderRes.payload, via: 'render_backend_fallback' };
      mandiCache.set(cacheKey, { ts: Date.now(), payload });
      return Response.json(payload, { status: 200 });
    }
  }

  if (directUpstream?.kind === 'upstream_error') {
    return Response.json(
      {
        ok: false,
        mode: 'upstream_error',
        upstreamStatus: directUpstream.status,
        source: 'Open Government Data Platform (data.gov.in)',
        message:
          directUpstream.status === 403
            ? 'Official market API returned HTTP 403 (verify DATA_GOV_API_KEY and restart server). Use CSV import or manual entry instead.'
            : `Official market API returned HTTP ${directUpstream.status}. Use CSV import or manual entry instead.`,
        records: [],
      },
      { status: 502 }
    );
  }

  return Response.json(
    {
      ok: false,
      mode: directUpstream?.kind || 'network_error',
      errorCode: directUpstream?.errorCode || 'NETWORK_ERROR',
      source: 'Open Government Data Platform (data.gov.in)',
      message: 'Could not reach official mandi API right now. Upload CSV or enter local prices.',
      records: [],
    },
    { status: 504 }
  );
}
