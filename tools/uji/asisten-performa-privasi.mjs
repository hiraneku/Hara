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
const { simpanSetelanLlm, muatModelLokal, lepasModelLokal } = await import(`../../docs/asisten/mesin-llm.js?v=${V}`);
const { prosesPesanHybrid: tanya } = await import(`../../docs/asisten/router-otak.js?v=${V}`);
const { kosongkanIndeks, statusIndeks } = await import(`../../docs/asisten/indeks-pengetahuan.js?v=${V}`);
const { bukaAsistenDenganCatatan } = await import(`../../docs/asisten/layar.js?v=${V}`);
const K = await import(`../../docs/asisten/klarifikasi.js?v=${V}`);

const para = (id, content) => ({ id, type: 'paragraph', content });
const reset = notes => { state.notes = notes; kosongkanIndeks(); K.bersihkanKlarifikasi(); };
function vaultDasar() {
  return [
    { id: 'satu', title: 'Satu', blocks: [para('s1', 'Relasi: Nama Budi ↔ Nama Eki')] },
    { id: 'tiga', title: 'Tiga', blocks: [para('t1', 'Relasi: Nama Budi ↔ Nama Fajar')] },
    { id: 'empat', title: 'Empat', blocks: [
      para('e1', 'Relasi: Nama Rafa ↔ Nama Sari'),
      para('e2', 'Relasi: Nama Sari ↔ Nama Tono'),
    ] },
  ];
}
const kunciCatatan = () => document.dispatchEvent(new w.Event('hara-kunci-catatan'));

/* 1 — Memo graf: kueri relasi berulang atas daftar+indeks yang sama tidak
    membangun graf ulang; edit dan susun-ulang tetap membangun ulang. */
reset(vaultDasar());
const g0 = statusIndeks().grafDibangun;
const hop1 = await tanya('Cari relasi Nama Rafa');
assert.equal(statusIndeks().grafDibangun, g0 + 1, 'graf pertama dibangun');
assert.match(hop1.teks, /Sari/);
const hop2 = await tanya('Cari relasi Nama Rafa');
assert.equal(statusIndeks().grafDibangun, g0 + 1, 'kueri sama memakai memo');
assert.equal(hop2.teks, hop1.teks);
const konflik1 = await tanya('Cari konflik relasi');
assert.equal(statusIndeks().grafDibangun, g0 + 1, 'jenis kueri lain memakai memo yang sama');
assert.match(konflik1.teks, /Tidak ada pasangan/);
state.notes[2].blocks.push(para('e3', 'Relasi: Nama Tono ↔ Nama Umi'));
const edited = await tanya('Cari relasi Nama Tono');
assert.equal(statusIndeks().grafDibangun, g0 + 2, 'edit satu catatan membangun ulang graf');
assert.match(edited.teks, /Umi/);
state.notes.reverse();
await tanya('Cari relasi Nama Tono');
assert.equal(statusIndeks().grafDibangun, g0 + 3, 'susun ulang daftar membangun ulang graf');
await tanya('Cari relasi Nama Tono');
assert.equal(statusIndeks().grafDibangun, g0 + 3, 'urutan baru kini yang dimemo');

/* 2 — Vault besar: cache indeks tetap terbatas dan kueri tetap benar. */
const besar = [];
for (let i = 0; i < 300; i++) {
  besar.push({ id: 'n' + i, title: 'Catatan ' + i, blocks: [para('b' + i, `Relasi: Nama E${i} ↔ Nama E${i + 1}`)] });
}
reset(besar);
const besar1 = await tanya('Cari relasi Nama E0');
assert.match(besar1.teks, /E1/);
const stBesar = statusIndeks();
assert.ok(stBesar.catatan <= 128, 'cache indeks tidak melebihi 128 catatan: ' + stBesar.catatan);
assert.ok(stBesar.biaya <= 40000, 'biaya cache tidak melebihi 40000: ' + stBesar.biaya);
const besar2 = await tanya('Cari relasi Nama E0');
assert.equal(besar2.teks, besar1.teks);

/* 3 — Event penguncian mengosongkan cache indeks, memo graf, dan pending
    klarifikasi (snapshot cuplikan pilihan tidak bertahan setelah kunci). */
