/**
 * Uji otomatis AI Universal — 3 Otak (0 MB, Offline GGUF, API Key Universal:
 * xAI Grok, Cerebras, NaraRouter, OpenRouter, Groq, OpenAI, Gemini, DeepSeek, Ollama, & Kustom)
 * + kepatuhan karakter penuh (System Prompt, Memori, Lorebook, Author's Note, & Persona Anchor).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { indexedDB as fakeIDB } from 'fake-indexeddb';

process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'));

const dom = new JSDOM(fs.readFileSync('docs/index.html', 'utf8'), {
  url: 'https://hara.test/',
  pretendToBeVisual: true,
});
const { window: w } = dom;
w.indexedDB = fakeIDB;
for (const k of [
  'document', 'getSelection', 'HTMLElement', 'Node', 'Range', 'MouseEvent',
  'KeyboardEvent', 'Event', 'InputEvent', 'localStorage', 'Image', 'NodeFilter', 'FormData',
]) {
  if (w[k] !== undefined) globalThis[k] = w[k];
}
globalThis.window = w;
globalThis.self = w;
globalThis.indexedDB = w.indexedDB;
globalThis.addEventListener = w.addEventListener.bind(w);
Object.defineProperty(globalThis, 'navigator', { value: w.navigator, configurable: true });
w.URL.createObjectURL = () => 'blob:api/1';
w.URL.revokeObjectURL = () => {};
globalThis.URL = w.URL;

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)[1];
await import(`../../docs/app.js?v=${V}`);

const {
  PRESET_PROVIDER_API, simpanSetelanLlm, resetCacheLlm, statusMesinLlm,
  normalisasiUrlEndpoint, urlModelsDariEndpoint, adalahEndpointLokal, deteksiLabelProvider,
  modelDukungTagQwenThink, siapkanPesanKompatibelApi, uraiHeadersKustom,
  ambilDaftarModelEndpoint, ujiKoneksiEndpoint,
} = await import(`../../docs/asisten/mesin-llm.js?v=${V}`);
const { prosesPesanHybrid } = await import(`../../docs/asisten/router-otak.js?v=${V}`);
const { buatKarakter, pilihKarakter, karakterAktif } = await import(`../../docs/asisten/karakter.js?v=${V}`);
const { renderMesinLlm, pasangEventMesinLlm } = await import(`../../docs/asisten/mesin-layar.js?v=${V}`);
const { EN } = await import(`../../docs/core/bahasa-en.js?v=${V}`);
const { JA } = await import(`../../docs/core/bahasa-ja.js?v=${V}`);

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  console.log(`  OK  ${nama}`);
  lulus++;
}

console.log('=== UJI AI UNIVERSAL (0 MB · Offline GGUF · Grok / Cerebras / NaraRouter / Kustom API) ===');

await uji('1. Preset Provider Universal lengkap & normalisasi Base URL (/v1 -> /v1/chat/completions & /models)', () => {
  const ids = PRESET_PROVIDER_API.map(p => p.id);
  for (const wajib of ['grok', 'cerebras', 'nararouter', 'openrouter', 'xkiro', 'groq', 'openai', 'gemini', 'deepseek', 'ollama', 'kustom']) {
    assert.ok(ids.includes(wajib), `Preset provider kurang: ${wajib}`);
  }

  assert.equal(normalisasiUrlEndpoint('https://api.x.ai/v1'), 'https://api.x.ai/v1/chat/completions');
  assert.equal(normalisasiUrlEndpoint('https://api.cerebras.ai/v1/'), 'https://api.cerebras.ai/v1/chat/completions');
  assert.equal(normalisasiUrlEndpoint('https://router.bynara.id/v1'), 'https://router.bynara.id/v1/chat/completions');
  assert.equal(normalisasiUrlEndpoint('https://my-proxy.example.com'), 'https://my-proxy.example.com/v1/chat/completions');
  const presetNara = PRESET_PROVIDER_API.find(p => p.id === 'nararouter');
  assert.equal(presetNara?.url, 'https://router.bynara.id/v1/chat/completions');
  /* 23.1 xKiro (docs.xkiro.com): base resmi https://api.xkiro.com/v1 —
     tepat satu /v1; model selalu vendor/model (polos → 404). */
  const presetXk = PRESET_PROVIDER_API.find(p => p.id === 'xkiro');
  assert.equal(presetXk?.url, 'https://api.xkiro.com/v1/chat/completions');
  assert.equal(presetXk?.nama, 'xKiro');
  assert.ok(presetXk.model.includes('/'), `model preset xKiro wajib berprefix vendor/: ${presetXk.model}`);
  assert.ok(presetXk.contohModel.every(m => m.includes('/')), 'semua contohModel xKiro wajib berprefix vendor/');
  assert.ok(presetXk.placeholderKey.startsWith('sk-xt'), `placeholderKey xKiro harus sk-xt-...: ${presetXk.placeholderKey}`);
  assert.equal(normalisasiUrlEndpoint('https://api.xkiro.com/v1'), 'https://api.xkiro.com/v1/chat/completions');
  assert.equal(normalisasiUrlEndpoint(presetXk.url), presetXk.url, 'URL preset xKiro tidak boleh dobel /v1');
  assert.equal(urlModelsDariEndpoint(presetXk.url), 'https://api.xkiro.com/v1/models');
  assert.equal(urlModelsDariEndpoint('https://api.xkiro.com/v1'), 'https://api.xkiro.com/v1/models');
  assert.equal(deteksiLabelProvider(presetXk.url, 'xkiro'), 'xKiro');
  assert.equal(urlModelsDariEndpoint('https://api.x.ai/v1'), 'https://api.x.ai/v1/models');
  assert.equal(urlModelsDariEndpoint('https://api.cerebras.ai/v1/chat/completions'), 'https://api.cerebras.ai/v1/models');

  assert.equal(adalahEndpointLokal('http://127.0.0.1:11434/v1/chat/completions'), true);
  assert.equal(adalahEndpointLokal('https://api.x.ai/v1/chat/completions'), false);
  assert.equal(modelDukungTagQwenThink('grok-3-mini'), false);
  assert.equal(modelDukungTagQwenThink('llama-3.3-70b'), false);
  assert.equal(modelDukungTagQwenThink('qwen3.5:2b'), true);
});

