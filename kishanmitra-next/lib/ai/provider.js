/**
 * Shared Server-Side Generative & Local AI Provider Adapter for KrishiMitra AI (Team AGRONEXUS).
 * Supports:
 *   1. Custom AI_BACKEND_URL (+ optional AI_BACKEND_API_KEY)
 *   2. Google Gemini API (GEMINI_API_KEY, default gemini-2.5-flash)
 *   3. Local Ollama (OLLAMA_URL or runtime auto-detection on http://127.0.0.1:11434)
 *   4. Honest deterministic / knowledge fallback ('rule_based_verified')
 *
 * Security: Never reads NEXT_PUBLIC_* keys. All keys remain strictly server-side.
 */

const LIGHTWEIGHT_OLLAMA_PREFERENCE = [
  'qwen2.5:1.5b',
  'qwen2.5:3b',
  'qwen2.5',
  'llama3.2:1b',
  'llama3.2:3b',
  'llama3.2',
  'gemma2:2b',
  'phi3:mini',
  'mistral',
];

function pickLightweightOllamaModel(installedModels = [], configuredModel = '') {
  const names = installedModels
    .map((m) => String(m?.name || m || '').trim())
    .filter((n) => n && !/embed|nomic/i.test(n));
  if (names.length === 0) return configuredModel || 'llama3.2';
  if (configuredModel && names.includes(configuredModel)) return configuredModel;
  for (const pref of LIGHTWEIGHT_OLLAMA_PREFERENCE) {
    const hit = names.find((n) => n.toLowerCase().startsWith(pref));
    if (hit) return hit;
  }
  return names[0];
}

export async function probeLocalOllama(explicitUrl = '') {
  const baseUrl = String(explicitUrl || process.env.OLLAMA_URL || 'http://127.0.0.1:11434')
    .trim()
    .replace(/\/+$/, '');
  if (!baseUrl) return { reachable: false, baseUrl: '', models: [], selectedModel: '' };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1200);
  try {
    const res = await fetch(`${baseUrl}/api/tags`, { signal: controller.signal });
    if (!res.ok) return { reachable: false, baseUrl, models: [], selectedModel: '' };
    const data = await res.json();
    const models = Array.isArray(data?.models) ? data.models : [];
    const configured = (process.env.OLLAMA_MODEL || '').trim();
    const selectedModel = pickLightweightOllamaModel(models, configured);
    return {
      reachable: models.length > 0 || Boolean(configured),
      baseUrl,
      models: models.map((m) => m.name).filter(Boolean),
      selectedModel,
    };
  } catch {
    return { reachable: false, baseUrl, models: [], selectedModel: '' };
  } finally {
    clearTimeout(timer);
  }
}

export function inspectSharedAiEnvConfig() {
  const customUrl = (process.env.AI_BACKEND_URL || '').trim().replace(/\/+$/, '');
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const ollamaUrl = (process.env.OLLAMA_URL || '').trim().replace(/\/+$/, '');

  return {
    customConfigured: Boolean(customUrl),
    geminiConfigured: Boolean(geminiKey),
    ollamaConfigured: Boolean(ollamaUrl),
    anyAiConfigured: Boolean(customUrl || geminiKey || ollamaUrl),
    customUrl,
    geminiModel: (process.env.GEMINI_MODEL || 'gemini-flash-latest').trim(),
    ollamaUrl,
    ollamaModel: (process.env.OLLAMA_MODEL || 'llama3.2').trim(),
  };
}

export async function inspectSharedAiRuntime() {
  const envCfg = inspectSharedAiEnvConfig();
  const ollamaProbe = await probeLocalOllama(envCfg.ollamaUrl || 'http://127.0.0.1:11434');
  const ollamaReady = Boolean(envCfg.ollamaConfigured || ollamaProbe.reachable);

  let activeProvider = 'none';
  let activeModel = null;
  let generationModeLabel = 'Verified Rule-Based Plan';
  if (envCfg.customConfigured) {
    activeProvider = 'custom';
    generationModeLabel = 'Generative AI Assisted';
  } else if (envCfg.geminiConfigured) {
    activeProvider = 'gemini';
    activeModel = envCfg.geminiModel;
    generationModeLabel = 'Generative AI Assisted';
  } else if (ollamaReady) {
    activeProvider = 'ollama';
    activeModel = ollamaProbe.selectedModel || envCfg.ollamaModel;
    generationModeLabel = 'Local AI Assisted';
  }

  return {
    ...envCfg,
    ollamaReachable: ollamaProbe.reachable,
    ollamaModels: ollamaProbe.models,
    ollamaSelectedModel: ollamaProbe.selectedModel || envCfg.ollamaModel,
    anyAiAvailable: Boolean(envCfg.customConfigured || envCfg.geminiConfigured || ollamaReady),
    activeProvider,
    activeModel,
    generationModeLabel,
  };
}

