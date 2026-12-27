/* Uji Tahap 20.4 — Pelaporan jejak agen di layar:
   1. Status tiap langkah tampil (berhasil/gagal/loop/alat tak dikenal +
      verifikasi baca-ulang ok/gagal) sebagai penanda, kelas, dan title sebab
      terjemahan; teks galat mentah tidak pernah dirender.
   2. Lencana kejujuran: hasil parsial (20.1, dengan sebab loop/langkah-habis),
      keluaran terpotong (20.1, tampil juga tanpa langkah), klaim tanpa bukti
      (20.3, dengan sebab).
   3. Pesan lama tanpa medan baru tetap render polos; pesan pengguna tidak
      pernah punya jejak.
   4. Medan ikut tersimpan lewat normalisasi simpan.js (pesan & varian) —
      dibuktikan lewat render dari sesi yang dimuat dari storage. */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"></div></body></html>', {
  url: 'http://localhost/',
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
for (const k of ['Event', 'CustomEvent', 'Node', 'Element', 'HTMLElement', 'MouseEvent', 'KeyboardEvent', 'InputEvent', 'FormData', 'Image', 'NodeFilter']) {
  if (dom.window[k]) globalThis[k] = dom.window[k];
}

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)?.[1] || '';
const q = V ? `?v=${V}` : '';

const { buatSesiBaru, pilihSesi, tambahPesan, sesiById, resetCacheAsisten } = await import(`../../docs/asisten/simpan.js${q}`);
const { renderAsisten } = await import(`../../docs/asisten/layar.js${q}`);

console.log('=== UJI 20.4: PELAPORAN JEJAK AGEN DI LAYAR ===');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus += 1;
  console.log(`  OK  ${nama}`);
}

function sesiBaruRender() {
  localStorage.clear();
  resetCacheAsisten();
  const sesi = buatSesiBaru('Uji jejak 20.4');
  pilihSesi(sesi.id);
  return sesi;
}

/* S1 — Pesan lama polos: jejak tampil, tanpa lencana apa pun. */
await uji('1. Jejak lama {tool, ok} render polos tanpa lencana', async () => {
  const sesi = sesiBaruRender();
  tambahPesan(sesi.id, {
    peran: 'assistant',
    teks: 'Sudah kubuatkan catatan Eksperimen Agen.',
    sumber: 'aksi',
    jejakLangkah: [{ langkah: 1, tool: 'catatan_buat', ok: true }],
  });
  const html = renderAsisten();
  assert.ok(html.includes('as-agen-trace'));
  assert.ok(html.includes('catatan_buat'));
  assert.ok(html.includes('berhasil'), 'status langkah tampil di title');
  assert.ok(!html.includes('hasil parsial'));
  assert.ok(!html.includes('klaim tanpa bukti'));
  assert.ok(!html.includes('keluaran terpotong'));
});

/* S2 — Status lengkap tiap langkah; galat mentah tidak bocor. */
await uji('2. Status langkah lengkap: ok/verifikasi/loop/tak dikenal/gagal', async () => {
  const sesi = sesiBaruRender();
  tambahPesan(sesi.id, {
    peran: 'assistant',
    teks: 'Hasil agen uji.',
    sumber: 'aksi',
    jejakLangkah: [
      { langkah: 1, tool: 'catatan_cari', ok: true },
      { langkah: 2, tool: 'catatan_buat', ok: true, verifikasi: 'ok' },
      { langkah: 3, tool: 'catatan_relasi', ok: false, galat: 'loop' },
      { langkah: 4, tool: 'catatan_hantu', ok: false, galat: 'alat-tidak-dikenal' },
      { langkah: 5, tool: 'tugas_tambah', ok: true, verifikasi: 'gagal' },
      { langkah: 6, tool: 'catatan_cari', ok: false, galat: 'Argumen wajib belum terisi untuk catatan_cari: kueri.' },
    ],
  });
  const html = renderAsisten();
  assert.ok(html.includes('as-trace-step'), 'chip langkah tampil');
  assert.ok(html.includes('terverifikasi saat dibaca ulang'), 'title verifikasi ok');
  assert.ok(html.includes('dihentikan: loop'), 'title loop');
  assert.ok(html.includes('alat tidak dikenal'), 'title alat tak dikenal');
  assert.ok(html.includes('verifikasi baca-ulang gagal'), 'title verifikasi gagal');
  assert.ok(html.includes('as-trace-step loop'), 'kelas loop');
  assert.ok(html.includes('as-trace-step gagal'), 'kelas gagal');
  assert.ok(html.includes('as-trace-step verif-gagal'), 'kelas verif-gagal');
  for (const g of ['✓', '↺', '⚠', '✕']) assert.ok(html.includes(g), `penanda ${g} tampil`);
  assert.ok(!html.includes('Argumen wajib belum terisi'), 'teks galat mentah tidak dirender');
  assert.ok(!html.includes('[LOOP'), 'penanda internal tidak bocor');
});

