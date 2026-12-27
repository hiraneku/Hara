/* Uji Tahap 20.3 — Verifikasi klaim akhir model terhadap jejak eksekusi:
   klaim sukses tulis (ID/EN/JA) pada jawaban akhir ditandai bila tidak ada
   eksekusi alat tulis yang berhasil, atau bila verifikasi baca-ulang 20.2
   gagal; perakitan akhir menambahkan catatan koreksi yang jujur. Obrolan
   kreatif tanpa alat tidak pernah ditandai. Klaim "menemukan" bukan klaim
   tulis. Transport endpoint disimulasikan. */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import { indexedDB as fakeIDB } from 'fake-indexeddb';

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"></div></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.indexedDB = fakeIDB;
dom.window.indexedDB = fakeIDB;
for (const k of ['Event', 'CustomEvent', 'Node', 'Element', 'HTMLElement', 'MouseEvent', 'KeyboardEvent', 'InputEvent', 'FormData', 'Image', 'NodeFilter']) {
  if (dom.window[k]) globalThis[k] = dom.window[k];
}

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)?.[1] || '';
const q = V ? `?v=${V}` : '';

const { state } = await import(`../../docs/core/store.js${q}`);
const { makeNote, makeBlock } = await import(`../../docs/notes/note-model.js${q}`);
const { simpanSetelanLlm, resetCacheLlm } = await import(`../../docs/asisten/mesin-llm.js${q}`);
const { prosesPesanHybrid, deteksiKlaimSuksesTanpaBukti } = await import(`../../docs/asisten/router-otak.js${q}`);
const { bersihkanKlarifikasiAgen } = await import(`../../docs/asisten/klarifikasi.js${q}`);

console.log('=== UJI 20.3: VERIFIKASI KLAIM AKHIR TERHADAP JEJAK EKSEKUSI ===');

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
  bersihkanKlarifikasiAgen();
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
  let putaran = 0;
  globalThis.fetch = async (_u, init) => {
    putaran += 1;
    JSON.parse(init.body);
    const message = penjawab(putaran);
    return {
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      async json() { return { choices: [{ message }] }; },
    };
  };
  return { hitung: () => putaran };
}
const panggilan = (name, args) => ({
  content: '',
  tool_calls: [{ id: 'call_uji', type: 'function', function: { name, arguments: JSON.stringify(args) } }],
});
const teksSaja = (content) => ({ content });

function assertBersih(teks, label) {
  assert.ok(!String(teks).includes('<tool_call>'), `${label}: sisa tag bocor`);
  assert.ok(!String(teks).includes(MARKA_TERKUNCI), `${label}: catatan terkunci bocor`);
}

/* U0 — Unit detektor klaim. */
await uji('0. deteksiKlaimSuksesTanpaBukti: pola ID/EN/JA & gerbang jejak', async () => {
  const d = deteksiKlaimSuksesTanpaBukti;
  /* Tanpa alat sama sekali: tidak pernah ditandai (obrolan kreatif aman). */
  assert.equal(d({ teks: 'Sudah kubuatkan puisinya.', adaToolDipanggil: false, jejakLangkah: [] }), '');
  /* Klaim tulis tanpa eksekusi berhasil. */
  assert.equal(d({ teks: 'Sudah kutambahkan tugasnya.', adaToolDipanggil: true, jejakLangkah: [] }), 'tidak-ada-eksekusi');
  assert.equal(d({ teks: 'Sudah kutambahkan tugasnya.', adaToolDipanggil: true, jejakLangkah: [{ tool: 'catatan_cari', ok: true }] }), 'tidak-ada-eksekusi', 'observasi saja tidak membuktikan tulisan');
  assert.equal(d({ teks: 'Tugas berhasil ditambahkan.', adaToolDipanggil: true, jejakLangkah: [{ tool: 'tugas_tambah', ok: false }] }), 'tidak-ada-eksekusi');
  /* Klaim didukung eksekusi tulis berhasil: lulus. */
  assert.equal(d({ teks: 'Sudah kubuatkan catatannya.', adaToolDipanggil: true, jejakLangkah: [{ tool: 'catatan_buat', ok: true, verifikasi: 'ok' }] }), '');
  /* Verifikasi baca-ulang gagal mengalahkan klaim. */
  assert.equal(d({ teks: 'Sudah kubuatkan catatannya.', adaToolDipanggil: true, jejakLangkah: [{ tool: 'catatan_buat', ok: true, verifikasi: 'gagal' }] }), 'verifikasi-gagal');
  /* Klaim menemukan bukan klaim tulis. */
  assert.equal(d({ teks: 'Sudah kutemukan catatannya.', adaToolDipanggil: true, jejakLangkah: [] }), '');
  assert.equal(d({ teks: 'Baik, aku lihat dulu ya.', adaToolDipanggil: true, jejakLangkah: [] }), '');
  /* EN & JA. */
  assert.equal(d({ teks: "I've created the note for you.", adaToolDipanggil: true, jejakLangkah: [] }), 'tidak-ada-eksekusi');
  assert.equal(d({ teks: 'The note has been saved.', adaToolDipanggil: true, jejakLangkah: [] }), 'tidak-ada-eksekusi');
  assert.equal(d({ teks: "I've created the note for you.", adaToolDipanggil: true, jejakLangkah: [{ tool: 'catatan_buat', ok: true }] }), '');
  assert.equal(d({ teks: 'ノートを作成しました。', adaToolDipanggil: true, jejakLangkah: [] }), 'tidak-ada-eksekusi');
});

