/* Uji regresi menyeluruh untuk 5 perbaikan utama:
   1. Anti flicker / jump-to-top scroll pada layar chat AI (.as-feed & segarLayarAsisten).
   2. Aset resmi Maou (avatar 512x512 + background kolase 900x1599) terpasang presisi & tetap immutable.
   3. Anti loop navigasi asisten <-> musik <-> beranda (kembali() & hardware back).
   4. Celestial Ink Bloom v2 (display:inline-block + mist blur + batch append tanpa wipe + diamond caret).
   5. Perbaikan bug lintas modul (suara-mode, suara math *, router-otak KV-cache Layer 2,
      notes.css @keyframes scrim-masuk, toast.js non-DOM guard, bebas bentrok kunci i18n). */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"></div><div id="title"></div><button id="back"></button><button id="del"></button><button id="dots"></button><div id="mech"></div><nav id="bnav"></nav><div id="toast"></div></body></html>', {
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
assert.ok(V, 'Versi V di docs/app.js harus terbaca');

const R = await import(`../../docs/core/router.js?v=${V}`);
const { karakterAktif, simpanKarakter, pilihKarakter, normalisasiKarakter } = await import(`../../docs/asisten/karakter.js?v=${V}`);
const { ambilSpriteEkspresi, EKSPRESI_META } = await import(`../../docs/asisten/ekspresi.js?v=${V}`);
const { renderAsisten, segarLayarAsisten, tanganiKlikAsisten } = await import(`../../docs/asisten/layar.js?v=${V}`);
const { buatPengontrolReveal } = await import(`../../docs/asisten/animasi-teks.js?v=${V}`);
const { renderMarkdownAsisten } = await import(`../../docs/asisten/markdown.js?v=${V}`);
const { bersihkanTeksUntukTts } = await import(`../../docs/asisten/suara.js?v=${V}`);
const { EN } = await import(`../../docs/core/bahasa-en.js?v=${V}`);
const { JA } = await import(`../../docs/core/bahasa-ja.js?v=${V}`);

let lulus = 0;
async function uji(nama, fn) {
  localStorage.clear();
  window.matchMedia = () => ({ matches: false });
  await fn();
  lulus++;
  console.log(`  OK  ${nama}`);
}

console.log('Uji Regresi Perbaikan Menyeluruh');

await uji('1. Anti lompat-atas scroll (.as-feed & preservasi scrollTop di segarLayarAsisten)', () => {
  const css = fs.readFileSync('docs/styles/asisten.css', 'utf8');
  const blokFeed = css.match(/\.as-feed\{[^}]+\}/)?.[0] || '';
  assert.ok(blokFeed, 'Blok CSS .as-feed harus ada');
  assert.ok(!blokFeed.includes('scroll-behavior:smooth'), '.as-feed tidak boleh memakai scroll-behavior:smooth (memicu jump-to-top lalu turun cepat)');
  assert.ok(blokFeed.includes('overflow-anchor:none'), '.as-feed harus menonaktifkan scroll anchoring liar saat animasi teks');
  assert.ok(blokFeed.includes('overscroll-behavior-y:contain'), '.as-feed harus menahan overscroll');

  const wrap = document.getElementById('wrap');
  wrap.innerHTML = renderAsisten();
  const feed = document.getElementById('as-feed');
  Object.defineProperty(feed, 'scrollHeight', { value: 1200, configurable: true });
  Object.defineProperty(feed, 'clientHeight', { value: 400, configurable: true });
  feed.scrollTop = 260;
  feed.dispatchEvent(new Event('scroll'));

  segarLayarAsisten();
  const feedBaru = document.getElementById('as-feed');
  assert.equal(feedBaru.scrollTop, 260, 'Posisi scroll atas pengguna wajib dipertahankan saat segarLayarAsisten');
});