/**
 * Shared text or strict-JSON generation across Custom / Gemini / Ollama with honest fallback.
 */
export async function generateWithSharedAi({
  systemPrompt = '',
  userPrompt,
  jsonMode = false,
  overrideProvider = null,
  customPayload = null,
  customPath = '/decision',
  maxTokens = 900,
  temperature = 0.2,
  timeoutMs = 20000,
}) {
  const cfg = inspectSharedAiEnvConfig();
  if (overrideProvider === 'none') {
    return {
      ok: false,
      generationMode: 'rule_based_verified',
      provider: 'none',
      model: null,
      status: 'unconfigured',
      fallbackUsed: true,
      message: 'No external or local LLM used; generated from verified agricultural rules.',
      rawText: '',
    };
  }

  let ollamaLive = null;
  if (!cfg.customConfigured && !cfg.geminiConfigured && (!overrideProvider || overrideProvider === 'ollama')) {
    ollamaLive = await probeLocalOllama(cfg.ollamaUrl || 'http://127.0.0.1:11434');
  } else if (overrideProvider === 'ollama') {
    ollamaLive = await probeLocalOllama(cfg.ollamaUrl || 'http://127.0.0.1:11434');
  }

  const canTryCustom = cfg.customConfigured && (!overrideProvider || overrideProvider === 'custom');
  const canTryGemini = cfg.geminiConfigured && (!overrideProvider || overrideProvider === 'gemini');
  const canTryOllama = Boolean(cfg.ollamaConfigured || ollamaLive?.reachable) && (!overrideProvider || overrideProvider === 'ollama');

  if (!canTryCustom && !canTryGemini && !canTryOllama) {
    return {
      ok: false,
      generationMode: 'rule_based_verified',
      provider: 'none',
      model: null,
      status: 'unconfigured',
      fallbackUsed: true,
      message: 'No external LLM configured and no running local Ollama model detected; generated from verified rules.',
      rawText: '',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const fullPrompt = systemPrompt ? `${systemPrompt}\n\n${userPrompt}` : userPrompt;

  try {
    // 1. Custom AI Backend
    if (canTryCustom) {
      const headers = { 'Content-Type': 'application/json' };
      if (process.env.AI_BACKEND_API_KEY) {
        headers.Authorization = `Bearer ${process.env.AI_BACKEND_API_KEY}`;
      }
      const res = await fetch(`${cfg.customUrl}${customPath}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(customPayload || { prompt: fullPrompt }),
        signal: controller.signal,
      });
      if (res.status === 401 || res.status === 403) {
        return {
          ok: false,
          generationMode: 'rule_based_verified',
          provider: 'custom',
          model: null,
          status: 'invalid_key',
          fallbackUsed: true,
          message: 'Custom AI API credentials rejected; fell back to verified rule-based output.',
          rawText: '',
        };
      }
      if (!res.ok) throw new Error(`custom_http_${res.status}`);
      const data = await res.json();
      return {
        ok: true,
        generationMode: 'generative_ai_assisted',
        provider: 'custom',
        model: 'custom_backend',
        status: 'ok',
        fallbackUsed: false,
        rawText: typeof data === 'string' ? data : JSON.stringify(data),
        rawJson: data,
      };
    }

    // 2. Google Gemini API (server-side x-goog-api-key header only, with 404/429/503 model-alias fallback)
    if (canTryGemini) {
      const key = (process.env.GEMINI_API_KEY || '').trim();
      const candidates = Array.from(
        new Set([
          cfg.geminiModel,
          'gemini-flash-latest',
          'gemini-3.1-flash-lite-preview',
          'gemini-flash-lite-latest',
          'gemini-3-flash-preview',
        ])
      );
      let usedModel = cfg.geminiModel;
      let res = null;
      for (const m of candidates) {
        usedModel = m;
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`;
        const sendGemini = (withThinkingConfig) => {
          const generationConfig = {
            temperature,
            maxOutputTokens: Math.max(1200, maxTokens),
            ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
          };
          if (withThinkingConfig) {
            generationConfig.thinkingConfig = { thinkingBudget: 0 };
          }
          return fetch(url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': key,
            },
            body: JSON.stringify({
              contents: [{ parts: [{ text: fullPrompt }] }],
              generationConfig,
            }),
            signal: controller.signal,
          });
        };

        res = await sendGemini(true);
        if (res.status === 400) {
          // Some Gemini aliases (e.g. gemini-flash-lite-latest) reject thinkingConfig with 400 INVALID_ARGUMENT
          res = await sendGemini(false);
        }
        if (res.status === 401 || res.status === 403) break;
        if (res.ok) break;
        // Rotate across fallback aliases on 404 (deprecated alias), 429 (quota spike), or 5xx (demand spike)
        if (![404, 429, 500, 502, 503, 504].includes(res.status)) break;
      }
      if (res.status === 401 || res.status === 403 || res.status === 400) {
        return {
          ok: false,
          generationMode: 'rule_based_verified',
          provider: 'gemini',
          model: usedModel,
          status: 'invalid_key',
          fallbackUsed: true,
          message: 'Gemini API request or key rejected; fell back to verified rule-based output.',
          rawText: '',
        };
      }
      if (res.status === 429) {
        return {
          ok: false,
          generationMode: 'rule_based_verified',
          provider: 'gemini',
          model: usedModel,
          status: 'rate_limit',
          fallbackUsed: true,
          message: 'Gemini API rate limit temporarily reached across aliases; fell back to verified rule-based output.',
          rawText: '',
        };
      }
      if (!res.ok) {
        return {
          ok: false,
          generationMode: 'rule_based_verified',
          provider: 'gemini',
          model: usedModel,
          status: 'unavailable',
          fallbackUsed: true,
          message: `Gemini API temporarily overloaded (HTTP ${res.status}); fell back to verified rule-based output.`,
          rawText: '',
        };
      }
      const data = await res.json();
      const parts = Array.isArray(data?.candidates?.[0]?.content?.parts)
        ? data.candidates[0].content.parts
        : [];
      const txt = parts
        .filter((p) => !p?.thought && typeof p?.text === 'string')
        .map((p) => p.text)
        .join('')
        .trim();
      return {
        ok: Boolean(txt),
        generationMode: 'generative_ai_assisted',
        provider: 'gemini',
        model: usedModel,
        status: txt ? 'ok' : 'empty_response',
        fallbackUsed: !txt,
        rawText: txt,
      };
    }

    // 3. Local Ollama Runtime (lightweight multilingual model)
    if (canTryOllama) {
      const base = (cfg.ollamaUrl || ollamaLive?.baseUrl || 'http://127.0.0.1:11434').replace(/\/+$/, '');
      const modelName = ollamaLive?.selectedModel || cfg.ollamaModel;
      const res = await fetch(`${base}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: modelName,
          prompt: fullPrompt,
          stream: false,
          ...(jsonMode ? { format: 'json' } : {}),
        }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`ollama_http_${res.status}`);
      const data = await res.json();
      const txt = String(data?.response || '');
      return {
        ok: Boolean(txt),
        generationMode: 'local_ai_assisted',
        provider: 'ollama',
        model: modelName,
        status: txt ? 'ok' : 'empty_response',
        fallbackUsed: !txt,
        rawText: txt,
      };
    }
  } catch (err) {
    return {
      ok: false,
      generationMode: 'rule_based_verified',
      provider: overrideProvider || 'configured',
      model: null,
      status: err?.name === 'AbortError' ? 'timeout' : 'unavailable',
      fallbackUsed: true,
      message: 'Configured AI provider unreachable; returned verified deterministic output.',
      rawText: '',
    };
  } finally {
    clearTimeout(timer);
  }

  return {
    ok: false,
    generationMode: 'rule_based_verified',
    provider: 'none',
    model: null,
    status: 'unconfigured',
    fallbackUsed: true,
    rawText: '',
  };
}
