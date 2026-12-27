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
globalThis.requestAnimationFrame = w.requestAnimationFrame.bind(w);
globalThis.self = w;
globalThis.indexedDB = w.indexedDB;
globalThis.addEventListener = w.addEventListener.bind(w);
Object.defineProperty(globalThis, 'navigator', { value: w.navigator, configurable: true });
w.URL.createObjectURL = () => 'blob:f5/1';
w.URL.revokeObjectURL = () => {};
globalThis.URL = w.URL;

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)[1];
await import(`../../docs/app.js?v=${V}`);

const { state } = await import(`../../docs/core/store.js?v=${V}`);
const { statusMesinLlm, simpanSetelanLlm, muatModelLokal } = await import(`../../docs/asisten/mesin-llm.js?v=${V}`);
const { prosesPesanHybrid: tanya, susunInstruksiToolCalling } = await import(`../../docs/asisten/router-otak.js?v=${V}`);
const {
  jalankanTool, daftarSkemaTools, daftarToolsOpenAi, adalahToolObservasi,
  validasiDanPerbaikiArgumenTool,
} = await import(`../../docs/asisten/tools.js?v=${V}`);
const { kosongkanIndeks } = await import(`../../docs/asisten/indeks-pengetahuan.js?v=${V}`);
const K = await import(`../../docs/asisten/klarifikasi.js?v=${V}`);

const para = (id, content) => ({ id, type: 'paragraph', content });
const reset = notes => { state.notes = notes; kosongkanIndeks(); K.bersihkanKlarifikasi(); };
function vaultDasar() {
  return [
    { id: 'satu', title: 'Satu', blocks: [
      para('s1', 'Relasi: Nama Budi ↔ Nama Eki'),
      para('s2', 'Relasi: Nama Aki ↔ Nama Cici'),
    ] },
    { id: 'tiga', title: 'Tiga', blocks: [
      para('t1', 'Relasi: Nama Budi ↔ Nama Fajar'),
      para('t2', 'Relasi: Nama Aki -> Nama Cici'),
    ] },
    { id: 'empat', title: 'Empat', blocks: [
      para('e1', 'Relasi: Nama Eki ↔ Nama Hana'),
      para('e2', 'Relasi: Nama Rafa ↔ Nama Sari'),
      para('e3', 'Relasi: Nama Sari ↔ Nama Tono'),
    ] },
    { id: 'lima', title: 'Lima', blocks: [
      para('l1', 'Relasi: Nama Umi ↔ Nama Vera'),
    ] },
  ];
}
let jaringan = 0, inferensi = 0;
w.fetch = globalThis.fetch = async () => { jaringan++; throw Error('Offline'); };
w.Capacitor = { Plugins: { LocalLlm: {
  async getDeviceInfo() { return { nativeAvailable: true }; },
  async generate() { inferensi++; throw Error('Tidak boleh dipanggil'); },
} } };

/* 1 — Paparan skema: ketiga alat relasi terdaftar sebagai observasi dan
    ditemukan router skema endpoint maupun instruksi teks GGUF native. */
reset(vaultDasar());
const skemaIds = daftarSkemaTools().map(s => s.id);
for (const id of ['catatan_relasi', 'catatan_jalur_relasi', 'catatan_konflik_relasi']) {
  assert.ok(skemaIds.includes(id), 'skema: ' + id);
  assert.equal(adalahToolObservasi(id), true, 'observasi: ' + id);
}
assert.equal(adalahToolObservasi('catatan_cari'), true);
assert.ok(validasiDanPerbaikiArgumenTool('catatan_relasi', { entitas: 'Nama Budi' }).ok);
assert.equal(validasiDanPerbaikiArgumenTool('catatan_relasi', {}).ok, false);
const skemaEndpoint = daftarToolsOpenAi({ pesan: 'Cari relasi Nama Budi', maks: 30 })
  .map(x => x.function?.name);
