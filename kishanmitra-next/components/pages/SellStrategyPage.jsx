'use client';
import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { TrendingUp, AlertTriangle, Warehouse, Truck, Bookmark, Trash2, History } from 'lucide-react';
import { useApp, Action, read, write } from '../Provider';
import { calcSellStrategy, formatINR } from '../../lib/tools';
import { Shell, Note, Field, ErrorCard, Tag } from '../ui/NeoUI';
import { VoiceControls, VoiceInputButton } from '../ui/VoiceControls';

import { SELECTED_MANDI_PRICE_KEY } from './MandiPage';

const STORAGE_KEY = 'km-sell-strategies';

export function SellStrategyPage({ embedded = false }) {
  const { t } = useApp();
  const [crop, setCrop] = useState('');
  const [quantity, setQuantity] = useState('');
  const [location, setLocation] = useState('');
  const [currentPrice, setCurrentPrice] = useState('');
  const [mandiSourceNote, setMandiSourceNote] = useState('');
  const [storageAvailable, setStorageAvailable] = useState(true);
  const [storageCost, setStorageCost] = useState('0');
  const [transportCost, setTransportCost] = useState('0');
  const [sellingCost, setSellingCost] = useState('0');
  const [expectedLossPct, setExpectedLossPct] = useState('0');
  const [futurePrice, setFuturePrice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState(null);
  const [savedList, setSavedList] = useState([]);
  const [savedFlag, setSavedFlag] = useState(false);

  useEffect(() => {
    const items = read(STORAGE_KEY, []);
    if (Array.isArray(items)) setSavedList(items);
    const linked = read(SELECTED_MANDI_PRICE_KEY, null);
    if (linked && linked.modalPrice) {
      setCrop(linked.crop || '');
      setLocation(linked.location || '');
      setCurrentPrice(String(linked.modalPrice));
      setMandiSourceNote(`Loaded ${linked.crop} modal price (₹${linked.modalPrice}/qtl) from ${linked.location} [${linked.sourceMode}].`);
    }
  }, []);

  function handleAnalyze(e) {
    e.preventDefault();
    setErrorMsg('');
    setResult(null);
    setSavedFlag(false);

    if (!crop.trim() || !location.trim() || quantity === '' || currentPrice === '' || futurePrice === '') {
      setErrorMsg(t('fillAllRequired'));
      return;
    }

    try {
      const calc = calcSellStrategy({
        quantity,
        currentPrice,
        storageAvailable,
        storageCost,
        transportCost,
        futurePrice,
        expectedLossPct,
      });
      const sellFee = Math.max(0, Number(sellingCost || 0));
      const netNowAdj = calc.netNow - sellFee;
      const netFutureAdj = calc.netFuture !== null ? calc.netFuture - sellFee : null;
      setResult({
        ...calc,
        sellingCost: sellFee,
        netNow: netNowAdj,
        netFuture: netFutureAdj,
        difference: netFutureAdj !== null ? netFutureAdj - netNowAdj : 0,
        crop: crop.trim(),
        location: location.trim(),
        storageAvailable,
        quantity: Number(quantity),
        currentPrice: Number(currentPrice),
        futurePrice: Number(futurePrice),
      });
    } catch {
      setErrorMsg(t('invalidNumberErr'));
    }
  }

  function handleSaveComparison() {
    if (!result) return;
    const item = {
      id: `sell-${Date.now()}`,
      savedAt: new Date().toISOString(),
      ...result,
    };
    const next = [item, ...savedList].slice(0, 15);
    setSavedList(next);
    write(STORAGE_KEY, next);
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 2000);
  }

  const compareChartData = result
    ? [
        { name: t('sellNowScenario'), net: Math.round(result.netNow), cost: Math.round(result.transportCost) },
        {
          name: t('storeAndSellScenario'),
          net: result.netFuture != null ? Math.round(result.netFuture) : 0,
          cost: Math.round(result.storageCost + result.transportCost),
        },
      ]
    : [];

  const summarySpeechText = result
    ? `${result.crop} (${result.location}). ${t('sellNowScenario')}: ${formatINR(result.netNow)}. ${t('storeAndSellScenario')}: ${
        result.netFuture != null ? formatINR(result.netFuture) : t('unavailable')
      }. ${t('breakEvenFuture')}: ${formatINR(result.breakEvenFuturePrice)}.`
    : '';

  const body = (
    <div className="stack">
      <Note tone="creambg">{t('econUserInputNote')}</Note>
      <Note tone="pinkbg">{t('sellDisclaimer')}</Note>
      {mandiSourceNote && (
        <div className="notice limebg" style={{ fontSize: 13 }}>
          <strong>Connected Market Price:</strong> {mandiSourceNote} Calculations remain estimates, distinct from realized income.
        </div>
      )}

      <div className="split">
        <form className="panel stack" onSubmit={handleAnalyze} noValidate>
          <h2>{t('sell-strategy')}</h2>
          <div className="fields">
            <Field label={t('crop')} required>
              <div className="stack" style={{ gap: 6 }}>
                <input value={crop} onChange={(e) => setCrop(e.target.value)} maxLength={80} placeholder="e.g. Ragi, Maize, Onion" />
                <VoiceInputButton onTranscript={(txt) => setCrop(txt)} />
              </div>
            </Field>
            <Field label={t('availableQty')} required>
              <input
                type="number"
                step="any"
                min="0.01"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </Field>
            <Field label={t('location')} required>
              <input value={location} onChange={(e) => setLocation(e.target.value)} maxLength={100} />
            </Field>
            <Field label={t('currentPrice')} required>
              <input
                type="number"
                step="any"
                min="0"
                value={currentPrice}
                onChange={(e) => setCurrentPrice(e.target.value)}
              />
            </Field>
            <Field label={t('storageAvailable')}>
              <select
                value={storageAvailable ? 'yes' : 'no'}
                onChange={(e) => setStorageAvailable(e.target.value === 'yes')}
              >
                <option value="yes">{t('yes')}</option>
                <option value="no">{t('no')}</option>
              </select>
            </Field>
            <Field label={t('storageCost')}>
              <input
                type="number"
                step="any"
                min="0"
                disabled={!storageAvailable}
                value={storageCost}
                onChange={(e) => setStorageCost(e.target.value)}
              />
            </Field>
            <Field label={t('expectedLossPct')}>
              <input
                type="number"
                step="any"
                min="0"
                max="99"
                disabled={!storageAvailable}
                value={expectedLossPct}
                onChange={(e) => setExpectedLossPct(e.target.value)}
              />
            </Field>
            <Field label={t('transportCost')}>
              <input
                type="number"
                step="any"
                min="0"
                value={transportCost}
                onChange={(e) => setTransportCost(e.target.value)}
              />
            </Field>
            <Field label="Selling / Mandi Commission & Loading (₹)">
              <input
                type="number"
                step="any"
                min="0"
                value={sellingCost}
                onChange={(e) => setSellingCost(e.target.value)}
              />
            </Field>
            <Field label={t('expectedFuturePrice')} required>
              <input
                type="number"
                step="any"
                min="0"
                value={futurePrice}
                onChange={(e) => setFuturePrice(e.target.value)}
              />
            </Field>
          </div>
          <ErrorCard message={errorMsg} />
          <button type="submit" className="btn lime">
            <TrendingUp size={16} />
            {t('calculate')}
          </button>
        </form>

        <div className="stack">
          {!result ? (
            <div className="panel creambg">
              <p>{t('empty')}</p>
            </div>
          ) : (
            <>
              <div className="grid-2">
                <div className="panel yellowbg stack">
                  <Tag>{t('sellNowScenario')}</Tag>
                  <div>
                    <div className="muted">Est. Net Revenue (Gross {formatINR(result.grossNow)})</div>
                    <div className="stats">{formatINR(result.netNow)}</div>
                  </div>
                  <div className="row muted">
                    <Truck size={15} />
                    <span>
                      {t('transportCost')}: {formatINR(result.transportCost)} · Selling: {formatINR(result.sellingCost || 0)}
                    </span>
                  </div>
                </div>

                <div className="panel limebg stack">
                  <Tag>{t('storeAndSellScenario')}</Tag>
                  <div>
                    <div className="muted">{t('estNetRevenue')}</div>
                    <div className="stats">
                      {result.netFuture !== null ? formatINR(result.netFuture) : t('unavailable')}
                    </div>
                  </div>
                  <div className="row muted">
                    <Warehouse size={15} />
                    <span>
                      {t('storageCost')}: {formatINR(result.storageCost)} · Loss: {result.lossPct}% (
                      {result.effectiveQty.toFixed(2)} qtl)
                    </span>
                  </div>
                </div>
              </div>

              <div className="panel stack">
                <div className="between">
                  <h3 style={{ margin: 0 }}>{t('recommendation')}</h3>
                  <button type="button" className="btn sm lime" onClick={handleSaveComparison}>
                    <Bookmark size={14} />
                    {savedFlag ? t('decPlanSaved') : t('econSaveComparison')}
                  </button>
                </div>
                <p style={{ margin: 0 }}>
                  <strong>{t('breakEvenFuture')}:</strong>{' '}
                  {formatINR(result.breakEvenFuturePrice)} / qtl
                </p>
                {result.storageAvailable && (
                  <p style={{ margin: 0 }}>
                    {result.difference > 0
                      ? `+${formatINR(result.difference)} (${t('storeAndSellScenario')})`
                      : `${formatINR(result.difference)} (${t('sellNowScenario')})`}
                  </p>
                )}

                <VoiceControls text={summarySpeechText} label={t('listenReport')} />

                <div style={{ width: '100%', height: 200 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={compareChartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="net" fill="#14532D" name="Net Revenue (₹)" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="cost" fill="#EAB308" name="Logistics + Storage (₹)" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="panel pinkbg stack">
                <div className="row">
                  <AlertTriangle size={18} />
                  <h3>{t('riskFactors')}</h3>
                </div>
                <p>• Moisture loss, pest infestation, and quality deterioration during storage.</p>
                <p>• Market arrival surges or policy changes may lower future mandi rates.</p>
              </div>
            </>
          )}

          <Note tone="bluebg">
            <div className="stack" style={{ gap: 6 }}>
              <strong>{t('forecastUnavailable')}</strong>
              <Action to="mandi" kind="sm dark">
                {t('mandi')}
              </Action>
            </div>
          </Note>
        </div>
      </div>

      {/* Saved Strategy History */}
      <div className="panel stack">
        <h3 className="row" style={{ margin: 0, gap: 8 }}>
          <History size={18} />
          {t('econSavedComparisons')} ({savedList.length})
        </h3>
        {savedList.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>{t('empty')}</p>
        ) : (
          <div className="grid-2">
            {savedList.map((item) => (
              <div key={item.id} className="panel creambg between" style={{ padding: 12 }}>
                <div>
                  <strong>{item.crop} · {item.quantity} qtl ({item.location})</strong>
                  <div className="muted" style={{ fontSize: 13 }}>
                    Now: {formatINR(item.netNow)} vs Later: {item.netFuture != null ? formatINR(item.netFuture) : t('unavailable')}
                  </div>
                </div>
                <div className="row">
                  <button
                    type="button"
                    className="btn sm dark"
                    onClick={() => {
                      setCrop(item.crop);
                      setLocation(item.location);
                      setQuantity(String(item.quantity));
                      setCurrentPrice(String(item.currentPrice));
                      setFuturePrice(String(item.futurePrice));
                      setStorageAvailable(Boolean(item.storageAvailable));
                      setStorageCost(String(item.storageCost || 0));
                      setTransportCost(String(item.transportCost || 0));
                      setExpectedLossPct(String(item.lossPct || 0));
                      setResult(item);
                    }}
                  >
                    {t('decReopenPlan')}
                  </button>
                  <button
                    type="button"
                    className="btn sm pink"
                    onClick={() => {
                      const next = savedList.filter((x) => x.id !== item.id);
                      setSavedList(next);
                      write(STORAGE_KEY, next);
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return embedded ? (
    body
  ) : (
    <Shell section="sell-strategy" badge={t('toolkit')}>
      {body}
    </Shell>
  );
}
