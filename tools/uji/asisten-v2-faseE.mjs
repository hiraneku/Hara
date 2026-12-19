/* Uji otomatis AI Hara v2 — Fase E: Deep Creative Co-Pilot (Foto, Piksel, Renamer Pro),
   Multimodal Cloud Vision (`image_url` + auto-retry fallback), & AI Routines. */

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

const { daftarPresetKustom, adaResepTersalin } = await import(`../../docs/foto/preset.js?v=${V}`);
const {
  simpanSetelanLlm, jalankanInferensiLlm, validasiDataUrlGambar, lampirkanGambarKePesanVision,
} = await import(`../../docs/asisten/mesin-llm.js?v=${V}`);
const {
  jalankanTool, daftarSkemaTools, adalahToolObservasi, batalkanAksiAgenTerakhir,
} = await import(`../../docs/asisten/tools.js?v=${V}`);

assert.ok(daftarSkemaTools().length >= 64, 'Total tool harus >= 64 pasca Fase E');
assert.ok(adalahToolObservasi('renamer_pipeline_pro'), 'renamer_pipeline_pro harus bertipe observasi');

/* 1. Uji foto_preset_simpan + Undo */
const rFoto = await jalankanTool('foto_preset_simpan', {
  nama: 'Senja Kyoto AI',
  gaya: 'kodak',
  warmth: 24,
  grain: 22,
});
assert.equal(rFoto.ok, true);
assert.ok(daftarPresetKustom().some(p => p.nama === 'Senja Kyoto AI'), 'Preset harus tersimpan nyata di Studio Foto');
assert.equal(adaResepTersalin(), true, 'Resep harus siap ditempel');

await batalkanAksiAgenTerakhir();
assert.ok(!daftarPresetKustom().some(p => p.nama === 'Senja Kyoto AI'), 'Undo harus menghapus preset kustom foto');

/* 2. Uji piksel_proyek_lanjut (32x32 multi-layer) */
const rPik = await jalankanTool('piksel_proyek_lanjut', {
  aksi: 'buat_multilayer',
  nama: 'Karakter RPG AI',
  ukuran: 32,
  layers: 'Latar,Garis,Warna,Sorotan',
});
assert.equal(rPik.ok, true);
assert.equal(rPik.data.ukuran, 32);
assert.deepEqual(rPik.data.layers, ['Latar', 'Garis', 'Warna', 'Sorotan']);

/* 3. Uji renamer_pipeline_pro (romaji + slug + nomor arabic) */
const rRen = await jalankanTool('renamer_pipeline_pro', {
  daftarNama: 'さくら Foto Liburan.JPG, Catatan Rapat Final.pdf',
  awalan: 'hara_',
  gayaNomor: 'arabic',
  slug: true,
  romaji: true,
});
assert.equal(rRen.ok, true);
assert.equal(rRen.data.diff.length, 2);
assert.match(rRen.data.diff[0].sesudah, /^hara_01_sakura-foto-liburan\.JPG$/);
assert.match(rRen.data.diff[1].sesudah, /^hara_02_catatan-rapat-final\.pdf$/);

/* 4. Uji AI Routines (daftar, jalankan bawaan, buat kustom, proteksi bawaan, Undo) */
const rList = await jalankanTool('rutinitas_kelola', { aksi: 'daftar' });
assert.equal(rList.ok, true);
assert.match(rList.teks, /Ritual Pagi/);
assert.match(rList.teks, /Mode Belajar/);

const rRun = await jalankanTool('rutinitas_kelola', { aksi: 'jalankan', nama: 'mode_belajar' });
assert.equal(rRun.ok, true);
assert.match(rRun.teks, /AI Routine "Mode Belajar" dijalankan/);

const rBuat = await jalankanTool('rutinitas_kelola', {
  aksi: 'buat',
  nama: 'Cek Fokus Cepat',
  deskripsi: 'Pomodoro 20m + ringkas hari',
  langkahJson: JSON.stringify([
    { tool: 'fokus_mulai', args: { menit: 20 } },
    { tool: 'ringkasan_hari', args: {} },
  ]),
});
assert.equal(rBuat.ok, true);

const rTolakBawaan = await jalankanTool('rutinitas_kelola', { aksi: 'hapus', nama: 'ritual_pagi' });
assert.equal(rTolakBawaan.ok, false, 'Rutinitas bawaan tidak boleh dihapus');

const rRunKustom = await jalankanTool('rutinitas_kelola', { aksi: 'jalankan', nama: 'Cek Fokus Cepat' });
assert.equal(rRunKustom.ok, true);

await batalkanAksiAgenTerakhir();

/* 5. Uji Multimodal Cloud Vision: validasi ketat anti-SSRF + kirim image_url + auto-retry fallback 400 */
const imgValid = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
assert.equal(validasiDataUrlGambar(imgValid), imgValid);
assert.equal(validasiDataUrlGambar('http://127.0.0.1/secret.png'), '', 'URL http biasa wajib ditolak demi anti-SSRF');
assert.equal(validasiDataUrlGambar('javascript:alert(1)'), '', 'Payload XSS wajib ditolak');

const { pesan: pVis, adaGambar } = lampirkanGambarKePesanVision(
  [{ role: 'system', content: 'Sys' }, { role: 'user', content: 'Apa isi gambar ini?' }],
  [imgValid]
);
assert.equal(adaGambar, true);
assert.ok(Array.isArray(pVis[1].content));
assert.equal(pVis[1].content[1].type, 'image_url');
assert.equal(pVis[1].content[1].image_url.url, imgValid);

/* Simulasi auto-retry fallback Vision (percobaan 1 dengan image_url -> HTTP 400 -> percobaan 2 teks biasa -> 200 OK) */
simpanSetelanLlm({
  sumberLlm: 'endpoint',
  endpointAktif: true,
  endpointUrl: 'https://router.bynara.id/v1/chat/completions',
  endpointModel: 'vision-test-model',
  endpointApiKey: 'test-key',
  thinkingMode: 'otomatis',
});
const payloadLog = [];
const fetchAsli = globalThis.fetch;
globalThis.fetch = async (_url, init) => {
  const body = JSON.parse(init.body);
  payloadLog.push(body);
  if (Array.isArray(body.messages.at(-1).content)) {
    return {
      ok: false,
      status: 400,
      headers: { get: () => 'application/json' },
      text: async () => JSON.stringify({ error: { message: 'image_url not supported' } }),
    };
  }
  return {
    ok: true,
    status: 200,
    headers: { get: () => 'application/json' },
    json: async () => ({ choices: [{ message: { content: 'Fallback teks berhasil.' } }] }),
  };
};
try {
  const resVis = await jalankanInferensiLlm({
    pesan: [{ role: 'user', content: 'Jelaskan foto ini' }],
    gambarUrls: [imgValid],
  });
  assert.equal(resVis.ok, true);
  assert.equal(resVis.teks, 'Fallback teks berhasil.');
  assert.ok(Array.isArray(payloadLog[0].messages.at(-1).content), 'Request pertama harus mengirim format multimodal image_url');
  assert.equal(typeof payloadLog.at(-1).messages.at(-1).content, 'string', 'Request retry terakhir harus fallback ke string teks');
} finally {
  globalThis.fetch = fetchAsli;
}

console.log('✓ Semua uji AI Hara v2 Fase E (Deep Creative Co-Pilot + Multimodal Cloud Vision + AI Routines) LULUS');
process.exit(0);