/* U1 — Model berbohong pernah menulis: catatan koreksi ditambahkan. */
await uji('1. Klaim "sudah kutambahkan" tanpa alat tulis -> catatan koreksi', async () => {
  siapkan();
  const origFetch = globalThis.fetch;
  try {
    const mock = pasangFetchEndpoint((putaran) => (
      putaran === 1
        ? panggilan('catatan_cari', { kueri: 'Peluncuran' })
        : teksSaja('Sudah kutambahkan tugasnya ke daftar tugasku.')
    ));
    const res = await prosesPesanHybrid('Cari catatan Peluncuran lalu tambahkan tugas utamanya ke daftar tugasku');
    assert.equal(mock.hitung(), 2);
    assert.ok(res.teks.includes('Sudah kutambahkan tugasnya'), 'klaim model tetap tampil (tidak disensor)');
    assert.ok(res.teks.includes('belum menjalankan perubahan apa pun'), 'catatan koreksi wajib ditambahkan');
    assert.equal(res.klaimTanpaBukti, 'tidak-ada-eksekusi');
    assertBersih(res.teks, 'U1');
  } finally { globalThis.fetch = origFetch; }
});

/* U2 — Klaim jujur didukung eksekusi: tidak ada catatan tambahan. */
await uji('2. Klaim sukses dengan eksekusi tulis berhasil -> lulus tanpa catatan', async () => {
  siapkan();
  const origFetch = globalThis.fetch;
  try {
    pasangFetchEndpoint((putaran) => (
      putaran === 1
        ? panggilan('catatan_buat', { judul: 'Catatan Klaim' })
        : teksSaja('Sudah kubuatkan catatannya.')
    ));
    const res = await prosesPesanHybrid('Cari catatan Peluncuran lalu buatkan catatan baru untukku');
    assert.ok(res.teks.includes('Sudah kubuatkan catatannya.'));
    assert.ok(!res.teks.includes('belum menjalankan perubahan apa pun'), 'catatan koreksi tidak boleh muncul');
    assert.equal(res.klaimTanpaBukti, '');
    assert.equal(res.jejakLangkah[0].verifikasi, 'ok');
    assertBersih(res.teks, 'U2');
  } finally { globalThis.fetch = origFetch; }
});

/* U3 — Obrolan kreatif tanpa alat: klaim puisi tidak ditandai. */
await uji('3. Tanpa panggilan alat: "sudah kubuatkan puisi" tidak ditandai', async () => {
  siapkan();
  const origFetch = globalThis.fetch;
  try {
    pasangFetchEndpoint(() => teksSaja('Sudah kubuatkan puisinya untukmu.'));
    const res = await prosesPesanHybrid('Ceritakan puisi pendek tentang senja');
    assert.ok(res.teks.includes('Sudah kubuatkan puisinya'));
    assert.ok(!res.teks.includes('belum menjalankan perubahan apa pun'));
    assert.equal(res.klaimTanpaBukti, '');
    assertBersih(res.teks, 'U3');
  } finally { globalThis.fetch = origFetch; }
});

/* U4 — Klaim setelah hanya alat tak dikenal: tetap ditandai. */
await uji('4. Klaim sukses hanya setelah alat tak dikenal -> catatan koreksi', async () => {
  siapkan();
  const origFetch = globalThis.fetch;
  try {
    pasangFetchEndpoint((putaran) => (
      putaran === 1
        ? panggilan('catatan_hantu', {})
        : teksSaja('Sudah kuarsipkan catatannya.')
    ));
    const res = await prosesPesanHybrid('Cari catatan Peluncuran lalu arsipkan hasilnya untukku');
    assert.ok(res.teks.includes('Sudah kuarsipkan catatannya.'));
    assert.ok(res.teks.includes('belum menjalankan perubahan apa pun'));
    assert.equal(res.klaimTanpaBukti, 'tidak-ada-eksekusi');
    assertBersih(res.teks, 'U4');
  } finally { globalThis.fetch = origFetch; }
});

console.log(`\nSemua ${lulus} uji 20.3 (klaim tanpa bukti) LULUS 100%.`);
process.exit(0);
