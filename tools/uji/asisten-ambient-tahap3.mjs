/* Uji Tahap 3 — Ambient AI Lintas Layar:
   1. Inline AI di Editor Catatan (`jalankanAksiTulisLlm` — fallback 0 MB & model LLM aktif -> blok asli Hara).
   2. Perintah Alami di Spotlight Beranda (`deteksiPerintahAiSpotlight` & `cariLintasHara`).
   3. Briefing Pagi & Rekap Malam AI 1-Ketuk Inline di Ringkasan Harian Beranda (`buatBriefingAiInline` & UI kartu). */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"></div></body></html>', {
  url: 'http://localhost/',
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.Event = dom.window.Event;
globalThis.CustomEvent = dom.window.CustomEvent;
globalThis.Node = dom.window.Node;
globalThis.Element = dom.window.Element;
globalThis.HTMLElement = dom.window.HTMLElement;

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)?.[1] || '';
const q = V ? `?v=${V}` : '';

const { makeNote, makeBlock } = await import(`../../docs/notes/note-model.js${q}`);
const { jalankanAksiTulisLlm } = await import(`../../docs/notes/asisten-tulis.js${q}`);
const { deteksiPerintahAiSpotlight, cariLintasHara } = await import(`../../docs/home/beranda-spotlight.js${q}`);
const { buatBriefingAiInline, ringkasWidgetHtml } = await import(`../../docs/home/beranda-ringkas.js${q}`);
const { simpanSetelanLlm, resetCacheLlm } = await import(`../../docs/asisten/mesin-llm.js${q}`);

console.log('=== UJI TAHAP 3: AMBIENT AI LINTAS LAYAR (EDITOR CATATAN + SPOTLIGHT + BRIEFING BERANDA) ===');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus += 1;
  console.log(`  OK  ${nama}`);
}

await uji('1. Inline AI Editor Catatan: fallback 0 MB & proses penuh lewat Cloud API -> blok asli Hara', async () => {
  localStorage.clear();
  resetCacheLlm();
  const note = makeNote({
    title: 'Catatan Desain Hara',
    blocks: [makeBlock({ type: 'paragraph', content: 'Kita ingin membuat asisten AI yang terhubung ke seluruh fitur Hara.' })],
  });

  const fb = await jalankanAksiTulisLlm(note, 'ringkas');
  assert.equal(fb.ok, false);
  assert.equal(fb.fallback, true);

  simpanSetelanLlm({
    sumberLlm: 'endpoint',
    endpointAktif: true,
    endpointProvider: 'nararouter',
    endpointUrl: 'https://router.bynara.id/v1/chat/completions',
    endpointModel: 'gpt-4o-mini',
    endpointApiKey: 'sk-test',
    thinkingMode: 'mati',
  });
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    headers: { get: () => 'application/json' },
    async json() {
      return {
        choices: [{ message: { content: '## Ringkasan Inti\n- Hubungkan AI ke seluruh fitur Hara\n- [ ] Uji di perangkat' } }],
      };
    },
  });
  try {
    const res = await jalankanAksiTulisLlm(note, 'ringkas');
    assert.equal(res.ok, true);
    assert.ok(res.teks.includes('Ringkasan Inti'));
    assert.ok(Array.isArray(res.blok) && res.blok.some(b => b.type === 'todo'));
  } finally {
    globalThis.fetch = origFetch;
  }
});

await uji('2. Spotlight Beranda mendeteksi prefix AI (/ai, ai, ?) & kalimat perintah alami', async () => {
  const p1 = deteksiPerintahAiSpotlight('ai buatkan rencana belajar 1 minggu');
  assert.equal(p1.eksplisit, true);
  assert.equal(p1.perintah, 'buatkan rencana belajar 1 minggu');

  const p2 = deteksiPerintahAiSpotlight('? apa fokus utama hari ini');
  assert.equal(p2.eksplisit, true);

  const p3 = deteksiPerintahAiSpotlight('cari slot kosong kalender besok');
  assert.ok(p3 && p3.perintah.includes('slot kosong'));

  const pSingkat = deteksiPerintahAiSpotlight('kopi');
  assert.equal(pSingkat, null);

  const hasil = cariLintasHara('ai putar musik fokus', { notes: [], acara: [], lagu: [], piksel: [], fitur: [] });
  assert.ok(hasil.perintahAi);
  assert.equal(hasil.perintahAi.perintah, 'putar musik fokus');
});

await uji('3. Briefing Pagi & Rekap Malam AI 1-Ketuk Inline di Ringkasan Harian Beranda', async () => {
  localStorage.clear();
  resetCacheLlm();

  /* Jalur instan 0 MB */
  const bInstan = await buatBriefingAiInline('pagi');
  assert.equal(bInstan.ok, true);
  assert.equal(bInstan.sumber, 'instan');
  assert.ok(bInstan.teks.length > 15);

  /* Jalur LLM Cloud aktif */
  simpanSetelanLlm({
    sumberLlm: 'endpoint',
    endpointAktif: true,
    endpointProvider: 'nararouter',
    endpointUrl: 'https://router.bynara.id/v1/chat/completions',
    endpointModel: 'gpt-4o-mini',
    endpointApiKey: 'sk-test',
    thinkingMode: 'mati',
  });
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    headers: { get: () => 'application/json' },
    async json() {
      return { choices: [{ message: { content: 'Selamat pagi! Fokuskan energi pada 1 tugas inti dulu sebelum siang.' } }] };
    },
  });
  const pagi = new Date(2026, 11, 15, 9, 0);
  try {
    const bLlm = await buatBriefingAiInline('pagi', pagi);
    assert.equal(bLlm.ok, true);
    assert.equal(bLlm.sumber, 'llm');
    assert.ok(bLlm.teks.includes('Fokuskan energi'));

    const html = ringkasWidgetHtml({}, pagi);
    assert.ok(html.includes('data-rg="briefing-ai-inline"'));
    assert.ok(html.includes('Fokuskan energi'));
  } finally {
    globalThis.fetch = origFetch;
  }
});

console.log(`\nSemua ${lulus} uji Tahap 3 (Ambient AI Lintas Layar) LULUS 100%.`);
process.exit(0);
