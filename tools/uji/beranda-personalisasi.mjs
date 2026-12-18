/**
 * Uji otomatis Beranda #4 & #5:
 * - Hero Live Minimalist Clock (mati / tipis / mono) & Custom Quote/Mantra
 * - Gaya Permukaan Kartu (kaca / bening / garis)
 * - Preset Suasana 1-Ketuk (Zen Minimalis / Produktif / Kreatif)
 * - Pengelola Widget (tampilkan/sembunyikan, geser naik/turun, reset urutan)
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const baca = rel => readFileSync(resolve(ROOT, rel), 'utf8');
const muat = rel => import(pathToFileURL(resolve(ROOT, rel)).href);

const html = baca('docs/index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
const dom = new JSDOM(html, { url: 'https://hara.local/' });
globalThis.window = dom.window;
globalThis.self = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.sessionStorage = dom.window.sessionStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.Element = dom.window.Element;
globalThis.Event = dom.window.Event;
globalThis.CustomEvent = dom.window.CustomEvent;
globalThis.MouseEvent = dom.window.MouseEvent;
globalThis.KeyboardEvent = dom.window.KeyboardEvent;
globalThis.requestAnimationFrame = cb => setTimeout(cb, 0);
globalThis.cancelAnimationFrame = id => clearTimeout(id);
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });

// Ekstrak ?v= dari docs/home/beranda.js agar semua impor berbagi 1 instance ESM yang sama!
const verMatch = baca('docs/home/beranda.js').match(/\?v=(\d+)/);
const qs = verMatch ? `?v=${verMatch[1]}` : '';
const muatV = rel => import(pathToFileURL(resolve(ROOT, rel)).href + qs);

const { registerViews, go } = await muatV('docs/core/router.js');
const temaMod = await muatV('docs/home/beranda-tema.js');
const berandaMod = await muat('docs/home/beranda.js');
const aturMod = await muatV('docs/home/beranda-atur.js');

let lolos = 0;
let gagal = 0;
async function tes(nama, fn) {
  try {
    await fn();
    lolos++;
    console.log('✓', nama);
  } catch (err) {
    gagal++;
    console.error('✗', nama);
    console.error(' ', err.stack || err.message);
  }
}

registerViews({ home: berandaMod.berandaView }, { home: 'Beranda' });
berandaMod.mulaiBeranda();
go('home', { segar: true });
await new Promise(r => setTimeout(r, 20));

await tes('Normalisasi hero, gaya permukaan kartu, urutan widget, & kompatibilitas mundur', () => {
  const n = temaMod.normalisasiTemaBeranda({
    hero: { jam: 'tidak-valid', quoteKustom: '  ' + 'A'.repeat(150) + '  ' },
    kartu: { gaya: 'acak', bento: false },
    widget: { urutan: ['lanjut', 'lanjut', 'ngawur', 'musik'] },
  });
  assert.equal(n.hero.jam, 'mati');
  assert.equal(n.hero.quoteKustom.length, 120);
  assert.equal(n.kartu.gaya, 'kaca');
  assert.equal(n.widget.tampil.bento, false, 'Legacy kartu.bento=false tersinkron ke widget.tampil.bento');
  assert.equal(n.kartu.bento, false);
  assert.deepEqual(n.widget.urutan.slice(0, 2), ['lanjut', 'musik']);
  assert.equal(n.widget.urutan.length, 25, 'Semua 25 slot widget selalu lengkap tanpa duplikat');
});

await tes('Jam Live Minimalis, Quote Kustom, & Gaya Permukaan Kartu berubah live di DOM', () => {
  aturMod.bukaAturBeranda({ tab: 'aksen' });
  const sh = document.getElementById('bh-atur-bg');
  assert.ok(sh, 'Sheet Atur Beranda terbuka');

  // Aktifkan Jam Tipis -> lalu Mono
  sh.querySelector('[data-bha-set="hero.jam"][data-val="tipis"]')?.click();
  let jamEl = document.getElementById('bh-jam');
  assert.ok(jamEl?.classList.contains('bh-jam-tipis'), 'Jam Tipis Modern tampil di Hero');
  assert.match(document.getElementById('bh-jam-hm')?.textContent || '', /^\d{2}:\d{2}$/);

  sh.querySelector('[data-bha-set="hero.jam"][data-val="mono"]')?.click();
  jamEl = document.getElementById('bh-jam');
  assert.ok(jamEl?.classList.contains('bh-jam-mono'), 'Jam Mono Retro tampil di Hero');

  // Isi Quote / Mantra Kustom
  const qIn = sh.querySelector('[data-bha-quote]');
  qIn.value = 'Pelan tapi pasti, satu karya setiap hari.';
  qIn.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  assert.equal(document.getElementById('bh-quote')?.textContent, 'Pelan tapi pasti, satu karya setiap hari.');

  // Ubah Gaya Permukaan Kartu -> bening -> garis
  sh.querySelector('[data-bha-set="kartu.gaya"][data-val="bening"]')?.click();
  assert.ok(document.getElementById('bh-root')?.classList.contains('bh-surf-bening'));
  sh.querySelector('[data-bha-set="kartu.gaya"][data-val="garis"]')?.click();
  assert.ok(document.getElementById('bh-root')?.classList.contains('bh-surf-garis'));
  aturMod.tutupAturBeranda();
});

await tes('Preset Suasana 1-Ketuk (Zen Minimalis, Produktif, Kreatif) langsung mengubah urutan & gaya', () => {
  aturMod.bukaAturBeranda({ tab: 'widget' });
  const sh = document.getElementById('bh-atur-bg');
  assert.equal(sh.querySelectorAll('[data-bha-preset-gaya]').length, 3, 'Ada 3 kartu preset suasana');

  // Zen Minimalis: ultra-glass, bento & lanjut tersembunyi
  sh.querySelector('[data-bha-preset-gaya="zen"]')?.click();
  assert.ok(document.getElementById('bh-root')?.classList.contains('bh-surf-bening'));
  assert.equal(document.querySelector('[data-bh-widget="bento"]')?.hidden, true);
  assert.equal(document.querySelector('[data-bh-widget="lanjut"]')?.hidden, true);

  // Kreatif: lanjut naik ke urutan #2 setelah spotlight, jam mono aktif
  sh.querySelector('[data-bha-preset-gaya="kreatif"]')?.click();
  const urutanDom = [...document.querySelectorAll('#bh-tumpuk > [data-bh-widget]')].map(x => x.dataset.bhWidget);
  assert.deepEqual(urutanDom.slice(0, 3), ['spotlight', 'lanjut', 'musik']);
  assert.ok(document.getElementById('bh-jam')?.classList.contains('bh-jam-mono'));
  assert.equal(document.querySelector('[data-bh-widget="lanjut"]')?.hidden, false);

  // Produktif: agenda & bento tepat di bawah spotlight
  sh.querySelector('[data-bha-preset-gaya="produktif"]')?.click();
  const urutanProd = [...document.querySelectorAll('#bh-tumpuk > [data-bh-widget]')].map(x => x.dataset.bhWidget);
  assert.deepEqual(urutanProd.slice(0, 3), ['spotlight', 'agenda', 'bento']);
  aturMod.tutupAturBeranda();
});

await tes('Pengelola Widget: geser naik/turun, toggle On/Off, & Reset urutan awal', () => {
  aturMod.bukaAturBeranda({ tab: 'widget' });
  const sh = document.getElementById('bh-atur-bg');

  // Reset urutan ke default dulu
  sh.querySelector('[data-bha="reset-widget"]')?.click();
  let urutanDom = [...document.querySelectorAll('#bh-tumpuk > [data-bh-widget]')].map(x => x.dataset.bhWidget);
  assert.deepEqual(urutanDom, ['spotlight', 'sahabat', 'ringkas', 'fokus', 'musik', 'agenda', 'bento', 'lanjut', 'kenangan', 'coretan', 'habit', 'kilas', 'alat', 'rekam', 'inbox', 'sambung', 'belajar', 'ruang', 'target', 'rutin', 'coretan2', 'coretan3', 'semat1', 'semat2', 'semat3']);

  // Geser 'agenda' naik 1 posisi (sebelum 'musik')
  sh.querySelector('[data-bha-wmove="agenda:-1"]')?.click();
  urutanDom = [...document.querySelectorAll('#bh-tumpuk > [data-bh-widget]')].map(x => x.dataset.bhWidget);
  assert.deepEqual(urutanDom.slice(0, 6), ['spotlight', 'sahabat', 'ringkas', 'fokus', 'agenda', 'musik']);

  // Matikan widget 'musik' via checkbox
  const chkMusik = sh.querySelector('[data-bha-wchk="musik"]');
  chkMusik.checked = false;
  chkMusik.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  assert.equal(document.querySelector('[data-bh-widget="musik"]')?.hidden, true);

  // Reset urutan mengembalikan 10 widget utama tampil, 3 ekstra nonaktif, & urutan awal
  sh.querySelector('[data-bha="reset-widget"]')?.click();
  assert.equal(document.querySelector('[data-bh-widget="musik"]')?.hidden, false);
  assert.equal(document.querySelector('[data-bh-widget="sahabat"]')?.hidden, false);
  assert.equal(document.querySelector('[data-bh-widget="ringkas"]')?.hidden, false);
  assert.equal(document.querySelector('[data-bh-widget="fokus"]')?.hidden, false);
  assert.equal(document.querySelector('[data-bh-widget="kenangan"]')?.hidden, false);
  assert.equal(document.querySelector('[data-bh-widget="coretan"]')?.hidden, true);
  assert.equal(document.querySelector('[data-bh-widget=rekam]')?.hidden, true);
  assert.equal(document.querySelector('[data-bh-widget=inbox]')?.hidden, true);
  urutanDom = [...document.querySelectorAll('#bh-tumpuk > [data-bh-widget]')].map(x => x.dataset.bhWidget);
  assert.deepEqual(urutanDom, ['spotlight', 'sahabat', 'ringkas', 'fokus', 'musik', 'agenda', 'bento', 'lanjut', 'kenangan', 'coretan', 'habit', 'kilas', 'alat', 'rekam', 'inbox', 'sambung', 'belajar', 'ruang', 'target', 'rutin', 'coretan2', 'coretan3', 'semat1', 'semat2', 'semat3']);
  aturMod.tutupAturBeranda();
});

await tes('Inbox: jenis dan tanggal', async()=>{
  const {isiInbox} = await muat('docs/home/inbox.js');
  const {uraiTugas} = await muat('docs/notes/pengingat.js');
  assert.equal(isiInbox('   ','auto'),null);
  assert.equal(isiInbox('https://example.org','auto').jenis,'tautan');
  assert.deepEqual(isiInbox('[ ] Susun rencana','auto'),{jenis:'todo',teks:'Susun rencana'});
  assert.equal(isiInbox('Rapat','pengingat','2027-02-29'),null);
  assert.equal(uraiTugas(isiInbox('Rapat','pengingat','2027-02-28').teks).sisa,'Rapat');
});

console.log(`\nHasil uji Personalisasi Beranda (#4 & #5): ${lolos} lolos, ${gagal} gagal`);
if (gagal > 0) process.exit(1);
process.exit(0);