reset(vaultDasar());
await tanya('Cari relasi Nama Rafa');
assert.ok(statusIndeks().catatan > 0, 'cache terisi setelah kueri');
const grafSebelumKunci = statusIndeks().grafDibangun;
kunciCatatan();
assert.equal(statusIndeks().catatan, 0, 'cache indeks kosong setelah kunci');
const ambigu = await tanya('Cari relasi Nama Budi');
assert.match(ambigu.teks, /muncul di 2 catatan/);
assert.ok(K.ambilKlarifikasiAktif(), 'pending aktif sebelum kunci');
kunciCatatan();
assert.equal(K.ambilKlarifikasiAktif(), null, 'pending klarifikasi gugur saat kunci');
const grafPascaKunci = statusIndeks().grafDibangun;
assert.ok(grafPascaKunci > grafSebelumKunci, 'kueri ambigu pasca-kunci membangun graf baru');
const grafUsaiKunciKedua = statusIndeks().grafDibangun;
await tanya('Cari relasi Nama Rafa');
assert.equal(statusIndeks().grafDibangun, grafUsaiKunciKedua + 1, 'memo yang gugur dibangun sekali');
await tanya('Cari relasi Nama Rafa');
assert.equal(statusIndeks().grafDibangun, grafUsaiKunciKedua + 1, 'memo graf baru terpakai ulang untuk kueri berikut');

/* 4 — Catatan yang dikunci tidak pernah hidup lagi lewat memo: deklarasinya
    hilang dari hasil sesudahnya. */
reset(vaultDasar());
const sebelum = await tanya('Cari relasi Nama Rafa');
assert.match(sebelum.teks, /Tono|Sari/);
state.notes.find(n => n.id === 'empat').locked = true;
kunciCatatan();
const sesudah = await tanya('Cari relasi Nama Rafa');
assert.doesNotMatch(sesudah.teks, /Tono/);
assert.doesNotMatch(sesudah.teks, /Sari/);

/* 5 — Guard router: snapshot konteks catatan terkunci/dihapus tidak pernah
    masuk payload LLM; konteks catatan terbaca tetap masuk (kontrol). */
function pasangMockNative(tangkap) {
  const listeners = new Map();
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
      tangkap.push(JSON.stringify(args.messages || []));
      const teks = 'Baik, sudah kujelaskan.';
      for (const cb of (listeners.get('llmToken') || [])) cb({ requestId: args.requestId, token: teks, done: false });
      return { ok: true, requestId: args.requestId, text: teks, tokensPerSec: 9.5 };
    },
  } } };
}
async function tanyaBebasDenganKonteks(catatanKonteks) {
  const tangkap = [];
  pasangMockNative(tangkap);
  localStorage.clear();
  simpanSetelanLlm({ modeRouter: 'otomatis', sumberLlm: 'native', modelAktifFile: 'uji.gguf' });
  await muatModelLokal('uji.gguf');
  await tanya('Tolong jelaskan siapa saja yang terhubung dengan Budi menurut catatan saya', { catatanKonteks });
  await lepasModelLokal().catch(() => {});
  assert.ok(tangkap.length >= 1, 'model native harus dipanggil sekali');
  return tangkap[0];
}
reset([
  ...vaultDasar(),
  { id: 'rahasia', title: 'Rahasia', locked: true, blocks: [para('r1', 'ISI-RAHASIA-XYZ')] },
]);
const payloadTerkunci = await tanyaBebasDenganKonteks({ id: 'rahasia', judul: 'Rahasia', isi: 'ISI-RAHASIA-XYZ' });
assert.ok(!payloadTerkunci.includes('ISI-RAHASIA-XYZ'), 'isi catatan terkunci tidak masuk payload LLM');
const payloadTerbuka = await tanyaBebasDenganKonteks({ id: 'satu', judul: 'Satu', isi: 'ISI-TERBUKA-ABC' });
assert.ok(payloadTerbuka.includes('ISI-TERBUKA-ABC'), 'isi catatan terbaca tetap menjadi konteks (kontrol)');
const payloadHilang = await tanyaBebasDenganKonteks({ id: 'tidak-ada', judul: 'Hilang', isi: 'ISI-HILANG-DEF' });
assert.ok(!payloadHilang.includes('ISI-HILANG-DEF'), 'isi konteks catatan yang sudah tidak ada tidak masuk payload');

/* 6 — Layar: pil konteks hilang segera saat catatan dikunci. */
reset(vaultDasar());
async function tunggu(cek, label) {
  for (let i = 0; i < 200; i++) {
    if (cek()) return;
    await new Promise(r => setTimeout(r, 10));
  }
  assert.fail('tidak terjadi: ' + label);
}
bukaAsistenDenganCatatan(state.notes[0]);
await tunggu(() => document.querySelector('[data-as="lepas-catatan-konteks"]'), 'pil konteks tampil');
kunciCatatan();
await tunggu(() => !document.querySelector('[data-as="lepas-catatan-konteks"]'), 'pil konteks hilang setelah kunci');

console.log('asisten-performa-privasi: PASS');
