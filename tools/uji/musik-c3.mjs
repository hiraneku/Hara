/* Uji Musik Bagian C — Gelombang C-III (C10–C13):
   - C10: Cadangan & Pulihkan Data Musik (Ekspor/Impor JSON)
   - C11: Pilih Banyak (Multi-Select) & Filter Lanjutan di Pustaka Lengkap
   - C12: Jalur Hemat RAM (Streaming Fallback) untuk audio panjang / besar
   - C13: Pemecahan docs/musik/layar.js menjadi sub-modul terstruktur (<600 LOC)
   - Paritas i18n EN & JA untuk seluruh string modul Musik (0 hilang) */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const simpanSrc = fs.readFileSync(path.join(ROOT, 'docs/musik/simpan.js'), 'utf8');
const mVer = simpanSrc.match(/\?v=(\d+)/);
const VER = mVer ? `?v=${mVer[1]}` : '';

const html = fs.readFileSync(path.join(ROOT, 'docs/index.html'), 'utf8')
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');

const dom = new JSDOM(html, { url: 'https://hara.local/' });
global.window = dom.window;
global.self = dom.window;
global.document = dom.window.document;
global.HTMLElement = dom.window.HTMLElement;
global.Node = dom.window.Node;
global.Event = dom.window.Event;
global.CustomEvent = dom.window.CustomEvent;
global.Blob = globalThis.Blob || dom.window.Blob;
global.localStorage = dom.window.localStorage;
global.requestAnimationFrame = cb => setTimeout(() => cb(Date.now()), 0);
global.cancelAnimationFrame = id => clearTimeout(id);
global.ResizeObserver = class { observe() {} disconnect() {} };
Object.defineProperty(global, 'navigator', { value: dom.window.navigator, configurable: true });

/* Mock ringan Audio & URL.createObjectURL untuk verifikasi C12 Streaming Fallback. */
let revokeCount = 0;
let lastStreamAudio = null;
const OrigURL = global.URL;
dom.window.URL.createObjectURL = () => 'blob:hara-stream-mock';
dom.window.URL.revokeObjectURL = () => { revokeCount++; };
global.URL = dom.window.URL;

class FakeStreamAudio {
  constructor() {
    this.preload = '';
    this.duration = 1200;
    this.currentTime = 0;
    this.playbackRate = 1;
    this.preservesPitch = true;
    this.volume = 1;
    this.paused = true;
    this.readyState = 1;
    this.onloadedmetadata = null;
    this.onerror = null;
    this.onended = null;
    this.ontimeupdate = null;
    this._src = '';
    lastStreamAudio = this;
  }
  setAttribute() {}
  removeAttribute() { this._src = ''; }
  load() {}
  set src(v) {
    this._src = v;
    if (v && typeof this.onloadedmetadata === 'function') {
      queueMicrotask(() => this.onloadedmetadata?.());
    }
  }
  get src() { return this._src; }
  async play() { this.paused = false; }
  pause() { this.paused = true; }
}
global.Audio = FakeStreamAudio;
dom.window.Audio = FakeStreamAudio;

const muat = rel => import(`file://${path.join(ROOT, rel)}${VER}`);

const router = await muat('docs/core/router.js');
const S = await muat('docs/musik/simpan.js');
const L = await muat('docs/musik/logika.js');
const M = await muat('docs/musik/mesin.js');
const A = await muat('docs/musik/aksi.js');
const D = await muat('docs/musik/daftar.js');
const EQ = await muat('docs/musik/eq.js');
const EF = await muat('docs/musik/efek.js');
const R = await muat('docs/musik/riwayat.js');
const SET = await muat('docs/musik/set.js');
const CAD = await muat('docs/musik/cadangan.js');
const PUSTAKA = await muat('docs/musik/pustaka-layar.js');
const PENGATURAN = await muat('docs/musik/pengaturan.js');
const LAYAR = await muat('docs/musik/layar.js');
const GEL = await muat('docs/musik/layar-gelombang.js');
const LIRIK_UI = await muat('docs/musik/layar-lirik.js');
const { musikModule } = await muat('docs/musik/index.js');
const { EN } = await muat('docs/core/bahasa-en.js');
const { JA } = await muat('docs/core/bahasa-ja.js');

