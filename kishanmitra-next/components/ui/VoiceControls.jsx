'use client';
import { useEffect, useRef, useState } from 'react';
import { Volume2, Pause, Square, RotateCcw, Play, Mic, MicOff } from 'lucide-react';
import { useApp } from '../Provider';
import {
  isTtsSupported,
  getVoicesForLang,
  speakTextWithOptions,
  pauseSpeech,
  resumeSpeech,
  stopSpeech,
  isSpeechRecSupported,
  startVoiceRecognition,
} from '../../lib/voice';

export function VoiceControls({ text, label }) {
  const { t, lang, speechSettings } = useApp();
  const [supported, setSupported] = useState(false);
  const [hasLangVoice, setHasLangVoice] = useState(true);
  const [status, setStatus] = useState('idle'); // 'idle' | 'playing' | 'paused'

  useEffect(() => {
    const ok = isTtsSupported();
    setSupported(ok);
    if (!ok) return;
    const syncVoices = () => {
      const matched = getVoicesForLang(lang);
      setHasLangVoice(matched.length > 0);
    };
    syncVoices();
    window.speechSynthesis.onvoiceschanged = syncVoices;
    return () => {
      stopSpeech();
    };
  }, [lang]);

  if (!supported) {
    return <small className="muted">{t('voiceUnsupported')}</small>;
  }

  function handlePlay() {
    if (status === 'paused') {
      resumeSpeech();
      setStatus('playing');
      return;
    }
    speakTextWithOptions({
      text,
      lang,
      rate: speechSettings?.rate || 1,
      voiceURI: speechSettings?.voiceURI || '',
      onStart: () => setStatus('playing'),
      onEnd: () => setStatus('idle'),
      onError: () => setStatus('idle'),
    });
  }

  function handlePause() {
    pauseSpeech();
    setStatus('paused');
  }

  function handleStop() {
    stopSpeech();
    setStatus('idle');
  }

  function handleReplay() {
    stopSpeech();
    speakTextWithOptions({
      text,
      lang,
      rate: speechSettings?.rate || 1,
      voiceURI: speechSettings?.voiceURI || '',
      onStart: () => setStatus('playing'),
      onEnd: () => setStatus('idle'),
      onError: () => setStatus('idle'),
    });
  }

  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="row">
        {status === 'playing' ? (
          <button type="button" className="btn sm yellow" onClick={handlePause}>
            <Pause size={14} />
            {t('pauseVoice')}
          </button>
        ) : (
          <button
            type="button"
            className="btn sm lime"
            onClick={handlePlay}
            disabled={!text}
          >
            {status === 'paused' ? <Play size={14} /> : <Volume2 size={14} />}
            {label || t('listenReport')}
          </button>
        )}

        {status !== 'idle' && (
          <>
            <button type="button" className="btn sm pink" onClick={handleStop}>
              <Square size={14} />
              {t('stopVoice')}
            </button>
            <button type="button" className="btn sm blue" onClick={handleReplay}>
              <RotateCcw size={14} />
              {t('replayVoice')}
            </button>
          </>
        )}
      </div>
      {!hasLangVoice && <small className="muted">{t('voiceUnsupported')}</small>}
    </div>
  );
}

/**
 * Reusable browser-local Speech-to-Text microphone button with honest fallback & privacy disclosure.
 */
export function VoiceInputButton({ onTranscript, className = '' }) {
  const { t, lang } = useApp();
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [errMsg, setErrMsg] = useState('');
  const recRef = useRef(null);

  useEffect(() => {
    setSupported(isSpeechRecSupported());
    return () => {
      try {
        recRef.current?.stop?.();
      } catch {}
    };
  }, []);

  if (!supported) {
    return (
      <div className={`row ${className}`.trim()} style={{ gap: 6, alignItems: 'center' }}>
        <button type="button" className="btn sm" disabled aria-disabled="true" title={t('micUnsupported')}>
          <MicOff size={14} />
          {t('voiceSpeakInput')}
        </button>
        <small className="muted">{t('micUnsupported')}</small>
      </div>
    );
  }

  function toggleListening() {
    if (listening) {
      try {
        recRef.current?.stop?.();
      } catch {}
      setListening(false);
      return;
    }
    setErrMsg('');
    setListening(true);
    recRef.current = startVoiceRecognition({
      lang,
      onResult: (txt) => {
        onTranscript?.(txt);
        setListening(false);
      },
      onError: (code) => {
        setListening(false);
        if (code === 'not-allowed') setErrMsg(t('micUnsupported'));
      },
      onEnd: () => setListening(false),
    });
  }

  return (
    <div className={`stack ${className}`.trim()} style={{ gap: 4 }}>
      <div className="row" style={{ gap: 8, alignItems: 'center' }}>
        <button
          type="button"
          className={`btn sm ${listening ? 'pink' : 'sky'}`}
          onClick={toggleListening}
        >
          {listening ? <Square size={14} /> : <Mic size={14} />}
          {listening ? `${t('voiceListeningNow')} (Stop)` : t('voiceSpeakInput')}
        </button>
        <small className="muted" style={{ fontSize: 12 }}>{t('voicePrivacyNote')}</small>
      </div>
      {errMsg && <small style={{ color: '#991B1B', fontSize: 12 }}>{errMsg}</small>}
    </div>
  );
}
