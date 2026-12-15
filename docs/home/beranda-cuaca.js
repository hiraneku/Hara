/**
 * Cuaca Interaktif Beranda + Glass Weather Sheet + Ganti Kota
 * - Open-Meteo API (tanpa API key, 100% gratis & ramah privasi)
 * - 12 kota populer siap pilih 1-ketuk offline + pencarian kota global (Open-Meteo Geocoding)
 * - Detail suhu terasa, kelembapan, angin, fase matahari/bulan, & prakiraan 8 jam ke depan
 */

import { t as tr, bahasaSekarang } from '../core/i18n.js?v=20261215105158';
import { esc } from '../core/dom.js?v=20261215105158';
import { toast } from '../core/toast.js?v=20261215105158';
import { ambilTemaBeranda, warnaAksenAktif, hexKeRgbTriplet } from './beranda-tema.js?v=20261215105158';

const KUNCI_LOKASI = 'hara.beranda.lokasi.v1';
const KUNCI_CUACA = 'hara.cuacaTerakhir';
const SEGAR_MS = 15 * 60 * 1000;

export const LOKASI_BAWAAN = Object.freeze({
  nama: 'Balikpapan',
  wilayah: 'Kalimantan Timur',
  lat: -1.2379,
  lon: 116.8529,
});

export const KOTA_POPULER = Object.freeze([
  { nama: 'Balikpapan',  wilayah: 'Kalimantan Timur', lat: -1.2379, lon: 116.8529 },
  { nama: 'Samarinda',   wilayah: 'Kalimantan Timur', lat: -0.5022, lon: 117.1536 },
  { nama: 'Jakarta',     wilayah: 'DKI Jakarta',      lat: -6.2088, lon: 106.8456 },
  { nama: 'Bandung',     wilayah: 'Jawa Barat',       lat: -6.9175, lon: 107.6191 },
  { nama: 'Yogyakarta',  wilayah: 'DI Yogyakarta',    lat: -7.7956, lon: 110.3695 },
  { nama: 'Surabaya',    wilayah: 'Jawa Timur',       lat: -7.2575, lon: 112.7521 },
  { nama: 'Semarang',    wilayah: 'Jawa Tengah',      lat: -6.9667, lon: 110.4167 },
  { nama: 'Denpasar',    wilayah: 'Bali',             lat: -8.6705, lon: 115.2126 },
  { nama: 'Makassar',    wilayah: 'Sulawesi Selatan', lat: -5.1477, lon: 119.4327 },
  { nama: 'Medan',       wilayah: 'Sumatera Utara',   lat: 3.5952,  lon: 98.6722 },
  { nama: 'Singapura',   wilayah: 'Singapura',        lat: 1.3521,  lon: 103.8198 },
  { nama: 'Tokyo',       wilayah: 'Jepang',           lat: 35.6762, lon: 139.6503 },
]);

export const KODE_CUACA = [
  [[0], 'Cerah', 'sun'],
  [[1, 2], 'Cerah berawan', 'cloud-sun'],
  [[3], 'Berawan', 'cloud'],
  [[45, 48], 'Berkabut', 'fog'],
  [[51, 53, 55, 56, 57], 'Gerimis', 'rain'],
  [[61, 63, 65, 66, 67, 80, 81, 82], 'Hujan', 'rain'],
  [[71, 73, 75, 77, 85, 86], 'Salju', 'snow'],
  [[95, 96, 99], 'Badai petir', 'storm'],
];

