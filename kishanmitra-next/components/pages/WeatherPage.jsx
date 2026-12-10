'use client';
import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Sun,
  Cloud,
  CloudFog,
  CloudRain,
  CloudLightning,
  MapPin,
  Search,
  Thermometer,
  Droplets,
  Wind,
  Sunrise,
  Sunset,
  AlertTriangle,
  ShieldAlert,
  RefreshCw,
  Compass,
  Sprout,
  Eye,
} from 'lucide-react';
import { useApp } from '../Provider';
import { INDIA_STATES_AND_UTS, getCitiesForState } from '../../lib/indiaLocations';
import { fetchWeatherByCoordsOrCity, fetchStateCitiesWeather } from '../../lib/api';
import { Shell, Note, Field, Tag, ErrorCard, SkeletonCard } from '../ui/NeoUI';
import { SafeImg } from '../ui/SafeImg';
import { LazyWeather3D } from '../3d/Lazy3D';

function WeatherIcon({ category, size = 28 }) {
  if (category === 'clear') return <Sun size={size} className="sun-pulse" />;
  if (category === 'rain') return <CloudRain size={size} />;
  if (category === 'storm') return <CloudLightning size={size} />;
  if (category === 'fog') return <CloudFog size={size} />;
  return <Cloud size={size} />;
}

function getConditionLabelKey(category) {
  if (category === 'clear') return 'condClear';
  if (category === 'rain') return 'condRain';
  if (category === 'storm') return 'condStorm';
  if (category === 'fog') return 'condFog';
  return 'condCloudy';
}

function computeHeuristicGuidance(w) {
  if (!w) return null;
  const hum = Number(w.humidity ?? 0);
  const wind = Number(w.windSpeed ?? 0);
  const rain = Number(w.rainProb ?? 0);
  const temp = Number(w.temperature ?? 25);

  const fungalRisk = hum >= 80 || (hum >= 70 && rain >= 45) ? 'HIGH' : hum >= 60 ? 'MODERATE' : 'LOW';
  const spraySuitability =
    rain >= 50 || wind >= 18 || temp >= 38
      ? 'UNFAVORABLE'
      : wind >= 12 || rain >= 30
      ? 'CAUTION'
      : 'FAVORABLE';

  const irrigation =
    rain >= 60
      ? 'Rain likely — pause scheduled irrigation and ensure field drainage.'
      : temp >= 35 && hum < 45
      ? 'High evapotranspiration — prefer early-morning or evening irrigation.'
      : 'Check top 5–8 cm root-zone soil moisture before scheduling irrigation.';

  const heatWarning =
    temp >= 38
      ? `High heat (${temp}°C) — watch for wilting in tender seedlings and avoid midday spraying.`
      : 'No extreme heat stress threshold detected.';

  const windWarning =
    wind >= 18
      ? `Elevated wind (${wind} km/h) — high spray drift risk; follow product label wind limits.`
      : `Wind speed (${wind} km/h) within calm-to-moderate field range.`;

  const rainAlert =
    rain >= 60
      ? `Elevated rain probability (${rain}%) — avoid foliar application if rain wash-off is likely.`
      : `Low-to-moderate rain probability (${rain}%).`;

  const tip =
    fungalRisk === 'HIGH'
      ? 'Inspect lower leaf surfaces for early spots due to elevated humidity.'
      : 'Good window for routine crop scouting, weeding, and soil moisture inspection.';

  const cropRisks = [
    {
      crop: 'Tomato / Potato (Early & Late Blight)',
      level: hum >= 80 && temp >= 14 && temp <= 26 ? 'HIGH' : hum >= 68 ? 'MODERATE' : 'LOW',
      rule: 'Favorable moisture rule: humidity >= 80% & mild temp (14–26°C).',
    },
    {
      crop: 'Rice (Blast / Brown Spot)',
      level: hum >= 80 && temp >= 20 && temp <= 30 ? 'HIGH' : hum >= 70 ? 'MODERATE' : 'LOW',
      rule: 'Favorable moisture rule: high canopy humidity >= 80% & 20–30°C.',
    },
    {
      crop: 'Wheat / Maize (Leaf Rust)',
      level: hum >= 65 && temp >= 15 && temp <= 26 ? 'MODERATE' : 'LOW',
      rule: 'Dew/humidity rule: humidity >= 65% & 15–26°C.',
    },
    {
      crop: 'Mango (Anthracnose)',
      level: rain >= 50 && hum >= 75 ? 'HIGH' : hum >= 65 ? 'MODERATE' : 'LOW',
      rule: 'Rain & humidity rule: rain prob >= 50% & humidity >= 75%.',
    },
  ];

  return {
    fungalRisk,
    spraySuitability,
    irrigation,
    heatWarning,
    windWarning,
    rainAlert,
    tip,
    cropRisks,
  };
}

