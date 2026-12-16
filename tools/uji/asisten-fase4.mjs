/* Pengujian menyeluruh Asisten Karakter Hara — Fase 4:
   Mesin Offline Native Qwen3.5 2B (Android llama.cpp) & Hybrid Router + JSON Tool Calling */

import { JSDOM } from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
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
w.URL.createObjectURL = () => 'blob:llm/1';
w.URL.revokeObjectURL = () => {};
globalThis.URL = w.URL;

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)[1];
await import(`../../docs/app.js?v=${V}`);

const router = await import(`../../docs/core/router.js?v=${V}`);
const { go } = router;
const { state } = await import(`../../docs/core/store.js?v=${V}`);
const { EN } = await import(`../../docs/core/bahasa-en.js?v=${V}`);
const { JA } = await import(`../../docs/core/bahasa-ja.js?v=${V}`);
const { batasKonteksAktif } = await import(`../../docs/asisten/konteks.js?v=${V}`);

const {
  PRESET_MODEL_LLM, ambilSetelanLlm, simpanSetelanLlm, resetCacheLlm,
  rekomendasiModelUntukRam, validasiHeaderGguf, siapkanPesanDenganThinking,
  pisahThinking, deteksiPerangkatLlm, muatModelLokal, lepasModelLokal,
  statusMesinLlm, ujiKoneksiEndpoint,
} = await import(`../../docs/asisten/mesin-llm.js?v=${V}`);

const {
  putuskanRuteOtak, uraiToolCallsLlm, susunInstruksiToolCalling,
  prosesPesanHybrid, hentikanGenerasiAktif,
} = await import(`../../docs/asisten/router-otak.js?v=${V}`);

const { kirimPesanPengguna } = await import(`../../docs/asisten/layar.js?v=${V}`);

let lolos = 0;
let gagal = 0;

async function uji(nama, fn) {
  try {
    await fn();
    console.log(`  OK  ${nama}`);
    lolos++;
  } catch (e) {
    console.error(`  FAIL ${nama}:`, e?.stack || e);
    gagal++;
  }
}

console.log('=== UJI ASISTEN HARA FASE 4 (Mesin Offline Native Qwen3.5 2B & Hybrid Router) ===');

await uji('1. Audit Native Android: LocalLlmPlugin.java, hara_llama_jni.cpp, CMakeLists, MainActivity, Gradle, & CI', () => {
  const javaSrc = fs.readFileSync('android/app/src/main/java/id/hara/app/LocalLlmPlugin.java', 'utf8');
  const cppSrc = fs.readFileSync('android/app/src/main/cpp/hara_llama_jni.cpp', 'utf8');
  const cmakeSrc = fs.readFileSync('android/app/src/main/cpp/CMakeLists.txt', 'utf8');
  const mainAct = fs.readFileSync('android/app/src/main/java/id/hara/app/MainActivity.java', 'utf8');
  const gradleSrc = fs.readFileSync('android/app/build.gradle', 'utf8');
  const ciSrc = fs.readFileSync('android/scripts/ci-build.sh', 'utf8');

  assert.ok(mainAct.includes('registerPlugin(LocalLlmPlugin.class)'), 'LocalLlmPlugin harus terdaftar di MainActivity');
  assert.ok(javaSrc.includes('@CapacitorPlugin(name = "LocalLlm")'));
  assert.ok(javaSrc.includes('Range", "bytes="'), 'Unduhan GGUF harus mendukung HTTP Range Resume');
  assert.ok(javaSrc.includes('ACTION_OPEN_DOCUMENT'), 'Impor .gguf lokal via Android SAF harus ada');
  assert.ok(javaSrc.includes('ComponentCallbacks2'), 'Auto-unload saat memori rendah OS harus terpasang');
  assert.ok(javaSrc.includes('notifyListeners("llmToken"'), 'Streaming token real-time ke WebView harus ada');

  assert.ok(cppSrc.includes('Java_id_hara_app_LocalLlmPlugin_nativeLoadModel'));
  assert.ok(cppSrc.includes('Java_id_hara_app_LocalLlmPlugin_nativeGenerate'));
  assert.ok(cppSrc.includes('abort_callback_fn'), 'Pembatalan instan llama_decode harus ada');
  assert.ok(cppSrc.includes('utf8_complete_prefix_len'), 'Streaming UTF-8 multi-byte aman harus ada');
  assert.ok(cppSrc.includes('llama_sampler_init_penalties'), 'Repetition penalty sampler harus terpasang');

  assert.ok(cmakeSrc.includes('add_library(hara_llama SHARED'));
  assert.ok(gradleSrc.includes('src/main/cpp/llama.cpp/CMakeLists.txt'));
  assert.ok(ciSrc.includes('ggml-org/llama.cpp.git') && ciSrc.includes('v1.1.1'));
});

