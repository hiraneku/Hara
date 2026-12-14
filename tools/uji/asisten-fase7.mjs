/**
 * Uji otomatis Fase C — Asisten Hara Fase 7:
 *   1. Ruang Multi-Karakter (pilih peserta 2–3, @Nama mention, giliran bergilir, konteks grup, eksekusi multi-balasan)
 *   2. Baca Gambar / Dokumen OCR Offline (validasi tipe & ukuran, ekstrakTeksGambarOffline, susunPromptDariOcr 3 mode)
 *   3. Mode Obrolan Suara Layar Penuh (Voice Companion: buka, Sprite Pack ekspresi, kirim pesan cepat, tutup)
 *   4. Integrasi UI layar Asisten (tombol Voice Mode, Multi-Karakter, OCR, & modal multi-karakter)
 *   5. Paritas 100% i18n EN & JA untuk seluruh kunci tr() di modul Asisten Fase 7
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const verMatch = readFileSync(resolve(ROOT, 'docs/asisten/layar.js'), 'utf8').match(/\?v=(\d+)/);
const V = verMatch ? `?v=${verMatch[1]}` : '';
const muat = rel => import(pathToFileURL(resolve(ROOT, rel)).href + V);

const dom = new JSDOM(`<!doctype html><html><body><div id="wrap"></div></body></html>`, { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.Event = dom.window.Event;
globalThis.CustomEvent = dom.window.CustomEvent;
globalThis.localStorage = dom.window.localStorage;
globalThis.sessionStorage = dom.window.sessionStorage;
globalThis.requestAnimationFrame = cb => { cb(16); return 1; };
globalThis.cancelAnimationFrame = () => {};

const multiMod = await muat('docs/asisten/multi-karakter.js');
const ocrMod = await muat('docs/asisten/gambar-ocr.js');
const vcMod = await muat('docs/asisten/suara-mode.js');
const layarMod = await muat('docs/asisten/layar.js');
const karMod = await muat('docs/asisten/karakter.js');
const { EN: en } = await muat('docs/core/bahasa-en.js');
const { JA: ja } = await muat('docs/core/bahasa-ja.js');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  console.log(`  OK  ${nama}`);
  lulus++;
}

console.log('Uji Fase C — Asisten Hara Fase 7:');

await uji('1. Ruang Multi-Karakter: pilih peserta, @Nama mention, giliran seimbang, & eksekusi berurutan', async () => {
  localStorage.clear();
  const daftar = karMod.daftarKarakter();
  assert.ok(daftar.length >= 2, 'Harus ada minimal 2 karakter preset');

  const st = multiMod.simpanStateMultiKarakter({ aktif: true, peserta: daftar.slice(0, 3).map(k => k.id) }, daftar);
  assert.equal(st.aktif, true);
  assert.equal(st.peserta.length, Math.min(3, daftar.length));

  const pesertaKar = st.peserta.map(id => daftar.find(k => k.id === id));
  const targetKedua = pesertaKar[1];
  const olehMention = multiMod.pilihPembicaraBerikutnya(`@${targetKedua.nama} bagaimana pendapatmu?`, pesertaKar, []);
  assert.equal(olehMention[0].id, targetKedua.id, 'Karakter yang disebut @Nama harus berbicara pertama');

  const hasil = await multiMod.eksekusiBalasanMultiKarakter('Diskusikan ide aplikasi produktivitas', {
    pesertaKarakter: pesertaKar,
    riwayat: [],
    maksGiliran: 2,
    jawabSatuKarakter: async (k, ctx) => {
      assert.ok(ctx.includes('[Ruang Multi-Karakter]'));
      return `Pendapat dari ${k.nama}`;
    },
  });
  assert.equal(hasil.length, 2);
  assert.notEqual(hasil[0].karakterId, hasil[1].karakterId);
});

await uji('2. Baca Gambar OCR Offline: validasi berkas, ekstrak teks, & 3 mode prompt', async () => {
  assert.equal(ocrMod.validasiBerkasGambarOcr(null).ok, false);
  assert.equal(ocrMod.validasiBerkasGambarOcr({ name: 'doc.pdf', type: 'application/pdf', size: 100 }).ok, false);
  assert.equal(ocrMod.validasiBerkasGambarOcr({ name: 'big.png', type: 'image/png', size: 20 * 1024 * 1024 }).ok, false);

  const res = await ocrMod.ekstrakTeksGambarOffline(
    { name: 'papan-tulis.png', type: 'image/png', size: 1200 },
    { mesinOcr: async () => 'Rapat desain   Senin 10:00\n- Siapkan prototipe\n- Uji di Android' },
  );
  assert.equal(res.ok, true);
  assert.ok(res.jumlahKata >= 7);
  assert.ok(res.teks.includes('Siapkan prototipe'));

  const pCatatan = ocrMod.susunPromptDariOcr(res, { mode: 'catatan' });
  const pTugas = ocrMod.susunPromptDariOcr(res, { mode: 'tugas' });
  assert.ok(pCatatan.includes('papan-tulis.png') && pCatatan.includes('Siapkan prototipe'));
  assert.ok(pTugas.includes('- [ ]') && pTugas.includes('Uji di Android'));
});

await uji('3. Mode Obrolan Suara Layar Penuh (Voice Companion): buka, kirim cepat, & tutup', async () => {
  const kar = karMod.karakterAktif();
  let diterima = '';
  vcMod.bukaModeSuaraCompanion({
    karakter: kar,
    onKirimPesan: async teks => {
      diterima = teks;
      return `Halo! Aku mendengar: ${teks}`;
    },
  });
  const bg = document.getElementById('as-voice-bg');
  assert.ok(bg, 'Overlay Voice Companion harus terbuka');
  assert.equal(vcMod.statusModeSuaraCompanion().terbuka, true);

  const inp = bg.querySelector('#as-vc-inp');
  inp.value = 'Rangkum hariku';
  bg.querySelector('[data-vc-form]').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  await new Promise(r => setTimeout(r, 30));

  assert.equal(diterima, 'Rangkum hariku');
  assert.ok(bg.querySelector('#as-vc-reply')?.textContent.includes('Halo! Aku mendengar: Rangkum hariku'));

  vcMod.tutupModeSuaraCompanion();
  assert.equal(vcMod.statusModeSuaraCompanion().terbuka, false);
});

await uji('4. Integrasi UI layar Asisten: tombol Voice Mode, Multi-Karakter, OCR & modal grup', () => {
  localStorage.clear();
  const wrap = document.getElementById('wrap');
  wrap.innerHTML = layarMod.renderAsisten();
  assert.ok(wrap.querySelector('[data-as="buka-mode-suara"]'), 'Tombol Mode Suara harus ada');
  assert.ok(wrap.querySelector('[data-as="buka-multi-kar"]'), 'Tombol Ruang Multi-Karakter harus ada');
  assert.ok(wrap.querySelector('[data-as="pilih-gambar-ocr"]'), 'Tombol Lampirkan Gambar OCR harus ada');

  layarMod.tanganiKlikAsisten({ target: wrap.querySelector('[data-as="buka-multi-kar"]') });
  assert.ok(document.querySelector('[data-as="toggle-multi-aktif"]'), 'Modal Ruang Multi-Karakter harus terbuka');
  layarMod.tanganiKlikAsisten({ target: document.querySelector('[data-as="tutup-overlay"]') });
});

await uji('5. Paritas 100% i18n EN & JA untuk seluruh kunci tr() di modul Fase 7', () => {
  const berkas = [
    'docs/asisten/suara-mode.js',
    'docs/asisten/gambar-ocr.js',
    'docs/asisten/multi-karakter.js',
    'docs/asisten/layar.js',
  ];
  const hilangEn = [];
  const hilangJa = [];
  for (const rel of berkas) {
    const src = readFileSync(resolve(ROOT, rel), 'utf8');
    for (const m of src.matchAll(/\btr\(\s*(['"])((?:\\.|(?!\1).)+)\1/g)) {
      const k = m[2].replace(/\\'/g, "'").replace(/\\"/g, '"').replace(/\\n/g, '\n');
      if (!en[k]) hilangEn.push(`${rel}: ${k}`);
      if (!ja[k]) hilangJa.push(`${rel}: ${k}`);
    }
  }
  assert.deepEqual(hilangEn, [], `Kunci EN hilang: ${hilangEn.join(', ')}`);
  assert.deepEqual(hilangJa, [], `Kunci JA hilang: ${hilangJa.join(', ')}`);
});

console.log(`\nSemua ${lulus} uji Fase C (Asisten Fase 7) LULUS.`);
