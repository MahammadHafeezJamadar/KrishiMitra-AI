'use client';
import React, { createContext, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bell,
  User,
  Settings,
  Menu,
  X,
  MessageSquare,
  Send,
  WifiOff,
  ArrowRight,
  LogIn,
  Trash2,
  Maximize2,
  AlertTriangle,
  RotateCcw,
  Mic,
  Home,
  CloudSun,
  ScanLine,
  TrendingUp,
} from 'lucide-react';
import {
  dict,
  primaryPages,
  answer,
  languageNames,
} from '../lib/i18n';
import { DISEASE_META } from '../lib/data';
import {
  sendChatMessage,
  startBackendWarmup,
  restartBackendWarmup,
  subscribeBackendWarmup,
} from '../lib/api';
import { isSpeechRecSupported, startVoiceRecognition } from '../lib/voice';
import { loadRecoveryCases } from '../lib/recoveryDb';
import { VoiceControls } from './ui/VoiceControls';
import { BrandLogo, BrandSplash } from './ui/BrandLogo';

const Context = createContext(null);
export const useApp = () => useContext(Context);
export const pathFor = (p) => (p === 'home' ? '/' : '/' + p);

export const read = (k, d) => {
  try {
    const raw = localStorage.getItem(k);
    return raw ? JSON.parse(raw) : d;
  } catch {
    return d;
  }
};

export const write = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    // Ignore storage quota errors gracefully
  }
};

class ClientErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <section className="shell pagebody">
          <div className="panel pinkbg stack">
            <div className="row">
              <AlertTriangle size={26} />
              <h2>{this.props.fallbackTitle}</h2>
            </div>
            <div>
              <button
                className="btn dark"
                onClick={() => this.setState({ hasError: false })}
              >
                <RotateCcw size={16} />
                {this.props.retryLabel}
              </button>
            </div>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}

function normalizeScanRecord(item) {
  if (typeof item === 'string') {
    const meta = DISEASE_META[item];
    return {
      id: `${item}-${Math.random().toString(36).slice(2, 7)}`,
      diseaseKey: item,
      cropKey: meta?.cropKey || item.split('_')[0] || 'Crop',
      healthy: meta ? meta.healthy : item.includes('healthy'),
      uncertain: false,
      mode: 'legacy',
      confidence: null,
      timestamp: new Date().toISOString(),
    };
  }
  if (item && typeof item === 'object' && item.diseaseKey) {
    return item;
  }
  return null;
}