await uji('2. Preset Model (Gemma 3 1B, Qwen3.5 2B, Qwen3.5 4B), rekomendasi RAM, & validasi GGUF', () => {
  assert.equal(PRESET_MODEL_LLM.length, 3);
  assert.deepEqual(PRESET_MODEL_LLM.map(p => p.id), ['gemma3-1b', 'qwen35-2b', 'qwen35-4b']);
  assert.equal(rekomendasiModelUntukRam(4), 'gemma3-1b');
  assert.equal(rekomendasiModelUntukRam(8), 'qwen35-2b');
  assert.equal(rekomendasiModelUntukRam(12), 'qwen35-4b');

  assert.equal(validasiHeaderGguf(new Uint8Array([0x47, 0x47, 0x55, 0x46, 0x03])), true);
  assert.equal(validasiHeaderGguf(new Uint8Array([0x50, 0x4b, 0x03, 0x04])), false);
});

await uji('3. Parameter Inferensi, Thinking Mode, & Sinkronisasi ke Context Budget Manager', () => {
  localStorage.clear();
  resetCacheLlm();
  const s = simpanSetelanLlm({
    temperature: 0.55,
    topP: 0.85,
    repeatPenalty: 1.18,
    maxTokens: 768,
    nCtx: 8192,
    thinkingMode: 'mati',
  });
  assert.equal(s.temperature, 0.55);
  assert.equal(s.nCtx, 8192);
  assert.equal(batasKonteksAktif(), 8192, 'Context Budget Manager Fase 3 harus ikut tersinkron ke 8192');

  const pMati = siapkanPesanDenganThinking([{ role: 'user', content: 'Halo' }], 'mati');
  assert.ok(pMati[0].content.includes('/no_think'));
  const pAktif = siapkanPesanDenganThinking([{ role: 'user', content: 'Hitung' }], 'aktif');
  assert.ok(pAktif[0].content.includes('/think'));

  const split = pisahThinking('<think>Langkah 1: cek fakta.\nLangkah 2: simpulkan.</think>Ini jawaban akhirnya.');
  assert.equal(split.pemikiran, 'Langkah 1: cek fakta.\nLangkah 2: simpulkan.');
  assert.equal(split.jawaban, 'Ini jawaban akhirnya.');
  assert.equal(split.sedangBerpikir, false);

  const streamMid = pisahThinking('<think>Sedang menganalisis...');
  assert.equal(streamMid.sedangBerpikir, true);
  assert.equal(streamMid.pemikiran, 'Sedang menganalisis...');
});

await uji('4. Native Plugin Mock (Android llama.cpp): Streaming token real-time, Hybrid Router, & Stop', async () => {
  localStorage.clear();
  resetCacheLlm();
  const listeners = new Map();
  let stopDipanggil = false;
  let loadedFile = '';

  w.Capacitor = {
    Plugins: {
      LocalLlm: {
        async getDeviceInfo() {
          return {
            platform: 'android',
            nativeAvailable: true,
            abi: 'arm64-v8a',
            cpuCores: 8,
            totalRamGb: 8.0,
            recommendedModelId: 'qwen35-2b',
            loadedModelFile: loadedFile,
            loaded: !!loadedFile,
          };
        },
        async listInstalledModels() {
          return {
            models: [{
              fileName: 'Qwen3.5-2B-Q4_K_M.gguf',
              sizeBytes: 1410000000,
              partial: false,
              validGguf: true,
              loaded: loadedFile === 'Qwen3.5-2B-Q4_K_M.gguf',
            }],
          };
        },
        async loadModel({ fileName }) {
          loadedFile = fileName;
          return { ok: true, fileName };
        },
        async unloadModel() {
          loadedFile = '';
          return { ok: true };
        },
        async stopGeneration() {
          stopDipanggil = true;
          return { ok: true };
        },
        async addListener(evName, cb) {
          if (!listeners.has(evName)) listeners.set(evName, new Set());
          listeners.get(evName).add(cb);
          return { remove: async () => listeners.get(evName)?.delete(cb) };
        },
        async generate({ requestId }) {
          const chunks = ['<think>Menyusun ide singkat.</think>', 'Halo! ', 'Ini balasan dari ', '**Qwen3.5 2B lokal**.'];
          for (const ch of chunks) {
            for (const cb of (listeners.get('llmToken') || [])) {
              cb({ requestId, token: ch, done: false });
            }
          }
          return { ok: true, requestId, text: chunks.join(''), tokensPerSec: 11.4 };
        },
      },
    },
  };

  const dev = await deteksiPerangkatLlm();
  assert.equal(dev.nativeTersedia, true);
  assert.equal(dev.rekomendasiId, 'qwen35-2b');

  const m = await muatModelLokal('Qwen3.5-2B-Q4_K_M.gguf');
  assert.equal(m.ok, true);
  assert.equal(statusMesinLlm().jenis, 'native');
  assert.ok(statusMesinLlm().label.includes('Qwen3.5 2B'));

  /* Hybrid Router: aksi jelas → instan; chat bebas & perintah berantai → llm */
  assert.equal(putuskanRuteOtak('mode gelap').rute, 'instan');
  assert.equal(putuskanRuteOtak('Ingat bahwa aku suka teh hangat').rute, 'instan');
  assert.equal(putuskanRuteOtak('Tolong jelaskan filosofi desain minimalis dalam arsitektur').rute, 'llm');
  assert.equal(putuskanRuteOtak('Buat catatan Ide lalu buka kalender').rute, 'llm');

  const streamEvents = [];
  const res = await prosesPesanHybrid('Jelaskan filosofi desain minimalis', {
    onStream: ev => streamEvents.push(ev),
  });
  assert.equal(res.sumber, 'llm');
  assert.equal(res.pemikiran, 'Menyusun ide singkat.');
  assert.ok(res.teks.includes('Qwen3.5 2B lokal'));
  assert.equal(res.tokensPerSec, 11.4);
  assert.ok(streamEvents.length >= 2);

  hentikanGenerasiAktif();
  assert.equal(stopDipanggil, true);
  await lepasModelLokal();
  delete w.Capacitor;
});

