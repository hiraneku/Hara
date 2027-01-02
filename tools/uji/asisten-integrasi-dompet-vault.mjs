/* Uji 23.3 — Kontrak Integrasi Tahap 23 untuk Dompet & Vault (data paling sensitif):
   1. Konteks: layar/pesan dompet memilih kategori beranda; dompet_ringkas
      selalu masuk shortlist inti.
   2. Cek kemampuan nyata: Dompet terbaca → ringkas & catat jalan; catat
      adalah aksi destruktif yang berhenti di gerbang konfirmasi dulu.
   3. Izin: Dompet terkunci AES-GCM → ringkas DAN catat sama-sama ditolak
      tanpa menulis apa pun; setelah dibuka normal kembali.
   4. Vault: sukses hanya bila modal benar-benar terpasang di DOM;
      lingkungan tanpa body dilaporkan gagal jujur (bukan ok palsu).
   5. Offline & privasi tampil: nol panggilan fetch di seluruh jalur;
      nominal sembunyi tidak pernah muncul di teks hasil catat. */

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
globalThis.fetch = async () => { panggilanFetch += 1; throw new Error('jaringan dimatikan untuk uji 23.3'); };

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)?.[1] || '';
const q = V ? `?v=${V}` : '';

const { daftarSkemaTools, jalankanTool, pilihKategoriToolRelevan } = await import(`../../docs/asisten/tools.js${q}`);
const {
  muatDompet, simpanDompet, aktifkanKunciDompet, bukaKunciDompet, kunciUlangDompet,
  nonaktifkanKunciDompet, apakahDompetTerkunci,
} = await import(`../../docs/dompet/simpan.js${q}`);
const { tutupModalVault } = await import(`../../docs/core/vault-terpadu.js${q}`);

console.log('=== UJI 23.3: KONTRAK INTEGRASI DOMPET & VAULT ===');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus += 1;
  console.log(`  OK  ${nama}`);
}
const FRASA = 'frasa-uji-23-3-dompet';

/* U1 — Konteks seleksi/layar + kemampuan terdaftar. */
await uji('1. Konteks dompet memilih kategori beranda; alat inti & destruktif terdaftar benar', async () => {
  assert.ok(pilihKategoriToolRelevan('', 'dompet').has('beranda'), 'layar dompet → beranda');
  assert.ok(pilihKategoriToolRelevan('saldo saya berapa?', '').has('beranda'), 'pesan saldo → beranda');
  const skema = daftarSkemaTools();
  assert.ok(skema.find(t => t.id === 'dompet_ringkas'), 'dompet_ringkas terdaftar');
  const catat = skema.find(t => t.id === 'dompet_catat');
  assert.ok(catat && catat.destruktif === true, 'dompet_catat harus destruktif (wajib konfirmasi)');
  assert.ok(skema.find(t => t.id === 'vault_buka'), 'vault_buka terdaftar');
});

/* U2 — Terbaca: ringkas jalan, catat berhenti di konfirmasi lalu menulis. */
await uji('2. Dompet terbuka: ringkas jalan; catat lewat gerbang konfirmasi lalu tertulis', async () => {
  const ringkas = await jalankanTool('dompet_ringkas', { pertanyaan: 'berapa saldo saya?' });
  assert.equal(ringkas.ok, true, ringkas.teks);

  const sebelum = muatDompet().transaksi.length;
  const gerbang = await jalankanTool('dompet_catat', { teks: 'kopi 25rb' });
  assert.equal(gerbang.butuhKonfirmasi, true, 'tanpa konfirmasi tidak boleh langsung menulis');
  assert.equal(muatDompet().transaksi.length, sebelum, 'belum ada tulisan sebelum konfirmasi');

  const tulis = await jalankanTool('dompet_catat', { teks: 'kopi 25rb' }, { sudahKonfirmasi: true });
  assert.equal(tulis.ok, true, tulis.teks);
  assert.ok(muatDompet().transaksi.some(t => /kopi/i.test(t.judul || t.nama || '')), 'transaksi kopi harus tertulis');

  const kosong = await jalankanTool('dompet_catat', { teks: '' }, { sudahKonfirmasi: true });
  assert.equal(kosong.ok, false, 'teks kosong ditolak jujur');
});

/* U3 — Terkunci: kedua jalur ditolak, tidak ada tulisan, buka kunci memulihkan. */
await uji('3. Dompet terkunci AES-GCM: ringkas & catat ditolak tanpa menulis', async () => {
  const jumlahSebelum = muatDompet().transaksi.length;
  await aktifkanKunciDompet(FRASA);
  kunciUlangDompet();
  assert.equal(apakahDompetTerkunci(), true);

  const ringkas = await jalankanTool('dompet_ringkas', { pertanyaan: 'berapa saldo saya?' });
  assert.equal(ringkas.ok, false);
  assert.ok(ringkas.teks.includes('terkunci'), ringkas.teks);

  const catat = await jalankanTool('dompet_catat', { teks: 'teh 10rb' }, { sudahKonfirmasi: true });
  assert.equal(catat.ok, false);
  assert.ok(catat.teks.includes('terkunci'), catat.teks);

  await bukaKunciDompet(FRASA);
  assert.equal(apakahDompetTerkunci(), false);
  assert.equal(muatDompet().transaksi.length, jumlahSebelum, 'penolakan saat terkunci tidak boleh menulis');
  const pulih = await jalankanTool('dompet_ringkas', { pertanyaan: 'berapa saldo saya?' });
  assert.equal(pulih.ok, true, pulih.teks);
});

/* U4 — Vault: terpasang sungguhan atau gagal jujur. */
await uji('4. Vault: sukses hanya bila modal terpasang; tanpa body gagal jujur', async () => {
  const buka = await jalankanTool('vault_buka', {});
  assert.equal(buka.ok, true, buka.teks);
  assert.ok(document.getElementById('hv-vault-modal'), 'modal vault harus benar-benar ada di DOM');
  tutupModalVault();

  const body = document.body;
  body.remove();
  assert.equal(document.body, null);
  const gagal = await jalankanTool('vault_buka', {});
  document.documentElement.appendChild(body);
  assert.equal(gagal.ok, false, 'gagal pasang tidak boleh diklaim sukses');
  assert.ok(gagal.teks.includes('tidak dapat dibuka'), gagal.teks);
});

/* U5 — Offline mutlak + nominal sembunyi. */
await uji('5. Nol fetch di semua jalur; nominal sembunyi tidak bocor ke teks hasil', async () => {
  await nonaktifkanKunciDompet(FRASA);
  const d = muatDompet();
  await simpanDompet({ ...d, sembunyiNominal: true });
  const tulis = await jalankanTool('dompet_catat', { teks: 'teh manis 10rb' }, { sudahKonfirmasi: true });
  assert.equal(tulis.ok, true, tulis.teks);
  assert.ok(tulis.teks.includes('•••••'), `nominal harus tersembunyi: ${tulis.teks}`);
  assert.ok(!/10\.?000|10rb/.test(tulis.teks), `angka nominal tidak boleh bocor: ${tulis.teks}`);
  const d2 = muatDompet();
  await simpanDompet({ ...d2, sembunyiNominal: false });

  assert.equal(panggilanFetch, 0, 'jalur Dompet/Vault tidak boleh menyentuh jaringan');
});

console.log(`\n=== SELESAI: ${lulus}/5 UJI 23.3 LULUS ===`);
