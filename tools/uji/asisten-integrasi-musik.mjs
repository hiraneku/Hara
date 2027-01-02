/* Uji 23.5 — Kontrak Integrasi Tahap 23 untuk Musik (kemampuan nyata vs klaim):
   1. Akar status: keadaan() mengekspos `bermain` yang konsisten dengan
      status — sebelumnya bidang ini tidak ada sehingga SEMUA pembaca
      (alat kontrol, status audio, konteks hidup, ekspresi) selalu
      melaporkan musik sebagai terjeda.
   2. Pustaka kosong: putar/berikutnya/ulang/toggle dilaporkan gagal jujur
      ("Belum ada lagu…"), bukan klaim sukses; jeda pada keadaan diam
      dijawab jujur sudah terjeda.
   3. Status audio menyatakan kemampuan mesin nyata (di jsdom: tidak
      tersedia) di samping lagu/EQ/antrean.
   4. Konteks kategori musik terpilih dari pesan maupun layar; nol fetch. */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"></div></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
for (const k of ['Event', 'CustomEvent', 'Node', 'Element', 'HTMLElement', 'MouseEvent', 'KeyboardEvent', 'InputEvent', 'FormData']) {
  if (dom.window[k]) globalThis[k] = dom.window[k];
}

let panggilanFetch = 0;
globalThis.fetch = async () => { panggilanFetch += 1; throw new Error('jaringan dimatikan untuk uji 23.5'); };

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)?.[1] || '';
const q = V ? `?v=${V}` : '';

const { jalankanTool, pilihKategoriToolRelevan, daftarSkemaTools } = await import(`../../docs/asisten/tools.js${q}`);
const M = await import(`../../docs/musik/mesin.js${q}`);
const S = await import(`../../docs/musik/simpan.js${q}`);

console.log('=== UJI 23.5: KONTRAK INTEGRASI MUSIK ===');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus += 1;
  console.log(`  OK  ${nama}`);
}

/* U1 — Akar status bermain. */
await uji('1. keadaan() mengekspos bermain yang konsisten dengan status', async () => {
  const k = M.keadaan();
  assert.ok('bermain' in k, 'bidang bermain harus ada di keadaan()');
  assert.equal(k.bermain, k.status === 'putar', 'bermain harus = (status === putar)');
  assert.equal(typeof M.didukung, 'function');
  assert.equal(M.didukung(), false, 'jsdom tanpa AudioContext → mesin tidak didukung');
});

/* U2 — Pustaka kosong: gagal jujur, bukan klaim palsu. */
await uji('2. Pustaka kosong: putar/berikutnya/ulang/toggle gagal jujur; jeda jujur', async () => {
  assert.equal(S.daftarLagu().length, 0, 'prasyarat: pustaka uji harus kosong');

  const cari = await jalankanTool('musik_cari_putar', { kueri: 'apa saja' });
  assert.equal(cari.ok, false);
  assert.ok(cari.teks.includes('kosong'), cari.teks);

  for (const aksi of ['putar', 'berikutnya', 'sebelumnya', 'ulang', 'toggle']) {
    const r = await jalankanTool('musik_kontrol', { aksi });
    assert.equal(r.ok, false, `aksi ${aksi} pada pustaka kosong harus gagal jujur: ${r.teks}`);
    assert.ok(r.teks.includes('Belum ada lagu'), `aksi ${aksi}: ${r.teks}`);
  }

  const jeda = await jalankanTool('musik_kontrol', { aksi: 'jeda' });
  assert.equal(jeda.ok, true);
  assert.ok(jeda.teks.includes('sudah dalam keadaan terjeda'), jeda.teks);
});

/* U3 — Status audio: kemampuan nyata dinyatakan. */
await uji('3. Status audio menyatakan mesin tidak tersedia (jsdom) tanpa mengklaim diputar', async () => {
  const r = await jalankanTool('musik_status_audio', {});
  assert.equal(r.ok, true, r.teks);
  assert.ok(r.teks.includes('Mesin audio'), r.teks);
  assert.ok(r.teks.includes('Tidak tersedia di perangkat ini'), r.teks);
  assert.ok(r.teks.includes('EQ 10-band'), r.teks);
  assert.ok(!r.teks.includes('Sedang diputar'), 'tidak boleh mengklaim sedang diputar saat diam');
});

/* U4 — Konteks + registrasi + offline. */
await uji('4. Konteks musik terpilih; alat terdaftar; nol fetch', async () => {
  assert.ok(pilihKategoriToolRelevan('putar lagu ini dong', '').has('musik'));
  assert.ok(pilihKategoriToolRelevan('', 'musik').has('musik'));
  const kontrol = daftarSkemaTools().find(t => t.id === 'musik_kontrol');
  assert.ok(kontrol && kontrol.destruktif === false, 'musik_kontrol non-destruktif terdaftar');
  assert.equal(panggilanFetch, 0, 'jalur Musik tidak boleh menyentuh jaringan');
});

console.log(`\n=== SELESAI: ${lulus}/4 UJI 23.5 LULUS ===`);