for (const id of ['catatan_relasi', 'catatan_jalur_relasi', 'catatan_konflik_relasi']) {
  assert.ok(skemaEndpoint.includes(id), 'endpoint schema: ' + id);
}
const instruksiNative = susunInstruksiToolCalling({ pesan: 'Cari relasi Nama Budi' });
for (const id of ['catatan_relasi', 'catatan_jalur_relasi', 'catatan_konflik_relasi']) {
  assert.ok(instruksiNative.includes(id), 'instruksi native: ' + id);
}

/* 2 — Paritas alat ↔ chat: teks bukti identik persis (inti bersama
    jalankanKueriRelasi), untuk tetangga, multi-hop, jalur, tak-ditemukan,
    dan konflik. */
reset(vaultDasar());
const alatTetangga = await jalankanTool('catatan_relasi', { entitas: 'Nama Budi', di_catatan: 'Satu' });
const chatTetangga = await tanya('Cari relasi Nama Budi di catatan "Satu"');
assert.equal(alatTetangga.ok, true);
assert.equal(alatTetangga.teks, chatTetangga.teks);
assert.match(alatTetangga.teks, /Budi ↔ Eki/);
assert.ok(alatTetangga.aksi.some(a => a.jenis === 'lokasi-catatan' && a.target === 'satu' && a.sub === 's1'), 'aksi sumber menunjuk blok asal');

const alatHop = await jalankanTool('catatan_relasi', { entitas: 'Nama Rafa', di_catatan: 'Empat', langkah: 2 });
const chatHop = await tanya('Cari relasi Nama Rafa di catatan "Empat" sampai 2 langkah');
assert.equal(alatHop.teks, chatHop.teks);
assert.match(alatHop.teks, /Sari/);
assert.match(alatHop.teks, /Tono/);

const alatJalur = await jalankanTool('catatan_jalur_relasi', { dari: 'Nama Umi', ke: 'Nama Vera' });
const chatJalur = await tanya('Jalur relasi "Nama Umi" ke "Nama Vera"');
assert.equal(alatJalur.ok, true);
assert.equal(alatJalur.teks, chatJalur.teks);
assert.match(alatJalur.teks, /Umi/);

const alatTakAda = await jalankanTool('catatan_jalur_relasi', { dari: 'Nama Umi', ke: 'Nama Rafa' });
const chatTakAda = await tanya('Jalur relasi "Nama Umi" ke "Nama Rafa"');
assert.equal(alatTakAda.teks, chatTakAda.teks);
assert.match(alatTakAda.teks, /Tidak ditemukan/);

const alatKonflik = await jalankanTool('catatan_konflik_relasi', {});
const chatKonflik = await tanya('Cari konflik relasi');
assert.equal(alatKonflik.ok, true);
assert.equal(alatKonflik.teks, chatKonflik.teks);
assert.match(alatKonflik.teks, /Aki ↔ Cici/);
assert.match(alatKonflik.teks, /Aki -> Cici/);

const alatKonflikSatu = await jalankanTool('catatan_konflik_relasi', { di_catatan: 'Satu' });
const chatKonflikSatu = await tanya('Cari konflik relasi di catatan "Satu"');
assert.equal(alatKonflikSatu.teks, chatKonflikSatu.teks);

/* 3 — Argumen tidak valid ditolak parser yang sama; tidak ada karangan. */
assert.equal((await jalankanTool('catatan_relasi', {})).ok, false);
assert.equal((await jalankanTool('catatan_relasi', { entitas: 'https://example.com/a b' })).ok, false);
assert.equal((await jalankanTool('catatan_relasi', { entitas: 'pixiv bukan-angka' })).ok, false);
assert.equal((await jalankanTool('catatan_jalur_relasi', { dari: 'Nama Umi' })).ok, false);
assert.equal((await jalankanTool('catatan_jalur_relasi', { dari: 'Nama Umi', ke: 'Nama Umi', jenis: undefined })).ok, true);

/* 4 — Catatan terkunci tidak pernah muncul lewat alat maupun jalur alat. */
reset([
  ...vaultDasar(),
  { id: 'rahasia', title: 'Rahasia', locked: true, blocks: [para('r1', 'Relasi: Nama Budi ↔ Nama Siluman')] },
]);
const alatTerkunci = await jalankanTool('catatan_relasi', { entitas: 'Nama Budi', di_catatan: 'Satu' });
assert.doesNotMatch(alatTerkunci.teks, /Siluman/);
const alatKonflik2 = await jalankanTool('catatan_konflik_relasi', {});
assert.doesNotMatch(alatKonflik2.teks, /Rahasia/);

