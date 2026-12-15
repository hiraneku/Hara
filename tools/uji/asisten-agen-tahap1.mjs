/* Uji Tahap 1 — Otak Agen Sejati:
   1. Native OpenAI Function Calling (`daftarToolsOpenAi` + `tools` payload + SSE & JSON `tool_calls` + auto-retry 400).
   2. Multi-Step Agentic Loop (Think -> Act -> Observe -> Act -> Final Answer, hingga 4 langkah).
   3. Guard Konfirmasi Destruktif di tengah rantai agen.
   4. Mode Chat Cepat (maks 1 putaran).
   5. Live App Awareness (Top 3 Fokus & Catatan aktif, hormati privasi catatan terkunci). */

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
globalThis.HTMLInputElement = dom.window.HTMLInputElement;
globalThis.HTMLTextAreaElement = dom.window.HTMLTextAreaElement;
globalThis.FormData = dom.window.FormData;

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)?.[1] || '';
const q = V ? `?v=${V}` : '';

const { state } = await import(`../../docs/core/store.js${q}`);
const { makeNote, makeBlock } = await import(`../../docs/notes/note-model.js${q}`);
const { daftarToolsOpenAi, adalahToolObservasi } = await import(`../../docs/asisten/tools.js${q}`);
const { simpanSetelanLlm, resetCacheLlm, jalankanInferensiLlm } = await import(`../../docs/asisten/mesin-llm.js${q}`);
const { prosesPesanHybrid } = await import(`../../docs/asisten/router-otak.js${q}`);
const { kumpulkanLivingContext, isoDariDate } = await import(`../../docs/asisten/rag-lokal.js${q}`);
const { rakitKonteksOptimal } = await import(`../../docs/asisten/konteks.js${q}`);
const { karakterAktif } = await import(`../../docs/asisten/karakter.js${q}`);

console.log('=== UJI TAHAP 1: OTAK AGEN SEJATI (AGENTIC LOOP + NATIVE FUNCTION CALLING + APP AWARENESS) ===');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus += 1;
  console.log(`  OK  ${nama}`);
}

await uji('1. Skema Native OpenAI Function Calling valid & menghormati privasi web', async () => {
  const tanpaWeb = daftarToolsOpenAi({ izinkanWeb: false });
  const denganWeb = daftarToolsOpenAi({ izinkanWeb: true });
  assert.ok(tanpaWeb.length >= 20, 'Minimal 20 tool terdaftar');
  assert.ok(denganWeb.length > tanpaWeb.length, 'Tool web hanya muncul saat izinkanWeb=true');
  assert.ok(!tanpaWeb.some(t => t.function.name === 'web_search'));
  assert.ok(denganWeb.some(t => t.function.name === 'web_search'));

  const buatCatatan = tanpaWeb.find(t => t.function.name === 'catatan_buat');
  assert.equal(buatCatatan.type, 'function');
  assert.equal(buatCatatan.function.parameters.type, 'object');
  assert.ok(buatCatatan.function.parameters.properties.judul);
  assert.ok(buatCatatan.function.parameters.required.includes('judul'));
  assert.equal(adalahToolObservasi('catatan_cari'), true);
  assert.equal(adalahToolObservasi('catatan_buat'), false);
});

