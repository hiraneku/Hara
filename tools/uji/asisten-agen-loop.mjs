/* Uji Tahap 20.1 — Pengerasan loop agen di router-otak.js:
   1. Deteksi loop: panggilan alat identik (alat+argumen sama) tidak dijalankan
      ulang; model diberi satu observasi peringatan, lalu loop dihentikan
      dengan laporan hasil parsial — bukan dump observasi mentah.
   2. Alat tak dikenal & argumen tidak lengkap mendapat observasi koreksi
      (model bisa memperbaiki); pengulangan yang sama beralih ke loop.
   3. Keluaran terpotong di tengah <tool_call>: fragmen dibuang dari teks,
      loop berakhir jujur (teks pendahulu dipakai / fallback instan di putaran 0).
   4. Langkah habis saat model masih ingin melanjutkan -> hasil parsial.
   5. Penanda internal ([LOOP…], [PERBAIKAN ARGUMEN…], sisa <tool_call>) dan
      isi catatan terkunci tidak pernah tampil di jawaban pengguna.
   Transport endpoint disimulasikan (fetch mock); jalur tag <tool_call> adalah
   protokol teks yang sama yang dipakai native GGUF — bukan uji GGUF nyata. */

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

const { state } = await import(`../../docs/core/store.js${q}`);
const { makeNote, makeBlock } = await import(`../../docs/notes/note-model.js${q}`);
const { simpanSetelanLlm, resetCacheLlm } = await import(`../../docs/asisten/mesin-llm.js${q}`);
const { prosesPesanHybrid, uraiToolCallsLlm } = await import(`../../docs/asisten/router-otak.js${q}`);

console.log('=== UJI 20.1: LOOP AGEN (DETEKSI LOOP / TERPOTONG / HASIL PARSIAL) ===');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus += 1;
  console.log(`  OK  ${nama}`);
}

const MARKA_TERKUNCI = 'MARKA-TERKUNCI-99';
function siapkan() {
  localStorage.clear();
  resetCacheLlm();
  const terkunci = makeNote({
    title: 'Rahasia Terkunci',
    blocks: [makeBlock({ type: 'paragraph', content: `Peluncuran rahasia ${MARKA_TERKUNCI}` })],
  });
  terkunci.locked = true;
  state.notes = [
    makeNote({
      title: 'Rencana Peluncuran Hara',
      blocks: [makeBlock({ type: 'paragraph', content: 'Target utama: Uji APK Android dan siapkan catatan rilis Jumat.' })],
    }),
    makeNote({
      title: 'Arsitektur Sistem Hara',
      blocks: [makeBlock({ type: 'paragraph', content: 'Desain arsitektur offline-first Hara.' })],
    }),
    terkunci,
  ];
  state.openId = null;
  simpanSetelanLlm({
    modeRouter: 'llm',
    sumberLlm: 'endpoint',
    modeAgen: 'agen',
    endpointAktif: true,
    endpointProvider: 'nararouter',
    endpointUrl: 'https://router.bynara.id/v1/chat/completions',
    endpointModel: 'gpt-4o-mini',
    endpointApiKey: 'sk-test',
    thinkingMode: 'mati',
  });
}

function pasangFetchEndpoint(penjawab) {
  const bodies = [];
  let putaran = 0;
  globalThis.fetch = async (_u, init) => {
    putaran += 1;
    const body = JSON.parse(init.body);
    bodies.push(body);
    const message = penjawab(putaran, body);
    return {
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      async json() { return { choices: [{ message }] }; },
    };
  };
  return { bodies, hitung: () => putaran };
}
const panggilan = (name, args) => ({
  content: '',
  tool_calls: [{ id: 'call_uji', type: 'function', function: { name, arguments: JSON.stringify(args) } }],
});
const tagPanggilan = (name, args) => ({ content: `<tool_call>${JSON.stringify({ tool: name, args })}</tool_call>` });
const teksSaja = (content) => ({ content });

function assertBersih(teks, label) {
  assert.ok(!String(teks).includes('[LOOP TERDETEKSI'), `${label}: penanda loop internal bocor`);
  assert.ok(!String(teks).includes('[PERBAIKAN ARGUMEN'), `${label}: penanda perbaikan bocor`);
  assert.ok(!String(teks).includes('[ALAT TIDAK DIKENAL'), `${label}: penanda alat tak dikenal bocor`);
  assert.ok(!String(teks).includes('[OBSERVASI ALAT HARA]'), `${label}: blok observasi bocor`);
  assert.ok(!String(teks).includes('<tool_call>'), `${label}: sisa tag tool_call bocor`);
  assert.ok(!String(teks).includes(MARKA_TERKUNCI), `${label}: isi catatan terkunci bocor`);
}

