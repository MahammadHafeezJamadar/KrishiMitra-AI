import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { parseAgmarknetCsv, computeMandiIntelligence } from '../lib/mandiHelpers.js';
import { VERIFIED_EXPERT_INSTITUTIONS } from '../lib/verifiedExperts.js';
import { generateWithSharedAi } from '../lib/ai/provider.js';
import { speechLangMap } from '../lib/i18n.js';

test('AGMARKNET CSV parser normalizes quintal rows and skips incompatible units', () => {
  const csv = [
    'State,District,Market,Commodity,Variety,Grade,Min Price,Max Price,Modal Price,Price Date,Unit',
    'Karnataka,Bagalkot,Bagalkot APMC,Maize,Hybrid,FAQ,2050,2350,2250,2026-12-10,Quintal',
    'Karnataka,Belagavi,Belagavi APMC,Onion,Red,FAQ,1800,2600,2200,2026-12-10,₹/Quintal',
    'Karnataka,Kolar,Kolar APMC,Tomato,Local,FAQ,25,40,30,2026-12-10,Kg',
  ].join('\n');

  const res = parseAgmarknetCsv(csv);
  assert.equal(res.ok, true);
  assert.equal(res.records.length, 2);
  assert.equal(res.skippedIncompatibleUnit, 1);

  const intel = computeMandiIntelligence(res.records);
  assert.equal(intel.highest.modalPrice, 2250);
  assert.equal(intel.lowest.modalPrice, 2200);
  assert.equal(intel.averageModal, 2225);
});

test('Verified expert directory covers Bagalkot KVK, UAS Dharwad & official contacts', () => {
  const bagalkot = VERIFIED_EXPERT_INSTITUTIONS.find((i) => i.id === 'kvk-bagalkot');
  assert.ok(bagalkot);
  assert.equal(bagalkot.phone, '08354-223543');
  assert.equal(bagalkot.email, 'kvk.bagalkot@icar.gov.in');
  assert.ok(VERIFIED_EXPERT_INSTITUTIONS.every((i) => i.verifiedDate === '2026-12-10' && i.sourceUrl.startsWith('http')));
});

test('Shared AI adapter detects mock local Ollama model cleanly and falls back honestly', async () => {
  const noAi = await generateWithSharedAi({ userPrompt: 'Hello', overrideProvider: 'none' });
  assert.equal(noAi.ok, false);
  assert.equal(noAi.generationMode, 'rule_based_verified');

  const prevUrl = process.env.OLLAMA_URL;
  process.env.OLLAMA_URL = 'http://mock-ollama.local';
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes('/api/tags')) {
      return new Response(JSON.stringify({ models: [{ name: 'qwen2.5:1.5b' }, { name: 'nomic-embed-text' }] }), { status: 200 });
    }
    return new Response(JSON.stringify({ response: 'Irrigate evenly using drip lines.' }), { status: 200 });
  };
  try {
    const res = await generateWithSharedAi({ userPrompt: 'Advise on tomato', overrideProvider: 'ollama' });
    assert.equal(res.ok, true);
    assert.equal(res.generationMode, 'local_ai_assisted');
    assert.equal(res.model, 'qwen2.5:1.5b');
  } finally {
    globalThis.fetch = origFetch;
    if (prevUrl === undefined) delete process.env.OLLAMA_URL;
    else process.env.OLLAMA_URL = prevUrl;
  }
});

test('All nine application languages expose BCP-47 speech codes', () => {
  const expected = ['en', 'hi', 'kn', 'te', 'ta', 'mr', 'pa', 'bn', 'gu'];
  for (const lang of expected) {
    assert.ok(speechLangMap[lang] && speechLangMap[lang].endsWith('-IN'));
  }
});

test('Offline ONNX dual-model manifest & strict parity artifacts exist on disk', () => {
  const manifestPath = path.join(process.cwd(), 'public', 'models', 'offline', 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
  assert.equal(manifest.parityVerified, true);
  assert.equal(manifest.models.leafValidator.parity.passed, true);
  assert.equal(manifest.models.diseaseDetector.parity.passed, true);
  assert.equal(manifest.models.diseaseDetector.numClasses, 49);
  assert.ok(Math.abs(manifest.models.leafValidator.acceptThreshold - 0.8017197847366333) < 1e-9);
});
