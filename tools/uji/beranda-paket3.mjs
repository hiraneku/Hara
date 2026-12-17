/**
 * Uji otomatis Beranda Paket 3:
 *   1. Fungsi murni normalisasiResponCuaca (8 jam ke depan, terasa/lembap/angin, min/maks) & hitungFaseMatahari
 *   2. Glass Weather Sheet + Ganti Kota 1-ketuk (12 kota populer) + Pencarian Kota Global + sinkron live ke Hero
 *   3. Mode "StandBy / Meja Kerja": buka dari topbar/jam, 3 gaya jam, mode redup malam, kontrol Pomodoro, & tutup bersih
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const baca = rel => readFileSync(resolve(ROOT, rel), 'utf8');
const muat = rel => import(pathToFileURL(resolve(ROOT, rel)).href);

const html = baca('docs/index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
const dom = new JSDOM(html, { url: 'https://hara.local/' });
globalThis.window = dom.window;
globalThis.self = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.sessionStorage = dom.window.sessionStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.Element = dom.window.Element;
globalThis.Event = dom.window.Event;
globalThis.CustomEvent = dom.window.CustomEvent;
globalThis.MouseEvent = dom.window.MouseEvent;
globalThis.KeyboardEvent = dom.window.KeyboardEvent;
globalThis.requestAnimationFrame = cb => setTimeout(() => cb(Date.now()), 0);
globalThis.cancelAnimationFrame = id => clearTimeout(id);
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });

// Mock fetch Open-Meteo (forecast & geocoding)
globalThis.fetch = async url => {
  const u = String(url);
  if (u.includes('geocoding-api.open-meteo.com')) {
    return {
      ok: true,
      async json() {
        return {
          results: [
            { name: 'Kyoto', admin1: 'Kyoto', country: 'Japan', latitude: 35.0116, longitude: 135.7681 },
          ],
        };
      },
    };
  }
  return {
    ok: true,
    async json() {
      return {
        current: {
          time: '2026-12-11T14:00',
          temperature_2m: 22.4,
          apparent_temperature: 21.1,
          relative_humidity_2m: 64,
          wind_speed_10m: 12.6,
          weather_code: 1,
          is_day: 1,
        },
        hourly: {
          time: [
            '2026-12-11T13:00', '2026-12-11T14:00', '2026-12-11T15:00', '2026-12-11T16:00',
            '2026-12-11T17:00', '2026-12-11T18:00', '2026-12-11T19:00', '2026-12-11T20:00',
            '2026-12-11T21:00', '2026-12-11T22:00',
          ],
          temperature_2m: [21, 22, 23, 22, 20, 19, 18, 17, 17, 16],
          weather_code: [1, 1, 2, 3, 61, 61, 3, 0, 0, 0],
          precipitation_probability: [10, 15, 20, 35, 70, 65, 25, 5, 0, 0],
        },
        daily: {
          sunrise: ['2026-12-11T06:12'],
          sunset: ['2026-12-11T17:48'],
          temperature_2m_max: [24.2],
          temperature_2m_min: [15.8],
        },
      };
    },
  };
};

// Seed 1 lagu agar pil Musik di StandBy ikut teruji
localStorage.setItem('hara.v1.musik', JSON.stringify({
  lagu: [{ id: 'lagu-sb', nama: 'Desk Ambient', durasi: 180, tipe: 'audio/mpeg', ukuran: 1024, ditambah: 1000, sampulAda: false }],
  terakhirId: 'lagu-sb',
}));

const verMatch = baca('docs/home/beranda.js').match(/\?v=(\d+)/);
const qs = verMatch ? `?v=${verMatch[1]}` : '';
const muatV = rel => import(pathToFileURL(resolve(ROOT, rel)).href + qs);

const { registerViews, go } = await muatV('docs/core/router.js');
const cuacaMod = await muatV('docs/home/beranda-cuaca.js');
const bentoMod = await muatV('docs/home/beranda-bento.js');
const standbyMod = await muatV('docs/home/beranda-standby.js');
const berandaMod = await muat('docs/home/beranda.js');

let lolos = 0;
let gagal = 0;
async function tes(nama, fn) {
  try {
    await fn();
    lolos++;
    console.log('✓', nama);
  } catch (err) {
    gagal++;
    console.error('✗', nama);
    console.error(' ', err.stack || err.message);
  }
}

registerViews({ home: berandaMod.berandaView }, { home: 'Beranda' });
berandaMod.mulaiBeranda();
go('home', { segar: true });
await new Promise(r => setTimeout(r, 30));

await tes('1. normalisasiResponCuaca & hitungFaseMatahari menghasilkan data presisi', () => {
  const norm = cuacaMod.normalisasiResponCuaca({
    current: { time: '2026-12-11T14:00', temperature_2m: 29.6, apparent_temperature: 32.1, relative_humidity_2m: 78, wind_speed_10m: 9.2, weather_code: 61, is_day: 1 },
    hourly: {
      time: Array.from({ length: 12 }, (_, i) => `2026-12-11T${String(12 + i).padStart(2, '0')}:00`),
      temperature_2m: Array(12).fill(29),
      weather_code: Array(12).fill(61),
      precipitation_probability: Array(12).fill(80),
    },
    daily: { sunrise: ['2026-12-11T06:00'], sunset: ['2026-12-11T18:00'], temperature_2m_max: [32], temperature_2m_min: [24] },
  }, { nama: 'Balikpapan', lat: -1.23, lon: 116.85 });

  assert.equal(norm.suhu, 30);
  assert.equal(norm.terasa, 32);
  assert.equal(norm.lembap, 78);
  assert.equal(norm.angin, 9);
  assert.equal(norm.perJam.length, 8, 'Prakiraan memuat 8 jam ke depan');
  assert.equal(norm.perJam[0].jam, 'Kini');
  assert.equal(norm.terbit, '06:00');
  assert.equal(norm.terbenam, '18:00');

  assert.deepEqual(cuacaMod.hitungFaseMatahari('06:00', '18:00', new Date(2026, 5, 1, 12, 0)), { siang: true, persen: 50 });
  assert.deepEqual(cuacaMod.hitungFaseMatahari('06:00', '18:00', new Date(2026, 5, 1, 4, 0)), { siang: false, persen: 0 });
  assert.deepEqual(cuacaMod.hitungFaseMatahari('06:00', '18:00', new Date(2026, 5, 1, 21, 0)), { siang: false, persen: 100 });
});

await tes('2. Glass Weather Sheet: buka dari kartu cuaca, pilih kota Tokyo, & cari kota global Kyoto', async () => {
  document.querySelector('[data-bh="cuaca"]')?.click();
  await new Promise(r => setTimeout(r, 30));
  const sh = document.getElementById('bh-cuaca-bg');
  assert.ok(sh && sh.getAttribute('role') === 'dialog', 'Glass Weather Sheet terbuka sebagai dialog');
  assert.ok(sh.querySelector('[data-tutup]'), 'Memiliki tombol tutup kompatibel Android Back');
  assert.equal(sh.querySelectorAll('.bh-cw-hr').length, 8, 'Menampilkan 8 kartu prakiraan per jam');

  // Buka panel Ganti Kota -> 12 kota populer -> klik Tokyo
  sh.querySelector('[data-cw="toggle-kota"]')?.click();
  assert.equal(sh.querySelectorAll('[data-cw-pop]').length, 12, '12 kota populer tersedia 1-ketuk');
  const idxTokyo = cuacaMod.KOTA_POPULER.findIndex(k => k.nama === 'Tokyo');
  sh.querySelector(`[data-cw-pop="${idxTokyo}"]`)?.click();
  await new Promise(r => setTimeout(r, 40));

  assert.equal(cuacaMod.ambilLokasiCuaca().nama, 'Tokyo');
  assert.equal(document.getElementById('bh-lokasi-nama')?.textContent, 'Tokyo', 'Nama kota di Hero Beranda langsung berubah');
  assert.equal(document.getElementById('bh-suhu')?.textContent, '22°C');

  // Uji pencarian kota global (Kyoto)
  const hasil = await cuacaMod.cariKotaOpenMeteo('Kyoto');
  assert.equal(hasil.length, 1);
  assert.equal(hasil[0].nama, 'Kyoto');
  cuacaMod.tutupCuacaSheet();
  assert.equal(document.getElementById('bh-cuaca-bg'), null);
});

await tes('3. Mode StandBy / Meja Kerja: buka, 3 gaya jam, mode redup malam, kontrol Pomodoro, & tutup', () => {
  document.querySelector('.bh-standby-btn[data-bh="standby"]')?.click();
  const sb = document.getElementById('bh-standby-bg');
  assert.ok(sb && standbyMod.standbyTerbuka(), 'Mode StandBy fullscreen terbuka');
  assert.match(sb.querySelector('#bh-sb-hm')?.textContent || '', /^\d{2}:\d{2}$/);
  assert.ok((sb.querySelector('#bh-sb-meta')?.textContent || '').includes('Tokyo'), 'Meta cuaca menampilkan kota aktif');
  assert.equal(sb.querySelector('#bh-sb-mus-judul')?.textContent, 'Desk Ambient', 'Kontrol Musik mini tampil');

  const bersih = sb.querySelector('[data-sb="bersih"]');
  bersih.click();
  assert.equal(bersih.getAttribute('aria-pressed'),'true');
  assert.ok(sb.hasAttribute('data-bersih'));
  bersih.click();
  assert.ok(!sb.hasAttribute('data-bersih'));

  // Siklus 3 gaya jam: tipis -> editorial -> mono
  sb.querySelector('[data-sb="gaya"]')?.click();
  sb.querySelector('[data-jam="editorial"]').click();
  assert.ok(sb.classList.contains('bh-sb-editorial'));
  sb.querySelector('[data-sb="gaya"]')?.click();
  sb.querySelector('[data-jam="mono"]').click();
  assert.ok(sb.classList.contains('bh-sb-mono'));

  // Toggle Mode Redup Malam (Dim)
  sb.querySelector('[data-sb="dim"]')?.click();
  assert.ok(sb.classList.contains('bh-sb-dim'));

  // Mulai & jeda Pomodoro langsung dari StandBy
  assert.equal(bentoMod.ambilStatusFokus().berjalan, false);
  sb.querySelector('[data-sb="fok-play"]')?.click();
  assert.equal(bentoMod.ambilStatusFokus().berjalan, true);
  sb.querySelector('[data-sb="fok-play"]')?.click();
  assert.equal(bentoMod.ambilStatusFokus().berjalan, false);

  // Tutup dengan tombol Escape
  document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(standbyMod.standbyTerbuka(), false);
  assert.equal(document.getElementById('bh-standby-bg'), null);
});

console.log(`\nHasil uji Beranda Paket 3 (StandBy & Cuaca Interaktif): ${lolos} lolos, ${gagal} gagal`);
if (gagal > 0) process.exit(1);
process.exit(0);
