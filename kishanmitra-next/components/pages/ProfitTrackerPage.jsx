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
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Plus, Download, Trash2, Edit3, Wallet } from 'lucide-react';
import { useApp } from '../Provider';
import { EXPENSE_CATEGORIES } from '../../lib/data';
import { calcProfitMetrics, formatINR, validateAcreage } from '../../lib/tools';
import { Shell, Field, ErrorCard, Tag, EmptyState, Note } from '../ui/NeoUI';
import { VoiceControls } from '../ui/VoiceControls';

const COLORS = ['#14532D', '#84CC16', '#EAB308', '#92400E', '#0284C7', '#16A34A', '#CA8A04', '#4D7C0F'];

export function ProfitTrackerPage({ embedded = false }) {
  const { t, profitData, updateProfitData } = useApp();
  const [mounted, setMounted] = useState(false);

  // Expense form
  const [expCategory, setExpCategory] = useState('seeds');
  const [expAmount, setExpAmount] = useState('');
  const [expNote, setExpNote] = useState('');
  const [editExpId, setEditExpId] = useState('');

  // Income form
  const [incCrop, setIncCrop] = useState('');
  const [incQty, setIncQty] = useState('');
  const [incPrice, setIncPrice] = useState('');
  const [incOther, setIncOther] = useState('');
  const [editIncId, setEditIncId] = useState('');

  // Filters & errors
  const [filterType, setFilterType] = useState('all'); // 'all' | 'expense' | 'income'
  const [filterCat, setFilterCat] = useState('all');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    setMounted(true);
  }, []);

  const metrics = calcProfitMetrics(profitData);

  function handleSaveExpense(e) {
    e.preventDefault();
    setFormError('');
    const amt = Number(expAmount);
    if (!Number.isFinite(amt) || amt <= 0 || amt > 100000000) {
      setFormError(t('invalidNumberErr'));
      return;
    }
    const nextExp = editExpId
      ? profitData.expenses.map((item) =>
          item.id === editExpId
            ? { ...item, category: expCategory, amount: amt, note: expNote.trim() }
            : item
        )
      : [
          ...profitData.expenses,
          {
            id: `exp-${Date.now()}`,
            category: expCategory,
            amount: amt,
            note: expNote.trim(),
            date: new Date().toISOString().slice(0, 10),
          },
        ];
    updateProfitData({ ...profitData, expenses: nextExp });
    setExpAmount('');
    setExpNote('');
    setEditExpId('');
  }

  function handleSaveIncome(e) {
    e.preventDefault();
    setFormError('');
    const q = Number(incQty);
    const p = Number(incPrice);
    const o = incOther === '' ? 0 : Number(incOther);
    if (!incCrop.trim()) {
      setFormError(t('fillAllRequired'));
      return;
    }
    if (![q, p, o].every(Number.isFinite) || q < 0 || p < 0 || o < 0 || (q * p + o <= 0)) {
      setFormError(t('invalidNumberErr'));
      return;
    }
    const nextInc = editIncId
      ? profitData.incomes.map((item) =>
          item.id === editIncId
            ? { ...item, crop: incCrop.trim(), quantity: q, price: p, otherIncome: o }
            : item
        )
      : [
          ...profitData.incomes,
          {
            id: `inc-${Date.now()}`,
            crop: incCrop.trim(),
            quantity: q,
            price: p,
            otherIncome: o,
            date: new Date().toISOString().slice(0, 10),
          },
        ];
    updateProfitData({ ...profitData, incomes: nextInc });
    setIncCrop('');
    setIncQty('');
    setIncPrice('');
    setIncOther('');
    setEditIncId('');
  }

  function exportCSV() {
    const rows = [
      ['Type', 'Date', 'Category/Crop', 'Quantity', 'Price/Unit', 'Amount(INR)', 'Notes'],
      ...profitData.expenses.map((e) => ['Expense', e.date, t(e.category), '', '', e.amount, e.note || '']),
      ...profitData.incomes.map((i) => [
        'Income',
        i.date,
        i.crop,
        i.quantity,
        i.price,
        i.quantity * i.price + (i.otherIncome || 0),
        `Other:${i.otherIncome || 0}`,
      ]),
    ];
    const csv = rows
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'krishimitra-profit-report.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const categoryChartData = EXPENSE_CATEGORIES.map((cat) => ({
    name: t(cat),
    amount: profitData.expenses
      .filter((e) => e.category === cat)
      .reduce((s, e) => s + (Number(e.amount) || 0), 0),
  })).filter((d) => d.amount > 0);

  const summaryBarData = [
    { name: t('totalInvestment'), amount: metrics.totalInvestment },
    { name: t('totalRevenue'), amount: metrics.totalRevenue },
    { name: t('netProfitLoss'), amount: metrics.netProfit },
  ];

  const allTransactions = [
    ...profitData.expenses.map((e) => ({ ...e, txType: 'expense' })),
    ...profitData.incomes.map((i) => ({ ...i, txType: 'income' })),
  ].filter((tx) => {
    if (filterType !== 'all' && tx.txType !== filterType) return false;
    if (filterCat !== 'all' && tx.txType === 'expense' && tx.category !== filterCat) return false;
    return true;
  });

  const body = (
    <div className="stack">
        <Note tone="creambg">{t('econUserInputNote')}</Note>
        {/* Summary KPIs + Acres Input */}
        <div className="panel yellowbg stack">
          <div className="between">
            <Field label={t('acres')}>
              <input
                type="number"
                step="any"
                min="0.1"
                max="1000"
                value={profitData.acres}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '' || validateAcreage(val)) {
                    updateProfitData({ ...profitData, acres: val === '' ? '' : Number(val) });
                  }
                }}
                style={{ maxWidth: 160, background: '#fff' }}
              />
            </Field>
            <button type="button" className="btn dark" onClick={exportCSV}>
              <Download size={16} />
              {t('exportCsv')}
            </button>
          </div>
          <VoiceControls
            label={t('listenReport')}
            text={`${t('totalInvestment')}: ${formatINR(metrics.totalInvestment)}. ${t('totalRevenue')}: ${formatINR(metrics.totalRevenue)}. ${t('netProfitLoss')}: ${formatINR(metrics.netProfit)}. ROI: ${metrics.roi.toFixed(1)}%.`}
          />

          <div className="grid-4">
            <div className="panel creambg">
              <div className="muted">{t('totalInvestment')}</div>
              <h3>{formatINR(metrics.totalInvestment)}</h3>
            </div>
            <div className="panel creambg">
              <div className="muted">{t('totalRevenue')}</div>
              <h3>{formatINR(metrics.totalRevenue)}</h3>
            </div>
            <div className={`panel ${metrics.netProfit >= 0 ? 'limebg' : 'pinkbg'}`}>
              <div className="muted">{t('netProfitLoss')}</div>
              <h3>{formatINR(metrics.netProfit)}</h3>
            </div>
            <div className="panel bluebg">
              <div className="muted">{t('roi')}</div>
              <h3>{metrics.roi.toFixed(1)}%</h3>
            </div>
          </div>

          <div className="grid">
            <div className="panel creambg">
              <span className="muted">{t('profitMargin')}: </span>
              <strong>{metrics.profitMargin.toFixed(1)}%</strong>
            </div>
            <div className="panel creambg">
              <span className="muted">{t('costPerAcre')}: </span>
              <strong>{formatINR(metrics.costPerAcre)}</strong>
            </div>
            <div className="panel creambg">
              <span className="muted">{t('breakEvenPrice')}: </span>
              <strong>
                {metrics.totalHarvestQty > 0 ? `${formatINR(metrics.breakEvenPrice)} / qtl` : '—'}
              </strong>
            </div>
          </div>
        </div>

        <ErrorCard message={formError} />

        {/* Expense & Income Forms */}
        <div className="split">
          <form className="panel stack" onSubmit={handleSaveExpense} noValidate>
            <h2>{editExpId ? t('edit') : t('addExpense')}</h2>
            <div className="fields">
              <Field label={t('taskCategory')}>
                <select value={expCategory} onChange={(e) => setExpCategory(e.target.value)}>
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {t(c)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t('amountINR')} required>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder="2500"
                />
              </Field>
            </div>
            <Field label={t('notes')}>
              <input value={expNote} onChange={(e) => setExpNote(e.target.value)} maxLength={120} />
            </Field>
            <div className="row">
              <button type="submit" className="btn pink">
                <Plus size={16} />
                {editExpId ? t('save') : t('addExpense')}
              </button>
              {editExpId && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setEditExpId('');
                    setExpAmount('');
                    setExpNote('');
                  }}
                >
                  {t('cancel')}
                </button>
              )}
            </div>
          </form>

          <form className="panel stack" onSubmit={handleSaveIncome} noValidate>
            <h2>{editIncId ? t('edit') : t('addIncome')}</h2>
            <div className="fields">
              <Field label={t('cropName')} required>
                <input value={incCrop} onChange={(e) => setIncCrop(e.target.value)} maxLength={80} />
              </Field>
              <Field label={t('harvestQty')}>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={incQty}
                  onChange={(e) => setIncQty(e.target.value)}
                  placeholder="20"
                />
              </Field>
              <Field label={t('sellingPrice')}>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={incPrice}
                  onChange={(e) => setIncPrice(e.target.value)}
                  placeholder="2200"
                />
              </Field>
              <Field label={t('otherIncome')}>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={incOther}
                  onChange={(e) => setIncOther(e.target.value)}
                  placeholder="0"
                />
              </Field>
            </div>
            <div className="row">
              <button type="submit" className="btn lime">
                <Plus size={16} />
                {editIncId ? t('save') : t('addIncome')}
              </button>
              {editIncId && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setEditIncId('');
                    setIncCrop('');
                    setIncQty('');
                    setIncPrice('');
                    setIncOther('');
                  }}
                >
                  {t('cancel')}
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Charts */}
        <div className="split">
          <div className="panel stack">
            <h3>{t('expenseOverview')}</h3>
            {categoryChartData.length === 0 ? (
              <EmptyState icon={<Wallet size={28} />} message={t('noExpensesYet')} />
            ) : (
              <div className="chart-box">
                {mounted && (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryChartData}
                        dataKey="amount"
                        nameKey="name"
                        outerRadius={88}
                        stroke="#101010"
                        strokeWidth={2}
                      >
                        {categoryChartData.map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => formatINR(v)} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            )}
          </div>

          <div className="panel stack">
            <h3>
              {t('totalInvestment')} vs {t('totalRevenue')}
            </h3>
            <div className="chart-box">
              {mounted && (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summaryBarData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ccc" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#101010' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#101010' }} />
                    <Tooltip formatter={(v) => formatINR(v)} />
                    <Bar dataKey="amount" fill="#69A9F5" stroke="#101010" strokeWidth={2} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>

        {/* Transaction History */}
        <div className="panel stack">
          <div className="between">
            <h3>{t('transactionHistory')}</h3>
            <div className="row">
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                style={{ border: '2px solid var(--ink)', padding: '6px 10px' }}
              >
                <option value="all">{t('all')}</option>
                <option value="expense">{t('addExpense')}</option>
                <option value="income">{t('addIncome')}</option>
              </select>
              <select
                value={filterCat}
                onChange={(e) => setFilterCat(e.target.value)}
                style={{ border: '2px solid var(--ink)', padding: '6px 10px' }}
              >
                <option value="all">{t('all')}</option>
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {t(c)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {allTransactions.length === 0 ? (
            <p className="muted">{t('noExpensesYet')}</p>
          ) : (
            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>{t('taskDate')}</th>
                    <th>{t('taskCategory')}</th>
                    <th>{t('amountINR')}</th>
                    <th>{t('notes')}</th>
                    <th>{t('edit')} / {t('delete')}</th>
                  </tr>
                </thead>
                <tbody>
                  {allTransactions.map((tx) => {
                    const isExp = tx.txType === 'expense';
                    const total = isExp
                      ? tx.amount
                      : tx.quantity * tx.price + (tx.otherIncome || 0);
                    return (
                      <tr key={tx.id}>
                        <td>{tx.date}</td>
                        <td>
                          <Tag className={isExp ? 'pinkbg' : 'limebg'}>
                            {isExp ? t(tx.category) : tx.crop}
                          </Tag>
                        </td>
                        <td>
                          <strong>{formatINR(total)}</strong>
                        </td>
                        <td>
                          {isExp
                            ? tx.note || '—'
                            : `${tx.quantity} qtl × ${formatINR(tx.price)}`}
                        </td>
                        <td>
                          <div className="row">
                            <button
                              type="button"
                              className="btn sm blue"
                              onClick={() => {
                                if (isExp) {
                                  setEditExpId(tx.id);
                                  setExpCategory(tx.category);
                                  setExpAmount(String(tx.amount));
                                  setExpNote(tx.note || '');
                                } else {
                                  setEditIncId(tx.id);
                                  setIncCrop(tx.crop);
                                  setIncQty(String(tx.quantity));
                                  setIncPrice(String(tx.price));
                                  setIncOther(String(tx.otherIncome || 0));
                                }
                              }}
                            >
                              <Edit3 size={13} />
                            </button>
                            <button
                              type="button"
                              className="btn sm pink"
                              onClick={() => {
                                if (isExp) {
                                  updateProfitData({
                                    ...profitData,
                                    expenses: profitData.expenses.filter((x) => x.id !== tx.id),
                                  });
                                } else {
                                  updateProfitData({
                                    ...profitData,
                                    incomes: profitData.incomes.filter((x) => x.id !== tx.id),
                                  });
                                }
                              }}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
  );
  return embedded ? body : (
    <Shell section="profit-tracker" badge={t('toolkit')}>
      {body}
    </Shell>
  );
}