await uji('2. Tiga Otak (0 MB, Offline GGUF, API Key) tidak saling menimpa saat sumberLlm dipilih', () => {
  localStorage.clear();
  resetCacheLlm();

  /* Simulasikan HP Android yang punya model GGUF terpasang */
  w.Capacitor = {
    Plugins: {
      LocalLlm: {
        async getDeviceInfo() { return { platform: 'android', nativeAvailable: true }; },
      },
    },
  };

  /* 1) Mode 0 MB Instan */
  simpanSetelanLlm({
    modeRouter: 'instan',
    modelAktifFile: 'Qwen3.5-2B-Q4_K_M.gguf',
    endpointAktif: true,
    endpointUrl: 'https://api.x.ai/v1',
    endpointModel: 'grok-3-mini',
  });
  assert.equal(statusMesinLlm().jenis, 'instan');

  /* 2) Pilih API Key Grok meski GGUF terpasang -> HARUS memilih endpoint xAI Grok! */
  simpanSetelanLlm({ modeRouter: 'otomatis', sumberLlm: 'endpoint', endpointProvider: 'grok' });
  const stGrok = statusMesinLlm();
  assert.equal(stGrok.jenis, 'endpoint');
  assert.equal(stGrok.provider, 'xAI Grok');
  assert.equal(stGrok.label, 'grok-3-mini · xAI Grok');

  /* 3) Pindah kembali ke Offline GGUF */
  simpanSetelanLlm({ sumberLlm: 'native' });
  const stNative = statusMesinLlm();
  assert.equal(stNative.jenis, 'native');

  delete w.Capacitor;
});

