/* Uji otomatis AI Hara v2 — Upgrade Tampilan Flagship & Slash Command Palette:
   1. Topbar Brain Status Pill & Welcome Hub v2 (Live Pulse, AI Routines 1-Ketuk, Bento 2x2).
   2. Floating Glass Slash Command Palette (/) + filter real-time + eksekusi `/slowed`.
   3. Kartu Timeline Jejak Langkah Agen (.as-agen-trace + .as-trace-steps + .as-trace-undo).
   4. Audit CSS flagship & prefers-reduced-motion. */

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

const EFEK_MOD = await import(`../../docs/musik/efek.js?v=${V}`);
const {
  renderAsisten, pasangAsistenSetelahRender, tanganiKlikAsisten,
  kirimPesanPengguna, SLASH_COMMANDS,
} = await import(`../../docs/asisten/layar.js?v=${V}`);

const wrap = document.getElementById('wrap');
wrap.innerHTML = renderAsisten();
pasangAsistenSetelahRender();

/* 1. Audit Topbar Brain Pill & Welcome Hub v2 */
assert.ok(wrap.querySelector('.as-brain-pill'), 'Topbar harus menampilkan Brain Status Pill');
assert.ok(wrap.querySelector('.as-welcome-hero'), 'Welcome Hub v2 harus memiliki Hero kaca');
assert.ok(wrap.querySelector('.as-pulse-strip'), 'Welcome Hub v2 harus memiliki Live App Pulse Strip');
assert.ok(wrap.querySelectorAll('.as-rutin-chip').length >= 3, 'Harus menampilkan minimal 3 chip AI Routines 1-ketuk');
assert.equal(wrap.querySelectorAll('.as-v2-card').length, 4, 'Harus menampilkan 4 kartu Capability Showcase Bento');
assert.ok(SLASH_COMMANDS.length >= 10, 'Minimal 10 perintah Slash Command tersedia');

/* 2. Uji Slash Command Palette (/) real-time */
const inp = document.getElementById('as-input');
inp.value = '/slow';
inp.dispatchEvent(new Event('input', { bubbles: true }));
const pop = document.getElementById('as-slash-pop');
assert.ok(pop, 'Mengetik /slow wajib membuka Floating Slash Command Palette');
const items = pop.querySelectorAll('.as-slash-item');
assert.equal(items.length, 1, 'Filter /slow harus menyisakan 1 item (/slowed)');
assert.equal(items[0].dataset.cmd, '/slowed');

/* 3. Uji eksekusi /slowed -> aktifkan DSP + render Kartu Timeline Jejak Agen & tombol Undo */
await kirimPesanPengguna('/slowed');
assert.equal(EFEK_MOD.ambilEfek().reverb.aktif, true, 'Perintah /slowed wajib mengaktifkan reverb DSP');

wrap.innerHTML = renderAsisten();
assert.ok(wrap.querySelector('.as-agen-trace'), 'Balasan perintah agen wajib merender kartu timeline .as-agen-trace');
assert.ok(wrap.querySelector('.as-trace-step'), 'Kartu timeline wajib menampilkan chip langkah bernomor');
assert.ok(wrap.querySelector('.as-trace-undo'), 'Kartu timeline terakhir wajib menampilkan tombol Batalkan (Undo)');

/* 4. Uji klik tombol Undo langsung pada kartu timeline */
const undoBtn = wrap.querySelector('.as-trace-undo');
tanganiKlikAsisten({ target: undoBtn });
assert.equal(EFEK_MOD.ambilEfek().reverb.aktif, false, 'Klik Undo pada kartu timeline wajib mematikan efek reverb');

/* 5. Audit CSS Flagship & prefers-reduced-motion */
const css = fs.readFileSync('docs/styles/asisten.css', 'utf8');
for (const sel of ['.as-brain-pill', '.as-welcome-hero', '.as-pulse-strip', '.as-rutin-chip', '.as-bento-v2', '.as-slash-pop', '.as-trace-undo', 'prefers-reduced-motion']) {
  assert.ok(css.includes(sel), `docs/styles/asisten.css harus memuat ${sel}`);
}

console.log('✓ Semua uji AI Hara v2 — Tampilan Flagship & Slash Command Palette LULUS');
process.exit(0);