await uji('2. Aset resmi Maou (avatar & background) valid, ringkas, presisi, & aman', () => {
  for (const [p, maxBytes] of [['docs/asisten/aset/maou-avatar.jpg', 120_000], ['docs/asisten/aset/maou-bg.jpg', 320_000]]) {
    assert.ok(fs.existsSync(p), `Berkas ${p} wajib ada`);
    const buf = fs.readFileSync(p);
    assert.equal(buf[0], 0xFF, `${p} harus JPEG valid`);
    assert.equal(buf[1], 0xD8, `${p} harus JPEG valid`);
    assert.ok(buf.length < maxBytes, `${p} terlalu besar (${buf.length} bytes)`);
  }

  const maou = pilihKarakter('maou-sylvaine');
  assert.equal(maou.avatar.jenis, 'gambar');
  assert.equal(maou.avatar.dataUrl, 'asisten/aset/maou-avatar.jpg');
  assert.equal(maou.latarBawaan, 'asisten/aset/maou-bg.jpg');
  assert.equal(ambilSpriteEkspresi(maou, 'menyapa'), 'asisten/aset/maou-avatar.jpg');
  assert.equal(simpanKarakter('maou-sylvaine', { nama: 'Diubah' }), null, 'Maou wajib tetap immutable');

  /* Anti path traversal */
  const ujiAman = normalisasiKarakter({ id: 'x', avatar: { jenis: 'gambar', dataUrl: 'asisten/aset/../rahasia.jpg' }, latarBawaan: 'asisten/aset/../x.jpg' });
  assert.equal(ujiAman.avatar.dataUrl, '');
  assert.equal(ujiAman.latarBawaan, '');

  /* Render chat & Settings preview memakai framing khusus Maou */
  const wrap = document.getElementById('wrap');
  wrap.innerHTML = renderAsisten();
  assert.ok(wrap.querySelector('#as-page.as-has-kar-bg'), 'Layar chat Maou wajib aktifkan .as-has-kar-bg');
  assert.ok(wrap.querySelector('#as-bg-img.as-bg-kar')?.getAttribute('src') === 'asisten/aset/maou-bg.jpg');
  assert.ok(wrap.querySelector('.as-bg-scrim-kar'), 'Veil adaptif Maou wajib aktif');
  assert.ok(wrap.querySelector('.as-av-img')?.getAttribute('src') === 'asisten/aset/maou-avatar.jpg');

  tanganiKlikAsisten({ target: wrap.querySelector('[data-as="buka-setelan"]') });
  assert.ok(wrap.querySelector('.as-bg-prev-img.as-bg-kar'), 'Pratinjau latar Maou wajib tampil di Setelan');
  assert.ok(!/Mode Owner|Mode Tamu|🔒/.test(wrap.innerHTML), 'UI tetap netral');

  const css = fs.readFileSync('docs/styles/asisten.css', 'utf8');
  assert.ok(css.includes('object-position:50% 36%'), 'Avatar portrait framing wajib presisi di wajah & telinga');
  assert.ok(css.includes('object-position:50% 24%'), 'Background portrait framing wajib presisi');
});

await uji('3. Anti loop navigasi asisten <-> musik <-> beranda (kembali & sub-layar)', () => {
  R.registerViews(
    { home: () => 'home', asisten: () => 'asisten', musik: () => 'musik', 'musik-eq': () => 'musik-eq' },
    { home: 'Beranda', asisten: 'Asisten', musik: 'Musik', 'musik-eq': 'EQ' },
    { 'musik-eq': 'musik' },
  );
  R.resetRiwayatLayar();
  R.go('home', { tanpaAnimasi: true });
  R.go('asisten', { tanpaAnimasi: true });
  R.go('musik', { tanpaAnimasi: true });

  /* Kembali dari Musik -> Asisten -> Beranda (TIDAK boleh balik ke Musik!) */
  R.kembali();
  assert.equal(R.cur, 'asisten', 'Dari Musik harus kembali ke Asisten');
  R.kembali();
  assert.equal(R.cur, 'home', 'Dari Asisten harus kembali ke Beranda, BUKAN looping ke Musik!');

  /* Multi-hop dengan sub-layar anak musik-eq */
  R.go('asisten', { tanpaAnimasi: true });
  R.go('musik', { tanpaAnimasi: true });
  R.go('musik-eq', { tanpaAnimasi: true });
  R.kembali();
  assert.equal(R.cur, 'musik');
  R.kembali();
  assert.equal(R.cur, 'asisten');
  R.kembali();
  assert.equal(R.cur, 'home');
});