musikModule.init();

let lulus = 0;
let gagal = 0;
async function uji(nama, fn) {
  try {
    await fn();
    console.log(`  ✓ ${nama}`);
    lulus++;
  } catch (e) {
    console.error(`  ✗ ${nama}:`, e.stack || e.message);
    gagal++;
  }
}

/* Seed 3 lagu perangkat untuk pengujian C10–C13 */
S.sinkronkanLaguPerangkat([
  { id: 'c3-1', uri: 'content://media/external/audio/media/c3-1', title: 'Nocturne Op 9', artist: 'Chopin', album: 'Piano', duration: 260000, location: 'Music/Nocturne.mp3', size: 6_000_000 },
  { id: 'c3-2', uri: 'content://media/external/audio/media/c3-2', title: 'Podcast Panjang', artist: 'Studio Hara', album: 'Episode', duration: 1200000, location: 'Podcast/Ep1.mp3', size: 32_000_000 },
  { id: 'c3-3', uri: 'content://media/external/audio/media/c3-3', title: 'Studi Gitar', artist: 'Andres', album: 'Latihan', duration: 185000, location: 'Music/Gitar.mp3', size: 4_200_000 },
]);
const id1 = 'android-audio:c3-1';
const id2 = 'android-audio:c3-2';
const id3 = 'android-audio:c3-3';

S.perbaruiLagu(id1, {
  favorit: true,
  lirikLrc: '[00:05.00] Baris pertama\n[00:15.00] Baris kedua',
  lirikOffset: 0.4,
  penandaPosisi: [{ detik: 42, nama: 'Bagian klimaks' }],
  segmenLoop: [L.buatSegmenLoop({ nama: 'Intro', a: 5, b: 20, tempo: 0.8, pitch: -1, durasi: 260 })],
  metaKustom: true,
});
S.perbaruiLagu(id3, { tempo: 0.75 });
S.tandaiTerakhir(id1);

console.log('Uji Musik Bagian C Gelombang C-III (C10–C13):');

await uji('C10: Cadangan & Pulihkan Data Musik (Ekspor/Impor JSON, validasi, gabung/timpa, & UI Pengaturan)', () => {
  const idPl = D.buatDaftar('Latihan Malam');
  D.tambahLagu(idPl, id1);
  D.tambahLagu(idPl, id3);
  EQ.ubahEq({ aktif: true, gain: [3, 2, 0, 0, 0, 0, 0, 1, 2, 3] });
  EQ.simpanKustom('Hangat Saya');
  EF.ubahEfek('reverb', { aktif: true });
  EF.aturBypassEfek(true);
  SET.ubahSet({ volumeApp: 82, hematRam: true });
  R.catatPutar(id1, 1700000001000, 260);

  const json = CAD.eksporJsonCadangan();
  const cekOk = CAD.validasiCadangan(json);
  assert.equal(cekOk.ok, true);
  assert.equal(cekOk.data.jenis, CAD.CADANGAN_JENIS);
  assert.equal(CAD.validasiCadangan('{rusak').ok, false);
  assert.equal(CAD.validasiCadangan({ jenis: 'bukan-musik', versi: 1 }).ok, false);
  assert.equal(CAD.validasiCadangan({ jenis: CAD.CADANGAN_JENIS, versi: 99 }).ok, false);

  /* Rusak / kosongkan seluruh state lokal, lalu pulihkan dengan mode timpa */
  S.perbaruiLagu(id1, { favorit: false, lirikLrc: '', lirikOffset: 0, penandaPosisi: [], segmenLoop: [] });
  D.hapusDaftar(idPl);
  EQ.ubahEq({ aktif: false, gain: Array(10).fill(0), kustom: [] });
  EF.pulihkanEfek({}, false);
  SET.ubahSet({ volumeApp: 50 });
  R.hapusRiwayat();

  const hasil = CAD.pulihkanCadangan(json, { mode: 'timpa' });
  assert.equal(hasil.ok, true);
  assert.equal(hasil.laguCocok, 3);
  assert.equal(S.laguById(id1).favorit, true);
  assert.ok(S.laguById(id1).lirikLrc.includes('Baris pertama'));
  assert.equal(S.laguById(id1).lirikOffset, 0.4);
  assert.equal(S.laguById(id1).penandaPosisi.length, 1);
  assert.equal(S.laguById(id1).segmenLoop.length, 1);
  assert.ok(D.semuaDaftar().some(d => d.nama === 'Latihan Malam' && d.lagu.includes(id1)));
  assert.ok(EQ.ambilEq().kustom.some(k => k.nama === 'Hangat Saya'));
  assert.equal(EF.ambilEfek().reverb.aktif, true);
  assert.equal(EF.ambilBypassEfek(), true);
  assert.equal(SET.ambilSet().volumeApp, 82);
  assert.equal(R.ambilRiwayat().length, 1);

  /* UI Pengaturan: kartu cadangan hadir & jumlah .mus-set-kartu tetap tepat 4 */
  router.go('musik-set', { segar: true });
  assert.equal(document.querySelectorAll('.mus-set-kartu').length, 4, 'tetap 4 kartu .mus-set-kartu');
  assert.ok(document.querySelector('[data-musik-cadangan]'), 'kartu cadangan tampil');
  assert.ok(document.querySelector('[data-set="cadangan-ekspor"]'));
  assert.ok(document.querySelector('[data-set="cadangan-impor"]'));
  assert.ok(document.querySelector('[data-set="hemat-ram"]'));
});