/* 5 — Klarifikasi dari alat diteruskan utuh: pending RAM aktif dengan
    pesanAsal sintetis, dan jawaban chat menjalankan ulang kueri asli. */
reset(vaultDasar());
const alatAmbigu = await jalankanTool('catatan_relasi', { entitas: 'Nama Budi' });
assert.equal(alatAmbigu.ok, true);
assert.match(alatAmbigu.teks, /muncul di 2 catatan/);
assert.match(alatAmbigu.teks, /jangan memilihkan jawaban/);
const pending = K.ambilKlarifikasiAktif();
assert.ok(pending, 'pending klarifikasi harus aktif setelah alat ambigu');
assert.equal(pending.pesanAsal, 'Cari relasi Nama Budi');
assert.ok(alatAmbigu.aksi.some(a => a.jenis === 'buka-catatan'));
const lanjut = await tanya('Tiga');
assert.match(lanjut.teks, /Fajar/);
assert.doesNotMatch(lanjut.teks, /Eki/);
assert.equal(K.ambilKlarifikasiAktif(), null);

/* 6 — Paritas tiga konfigurasi mesin untuk pola 19K deterministik:
    jawaban chat identik dan LLM tidak pernah dipanggil/di-fetch. */
reset(vaultDasar());
const kueriParitas = [
  'Cari relasi Nama Budi di catatan "Satu"',
  'Cari relasi Nama Budi di catatan "Satu" sampai 2 langkah',
  'Jalur relasi "Nama Umi" ke "Nama Vera"',
  'Jalur relasi "Nama Umi" ke "Nama Rafa"',
  'Cari konflik relasi',
];
const hasilPerMesin = {};
for (const jenis of ['instan', 'native', 'endpoint']) {
  simpanSetelanLlm({
    modeRouter: jenis === 'instan' ? 'instan' : 'otomatis',
    sumberLlm: jenis === 'instan' ? 'native' : jenis,
    modelAktifFile: 'uji.gguf', endpointAktif: true,
    endpointUrl: 'https://example.org/v1', endpointModel: 'uji',
  });
  assert.equal(statusMesinLlm().jenis, jenis);
  hasilPerMesin[jenis] = [];
  for (const q of kueriParitas) {
    const hasil = await tanya(q);
    assert.ok(hasil.teks, jenis + ': ' + q);
    hasilPerMesin[jenis].push(hasil.teks);
  }
}
assert.deepEqual(hasilPerMesin.native, hasilPerMesin.instan);
assert.deepEqual(hasilPerMesin.endpoint, hasilPerMesin.instan);
assert.equal(inferensi, 0, 'GGUF tidak boleh dipanggil untuk kueri deterministik');
assert.equal(jaringan, 0, 'endpoint tidak boleh di-fetch untuk kueri deterministik');

/* 7 — Loop LLM GGUF native: model bebas memilih alat lewat protokol
    <tool_call> teks; observasi kembali ke model; bukti asli yang tampil. */
