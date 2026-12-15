/* Uji otomatis Silk Reveal & Aesthetic Motion System (`docs/asisten/animasi-teks.js`):
   1. Preset mode (halus/cepat/instan) & pemecahan grafem aman (emoji, ZWJ, Jepang).
   2. Pacing adaptif natural (jeda koma/titik/elipsis/kode/buffer panjang).
   3. Koreografi deteksi baris ekspresi (`*...*` & fallback Discord `-# _*"..."*_`).
   4. Siklus rAF penuh: ekspresi melayang duluan -> jeda napas -> `.as-silk-ch` -> cap DOM -> settled.
   5. Keamanan anti-XSS, ketuk-langsung-selesai (`selesaikanSekarang`), `lanjutkanDari`, & reduced-motion.
   6. Persistensi setelan `animasiTeks` di simpan.js, UI Setelan, CSS keyframes, & netralitas chat.
   7. Paritas i18n EN/JA untuk seluruh kunci animasi teks. */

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

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)?.[1] || '';
assert.ok(V, 'Versi V di docs/app.js harus terbaca');

const {
  PRESET_ANIMASI_TEKS, normalisasiModeAnimasi, pecahGrafemSederhana,
  dalamBlokKode, hitungJedaKarakter, pisahEkspresiAwalStream,
  adalahKarakterPolosAman, buatPengontrolReveal,
} = await import(`../../docs/asisten/animasi-teks.js?v=${V}`);
const { renderMarkdownAsisten } = await import(`../../docs/asisten/markdown.js?v=${V}`);
const { ambilPrefAsisten, ubahPrefAsisten } = await import(`../../docs/asisten/simpan.js?v=${V}`);
const { renderAsisten, tanganiKlikAsisten } = await import(`../../docs/asisten/layar.js?v=${V}`);
const { EN } = await import(`../../docs/core/bahasa-en.js?v=${V}`);
const { JA } = await import(`../../docs/core/bahasa-ja.js?v=${V}`);

/* Simulator requestAnimationFrame deterministik untuk menguji koreografi frame per frame */
function buatSimRaf() {
  let seq = 1;
  let antrean = new Map();
  globalThis.requestAnimationFrame = cb => {
    const id = seq++;
    antrean.set(id, cb);
    return id;
  };
  globalThis.cancelAnimationFrame = id => {
    antrean.delete(id);
  };
  return {
    jumlah() { return antrean.size; },
    maju(nowMs) {
      const daftar = [...antrean.entries()];
      antrean.clear();
      for (const [, cb] of daftar) cb(nowMs);
    },
    hapus() {
      delete globalThis.requestAnimationFrame;
      delete globalThis.cancelAnimationFrame;
    },
  };
}

let lulus = 0;
async function uji(nama, fn) {
  localStorage.clear();
  window.matchMedia = () => ({ matches: false });
  await fn();
  lulus++;
  console.log(`  OK  ${nama}`);
}

console.log('Uji Silk Reveal & Aesthetic Chat Motion System');

await uji('1. Preset mode & pemecahan grafem aman (emoji, aksen, Jepang)', () => {
  assert.equal(normalisasiModeAnimasi('tidak-valid'), 'halus');
  assert.equal(normalisasiModeAnimasi('cepat'), 'cepat');
  assert.equal(normalisasiModeAnimasi('instan'), 'instan');
  assert.ok(PRESET_ANIMASI_TEKS.halus.baseMs > PRESET_ANIMASI_TEKS.cepat.baseMs);
  assert.equal(PRESET_ANIMASI_TEKS.instan.baseMs, 0);

  assert.deepEqual(pecahGrafemSederhana('Halo ✨'), ['H', 'a', 'l', 'o', ' ', '✨']);
  assert.deepEqual(pecahGrafemSederhana('静か'), ['静', 'か']);
  const emoji = pecahGrafemSederhana('👨‍💻ok');
  assert.equal(emoji.length, 3, 'Emoji ZWJ wajib tetap utuh 1 grafem');
  assert.equal(emoji[0], '👨‍💻');
});

await uji('2. Pacing adaptif natural (tanda baca, kode, & catch-up buffer panjang)', () => {
  const normal = hitungJedaKarakter('a', 'b', 'halus', 10, false);
  const koma = hitungJedaKarakter(',', 'a', 'halus', 10, false);
  const titik = hitungJedaKarakter('.', 'a', 'halus', 10, false);
  const elipsis = hitungJedaKarakter('.', '.', 'halus', 10, false);
  assert.ok(koma > normal, 'Koma lebih pelan dari huruf biasa');
  assert.ok(titik > koma, 'Akhir kalimat lebih pelan dari koma');
  assert.ok(elipsis > titik, 'Elipsis punya jeda napas paling terasa');

  const kode = hitungJedaKarakter('x', 'y', 'halus', 10, true);
  assert.ok(kode < normal, 'Di dalam blok kode mengalir lebih cepat');
  assert.equal(dalamBlokKode('```js\nconst a = 1;'), true);
  assert.equal(dalamBlokKode('```js\nconst a = 1;\n```'), false);

  const panjang = hitungJedaKarakter('a', 'b', 'halus', 600, false);
  assert.ok(panjang < normal, 'Buffer panjang otomatis mengejar kecepatan');
  assert.equal(hitungJedaKarakter('.', 'a', 'instan', 10, false), 0);
  assert.equal(adalahKarakterPolosAman('a'), true);
  assert.equal(adalahKarakterPolosAman('*'), false);
  assert.equal(adalahKarakterPolosAman('<'), false);
});