await uji('3. Pipeline penuh ke xAI Grok: tanpa repeat_penalty, tanpa /no_think, 1 system prompt karakter penuh di indeks 0', async () => {
  localStorage.clear();
  resetCacheLlm();

  const karKustom = buatKarakter({
    nama: 'Kuro',
    tagline: 'Detektif kopi tengah malam',
    peran: 'Sahabat investigasi yang jenaka dan teliti',
    backstory: 'Tinggal di kedai kopi hujan di sudut Kyoto sejak 2021.',
    panggilanUser: 'Bos',
    gayaBicara: {
      polaKalimat: 'Ringkas, tajam, sesekali menyebut aroma espresso.',
      kataKhas: ['Menarik sekali', 'Coba kita bedah'],
      aturanWajib: ['Selalu panggil pengguna Bos.'],
      larangan: ['Jangan pernah berkata "sebagai AI".'],
      bahasaUtama: 'id',
    },
    contohDialog: [
      { id: 'u1', user: 'Pusing banget hari ini', asisten: 'Tarik napas dulu, Bos. Sambil seruput kopi, coba kita bedah satu per satu.' },
    ],
  });
  pilihKarakter(karKustom.id);

  simpanSetelanLlm({
    modeRouter: 'llm',
    sumberLlm: 'endpoint',
    endpointAktif: true,
    endpointProvider: 'grok',
    endpointUrl: 'https://api.x.ai/v1', /* Base URL sengaja tanpa /chat/completions */
    endpointModel: 'grok-3-mini',
    endpointApiKey: 'xai-test-key-123',
    endpointHeaders: '{"X-Custom-Router":"hara-test"}',
    thinkingMode: 'mati',
  });

  let reqTerkirim = null;
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    reqTerkirim = { url, headers: init.headers, body: JSON.parse(init.body) };
    /* Simulasikan respon SSE streaming dengan reasoning_content + content */
    const sse = [
      'data: {"choices":[{"delta":{"reasoning_content":"Cek persona Kuro dan panggilan Bos."}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"Menarik sekali, Bos! "}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"Mari kita bedah pelan-pelan."}}]}\n\n',
      'data: [DONE]\n\n',
    ].join('');
    const bytes = new TextEncoder().encode(sse);
    let dibaca = false;
    return {
      ok: true,
      status: 200,
      headers: { get: () => 'text/event-stream' },
      body: {
        getReader: () => ({
          read: async () => {
            if (dibaca) return { done: true, value: undefined };
            dibaca = true;
            return { done: false, value: bytes };
          },
        }),
      },
    };
  };

  try {
    /* Riwayat >= 6 pesan + Author's Note aktif untuk menguji penyatuan role: 'system' di indeks 0 */
    const riwayatPanjang = [
      { peran: 'user', teks: 'Halo Kuro 1' },
      { peran: 'assistant', teks: 'Halo Bos 1' },
      { peran: 'user', teks: 'Cerita 2' },
      { peran: 'assistant', teks: 'Siap Bos 2' },
      { peran: 'user', teks: 'Cerita 3' },
      { peran: 'assistant', teks: 'Lanjut Bos 3' },
    ];

    const res = await prosesPesanHybrid('Bantu aku susun strategi minggu ini dong', {
      riwayatPesan: riwayatPanjang,
      karakter: karakterAktif(),
      authorsNoteSesi: { aktif: true, teks: 'Pertahankan suasana hujan malam yang tenang.', kedalaman: 2 },
    });

    assert.ok(reqTerkirim, 'fetch ke Grok wajib dipanggil');
    assert.equal(reqTerkirim.url, 'https://api.x.ai/v1/chat/completions');
    assert.equal(reqTerkirim.headers.Authorization, 'Bearer xai-test-key-123');
    assert.equal(reqTerkirim.headers['X-Custom-Router'], 'hara-test');

    /* Cloud API tidak boleh menerima repeat_penalty */
    assert.equal('repeat_penalty' in reqTerkirim.body, false, 'Cloud API tidak boleh dikirim repeat_penalty');

    /* Pesan user terakhir tidak boleh dikotori /no_think */
    const msgTerakhir = reqTerkirim.body.messages.at(-1);
    assert.equal(msgTerakhir.role, 'user');
    assert.ok(!msgTerakhir.content.includes('/no_think'), 'Grok tidak boleh menerima tag /no_think');

    /* Semua pesan role: 'system' harus disatukan di indeks 0 */
    const idxSystem = reqTerkirim.body.messages.map((m, i) => (m.role === 'system' ? i : -1)).filter(i => i >= 0);
    assert.deepEqual(idxSystem, [0], 'role: system hanya boleh ada di indeks 0 untuk kompatibilitas semua provider');

    /* System prompt penuh harus membawa identitas karakter, backstory, larangan, contoh dialog, & Author's Note */
    const sys = reqTerkirim.body.messages[0].content;
    assert.ok(sys.includes('Kuro'), 'Nama karakter wajib ada di system prompt');
    assert.ok(sys.includes('kedai kopi hujan'), 'Backstory wajib ada di system prompt');
    assert.ok(sys.includes('Bos'), 'Panggilan user wajib ada di system prompt');
    assert.ok(sys.includes('suasana hujan malam'), 'Author\'s Note wajib ikut tergabung');

    /* Saat thinkingMode = 'mati', reasoning_content wajib disaring (tidak bocor ke balon thinking) */
    assert.equal(res.pemikiran, '', 'Saat thinkingMode mati, pemikiran harus kosong');
    assert.ok(res.teks.includes('Menarik sekali, Bos!'));
    assert.equal(res.sumber, 'llm');

    /* Saat thinkingMode = 'aktif', reasoning_content wajib terurai utuh */
    simpanSetelanLlm({ thinkingMode: 'aktif' });
    const resAktif = await prosesPesanHybrid('Bantu aku susun strategi minggu ini dong', {
      riwayatPesan: riwayatPanjang,
      karakter: karakterAktif(),
      authorsNoteSesi: { aktif: true, teks: 'Pertahankan suasana hujan malam yang tenang.', kedalaman: 2 },
    });
    assert.ok(resAktif.pemikiran.includes('persona Kuro'), 'Saat thinkingMode aktif, reasoning_content harus terurai');
    assert.ok(resAktif.teks.includes('Menarik sekali, Bos!'));
  } finally {
    globalThis.fetch = origFetch;
  }
});

