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
const { simpanSetelanLlm } = await import(`../../docs/asisten/mesin-llm.js?v=${V}`);
const { prosesPesanHybrid: tanya } = await import(`../../docs/asisten/router-otak.js?v=${V}`);
const { analisisIntent } = await import(`../../docs/asisten/otak-instan.js?v=${V}`);
const { kosongkanIndeks } = await import(`../../docs/asisten/indeks-pengetahuan.js?v=${V}`);

const para = (id, content) => ({ id, type: 'paragraph', content });
state.notes = [
  { id: 'selamat', title: 'Selamat datang di Hara', blocks: [para('w1', 'Di dalam kalimat pun sama: tulis #halo lalu tekan spasi — langsung menjadi tag #halo. Penanda lain ikut berubah otomatis: tebal, miring, so...')] },
  { id: 'pixiv', title: 'Pixiv', blocks: [para('p1', 'Profil Pixiv Yuki 23107374')] },
];
kosongkanIndeks();
w.fetch = globalThis.fetch = async () => { throw Error('Offline'); };
w.Capacitor = { Plugins: { LocalLlm: {
  async getDeviceInfo() { return { nativeAvailable: true }; },
  async generate() { throw Error('Tidak boleh dipanggil'); },
} } };
simpanSetelanLlm({
  modeRouter: 'instan', sumberLlm: 'native', modelAktifFile: 'uji.gguf',
  endpointAktif: true, endpointUrl: 'https://example.org/v1', endpointModel: 'uji',
});

/* Unit: sapaan dengan vokatif nama dan basa-basi pendek adalah intent sapa,
   bukan kueri yang jatuh ke fallback pencarian vault/memori. */
for (const teks of [
  'Halo', 'Halo maou', 'Halo Maou Sylvaine', 'Halo, apa kabar?', 'Hai Maou!',
  'Selamat pagi, Maou', 'Halo maou, aku bosan di rumah sendirian nih',
  'Maou lagi apa', 'lagi apa?', 'apa kabar?', 'Maou lagi ngapain?',
  'Hello Maou', 'How are you?',
]) {
  assert.equal(analisisIntent(teks).jenis, 'sapa', 'harus sapa: ' + teks);
}
/* Negatif: sapaan yang diikuti perintah/pertanyaan nyata tetap bukan sapa. */
for (const teks of [
  'Halo cari catatan tentang Pixiv',
  'Halo, apa itu vault?',
  'Halo tolong buatkan catatan',
  'Cari catatan tentang Pixiv',
]) {
  assert.notEqual(analisisIntent(teks).jenis, 'sapa', 'bukan sapa: ' + teks);
}

/* Integrasi: dua kasus persis dari laporan perangkat — sapaan dibalas
   percakapan, bukan dump "kutemukan di data lokal" / "Memori Sebelumnya". */
const halo = await tanya('Halo maou');
assert.equal(halo.sumber, 'konteks', 'Halo maou harus dibalas sapaan konteks');
assert.doesNotMatch(halo.teks, /kutemukan di data lokal/);
assert.doesNotMatch(halo.teks, /Selamat datang di Hara —/);
const lagiApa = await tanya('Maou lagi apa');
assert.equal(lagiApa.sumber, 'konteks', 'Maou lagi apa harus dibalas sapaan konteks');
assert.doesNotMatch(lagiApa.teks, /Memori Sebelumnya/);

/* Kontrol: pencarian kata kunci sungguhan tetap bekerja seperti sebelumnya. */
const cariPixiv = await tanya('Pixiv');
assert.match(cariPixiv.teks, /Pixiv/, 'pencarian kata kunci Pixiv tetap menemukan catatan');
const cariLengkap = await tanya('Cari catatan tentang Pixiv');
assert.match(cariLengkap.teks, /Pixiv/);

console.log('asisten-sapaan-obrolan: PASS');
