import crypto from 'node:crypto';
import { getDecisionWeather } from '../../../lib/decision/weatherService';
import { validateHybridDecisionInput, buildDeterministicDecisionPlan } from '../../../lib/decision/ruleEngine';
import { enhancePlanWithOptionalAi } from '../../../lib/decision/aiAdapter';
import { localizeHybridPlan } from '../../../lib/decision/localizePlan';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Simple in-memory sliding-window rate limiter per client IP (30 req / 60s)
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 30;
const rateBuckets = new Map();

function checkRateLimit(clientKey) {
  const now = Date.now();
  const existing = rateBuckets.get(clientKey) || [];
  const active = existing.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (active.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(clientKey, active);
    return { allowed: false, retryAfterSec: Math.ceil((RATE_WINDOW_MS - (now - active[0])) / 1000) };
  }
  active.push(now);
  rateBuckets.set(clientKey, active);
  if (rateBuckets.size > 500) {
    // Prune stale IP buckets safely
    for (const [k, list] of rateBuckets.entries()) {
      if (!list.some((ts) => now - ts < RATE_WINDOW_MS)) {
        rateBuckets.delete(k);
      }
    }
  }
  return { allowed: true };
}

function getClientIp(request) {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return request.headers.get('x-real-ip') || 'local';
}

export async function POST(request) {
  const clientIp = getClientIp(request);
  const rl = checkRateLimit(clientIp);
  if (!rl.allowed) {
    return Response.json(
      {
        ok: false,
        errorCode: 'rate_limited',
        message: `Too many requests. Please wait ${rl.retryAfterSec}s before generating another plan.`,
      },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  let body;
  try {
    const rawText = await request.text();
    if (rawText.length > 65_536) {
      return Response.json(
        { ok: false, errorCode: 'payload_too_large', message: 'Request payload exceeds 64 KB limit.' },
        { status: 413 }
      );
    }
    body = JSON.parse(rawText || '{}');
  } catch {
    return Response.json(
      { ok: false, errorCode: 'invalid_json', message: 'Malformed JSON body.' },
      { status: 400 }
    );
  }

  // Layer A validation
  const validation = validateHybridDecisionInput(body);
  if (!validation.ok) {
    return Response.json(
      { ok: false, errorCode: validation.code || 'validation_error', message: validation.message },
      { status: 400 }
    );
  }

  try {
    // Live weather retrieval (server-side Open-Meteo with explicit unavailable fallback)
    const weatherData = await getDecisionWeather({
      location: body.location,
      lat: body.lat,
      lon: body.lon,
      forceOfflineTest: Boolean(body.forceOfflineWeatherTest),
    });

    // Layer B + Layer C deterministic verified rule engine
    const deterministicPlan = buildDeterministicDecisionPlan({
      input: body,
      weatherData,
    });

    // Layer D optional server-side Generative AI narrative adapter (never overrides rules)
    const aiResult = await enhancePlanWithOptionalAi({
      deterministicPlan,
      lang: body.lang || 'en',
      overrideProvider: body.aiProviderOverride || null,
    });

    // Multilingual localization
    const localized = localizeHybridPlan(deterministicPlan, body.lang || 'en');

    const planId = `km-plan-${crypto.randomUUID().slice(0, 8)}`;
    const generatedAt = new Date().toISOString();

    return Response.json(
      {
        ok: true,
        planId,
        generatedAt,
        generationMode: aiResult.generationMode,
        aiStatus: aiResult.aiStatus,
        aiNarrative: aiResult.aiNarrative,
        weatherData,
        ...localized,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error('[api/decision] Unexpected processing failure:', err?.message || err);
    return Response.json(
      {
        ok: false,
        errorCode: 'decision_engine_error',
        message: 'Unable to process the farm plan right now. Please check your inputs and retry.',
      },
      { status: 500 }
    );
  }
}
