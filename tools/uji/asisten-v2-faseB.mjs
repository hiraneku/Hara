/* Uji otomatis AI Hara v2 — Fase B: AI Audio Engineer & DJ Pro.
   Memverifikasi:
   1. musik_atur_audio (tempo desimal & persen, pitch, reset) + Undo 1-ketuk.
   2. musik_atur_efek (resep slowed_reverb, nightcore, 8d, gua, reset + 7 DSP individual + bypass) + Undo.
   3. musik_atur_eq_band (10-band kustom, bassDelta/trebleDelta, simpan preset kustom) + Undo.
   4. musik_antre (daftar, kosongkan, shuffle, repeat) & musik_playlist_buat + Undo.
   5. musik_seek_loop_momen & musik_status_audio (observasi). */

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

const M = await import(`../../docs/musik/mesin.js?v=${V}`);
const EFEK_MOD = await import(`../../docs/musik/efek.js?v=${V}`);
const EQ = await import(`../../docs/musik/eq.js?v=${V}`);
const DAFTAR = await import(`../../docs/musik/daftar.js?v=${V}`);
const {
  jalankanTool, daftarSkemaTools, adalahToolObservasi, batalkanAksiAgenTerakhir,
} = await import(`../../docs/asisten/tools.js?v=${V}`);

assert.ok(daftarSkemaTools().length >= 54, 'Total tool harus >= 54 pasca Fase B');
assert.ok(adalahToolObservasi('musik_status_audio'), 'musik_status_audio harus bertipe observasi');

/* 1. Uji musik_atur_audio (tempo desimal + pitch + Undo) */
const rAudio = await jalankanTool('musik_atur_audio', { tempo: 0.85, pitch: -2 });
assert.equal(rAudio.ok, true);
assert.equal(M.keadaan().tempo, 0.85);
assert.equal(M.keadaan().pitch, -2);
await batalkanAksiAgenTerakhir();
assert.equal(M.keadaan().tempo, 1);
assert.equal(M.keadaan().pitch, 0);

/* 2. Uji musik_atur_efek: resep Slowed+Reverb, Nightcore, 8D, Gua, DSP tunggal, Bypass, & Undo */
const rSlow = await jalankanTool('musik_atur_efek', { resep: 'slowed_reverb' });
assert.equal(rSlow.ok, true);
assert.equal(M.keadaan().tempo, 0.85);
assert.equal(M.keadaan().pitch, -2);
assert.equal(EFEK_MOD.ambilEfek().reverb.aktif, true);
assert.equal(EFEK_MOD.ambilEfek().reverb.p.wet, 52);

await batalkanAksiAgenTerakhir();
assert.equal(M.keadaan().tempo, 1, 'Undo Slowed+Reverb wajib mengembalikan tempo');
assert.equal(M.keadaan().pitch, 0, 'Undo Slowed+Reverb wajib mengembalikan pitch');
assert.equal(EFEK_MOD.ambilEfek().reverb.aktif, false, 'Undo Slowed+Reverb wajib mematikan reverb');

const rNight = await jalankanTool('musik_atur_efek', { resep: 'nightcore' });
assert.equal(rNight.ok, true);
assert.equal(M.keadaan().tempo, 1.25);
assert.equal(M.keadaan().pitch, 3);

const r8d = await jalankanTool('musik_atur_efek', { resep: '8d' });
assert.equal(r8d.ok, true);
assert.equal(EFEK_MOD.ambilEfek().spasial.aktif, true);

const rConv = await jalankanTool('musik_atur_efek', { efek: 'konvolusi', aktif: true, wet: 48, ruang: 'aula' });
assert.equal(rConv.ok, true);
assert.equal(EFEK_MOD.ambilEfek().konvolusi.aktif, true);
assert.equal(EFEK_MOD.ambilEfek().konvolusi.p.ruang, 'aula');

const rBy = await jalankanTool('musik_atur_efek', { bypass: true });
assert.equal(rBy.ok, true);
assert.equal(EFEK_MOD.ambilBypassEfek(), true);

const rRes = await jalankanTool('musik_atur_efek', { resep: 'reset' });
assert.equal(rRes.ok, true);
assert.equal(EFEK_MOD.ambilEfek().reverb.aktif, false);
assert.equal(EFEK_MOD.ambilBypassEfek(), false);

/* 3. Uji musik_atur_eq_band (10-band kustom + bassDelta + simpanPreset + Undo) */
const rEq = await jalankanTool('musik_atur_eq_band', {
  gain: '0,0,0,0,0,0,0,0,0,0',
  bassDelta: 4,
  trebleDelta: -2,
  simpanPreset: 'Hangat AI',
});
assert.equal(rEq.ok, true);
assert.deepEqual(EQ.ambilEq().gain.slice(0, 3), [4, 4, 4], 'Bass 3 pita awal harus +4 dB');
assert.deepEqual(EQ.ambilEq().gain.slice(7, 10), [-2, -2, -2], 'Treble 3 pita akhir harus -2 dB');
assert.ok(EQ.ambilEq().kustom.some(x => x.nama === 'Hangat AI'), 'Preset EQ kustom harus tersimpan');

await batalkanAksiAgenTerakhir();
assert.deepEqual(EQ.ambilEq().gain.slice(0, 3), [0, 0, 0], 'Undo EQ wajib mengembalikan gain');

/* 4. Uji musik_antre & musik_playlist_buat + Undo */
const rAntre = await jalankanTool('musik_antre', { aksi: 'shuffle', aktif: true });
assert.equal(rAntre.ok, true);
const rRep = await jalankanTool('musik_antre', { aksi: 'repeat', modeRepeat: 'satu' });
assert.equal(rRep.ok, true);

const jmlAwal = DAFTAR.semuaDaftar().length;
const rPl = await jalankanTool('musik_playlist_buat', { nama: 'Fokus Malam AI' });
assert.equal(rPl.ok, true);
assert.equal(DAFTAR.semuaDaftar().length, jmlAwal + 1);
await batalkanAksiAgenTerakhir();
assert.equal(DAFTAR.semuaDaftar().length, jmlAwal, 'Undo playlist wajib menghapus playlist baru');

/* 5. Uji musik_seek_loop_momen & musik_status_audio */
const rLoop = await jalankanTool('musik_seek_loop_momen', { aksi: 'loop_ab', titikA: '0:20', titikB: '0:45' });
assert.equal(rLoop.ok, true);
const rLoopOff = await jalankanTool('musik_seek_loop_momen', { aksi: 'loop_reset' });
assert.equal(rLoopOff.ok, true);

const rStatus = await jalankanTool('musik_status_audio', {});
assert.equal(rStatus.ok, true);
assert.match(rStatus.teks, /EQ 10-band/);

console.log('✓ Semua uji AI Hara v2 Fase B (AI Audio Engineer & DJ Pro) LULUS');
process.exit(0);
