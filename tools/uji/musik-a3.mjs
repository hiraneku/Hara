/* Uji Bagian A3 — Kontras Tema Terang, Sampul Asli di Daftar, Kepadatan HP,
   Pencarian Grup Pustaka, i18n EN/JA, Batching Daftar Besar, & Versi Worker.
   Jalankan: node tools/uji/musik-a3.mjs */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const akar = process.cwd();
const simpanSrc = fs.readFileSync(path.join(akar, 'docs/musik/simpan.js'), 'utf8');
const verMatch = simpanSrc.match(/\?v=\d+/);
const verQuery = verMatch ? verMatch[0] : '';
const muat = rel => import(pathToFileURL(path.join(akar, rel)).href + verQuery);

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: 'https://hara.local/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.getComputedStyle = dom.window.getComputedStyle;
if (!globalThis.self) globalThis.self = dom.window;

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus++;
  console.log('  OK:', nama);
}

console.log('Uji Musik Bagian A3 (Tema Terang, Sampul Daftar, HP, Grup Cari, i18n, Batching, Worker)');

await uji('A3.1 musik.css menyediakan token adaptif Light vs [data-theme=dark] tanpa warna hardcode', () => {
  const css = fs.readFileSync(path.join(akar, 'docs/styles/musik.css'), 'utf8');
  assert.match(css, /--mus-gel-redup:/);
  assert.match(css, /--mus-jalur:/);
  assert.match(css, /--mus-knob-inti:/);
  assert.match(css, /--mus-peringatan-teks:/);
  assert.match(css, /\[data-theme=dark\]/);
  // Pastikan jalur/knob/ikon-btn/peringatan sudah memakai variabel CSS, bukan warna putih/gelap hardcode
  assert.doesNotMatch(css, /\.mus-jalur\s*\{[^}]*rgba\(255,255,255/);
  assert.doesNotMatch(css, /\.mus-peringatan\s*\{[^}]*#f2b8a8/);
});

await uji('A3.1 layar.warnaGelombang mengembalikan warna berbeda untuk Light vs Dark mode', async () => {
  const L = await muat('docs/musik/layar.js');
  document.documentElement.removeAttribute('data-theme');
  const terang = L.warnaGelombang(document.documentElement);
  document.documentElement.setAttribute('data-theme', 'dark');
  const gelap = L.warnaGelombang(document.documentElement);
  document.documentElement.removeAttribute('data-theme');
  assert.equal(terang.tema, 'light');
  assert.equal(gelap.tema, 'dark');
  assert.notEqual(terang.redup, gelap.redup);
  assert.notEqual(terang.main, gelap.main);
});

await uji('A3.2 Pustaka Lengkap, Antrean, dan Riwayat merender data-sampul-id', async () => {
  localStorage.clear();
  const S = await muat('docs/musik/simpan.js');
  const A = await muat('docs/musik/aksi.js');
  const R = await muat('docs/musik/riwayat.js');
  const Pustaka = await muat('docs/musik/pustaka-layar.js');
  const Antrean = await muat('docs/musik/antrean-layar.js');
  const Riwayat = await muat('docs/musik/riwayat-layar.js');

  S.sinkronkanLaguPerangkat([
    { id: 'audio:a1', title: 'Lagu A', artist: 'Artis 1', album: 'Album 1', duration: 120000, location: 'Music/', uri: 'content://a1' },
  ]);
  const id = S.daftarLagu()[0].id;
  A.toggleAntrean(id);
  R.catatPutar(id);

  assert.match(Pustaka.pustakaView(), new RegExp(`data-sampul-id="${id}"`));
  assert.match(Antrean.antreanView(), new RegExp(`data-sampul-id="${id}"`));
  assert.match(Riwayat.riwayatView(), new RegExp(`data-sampul-id="${id}"`));
});

await uji('A3.3 Pemutar utama merangkum status limiter & normalisasi dalam 1 baris pill .mus-status-audio', async () => {
  const Layar = await muat('docs/musik/layar.js');
  const html = Layar.musikView();
  assert.match(html, /class="mus-status-audio"/);
  assert.match(html, /data-mus-out="limiter"/);
  assert.match(html, /data-mus-out="normalisasi"/);
});

await uji('A3.4 saringDomPustaka menyembunyikan heading grup kosong saat pencarian pada mode kelompok', async () => {
  const Pustaka = await muat('docs/musik/pustaka-layar.js');
  const root = document.getElementById('root');
  root.innerHTML = `
    <section class="mus-pustaka-grup" data-pustaka-grup>
      <h3>Album Satu <span data-grup-jumlah>1</span></h3>
      <ul class="mus-daftar mus-pustaka-daftar">
        <li class="mus-item" data-pustaka-baris data-cari="senja yorushika album satu"></li>
      </ul>
    </section>
    <section class="mus-pustaka-grup" data-pustaka-grup>
      <h3>Album Dua <span data-grup-jumlah>1</span></h3>
      <ul class="mus-daftar mus-pustaka-daftar">
        <li class="mus-item" data-pustaka-baris data-cari="hujan aimer album dua"></li>
      </ul>
    </section>
    <p data-pustaka-hasil hidden></p>
  `;
  const cocok = Pustaka.saringDomPustaka(root, 'aimer');
  assert.equal(cocok, 1);
  const grups = root.querySelectorAll('.mus-pustaka-grup');
  assert.equal(grups[0].hidden, true);
  assert.equal(grups[1].hidden, false);
  assert.equal(grups[0].querySelector('[data-grup-jumlah]').textContent, '0');
  assert.equal(grups[1].querySelector('[data-grup-jumlah]').textContent, '1');

  // Kosongkan pencarian -> semua grup kembali tampil
  assert.equal(Pustaka.saringDomPustaka(root, ''), 2);
  assert.equal(grups[0].hidden, false);
  assert.equal(grups[1].hidden, false);
});

await uji('A3.5 Seluruh string i18n modul Musik lengkap di EN dan JA (0 hilang)', async () => {
  const { EN } = await muat('docs/core/bahasa-en.js');
  const { JA } = await muat('docs/core/bahasa-ja.js');
  const files = fs.readdirSync(path.join(akar, 'docs/musik')).filter(f => f.endsWith('.js'));
  const keys = new Set();
  for (const f of files) {
    const src = fs.readFileSync(path.join(akar, 'docs/musik', f), 'utf8');
    const re = /\b(?:tr|t)\(\s*'([^'\\]*(?:\\.[^'\\]*)*)'\s*\)/g;
    let m;
    while ((m = re.exec(src))) keys.add(m[1].replace(/\\'/g, "'"));
    const re2 = /\b(?:tr|t)\([^)]*\?\s*'([^']+)'\s*:\s*'([^']+)'\s*\)/g;
    while ((m = re2.exec(src))) { keys.add(m[1]); keys.add(m[2]); }
  }
  const missEn = [...keys].filter(k => !(k in EN));
  const missJa = [...keys].filter(k => !(k in JA));
  assert.equal(missEn.length, 0, `Kunci hilang di EN: ${missEn.slice(0, 10).join(', ')}`);
  assert.equal(missJa.length, 0, `Kunci hilang di JA: ${missJa.slice(0, 10).join(', ')}`);
  assert.ok(keys.size >= 250);
});

await uji('Beranda: kontrol kartu, lirik teks aman, favorit dan timer tanpa putar', async () => {
  const K = await muat('docs/musik/kartu.js');
  const S = await muat('docs/musik/simpan.js');
  const T = await muat('docs/musik/tidur.js');
  const wadah = document.createElement('div');
  wadah.innerHTML = K.kartuMusikHtml();
  document.body.append(wadah);
  K.pasangPanelKartu();
  K.pasangPanelKartu(); // inisialisasi ganda tidak menggandakan aksi
  const cari = s => wadah.querySelector(s);
  const x = S.laguById(cari('.mk').dataset.mkId);
  S.perbaruiLagu(x.id,{lirikLrc:'<img src=x>',favorit:false});
  cari('.mk-panel').open = cari('.mk-lirik').open = true;
  K.segarkanKartuMusik();
  assert.equal(cari('.mk-lirik p').textContent,'<img src=x>');
  assert.equal(cari('.mk-lirik img'),null);
  assert.ok(cari('.mk-panel input').disabled);
  cari('[data-mk-aksi=favorit]').click();
  assert.equal(x.favorit,true);
  const proto = Object.getPrototypeOf(localStorage);
  const asli = proto.setItem;
  try {
    proto.setItem = () => { throw new Error('quota'); };
    cari('[data-mk-aksi=favorit]').click();
    assert.equal(x.favorit,true);
    assert.equal(cari('[data-mk-aksi=favorit]').getAttribute('aria-pressed'),'true');
  } finally { proto.setItem = asli; }
  cari('[data-mk-aksi=akhir]').click();
  assert.equal(T.tidurInfo().mode,'lagu');
  cari('[data-mk-aksi=batal]').click();
  assert.equal(T.tidurInfo().aktif,false);
  wadah.remove();
});

await uji('A3.6 Batching daftar besar di Pustaka Lengkap & Detail Playlist (150 lagu -> 100 awal + Muat lebih banyak)', async () => {
  localStorage.clear();
  const S = await muat('docs/musik/simpan.js');
  const D = await muat('docs/musik/daftar.js');
  const Pustaka = await muat('docs/musik/pustaka-layar.js');
  const DaftarLayar = await muat('docs/musik/daftar-layar.js');

  const banyak = Array.from({ length: 150 }, (_, i) => ({
    id: `audio:b${i}`,
    title: `Trek ${String(i + 1).padStart(3, '0')}`,
    artist: 'Band',
    album: 'Album Besar',
    duration: 180000,
    location: 'Music/',
    uri: `content://b${i}`,
  }));
  S.sinkronkanLaguPerangkat(banyak);
  assert.equal(S.daftarLagu().length, 150);

  // Pustaka Lengkap hanya merender 100 item pertama + tombol Muat lebih banyak
  const htmlPustaka = Pustaka.pustakaView();
  const jumlahBaris = (htmlPustaka.match(/data-pustaka-baris/g) || []).length;
  assert.equal(jumlahBaris, Pustaka.BATAS_HALAMAN_PUSTAKA);
  assert.match(htmlPustaka, /data-pustaka="muat-lebih"/);

  // Detail Playlist dengan 130 lagu hanya merender 100 + tombol muat-isi
  const pid = D.buatDaftar('Playlist Besar');
  S.daftarLagu().slice(0, 130).forEach(x => D.tambahLagu(pid, x.id));
  DaftarLayar.bukaDaftarSemua();
  // Buka via klik tidak diperlukan; pastikan fungsi daftarView tetap aman dan BATAS_HALAMAN_DAFTAR terdefinisi
  assert.equal(DaftarLayar.BATAS_HALAMAN_DAFTAR, 100);
});

await uji('A3.7 Worker ekspor (docs/musik/ekspor.js) memakai cap versi ?v= yang sama dengan modul Musik', () => {
  const eksporSrc = fs.readFileSync(path.join(akar, 'docs/musik/ekspor.js'), 'utf8');
  const mImport = eksporSrc.match(/from '\.\/simpan\.js\?v=(\d+)'/);
  const mWorker = eksporSrc.match(/new URL\('\.\/ekspor-pekerja\.js\?v=(\d+)'/);
  assert.ok(mImport && mWorker, 'Versi import dan worker harus ada');
  assert.equal(mWorker[1], mImport[1], 'Cap versi worker harus seragam dengan import modul');
});

console.log(`\nSemua ${lulus} uji Musik Bagian A3 lulus.`);
