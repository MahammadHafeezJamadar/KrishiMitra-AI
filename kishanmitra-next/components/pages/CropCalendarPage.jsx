'use client';
import { useMemo, useState } from 'react';
import {
  CalendarDays,
  ListChecks,
  Plus,
  CheckSquare,
  Square,
  Bell,
  BellOff,
  Trash2,
  Edit3,
  CloudSun,
  Clock,
  Filter,
} from 'lucide-react';
import { useApp } from '../Provider';
import { generateCalendarTasks, validateAcreage } from '../../lib/tools';
import { fetchWeatherByCoordsOrCity } from '../../lib/api';
import { Shell, Note, Field, Tag, ErrorCard, EmptyState } from '../ui/NeoUI';
import { VoiceInputButton } from '../ui/VoiceControls';
import { LazyCropGrowth3D } from '../3d/Lazy3D';

const TASK_CATEGORIES = ['sowing', 'irrigation', 'fertilizer', 'inspection', 'pest', 'harvest'];
const CROP_PRESETS = ['Tomato', 'Rice (Paddy)', 'Ragi', 'Maize', 'Potato', 'Wheat', 'Mango'];
const STAGE_OPTIONS = ['all', 'sowing', 'germination', 'vegetative', 'flowering', 'fruiting', 'harvest'];

function computeTaskPriority(task, todayISO) {
  if (task.completed) return 'optional';
  const diffDays = Math.round(
    (new Date(`${task.date}T00:00:00Z`).getTime() - new Date(`${todayISO}T00:00:00Z`).getTime()) / 86_400_000
  );
  if (diffDays <= 1 || task.category === 'irrigation' && diffDays <= 2) return 'urgent';
  if (diffDays <= 7) return 'upcoming';
  return 'optional';
}

function weekBucketLabel(isoDate, todayISO) {
  const diff = Math.floor(
    (new Date(`${isoDate}T00:00:00Z`).getTime() - new Date(`${todayISO}T00:00:00Z`).getTime()) / 86_400_000
  );
  if (diff < 0) return 'Overdue / Earlier Tasks';
  if (diff <= 6) return 'This Week (Days 0-6)';
  if (diff <= 13) return 'Next Week (Days 7-13)';
  if (diff <= 29) return 'Later This Month (Days 14-29)';
  return 'Upcoming Months (Day 30+)';
}