await uji('3. Koreografi deteksi baris ekspresi saat streaming', () => {
  assert.equal(pisahEkspresiAwalStream('*memiringkan kepala', { selesaiStream: false }).status, 'menunggu');
  const lengkap = pisahEkspresiAwalStream('*memiringkan kepala lembut*\nHalo.', { selesaiStream: false });
  assert.equal(lengkap.status, 'lengkap');
  assert.equal(lengkap.ekspresi, 'memiringkan kepala lembut');
  assert.equal(lengkap.dialog, 'Halo.');

  const disc = pisahEkspresiAwalStream('-# _*"menutup buku pelan"*_\nSelamat malam.', { selesaiStream: false });
  assert.equal(disc.status, 'lengkap');
  assert.equal(disc.ekspresi, 'menutup buku pelan');
  assert.equal(disc.dialog, 'Selamat malam.');

  assert.equal(pisahEkspresiAwalStream('**Judul tebal** lanjut', { selesaiStream: false }).status, 'none');
  assert.equal(pisahEkspresiAwalStream('* item daftar', { selesaiStream: false }).status, 'none');
});

await uji('4. Siklus rAF penuh: ekspresi -> jeda napas -> .as-silk-ch -> cap DOM -> settled', () => {
  const raf = buatSimRaf();
  try {
    document.getElementById('wrap').innerHTML =
      '<article class="as-row as-row-ai"><div class="as-bubble as-bubble-ai"><div class="as-bubble-body" id="b"></div></div></article>';
    const el = document.getElementById('b');
    const row = el.closest('.as-row');
    let selesaiDipanggil = 0;

    const teks = '*tersenyum kecil dengan tenang*\nMalam ini cukup sunyi untuk bercerita pelan.';
    const ctrl = buatPengontrolReveal({
      elemen: el,
      renderMarkdown: t => renderMarkdownAsisten(t),
      mode: 'halus',
      onSelesai: () => { selesaiDipanggil++; },
    });

    ctrl.dorongTarget(teks, { selesai: true });
    assert.ok(row.classList.contains('as-msg-revealing'));

    /* Frame 1: baris ekspresi muncul duluan + jeda napas */
    raf.maju(1000);
    const exprEl = el.querySelector('.as-expr-line');
    assert.ok(exprEl && exprEl.classList.contains('as-expr-enter'), 'Ekspresi wajib melayang masuk lebih dulu');
    assert.ok(el.querySelector('.as-silk-caret'), 'Ambient caret wajib muncul saat reveal');
    assert.ok(!el.textContent.includes('Malam ini'), 'Dialog belum boleh muncul sebelum jeda napas selesai');

    /* Frame selama jeda napas (sebelum +230ms) tetap menunggu */
    raf.maju(1150);
    assert.ok(!el.textContent.includes('Malam ini'), 'Jeda napas harus terjaga');

    /* Setelah jeda napas -> dialog mulai muncul per huruf dengan .as-silk-ch */
    let t = 1260;
    raf.maju(t);
    assert.ok(el.textContent.includes('M') && !el.textContent.includes('bercerita'));

    for (let i = 0; i < 6; i++) {
      t += 40;
      raf.maju(t);
    }
    assert.ok(el.querySelectorAll('.as-silk-ch').length >= 1, 'Ekor huruf terbaru memakai .as-silk-ch');

    /* Jalankan sampai selesai dan pastikan DOM span dirapikan (<=18) & final bersih */
    let maxSpan = 0;
    for (let i = 0; i < 120 && ctrl.status().aktif; i++) {
      t += 50;
      raf.maju(t);
      maxSpan = Math.max(maxSpan, el.querySelectorAll('.as-silk-ch').length);
    }
    assert.ok(maxSpan <= 18, `Jumlah span .as-silk-ch wajib dibatasi (max=${maxSpan})`);
    assert.equal(selesaiDipanggil, 1);
    assert.equal(el.querySelectorAll('.as-silk-ch').length, 0, 'Teks final bersih tanpa span sementara');
    assert.equal(el.querySelector('.as-silk-caret'), null, 'Caret hilang saat selesai');
    assert.ok(row.classList.contains('as-msg-settled'), 'Row beralih ke .as-msg-settled untuk staggered reveal');
    assert.ok(el.textContent.includes('Malam ini cukup sunyi untuk bercerita pelan.'));
  } finally {
    raf.hapus();
  }
});