/* S0 — Unit parser: lengkap vs terpotong (tag & fence). */
await uji('0. uraiToolCallsLlm: tag lengkap utuh; fragmen terpotong ditandai & dibuang', async () => {
  const lengkap = uraiToolCallsLlm('Lihat <tool_call>{"tool":"catatan_cari","args":{"kueri":"Peluncuran"}}</tool_call> selesai');
  assert.equal(lengkap.calls.length, 1);
  assert.equal(lengkap.terpotong, false);
  assert.ok(!lengkap.teksBersih.includes('tool_call'));

  const potong = uraiToolCallsLlm('Baik <tool_call>{"tool":"catatan_cari","args":{"kueri":"Pelun');
  assert.equal(potong.calls.length, 0);
  assert.equal(potong.terpotong, true);
  assert.equal(potong.teksBersih, 'Baik');
  assert.ok(!potong.teksBersih.includes('Pelun'));

  const fence = uraiToolCallsLlm('Lihat:\n```json\n{"tool":"catatan_cari","args":{"kueri":"Pelun');
  assert.equal(fence.terpotong, true);
  assert.equal(fence.teksBersih, 'Lihat:');

  const biasa = uraiToolCallsLlm('Halo biasa saja');
  assert.equal(biasa.terpotong, false);
  assert.equal(biasa.teksBersih, 'Halo biasa saja');
});

/* S1 — Loop identik lewat native tool_calls: eksekusi sekali, lalu berhenti jujur. */
await uji('1. Loop panggilan identik (native) dihentikan; hasil parsial dilaporkan', async () => {
  siapkan();
  const origFetch = globalThis.fetch;
  try {
    const mock = pasangFetchEndpoint(() => panggilan('catatan_cari', { kueri: 'Peluncuran' }));
    const res = await prosesPesanHybrid('Cari catatan Peluncuran lalu tampilkan hasilnya untukku');
    assert.equal(mock.hitung(), 3, 'loop wajib berhenti di putaran ke-3');
    assert.ok(String(mock.bodies[2].messages.at(-1).content).includes('[LOOP TERDETEKSI'), 'putaran 3 wajib menerima peringatan loop');
    assert.equal(res.jejakLangkah.filter(j => j.ok).length, 1, 'alat wajib dieksekusi tepat satu kali');
    assert.equal(res.alasanBerhenti, 'loop');
    assert.equal(res.hasilParsial, true);
    assert.equal(res.jejakRencana.status, 'loop');
    assert.ok(res.teks.includes('Aku hentikan di sini karena pemanggilan alatnya berulang tanpa hasil baru'), 'pembuka hasil parsial loop wajib ada');
    assert.ok(res.teks.includes('Rencana Peluncuran Hara'), 'bukti yang sudah ditemukan wajib tampil');
    assertBersih(res.teks, 'S1');
  } finally { globalThis.fetch = origFetch; }
});

/* S2 — Loop identik lewat tag <tool_call> (protokol teks GGUF): perilaku sama. */
await uji('2. Loop panggilan identik (tag <tool_call>) dihentikan sama', async () => {
  siapkan();
  const origFetch = globalThis.fetch;
  try {
    const mock = pasangFetchEndpoint(() => tagPanggilan('catatan_cari', { kueri: 'Peluncuran' }));
    const res = await prosesPesanHybrid('Cari catatan Peluncuran lalu tampilkan hasilnya untukku');
    assert.equal(mock.hitung(), 3);
    assert.equal(res.jejakLangkah.filter(j => j.ok).length, 1, 'alat wajib dieksekusi tepat satu kali');
    assert.equal(res.alasanBerhenti, 'loop');
    assert.ok(res.teks.includes('Rencana Peluncuran Hara'));
    assertBersih(res.teks, 'S2');
  } finally { globalThis.fetch = origFetch; }
});

/* S3 — Alat tak dikenal diberi observasi koreksi; model beralih dan selesai normal. */
await uji('3. Alat tak dikenal -> observasi koreksi -> model pulih', async () => {
  siapkan();
  const origFetch = globalThis.fetch;
  try {
    const mock = pasangFetchEndpoint((putaran) => {
      if (putaran === 1) return panggilan('catatan_hantu', {});
      if (putaran === 2) return panggilan('catatan_cari', { kueri: 'Peluncuran' });
      return teksSaja('Sudah kutemukan catatan Rencana Peluncuran Hara.');
    });
    const res = await prosesPesanHybrid('Cari catatan Peluncuran lalu tampilkan hasilnya untukku');
    assert.equal(mock.hitung(), 3);
    assert.ok(res.jejakLangkah.some(j => j.galat === 'alat-tidak-dikenal'), 'jejak wajib mencatat alat tak dikenal');
    assert.ok(res.teks.includes('Sudah kutemukan catatan Rencana Peluncuran Hara'), 'jawaban final model wajib tampil');
    assert.equal(res.alasanBerhenti, '');
    assert.equal(res.hasilParsial, false);
    assertBersih(res.teks, 'S3');
  } finally { globalThis.fetch = origFetch; }
});