await uji('5. JSON Tool Calling berantai oleh LLM + Proteksi Konfirmasi 1-Ketuk Aksi Destruktif', async () => {
  const instruksi = susunInstruksiToolCalling();
  assert.ok(instruksi.includes('catatan_buat') && instruksi.includes('<tool_call>'));

  const parsed = uraiToolCallsLlm(
    'Baik, kubuatkan catatannya sekarang!\n<tool_call>{"tool":"catatan_buat","args":{"judul":"Rencana Rilis","isi":"Cek APK & uji regresi"}}</tool_call>'
  );
  assert.equal(parsed.calls.length, 1);
  assert.equal(parsed.calls[0].tool, 'catatan_buat');
  assert.equal(parsed.teksBersih, 'Baik, kubuatkan catatannya sekarang!');

  /* Uji eksekusi end-to-end lewat Slot OpenAI-Compatible SSE Streaming */
  localStorage.clear();
  resetCacheLlm();
  state.notes = [];
  simpanSetelanLlm({
    modeRouter: 'llm', // Uji SSE tanpa pintasan otak instan.
    thinkingMode: 'aktif',
    endpointAktif: true,
    endpointUrl: 'http://127.0.0.1:11434/v1/chat/completions',
    endpointModel: 'qwen3.5:2b',
  });

  const origFetch = globalThis.fetch;
  try {
    /* Putaran 1: SSE streaming dengan tool_call non-destruktif (catatan_buat) */
    globalThis.fetch = async () => {
      const sse = [
        'data: {"choices":[{"delta":{"content":"<think>Pengguna minta buat catatan.</think>"}}]}\n\n',
        'data: {"choices":[{"delta":{"content":"Siap! <tool_call>{\\"tool\\":\\"catatan_buat\\",\\"args\\":{\\"judul\\":\\"Catatan LLM\\",\\"isi\\":\\"Dibuat lewat Tool Calling Fase 4\\"}}</tool_call>"}}]}\n\n',
        'data: [DONE]\n\n',
      ].join('');
      const bytes = new TextEncoder().encode(sse);
      let terkirim = false;
      return {
        ok: true,
        status: 200,
        headers: { get: () => 'text/event-stream' },
        body: {
          getReader() {
            return {
              async read() {
                if (terkirim) return { done: true, value: undefined };
                terkirim = true;
                return { done: false, value: bytes };
              },
            };
          },
        },
      };
    };

    const resBuat = await prosesPesanHybrid('Tolong buatkan catatan ide untuk proyek baruku');
    assert.equal(resBuat.sumber, 'aksi');
    assert.equal(resBuat.pemikiran, 'Pengguna minta buat catatan.');
    assert.ok(state.notes.some(n => n.title === 'Catatan LLM'), 'Tool catatan_buat harus benar-benar membuat catatan');

    /* Putaran 2: LLM memanggil tool destruktif (catatan_hapus) -> WAJIB butuh konfirmasi 1-ketuk! */
    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      async json() {
        return {
          choices: [{
            message: {
              content: '<tool_call>{"tool":"catatan_hapus","args":{"kueri":"Catatan LLM"}}</tool_call>',
            },
          }],
        };
      },
    });

    const resHapus = await prosesPesanHybrid('Tolong rapikan dan hapus catatan proyek lamaku itu');
    assert.ok(resHapus.konfirmasi && resHapus.konfirmasi.status === 'menunggu', 'Aksi destruktif dari LLM WAJIB menunggu konfirmasi 1-ketuk');
    assert.ok(state.notes.some(n => n.title === 'Catatan LLM' && !n.trashed), 'Catatan tidak boleh terhapus sebelum konfirmasi');

    /* Uji Koneksi endpoint */
    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      async json() { return { choices: [{ message: { content: 'OK' } }] }; },
    });
    const ujiK = await ujiKoneksiEndpoint();
    assert.equal(ujiK.ok, true);
    assert.equal(ujiK.balasan, 'OK');

    /* Fallback mulus ke Otak Instan saat endpoint gagal */
    globalThis.fetch = async () => { throw new Error('ECONNREFUSED'); };
    const resFb = await prosesPesanHybrid('Siapa kamu?');
    assert.ok(resFb.teks && resFb.teks.length > 10, 'Fallback ke Otak Instan harus tetap menjawab');
  } finally {
    globalThis.fetch = origFetch;
  }
});