await uji('4. Ambil Daftar Model (/v1/models) & Detail Pesan Galat HTTP untuk Cerebras / NaraRouter', async () => {
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).endsWith('/models')) {
      return {
        ok: true,
        status: 200,
        async json() {
          return { data: [{ id: 'llama-3.3-70b' }, { id: 'qwen-3-32b' }] };
        },
      };
    }
    return {
      ok: false,
      status: 401,
      async text() {
        return JSON.stringify({ error: { message: 'Invalid API key provided for NaraRouter' } });
      },
    };
  };

  try {
    const daftar = await ambilDaftarModelEndpoint({
      endpointUrl: 'https://api.cerebras.ai/v1',
      endpointApiKey: 'csk-demo',
    });
    assert.equal(daftar.ok, true);
    assert.deepEqual(daftar.models, ['llama-3.3-70b', 'qwen-3-32b']);

    const ujiErr = await ujiKoneksiEndpoint({
      endpointUrl: 'https://api.nararouter.com/v1',
      endpointModel: 'auto',
      endpointApiKey: 'bad-key',
    });
    assert.equal(ujiErr.ok, false);
    assert.ok(ujiErr.pesan.includes('Invalid API key provided for NaraRouter'));
  } finally {
    globalThis.fetch = origFetch;
  }
});

