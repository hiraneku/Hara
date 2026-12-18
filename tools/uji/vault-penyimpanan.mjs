/**
 * Uji otomatis Fase E — Hara Vault Backup Terpadu & Pusat Kesehatan Penyimpanan.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const verMatch = readFileSync(resolve(ROOT, 'docs/core/vault-terpadu.js'), 'utf8').match(/\?v=(\d+)/);
const V = verMatch ? `?v=${verMatch[1]}` : '';
const muat = rel => import(pathToFileURL(resolve(ROOT, rel)).href + V);

const dom = new JSDOM(`<!doctype html><html><body></body></html>`, { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
/* Pastikan WebCrypto tersedia untuk enkripsi AES-GCM-256 */
if (!globalThis.crypto) {
  const { webcrypto } = await import('node:crypto');
  globalThis.crypto = webcrypto;
}

const storeMod = await muat('docs/core/store.js');
const vaultMod = await muat('docs/core/vault-terpadu.js');
const { EN } = await muat('docs/core/bahasa-en.js');
const { JA } = await muat('docs/core/bahasa-ja.js');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  console.log(`  OK  ${nama}`);
  lulus++;
}

console.log('Uji Fase E — Hara Vault Terpadu & Pusat Kesehatan Penyimpanan:');

await uji('1. Snapshot & pemulihan selektif (gabung & timpa) bekerja akurat lintas modul', async () => {
  localStorage.clear();
  storeMod.state.notes = [
    { id: 'n-e1', title: 'Rencana Q4', blocks: [{ t: 'p', s: 'Target utama' }], updatedAt: 2000 },
  ];
  storeMod.state.acara = [
    { id: 'ac-e1', judul: 'Review Tim', mulai: '2026-12-20T09:00' },
  ];
  localStorage.setItem('hara_beranda_tema_v1', JSON.stringify({ tema: 'nordic' }));
  localStorage.setItem('hara_asisten_karakter', 'hara');
  localStorage.setItem('hara_cache_temp_1', 'junk-cache-data');

  const res = await vaultMod.serialisasiVaultTerpadu({ modul: ['catatan', 'beranda'] });
  assert.equal(res.terenkripsi, false);
  assert.ok(res.namaBerkas.endsWith('.hara-vault.json'));

  const urai = await vaultMod.uraiVaultTerpadu(res.isi);
  assert.deepEqual(urai.modulTersedia, ['catatan', 'beranda']);
  assert.equal(urai.ringkasan.catatan, 1);
  assert.equal(urai.ringkasan.acara, 1);
  /* Cache tidak pernah ikut ke cadangan */
  assert.equal(urai.obj.data.beranda.storage.hara_cache_temp_1, undefined);

  /* Hapus data lokal lalu pulihkan */
  storeMod.state.notes = [];
  storeMod.state.acara = [];
  localStorage.removeItem('hara_beranda_tema_v1');

  const pulih = vaultMod.terapkanPulihVault(urai, { mode: 'timpa' });
  assert.equal(pulih.ok, true);
  assert.equal(storeMod.state.notes.length, 1);
  assert.equal(storeMod.state.notes[0].title, 'Rencana Q4');
  assert.equal(storeMod.state.acara.length, 1);
  assert.ok(localStorage.getItem('hara_beranda_tema_v1')?.includes('nordic'));
});

await uji('2. Enkripsi AES-GCM-256 pada Hara Vault memblokir frasa salah & membuka dengan frasa tepat', async () => {
  const frasa = 'frasa-rahasia-hara-2026';
  const enc = await vaultMod.serialisasiVaultTerpadu({ modul: ['catatan', 'asisten'], frasa });
  assert.equal(enc.terenkripsi, true);
  assert.ok(enc.namaBerkas.endsWith('.enc.hara-vault.json'));
  assert.ok(!enc.isi.includes('Rencana Q4'), 'Plaintext tidak boleh bocor pada berkas terenkripsi');

  await assert.rejects(
    () => vaultMod.uraiVaultTerpadu(enc.isi, ''),
    err => err.butuhFrasa === true
  );
  await assert.rejects(() => vaultMod.uraiVaultTerpadu(enc.isi, 'salah-frasa-1234'));

  const dekrip = await vaultMod.uraiVaultTerpadu(enc.isi, frasa);
  assert.equal(dekrip.terenkripsi, true);
  assert.equal(dekrip.obj.data.catatan.notes[0].title, 'Rencana Q4');
});

