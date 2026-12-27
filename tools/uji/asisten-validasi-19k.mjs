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
const { statusMesinLlm, simpanSetelanLlm } = await import(`../../docs/asisten/mesin-llm.js?v=${V}`);
const { prosesPesanHybrid: tanya } = await import(`../../docs/asisten/router-otak.js?v=${V}`);
const { analisisIntent } = await import(`../../docs/asisten/otak-instan.js?v=${V}`);
const { cariPengetahuan, kosongkanIndeks, statusIndeks } = await import(`../../docs/asisten/indeks-pengetahuan.js?v=${V}`);
const { jalankanTool } = await import(`../../docs/asisten/tools.js?v=${V}`);
const K = await import(`../../docs/asisten/klarifikasi.js?v=${V}`);

const para = (id, content) => ({ id, type: 'paragraph', content });
const reset = notes => { state.notes = notes; kosongkanIndeks(); K.bersihkanKlarifikasi(); };
function vaultValidasi() {
  return [
    { id: 'satu', title: 'Satu', blocks: [
      para('s1', 'Relasi: Nama Budi ↔ Nama Eki'),
      para('s2', 'Relasi: Nama Aki ↔ Nama Cici'),
      para('s3', 'Lihat [[Tiga]] dan [[Empat]]'),
    ] },
    { id: 'tiga', title: 'Tiga', blocks: [
      para('t1', 'Relasi: Nama Budi ↔ Nama Fajar'),
      para('t2', 'Relasi: Nama Aki -> Nama Cici'),
    ] },
    { id: 'empat', title: 'Empat', tags: ['seni'], blocks: [
      para('e1', 'Relasi: Nama Rafa ↔ Nama Sari'),
      para('e2', 'Relasi: Nama Sari ↔ Nama Tono'),
      para('e3', 'karya taman #seni'),
    ] },
    { id: 'uang', title: 'Uang Kos', blocks: [para('a1', 'pengeluaran bulanan untuk kos')] },
    { id: 'yuki', title: 'Yuki', blocks: [para('y1', 'Artist: Yuki'), para('y2', 'Alias: YukiS, ゆき')] },
    { id: 'pixiv', title: 'Pixiv', blocks: [para('p1', 'Profil Pixiv Yuki 23107374')] },
    { id: 'kembar1', title: 'Kembar', blocks: [para('k1', 'isi alpha tentang pohon')] },
    { id: 'kembar2', title: 'Kembar', blocks: [para('k2', 'isi beta tentang sungai')] },
    { id: 'rahasia', title: 'Rahasia', locked: true, blocks: [
      para('r1', 'Relasi: Nama Budi ↔ Nama Siluman'),
      para('r2', 'kataunikrahasia'),
    ] },
  ];
}
let jaringan = 0, inferensi = 0;
w.fetch = globalThis.fetch = async () => { jaringan++; throw Error('Offline'); };
w.Capacitor = { Plugins: { LocalLlm: {
  async getDeviceInfo() { return { nativeAvailable: true }; },
  async generate() { inferensi++; throw Error('Tidak boleh dipanggil'); },
} } };

/* Unit: guard U3 memisahkan alasan tolak-aksi dari obrolan biasa. */
assert.equal(analisisIntent('Jangan hapus catatan itu').alasan, 'tolak-aksi');
assert.equal(analisisIntent('Kalau aku cari relasi Budi?').alasan, 'tolak-aksi');
const howto = analisisIntent('gimana cara membuat catatan baru');
assert.equal(howto.jenis, 'obrolan');
assert.notEqual(howto.alasan, 'tolak-aksi');

