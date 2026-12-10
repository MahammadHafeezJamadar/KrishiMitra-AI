'use client';
import { useEffect, useState } from 'react';
import { User, LogIn, Bell, Shield, CheckCircle2, Trash2, Settings, Volume2, Lock } from 'lucide-react';
import { useApp } from '../Provider';
import { languageNames } from '../../lib/i18n';
import { apiConfig } from '../../lib/api';
import { getVoicesForLang, isTtsSupported } from '../../lib/voice';
import { getOfflineTfliteConfig } from '../../lib/offlineModel';
import { Shell, Note, Field, Tag, ErrorCard } from '../ui/NeoUI';
import { BrandLogo } from '../ui/BrandLogo';

export function ProfilePage({ isLogin = false }) {
  const { t, profile, saveProfile } = useApp();
  const [name, setName] = useState(profile.name || '');
  const [location, setLocation] = useState(profile.location || '');
  const [phone, setPhone] = useState(profile.phone || '');
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    setErr('');
    if (!name.trim()) {
      setErr(t('fillAllRequired'));
      return;
    }
    saveProfile({ name: name.trim(), location: location.trim(), phone: phone.trim() });
    setSaved(true);
  }

  return (
    <Shell section={isLogin ? 'login' : 'profile'} badge={t('teamName')}>
      <div className="split">
        <form className="panel stack" onSubmit={handleSubmit} noValidate>
          <div className="between">
            <div className="row">
              {isLogin ? <LogIn size={22} /> : <User size={22} />}
              <h2 style={{ margin: 0 }}>{t(isLogin ? 'login' : 'profile')}</h2>
            </div>
            <BrandLogo variant="full" size="sm" />
          </div>
          <Note>{t('disclaimer')}</Note>

          <Field label={t('farmerName')} required>
            <input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setSaved(false);
              }}
              maxLength={80}
            />
          </Field>
          <Field label={t('location')}>
            <input
              value={location}
              onChange={(e) => {
                setLocation(e.target.value);
                setSaved(false);
              }}
              maxLength={100}
            />
          </Field>
          <Field label={t('phoneOptional')}>
            <input
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                setSaved(false);
              }}
              maxLength={40}
            />
          </Field>

          <ErrorCard message={err} />

          <div className="row">
            <button type="submit" className="btn lime">
              <CheckCircle2 size={16} />
              {isLogin ? t('signInDemo') : t('save')}
            </button>
            {profile.name && (
              <button
                type="button"
                className="btn pink"
                onClick={() => {
                  saveProfile({ name: '', location: '', phone: '' });
                  setName('');
                  setLocation('');
                  setPhone('');
                  setSaved(false);
                }}
              >
                <Trash2 size={16} />
                {t('signOut')}
              </button>
            )}
          </div>

          {saved && (
            <div className="notice limebg" role="status">
              <CheckCircle2 size={16} />
              <span>{t('saved')}</span>
            </div>
          )}
        </form>

        <div className="panel yellowbg stack">
          <h3>{t('profile')}</h3>
          <p>
            <strong>{t('farmerName')}:</strong> {profile.name || '—'}
          </p>
          <p>
            <strong>{t('location')}:</strong> {profile.location || '—'}
          </p>
          <p>
            <strong>{t('phoneOptional')}:</strong> {profile.phone || '—'}
          </p>
        </div>
      </div>
    </Shell>
  );
}