export function CropCalendarPage() {
  const { t, calendarTasks, updateCalendarTasks } = useApp();
  const todayISO = new Date().toISOString().slice(0, 10);

  // Generator inputs
  const [crop, setCrop] = useState('Tomato');
  const [sowingDate, setSowingDate] = useState(todayISO);
  const [location, setLocation] = useState('Bengaluru');
  const [season, setSeason] = useState('seasonKharif');
  const [acres, setAcres] = useState('2');
  const [genError, setGenError] = useState('');

  // Views & filters
  const [viewMode, setViewMode] = useState('timeline'); // 'day' | 'week' | 'timeline' | 'monthly'
  const [monthCursor, setMonthCursor] = useState(todayISO.slice(0, 7));
  const [filterCrop, setFilterCrop] = useState('all');
  const [filterStage, setFilterStage] = useState('all');
  const [filterPriority, setFilterPriority] = useState('all');

  // Weather advisory state
  const [weatherInfo, setWeatherInfo] = useState(null);
  const [weatherBusy, setWeatherBusy] = useState(false);

  // Add / Edit Task state
  const [editingId, setEditingId] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDate, setTaskDate] = useState(todayISO);
  const [taskCategory, setTaskCategory] = useState('irrigation');
  const [taskStage, setTaskStage] = useState('vegetative');
  const [taskError, setTaskError] = useState('');

  function handleGenerateSchedule(e) {
    e.preventDefault();
    setGenError('');
    if (!crop.trim() || !sowingDate) {
      setGenError(t('fillAllRequired'));
      return;
    }
    if (!validateAcreage(acres)) {
      setGenError(t('acreageRangeErr'));
      return;
    }
    const generated = generateCalendarTasks({
      crop: crop.trim(),
      sowingDate,
      location: location.trim(),
      season: t(season),
      acres,
    });
    updateCalendarTasks((prev) => {
      const custom = prev.filter((item) => !item.isTemplate);
      return [...generated, ...custom];
    });
    setMonthCursor(sowingDate.slice(0, 7));
  }

  async function handleWeatherCheck() {
    const loc = location.trim() || 'Bengaluru';
    setWeatherBusy(true);
    const res = await fetchWeatherByCoordsOrCity({ city: loc, forceRefresh: true });
    setWeatherBusy(false);
    if (res?.ok && res.data) {
      const maxRain = (res.data.daily || []).slice(0, 3).reduce((mx, d) => Math.max(mx, Number(d.rainProb || 0)), 0);
      const maxTemp = (res.data.daily || []).slice(0, 3).reduce((mx, d) => Math.max(mx, Number(d.tempMax || 0)), 0);
      setWeatherInfo({
        ok: true,
        city: res.data.city || loc,
        temp: res.data.current?.temperature,
        maxRain,
        maxTemp,
      });
    } else {
      setWeatherInfo({ ok: false, city: loc });
    }
  }

  function handleSaveTask(e) {
    e.preventDefault();
    setTaskError('');
    if (!taskTitle.trim() || !taskDate) {
      setTaskError(t('fillAllRequired'));
      return;
    }
    if (editingId) {
      updateCalendarTasks((prev) =>
        prev.map((item) =>
          item.id === editingId
            ? {
                ...item,
                title: taskTitle.trim(),
                titleKey: '',
                date: taskDate,
                category: taskCategory,
                stage: taskStage,
              }
            : item
        )
      );
      setEditingId('');
    } else {
      const newTask = {
        id: `usr-${Date.now()}`,
        title: taskTitle.trim(),
        crop: crop.trim() || 'Farm',
        season: t(season),
        category: taskCategory,
        stage: taskStage,
        date: taskDate,
        completed: false,
        reminder: true,
        isTemplate: false,
      };
      updateCalendarTasks((prev) => [...prev, newTask]);
    }
    setTaskTitle('');
  }

  function toggleComplete(id) {
    updateCalendarTasks((prev) =>
      prev.map((item) => (item.id === id ? { ...item, completed: !item.completed } : item))
    );
  }

  function toggleReminder(id) {
    updateCalendarTasks((prev) =>
      prev.map((item) => (item.id === id ? { ...item, reminder: !item.reminder } : item))
    );
  }

  function deleteTask(id) {
    updateCalendarTasks((prev) => prev.filter((item) => item.id !== id));
    if (editingId === id) {
      setEditingId('');
      setTaskTitle('');
    }
  }

  function startEdit(task) {
    setEditingId(task.id);
    setTaskTitle(task.titleKey ? t(task.titleKey) : task.title);
    setTaskDate(task.date);
    setTaskCategory(task.category || 'irrigation');
    setTaskStage(task.stage || 'vegetative');
  }

  const enrichedTasks = useMemo(() => {
    return [...calendarTasks]
      .map((item) => ({
        ...item,
        stage: item.stage || 'vegetative',
        priority: computeTaskPriority(item, todayISO),
      }))
      .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  }, [calendarTasks, todayISO]);

  const cropFilterList = useMemo(() => {
    const names = Array.from(new Set(enrichedTasks.map((tItem) => tItem.crop).filter(Boolean)));
    return ['all', ...names];
  }, [enrichedTasks]);

  const filteredTasks = useMemo(() => {
    return enrichedTasks.filter((item) => {
      if (filterCrop !== 'all' && item.crop !== filterCrop) return false;
      if (filterStage !== 'all' && item.stage !== filterStage) return false;
      if (filterPriority !== 'all' && item.priority !== filterPriority) return false;
      if (viewMode === 'day') {
        const diff = Math.round(
          (new Date(`${item.date}T00:00:00Z`).getTime() - new Date(`${todayISO}T00:00:00Z`).getTime()) / 86_400_000
        );
        return diff <= 3 && !item.completed;
      }
      return true;
    });
  }, [enrichedTasks, filterCrop, filterStage, filterPriority, viewMode, todayISO]);

  const groupedByWeek = useMemo(() => {
    const groups = new Map();
    for (const item of filteredTasks) {
      const label = weekBucketLabel(item.date, todayISO);
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(item);
    }
    return Array.from(groups.entries());
  }, [filteredTasks, todayISO]);

  const [yr, mo] = monthCursor.split('-').map(Number);
  const firstDay = new Date(yr, mo - 1, 1).getDay();
  const daysInMonth = new Date(yr, mo, 0).getDate();

  function renderPriorityTag(p) {
    if (p === 'urgent') return <Tag className="pinkbg">{t('calPriorityUrgent')}</Tag>;
    if (p === 'upcoming') return <Tag className="yellowbg">{t('calPriorityUpcoming')}</Tag>;
    return <Tag className="creambg">{t('calPriorityOptional')}</Tag>;
  }

  return (
    <Shell section="crop-calendar" badge={t('toolkit')}>
      <div className="stack">
        <Note tone="limebg">{t('calTemplateDisclosure')}</Note>

        <div className="split">
          {/* Generate Crop Schedule */}
          <form className="panel stack" onSubmit={handleGenerateSchedule} noValidate>
            <h2>{t('generateSchedule')}</h2>
            <div className="fields">
              <Field label={t('crop')} required>
                <div className="stack" style={{ gap: 6 }}>
                  <input value={crop} onChange={(e) => setCrop(e.target.value)} maxLength={60} />
                  <div className="row" style={{ gap: 4 }}>
                    {CROP_PRESETS.slice(0, 5).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        className="btn sm"
                        style={{ minHeight: 32, fontSize: 12 }}
                        onClick={() => setCrop(preset)}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
              </Field>
              <Field label={t('sowingDate')} required>
                <input type="date" value={sowingDate} onChange={(e) => setSowingDate(e.target.value)} />
              </Field>
              <Field label={t('location')}>
                <input value={location} onChange={(e) => setLocation(e.target.value)} maxLength={80} placeholder="Bengaluru, Karnataka" />
              </Field>
              <Field label={t('season')}>
                <select value={season} onChange={(e) => setSeason(e.target.value)}>
                  {['seasonKharif', 'seasonRabi', 'seasonZaid'].map((s) => (
                    <option key={s} value={s}>{t(s)}</option>
                  ))}
                </select>
              </Field>
              <Field label={t('acres')} required>
                <input type="number" step="any" min="0.1" max="1000" value={acres} onChange={(e) => setAcres(e.target.value)} />
              </Field>
            </div>
            <ErrorCard message={genError} />
            <div className="row">
              <button type="submit" className="btn lime">
                <CalendarDays size={16} />
                {t('generateSchedule')}
              </button>
              <button type="button" className="btn sky" onClick={handleWeatherCheck} disabled={weatherBusy}>
                <CloudSun size={16} />
                {weatherBusy ? '...' : t('calCheckWeather')}
              </button>
            </div>
            {weatherInfo && (
              <div className={`notice ${weatherInfo.ok ? 'limebg' : 'pinkbg'}`} style={{ fontSize: 13 }}>
                {weatherInfo.ok ? (
                  <div>
                    <strong>{weatherInfo.city}:</strong> {weatherInfo.temp}°C now · 72h max rain probability{' '}
                    <strong>{weatherInfo.maxRain}%</strong>.{' '}
                    {weatherInfo.maxRain >= 60
                      ? 'Skip scheduled flood irrigation & defer fertilizer top-dressing before rain.'
                      : weatherInfo.maxTemp >= 35
                      ? 'High heat ahead — shift irrigation tasks to morning/evening.'
                      : 'Moderate conditions — follow regular crop-stage schedule.'}
                  </div>
                ) : (
                  <div>Live weather unavailable for {weatherInfo.city}. Verify local rainfall before irrigation.</div>
                )}
              </div>
            )}
          </form>

          {/* Add / Edit Task with Voice Input */}
          <form className="panel yellowbg stack" onSubmit={handleSaveTask} noValidate>
            <h2>{editingId ? t('edit') : t('addTask')}</h2>
            <Field label={t('taskTitle')} required>
              <div className="stack" style={{ gap: 6 }}>
                <input value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} maxLength={100} />
                <VoiceInputButton
                  onTranscript={(txt) => setTaskTitle((prev) => (prev ? `${prev} ${txt}` : txt))}
                />
              </div>
            </Field>
            <div className="fields">
              <Field label={t('taskDate')} required>
                <input type="date" value={taskDate} onChange={(e) => setTaskDate(e.target.value)} />
              </Field>
              <Field label={t('taskCategory')}>
                <select value={taskCategory} onChange={(e) => setTaskCategory(e.target.value)}>
                  {TASK_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c.toUpperCase()}</option>
                  ))}
                </select>
              </Field>
              <Field label={t('decGrowthStage')}>
                <select value={taskStage} onChange={(e) => setTaskStage(e.target.value)}>
                  {STAGE_OPTIONS.filter((s) => s !== 'all').map((s) => (
                    <option key={s} value={s}>{s.toUpperCase()}</option>
                  ))}
                </select>
              </Field>
            </div>
            <ErrorCard message={taskError} />
            <div className="row">
              <button type="submit" className="btn dark">
                <Plus size={16} />
                {editingId ? t('save') : t('addTask')}
              </button>
              {editingId && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setEditingId('');
                    setTaskTitle('');
                  }}
                >
                  {t('cancel')}
                </button>
              )}
            </div>
          </form>
        </div>

        {/* 3D Crop Growth Stage Visualizer (tied strictly to actual Crop Calendar stage state) */}
        <div className="panel creambg split" style={{ alignItems: 'center', gap: 16 }}>
          <div style={{ minWidth: 200 }}>
            <LazyCropGrowth3D
              stage={
                filterStage !== 'all'
                  ? filterStage
                  : filteredTasks.find((item) => !item.completed)?.stage || enrichedTasks[0]?.stage || 'vegetative'
              }
            />
          </div>
          <div className="stack" style={{ gap: 8 }}>
            <strong style={{ color: '#14532d', fontSize: 15 }}>
              Interactive 3D Growth Stage:{' '}
              {(
                filterStage !== 'all'
                  ? filterStage
                  : filteredTasks.find((item) => !item.completed)?.stage || enrichedTasks[0]?.stage || 'vegetative'
              ).toUpperCase()}
            </strong>
            <p className="muted" style={{ fontSize: 13, margin: 0 }}>
              Synchronized to your selected Crop Calendar growth filter and scheduled tasks. Never fabricates crop dates.
            </p>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              {STAGE_OPTIONS.filter((s) => s !== 'all').map((st) => {
                const activeSt =
                  filterStage !== 'all'
                    ? filterStage
                    : filteredTasks.find((item) => !item.completed)?.stage || enrichedTasks[0]?.stage || 'vegetative';
                return (
                  <button
                    key={st}
                    type="button"
                    className={`btn sm ${activeSt === st ? 'dark' : 'creambg'}`}
                    onClick={() => setFilterStage((prev) => (prev === st ? 'all' : st))}
                  >
                    {st}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="panel stack" style={{ padding: 14 }}>
          <div className="row" style={{ gap: 8, alignItems: 'center' }}>
            <Filter size={16} />
            <strong>Filter Schedule</strong>
          </div>
          <div className="fields" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))' }}>
            <Field label={t('crop')}>
              <select value={filterCrop} onChange={(e) => setFilterCrop(e.target.value)}>
                {cropFilterList.map((c) => (
                  <option key={c} value={c}>{c === 'all' ? t('all') : c}</option>
                ))}
              </select>
            </Field>
            <Field label={t('decGrowthStage')}>
              <select value={filterStage} onChange={(e) => setFilterStage(e.target.value)}>
                {STAGE_OPTIONS.map((s) => (
                  <option key={s} value={s}>{s === 'all' ? t('all') : s.toUpperCase()}</option>
                ))}
              </select>
            </Field>
            <Field label="Priority">
              <select value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)}>
                <option value="all">{t('all')}</option>
                <option value="urgent">{t('calPriorityUrgent')}</option>
                <option value="upcoming">{t('calPriorityUpcoming')}</option>
                <option value="optional">{t('calPriorityOptional')}</option>
              </select>
            </Field>
          </div>
        </div>

        {/* View Toggle */}
        <div className="between">
          <div className="tabs" style={{ marginBottom: 0 }}>
            <button type="button" className={`btn ${viewMode === 'timeline' ? 'active' : ''}`} onClick={() => setViewMode('timeline')}>
              <ListChecks size={16} />
              {t('timelineView')}
            </button>
            <button type="button" className={`btn ${viewMode === 'day' ? 'active' : ''}`} onClick={() => setViewMode('day')}>
              <Clock size={16} />
              {t('calDayView')}
            </button>
            <button type="button" className={`btn ${viewMode === 'week' ? 'active' : ''}`} onClick={() => setViewMode('week')}>
              <CalendarDays size={16} />
              {t('calWeekView')}
            </button>
            <button type="button" className={`btn ${viewMode === 'monthly' ? 'active' : ''}`} onClick={() => setViewMode('monthly')}>
              <CalendarDays size={16} />
              {t('monthlyView')}
            </button>
          </div>

          {viewMode === 'monthly' && (
            <input
              type="month"
              value={monthCursor}
              onChange={(e) => setMonthCursor(e.target.value)}
              style={{ border: '1.5px solid var(--border-strong)', borderRadius: 10, padding: '8px 12px', background: 'var(--paper)' }}
            />
          )}
        </div>

        {filteredTasks.length === 0 ? (
          <EmptyState icon={<CalendarDays size={32} />} message={t('noTasksYet')} />
        ) : viewMode === 'week' ? (
          <div className="stack">
            {groupedByWeek.map(([groupTitle, list]) => (
              <div key={groupTitle} className="panel stack">
                <h3 style={{ margin: 0, color: '#14532D' }}>{groupTitle} ({list.length})</h3>
                {list.map((task) => {
                  const label = task.titleKey ? t(task.titleKey) : task.title;
                  return (
                    <div key={task.id} className="panel creambg between" style={{ opacity: task.completed ? 0.72 : 1 }}>
                      <div className="row">
                        <button type="button" className="btn sm" onClick={() => toggleComplete(task.id)}>
                          {task.completed ? <CheckSquare size={16} /> : <Square size={16} />}
                        </button>
                        <div>
                          <strong style={{ textDecoration: task.completed ? 'line-through' : 'none' }}>{label}</strong>
                          <div className="muted" style={{ fontSize: 13 }}>
                            {task.date} · {task.crop} · {task.stage.toUpperCase()}
                          </div>
                        </div>
                      </div>
                      <div className="row">
                        {renderPriorityTag(task.priority)}
                        {task.isTemplate && <Tag className="skybg">Template</Tag>}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        ) : viewMode === 'monthly' ? (
          <div className="tablewrap">
            <div className="cal-grid" style={{ minWidth: 620 }}>
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="cal-head-cell">{d}</div>
              ))}
              {Array.from({ length: firstDay }).map((_, idx) => (
                <div key={`empty-${idx}`} className="cal-cell empty" />
              ))}
              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const dayNum = idx + 1;
                const iso = `${monthCursor}-${String(dayNum).padStart(2, '0')}`;
                const dayTasks = filteredTasks.filter((tsk) => tsk.date === iso);
                return (
                  <div key={iso} className="cal-cell">
                    <strong style={{ fontSize: 12 }}>{dayNum}</strong>
                    {dayTasks.map((tsk) => (
                      <button
                        type="button"
                        key={tsk.id}
                        className={`cal-pill ${tsk.completed ? 'done' : ''}`}
                        onClick={() => toggleComplete(tsk.id)}
                        title={tsk.titleKey ? t(tsk.titleKey) : tsk.title}
                      >
                        {tsk.titleKey ? t(tsk.titleKey) : tsk.title}
                      </button>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="stack">
            {filteredTasks.map((task) => {
              const label = task.titleKey ? t(task.titleKey) : task.title;
              return (
                <div key={task.id} className={`panel between ${task.completed ? 'creambg' : ''}`} style={{ opacity: task.completed ? 0.75 : 1 }}>
                  <div className="row">
                    <button type="button" className="btn sm" aria-label={task.completed ? t('completed') : t('pending')} onClick={() => toggleComplete(task.id)}>
                      {task.completed ? <CheckSquare size={16} /> : <Square size={16} />}
                    </button>
                    <div>
                      <strong style={{ textDecoration: task.completed ? 'line-through' : 'none' }}>{label}</strong>
                      <div className="muted">
                        {task.date} · {task.crop} · {task.category.toUpperCase()} · {task.stage.toUpperCase()}
                      </div>
                    </div>
                  </div>
                  <div className="row">
                    {renderPriorityTag(task.priority)}
                    {task.isTemplate && <Tag className="skybg">Template</Tag>}
                    <button type="button" className="btn sm" aria-label={t('reminderActive')} onClick={() => toggleReminder(task.id)}>
                      {task.reminder ? <Bell size={14} /> : <BellOff size={14} />}
                    </button>
                    <button type="button" className="btn sm blue" aria-label={t('edit')} onClick={() => startEdit(task)}>
                      <Edit3 size={14} />
                    </button>
                    <button type="button" className="btn sm pink" aria-label={t('delete')} onClick={() => deleteTask(task.id)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Shell>
  );
}
