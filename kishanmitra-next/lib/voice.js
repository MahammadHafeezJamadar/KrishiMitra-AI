import { speechLangMap } from './i18n';

export function isTtsSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function isSpeechRecSupported() {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
  );
}

export function getVoicesForLang(lang) {
  if (!isTtsSupported()) return [];
  const target = speechLangMap[lang] || 'en-IN';
  const short = target.split('-')[0].toLowerCase();
  const all = window.speechSynthesis.getVoices() || [];
  return all.filter(
    (v) => v.lang.toLowerCase() === target.toLowerCase() || v.lang.toLowerCase().startsWith(short)
  );
}

export function speakTextWithOptions({
  text,
  lang = 'en',
  rate = 1,
  voiceURI = '',
  onStart,
  onEnd,
  onError,
}) {
  if (!isTtsSupported() || !text) {
    onError?.();
    return false;
  }
  window.speechSynthesis.cancel();
  const utt = new SpeechSynthesisUtterance(text);
  utt.lang = speechLangMap[lang] || 'en-IN';
  utt.rate = Number(rate) || 1;
  const voices = window.speechSynthesis.getVoices() || [];
  if (voiceURI) {
    const chosen = voices.find((v) => v.voiceURI === voiceURI);
    if (chosen) utt.voice = chosen;
  } else {
    const matched = getVoicesForLang(lang)[0];
    if (matched) utt.voice = matched;
  }
  utt.onstart = () => onStart?.();
  utt.onend = () => onEnd?.();
  utt.onerror = () => onError?.();
  window.speechSynthesis.speak(utt);
  return true;
}

export function pauseSpeech() {
  if (isTtsSupported()) window.speechSynthesis.pause();
}

export function resumeSpeech() {
  if (isTtsSupported()) window.speechSynthesis.resume();
}

export function stopSpeech() {
  if (isTtsSupported()) window.speechSynthesis.cancel();
}

export function startVoiceRecognition({ lang = 'en', onResult, onError, onEnd }) {
  if (!isSpeechRecSupported()) {
    onError?.('unsupported');
    return null;
  }
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const rec = new Rec();
  rec.lang = speechLangMap[lang] || 'en-IN';
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  rec.onresult = (e) => {
    const transcript = e.results?.[0]?.[0]?.transcript || '';
    if (transcript) onResult?.(transcript);
  };
  rec.onerror = (e) => onError?.(e?.error || 'speech_error');
  rec.onend = () => onEnd?.();
  rec.start();
  return rec;
}