export function SettingsPage() {
  const { t, lang, changeLang, speechSettings, saveSpeechSettings } = useApp();
  const [voices, setVoices] = useState([]);
  const [ttsSupported, setTtsSupported] = useState(false);
  const [saved, setSaved] = useState(false);

  const tfliteConf = getOfflineTfliteConfig();

  useEffect(() => {
    const ok = isTtsSupported();
    setTtsSupported(ok);
    if (!ok) return;
    const sync = () => setVoices(getVoicesForLang(lang));
    sync();
    window.speechSynthesis.onvoiceschanged = sync;
  }, [lang]);

  return (
    <Shell section="settings" badge={t('teamName')}>
      <div className="split">
        <div className="panel stack">
          <div className="row">
            <Settings size={22} />
            <h2>{t('languages')}</h2>
          </div>
          <Field label={t('languages')}>
            <select value={lang} onChange={(e) => changeLang(e.target.value)}>
              {Object.entries(languageNames).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>

          <div className="row">
            <Volume2 size={20} />
            <h3>{t('listenReport')}</h3>
          </div>
          {!ttsSupported ? (
            <Note tone="pinkbg">{t('voiceUnsupported')}</Note>
          ) : (
            <>
              <Field label={`Speech Rate (${speechSettings.rate}x)`}>
                <input
                  type="range"
                  min="0.7"
                  max="1.4"
                  step="0.1"
                  value={speechSettings.rate}
                  onChange={(e) => {
                    saveSpeechSettings({ ...speechSettings, rate: Number(e.target.value) });
                    setSaved(true);
                  }}
                />
              </Field>
              <Field label="Voice">
                <select
                  value={speechSettings.voiceURI}
                  onChange={(e) => {
                    saveSpeechSettings({ ...speechSettings, voiceURI: e.target.value });
                    setSaved(true);
                  }}
                >
                  <option value="">Default ({languageNames[lang]})</option>
                  {voices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </Field>
              {voices.length === 0 && <Note tone="pinkbg">{t('voiceUnsupported')}</Note>}
              {saved && <Tag className="limebg">{t('saved')}</Tag>}
            </>
          )}
        </div>

        <div className="panel bluebg stack">
          <h3>{t('offlineTfliteTitle')}</h3>
          <p>{t('offlinePendingNote')}</p>
          <p className="muted">
            TFLite URL configured: <strong>{tfliteConf.configured ? t('yes') : t('no')}</strong>
          </p>
        </div>
      </div>
    </Shell>
  );
}

export function AlertsPage() {
  const { t, calendarTasks } = useApp();
  const activeReminders = calendarTasks.filter((tsk) => tsk.reminder && !tsk.completed);

  return (
    <Shell section="alerts" badge={t('teamName')}>
      <div className="stack">
        <Note tone="bluebg">{t('weatherRiskDisclaimer')}</Note>

        <div className="panel stack">
          <div className="row">
            <Bell size={20} />
            <h3>{t('upcomingTasks')}</h3>
          </div>
          {activeReminders.length === 0 ? (
            <p className="muted">{t('noTasksYet')}</p>
          ) : (
            activeReminders.map((task) => (
              <div key={task.id} className="panel creambg between" style={{ padding: 12 }}>
                <div>
                  <strong>{task.titleKey ? t(task.titleKey) : task.title}</strong>
                  <div className="muted">
                    {task.date} · {task.crop}
                  </div>
                </div>
                <Tag className="yellowbg">{t('reminderActive')}</Tag>
              </div>
            ))
          )}
        </div>
      </div>
    </Shell>
  );
}

export function AdminPage() {
  const { t, history, calendarTasks, profitData, recoveryCases } = useApp();
  const configuredPin = (process.env.NEXT_PUBLIC_ADMIN_PIN || '').trim();
  const [pinInput, setPinInput] = useState('');
  const [unlocked, setUnlocked] = useState(false);

  const rows = [
    ['NEXT_PUBLIC_MODEL_API_URL (MobileNetV2 + Grad-CAM Flask)', apiConfig.hasModelApi],
    ['NEXT_PUBLIC_WEATHER_API_URL (Optional override)', apiConfig.hasWeatherApi],
    ['NEXT_PUBLIC_MANDI_API_URL', apiConfig.hasMandiApi],
    ['NEXT_PUBLIC_EXPERTS_API_URL', apiConfig.hasExpertsApi],
  ];

  if (!configuredPin) {
    return (
      <Shell section="admin" badge="RESTRICTED">
        <div className="panel pinkbg stack">
          <div className="row">
            <Lock size={22} />
            <h2>{t('admin')}</h2>
          </div>
          <p>
            Administrative console is hidden and locked because authentication is not configured (set <code>NEXT_PUBLIC_ADMIN_PIN</code> or connect server auth).
          </p>
        </div>
      </Shell>
    );
  }

  if (!unlocked) {
    return (
      <Shell section="admin" badge="PROTECTED">
        <form
          className="panel yellowbg stack"
          style={{ maxWidth: 420 }}
          onSubmit={(e) => {
            e.preventDefault();
            if (pinInput === configuredPin) setUnlocked(true);
          }}
        >
          <div className="row">
            <Lock size={20} />
            <h3>{t('admin')}</h3>
          </div>
          <Field label="Admin PIN">
            <input
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
            />
          </Field>
          <button type="submit" className="btn dark">
            {t('login')}
          </button>
        </form>
      </Shell>
    );
  }

  return (
    <Shell section="admin" badge={t('teamName')}>
      <div className="stack">
        <div className="panel stack">
          <div className="row">
            <Shield size={20} />
            <h3>{t('envVariables')}</h3>
          </div>
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Integration</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(([label, ok]) => (
                  <tr key={label}>
                    <td>{label}</td>
                    <td>
                      <Tag className={ok ? 'limebg' : 'pinkbg'}>
                        {ok ? t('configured') : t('notConfigured')}
                      </Tag>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="grid-4">
          <div className="panel limebg">
            <div className="muted">{t('totalScans')}</div>
            <div className="stats">{history.length}</div>
          </div>
          <div className="panel yellowbg">
            <div className="muted">{t('recoveryTracker')}</div>
            <div className="stats">{recoveryCases.length}</div>
          </div>
          <div className="panel bluebg">
            <div className="muted">{t('crop-calendar')}</div>
            <div className="stats">{calendarTasks.length}</div>
          </div>
          <div className="panel pinkbg">
            <div className="muted">{t('farm-economics')}</div>
            <div className="stats">{profitData.expenses.length + profitData.incomes.length}</div>
          </div>
        </div>
      </div>
    </Shell>
  );
}