await uji('4. Celestial Ink Bloom v2 (inline-block + blur mist + catch-up batch tetap hidup)', () => {
  const css = fs.readFileSync('docs/styles/asisten.css', 'utf8');
  const blokCh = css.match(/\.as-silk-ch\{[^}]+\}/)?.[0] || '';
  assert.ok(blokCh.includes('display:inline-block'), '.as-silk-ch wajib inline-block agar transform translateY benar-benar berjalan');
  assert.ok(blokCh.includes('white-space:pre'), '.as-silk-ch wajib white-space:pre agar spasi tidak kolaps');
  assert.ok(css.includes('filter:blur(2.6px)'), 'Ink Bloom wajib memuat efek mist-to-crisp blur');
  assert.ok(css.includes('rotate(45deg)'), 'Caret ambient wajib berbentuk diamond spark');
  assert.ok(css.includes('filter:none !important;'), 'prefers-reduced-motion wajib mematikan filter blur');

  /* Catch-up buffer panjang (>130 karakter) tetap menampilkan span .as-silk-ch */
  let seq = 1;
  const q = new Map();
  globalThis.requestAnimationFrame = cb => { const id = seq++; q.set(id, cb); return id; };
  globalThis.cancelAnimationFrame = id => q.delete(id);
  try {
    document.getElementById('wrap').innerHTML =
      '<article class="as-row as-row-ai"><div class="as-bubble as-bubble-ai"><div class="as-bubble-body" id="bb"></div></div></article>';
    const el = document.getElementById('bb');
    const ctrl = buatPengontrolReveal({ elemen: el, renderMarkdown: renderMarkdownAsisten, mode: 'halus' });
    ctrl.dorongTarget('A'.repeat(180), { selesai: true });
    let t = 100;
    for (let i = 0; i < 6; i++) {
      const batch = [...q.entries()]; q.clear();
      for (const [, cb] of batch) cb(t);
      t += 30;
    }
    assert.ok(el.querySelectorAll('.as-silk-ch').length >= 1, 'Batch catch-up tetap wajib memakai span .as-silk-ch');
    ctrl.selesaikanSekarang();
  } finally {
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
  }
});

await uji('5. Perbaikan bug lintas modul (suara, suara-mode, KV-cache, scrim-masuk, i18n)', () => {
  /* suara.js menjaga ekspresi perkalian 2 * 3 * 4 */
  const bersih = bersihkanTeksUntukTts('*tersenyum lembut* Hasil 2 * 3 * 4 sama dengan 24.');
  assert.ok(bersih.includes('2 * 3 * 4'), `Perkalian matematika tidak boleh hilang: "${bersih}"`);
  assert.ok(!bersih.includes('tersenyum lembut'), 'Narasi miring tetap wajib dibuang untuk TTS');

  /* suara-mode.js memakai id ekspresi EKSPRESI_META yang valid & mendukung idb-avatar */
  const srcVm = fs.readFileSync('docs/asisten/suara-mode.js', 'utf8');
  assert.ok(!srcVm.includes("'ceria'") && !srcVm.includes("'tenang'"), 'suara-mode.js harus memakai key ekspresi valid');
  assert.ok(EKSPRESI_META.senang && EKSPRESI_META.menyapa);
  assert.ok(srcVm.includes('ambilUrlAvatarTerCache'));

  /* router-otak.js tidak lagi memutasi system[0] */
  const srcRo = fs.readFileSync('docs/asisten/router-otak.js', 'utf8');
  assert.ok(!srcRo.includes('idx === 0 && m.role === \'system\''), 'router-otak.js tidak boleh memutasi system[0] demi KV-cache');

  /* notes.css mendefinisikan @keyframes scrim-masuk */
  const notesCss = fs.readFileSync('docs/styles/notes.css', 'utf8');
  assert.ok(notesCss.includes('@keyframes scrim-masuk'), 'notes.css wajib mendefinisikan @keyframes scrim-masuk');

  /* toast.js aman bila document undefined */
  const toastJs = fs.readFileSync('docs/core/toast.js', 'utf8');
  assert.ok(toastJs.includes("typeof document !== 'undefined'"), 'toast.js wajib guarded untuk impor non-DOM');

  /* i18n EN/JA memisahkan 'Hapus Latar' (Studio Foto) & 'Hapus Latar Chat' */
  assert.equal(EN['Hapus Latar'], 'Remove BG');
  assert.equal(EN['Hapus Latar Chat'], 'Remove Wallpaper');
  assert.equal(JA['Hapus Latar'], '背景透過');
  assert.equal(JA['Hapus Latar Chat'], '背景を削除');
  assert.ok(karakterAktif().id);
});

console.log(`\nSelesai: ${lulus} lulus, 0 gagal`);