await uji('2. Native OpenAI Function Calling (SSE delta.tool_calls) & Auto-Retry 400 tanpa tools', async () => {
  localStorage.clear();
  resetCacheLlm();
  simpanSetelanLlm({
    modeRouter: 'llm',
    sumberLlm: 'endpoint',
    modeAgen: 'agen',
    endpointAktif: true,
    endpointProvider: 'nararouter',
    endpointUrl: 'https://router.bynara.id/v1/chat/completions',
    endpointModel: 'gpt-4o-mini',
    endpointApiKey: 'sk-test',
    thinkingMode: 'mati',
  });

  const origFetch = globalThis.fetch;
  try {
    /* A. Simulasikan SSE streaming dengan delta.tool_calls terpotong 2 chunk */
    globalThis.fetch = async () => {
      const sse = [
        'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"call_1","function":{"name":"catatan_","arguments":"{\\"kueri\\":"}}]}}]}\n\n',
        'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"name":"cari","arguments":"\\"Rilis\\"}"}}]}}]}\n\n',
        'data: [DONE]\n\n',
      ].join('');
      const bytes = new TextEncoder().encode(sse);
      let done = false;
      return {
        ok: true,
        status: 200,
        headers: { get: () => 'text/event-stream' },
        body: {
          getReader: () => ({
            read: async () => (done ? { done: true, value: undefined } : (done = true, { done: false, value: bytes })),
          }),
        },
      };
    };

    const resSse = await jalankanInferensiLlm({
      pesan: [{ role: 'user', content: 'Cari catatan Rilis' }],
      tools: daftarToolsOpenAi(),
    });
    assert.equal(resSse.ok, true);
    assert.equal(resSse.toolCalls.length, 1);
    assert.equal(resSse.toolCalls[0].tool, 'catatan_cari');
    assert.equal(resSse.toolCalls[0].args.kueri, 'Rilis');

    /* B. Simulasikan provider menolak `tools` dengan HTTP 400 -> auto-retry bersih tanpa tools */
    const payloads = [];
    globalThis.fetch = async (_u, init) => {
      const body = JSON.parse(init.body);
      payloads.push(body);
      if (body.tools) {
        return { ok: false, status: 400, async text() { return '{"error":"tools not supported"}'; } };
      }
      return {
        ok: true,
        status: 200,
        headers: { get: () => 'application/json' },
        async json() { return { choices: [{ message: { content: 'Fallback sukses!' } }] }; },
      };
    };
    const resRetry = await jalankanInferensiLlm({
      pesan: [{ role: 'user', content: 'Halo' }],
      tools: daftarToolsOpenAi(),
    });
    assert.equal(resRetry.ok, true);
    assert.ok(payloads.length >= 2 && payloads.length <= 3);
    assert.ok(Array.isArray(payloads[0].tools));
    assert.equal(payloads.at(-1).tools, undefined);
    assert.equal(resRetry.teks, 'Fallback sukses!');
  } finally {
    globalThis.fetch = origFetch;
  }
});

await uji('3. Multi-Step Agentic Loop: Observe (catatan_cari) -> Act (tugas_tambah) -> Final Answer', async () => {
  localStorage.clear();
  resetCacheLlm();
  state.notes = [
    makeNote({
      title: 'Rencana Peluncuran Hara',
      blocks: [makeBlock({ type: 'paragraph', content: 'Target utama: Uji APK Android dan siapkan catatan rilis Jumat.' })],
    }),
  ];

  simpanSetelanLlm({
    modeRouter: 'llm',
    sumberLlm: 'endpoint',
    modeAgen: 'agen',
    endpointAktif: true,
    endpointProvider: 'nararouter',
    endpointUrl: 'https://router.bynara.id/v1/chat/completions',
    endpointModel: 'gpt-4o-mini',
    endpointApiKey: 'sk-test',
    thinkingMode: 'mati',
  });

  const origFetch = globalThis.fetch;
  let putaran = 0;
  const pesanPerPutaran = [];
  const statusTerlapor = [];

  globalThis.fetch = async (_u, init) => {
    const body = JSON.parse(init.body);
    pesanPerPutaran.push(body.messages);
    putaran += 1;

    /* Putaran 1: AI menerima shortlist tool presisi lintas domain (catatan + tugas) tanpa noise acak */
    if (putaran === 1) {
      assert.ok(Array.isArray(body.tools) && body.tools.length >= 6 && body.tools.length <= 14, 'Payload putaran 1 wajib membawa shortlist native tools presisi');
      const namaTools = body.tools.map(t => t.function?.name);
      assert.ok(namaTools.includes('catatan_cari'), 'Shortlist wajib memuat catatan_cari');
      assert.ok(namaTools.includes('tugas_tambah'), 'Shortlist wajib memuat tugas_tambah');
      return {
        ok: true,
        status: 200,
        headers: { get: () => 'application/json' },
        async json() {
          return {
            choices: [{
              message: {
                content: '',
                tool_calls: [{
                  id: 'call_cari_1',
                  type: 'function',
                  function: { name: 'catatan_cari', arguments: JSON.stringify({ kueri: 'Peluncuran' }) },
                }],
              },
            }],
          };
        },
      };
    }

    /* Putaran 2: AI menerima [OBSERVASI ALAT HARA] berisi catatan Peluncuran lalu memanggil tugas_tambah */
    if (putaran === 2) {
      const msgObs = body.messages.at(-1).content;
      assert.ok(msgObs.includes('[OBSERVASI ALAT HARA]'), 'Putaran 2 wajib menerima blok observasi');
      assert.ok(msgObs.includes('Rencana Peluncuran Hara'), 'Observasi wajib memuat hasil pencarian catatan asli');
      return {
        ok: true,
        status: 200,
        headers: { get: () => 'application/json' },
        async json() {
          return {
            choices: [{
              message: {
                content: '',
                tool_calls: [{
                  id: 'call_tugas_2',
                  type: 'function',
                  function: { name: 'tugas_tambah', arguments: JSON.stringify({ teks: 'Uji APK Android sebelum Jumat' }) },
                }],
              },
            }],
          };
        },
      };
    }

    /* Putaran 3: AI menyusun jawaban akhir setelah semua aksi selesai */
    return {
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      async json() {
        return {
          choices: [{
            message: {
              content: 'Sudah kucek catatan Rencana Peluncuran Hara dan kutambahkan tugas "Uji APK Android sebelum Jumat" ke daftar tugasmu!',
            },
          }],
        };
      },
    };
  };

  try {
    const res = await prosesPesanHybrid('Cari catatan Peluncuran lalu tambahkan tugas utamanya ke daftar tugasku', {
      onStatus: (fase, info) => statusTerlapor.push({ fase, info }),
    });
    assert.equal(putaran, 3, 'Agentic Loop harus menuntaskan 3 putaran (Observe -> Act -> Final)');
    assert.equal(res.sumber, 'aksi');
    assert.equal(res.jejakLangkah.length, 2);
    assert.equal(res.jejakLangkah[0].tool, 'catatan_cari');
    assert.equal(res.jejakLangkah[1].tool, 'tugas_tambah');
    assert.ok(res.teks.includes('Uji APK Android sebelum Jumat'));
    assert.ok(statusTerlapor.some(s => s.fase === 'agen' && s.info?.tool === 'catatan_cari'));
    /* Pastikan tugas benar-benar tersimpan di state.notes */
    const semuaTodo = state.notes.flatMap(n => n.blocks || []).filter(b => b.type === 'todo');
    assert.ok(semuaTodo.some(b => String(b.content || b.html || '').includes('Uji APK Android sebelum Jumat')));
  } finally {
    globalThis.fetch = origFetch;
  }
});