await uji('5. UI Layar Mesin AI: Preset 1-ketuk, anti-reset URL saat Fetch/Pilih Chip/Test, & i18n EN/JA', async () => {
  const wrap = document.createElement('div');
  wrap.innerHTML = renderMesinLlm();
  document.body.appendChild(wrap);
  pasangEventMesinLlm();

  /* Klik tab koneksi API */
  wrap.querySelector('[data-mesin-tab="koneksi"]')?.click();
  assert.ok(wrap.querySelector('[data-llm-provider="grok"]'));
  assert.ok(wrap.querySelector('[data-llm-provider="cerebras"]'));
  assert.ok(wrap.querySelector('[data-llm-provider="nararouter"]'));
  assert.ok(wrap.querySelector('#as-llm-ambil-model'));
  assert.ok(wrap.querySelector('[data-llm-sumber="endpoint"]'));

  /* Klik preset NaraRouter -> URL resmi router.bynara.id */
  wrap.querySelector('[data-llm-provider="nararouter"]')?.click();
  assert.equal(
    wrap.querySelector('#as-llm-endpoint-form [name="endpointUrl"]')?.value,
    'https://router.bynara.id/v1/chat/completions'
  );

  /* Regresi screenshot: ketik URL kustom + API Key tanpa klik Save -> Fetch Model -> pilih chip -> Test Connection */
  const urlInp = wrap.querySelector('#as-llm-endpoint-form [name="endpointUrl"]');
  const keyInp = wrap.querySelector('#as-llm-endpoint-form [name="endpointApiKey"]');
  urlInp.value = 'https://custom-gateway.bynara.id/v1';
  keyInp.value = 'sk-nry-rahasia-999';

  const origFetch = globalThis.fetch;
  let urlTestTerkirim = '';
  globalThis.fetch = async (u) => {
    if (String(u).endsWith('/models')) {
      return { ok: true, status: 200, async json() { return { data: [{ id: 'glm-5.3-flash' }, { id: 'claude-sonnet-5' }] }; } };
    }
    if (new URL(u).hostname === 'api.open-meteo.com') return { ok: false, status: 503 };
    urlTestTerkirim = String(u);
    return { ok: true, status: 200, async json() { return { choices: [{ message: { content: 'OK' } }] }; } };
  };
  try {
    wrap.querySelector('#as-llm-ambil-model')?.click();
    await new Promise(r => setTimeout(r, 20));
    /* URL & API key yang diketik user TIDAK boleh ke-reset setelah Fetch Models */
    assert.equal(wrap.querySelector('#as-llm-endpoint-form [name="endpointUrl"]')?.value, 'https://custom-gateway.bynara.id/v1');
    assert.equal(wrap.querySelector('#as-llm-endpoint-form [name="endpointApiKey"]')?.value, 'sk-nry-rahasia-999');

    /* Klik chip model -> URL & API key tetap utuh */
    wrap.querySelector('[data-llm-pilih-model="glm-5.3-flash"]')?.click();
    assert.equal(wrap.querySelector('#as-llm-endpoint-form [name="endpointModel"]')?.value, 'glm-5.3-flash');
    assert.equal(wrap.querySelector('#as-llm-endpoint-form [name="endpointUrl"]')?.value, 'https://custom-gateway.bynara.id/v1');

    /* Klik Test Connection -> mengirim ke URL yang diketik user */
    wrap.querySelector('#as-llm-uji')?.click();
    await new Promise(r => setTimeout(r, 20));
    assert.equal(urlTestTerkirim, 'https://custom-gateway.bynara.id/v1/chat/completions');
  } finally {
    globalThis.fetch = origFetch;
  }

  wrap.remove();

  for (const k of [
    'API Key / Endpoint',
    'Sumber Otak LLM',
    'API Key Universal (OpenAI-Compatible)',
    'Ambil Model',
    'Opsi Lanjutan: Header Tambahan (JSON)',
    'Cari dari {n} model…',
    'Tidak ada model yang cocok.',
    'Mesin AI & API',
    'Profil Koneksi Tersimpan ({n})',
    'Foto Profil AI & Latar Chat (Foto / GIF)',
  ]) {
    assert.ok(EN[k], `EN kurang: ${k}`);
    assert.ok(JA[k], `JA kurang: ${k}`);
  }
});