export function WeatherPage() {
  const { t } = useApp();

  const [selectedState, setSelectedState] = useState('Karnataka');
  const [selectedCity, setSelectedCity] = useState('Bengaluru');
  const [searchQuery, setSearchQuery] = useState('');

  const [weather, setWeather] = useState(null);
  const [stateCitiesWeather, setStateCitiesWeather] = useState([]);
  const [loadingMain, setLoadingMain] = useState(false);
  const [loadingState, setLoadingState] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  async function loadDetailed({ city, lat, lon, forceRefresh = false }) {
    setLoadingMain(true);
    setErrorMsg('');
    const res = await fetchWeatherByCoordsOrCity({ city, lat, lon, forceRefresh });
    if (res.ok && res.data) {
      setWeather(res.data);
    } else {
      setWeather(null);
      setErrorMsg(t('unavailable'));
    }
    setLoadingMain(false);
  }

  async function loadStateBundle(stateName, forceRefresh = false) {
    const cities = getCitiesForState(stateName);
    if (!cities.length) return;
    setLoadingState(true);
    const res = await fetchStateCitiesWeather(stateName, cities, forceRefresh);
    setStateCitiesWeather(res.ok ? res.items : []);
    setLoadingState(false);

    // Automatically select first city of that state and load its detailed forecast
    const first = cities[0];
    setSelectedCity(first.name);
    loadDetailed({ city: `${first.name}, ${stateName}`, lat: first.lat, lon: first.lon, forceRefresh });
  }

  useEffect(() => {
    loadStateBundle('Karnataka', false);
  }, []);

  function handleStateChange(nextState) {
    setSelectedState(nextState);
    loadStateBundle(nextState, false);
  }

  function handleCityDropdownChange(cityName) {
    setSelectedCity(cityName);
    const cityObj = getCitiesForState(selectedState).find((c) => c.name === cityName);
    if (cityObj) {
      loadDetailed({ city: `${cityObj.name}, ${selectedState}`, lat: cityObj.lat, lon: cityObj.lon });
    }
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    loadDetailed({ city: searchQuery.trim(), forceRefresh: true });
  }

  function handleGps() {
    if (!navigator.geolocation) {
      setErrorMsg(t('unavailable'));
      return;
    }
    setLoadingMain(true);
    setErrorMsg('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        loadDetailed({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          forceRefresh: true,
        });
      },
      () => {
        setLoadingMain(false);
        setErrorMsg(t('unavailable'));
      },
      { timeout: 10000 }
    );
  }

  function handleRefreshAll() {
    loadStateBundle(selectedState, true);
  }

  const stateCities = getCitiesForState(selectedState);
  const guidance = computeHeuristicGuidance(weather);
  const chartData = (weather?.forecast || []).map((d) => ({
    date: String(d.date).slice(5),
    max: d.tempMax,
    min: d.tempMin,
    rainProb: d.rainProb,
  }));

  const bgImage =
    weather?.conditionKey === 'rain' || weather?.conditionKey === 'storm'
      ? '/images/farming/weather-rain.jpg'
      : '/images/farming/weather-sun.jpg';

  return (
    <Shell section="weather" badge={weather ? t('liveData') : t('unavailable')}>
      <div className="stack">
        <Note tone="pinkbg">
          <strong>{t('weatherLabelWarning')}</strong> — Open-Meteo Live API
        </Note>

        {/* Location Controls */}
        <div className="panel stack">
          <div className="grid">
            <Field label={t('stateSelect')}>
              <select value={selectedState} onChange={(e) => handleStateChange(e.target.value)}>
                {INDIA_STATES_AND_UTS.map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label={t('citySelect')}>
              <select value={selectedCity} onChange={(e) => handleCityDropdownChange(e.target.value)}>
                {stateCities.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>

            <form onSubmit={handleSearchSubmit}>
              <Field label={t('citySearch')}>
                <div className="row" style={{ flexWrap: 'nowrap' }}>
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="e.g. Indore, Pune, Shimla"
                  />
                  <button type="submit" className="btn dark sm" disabled={loadingMain}>
                    <Search size={15} />
                  </button>
                </div>
              </Field>
            </form>
          </div>

          <div className="ctas">
            <button type="button" className="btn lime magnetic-btn" onClick={handleGps} disabled={loadingMain}>
              <MapPin size={16} />
              {t('useGps')}
            </button>
            <button type="button" className="btn yellow magnetic-btn" onClick={handleRefreshAll} disabled={loadingMain || loadingState}>
              <RefreshCw size={16} />
              {t('refresh')}
            </button>
          </div>

          <ErrorCard message={errorMsg} onRetry={handleRefreshAll} />
        </div>

        {/* Main Detailed Weather Hero Card */}
        {loadingMain ? (
          <SkeletonCard lines={6} />
        ) : !weather ? (
          <div className="panel creambg stack">
            <h3>{t('unavailable')}</h3>
            <p className="muted">{t('nodata')}</p>
            <div>
              <button type="button" className="btn dark sm" onClick={handleRefreshAll}>
                <RefreshCw size={14} />
                {t('retry')}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="weather-hero-banner">
              <SafeImg
                src={bgImage}
                alt="Agricultural weather landscape"
                className="weather-hero-bg"
              />
              <div className="weather-hero-content stack">
                <div className="between">
                  <div>
                    <Tag className="limebg">{t('liveData')} · OPEN-METEO</Tag>
                    <h2 style={{ marginTop: 8 }}>{weather.location}</h2>
                    <div className="muted">
                      {t('lastUpdated')}: {new Date(weather.fetchedAt).toLocaleTimeString()}
                    </div>
                  </div>
                  <div className="row">
                    <LazyWeather3D
                      category={weather.conditionKey}
                      windSpeed={weather.windSpeed}
                      isNight={(() => {
                        if (!weather.sunrise || !weather.sunset) return false;
                        const nowMs = Date.now();
                        const sr = new Date(weather.sunrise).getTime();
                        const ss = new Date(weather.sunset).getTime();
                        if (Number.isNaN(sr) || Number.isNaN(ss)) return false;
                        return nowMs < sr || nowMs > ss;
                      })()}
                    />
                    <strong>{t(getConditionLabelKey(weather.conditionKey))}</strong>
                  </div>
                </div>

                <div className="between" style={{ alignItems: 'flex-end' }}>
                  <div>
                    <div className="weather-temp-xl">{weather.temperature ?? '—'}°C</div>
                    <div>
                      {t('feelsLike')}: <strong>{weather.feelsLike ?? '—'}°C</strong> ·{' '}
                      {t('minTemp')}: <strong>{weather.tempMin ?? '—'}°C</strong> ·{' '}
                      {t('maxTemp')}: <strong>{weather.tempMax ?? '—'}°C</strong>
                    </div>
                  </div>
                  <div className="row">
                    <Tag className="creambg">
                      <Sunrise size={14} /> {String(weather.sunrise).slice(-5) || '—'}
                    </Tag>
                    <Tag className="creambg">
                      <Sunset size={14} /> {String(weather.sunset).slice(-5) || '—'}
                    </Tag>
                  </div>
                </div>

                <div className="grid-4">
                  <div className="panel creambg">
                    <div className="row">
                      <Droplets size={16} />
                      <span>{t('humidity')}</span>
                    </div>
                    <h3>{weather.humidity ?? '—'}%</h3>
                  </div>
                  <div className="panel creambg">
                    <div className="row">
                      <Wind size={16} />
                      <span>{t('windSpeed')}</span>
                    </div>
                    <h3>{weather.windSpeed ?? '—'} km/h</h3>
                    <small className="muted">
                      <Compass size={12} /> {weather.windDirection ?? '—'}°
                    </small>
                  </div>
                  <div className="panel creambg">
                    <div className="row">
                      <CloudRain size={16} />
                      <span>{t('rainProb')}</span>
                    </div>
                    <h3>{weather.rainProb ?? '—'}%</h3>
                    <small className="muted">
                      {t('precipitation')}: {weather.precipitation ?? 0} mm
                    </small>
                  </div>
                  <div className="panel creambg">
                    <div className="row">
                      <Cloud size={16} />
                      <span>{t('cloudCover')}</span>
                    </div>
                    <h3>{weather.cloudCover ?? '—'}%</h3>
                  </div>
                </div>
              </div>
            </div>

            {/* Horizontal 7-Day Forecast Strip */}
            <div className="panel stack">
              <h3>{t('sevenDayForecast')}</h3>
              <div className="forecast-strip">
                {(weather.forecast || []).map((day) => {
                  const cat =
                    day.rainProb >= 60 ? 'rain' : day.code === 0 ? 'clear' : 'cloudy';
                  return (
                    <div key={day.date} className="forecast-day">
                      <strong>{day.date}</strong>
                      <div className="row">
                        <WeatherIcon category={cat} size={22} />
                        <span>
                          {day.tempMax ?? '—'}° / {day.tempMin ?? '—'}°
                        </span>
                      </div>
                      <small className="muted">
                        {t('rainProb')}: {day.rainProb ?? '—'}%
                      </small>
                      <small className="muted">
                        {t('windSpeed')}: {day.windMax ?? '—'} km/h
                      </small>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Interactive Temperature & Rainfall Charts */}
            <div className="split">
              <div className="panel stack">
                <h3>{t('temperature')} (7D °C)</h3>
                <div className="chart-box">
                  {mounted && (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#D1DFCA" />
                        <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#17251B' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#17251B' }} />
                        <Tooltip />
                        <Area type="monotone" dataKey="max" name={t('maxTemp')} stroke="#92400E" fill="#EAB308" strokeWidth={2} />
                        <Area type="monotone" dataKey="min" name={t('minTemp')} stroke="#14532D" fill="#84CC16" strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              <div className="panel stack">
                <h3>{t('rainProb')} (7D %)</h3>
                <div className="chart-box">
                  {mounted && (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#D1DFCA" />
                        <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#17251B' }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#17251B' }} />
                        <Tooltip />
                        <Bar dataKey="rainProb" name={t('rainProb')} fill="#14532D" stroke="#14532D" strokeWidth={1.5} radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </div>

            {/* Agricultural Weather Intelligence */}
            {guidance && (
              <div className="panel limebg stack">
                <div className="between">
                  <h3>{t('farmingTip')}</h3>
                  <Tag className="yellowbg">HEURISTIC GUIDANCE</Tag>
                </div>
                <Note>{t('heuristicNote')}</Note>
                <div className="grid">
                  <div className="panel creambg stack">
                    <div className="row">
                      <Droplets size={18} />
                      <strong>{t('irrigationGuidance')}</strong>
                    </div>
                    <p>{guidance.irrigation}</p>
                  </div>
                  <div className="panel creambg stack">
                    <div className="row">
                      <Thermometer size={18} />
                      <strong>{t('heatStressWarning')}</strong>
                    </div>
                    <p>{guidance.heatWarning}</p>
                  </div>
                  <div className="panel creambg stack">
                    <div className="row">
                      <Wind size={18} />
                      <strong>{t('windWarning')}</strong>
                    </div>
                    <p>{guidance.windWarning}</p>
                  </div>
                  <div className="panel creambg stack">
                    <div className="row">
                      <CloudRain size={18} />
                      <strong>{t('rainAlert')}</strong>
                    </div>
                    <p>{guidance.rainAlert}</p>
                  </div>
                  <div className="panel creambg stack">
                    <div className="row">
                      <ShieldAlert size={18} />
                      <strong>{t('fungalRisk')}</strong>
                    </div>
                    <Tag className={guidance.fungalRisk === 'HIGH' ? 'pinkbg' : 'yellowbg'}>
                      {guidance.fungalRisk}
                    </Tag>
                    <p className="muted">
                      {t('spraySuitability')}: <strong>{guidance.spraySuitability}</strong>
                    </p>
                  </div>
                  <div className="panel creambg stack">
                    <div className="row">
                      <Sprout size={18} />
                      <strong>{t('farmingTip')}</strong>
                    </div>
                    <p>{guidance.tip}</p>
                  </div>
                </div>

                {/* Crop-Specific Preliminary Weather Risk Indicators */}
                <div className="panel creambg stack">
                  <h3>{t('weatherRiskTitle')}</h3>
                  <Note tone="pinkbg">{t('weatherRiskDisclaimer')}</Note>
                  <div className="grid-2">
                    {guidance.cropRisks.map((cr) => (
                      <div key={cr.crop} className="panel between" style={{ padding: 12 }}>
                        <div>
                          <strong>{cr.crop}</strong>
                          <div className="muted" style={{ fontSize: 12 }}>{cr.rule}</div>
                        </div>
                        <Tag className={cr.level === 'HIGH' ? 'pinkbg' : cr.level === 'MODERATE' ? 'yellowbg' : 'limebg'}>
                          {cr.level}
                        </Tag>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* State-Wise Major Cities Comparison Grid */}
        <div className="panel stack">
          <div className="between">
            <h3>
              {t('stateComparison')} — {selectedState}
            </h3>
            <Tag className="bluebg">{stateCities.length} CITIES</Tag>
          </div>

          {loadingState ? (
            <SkeletonCard lines={4} />
          ) : stateCitiesWeather.length === 0 ? (
            <p className="muted">{t('unavailable')}</p>
          ) : (
            <div className="grid">
              {stateCitiesWeather.map((city) => (
                <div key={city.name} className="panel creambg stack">
                  <div className="between">
                    <strong>{city.name}</strong>
                    <WeatherIcon category={city.conditionKey} size={24} />
                  </div>
                  <div className="stats">{city.temperature ?? '—'}°C</div>
                  <div className="row muted">
                    <span>
                      {t('humidity')}: {city.humidity ?? '—'}%
                    </span>
                    <span>·</span>
                    <span>
                      {t('rainProb')}: {city.rainProb ?? '—'}%
                    </span>
                    <span>·</span>
                    <span>
                      {t('windSpeed')}: {city.windSpeed ?? '—'} km/h
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn sm dark"
                    onClick={() => {
                      setSelectedCity(city.name);
                      loadDetailed({
                        city: `${city.name}, ${selectedState}`,
                        lat: city.lat,
                        lon: city.lon,
                      });
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    <Eye size={14} />
                    {t('viewDetailedWeather')}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Shell>
  );
}