const AWAN = 'M7 18h10.5a4 4 0 0 0 .4-8 6 6 0 0 0-11.6 1.8A3.4 3.4 0 0 0 7 18z';
const ICO = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  'cloud-sun': `<path d="${AWAN}"/><circle cx="8" cy="7" r="2.5"/><path d="M8 2v1M3.5 7H3M5 3.6l.6.6M11 3.6l-.6.6"/>`,
  cloud: `<path d="${AWAN}"/>`,
  fog: '<path d="M4 9h16M3 13h18M6 17h12"/>',
  rain: `<path d="${AWAN}"/><path d="M8 20l-1 2M12 20l-1 2M16 20l-1 2"/>`,
  snow: `<path d="${AWAN}"/><path d="M8 21v.01M12 21v.01M16 21v.01"/>`,
  storm: `<path d="${AWAN}"/><path d="M12 15l-2 4h3l-2 4"/>`,
  pin: '<path d="M12 21s-6-5.6-6-10a6 6 0 1 1 12 0c0 4.4-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>',
  drop: '<path d="M12 3.2C9.2 7 6.5 10.4 6.5 13.8a5.5 5.5 0 0 0 11 0C17.5 10.4 14.8 7 12 3.2z"/>',
  wind: '<path d="M3 9h12a2.5 2.5 0 1 0-2.5-2.5M3 14h15a2.5 2.5 0 1 1-2.5 2.5M3 19h8"/>',
  sunrise: '<path d="M12 3v5M5.2 10.2l1.4 1.4M18.8 10.2l-1.4 1.4M3 18h18M7 18a5 5 0 0 1 10 0"/>',
  refresh: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
  gps: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="7" stroke-dasharray="2 2"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
};
const svg = (k, cls = 'bh-cw-ico') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k] || ICO.cloud}</svg>`;

export function infoKodeCuaca(kode, siang = true) {
  const hit = KODE_CUACA.find(([daftar]) => daftar.includes(kode));
  if (!hit) return { label: 'Tidak diketahui', ikon: 'cloud' };
  const ikon = hit[2] === 'sun' && siang === false ? 'moon' : hit[2];
  return { label: hit[1], ikon };
}

export function ambilLokasiCuaca() {
  try {
    const raw = JSON.parse(localStorage.getItem(KUNCI_LOKASI) || 'null');
    if (raw && typeof raw.nama === 'string' && Number.isFinite(Number(raw.lat)) && Number.isFinite(Number(raw.lon))) {
      return {
        nama: raw.nama.trim().slice(0, 40) || LOKASI_BAWAAN.nama,
        wilayah: String(raw.wilayah || '').trim().slice(0, 48),
        lat: Number(raw.lat),
        lon: Number(raw.lon),
      };
    }
  } catch {}
  return { ...LOKASI_BAWAAN };
}

export function simpanLokasiCuaca(lok) {
  const bersih = {
    nama: String(lok?.nama || LOKASI_BAWAAN.nama).trim().slice(0, 40) || LOKASI_BAWAAN.nama,
    wilayah: String(lok?.wilayah || '').trim().slice(0, 48),
    lat: Number.isFinite(Number(lok?.lat)) ? Number(lok.lat) : LOKASI_BAWAAN.lat,
    lon: Number.isFinite(Number(lok?.lon)) ? Number(lok.lon) : LOKASI_BAWAAN.lon,
  };
  try { localStorage.setItem(KUNCI_LOKASI, JSON.stringify(bersih)); } catch {}
  return bersih;
}

/* Parse & normalisasi respons Open-Meteo menjadi objek ringkas & aman */
export function normalisasiResponCuaca(j, lok = ambilLokasiCuaca(), nowMs = Date.now()) {
  const cur = j?.current || {};
  const hourly = j?.hourly || {};
  const daily = j?.daily || {};

  // Ambil 8 jam ke depan mulai dari jam lokal sekarang
  const waktuJam = Array.isArray(hourly.time) ? hourly.time : [];
  const suhuJam = Array.isArray(hourly.temperature_2m) ? hourly.temperature_2m : [];
  const kodeJam = Array.isArray(hourly.weather_code) ? hourly.weather_code : [];
  const hujanJam = Array.isArray(hourly.precipitation_probability) ? hourly.precipitation_probability : [];

  const curIso = typeof cur.time === 'string' ? cur.time.slice(0, 13) : '';
  let idxMulai = curIso ? waktuJam.findIndex(t => String(t).slice(0, 13) >= curIso) : 0;
  if (idxMulai < 0) idxMulai = 0;

  const perJam = [];
  for (let i = idxMulai; i < Math.min(waktuJam.length, idxMulai + 8); i++) {
    const tStr = String(waktuJam[i] || '');
    const hh = tStr.slice(11, 16) || '--:--';
    const jamAngka = Number(hh.slice(0, 2));
    const siangJam = Number.isFinite(jamAngka) ? (jamAngka >= 6 && jamAngka < 18) : true;
    perJam.push({
      jam: i === idxMulai ? 'Kini' : hh,
      suhu: Number.isFinite(Number(suhuJam[i])) ? Math.round(Number(suhuJam[i])) : Math.round(Number(cur.temperature_2m || 0)),
      kode: Number.isFinite(Number(kodeJam[i])) ? Number(kodeJam[i]) : Number(cur.weather_code || 0),
      hujan: Number.isFinite(Number(hujanJam[i])) ? Math.round(Number(hujanJam[i])) : 0,
      siang: siangJam,
    });
  }

  const terbit = Array.isArray(daily.sunrise) && daily.sunrise[0] ? String(daily.sunrise[0]).slice(11, 16) : '';
  const terbenam = Array.isArray(daily.sunset) && daily.sunset[0] ? String(daily.sunset[0]).slice(11, 16) : '';
  const maks = Array.isArray(daily.temperature_2m_max) && Number.isFinite(Number(daily.temperature_2m_max[0]))
    ? Math.round(Number(daily.temperature_2m_max[0])) : null;
  const min = Array.isArray(daily.temperature_2m_min) && Number.isFinite(Number(daily.temperature_2m_min[0]))
    ? Math.round(Number(daily.temperature_2m_min[0])) : null;

  return {
    suhu: Math.round(Number(cur.temperature_2m ?? 0)),
    terasa: Number.isFinite(Number(cur.apparent_temperature)) ? Math.round(Number(cur.apparent_temperature)) : null,
    lembap: Number.isFinite(Number(cur.relative_humidity_2m)) ? Math.round(Number(cur.relative_humidity_2m)) : null,
    angin: Number.isFinite(Number(cur.wind_speed_10m)) ? Math.round(Number(cur.wind_speed_10m)) : null,
    kode: Number.isFinite(Number(cur.weather_code)) ? Number(cur.weather_code) : 0,
    siang: cur.is_day === 1 || cur.is_day === true,
    terbit,
    terbenam,
    maks,
    min,
    perJam,
    lokasiNama: lok.nama,
    lat: lok.lat,
    lon: lok.lon,
    waktu: nowMs,
  };
}

/**
 * Hitung persentase posisi matahari harian (0..100) dari "HH:MM" terbit & terbenam.
 */
export function hitungFaseMatahari(terbit, terbenam, d = new Date()) {
  const keMenit = hhmm => {
    const m = String(hhmm || '').match(/^(\d{1,2}):(\d{2})$/);
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };
  const m1 = keMenit(terbit);
  const m2 = keMenit(terbenam);
  const kini = d.getHours() * 60 + d.getMinutes();
  if (m1 === null || m2 === null || m2 <= m1) {
    return { siang: kini >= 360 && kini < 1080, persen: 50 };
  }
  if (kini < m1) return { siang: false, persen: 0 };
  if (kini > m2) return { siang: false, persen: 100 };
  return { siang: true, persen: Math.round(((kini - m1) / (m2 - m1)) * 100) };
}

let cuacaCache = null;
let cuacaGagal = false;
const pendengarCuaca = new Set();

try { cuacaCache = JSON.parse(localStorage.getItem(KUNCI_CUACA) || 'null'); } catch { cuacaCache = null; }

function kabariCuaca() {
  for (const fn of pendengarCuaca) {
    try { fn(ambilRingkasanCuaca()); } catch {}
  }
}

export function onCuacaBerubah(fn) {
  if (typeof fn !== 'function') return () => {};
  pendengarCuaca.add(fn);
  return () => pendengarCuaca.delete(fn);
}

export function ambilDataCuacaMentah() {
  return cuacaCache;
}

export function ambilRingkasanCuaca() {
  const lok = ambilLokasiCuaca();
  if (!cuacaCache || typeof cuacaCache.suhu !== 'number') {
    return {
      suhu: '--°',
      label: cuacaGagal ? tr('Tidak ada koneksi') : tr('Memuat…'),
      ikon: 'cloud',
      namaKota: lok.nama,
      detail: null,
    };
  }
  const info = infoKodeCuaca(cuacaCache.kode, cuacaCache.siang !== false);
  return {
    suhu: `${cuacaCache.suhu}°C`,
    label: tr(info.label),
    ikon: info.ikon,
    namaKota: lok.nama,
    detail: cuacaCache,
  };
}

function bangunUrlCuaca(lok) {
  return `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lok.lat)}&longitude=${encodeURIComponent(lok.lon)}`
    + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day'
    + '&hourly=temperature_2m,weather_code,precipitation_probability'
    + '&daily=sunrise,sunset,temperature_2m_max,temperature_2m_min'
    + '&forecast_days=2&timezone=auto';
}

export async function ambilCuacaBeranda(paksa = false) {
  const lok = ambilLokasiCuaca();
  const samaLokasi = cuacaCache &&
    Math.abs((cuacaCache.lat ?? lok.lat) - lok.lat) < 0.01 &&
    Math.abs((cuacaCache.lon ?? lok.lon) - lok.lon) < 0.01;
  if (!paksa && samaLokasi && cuacaCache.perJam && Date.now() - (cuacaCache.waktu || 0) < SEGAR_MS) {
    return cuacaCache;
  }
  try {
    const r = await fetch(bangunUrlCuaca(lok), { cache: 'no-store' });
    if (!r.ok) throw new Error('http ' + r.status);
    const j = await r.json();
    cuacaCache = normalisasiResponCuaca(j, lok);
    cuacaGagal = false;
    try { localStorage.setItem(KUNCI_CUACA, JSON.stringify(cuacaCache)); } catch {}
  } catch {
    cuacaGagal = true;
  }
  kabariCuaca();
  return cuacaCache;
}

export async function gantiKotaCuaca(lok) {
  const baru = simpanLokasiCuaca(lok);
  // Reset cache agar tampilan segera merefleksikan kota baru sambil memuat
  cuacaCache = cuacaCache ? { ...cuacaCache, lokasiNama: baru.nama, lat: baru.lat, lon: baru.lon, waktu: 0 } : null;
  kabariCuaca();
  await ambilCuacaBeranda(true);
  return baru;
}

export async function cariKotaOpenMeteo(query) {
  const q = String(query || '').trim();
  if (q.length < 2) return [];
  const lang = bahasaSekarang() || 'id';
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=${encodeURIComponent(lang)}&format=json`;
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error('http ' + r.status);
  const j = await r.json();
  const list = Array.isArray(j?.results) ? j.results : [];
  return list.map(x => ({
    nama: String(x.name || '').trim(),
    wilayah: [x.admin1, x.country].filter(Boolean).join(', '),
    lat: Number(x.latitude),
    lon: Number(x.longitude),
  })).filter(x => x.nama && Number.isFinite(x.lat) && Number.isFinite(x.lon));
}