await uji('8. Tahap 0 — Thinking Mode Mati pada model cloud (glm-5.3-flash-free) + Auto-Retry 400 + Uji Koneksi Reasoning', async () => {
  const {
    simpanSetelanLlm, jalankanInferensiLlm, ujiKoneksiEndpoint,
  } = await import('../../docs/asisten/mesin-llm.js');

  simpanSetelanLlm({
    endpointAktif: true,
    sumberLlm: 'endpoint',
    endpointProvider: 'nararouter',
    endpointUrl: 'https://router.bynara.id/v1/chat/completions',
    endpointModel: 'glm-5.3-flash-free',
    endpointApiKey: 'sk-nry-test',
    thinkingMode: 'mati',
  });

  const origFetch = globalThis.fetch;
  const bodies = [];
  let panggilan = 0;
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    bodies.push(body);
    panggilan += 1;
    /* Panggilan pertama simulasi provider menolak enable_thinking dengan HTTP 400 -> auto-retry */
    if (panggilan === 1 && body.enable_thinking === false) {
      return {
        ok: false,
        status: 400,
        async text() { return '{"error":{"message":"unknown parameter enable_thinking"}}'; },
      };
    }
    return {
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      async json() {
        return {
          choices: [{
            message: {
              reasoning_content: 'Pikiran rahasia model GLM yang seharusnya tidak tampil',
              content: '<think>Internal thought lagi</think>Halo, langsung ke jawaban bersih!',
            },
          }],
        };
      },
    };
  };

  try {
    const res = await jalankanInferensiLlm({
      pesan: [
        { role: 'system', content: 'Asisten singkat.' },
        { role: 'user', content: 'Halo' },
      ],
      disableThinking: true,
    });
    assert.equal(bodies.length, 2, 'Harus auto-retry saat provider menolak enable_thinking');
    assert.equal(bodies[0].enable_thinking, false, 'Percobaan awal wajib kirim enable_thinking: false');
    assert.equal(bodies[1].enable_thinking, undefined, 'Retry wajib melepas enable_thinking');
    assert.equal(res.ok, true);
    assert.ok(!res.teks.includes('<think>'), 'Tag <think> wajib disaring saat disableThinking=true');
    assert.ok(!res.teks.includes('Pikiran rahasia'), 'reasoning_content tidak boleh bocor saat disableThinking=true');
    assert.ok(res.teks.includes('langsung ke jawaban bersih!'));

    /* Uji koneksi saat model hanya membalas reasoning_content */
    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      async json() {
        return { choices: [{ message: { content: '', reasoning_content: 'OK siap' } }] };
      },
    });
    const ujiRes = await ujiKoneksiEndpoint();
    assert.equal(ujiRes.ok, true);
    assert.ok(ujiRes.balasan.includes('OK'));
  } finally {
    globalThis.fetch = origFetch;
  }
});