/* Matriks kemampuan 19K: kasus positif, negatif, dan tepi melalui chat. */
const KASUS = [
  { label: 'tetangga 1 hop', t: 'Cari relasi Nama Rafa', cocok: /Rafa ↔ Sari/ },
  { label: 'multi-hop 2 langkah', t: 'Cari relasi Nama Rafa sampai 2 langkah', cocok: /Tono/, cocok2: /2 langkah/ },
  { label: 'jalur ditemukan', t: 'Jalur relasi "Nama Rafa" ke "Nama Tono"', cocok: /Sari/, cocok2: /Tono/ },
  { label: 'jalur tak ditemukan', t: 'Jalur relasi "Nama Rafa" ke "Nama Eki"', cocok: /Tidak ditemukan/ },
  { label: 'konflik pernyataan', t: 'Cari konflik relasi', cocok: /Aki ↔ Cici/, cocok2: /Aki -> Cici/ },
  { label: 'identitas eksplisit', t: 'Cari identitas Yuki', cocok: /Yuki/ },
  { label: 'filter tag', t: 'Catatan apa saja yang punya tag #seni?', cocok: /Empat/ },
  { label: 'baca struktur', t: 'Baca catatan "Tiga"', cocok: /Fajar/ },
  { label: 'backlink wikilink', t: 'Backlink "Tiga"', cocok: /→ Tiga/ },
  { label: 'graf pengetahuan', t: 'Graf pengetahuan', cocok: /Graf terpadu/ },
  { label: 'padanan sinonim', t: 'Cari catatan tentang anggaran', cocok: /Uang Kos/ },
  { label: 'dikutip mematikan perluasan', t: 'Cari catatan tentang "anggaran"', cocok: /0 dari/, tidak: /Uang Kos/ },
  { label: 'negasi tidak mengeksekusi', t: 'Jangan cari relasi Nama Budi', cocok: /tidak menjalankannya/, tidak: /kutemukan di data lokal/, sumber: 'instan', obrolan: true },
  { label: 'hipotetis tidak mengeksekusi', t: 'Kalau aku cari relasi Nama Budi?', cocok: /tidak menjalankannya/, tidak: /Relasi eksplisit/, obrolan: true },
  { label: 'sapaan vokatif', t: 'Halo maou', sumber: 'konteks', tidak: /kutemukan di data lokal/, obrolan: true },
  { label: 'basa-basi lagi apa', t: 'Maou lagi apa', sumber: 'konteks', tidak: /Memori Sebelumnya/, obrolan: true },
  /* Kata tunggal ambigu (obrolan vs pencarian): mesin terpilih dicoba dulu,
     fallback instan menjawab identik — divalidasi lewat paritas di bawah. */
  { label: 'kata kunci tetap mencari', t: 'Pixiv', cocok: /Pixiv/, obrolan: true },
  { label: 'kata unik terkunci tak bocor', t: 'Cari catatan tentang kataunikrahasia', cocok: /0 dari/, tidak: /Siluman|Rahasia —/ },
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
  reset(vaultValidasi());
  hasilPerMesin[jenis] = {};
  for (const kasus of KASUS) {
    const fetchAwal = jaringan, infAwal = inferensi;
    const hasil = await tanya(kasus.t);
    /* Kasus deterministik tidak boleh menyentuh LLM sama sekali di mesin mana
       pun. Kasus obrolan memang mencoba LLM dulu dan jatuh anggun ke instan
       bila mesinnya gagal — yang divalidasi adalah jawaban akhirnya. */
    if (!kasus.obrolan) {
      assert.equal(jaringan - fetchAwal, 0, jenis + ' / ' + kasus.label + ' memanggil fetch');
      assert.equal(inferensi - infAwal, 0, jenis + ' / ' + kasus.label + ' memanggil inferensi');
    }
    assert.ok(hasil.teks, jenis + ' / ' + kasus.label);
    if (kasus.cocok) assert.match(hasil.teks, kasus.cocok, jenis + ' / ' + kasus.label);
    if (kasus.cocok2) assert.match(hasil.teks, kasus.cocok2, jenis + ' / ' + kasus.label);
    if (kasus.tidak) assert.doesNotMatch(hasil.teks, kasus.tidak, jenis + ' / ' + kasus.label);
    if (kasus.sumber) assert.equal(hasil.sumber, kasus.sumber, jenis + ' / ' + kasus.label);
    /* Invarian privasi global: penanda catatan terkunci tidak pernah muncul. */
    assert.doesNotMatch(hasil.teks, /Siluman/, jenis + ' / ' + kasus.label + ' membocorkan nama terkunci');
    /* Baris ekspresi karakter pertama memang bervariasi antar-panggilan;
       paritas yang divalidasi adalah isi bukti sesudahnya. */
    hasilPerMesin[jenis][kasus.label] = hasil.teks.replace(/^\*[^*\n]*\*\n/, '');
  }
}
for (const kasus of KASUS) {
  assert.equal(hasilPerMesin.native[kasus.label], hasilPerMesin.instan[kasus.label], 'paritas native: ' + kasus.label);
  assert.equal(hasilPerMesin.endpoint[kasus.label], hasilPerMesin.instan[kasus.label], 'paritas endpoint: ' + kasus.label);
}
/* (nol-panggilan kini diasertakan per kasus deterministik di dalam loop) */