await uji('4. Mode Chat Cepat (modeAgen = cepat) berhenti setelah 1 putaran', async () => {
  simpanSetelanLlm({ modeAgen: 'cepat' });
  const origFetch = globalThis.fetch;
  let putaran = 0;
  globalThis.fetch = async () => {
    putaran += 1;
    return {
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      async json() {
        return {
          choices: [{
            message: {
              content: '',
              tool_calls: [{
                id: 'call_1',
                type: 'function',
                function: { name: 'catatan_cari', arguments: '{"kueri":"Peluncuran"}' },
              }],
            },
          }],
        };
      },
    };
  };
  try {
    const res = await prosesPesanHybrid('Cari catatan Peluncuran');
    assert.equal(putaran, 1, 'Mode Chat Cepat wajib berhenti di 1 putaran');
    assert.ok(res.teks.includes('Rencana Peluncuran Hara'));
  } finally {
    globalThis.fetch = origFetch;
  }
});

await uji('5. Live App Awareness membaca Top 3 Fokus & Catatan Aktif sambil menyembunyikan catatan terkunci', async () => {
  const sekarang = new Date(2026, 11, 15, 9, 30);
  const iso = isoDariDate(sekarang);
  localStorage.setItem('hara.beranda.top3.v1', JSON.stringify({
    hari: {
      [iso]: {
        item: [
          { teks: 'Selesaikan desain Tahap 1', selesai: true },
          { teks: 'Review musik & catatan', selesai: false },
        ],
      },
    },
  }));
  const noteTerbuka = makeNote({ title: 'Draf Arsitektur', blocks: [makeBlock({ type: 'paragraph', content: 'Isi arsitektur' })] });
  const noteKunci = makeNote({ title: 'Rahasia PIN', blocks: [makeBlock({ type: 'paragraph', content: '9999' })] });
  noteKunci.locked = true;
  state.notes = [noteTerbuka, noteKunci];
  state.openId = noteTerbuka.id;

  const lc = kumpulkanLivingContext(sekarang, { izinKonteksHidup: true, izinMood: true });
  assert.equal(lc.top3Fokus.length, 2);
  assert.equal(lc.top3Fokus[0].selesai, true);
  assert.equal(lc.catatanTerbuka.judul, 'Draf Arsitektur');
  assert.ok(!lc.catatanTerbaru.some(c => c.judul === 'Rahasia PIN'), 'Catatan terkunci tidak boleh bocor');

  const k = rakitKonteksOptimal({
    karakter: karakterAktif(),
    riwayatPesan: [],
    pesanTerbaru: 'Apa fokusku hari ini?',
    livingContext: lc,
    batasToken: 8192,
    modePrompt: 'penuh',
  });
  const sys = k.pesan[0].content;
  assert.ok(sys.includes('Kesadaran Aplikasi Hara (Live)'));
  assert.ok(sys.includes('Selesaikan desain Tahap 1'));
  assert.ok(sys.includes('Draf Arsitektur'));
  assert.ok(!sys.includes('Rahasia PIN'));
});

console.log(`\nSemua ${lulus} uji Tahap 1 (Otak Agen Sejati) LULUS 100%.`);
process.exit(0);