await uji('9. Tahap 0 — CRUD Profil Koneksi Cloud Tersimpan (Save / Load / Delete) & Setelan Background Chat', async () => {
  const {
    simpanProfilKoneksi, daftarProfilKoneksi, muatProfilKoneksi, hapusProfilKoneksi, ambilSetelanLlm,
  } = await import('../../docs/asisten/mesin-llm.js');
  const {
    PRESET_BG_CHAT, ambilSetelanBgChat, simpanSetelanBgChat,
  } = await import('../../docs/asisten/media-chat.js');

  const p1 = simpanProfilKoneksi({
    nama: 'Nara GLM',
    provider: 'nararouter',
    url: 'https://router.bynara.id/v1/chat/completions',
    model: 'glm-5.3-flash-free',
    apiKey: 'sk-nry-1',
  });
  const p2 = simpanProfilKoneksi({
    nama: 'Cerebras Qwen',
    provider: 'cerebras',
    url: 'https://api.cerebras.ai/v1/chat/completions',
    model: 'qwen-3-32b',
    apiKey: 'csk-2',
  });
  assert.ok(daftarProfilKoneksi().length >= 2);
  const loaded = muatProfilKoneksi(p1.id);
  assert.equal(loaded.model, 'glm-5.3-flash-free');
  assert.equal(ambilSetelanLlm().endpointApiKey, 'sk-nry-1');
  hapusProfilKoneksi(p2.id);
  assert.ok(!daftarProfilKoneksi().some(x => x.id === p2.id));

  assert.ok(PRESET_BG_CHAT.length >= 5);
  const bg = simpanSetelanBgChat({ mode: 'preset', presetId: 'aurora', blur: 8, gelap: 40, gelembungKaca: true });
  assert.equal(bg.presetId, 'aurora');
  assert.equal(ambilSetelanBgChat().blur, 8);
  assert.equal(ambilSetelanBgChat().gelap, 40);
});

await uji('10. Tahap 23.1 — Provider xKiro terpasang benar: setelan, label & katalog /v1/models', async () => {
  localStorage.clear();
  resetCacheLlm();
  const presetXk = PRESET_PROVIDER_API.find(p => p.id === 'xkiro');
  assert.ok(presetXk, 'preset xkiro harus terdaftar');

  /* Tiru persis jalur klik preset di UI (patch endpointProvider+Url+Model). */
  simpanSetelanLlm({
    modeRouter: 'otomatis', sumberLlm: 'endpoint', endpointAktif: true,
    endpointProvider: presetXk.id, endpointUrl: presetXk.url, endpointModel: presetXk.model,
    endpointApiKey: 'sk-xt-demo',
  });
  const st = statusMesinLlm();
  assert.equal(st.jenis, 'endpoint');
  assert.equal(st.provider, 'xKiro');
  assert.ok(st.label.includes(presetXk.model), `label harus memuat model preset: ${st.label}`);

  /* Katalog model: URL persis https://api.xkiro.com/v1/models dari dua
     bentuk endpoint (penuh & base /v1), header Bearer, id vendor/model utuh. */
  const origFetch = globalThis.fetch;
  const diminta = [];
  globalThis.fetch = async (url, init) => {
    diminta.push({ url: String(url), auth: init?.headers?.Authorization || init?.headers?.authorization || '' });
    return {
      ok: true,
      status: 200,
      async json() {
        return { object: 'list', data: [
          { id: 'qwen/qwen3.8-max:free', owned_by: 'qwen' },
          { id: 'openai/gpt-6-luna', owned_by: 'openai' },
        ] };
      },
    };
  };
  try {
    const dariPenuh = await ambilDaftarModelEndpoint({ endpointUrl: presetXk.url, endpointApiKey: 'sk-xt-demo' });
    assert.equal(dariPenuh.ok, true);
    assert.deepEqual(dariPenuh.models, ['qwen/qwen3.8-max:free', 'openai/gpt-6-luna']);
    const dariBase = await ambilDaftarModelEndpoint({ endpointUrl: 'https://api.xkiro.com/v1', endpointApiKey: 'sk-xt-demo' });
    assert.equal(dariBase.ok, true);
    assert.equal(diminta.length, 2);
    assert.ok(diminta.every(d => d.url === 'https://api.xkiro.com/v1/models'), JSON.stringify(diminta));
    assert.ok(diminta.every(d => d.auth === 'Bearer sk-xt-demo'), JSON.stringify(diminta));
  } finally {
    globalThis.fetch = origFetch;
  }
});

console.log(`\nSemua ${lulus} uji AI Universal LULUS 100%.`);
process.exit(0);