/* S3 — Lencana hasil parsial + klaim tanpa bukti dengan sebab. */
await uji('3. Lencana hasil parsial & klaim tanpa bukti tampil dengan sebab', async () => {
  const sesi = sesiBaruRender();
  tambahPesan(sesi.id, {
    peran: 'assistant',
    teks: 'Sebagian hasil.',
    sumber: 'aksi',
    hasilParsial: true,
    alasanBerhenti: 'langkah-habis',
    klaimTanpaBukti: 'tidak-ada-eksekusi',
    jejakLangkah: [{ langkah: 1, tool: 'catatan_cari', ok: true }],
  });
  const html = renderAsisten();
  assert.ok(html.includes('as-trace-badge parsial'));
  assert.ok(html.includes('hasil parsial'));
  assert.ok(html.includes('langkah agen habis'), 'sebab langkah-habis di title lencana');
  assert.ok(html.includes('as-trace-badge klaim'));
  assert.ok(html.includes('klaim tanpa bukti'));
  assert.ok(html.includes('tidak ada eksekusi tulis berhasil'), 'sebab klaim di title lencana');
});

/* S4 — Terpotong tanpa langkah: blok proses tetap tampil dengan lencana. */
await uji('4. Keluaran terpotong tanpa langkah tetap terlapor', async () => {
  const sesi = sesiBaruRender();
  tambahPesan(sesi.id, {
    peran: 'assistant',
    teks: 'Baik, aku carikan dulu ya.',
    sumber: 'llm',
    alasanBerhenti: 'terpotong',
    jejakLangkah: [],
  });
  const html = renderAsisten();
  assert.ok(html.includes('as-agen-trace'), 'blok proses wajib tampil walau tanpa langkah');
  assert.ok(html.includes('proses agen:'), 'label proses tanpa hitungan langkah');
  assert.ok(html.includes('keluaran terpotong'));
  assert.ok(!html.includes('langkah agen:'), 'label hitungan langkah tidak dipakai');
});

/* S5 — Pesan pengguna tidak pernah punya jejak. */
await uji('5. Pesan pengguna tidak dirender jejaknya', async () => {
  const sesi = sesiBaruRender();
  tambahPesan(sesi.id, {
    peran: 'user',
    teks: 'halo dari pengguna',
    jejakLangkah: [{ langkah: 1, tool: 'catatan_buat', ok: true }],
  });
  const html = renderAsisten();
  assert.ok(html.includes('halo dari pengguna'));
  assert.ok(!html.includes('as-agen-trace'));
});

/* S6 — Medan bertahan lewat storage (normalisasi simpan.js). */
await uji('6. Medan kejujuran & status langkah bertahan setelah disimpan/dimuat', async () => {
  const sesi = sesiBaruRender();
  const tersimpan = tambahPesan(sesi.id, {
    peran: 'assistant',
    teks: 'Pesan tersimpan.',
    sumber: 'aksi',
    hasilParsial: true,
    alasanBerhenti: 'loop',
    klaimTanpaBukti: 'verifikasi-gagal',
    jejakLangkah: [
      { langkah: 1, tool: 'catatan_buat', ok: true, verifikasi: 'gagal' },
      { langkah: 2, tool: 'catatan_cari', ok: false, galat: 'loop' },
    ],
  });
  assert.equal(tersimpan.alasanBerhenti, 'loop');
  assert.equal(tersimpan.hasilParsial, true);
  assert.equal(tersimpan.klaimTanpaBukti, 'verifikasi-gagal');
  assert.equal(tersimpan.jejakLangkah[0].verifikasi, 'gagal');
  assert.equal(tersimpan.jejakLangkah[1].galat, 'loop');

  /* Nilai di luar enum dibuang normalisasi. */
  const aneh = tambahPesan(sesi.id, {
    peran: 'assistant',
    teks: 'Pesan aneh.',
    sumber: 'aksi',
    alasanBerhenti: '[LOOP TERDETEKSI] palsu',
    klaimTanpaBukti: 'ngawur',
    jejakLangkah: [{ langkah: 1, tool: 'catatan_cari', ok: true, verifikasi: 'mungkin' }],
  });
  assert.equal(aneh.alasanBerhenti, undefined);
  assert.equal(aneh.klaimTanpaBukti, undefined);
  assert.equal(aneh.jejakLangkah[0].verifikasi, undefined);

  const html = renderAsisten();
  assert.ok(html.includes('hasil parsial'));
  assert.ok(html.includes('verifikasi baca-ulang gagal'));
  assert.ok(!html.includes('[LOOP TERDETEKSI]'));
  const sesiDimuat = sesiById(sesi.id);
  assert.ok(Array.isArray(sesiDimuat.pesan) && sesiDimuat.pesan.length >= 2);
});

console.log(`\nSemua ${lulus} uji 20.4 (jejak agen di layar) LULUS 100%.`);
process.exit(0);
