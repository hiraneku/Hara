/* Uji Regresi Komprehensif:
   1. OTA Auto-Update & perbaikan "Data pembaruan tidak terbaca" (CapacitorHttp string JSON, fallback fetch/API, auto-apply di Beranda, dialog di Editor, CI web-ota).
   2. Tombol Back fisik/gestur Android + tumpukan riwayat layar + overlay LIFO + konfirmasi 2x di Beranda + MainActivity.java OnBackPressedCallback.
   3. Bug Universal: simpan berkas native MediaStore Android (simpanBerkasPerangkat), fallback CSS.escape, & MusicControlsPlugin.handleOnDestroy(). */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM(`<!doctype html><html><body>
  <div id="wrap"></div>
  <h1 id="title"></h1>
  <button id="back"></button>
  <button id="del"></button>
  <button id="dots"></button>
  <button id="hamoji-btn"></button>
  <div id="mech"></div>
  <nav id="bnav"></nav>
  <button id="fab"></button>
  <button id="fab-bnav"></button>
  <div id="toast"></div>
</body></html>`, { url: 'https://hiraneku.github.io/' });

globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.requestAnimationFrame = fn => setTimeout(fn, 0);
globalThis.Blob = Blob;
globalThis.URL = dom.window.URL;
if (typeof globalThis.URL.createObjectURL !== 'function') {
  globalThis.URL.createObjectURL = () => 'blob:mock-url';
  globalThis.URL.revokeObjectURL = () => {};
}

const verMatch = fs.readFileSync('docs/core/pembaruan.js', 'utf8').match(/\?v=(\d+)/);
const vq = verMatch ? `?v=${verMatch[1]}` : '';
const router = await import(`../../docs/core/router.js${vq}`);
const pembaruan = await import(`../../docs/core/pembaruan.js${vq}`);
const unduhMod = await import(`../../docs/core/unduh-berkas.js${vq}`);

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus++;
  console.log(`  ✓ ${nama}`);
}

console.log('Uji OTA Auto-Update, Android Back, & Perbaikan Universal:');

/* ── 1. OTA Auto-Update & "Data pembaruan tidak terbaca" ── */
await uji('parseJsonPembaruan mem-parse string JSON (bug CapacitorHttp octet-stream) + BOM + objek', () => {
  const str = '\uFEFF {"versi":"abc1234-42","url":"https://github.com/hiraneku/Hara/releases/download/web-latest/hara-web.zip"}';
  const a = pembaruan.parseJsonPembaruan(str);
  assert.equal(a.versi, 'abc1234-42');
  const b = pembaruan.normalisasiDataPembaruan(str);
  assert.equal(b.versi, 'abc1234-42');
  assert.ok(b.url.endsWith('hara-web.zip'));
  assert.equal(pembaruan.normalisasiDataPembaruan({ versi: '1.0' }), null);
  assert.equal(pembaruan.parseJsonPembaruan('bukan json'), null);
});

await uji('ambilDataPembaruan sukses ketika CapacitorHttp mengembalikan string JSON mentah', async () => {
  window.Capacitor = {
    Plugins: {
      CapacitorHttp: {
        get: async () => ({
          status: 200,
          data: '{"versi":"99aa11b-88","dibuat":"2026-12-12T10:00:00Z","url":"https://github.com/hiraneku/Hara/releases/download/web-latest/hara-web.zip"}',
        }),
      },
    },
  };
  const data = await pembaruan.ambilDataPembaruan();
  assert.ok(data, 'harus terbaca walau r.data berupa string');
  assert.equal(data.versi, '99aa11b-88');
  assert.ok(data.url.includes('hara-web.zip'));
});

await uji('ambilDataPembaruan fallback ke GitHub Releases API ketika download langsung gagal', async () => {
  window.Capacitor = {
    Plugins: {
      CapacitorHttp: {
        get: async ({ url }) => {
          if (url.includes('/releases/download/')) return { status: 404, data: '' };
          if (url.includes('api.github.com')) {
            return {
              status: 200,
              data: JSON.stringify({
                published_at: '2026-12-12T12:00:00Z',
                assets: [
                  { name: 'hara-web.zip', updated_at: '2026-12-12T12:00:00Z', browser_download_url: 'https://github.com/hiraneku/Hara/releases/download/web-latest/hara-web.zip' },
                ],
              }),
            };
          }
          return { status: 404, data: null };
        },
      },
    },
  };
  const data = await pembaruan.ambilDataPembaruan();
  assert.ok(data);
  assert.ok(data.versi.startsWith('ota-'));
  assert.ok(data.url.endsWith('hara-web.zip'));
});

