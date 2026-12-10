/**
 * Server-side Official AGMARKNET / data.gov.in Mandi Price API Route.
 * Uses resource ID 9ef84268-d588-465a-a308-a864a43d0070 ("Current Daily Price of Various Commodities").
 * Never fabricates market prices when DATA_GOV_API_KEY / NEXT_PUBLIC_MANDI_API_URL is absent or fails.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const OGD_RESOURCE_ID = '9ef84268-d588-465a-a308-a864a43d0070';
const CACHE_TTL_MS = 15 * 60 * 1000;
const mandiCache = new Map();

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const state = (searchParams.get('state') || '').trim();
  const district = (searchParams.get('district') || '').trim();
  const commodity = (searchParams.get('commodity') || '').trim();
  const limit = Math.min(200, Math.max(10, Number(searchParams.get('limit') || 100)));

  const dataGovKey = (process.env.DATA_GOV_API_KEY || '').trim();
  const customMandiUrl = (process.env.NEXT_PUBLIC_MANDI_API_URL || '').trim();

  if (!dataGovKey && !customMandiUrl) {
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

  const cacheKey = `${state}|${district}|${commodity}|${limit}`;
  const cached = mandiCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return Response.json({ ...cached.payload, cached: true }, { status: 200 });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    let url = '';
    if (customMandiUrl) {
      const params = new URLSearchParams();
      if (state) params.set('state', state);
      if (district) params.set('district', district);
      if (commodity) params.set('commodity', commodity);
      url = `${customMandiUrl}${customMandiUrl.includes('?') ? '&' : '?'}${params.toString()}`;
    } else {
      const params = new URLSearchParams({
        'api-key': dataGovKey,
        format: 'json',
        limit: String(limit),
      });
      if (state) params.set('filters[state]', state);
      if (district) params.set('filters[district]', district);
      if (commodity) params.set('filters[commodity]', commodity);
      url = `https://api.data.gov.in/resource/${OGD_RESOURCE_ID}?${params.toString()}`;
    }

    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      return Response.json(
        {
          ok: false,
          mode: 'upstream_error',
          source: 'Open Government Data Platform (data.gov.in)',
          message: `Official market API returned HTTP ${res.status}. Use CSV import or manual entry instead.`,
          records: [],
        },
        { status: 502 }
      );
    }

    const data = await res.json();
    const rawList = Array.isArray(data?.records) ? data.records : Array.isArray(data) ? data : [];
    const records = rawList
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
  } catch (err) {
    return Response.json(
      {
        ok: false,
        mode: err?.name === 'AbortError' ? 'timeout' : 'network_error',
        source: 'Open Government Data Platform (data.gov.in)',
        message: 'Could not reach official mandi API right now. Upload CSV or enter local prices.',
        records: [],
      },
      { status: 504 }
    );
  } finally {
    clearTimeout(timer);
  }
}
