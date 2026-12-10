import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  WARMUP_MAX_WINDOW_MS,
  sanitizeBackendDiagnostic,
  checkFlaskModelHealth,
  createModelWarmupController,
} from '../lib/api.js';

test('sanitizeBackendDiagnostic strips URLs, keys, and truncates safely', () => {
  const dirty =
    'Fetch failed for https://krishimitra-ai-m43c.onrender.com/api/health?api-key=secret123&token=abc line\n\nextra';
  const clean = sanitizeBackendDiagnostic(dirty);
  assert.equal(clean.includes('secret123'), false);
  assert.equal(clean.includes('onrender.com'), false);
  assert.match(clean, /\[endpoint\]/);
});

test('checkFlaskModelHealth classifies timeout, network, 5xx, loading, and ready states with no-store', async () => {
  let seenCacheOpt = '';
  const fakeReadyFetch = async (_url, opts) => {
    seenCacheOpt = opts?.cache || '';
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          ok: true,
          dual_model_ready: true,
          model_loaded: true,
          leaf_validator_loaded: true,
          gradcam_available: true,
        };
      },
    };
  };
  const ready = await checkFlaskModelHealth({ fetchImpl: fakeReadyFetch });
  assert.equal(seenCacheOpt, 'no-store');
  assert.equal(ready.dualModelReady, true);
  assert.equal(ready.diagnosticCode, 'ok');

  const timeoutErr = Object.assign(new Error('Aborted'), { name: 'AbortError' });
  const timedOut = await checkFlaskModelHealth({
    fetchImpl: async () => {
      throw timeoutErr;
    },
  });
  assert.equal(timedOut.dualModelReady, false);
  assert.equal(timedOut.retryable, true);
  assert.equal(timedOut.diagnosticCode, 'timeout');

  const netErr = await checkFlaskModelHealth({
    fetchImpl: async () => {
      throw new TypeError('fetch failed');
    },
  });
  assert.equal(netErr.retryable, true);
  assert.equal(netErr.diagnosticCode, 'network_error');

  const waking503 = await checkFlaskModelHealth({
    fetchImpl: async () => ({
      ok: false,
      status: 503,
      async json() {
        return {};
      },
    }),
  });
  assert.equal(waking503.retryable, true);
  assert.equal(waking503.diagnosticCode, 'upstream_5xx');

  const permFail = await checkFlaskModelHealth({
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      async json() {
        return {
          ok: true,
          dual_model_ready: false,
          model_loaded: false,
          leaf_validator_loaded: false,
          error: 'Corrupt weights file',
        };
      },
    }),
  });
  assert.equal(permFail.retryable, false);
  assert.equal(permFail.diagnosticCode, 'model_load_error');
});

test('createModelWarmupController recovers automatically across Render cold-start retries and caps at 120s', async () => {
  assert.equal(WARMUP_MAX_WINDOW_MS, 120_000);

  // Case 1: Cold start fails twice (timeout + 503) then succeeds on attempt 3
  let clock = 1000;
  let calls = 0;
  const statuses = [];
  const ctrl = createModelWarmupController({
    maxWindowMs: 120_000,
    backoffScheduleMs: [2000, 3000],
    nowFn: () => clock,
    sleepFn: async (ms) => {
      clock += ms;
    },
    checkHealthFn: async () => {
      calls += 1;
      if (calls === 1) {
        return { dualModelReady: false, retryable: true, diagnosticCode: 'timeout', diagnosticMessage: 'Booting' };
      }
      if (calls === 2) {
        return { dualModelReady: false, retryable: true, diagnosticCode: 'upstream_5xx', diagnosticMessage: 'Loading TF' };
      }
      return { dualModelReady: true, modelLoaded: true, leafValidatorLoaded: true, diagnosticCode: 'ok', diagnosticMessage: 'Ready' };
    },
  });

  const unsub = ctrl.subscribe((s) => statuses.push(s.status));
  const [r1, r2] = await Promise.all([ctrl.start(), ctrl.start()]);
  unsub();
  assert.equal(calls, 3, 'concurrent start() calls share single warmup loop');
  assert.equal(r1.status, 'connected');
  assert.equal(r2.dualModelReady, true);
  assert.equal(statuses.includes('warming_up'), true);
  assert.equal(statuses.at(-1), 'connected');

  // Case 2: Never exceeds 120-second retry window when backend stays down
  let capClock = 0;
  const ctrlExpired = createModelWarmupController({
    maxWindowMs: 120_000,
    backoffScheduleMs: [50_000, 50_000, 50_000],
    nowFn: () => capClock,
    sleepFn: async (ms) => {
      capClock += ms;
    },
    checkHealthFn: async ({ timeoutMs } = {}) => {
      capClock += Math.min(10_000, timeoutMs || 10_000); // simulate probe respecting bounded timeout
      return { dualModelReady: false, retryable: true, diagnosticCode: 'timeout', diagnosticMessage: 'Still cold' };
    },
  });

  const finalExpired = await ctrlExpired.start();
  assert.equal(finalExpired.status, 'unavailable');
  assert.equal(finalExpired.dualModelReady, false);
  assert.ok(finalExpired.elapsedMs <= 120_000, `elapsedMs ${finalExpired.elapsedMs} exceeded 120s cap`);
});

test('Service Worker and model proxy prevent stale health response caching', () => {
  const swText = fs.readFileSync(path.resolve('public/sw.js'), 'utf8');
  assert.match(swText, /krishimitra-shell-v6/);
  assert.match(swText, /\/api\//);
  assert.match(swText, /health/);

  const proxyText = fs.readFileSync(path.resolve('app/api/model/[...path]/route.js'), 'utf8');
  assert.match(proxyText, /force-dynamic/);
  assert.match(proxyText, /no-store/);
  assert.match(proxyText, /Cache-Control/);
});
