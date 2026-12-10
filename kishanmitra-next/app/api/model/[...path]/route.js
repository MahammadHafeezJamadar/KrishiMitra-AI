import { NextResponse } from 'next/server';

const FLASK_BACKEND_URL = (
  process.env.MODEL_API_URL ||
  process.env.NEXT_PUBLIC_MODEL_API_URL ||
  'http://127.0.0.1:5000'
).replace(/\/+$/, '');

const ALLOWED_SUBPATHS = new Set([
  'health',
  'classes',
  'thresholds',
  'validate-leaf',
  'predict',
  'model/tflite',
]);

async function forward(request, context) {
  const params = await context.params;
  const sub = Array.isArray(params?.path) ? params.path.join('/') : '';
  if (!ALLOWED_SUBPATHS.has(sub)) {
    return NextResponse.json({ ok: false, errorCode: 'not_found' }, { status: 404 });
  }

  const targetUrl = `${FLASK_BACKEND_URL}/api/${sub}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  try {
    const headers = new Headers();
    const contentType = request.headers.get('content-type');
    if (contentType) headers.set('content-type', contentType);

    const init = {
      method: request.method,
      headers,
      signal: controller.signal,
    };

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      init.body = await request.arrayBuffer();
    }

    const upstream = await fetch(targetUrl, init);
    const buf = await upstream.arrayBuffer();
    const outHeaders = new Headers();
    const upstreamCt = upstream.headers.get('content-type');
    if (upstreamCt) outHeaders.set('content-type', upstreamCt);
    const disp = upstream.headers.get('content-disposition');
    if (disp) outHeaders.set('content-disposition', disp);

    return new NextResponse(buf, {
      status: upstream.status,
      headers: outHeaders,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        errorCode: err?.name === 'AbortError' ? 'timeout' : 'backend_unreachable',
        error: 'Unable to reach local Flask AI model server.',
      },
      { status: 503 }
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