await uji('cekDanUnduh: auto-apply otomatis di Beranda, dialog elegan di Editor, & manual retry', async () => {
  localStorage.clear();
  router.registerViews({
    home: () => '<p>Beranda</p>',
    notes: () => '<p>Catatan</p>',
    editor: () => '<p>Editor</p>',
    set: () => '<p>Setelan</p>',
    musik: () => '<p>Musik</p>',
    'musik-eq': () => '<p>EQ</p>',
  }, { home: 'Beranda', notes: 'Catatan', editor: 'Editor', set: 'Pengaturan', musik: 'Musik', 'musik-eq': 'EQ' }, { 'musik-eq': 'musik' });

  window.Capacitor = {
    Plugins: {
      CapacitorHttp: {
        get: async () => ({
          status: 200,
          data: '{"versi":"baru-101","url":"https://github.com/hiraneku/Hara/releases/download/web-latest/hara-web.zip"}',
        }),
      },
    },
  };
  globalThis.fetch = async url => ({
    ok: true,
    text: async () => url.includes('./version.json') ? '{"versi":"lama-100"}' : '',
  });

  /* 1. Di Editor: tampilkan dialog, JANGAN paksa reload */
  router.go('home');
  router.go('editor');
  let setDipanggil = 0, reloadDipanggil = 0;
  const upMock = {
    download: async () => ({ id: 'bnd-101' }),
    set: async () => { setDipanggil++; },
    reload: async () => { reloadDipanggil++; },
    notifyAppReady: async () => {},
  };
  const rEd = await pembaruan.cekDanUnduh(upMock, { manual: false, autoTerapkan: true });
  assert.equal(rEd.status, 'diunduh');
  assert.equal(reloadDipanggil, 0, 'tidak boleh auto-reload saat pengguna sedang di editor');
  assert.ok(document.getElementById('pmb-latar'), 'dialog pembaruan harus tampil di editor');
  pembaruan.tutupDialogPembaruan();
  document.getElementById('pmb-latar')?.remove();

  /* 2. Di Beranda: langsung pasang & reload otomatis */
  router.go('home');
  const rHome = await pembaruan.cekDanUnduh(upMock, { manual: false, autoTerapkan: true });
  assert.equal(rHome.status, 'dipasang-otomatis');
  assert.equal(setDipanggil, 1);
  assert.equal(reloadDipanggil, 1);

  /* 3. Cek otomatis setelah gagal sebelumnya dilewati, tapi cek manual tetap mencoba ulang */
  const rSkip = await pembaruan.cekDanUnduh(upMock, { manual: false, autoTerapkan: true });
  assert.equal(rSkip.status, 'gagal-sebelumnya');
  const rManual = await pembaruan.cekDanUnduh(upMock, { manual: true, autoTerapkan: false });
  assert.equal(rManual.status, 'siap');
  document.getElementById('pmb-latar')?.remove();
});

/* ── 2. Android Hardware/Gesture Back + Router Stack ── */
await uji('Navigasi tumpukan layar & tombol Back fisik mundur urut lalu 2x keluar di Beranda', () => {
  router.resetRiwayatLayar();
  router.go('home');
  router.go('notes');
  router.go('editor');
  router.go('set');
  assert.deepEqual(router.daftarRiwayatLayar(), ['home', 'notes', 'editor']);

  /* Uji prioritas overlay LIFO */
  let modalTerbuka = true;
  const lepas = router.daftarkanPenanganKembali(() => {
    if (!modalTerbuka) return false;
    modalTerbuka = false;
    return true;
  });

  const h0 = router.tanganiTombolKembaliPerangkat({ sekarang: 1000, tanpaToast: true });
  assert.equal(h0.aksi, 'overlay');
  assert.equal(router.cur, 'set', 'layar tidak berubah saat overlay ditutup');
  lepas();

  /* Mundur satu per satu: set -> editor -> notes -> home */
  assert.equal(router.tanganiTombolKembaliPerangkat({ sekarang: 1100, tanpaToast: true }).layar, 'editor');
  assert.equal(router.tanganiTombolKembaliPerangkat({ sekarang: 1200, tanpaToast: true }).layar, 'notes');
  assert.equal(router.tanganiTombolKembaliPerangkat({ sekarang: 1300, tanpaToast: true }).layar, 'home');

  /* Di Beranda: ketukan ke-1 konfirmasi, ketukan ke-2 dalam 2 detik -> keluar */
  const k1 = router.tanganiTombolKembaliPerangkat({ sekarang: 2000, tanpaToast: true });
  assert.equal(k1.ditangani, true);
  assert.equal(k1.aksi, 'konfirmasi-keluar');
  const k2 = router.tanganiTombolKembaliPerangkat({ sekarang: 3000, tanpaToast: true });
  assert.equal(k2.ditangani, false);
  assert.equal(k2.aksi, 'keluar');
});