reset(vaultDasar());
localStorage.clear();
const listeners = new Map();
const naskahNative = [
  '<tool_call>{"tool":"catatan_relasi","args":{"entitas":"Nama Budi","di_catatan":"Satu"}}</tool_call>',
  'Menurut catatan Satu, Budi terhubung dengan Eki.',
];
const pesanDitangkapNative = [];
w.Capacitor = { Plugins: { LocalLlm: {
  async getDeviceInfo() {
    return { platform: 'android', nativeAvailable: true, abi: 'arm64-v8a', cpuCores: 8,
      totalRamGb: 8.0, recommendedModelId: 'qwen35-2b', loadedModelFile: 'uji.gguf', loaded: true };
  },
  async listInstalledModels() {
    return { models: [{ fileName: 'uji.gguf', sizeBytes: 1400000000, partial: false, validGguf: true, loaded: true }] };
  },
  async loadModel({ fileName }) { return { ok: true, fileName }; },
  async unloadModel() { return { ok: true }; },
  async stopGeneration() { return { ok: true }; },
  async addListener(evName, cb) {
    if (!listeners.has(evName)) listeners.set(evName, new Set());
    listeners.get(evName).add(cb);
    return { remove: async () => listeners.get(evName)?.delete(cb) };
  },
  async generate(args) {
    pesanDitangkapNative.push(JSON.stringify(args.messages || []));
    const teks = naskahNative[pesanDitangkapNative.length - 1] || 'Selesai.';
    for (const cb of (listeners.get('llmToken') || [])) cb({ requestId: args.requestId, token: teks, done: false });
    return { ok: true, requestId: args.requestId, text: teks, tokensPerSec: 9.5 };
  },
} } };
simpanSetelanLlm({ modeRouter: 'otomatis', sumberLlm: 'native', modelAktifFile: 'uji.gguf' });
await muatModelLokal('uji.gguf');
assert.equal(statusMesinLlm().jenis, 'native');
const resNative = await tanya('Tolong jelaskan siapa saja yang terhubung dengan Budi menurut catatan saya');
assert.equal(pesanDitangkapNative.length, 2, 'loop native dua putaran');
assert.ok(pesanDitangkapNative[0].includes('catatan_relasi'), 'instruksi native memuat alat relasi');
assert.ok(pesanDitangkapNative[1].includes('Budi ↔ Eki'), 'observasi native memuat bukti asli');
assert.match(resNative.teks, /Eki/);
await import(`../../docs/asisten/mesin-llm.js?v=${V}`).then(m => m.lepasModelLokal?.()).catch(() => {});

/* 8 — Loop LLM endpoint: skema fungsi OpenAI membawa alat relasi, panggilan
    <tool_call> dijalankan, dan observasi bukti kembali pada putaran kedua. */
reset(vaultDasar());
simpanSetelanLlm({
  modeRouter: 'otomatis', sumberLlm: 'endpoint', endpointAktif: true,
  endpointUrl: 'https://example.org/v1', endpointModel: 'uji',
});
assert.equal(statusMesinLlm().jenis, 'endpoint');
let panggilanFetch = 0;
const badanDitangkap = [];
globalThis.fetch = w.fetch = async (url, opsi = {}) => {
  panggilanFetch++;
  badanDitangkap.push(String(opsi.body || ''));
  if (panggilanFetch === 1) {
    const sse = [
      'data: {"choices":[{"delta":{"content":"<tool_call>{\\"tool\\":\\"catatan_jalur_relasi\\",\\"args\\":{\\"dari\\":\\"Nama Umi\\",\\"ke\\":\\"Nama Vera\\"}}</tool_call>"}}]}\n\n',
      'data: [DONE]\n\n',
    ].join('');
    const bytes = new TextEncoder().encode(sse);
    let terkirim = false;
    return {
      ok: true, status: 200,
      headers: { get: () => 'text/event-stream' },
      body: { getReader() { return { async read() {
        if (terkirim) return { done: true, value: undefined };
        terkirim = true;
        return { done: false, value: bytes };
      } }; } },
    };
  }
  return {
    ok: true, status: 200,
    headers: { get: () => 'application/json' },
    async json() {
      return { choices: [{ message: { content: 'Ada jalur relasi dari Umi ke Vera menurut catatanmu.' } }] };
    },
  };
};
const resEndpoint = await tanya('Tolong jelaskan apakah ada jalur relasi dari Umi ke Vera menurut catatan saya');
assert.equal(panggilanFetch, 2, 'loop endpoint dua putaran');
assert.ok(badanDitangkap[0].includes('catatan_jalur_relasi'), 'skema endpoint memuat alat jalur relasi');
assert.ok(badanDitangkap[1].includes('Vera'), 'observasi endpoint memuat bukti jalur');
assert.match(resEndpoint.teks, /Vera/);

console.log('asisten-integrasi-mesin: PASS');