await uji('C11: Pilih Banyak (Multi-Select) & Filter Lanjutan di Pustaka Lengkap', () => {
  const semua = S.daftarLagu();
  assert.equal(PUSTAKA.saringLaguPustaka(semua, { filter: 'favorit' }).length, 1);
  assert.equal(PUSTAKA.saringLaguPustaka(semua, { filter: 'berlirik' }).length, 1);
  assert.equal(PUSTAKA.saringLaguPustaka(semua, { filter: 'berpenanda' }).length, 1);
  assert.equal(PUSTAKA.saringLaguPustaka(semua, { filter: 'diedit' }).length, 2);
  assert.equal(PUSTAKA.saringLaguPustaka(semua, { filter: 'diedit', q: 'gitar' }).length, 1);

  router.go('musik-pustaka', { segar: true });
  const modeBtn = document.querySelector('[data-pustaka="mode-pilih"]');
  assert.ok(modeBtn, 'tombol Pilih banyak tampil');
  modeBtn.click();
  assert.ok(document.querySelector('[data-pustaka-multi-bar]'), 'bilah aksi massal tampil');

  /* Centang 2 lagu (id2 & id3) lalu favoritkan massal */
  document.querySelector(`[data-pustaka="centang"][data-id="${id2}"]`).click();
  document.querySelector(`[data-pustaka="centang"][data-id="${id3}"]`).click();
  assert.ok(document.querySelector('[data-pustaka-multi-bar]').textContent.includes('2'));
  document.querySelector('[data-pustaka="multi-favorit"]').click();
  assert.equal(S.laguById(id2).favorit, true);
  assert.equal(S.laguById(id3).favorit, true);

  /* Pilih semua -> Putar berikutnya */
  document.querySelector('[data-pustaka="mode-pilih"]').click();
  document.querySelector('[data-pustaka="pilih-semua"]').click();
  document.querySelector('[data-pustaka="multi-berikut"]').click();
  assert.equal(A.antreanLagu().length, 3);
  A.kosongkanAntrean();
});

