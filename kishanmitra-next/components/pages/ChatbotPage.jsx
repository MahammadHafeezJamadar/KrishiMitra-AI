'use client';
import { useEffect, useRef, useState } from 'react';
import { Bot, Send, Mic, Square, Copy, Trash2, Check } from 'lucide-react';
import { useApp } from '../Provider';
import { answer } from '../../lib/i18n';
import { sendChatMessage } from '../../lib/api';
import { isSpeechRecSupported, startVoiceRecognition } from '../../lib/voice';
import { Shell, Note, ErrorCard, Tag } from '../ui/NeoUI';
import { VoiceControls } from '../ui/VoiceControls';
import { LazyAiMascot3D } from '../3d/Lazy3D';

const SUGGESTED_KEYS = ['sugQ1', 'sugQ2', 'sugQ3', 'sugQ4'];

export function ChatbotPage() {
  const { t, lang, chatMessages, updateChatMessages } = useApp();
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [supportsSpeechRec, setSupportsSpeechRec] = useState(false);
  const [isSpeakingAudio, setIsSpeakingAudio] = useState(false);
  const [chatModeLabel, setChatModeLabel] = useState('Verified Knowledge Fallback');
  const recRef = useRef(null);

  useEffect(() => {
    setSupportsSpeechRec(isSpeechRecSupported());
    fetch('/api/chat')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.generationModeLabel) setChatModeLabel(d.generationModeLabel);
      })
      .catch(() => {});
    const ttsTimer = window.setInterval(() => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        setIsSpeakingAudio(Boolean(window.speechSynthesis.speaking && !window.speechSynthesis.paused));
      }
    }, 300);
    return () => {
      window.clearInterval(ttsTimer);
      try {
        recRef.current?.stop?.();
      } catch {}
    };
  }, []);

  const mascotMode = listening
    ? 'listening'
    : sending
    ? 'processing'
    : isSpeakingAudio
    ? 'speaking'
    : 'idle';

  async function submitQuestion(textToSend) {
    const q = String(textToSend ?? input).trim();
    if (!q || sending) return;
    setErrorMsg('');
    setInput('');
    setSending(true);

    const userMsg = { id: Date.now(), role: 'user', text: q };
    updateChatMessages((prev) => [...prev, userMsg]);

    const res = await sendChatMessage({ message: q, lang, history: chatMessages });
    if (res.ok && res.reply) {
      if (res.mode === 'generative_ai_assisted') setChatModeLabel('Generative AI Assisted');
      else if (res.mode === 'local_ai_assisted') setChatModeLabel('Local AI Assisted');
      else setChatModeLabel('Verified Knowledge Fallback');

      updateChatMessages((prev) => [
        ...prev,
        { id: Date.now() + 1, role: 'assistant', text: res.reply, mode: res.mode },
      ]);
    } else {
      setChatModeLabel('Verified Knowledge Fallback');
      if (res.configured !== false) setErrorMsg(t('unexpectedError'));
      updateChatMessages((prev) => [
        ...prev,
        { id: Date.now() + 1, role: 'assistant', text: answer[lang], mode: 'knowledge_fallback' },
      ]);
    }
    setSending(false);
  }

  function handleVoiceInput() {
    if (!supportsSpeechRec) {
      setErrorMsg(t('micUnsupported'));
      return;
    }
    if (listening) {
      try {
        recRef.current?.stop?.();
      } catch {}
      setListening(false);
      return;
    }
    setListening(true);
    recRef.current = startVoiceRecognition({
      lang,
      onResult: (transcript) => {
        setInput(transcript);
        setListening(false);
      },
      onError: () => setListening(false),
      onEnd: () => setListening(false),
    });
  }

  return (
    <Shell section="chatbot" badge={t('teamName')}>
      <div className="stack">
        <Note>{t('disclaimer')}</Note>

        <div className="split">
          <div className="panel yellowbg stack">
            <div className="row">
              <Bot size={22} />
              <h3>{t('suggestedQuestions')}</h3>
            </div>
            <div className="stack">
              {SUGGESTED_KEYS.map((key) => (
                <button
                  type="button"
                  key={key}
                  className="btn creambg"
                  style={{ justifyContent: 'flex-start', textAlign: 'left' }}
                  onClick={() => submitQuestion(t(key))}
                  disabled={sending}
                >
                  {t(key)}
                </button>
              ))}
            </div>
          </div>

          <div className="panel stack">
            <div className="between">
              <div className="row" style={{ gap: 10 }}>
                <LazyAiMascot3D mode={mascotMode} />
                <div className="stack" style={{ gap: 4 }}>
                  <div className="row" style={{ gap: 8 }}>
                    <h3 style={{ margin: 0 }}>KrishiMitra AI</h3>
                    <Tag className={chatModeLabel.includes('Fallback') ? 'yellowbg' : 'limebg'}>
                      {chatModeLabel}
                    </Tag>
                  </div>
                  <small className="muted" style={{ fontSize: 11 }}>
                    Mascot Status: {mascotMode === 'idle' ? 'Ready' : mascotMode.toUpperCase()}
                  </small>
                </div>
              </div>
              <button
                type="button"
                className="btn sm pink"
                onClick={() => updateChatMessages([])}
              >
                <Trash2 size={14} />
                {t('clearChat')}
              </button>
            </div>

            <div
              className="messages"
              style={{
                height: 360,
                border: '1.5px solid var(--border-strong)',
                borderRadius: 12,
                background: 'var(--ivory)',
              }}
              aria-live="polite"
            >
              <div className="msg">
                {chatModeLabel.includes('Fallback')
                  ? answer[lang]
                  : `KrishiMitra AI (${chatModeLabel}) is connected. Ask about crop management, irrigation, weather precautions, mandi prices, or government schemes. For confirmed diagnosis or chemical doses, consult your local agricultural officer or KCC (1800-180-1551).`}
              </div>
              {chatMessages.map((m) => (
                <div key={m.id} className={`msg ${m.role === 'user' ? 'me' : ''}`}>
                  <div>{m.text}</div>
                  {m.role === 'assistant' && (
                    <div className="stack" style={{ marginTop: 8, gap: 6 }}>
                      <button
                        type="button"
                        className="btn sm"
                        onClick={() => {
                          navigator.clipboard?.writeText(m.text);
                          setCopiedId(m.id);
                          setTimeout(() => setCopiedId(null), 1500);
                        }}
                      >
                        {copiedId === m.id ? <Check size={12} /> : <Copy size={12} />}
                        {copiedId === m.id ? t('copied') : t('copy')}
                      </button>
                      <VoiceControls text={m.text} label={t('speak')} />
                    </div>
                  )}
                </div>
              ))}
              {sending && <div className="msg">{t('loading')}</div>}
            </div>

            <ErrorCard message={errorMsg} />

            <form
              className="row"
              style={{ flexWrap: 'nowrap' }}
              onSubmit={(e) => {
                e.preventDefault();
                submitQuestion();
              }}
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t('ask')}
                aria-label={t('ask')}
                maxLength={500}
                style={{
                  flex: 1,
                  minWidth: 0,
                  border: '1.5px solid var(--border-strong)',
                  borderRadius: 10,
                  padding: '10px 12px',
                  background: 'var(--paper)',
                }}
              />
              <button
                type="button"
                className={`btn ${listening ? 'pink' : 'blue'}`}
                aria-label={t('voiceInput')}
                title={supportsSpeechRec ? t('voiceSpeakInput') : t('micUnsupported')}
                disabled={!supportsSpeechRec}
                onClick={handleVoiceInput}
              >
                {listening ? <Square size={16} /> : <Mic size={16} />}
              </button>
              <button type="submit" className="btn lime" disabled={sending}>
                <Send size={16} />
                {t('send')}
              </button>
            </form>
            <small className="muted" style={{ fontSize: 12 }}>
              {supportsSpeechRec ? t('voicePrivacyNote') : t('micUnsupported')}
            </small>
          </div>
        </div>
      </div>
    </Shell>
  );
}