/* ═══════════════════════════════════════════════════════════════════════════
   GLASS WEATHER SHEET INTERAKTIF (#bh-cuaca-bg)
   ═══════════════════════════════════════════════════════════════════════════ */

let sheetEl = null;

export function tutupCuacaSheet() {
  if (sheetEl) {
    sheetEl.remove();
    sheetEl = null;
  }
}

export function bukaCuacaSheet() {
  tutupCuacaSheet();
  const bg = document.createElement('div');
  bg.id = 'bh-cuaca-bg';
  bg.className = 'bh-cw-bg';
  bg.setAttribute('role', 'dialog');
  bg.setAttribute('aria-modal', 'true');
  bg.setAttribute('aria-label', tr('Detail cuaca'));
  sheetEl = bg;

  let modePilihKota = false;
  let sedangMuat = false;
  let hasilCari = [];
  let pesanCari = '';
  let kueriCari = '';
  let timerCari = null;

  const render = () => {
    const t = ambilTemaBeranda();
    const aksen = warnaAksenAktif(t);
    const rgb = hexKeRgbTriplet(aksen);
    const lok = ambilLokasiCuaca();
    const ring = ambilRingkasanCuaca();
    const d = ring.detail;
    const fase = hitungFaseMatahari(d?.terbit, d?.terbenam);

    const rentang = (d && d.min !== null && d.maks !== null)
      ? `${tr('Min')} ${d.min}° · ${tr('Maks')} ${d.maks}°`
      : '';

    const perJamHtml = (d?.perJam?.length)
      ? `<div class="bh-cw-sec">
          <div class="bh-cw-sec-t">${tr('Prakiraan per jam')}</div>
          <div class="bh-cw-hours">
            ${d.perJam.map(h => {
              const info = infoKodeCuaca(h.kode, h.siang);
              return `<div class="bh-cw-hr">
                <span class="bh-cw-hr-t">${esc(h.jam === 'Kini' ? tr('Kini') : h.jam)}</span>
                ${svg(info.ikon, 'bh-cw-hr-ico')}
                <b class="bh-cw-hr-s">${h.suhu}°</b>
                <small class="bh-cw-hr-p">${h.hujan > 0 ? `${h.hujan}%` : '—'}</small>
              </div>`;
            }).join('')}
          </div>
        </div>`
      : '';

    const panelKotaHtml = modePilihKota ? `
      <div class="bh-cw-kota-panel">
        <div class="bh-cw-search-row">
          ${svg('search', 'bh-cw-sico')}
          <input type="search" class="bh-cw-in" id="bh-cw-cari-in" value="${esc(kueriCari)}" placeholder="${esc(tr('Cari kota di seluruh dunia…'))}" autocomplete="off">
          <button type="button" class="bh-cw-gps" data-cw="gps" title="${esc(tr('Gunakan lokasi perangkat'))}" aria-label="${esc(tr('Gunakan lokasi perangkat'))}">${svg('gps')}</button>
        </div>
        ${pesanCari ? `<p class="bh-cw-msg">${esc(pesanCari)}</p>` : ''}
        ${hasilCari.length ? `
          <div class="bh-cw-res">
            ${hasilCari.map((k, idx) => `
              <button type="button" class="bh-cw-res-item" data-cw-res="${idx}">
                <b>${esc(k.nama)}</b>
                <small>${esc(k.wilayah)}</small>
              </button>
            `).join('')}
          </div>
        ` : ''}
        <div class="bh-cw-sec-t">${tr('Kota populer')}</div>
        <div class="bh-cw-chips">
          ${KOTA_POPULER.map((k, idx) => {
            const aktif = k.nama.toLowerCase() === lok.nama.toLowerCase();
            return `<button type="button" class="bh-cw-chip${aktif ? ' on' : ''}" data-cw-pop="${idx}">${esc(k.nama)}</button>`;
          }).join('')}
        </div>
      </div>
    ` : '';

    bg.innerHTML = `<div class="bh-cw-panel" style="--bh-aksen:${esc(aksen)};--bh-aksen-rgb:${rgb}">
      <div class="bh-sh-grab" aria-hidden="true"></div>
      <header class="bh-cw-head">
        <div class="bh-cw-loc">
          ${svg('pin')}
          <div>
            <h3>${esc(lok.nama)}</h3>
            ${lok.wilayah ? `<small>${esc(lok.wilayah)}</small>` : ''}
          </div>
        </div>
        <div class="bh-cw-hacts">
          <button type="button" class="bh-cw-ibtn${modePilihKota ? ' on' : ''}" data-cw="toggle-kota" title="${esc(tr('Ganti kota'))}">${svg('search')}<span>${tr('Ganti kota')}</span></button>
          <button type="button" class="bh-cw-ibtn${sedangMuat ? ' spin' : ''}" data-cw="segar" title="${esc(tr('Muat ulang cuaca'))}" aria-label="${esc(tr('Muat ulang cuaca'))}">${svg('refresh')}</button>
          <button type="button" class="bh-cw-x" data-cw="tutup" data-tutup aria-label="${esc(tr('Tutup'))}">${svg('x')}</button>
        </div>
      </header>

      <div class="bh-cw-body">
        ${panelKotaHtml}

        <div class="bh-cw-hero">
          <div class="bh-cw-hero-l">
            ${svg(ring.ikon, 'bh-cw-big-ico')}
            <div>
              <div class="bh-cw-temp">${esc(ring.suhu)}</div>
              <div class="bh-cw-desc">${esc(ring.label)}</div>
            </div>
          </div>
          <div class="bh-cw-hero-r">
            ${d?.terasa !== null && d?.terasa !== undefined ? `<span>${tr('Terasa')} <b>${d.terasa}°C</b></span>` : ''}
            ${rentang ? `<small>${esc(rentang)}</small>` : ''}
            <small class="bh-cw-fase">${svg(fase.siang ? 'sun' : 'moon', 'bh-cw-mini-ico')}<span>${fase.siang ? tr('Fase siang') : tr('Fase malam')}</span></small>
          </div>
        </div>

        <div class="bh-cw-metrics">
          <div class="bh-cw-met">
            <span class="bh-cw-mlbl">${svg('drop')}<span>${tr('Kelembapan')}</span></span>
            <b>${d?.lembap !== null && d?.lembap !== undefined ? `${d.lembap}%` : '—'}</b>
          </div>
          <div class="bh-cw-met">
            <span class="bh-cw-mlbl">${svg('wind')}<span>${tr('Angin')}</span></span>
            <b>${d?.angin !== null && d?.angin !== undefined ? `${d.angin} km/j` : '—'}</b>
          </div>
          <div class="bh-cw-met bh-cw-met-sun">
            <span class="bh-cw-mlbl">${svg('sunrise')}<span>${tr('Matahari')}</span></span>
            <b>${d?.terbit && d?.terbenam ? `${d.terbit} – ${d.terbenam}` : '—'}</b>
            <span class="bh-cw-sbar"><i style="width:${fase.persen}%"></i></span>
          </div>
        </div>

        ${perJamHtml}
      </div>
    </div>`;
  };

  bg.addEventListener('click', async e => {
    if (e.target === bg) { tutupCuacaSheet(); return; }

    const popBtn = e.target.closest('[data-cw-pop]');
    if (popBtn) {
      const kota = KOTA_POPULER[Number(popBtn.dataset.cwPop)];
      if (kota) {
        sedangMuat = true;
        modePilihKota = false;
        render();
        await gantiKotaCuaca(kota);
        sedangMuat = false;
        toast(`${tr('Kota cuaca diubah')}: ${kota.nama}`);
        render();
      }
      return;
    }

    const resBtn = e.target.closest('[data-cw-res]');
    if (resBtn) {
      const kota = hasilCari[Number(resBtn.dataset.cwRes)];
      if (kota) {
        sedangMuat = true;
        modePilihKota = false;
        hasilCari = [];
        kueriCari = '';
        render();
        await gantiKotaCuaca(kota);
        sedangMuat = false;
        toast(`${tr('Kota cuaca diubah')}: ${kota.nama}`);
        render();
      }
      return;
    }

    const act = e.target.closest('[data-cw]');
    if (!act) return;
    const cmd = act.dataset.cw;
    if (cmd === 'tutup') { tutupCuacaSheet(); return; }
    if (cmd === 'toggle-kota') {
      modePilihKota = !modePilihKota;
      render();
      if (modePilihKota) bg.querySelector('#bh-cw-cari-in')?.focus?.();
      return;
    }
    if (cmd === 'segar') {
      sedangMuat = true;
      render();
      await ambilCuacaBeranda(true);
      sedangMuat = false;
      render();
      return;
    }
    if (cmd === 'gps') {
      if (!navigator?.geolocation) {
        toast(tr('Lokasi perangkat tidak tersedia'));
        return;
      }
      pesanCari = tr('Mendeteksi lokasi…');
      render();
      navigator.geolocation.getCurrentPosition(
        async pos => {
          sedangMuat = true;
          modePilihKota = false;
          pesanCari = '';
          render();
          await gantiKotaCuaca({
            nama: tr('Lokasiku'),
            wilayah: `${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)}`,
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
          });
          sedangMuat = false;
          toast(tr('Lokasi cuaca diperbarui'));
          render();
        },
        () => {
          pesanCari = tr('Izin lokasi ditolak atau tidak tersedia.');
          render();
        },
        { timeout: 8000 }
      );
    }
  });

  bg.addEventListener('input', e => {
    if (!e.target.matches?.('#bh-cw-cari-in')) return;
    kueriCari = e.target.value;
    clearTimeout(timerCari);
    if (kueriCari.trim().length < 2) {
      hasilCari = [];
      pesanCari = '';
      render();
      bg.querySelector('#bh-cw-cari-in')?.focus?.();
      return;
    }
    timerCari = setTimeout(async () => {
      try {
        pesanCari = tr('Mencari kota…');
        const list = await cariKotaOpenMeteo(kueriCari);
        hasilCari = list;
        pesanCari = list.length ? '' : tr('Kota tidak ditemukan.');
      } catch {
        hasilCari = [];
        pesanCari = tr('Gagal mencari kota (periksa koneksi).');
      }
      if (sheetEl === bg) {
        render();
        const inp = bg.querySelector('#bh-cw-cari-in');
        if (inp) { inp.focus?.(); inp.setSelectionRange?.(inp.value.length, inp.value.length); }
      }
    }, 320);
  });

  bg.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); tutupCuacaSheet(); }
  });

  render();
  document.body.appendChild(bg);
  // Pastikan data prakiraan per jam lengkap bila sebelumnya baru cache versi ringkas
  if (!cuacaCache || !cuacaCache.perJam) {
    sedangMuat = true;
    render();
    ambilCuacaBeranda(true).then(() => {
      if (sheetEl === bg) { sedangMuat = false; render(); }
    });
  }
}