export function AppProvider({ children }) {
  const [lang, setLang] = useState('en');
  const [history, setHistory] = useState([]);
  const [sample, setSample] = useState('');
  const [latestScan, setLatestScan] = useState(null);
  const [tab, setTab] = useState('farm');
  const [online, setOnline] = useState(true);
  const [profitData, setProfitData] = useState({ acres: 1, expenses: [], incomes: [] });
  const [calendarTasks, setCalendarTasks] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [profile, setProfile] = useState({ name: '', location: '', phone: '' });
  const [speechSettings, setSpeechSettings] = useState({ rate: 1, voiceURI: '' });
  const [recoveryCases, setRecoveryCases] = useState([]);
  const [modelWarmup, setModelWarmup] = useState({
    status: 'idle',
    attempt: 0,
    elapsedMs: 0,
    maxWindowMs: 120_000,
    dualModelReady: false,
    modelLoaded: false,
    leafValidatorLoaded: false,
    checking: false,
    diagnosticCode: 'idle',
    diagnosticMessage: '',
    health: null,
  });

  const refreshRecoveryCases = async () => {
    const list = await loadRecoveryCases();
    setRecoveryCases(list);
  };

  useEffect(() => {
    const l = read('km-lang', 'en');
    if (dict[l]) setLang(l);

    const h = read('km-history', []);
    if (Array.isArray(h)) {
      setHistory(h.map(normalizeScanRecord).filter(Boolean));
    }

    const savedProfit = read('km-profit-data', null);
    if (savedProfit && typeof savedProfit === 'object') {
      setProfitData({
        acres: savedProfit.acres ?? 1,
        expenses: Array.isArray(savedProfit.expenses) ? savedProfit.expenses : [],
        incomes: Array.isArray(savedProfit.incomes) ? savedProfit.incomes : [],
      });
    }

    const savedTasks = read('km-calendar-tasks', []);
    if (Array.isArray(savedTasks)) setCalendarTasks(savedTasks);

    const savedChat = read('km-chat', []);
    if (Array.isArray(savedChat)) setChatMessages(savedChat);

    const savedProfile = read('km-profile', {});
    if (savedProfile && typeof savedProfile === 'object') {
      setProfile({
        name: String(savedProfile.name || ''),
        location: String(savedProfile.location || ''),
        phone: String(savedProfile.phone || ''),
      });
    }

    const savedSpeech = read('km-speech-settings', null);
    if (savedSpeech && typeof savedSpeech === 'object') {
      setSpeechSettings({
        rate: Number(savedSpeech.rate) || 1,
        voiceURI: String(savedSpeech.voiceURI || ''),
      });
    }

    refreshRecoveryCases();

    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker
        .register('/sw.js', { updateViaCache: 'none' })
        .then((reg) => reg.update?.())
        .catch(() => {});
    }

    const unsubWarmup = subscribeBackendWarmup((snap) => setModelWarmup(snap));
    if (navigator.onLine !== false) {
      startBackendWarmup();
    }

    const sync = () => {
      const isOn = navigator.onLine;
      setOnline(isOn);
      if (isOn) startBackendWarmup();
    };
    sync();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      unsubWarmup();
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const changeLang = (l) => {
    if (dict[l]) {
      setLang(l);
      write('km-lang', l);
    }
  };

  const record = (entry) => {
    const normalized = normalizeScanRecord(entry);
    if (!normalized) return;
    setHistory((prev) => {
      const next = [...prev, normalized].slice(-100);
      write('km-history', next);
      return next;
    });
  };

  const clearScanHistory = () => {
    setHistory([]);
    write('km-history', []);
  };

  const updateProfitData = (next) => {
    setProfitData(next);
    write('km-profit-data', next);
  };

  const updateCalendarTasks = (nextOrUpdater) => {
    setCalendarTasks((prev) => {
      const next =
        typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
      write('km-calendar-tasks', next);
      return next;
    });
  };

  const updateChatMessages = (nextOrUpdater) => {
    setChatMessages((prev) => {
      const next =
        typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
      const trimmed = next.slice(-50);
      write('km-chat', trimmed);
      return trimmed;
    });
  };

  const saveProfile = (next) => {
    setProfile(next);
    write('km-profile', next);
  };

  const saveSpeechSettings = (next) => {
    setSpeechSettings(next);
    write('km-speech-settings', next);
  };

  const t = (k) => dict[lang]?.[k] ?? dict.en?.[k] ?? k;

  return (
    <Context.Provider
      value={{
        lang,
        changeLang,
        t,
        history,
        record,
        clearScanHistory,
        sample,
        setSample,
        latestScan,
        setLatestScan,
        tab,
        setTab,
        online,
        profitData,
        updateProfitData,
        calendarTasks,
        updateCalendarTasks,
        chatMessages,
        updateChatMessages,
        profile,
        saveProfile,
        speechSettings,
        saveSpeechSettings,
        recoveryCases,
        refreshRecoveryCases,
        modelWarmup,
        retryBackendWarmup: restartBackendWarmup,
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function Action({ to, children, kind = '', onClick, className = '' }) {
  return (
    <Link
      href={pathFor(to)}
      className={`btn ${kind} ${className}`.trim()}
      onClick={onClick}
    >
      {children}
      <ArrowRight size={16} aria-hidden="true" />
    </Link>
  );
}

export function SiteChrome({ children }) {
  const { t, lang, changeLang, online, profile } = useApp();
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [scrollPct, setScrollPct] = useState(0);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => {
      const el = document.documentElement;
      const total = el.scrollHeight - el.clientHeight;
      setScrollPct(total > 0 ? Math.min(100, Math.round((window.scrollY / total) * 100)) : 0);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [pathname]);

  return (
    <>
      <BrandSplash />
      <div className="scroll-progress" style={{ width: `${scrollPct}%` }} aria-hidden="true" />
      <header className="top">
        {!online && (
          <div className="offline" role="status">
            <WifiOff size={15} />
            <span>{t('offline')}</span>
            <Link href="/offline" style={{ textDecoration: 'underline', fontWeight: 700, marginLeft: 8 }}>
              Offline Status
            </Link>
          </div>
        )}
        <div className="shell head">
          <Link className="logo" href="/" aria-label="KrishiMitra AI Home">
            <BrandLogo variant="icon" size="sm" />
            <BrandLogo variant="wordmark" size="sm" />
          </Link>

          <div className="actions">
            <select
              className="lang"
              aria-label={t('languages')}
              value={lang}
              onChange={(e) => changeLang(e.target.value)}
            >
              {Object.entries(languageNames).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>

            <Link
              className="icon-btn"
              href="/alerts"
              aria-label={t('alerts')}
              title={t('alerts')}
            >
              <Bell size={18} />
            </Link>

            <Link
              className="icon-btn desktop-only"
              href="/settings"
              aria-label={t('settings')}
              title={t('settings')}
            >
              <Settings size={16} />
            </Link>

            <Link
              className="icon-btn desktop-only"
              href={profile.name ? '/profile' : '/login'}
              aria-label={profile.name ? t('profile') : t('login')}
              title={profile.name ? t('profile') : t('login')}
            >
              {profile.name ? <User size={16} /> : <LogIn size={16} />}
              <span>{profile.name ? profile.name.slice(0, 12) : t('login')}</span>
            </Link>

            <button
              type="button"
              className="icon-btn mobile-menu-btn"
              aria-label={t('menu')}
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen((v) => !v)}
            >
              {drawerOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Desktop Primary 9 Navigation Items */}
        <nav className="nav" aria-label={t('toolkit')}>
          {primaryPages.map((p) => {
            const href = pathFor(p);
            const active = pathname === href;
            return (
              <Link
                key={p}
                href={href}
                className={active ? 'active' : ''}
                aria-current={active ? 'page' : undefined}
              >
                {t(p)}
              </Link>
            );
          })}
        </nav>
      </header>

      {/* Smooth Animated Mobile Navigation Drawer */}
      {drawerOpen && (
        <>
          <div
            className="mobile-drawer-backdrop"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="mobile-drawer" role="dialog" aria-label={t('menu')}>
            <div className="mobile-drawer-head">
              <BrandLogo variant="full" size="sm" />
              <button
                type="button"
                className="icon-btn"
                aria-label={t('close')}
                onClick={() => setDrawerOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
            <div className="eyebrow">{t('toolkit')}</div>
            <div className="mobile-drawer-grid">
              {primaryPages.map((p) => {
                const href = pathFor(p);
                const active = pathname === href;
                return (
                  <Link
                    key={p}
                    href={href}
                    className={active ? 'active' : ''}
                    onClick={() => setDrawerOpen(false)}
                  >
                    {t(p)}
                  </Link>
                );
              })}
            </div>
            <div className="eyebrow">{t('secondaryTools')}</div>
            <div className="mobile-drawer-grid">
              {['live', 'alerts', 'settings', 'profile', 'login', 'chatbot'].map((p) => (
                <Link
                  key={p}
                  href={pathFor(p)}
                  className={pathname === pathFor(p) ? 'active' : ''}
                  onClick={() => setDrawerOpen(false)}
                >
                  {t(p)}
                </Link>
              ))}
            </div>
          </div>
        </>
      )}

      <main key={pathname} className="route-enter">
        <ClientErrorBoundary
          fallbackTitle={t('unexpectedError')}
          retryLabel={t('retry')}
        >
          {children}
        </ClientErrorBoundary>
      </main>

      <footer className="foot">
        <div className="shell foot-grid">
          <div className="stack">
            <BrandLogo variant="dark" size="lg" />
            <p style={{ fontWeight: 700 }}>Apni Fasal Ki Raksha Karo</p>
            <p>{t('projectTagline')}</p>
            <p style={{ color: '#D9F99D', fontWeight: 800 }}>
              {t('teamName')} — {t('teamTagline')}
            </p>
          </div>
          <div>
            <div className="eyebrow" style={{ color: '#FEF08A' }}>
              {t('quickLinks')}
            </div>
            <div className="foot-links">
              {primaryPages.map((p) => (
                <Link key={p} href={pathFor(p)}>
                  {t(p)}
                </Link>
              ))}
            </div>
          </div>
          <div>
            <div className="eyebrow" style={{ color: '#FEF08A' }}>
              {t('secondaryTools')}
            </div>
            <div className="foot-links">
              {['alerts', 'settings', 'profile', 'login', 'chatbot'].map((p) => (
                <Link key={p} href={pathFor(p)}>
                  {t(p)}
                </Link>
              ))}
            </div>
            <p className="spaced" style={{ color: 'rgba(248,247,240,0.82)' }}>
              {t('disclaimer')}
            </p>
            <p style={{ color: 'rgba(248,247,240,0.82)' }}>
              © KrishiMitra AI · Team AGRONEXUS · 2026
            </p>
          </div>
        </div>
      </footer>

      {/* Fixed Native-App Mobile Bottom Navigation */}
      <nav className="bottom-nav" aria-label="Mobile Bottom Navigation">
        <Link
          href="/"
          className={`bottom-nav-item ${pathname === '/' ? 'active' : ''}`}
          aria-current={pathname === '/' ? 'page' : undefined}
        >
          <Home size={20} />
          <span>{t('navHomeShort')}</span>
        </Link>
        <Link
          href="/weather"
          className={`bottom-nav-item ${pathname === '/weather' ? 'active' : ''}`}
          aria-current={pathname === '/weather' ? 'page' : undefined}
        >
          <CloudSun size={20} />
          <span>{t('navWeatherShort')}</span>
        </Link>
        <Link
          href="/detect"
          className={`bottom-nav-scan ${pathname === '/detect' || pathname === '/live' ? 'active' : ''}`}
          aria-current={pathname === '/detect' ? 'page' : undefined}
        >
          <span className="bottom-nav-scan-btn">
            <ScanLine size={24} color="#FFFFFF" />
          </span>
          <span>{t('navScanShort')}</span>
        </Link>
        <Link
          href="/mandi"
          className={`bottom-nav-item ${pathname === '/mandi' ? 'active' : ''}`}
          aria-current={pathname === '/mandi' ? 'page' : undefined}
        >
          <TrendingUp size={20} />
          <span>{t('navMarketShort')}</span>
        </Link>
        <Link
          href={profile.name ? '/profile' : '/login'}
          className={`bottom-nav-item ${pathname === '/profile' || pathname === '/login' ? 'active' : ''}`}
          aria-current={pathname === '/profile' || pathname === '/login' ? 'page' : undefined}
        >
          <User size={20} />
          <span>{t('navProfileShort')}</span>
        </Link>
      </nav>

      {pathname !== '/chatbot' && pathname !== '/detect' && pathname !== '/live' && <FloatingChat />}
    </>
  );
}

function FloatingChat() {
  const { t, lang, chatMessages, updateChatMessages } = useApp();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [micSupported, setMicSupported] = useState(false);

  useEffect(() => {
    setMicSupported(isSpeechRecSupported());
  }, []);

  async function handleSend(e) {
    e.preventDefault();
    const q = text.trim();
    if (!q || sending) return;
    setText('');
    setSending(true);
    const userMsg = { role: 'user', text: q, id: Date.now() };
    updateChatMessages((prev) => [...prev, userMsg]);

    const res = await sendChatMessage({ message: q, lang, history: chatMessages });
    const replyText =
      res.ok && res.reply
        ? res.reply
        : res.configured === false
        ? answer[lang]
        : `${t('unexpectedError')} (${answer[lang]})`;

    updateChatMessages((prev) => [
      ...prev,
      { role: 'assistant', text: replyText, id: Date.now() + 1 },
    ]);
    setSending(false);
  }

  function handleVoice() {
    setListening(true);
    startVoiceRecognition({
      lang,
      onResult: (transcript) => setText(transcript),
      onError: () => setListening(false),
      onEnd: () => setListening(false),
    });
  }

  return (
    <>
      <button
        type="button"
        className="chat-toggle"
        aria-label={t('chatbot')}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <MessageSquare size={20} />
        <span className="desktop-only">KrishiMitra AI</span>
      </button>

      {open && (
        <aside className="chat" aria-label={t('chatbot')}>
          <div className="chat-head">
            <b>KrishiMitra AI</b>
            <div className="row">
              <Link
                href="/chatbot"
                className="icon-btn"
                title={t('openFullChat')}
                aria-label={t('openFullChat')}
                onClick={() => setOpen(false)}
              >
                <Maximize2 size={13} />
              </Link>
              <button
                type="button"
                className="icon-btn"
                aria-label={t('clearChat')}
                title={t('clearChat')}
                onClick={() => updateChatMessages([])}
              >
                <Trash2 size={13} />
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label={t('close')}
                onClick={() => setOpen(false)}
              >
                <X size={14} />
              </button>
            </div>
          </div>

          <div className="messages" aria-live="polite">
            <div className="msg">
              {t('ask')} · {t('disclaimer')}
            </div>
            {chatMessages.map((m) => (
              <div key={m.id} className={`msg ${m.role === 'user' ? 'me' : ''}`}>
                <div>{m.text}</div>
                {m.role === 'assistant' && (
                  <div style={{ marginTop: 6 }}>
                    <VoiceControls text={m.text} label={t('speak')} />
                  </div>
                )}
              </div>
            ))}
            {sending && <div className="msg">{t('loading')}</div>}
          </div>

          <form onSubmit={handleSend}>
            <input
              aria-label={t('ask')}
              placeholder={t('ask')}
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={500}
              required
            />
            {micSupported && (
              <button
                type="button"
                aria-label={t('voiceInput')}
                onClick={handleVoice}
                style={{ background: listening ? 'var(--pink)' : 'var(--blue)' }}
              >
                <Mic size={15} />
              </button>
            )}
            <button type="submit" aria-label={t('send')} disabled={sending}>
              <Send size={15} />
            </button>
          </form>
        </aside>
      )}
    </>
  );
}