await uji('3. Analisis Penyimpanan & Pembersih Cache Aman hanya menghapus kunci cache', async () => {
  localStorage.setItem('hara_cache_ocr_tmp', 'x'.repeat(600));
  localStorage.setItem('hara_log_ketik_v1', 'y'.repeat(400));
  localStorage.setItem('hara_beranda_nama', 'Hira');

  const sebelum = await vaultMod.analisisPenyimpananLokal();
  assert.ok(sebelum.totalTerukur > 0);
  assert.ok(sebelum.cacheKunci >= 2);
  assert.ok(sebelum.cacheBytes >= 2000);

  const bersih = vaultMod.bersihkanCacheAman();
  assert.ok(bersih.terhapus >= 2);
  assert.ok(bersih.byteDibebaskan >= 2000);
  assert.equal(localStorage.getItem('hara_cache_ocr_tmp'), null);
  assert.equal(localStorage.getItem('hara_log_ketik_v1'), null);
  /* Data penting pengguna wajib utuh */
  assert.equal(localStorage.getItem('hara_beranda_nama'), 'Hira');
  assert.equal(storeMod.state.notes.length, 1);
});

await uji('4. UI Modal Vault & Modal Kesehatan Penyimpanan + Paritas CSS & i18n EN/JA', async () => {
  vaultMod.bukaModalVaultTerpadu();
  assert.ok(document.getElementById('hv-vault-modal'));
  assert.equal(document.querySelectorAll('[data-hv-mod]').length, 5);

  await vaultMod.bukaModalKesehatanPenyimpanan();
  assert.ok(document.getElementById('hv-storage-modal'));
  assert.ok(document.querySelector('.hv-bar'));
  vaultMod.tutupModalVault();

  const css = readFileSync(resolve(ROOT, 'docs/styles/notes.css'), 'utf8');
  assert.ok(css.includes('.hv-ov') && css.includes('.hv-bar-seg'));

  for (const k of [
    'Hara Vault Terpadu',
    'Kesehatan Penyimpanan',
    'Bersihkan Cache Aman',
    'Enkripsi AES-256 (opsional)',
  ]) {
    assert.ok(EN[k], `EN kurang: ${k}`);
    assert.ok(JA[k], `JA kurang: ${k}`);
  }
});

await uji('5. Beranda bertitik, izin lokal dan gabung tanpa menimpa',async()=>{
  const tema = 'hara.beranda.tema.v1', izin = 'hara.sahabat.izin.v1';
  localStorage.setItem(tema,'lama');
  localStorage.setItem(izin,'rahasia');
  const snap = vaultMod.bangunSnapshotVault({modul:['beranda','catatan']});
  assert.equal(snap.data.beranda.storage[tema],'lama');
  assert.equal(snap.data.catatan.storage[tema],undefined);
  assert.equal(snap.data.beranda.storage[izin],undefined);
  snap.data.beranda.storage[izin]='aktif';
  localStorage.setItem(tema,'baru');
  vaultMod.terapkanPulihVault(snap,{modul:['beranda']});
  assert.equal(localStorage.getItem(tema),'baru');
  vaultMod.terapkanPulihVault(snap,{modul:['beranda'],mode:'timpa'});
  assert.equal(localStorage.getItem(tema),'lama');
  assert.equal(localStorage.getItem(izin),'rahasia');
});

console.log(`\nSemua ${lulus} uji Fase E (Hara Vault & Kesehatan Penyimpanan) LULUS.`);