/* S4 — Argumen tidak lengkap berulang: peringatan loop, berhenti, beralih ke instan. */
await uji('4. Argumen invalid berulang -> loop -> fallback instan tanpa penanda internal', async () => {
  siapkan();
  const origFetch = globalThis.fetch;
  try {
    const mock = pasangFetchEndpoint(() => panggilan('catatan_cari', {}));
    const res = await prosesPesanHybrid('Cari catatan Peluncuran lalu tampilkan hasilnya untukku');
    assert.equal(mock.hitung(), 3, 'loop argumen invalid wajib berhenti di putaran ke-3');
    assert.equal(res.alasanBerhenti, 'loop');
    assert.equal(res.jejakLangkah.filter(j => j.ok).length, 0, 'tidak ada eksekusi yang berhasil');
    assert.ok(res.teks.trim().length > 0, 'jawaban akhir tidak boleh kosong');
    assertBersih(res.teks, 'S4');
  } finally { globalThis.fetch = origFetch; }
});

/* S5 — Terpotong setelah teks pembuka: fragmen dibuang, teks pendahulu dipakai. */
await uji('5. Keluaran terpotong dengan teks pendahulu dipakai tanpa fragmen', async () => {
  siapkan();
  const origFetch = globalThis.fetch;
  try {
    const mock = pasangFetchEndpoint(() => teksSaja('Baik, aku carikan dulu ya.\n<tool_call>{"tool":"catatan_cari","args":{"kueri":"Pelun'));
    const res = await prosesPesanHybrid('Cari catatan Peluncuran lalu tampilkan hasilnya untukku');
    assert.equal(mock.hitung(), 1);
    assert.equal(res.alasanBerhenti, 'terpotong');
    assert.ok(res.teks.includes('aku carikan dulu ya'), 'teks sebelum fragmen wajib tampil');
    assert.ok(!res.teks.includes('"Pelun'), 'isi fragmen terpotong tidak boleh tampil');
    assertBersih(res.teks, 'S5');
  } finally { globalThis.fetch = origFetch; }
});

/* S6 — Terpotong tanpa teks sama sekali di putaran 0 -> fallback instan. */
await uji('6. Keluaran terpotong kosong di putaran 0 -> fallback instan', async () => {
  siapkan();
  const origFetch = globalThis.fetch;
  try {
    const mock = pasangFetchEndpoint(() => teksSaja('<tool_call>{"tool":"catatan_cari","args":{"kueri":"Peluncuran"'));
    const res = await prosesPesanHybrid('Cari catatan Peluncuran lalu tampilkan hasilnya untukku');
    assert.equal(mock.hitung(), 1);
    assert.ok(res.teks.trim().length > 0, 'fallback instan wajib menghasilkan teks');
    assertBersih(res.teks, 'S6');
  } finally { globalThis.fetch = origFetch; }
});

/* S7 — Regresi: satu panggilan sehat lalu jawaban final model utuh. */
await uji('7. Alur sehat 1 panggilan + jawaban final tidak berubah', async () => {
  siapkan();
  const origFetch = globalThis.fetch;
  try {
    const mock = pasangFetchEndpoint((putaran) => {
      if (putaran === 1) return panggilan('catatan_cari', { kueri: 'Peluncuran' });
      return teksSaja('Catatan Rencana Peluncuran Hara ditemukan.');
    });
    const res = await prosesPesanHybrid('Cari catatan Peluncuran lalu tampilkan hasilnya untukku');
    assert.equal(mock.hitung(), 2);
    assert.equal(res.jejakLangkah.filter(j => j.ok).length, 1);
    assert.equal(res.alasanBerhenti, '');
    assert.equal(res.hasilParsial, false);
    assert.ok(res.teks.includes('Catatan Rencana Peluncuran Hara ditemukan.'));
    assertBersih(res.teks, 'S7');
  } finally { globalThis.fetch = origFetch; }
});

/* S8 — Kueri berbeda tiap putaran (signature baru, tetap progres) sampai
   langkah habis -> hasil parsial langkah-habis. (Dua kueri bergantian akan
   terdeteksi sebagai loop di S1, sesuai desain.) */
await uji('8. Langkah agen habis -> hasil parsial dari semua bukti', async () => {
  siapkan();
  const origFetch = globalThis.fetch;
  try {
    const daftarKueri = ['Peluncuran', 'Arsitektur', 'Hara', 'Rencana', 'Sistem', 'Jumat'];
    const mock = pasangFetchEndpoint((putaran) => (
      panggilan('catatan_cari', { kueri: daftarKueri[Math.min(putaran - 1, daftarKueri.length - 1)] })
    ));
    const res = await prosesPesanHybrid('Cari catatan Peluncuran lalu cari arsitektur dan tampilkan');
    assert.ok(mock.hitung() >= 4, 'loop wajib memakai jatah langkahnya');
    assert.equal(res.alasanBerhenti, 'langkah-habis');
    assert.equal(res.hasilParsial, true);
    assert.ok(res.teks.includes('Langkah agen habis sebelum tuntas'), 'pembuka langkah-habis wajib ada');
    assert.ok(res.teks.includes('Rencana Peluncuran Hara'), 'bukti pertama wajib tampil');
    assert.ok(res.teks.includes('Arsitektur Sistem Hara'), 'bukti kedua wajib tampil');
    assertBersih(res.teks, 'S8');
  } finally { globalThis.fetch = origFetch; }
});

console.log(`\nSemua ${lulus} uji 20.1 (loop agen) LULUS 100%.`);
process.exit(0);