await uji('C12: Jalur Hemat RAM (Streaming Fallback) untuk audio panjang / besar', async () => {
  assert.equal(L.harusPakaiStreaming({ durasi: 200, ukuran: 4_000_000 }), false);
  assert.equal(L.harusPakaiStreaming({ durasi: 950, ukuran: 5_000_000 }), true);
  assert.equal(L.harusPakaiStreaming({ durasi: 300, ukuran: 30_000_000 }), true);
  assert.equal(L.harusPakaiStreaming({ durasi: 1200, ukuran: 30_000_000, matikan: true }), false);

  const berkasPanjang = { size: 32_000_000, arrayBuffer() { throw new Error('tidak boleh decode PCM penuh pada jalur hemat RAM'); } };
  const ok = await M.muatLagu(id2, berkasPanjang, { tempo: 1, pitch: 0, posisi: 30, loop: { ...L.LOOP_KOSONG } }, 'Podcast Panjang', {
    durasi: 1200,
    hematRam: true,
  });
  assert.equal(ok, true);
  assert.equal(M.keadaan().modeStreaming, true);
  assert.equal(M.keadaan().durasi, 1200);
  assert.equal(M.keadaan().posisi, 30);

  await M.putar();
  assert.equal(M.keadaan().status, 'putar');
  assert.equal(lastStreamAudio.paused, false);

  M.seek(450);
  assert.equal(M.keadaan().posisi, 450);
  M.setTempo(1.25);
  assert.equal(lastStreamAudio.playbackRate, 1.25);

  M.tandai('a');
  M.seek(480);
  M.tandai('b');
  assert.equal(M.keadaan().loop.a, 450);
  assert.equal(M.keadaan().loop.b, 480);

  /* Pill Hemat RAM tampil di layar pemutar */
  router.go('musik', { segar: true });
  assert.ok(document.querySelector('[data-mus-out="stream"]'), 'badge Hemat RAM tampil di pemutar');

  const revSebelum = revokeCount;
  M.jeda();
  assert.equal(M.keadaan().status, 'jeda');
  M.lepas();
  assert.equal(revokeCount, revSebelum + 1, 'ObjectURL dibersihkan saat lepas()');
  assert.equal(M.keadaan().modeStreaming, false);
});

await uji('C13: Pemecahan layar.js menjadi sub-modul terstruktur (<600 LOC) & kompatibilitas API', () => {
  const subs = ['layar-gelombang.js', 'layar-lirik.js', 'layar-kontrol.js'];
  for (const f of subs) {
    assert.ok(fs.existsSync(path.join(ROOT, 'docs/musik', f)), `${f} harus ada`);
  }
  const barisLayar = fs.readFileSync(path.join(ROOT, 'docs/musik/layar.js'), 'utf8').split('\n').length;
  assert.ok(barisLayar < 600, `layar.js harus ramping (<600 LOC), saat ini ${barisLayar}`);
  assert.equal(LAYAR.warnaGelombang, GEL.warnaGelombang, 're-export warnaGelombang identik');
  assert.equal(LAYAR.ambilBarisLrc, LIRIK_UI.ambilBarisLrc, 're-export ambilBarisLrc identik');
  router.go('musik', { segar: true });
  assert.ok(document.querySelector('[data-mus-gel]'));
  assert.ok(document.querySelector('[data-mus-alat]'));
  assert.ok(document.querySelector('[data-mus-trainer]'));
});

await uji('i18n: 0 string Musik yang belum diterjemahkan ke EN & JA', () => {
  const files = fs.readdirSync(path.join(ROOT, 'docs/musik')).filter(f => f.endsWith('.js'));
  const keys = new Set();
  const re = /\btr\(\s*(['"])((?:\\.|(?!\1).)*)\1/g;
  for (const f of files) {
    const txt = fs.readFileSync(path.join(ROOT, 'docs/musik', f), 'utf8');
    let m;
    while ((m = re.exec(txt))) keys.add(m[2].replace(/\\'/g, "'").replace(/\\"/g, '"'));
  }
  const missEn = [...keys].filter(k => !(k in EN));
  const missJa = [...keys].filter(k => !(k in JA));
  assert.deepEqual(missEn, [], `EN hilang: ${missEn.join(', ')}`);
  assert.deepEqual(missJa, [], `JA hilang: ${missJa.join(', ')}`);
});

global.URL = OrigURL;

console.log(`\nHasil: ${lulus}/${lulus + gagal} lulus.`);
if (gagal > 0) process.exit(1);