await uji('5. Anti-XSS, tap-to-finish, lanjutkanDari, & prefers-reduced-motion', () => {
  const raf = buatSimRaf();
  try {
    document.getElementById('wrap').innerHTML =
      '<article class="as-row as-row-ai"><div class="as-bubble as-bubble-ai"><div class="as-bubble-body" id="b2"></div></div></article>';
    const el = document.getElementById('b2');
    const hostil = 'Halo <img src=x onerror=alert(1)> dunia!';
    const ctrl = buatPengontrolReveal({
      elemen: el,
      renderMarkdown: t => renderMarkdownAsisten(t),
      mode: 'cepat',
    });
    ctrl.dorongTarget(hostil, { selesai: true });
    let t = 0;
    for (let i = 0; i < 6; i++) {
      t += 20;
      raf.maju(t);
      assert.equal(el.querySelector('img'), null, 'Tidak boleh menyisipkan elemen XSS selama animasi');
    }
    ctrl.selesaikanSekarang();
    assert.equal(el.querySelector('img'), null, 'Tidak boleh menyisipkan elemen XSS di akhir');
    assert.ok(el.innerHTML.includes('&lt;img'));

    /* lanjutkanDari melanjutkan tanpa mengulang dari 0 */
    const ctrl2 = buatPengontrolReveal({
      elemen: el,
      renderMarkdown: t => renderMarkdownAsisten(t),
      mode: 'cepat',
    });
    ctrl2.lanjutkanDari(el, 'Awal teks dan lanjutannya.', 10);
    assert.ok(el.textContent.includes('Awal teks'));
    assert.equal(ctrl2.status().panjangTampil, 10);
    ctrl2.batalkan();
    assert.equal(ctrl2.status().aktif, false);

    /* prefers-reduced-motion: reduce -> otomatis instan */
    window.matchMedia = q => ({ matches: String(q).includes('prefers-reduced-motion') });
    const ctrlRm = buatPengontrolReveal({
      elemen: el,
      renderMarkdown: t => renderMarkdownAsisten(t),
      mode: 'halus',
    });
    ctrlRm.dorongTarget('Langsung muncul tanpa animasi.', { selesai: true });
    assert.equal(ctrlRm.status().mode, 'instan');
    assert.equal(ctrlRm.status().aktif, false);
    assert.ok(el.textContent.includes('Langsung muncul tanpa animasi.'));
  } finally {
    raf.hapus();
  }
});

await uji('6. Persistensi animasiTeks, UI Setelan, CSS keyframes, & netralitas layar chat', () => {
  assert.equal(ambilPrefAsisten().animasiTeks, 'halus');
  ubahPrefAsisten({ animasiTeks: 'cepat' });
  assert.equal(ambilPrefAsisten().animasiTeks, 'cepat');
  ubahPrefAsisten({ animasiTeks: 'ngasal' });
  assert.equal(ambilPrefAsisten().animasiTeks, 'halus');

  const wrap = document.getElementById('wrap');
  wrap.innerHTML = renderAsisten();
  tanganiKlikAsisten({ target: wrap.querySelector('[data-as="buka-setelan"]') });
  const htmlSetelan = wrap.innerHTML;
  assert.ok(htmlSetelan.includes('name="animasiTeks"'), 'Setelan Asisten memuat pilihan Animasi Teks');
  assert.ok(htmlSetelan.includes('Halus') && htmlSetelan.includes('Cepat') && htmlSetelan.includes('Instan'));

  /* Tutup setelan dan cek layar chat utama tetap 100% netral */
  tanganiKlikAsisten({ target: wrap.querySelector('[data-as="tutup-overlay"]') });
  const htmlChat = wrap.innerHTML;
  for (const bocor of ['Owner', 'Mode Tamu', 'Mode Hira', '🔒', 'as-msg-revealing']) {
    assert.ok(!htmlChat.includes(bocor), `Layar chat utama tidak boleh membocorkan "${bocor}"`);
  }

  const css = fs.readFileSync('docs/styles/asisten.css', 'utf8');
  for (const key of [
    '@keyframes asSilkChIn',
    '@keyframes asExprEnter',
    '@keyframes asSilkCaretPulse',
    '@keyframes asRowEnter',
    '@keyframes asAvSwap',
    '@keyframes asStreamGlow',
    '@keyframes asItemGlideIn',
    '.as-msg-revealing',
    '.as-msg-settled',
    '.as-silk-caret',
  ]) {
    assert.ok(css.includes(key), `CSS wajib memuat ${key}`);
  }
  assert.ok(css.includes('.as-silk-ch,\n  .as-silk-caret'), 'prefers-reduced-motion wajib mematikan animasi baru');
});

await uji('7. Paritas i18n EN/JA untuk seluruh kunci Animasi Teks', () => {
  const kunci = [
    'Animasi Teks',
    'Halus',
    'Cepat',
    'Instan',
    'Kecepatan muncul per huruf saat AI membalas. Otomatis instan jika mode kurangi animasi perangkat aktif.',
  ];
  for (const k of kunci) {
    assert.ok(EN[k], `Kunci EN hilang: "${k}"`);
    assert.ok(JA[k], `Kunci JA hilang: "${k}"`);
  }
});

console.log(`\nSelesai: ${lulus} lulus, 0 gagal`);
