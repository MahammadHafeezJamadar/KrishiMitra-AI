/**
 * Server-side Live Open-Meteo Weather & Evapotranspiration Service.
 * Never fabricates weather data when Open-Meteo is unreachable or location is unrecognized.
 */

import { INDIA_STATES_AND_UTS } from '../indiaLocations.js';

const EXTRA_AGRI_COORDS = {
  kolar: { name: 'Kolar', admin1: 'Karnataka', lat: 13.1367, lon: 78.1291 },
  mandya: { name: 'Mandya', admin1: 'Karnataka', lat: 12.5218, lon: 76.8951 },
  tumakuru: { name: 'Tumakuru', admin1: 'Karnataka', lat: 13.3379, lon: 77.1173 },
  ramanagara: { name: 'Ramanagara', admin1: 'Karnataka', lat: 12.7209, lon: 77.2799 },
  hassan: { name: 'Hassan', admin1: 'Karnataka', lat: 13.0072, lon: 76.0962 },
  dharwad: { name: 'Dharwad', admin1: 'Karnataka', lat: 15.4589, lon: 75.0078 },
  chikkamagaluru: { name: 'Chikkamagaluru', admin1: 'Karnataka', lat: 13.3161, lon: 75.7720 },
  chitradurga: { name: 'Chitradurga', admin1: 'Karnataka', lat: 14.2251, lon: 76.3980 },
};

function resolveKnownIndianLocation(rawLoc) {
  const clean = String(rawLoc || '').toLowerCase();
  for (const state of INDIA_STATES_AND_UTS) {
    for (const city of state.cities || []) {
      if (clean.includes(city.name.toLowerCase())) {
        return { lat: city.lat, lon: city.lon, label: `${city.name}, ${state.name}, India` };
      }
    }
  }
  for (const [slug, meta] of Object.entries(EXTRA_AGRI_COORDS)) {
    if (clean.includes(slug)) {
      return { lat: meta.lat, lon: meta.lon, label: `${meta.name}, ${meta.admin1}, India` };
    }
  }
  return null;
}

const WEATHER_TTL_MS = 10 * 60 * 1000;
const serverWeatherCache = new Map();

async function fetchJsonWithTimeout(url, timeoutMs = 12000) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      if (attempt === 1) throw err;
    } finally {
      clearTimeout(timer);
    }
  }
}

export async function getDecisionWeather({ location, lat, lon, forceOfflineTest = false }) {
  if (forceOfflineTest) {
    return {
      status: 'unavailable',
      source: 'Open-Meteo Weather API (not reached)',
      retrievedAt: null,
      locationResolved: null,
      reason: 'Weather test override enabled; no weather assumptions fabricated.',
      current: null,
      forecast: [],
    };
  }

  const rawLoc = String(location || '').trim();
  const hasCoords =
    lat !== null &&
    lat !== undefined &&
    lon !== null &&
    lon !== undefined &&
    Number.isFinite(Number(lat)) &&
    Number.isFinite(Number(lon));

  if (!hasCoords && (!rawLoc || rawLoc.toLowerCase() === 'unknown')) {
    return {
      status: 'unavailable',
      source: 'Open-Meteo Weather API',
      retrievedAt: null,
      locationResolved: null,
      reason: 'Location was marked Unknown; live weather lookup skipped.',
      current: null,
      forecast: [],
    };
  }

  const cacheKey = hasCoords
    ? `ll:${Number(lat).toFixed(2)},${Number(lon).toFixed(2)}`
    : `loc:${rawLoc.toLowerCase()}`;
  const cached = serverWeatherCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < WEATHER_TTL_MS) {
    return { ...cached.payload, cached: true };
  }

  try {
    let targetLat = hasCoords ? Number(lat) : null;
    let targetLon = hasCoords ? Number(lon) : null;
    let resolvedLabel = rawLoc || 'Farm Coordinates';

    if (targetLat === null || targetLon === null) {
      const builtIn = resolveKnownIndianLocation(rawLoc);
      if (builtIn) {
        targetLat = builtIn.lat;
        targetLon = builtIn.lon;
        resolvedLabel = builtIn.label;
      } else {
        // Strip trailing ", State" or try clean city token first if needed
        const primaryQuery = rawLoc.split(',')[0].trim();
        const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
          primaryQuery
        )}&count=3&language=en&format=json`;
        const geoData = await fetchJsonWithTimeout(geoUrl, 9000);
        const results = Array.isArray(geoData?.results) ? geoData.results : [];
        const best =
          results.find((r) => String(r.country_code || '').toUpperCase() === 'IN') || results[0];
        if (!best) {
          return {
            status: 'unavailable',
            source: 'Open-Meteo Geocoding API',
            retrievedAt: new Date().toISOString(),
            locationResolved: null,
            reason: `Could not resolve coordinates for "${rawLoc}". Providing non-location-specific guidance.`,
            current: null,
            forecast: [],
          };
        }
        targetLat = Number(best.latitude);
        targetLon = Number(best.longitude);
        resolvedLabel = [best.name, best.admin1, best.country].filter(Boolean).join(', ');
      }
    }

    const params = new URLSearchParams({
      latitude: String(targetLat),
      longitude: String(targetLon),
      current:
        'temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code',
      daily:
        'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,et0_fao_evapotranspiration',
      timezone: 'auto',
      forecast_days: '7',
    });

    const w = await fetchJsonWithTimeout(
      `https://api.open-meteo.com/v1/forecast?${params.toString()}`,
      10000
    );
    const cur = w?.current || {};
    const daily = w?.daily || {};
    const dates = Array.isArray(daily.time) ? daily.time : [];

    const forecast = dates.map((date, i) => ({
      date,
      tempMax: daily.temperature_2m_max?.[i] ?? null,
      tempMin: daily.temperature_2m_min?.[i] ?? null,
      rainSumMm: daily.precipitation_sum?.[i] ?? null,
      rainProbPct: daily.precipitation_probability_max?.[i] ?? null,
      windMaxKmh: daily.wind_speed_10m_max?.[i] ?? null,
      et0Mm: daily.et0_fao_evapotranspiration?.[i] ?? null,
      weatherCode: daily.weather_code?.[i] ?? null,
    }));

    const payload = {
      status: 'live',
      cached: false,
      source: 'Open-Meteo Live Weather & FAO ET₀ API (https://api.open-meteo.com)',
      retrievedAt: new Date().toISOString(),
      locationResolved: resolvedLabel,
      coordinates: { lat: targetLat, lon: targetLon },
      current: {
        temperatureC: cur.temperature_2m ?? null,
        humidityPct: cur.relative_humidity_2m ?? null,
        precipitationMm: cur.precipitation ?? null,
        windSpeedKmh: cur.wind_speed_10m ?? null,
        rainProbPct: forecast[0]?.rainProbPct ?? null,
        expectedRainTodayMm: forecast[0]?.rainSumMm ?? null,
        et0TodayMm: forecast[0]?.et0Mm ?? null,
        weatherCode: cur.weather_code ?? null,
      },
      forecast,
      reason: null,
    };

    serverWeatherCache.set(cacheKey, { ts: Date.now(), payload });
    return payload;
  } catch (err) {
    return {
      status: 'unavailable',
      source: 'Open-Meteo Weather API',
      retrievedAt: new Date().toISOString(),
      locationResolved: null,
      reason: `Live weather request failed (${err?.name === 'AbortError' ? 'timeout' : 'network/service error'}). No simulated weather values used.`,
      current: null,
      forecast: [],
    };
  }
}