/* Stateful: klarifikasi homonim dilanjutkan, judul ganda via cuplikan. */
simpanSetelanLlm({ modeRouter: 'instan', sumberLlm: 'native', modelAktifFile: 'uji.gguf' });
reset(vaultValidasi());
const amb = await tanya('Cari relasi Nama Budi');
assert.match(amb.teks, /muncul di 2 catatan/);
assert.doesNotMatch(amb.teks, /Siluman/);
const lanjut = await tanya('Tiga');
assert.match(lanjut.teks, /Fajar/);
assert.doesNotMatch(lanjut.teks, /Eki/);
reset(vaultValidasi());
const ambJudul = await tanya('Cari relasi Nama Rafa di catatan "Kembar"');
assert.match(ambJudul.teks, /dipakai 2 catatan/);
const lanjutBeta = await tanya('2');
assert.match(lanjutBeta.teks, /Tidak ada relasi eksplisit yang cocok/);

/* Data berubah: konteks ID lama membaca ulang isi kini, bukan snapshot basi. */
reset(vaultValidasi());
const sebelumUbah = await cariPengetahuan('Cari catatan tentang Budi', { id: 'satu' });
assert.match(sebelumUbah.teks, /• Satu/, 'sebelum edit: Satu masih hasil');
state.notes.find(n => n.id === 'satu').blocks = [para('s9', 'isi berubah total tanpa relasi')];
const sesudahUbah = await cariPengetahuan('Cari catatan tentang Budi', { id: 'satu' });
assert.doesNotMatch(sesudahUbah.teks, /• Satu/, 'sesudah edit: hasil dibaca ulang dari isi kini, bukan snapshot basi');

/* Vault kosong: gagal anggun tanpa pengecualian. */
reset([]);
for (const q of ['Cari relasi Nama Budi', 'Cari catatan tentang Pixiv']) {
  const kosong = await tanya(q);
  assert.equal(kosong.ok, false, q);
  assert.match(kosong.teks, /belum menemukan catatan yang bisa dibaca/);
}

/* Jalur alat LLM tetap identik dengan chat (dari 19K.18, kini divalidasi ulang). */
reset(vaultValidasi());
const viaAlat = await jalankanTool('catatan_relasi', { entitas: 'Nama Rafa', di_catatan: 'Empat', langkah: 2 });
const viaChat = await tanya('Cari relasi Nama Rafa di catatan "Empat" sampai 2 langkah');
assert.equal(viaAlat.ok, true);
assert.equal(viaAlat.teks, viaChat.teks);

/* Performa: vault besar tetap terbatas cache-nya; kunci menghidupkan ulang nol. */
const besar = [];
for (let i = 0; i < 300; i++) {
  besar.push({ id: 'n' + i, title: 'Catatan ' + i, blocks: [para('b' + i, `Relasi: Nama E${i} ↔ Nama E${i + 1}`)] });
}
reset(besar);
const rb = await tanya('Cari relasi Nama E0');
assert.match(rb.teks, /E0 ↔ E1/);
assert.ok(statusIndeks().catatan <= 128 && statusIndeks().biaya <= 40000, 'batas cache indeks');

reset(vaultValidasi());
const sebelumKunci = await tanya('Cari relasi Nama Rafa');
assert.match(sebelumKunci.teks, /Sari/);
state.notes.find(n => n.id === 'empat').locked = true;
document.dispatchEvent(new w.Event('hara-kunci-catatan'));
const sesudahKunci = await tanya('Cari relasi Nama Rafa');
assert.doesNotMatch(sesudahKunci.teks, /Sari|Tono/);

console.log('asisten-validasi-19k: PASS');
