import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const DEFAULT_RENDER_BACKEND_URL = 'https://krishimitra-ai-m43c.onrender.com';

function resolveBackendUrl() {
  const raw =
    process.env.MODEL_API_URL ||
    process.env.RENDER_BACKEND_URL ||
    process.env.NEXT_PUBLIC_MODEL_API_URL ||
    (process.env.VERCEL ? DEFAULT_RENDER_BACKEND_URL : 'http://127.0.0.1:5000');
  return String(raw || '')
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .replace(/\/+$/, '');
}

const ALLOWED_SUBPATHS = new Set([
  'health',
  'classes',
  'thresholds',
  'validate-leaf',
  'predict',
  'model/tflite',
]);

function classifyProxyError(err, backendUrl) {
  const code = err?.cause?.code || err?.code || '';
  const isRender = /onrender\.com/i.test(backendUrl);
  if (err?.name === 'AbortError' || code === 'ETIMEDOUT' || code === 'UND_ERR_CONNECT_TIMEOUT') {
    return {
      status: 504,
      errorCode: 'timeout',
      detail: isRender
        ? 'Render AI backend timed out while waking up or running inference.'
        : 'AI backend request timed out.',
    };
  }
  if (code === 'ECONNREFUSED' || code === 'ENOTFOUND' || code === 'ECONNRESET' || code === 'EAI_AGAIN') {
    return {
      status: 503,
      errorCode: 'network_error',
      detail: `Network error connecting to AI backend (${code}).`,
    };
  }
  return {
    status: 503,
    errorCode: 'backend_unreachable',
    detail: isRender
      ? 'Render AI backend is currently starting or temporarily unreachable.'
      : 'Unable to reach AI model server.',
  };
}

function attachNoCacheHeaders(headers) {
  headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  headers.set('Pragma', 'no-cache');
  headers.set('Expires', '0');
  return headers;
}

async function forward(request, context) {
  const params = await context.params;
  const sub = Array.isArray(params?.path) ? params.path.join('/') : '';
  if (!ALLOWED_SUBPATHS.has(sub)) {
    return NextResponse.json(
      { ok: false, errorCode: 'not_found' },
      { status: 404, headers: attachNoCacheHeaders(new Headers()) }
    );
  }

  const backendUrl = resolveBackendUrl();
  const targetUrl = `${backendUrl}/api/${sub}`;
  const timeoutMs = sub === 'health' || sub === 'classes' ? 20000 : 50000;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers = new Headers();
    headers.set('Accept', 'application/json');
    const contentType = request.headers.get('content-type');
    if (contentType) headers.set('content-type', contentType);

    const init = {
      method: request.method,
      headers,
      cache: 'no-store',
      signal: controller.signal,
    };

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      init.body = await request.arrayBuffer();
    }

    const upstream = await fetch(targetUrl, init);
    const buf = await upstream.arrayBuffer();
    const outHeaders = attachNoCacheHeaders(new Headers());
    const upstreamCt = upstream.headers.get('content-type');
    if (upstreamCt) outHeaders.set('content-type', upstreamCt);
    const disp = upstream.headers.get('content-disposition');
    if (disp) outHeaders.set('content-disposition', disp);

    return new NextResponse(buf, {
      status: upstream.status,
      headers: outHeaders,
    });
  } catch (err) {
    const info = classifyProxyError(err, backendUrl);
    console.warn(`[model-proxy] sub=${sub} errorCode=${info.errorCode} status=${info.status}`);
    return NextResponse.json(
      {
        ok: false,
        errorCode: info.errorCode,
        error: info.detail,
      },
      { status: info.status, headers: attachNoCacheHeaders(new Headers()) }
    );
  } finally {
    clearTimeout(timeout);
  }
}

export async function GET(request, context) {
  return forward(request, context);
}

export async function POST(request, context) {
  return forward(request, context);
}