await uji('Layar anak (musik-eq -> musik -> home) kembali ke induk dengan benar', () => {
  router.resetRiwayatLayar();
  router.go('home');
  router.go('musik');
  router.go('musik-eq');
  assert.equal(router.tanganiTombolKembaliPerangkat({ sekarang: 5000, tanpaToast: true }).layar, 'musik');
  assert.equal(router.tanganiTombolKembaliPerangkat({ sekarang: 5100, tanpaToast: true }).layar, 'home');
});

/* ── 3. Universal Fix: Simpan Berkas Native Android + Native Java & CI Audits ── */
await uji('simpanBerkasPerangkat memakai HaraNative.saveFileToDownloads di Android & fallback di Web', async () => {
  let panggilan = null;
  window.HaraNative = {
    saveFileToDownloads: (nama, mime, b64) => {
      panggilan = { nama, mime, b64 };
      return 'Pictures/Hara/' + nama;
    },
  };
  const rNative = await unduhMod.simpanBerkasPerangkat('senja.jpg', new Uint8Array([1, 2, 3, 4]), 'image/jpeg');
  assert.equal(rNative.metode, 'android-native');
  assert.equal(rNative.lokasi, 'Pictures/Hara/senja.jpg');
  assert.equal(panggilan.mime, 'image/jpeg');
  assert.equal(panggilan.b64, 'AQIDBA==');

  delete window.HaraNative;
  const rWeb = await unduhMod.simpanBerkasPerangkat('catatan.md', '# Halo', 'text/markdown');
  assert.equal(rWeb.metode, 'web-download');
});

await uji('Audit file Android native & GitHub Actions OTA workflow', () => {
  const mainAct = fs.readFileSync('android/app/src/main/java/id/hara/app/MainActivity.java', 'utf8');
  assert.ok(mainAct.includes('OnBackPressedCallback'), 'MainActivity harus punya OnBackPressedCallback');
  assert.ok(mainAct.includes('__haraHandleHardwareBack'), 'MainActivity harus memanggil __haraHandleHardwareBack');
  assert.ok(mainAct.includes('public void exitApp()'), 'MainActivity harus menyediakan HaraNative.exitApp()');
  assert.ok(mainAct.includes('saveFileToDownloads'), 'MainActivity harus menyediakan saveFileToDownloads MediaStore');

  const musicCtrl = fs.readFileSync('android/app/src/main/java/id/hara/app/MusicControlsPlugin.java', 'utf8');
  assert.ok(musicCtrl.includes('handleOnDestroy'), 'MusicControlsPlugin harus membersihkan resource di handleOnDestroy');

  const ci = fs.readFileSync('android/scripts/ci-build.sh', 'utf8');
  assert.ok(ci.includes('refs/heads/arena/64023162-hara') && ci.includes('refs/heads/main'), 'ci-build.sh harus mendukung branch aktif dan main');
  assert.ok(ci.includes('gh release upload "$TAG" "$OUT/version.json" --clobber'), 'ci-build.sh harus mengunggah version.json ke web-latest');
  assert.ok(ci.indexOf('Terbit OTA web-latest') < ci.indexOf('== Gradle =='), 'OTA web-latest harus diterbitkan cepat sebelum kompilasi Gradle');
});

console.log(`\nSemua ${lulus} uji OTA, Android Back, & Universal lulus!`);
process.exit(0);