await uji('6. UI JSDOM: Layar Opsional asisten-mesin, Accordion <think> di Chat, & Anti-XSS', async () => {
  localStorage.clear();
  resetCacheLlm();
  simpanSetelanLlm({
    endpointAktif: true,
    endpointUrl: 'http://127.0.0.1:11434/v1/chat/completions',
    endpointModel: 'qwen3.5:2b',
  });

  go('asisten');
  assert.equal(router.cur, 'asisten');
  assert.ok(document.querySelector('.as-status').textContent.includes('qwen3.5:2b'));

  /* Buka Sheet Karakter & Privasi -> navigasi ke Mesin AI Offline */
  document.querySelector('[data-as="buka-setelan"]').click();
  const btnMesin = document.querySelector('[data-as="buka-mesin"]');
  assert.ok(btnMesin, 'Kartu opsional Mesin AI Offline harus ada di menu Karakter & Privasi');
  btnMesin.click();
  assert.equal(router.cur, 'asisten-mesin');

  for (const tabId of ['model', 'parameter', 'koneksi']) {
    const tb = document.querySelector(`[data-mesin-tab="${tabId}"]`);
    assert.ok(tb, `Tab ${tabId} harus ada di asisten-mesin`);
    tb.click();
    assert.equal(tb.getAttribute('aria-selected'), 'true');
  }

  /* Ubah mode router di Tab Parameter */
  document.querySelector('[data-mesin-tab="parameter"]').click();
  document.querySelector('[data-llm-think="aktif"]').click();
  assert.equal(ambilSetelanLlm().thinkingMode, 'aktif');

  /* Kembali ke Chat & uji render <details class="as-think-box"> + Anti-XSS */
  document.getElementById('as-mesin-kembali').click();
  assert.equal(router.cur, 'asisten');

  const origFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      async json() {
        return {
          choices: [{
            message: {
              content: '<think>Cek keamanan <script>alert(1)</script></think>Jawaban bersih <img src=x onerror=alert(1)>',
            },
          }],
        };
      },
    });
    await kirimPesanPengguna('Ceritakan singkat tentang keamanan lokal');
    assert.ok(document.querySelector('.as-think-box'), 'Accordion Proses Berpikir harus tampil di chat');
    assert.equal(document.querySelectorAll('#as-feed script, #as-feed img[onerror]').length, 0, 'XSS pada <think> & jawaban harus diblokir');
  } finally {
    globalThis.fetch = origFetch;
  }
});

await uji('7. Paritas penuh kamus i18n EN & JA untuk seluruh kunci Fase 4', () => {
  const wajib = [
    'Mesin AI Offline', 'Preset Model Offline (GGUF)', 'Impor .gguf Lokal',
    'Mode Hybrid Router', 'Thinking Mode (Qwen3.5)', 'Jendela Konteks (Context Window)',
    'Slot Ollama Lokal / OpenAI-Compatible', 'Proses Berpikir', 'Hentikan generasi', 'LLM Lokal',
  ];
  for (const k of wajib) {
    assert.ok(k in EN && EN[k], `Kunci EN hilang: ${k}`);
    assert.ok(k in JA && JA[k], `Kunci JA hilang: ${k}`);
  }
});

console.log(`\nSelesai: ${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exit(1);
