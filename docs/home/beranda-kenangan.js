/**
 * Beranda Paket 5.3 — Widget "Papan Kenangan" (Photo & Pixel Pinboard)
 *
 * Fitur:
 *  - Menampilkan galeri Polaroid hangat atau Film Strip 35mm sinematik di Beranda.
 *  - Menggabungkan otomatis:
 *      1. Foto kenangan pribadi dari galeri perangkat (dikompresi ringan & disimpan 100% offline di IndexedDB)
 *      2. Karya Studio Piksel terbaru (dirender tajam pixel-perfect `image-rendering: pixelated`)
 *      3. Karya Studio Foto terbaru
 *  - 1-ketuk ubah gaya bingkai (Polaroid ↔ Film 35mm), tambah foto, edit caption, & hapus pin.
 *  - Lightbox kaca ringan untuk melihat pratinjau penuh + tombol langsung buka di Studio Piksel/Foto.
 *  - Prefiks CSS terisolasi `.bh-pb-*` / `data-pb`, validasi URL gambar ketat, & ringan 60fps.
 */

import { t as tr, bahasaSekarang } from '../core/i18n.js?v=20261215140844';
import { esc } from '../core/dom.js?v=20261215140844';
import { go, cur } from '../core/router.js?v=20261215140844';
import { toast } from '../core/toast.js?v=20261215140844';
import { daftarProyek as daftarProyekPiksel } from '../pixel/simpan.js?v=20261215140844';
import { antreBukaProyekPiksel } from '../pixel/layar.js?v=20261215140844';
import { daftarProyek as daftarProyekFoto } from '../foto/simpan.js?v=20261215140844';
import { bukaProyekFoto } from '../foto/layar.js?v=20261215140844';

const KUNCI_CFG = 'hara.beranda.kenangan.cfg.v1';
const DB_NAMA = 'hara.beranda.kenangan.db.v1';
const DB_VERSI = 1;
const STORE_PIN = 'pin';
const MAKS_PIN_PRIBADI = 6;
const MAKS_CAPTION = 36;
const MAKS_DIMENSI_KOMPRES = 640;

const ICO = {
  frame: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M21 15l-4.5-4.5L8.5 18"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 8h4M3 12h4M3 16h4M17 8h4M17 12h4M17 16h4"/>',
  polaroid: '<rect x="4" y="3" width="16" height="18" rx="2"/><rect x="7" y="6" width="10" height="9" rx="1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  pixel: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  foto: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="12" cy="12" r="3"/><path d="M8 5l1.5-2h5L16 5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
};
const svg = (k, cls = 'bh-pb-ico') =>
  `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k] || ICO.frame}</svg>`;

/**
 * Validasi URL gambar aman (hanya data:image/* atau blob: — cegah XSS / skema berbahaya).
 */
export function urlGambarAman(u) {
  const s = String(u || '').trim();
  if (!s) return '';
  if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/.test(s)) return s;
  if (/^blob:https?:\/\/[^\s"'<>]+$/.test(s)) return s;
  return '';
}

function formatTanggalPendek(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return '';
  const lok = { id: 'id-ID', en: 'en-US', ja: 'ja-JP' }[bahasaSekarang()] || 'id-ID';
  try {
    return new Intl.DateTimeFormat(lok, { day: 'numeric', month: 'short' }).format(new Date(ms));
  } catch { return ''; }
}

/* ── Konfigurasi & Metadata Pin Pribadi di localStorage ── */
export function ambilPengaturanKenangan() {
  try {
    const raw = JSON.parse(localStorage.getItem(KUNCI_CFG) || 'null');
    const gaya = raw?.gaya === 'film' ? 'film' : 'polaroid';
    const pinMeta = Array.isArray(raw?.pin)
      ? raw.pin
        .filter(x => x && typeof x.id === 'string')
        .map(x => ({
          id: x.id,
          caption: String(x.caption || '').trim().slice(0, MAKS_CAPTION),
          dibuat: Number(x.dibuat) || Date.now(),
          dataUrl: urlGambarAman(x.dataUrl), // fallback ringkas bila tanpa IndexedDB
        }))
        .slice(0, MAKS_PIN_PRIBADI)
      : [];
    return { gaya, pin: pinMeta };
  } catch {
    return { gaya: 'polaroid', pin: [] };
  }
}

function simpanPengaturanKenangan(cfg) {
  try {
    localStorage.setItem(KUNCI_CFG, JSON.stringify({
      gaya: cfg.gaya === 'film' ? 'film' : 'polaroid',
      pin: (cfg.pin || []).slice(0, MAKS_PIN_PRIBADI),
    }));
  } catch {}
}

export function aturGayaKenangan(gayaBaru) {
  const cfg = ambilPengaturanKenangan();
  cfg.gaya = gayaBaru === 'film' ? 'film' : 'polaroid';
  simpanPengaturanKenangan(cfg);
  return cfg.gaya;
}

export function ubahCaptionPinKenangan(id, captionBaru) {
  const cfg = ambilPengaturanKenangan();
  const target = cfg.pin.find(p => p.id === id);
  if (!target) return false;
  target.caption = String(captionBaru || '').trim().slice(0, MAKS_CAPTION);
  simpanPengaturanKenangan(cfg);
  return true;
}

/* ── Penyimpanan Blob Foto Pribadi (IndexedDB) ── */
let dbPromise = null;
function bukaDb() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise(resolve => {
    try {
      const req = indexedDB.open(DB_NAMA, DB_VERSI);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_PIN)) db.createObjectStore(STORE_PIN);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
  return dbPromise;
}

async function tulisBlobPin(id, blob) {
  const db = await bukaDb();
  if (!db) return false;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(STORE_PIN, 'readwrite');
      tx.objectStore(STORE_PIN).put(blob, id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch { resolve(false); }
  });
}

async function bacaBlobPin(id) {
  const db = await bukaDb();
  if (!db) return null;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(STORE_PIN, 'readonly');
      const req = tx.objectStore(STORE_PIN).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}

async function hapusBlobPin(id) {
  const db = await bukaDb();
  if (!db) return;
  await new Promise(resolve => {
    try {
      const tx = db.transaction(STORE_PIN, 'readwrite');
      tx.objectStore(STORE_PIN).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch { resolve(); }
  });
}

/* Cache in-memory untuk render sinkron instan */
let cachePiksel = [];
const cacheUrlPin = new Map(); // id -> blobUrl / dataUrl
let tokenMuat = 0;
let itemLightboxAktif = null;

export function lepaskanMediaKenangan() {
  for (const url of cacheUrlPin.values()) {
    if (String(url).startsWith('blob:')) {
      try { URL.revokeObjectURL(url); } catch {}
    }
  }
  cacheUrlPin.clear();
}

/**
 * Tambah pin foto pribadi baru (menerima Blob atau dataURL gambar aman).
 */
export async function tambahPinKenangan({ blob = null, dataUrl = '', caption = '' } = {}) {
  const cfg = ambilPengaturanKenangan();
  const id = 'pin-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const bersihCap = String(caption || '').trim().slice(0, MAKS_CAPTION);

  let tersimpanIdb = false;
  if (blob && typeof Blob !== 'undefined' && blob instanceof Blob) {
    tersimpanIdb = await tulisBlobPin(id, blob);
    if (tersimpanIdb && typeof URL !== 'undefined' && URL.createObjectURL) {
      try { cacheUrlPin.set(id, URL.createObjectURL(blob)); } catch {}
    }
  }

  const urlAman = urlGambarAman(dataUrl);
  if (!tersimpanIdb && !urlAman) return null;

  // Jika sudah penuh, hapus yang paling lama
  while (cfg.pin.length >= MAKS_PIN_PRIBADI) {
    const buang = cfg.pin.pop();
    if (buang) {
      const lamaUrl = cacheUrlPin.get(buang.id);
      if (lamaUrl && lamaUrl.startsWith('blob:')) { try { URL.revokeObjectURL(lamaUrl); } catch {} }
      cacheUrlPin.delete(buang.id);
      hapusBlobPin(buang.id).catch?.(() => {});
    }
  }

  const entri = {
    id,
    caption: bersihCap || tr('Kenangan'),
    dibuat: Date.now(),
    dataUrl: tersimpanIdb ? '' : urlAman,
  };
  if (!tersimpanIdb && urlAman) cacheUrlPin.set(id, urlAman);
  cfg.pin.unshift(entri);
  simpanPengaturanKenangan(cfg);
  return entri;
}

export async function hapusPinKenangan(id) {
  const cfg = ambilPengaturanKenangan();
  const sebelum = cfg.pin.length;
  cfg.pin = cfg.pin.filter(p => p.id !== id);
  if (cfg.pin.length === sebelum) return false;
  simpanPengaturanKenangan(cfg);
  const u = cacheUrlPin.get(id);
  if (u && u.startsWith('blob:')) { try { URL.revokeObjectURL(u); } catch {} }
  cacheUrlPin.delete(id);
  await hapusBlobPin(id);
  return true;
}

/**
 * Susun daftar item Papan Kenangan secara murni (maks 10 kartu).
 * Menggabungkan: Pin Foto Pribadi + Karya Studio Piksel + Karya Studio Foto, terurut terbaru.
 */
export function susunItemKenangan({
  pinPribadi = [],
  proyekPiksel = [],
  proyekFoto = [],
  petaUrlPin = cacheUrlPin,
} = {}) {
  const semua = [];

  for (const p of (pinPribadi || [])) {
    if (!p || !p.id) continue;
    const src = urlGambarAman(petaUrlPin?.get?.(p.id) || p.dataUrl || '');
    semua.push({
      kunci: `pin:${p.id}`,
      sumber: 'pin',
      id: p.id,
      judul: String(p.caption || '').trim().slice(0, MAKS_CAPTION) || tr('Kenangan'),
      sub: formatTanggalPendek(p.dibuat),
      src,
      pixelArt: false,
      waktu: Number(p.dibuat) || 0,
    });
  }

  for (const px of (proyekPiksel || []).slice(0, 4)) {
    if (!px || !px.id) continue;
    const src = urlGambarAman(px.preview || '');
    if (!src) continue;
    semua.push({
      kunci: `piksel:${px.id}`,
      sumber: 'piksel',
      id: px.id,
      judul: String(px.nama || tr('Karya Piksel')).trim().slice(0, MAKS_CAPTION),
      sub: `${px.lebar || 32}×${px.tinggi || 32}`,
      src,
      pixelArt: true,
      waktu: Number(px.diubah) || 0,
    });
  }

  for (const ft of (proyekFoto || []).slice(0, 4)) {
    if (!ft || !ft.id) continue;
    const src = urlGambarAman(ft.thumb || '');
    if (!src) continue;
    semua.push({
      kunci: `foto:${ft.id}`,
      sumber: 'foto',
      id: ft.id,
      judul: String(ft.nama || tr('Editan Foto')).trim().slice(0, MAKS_CAPTION),
      sub: ft.lebar && ft.tinggi ? `${ft.lebar}×${ft.tinggi}` : formatTanggalPendek(ft.diubah),
      src,
      pixelArt: false,
      waktu: Number(ft.diubah) || 0,
    });
  }

  semua.sort((a, b) => (b.waktu - a.waktu));
  return semua.slice(0, 10);
}

/* Kemiringan halus bergantian untuk gaya Polaroid (datar saat gerak-hemat) */
const SUDUT_POLAROID = [-1.4, 1.1, -0.7, 1.4, -1.1, 0.8];

function renderKartuKenangan(item, idx, gaya) {
  const nomorFrame = `${String(idx + 1).padStart(2, '0')}A`;
  const sudut = SUDUT_POLAROID[idx % SUDUT_POLAROID.length];
  const kelasPix = item.pixelArt ? ' is-pix' : '';
  const tagSumber = item.sumber === 'piksel'
    ? tr('Piksel')
    : item.sumber === 'foto'
      ? tr('Foto')
      : tr('Pin');

  const isiGambar = item.src
    ? `<img class="bh-pb-img${kelasPix}" src="${item.src}" alt="${esc(item.judul)}" decoding="async" loading="lazy">`
    : `<span class="bh-pb-ph">${svg(item.sumber === 'piksel' ? 'pixel' : 'frame')}</span>`;

  if (gaya === 'film') {
    return `<button type="button" class="bh-pb-card is-film" data-pb="buka" data-pb-kunci="${esc(item.kunci)}" role="listitem">
      <div class="bh-pb-perf top" aria-hidden="true"><span>${nomorFrame}</span><i></i><i></i><i></i><i></i><span>HARA</span></div>
      <div class="bh-pb-media${kelasPix}">
        ${isiGambar}
        <span class="bh-pb-chip">${esc(tagSumber)}</span>
      </div>
      <div class="bh-pb-fcap">
        <b class="bh-pb-jdl">${esc(item.judul)}</b>
        ${item.sub ? `<small>${esc(item.sub)}</small>` : ''}
      </div>
      <div class="bh-pb-perf bot" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
    </button>`;
  }

  return `<button type="button" class="bh-pb-card is-polaroid" style="--pb-rot:${sudut}deg" data-pb="buka" data-pb-kunci="${esc(item.kunci)}" role="listitem">
    <div class="bh-pb-media${kelasPix}">
      ${isiGambar}
      <span class="bh-pb-chip">${esc(tagSumber)}</span>
    </div>
    <div class="bh-pb-pcap">
      <b class="bh-pb-jdl">${esc(item.judul)}</b>
      ${item.sub ? `<small>${esc(item.sub)}</small>` : ''}
    </div>
  </button>`;
}

function renderKosongKenangan(gaya) {
  return `<div class="bh-pb-empty">
    <button type="button" class="bh-pb-ecard" data-pb="pilih-foto">
      <span class="bh-pb-eorb">${svg('plus')}</span>
      <b>${esc(tr('Sematkan Foto'))}</b>
      <small>${esc(tr('Pilih momen favorit dari galeri'))}</small>
    </button>
    <button type="button" class="bh-pb-ecard" data-pb="studio" data-rute="pixel">
      <span class="bh-pb-eorb">${svg('pixel')}</span>
      <b>${esc(tr('Karya Piksel'))}</b>
      <small>${esc(tr('Otomatis tampil saat kamu berkarya'))}</small>
    </button>
    <button type="button" class="bh-pb-ecard" data-pb="studio" data-rute="foto">
      <span class="bh-pb-eorb">${svg('foto')}</span>
      <b>${esc(tr('Studio Foto'))}</b>
      <small>${esc(gaya === 'film' ? tr('Tampil sebagai rol film 35mm') : tr('Tampil dalam bingkai Polaroid'))}</small>
    </button>
  </div>`;
}

export function kenanganWidgetHtml(_tema) {
  const cfg = ambilPengaturanKenangan();
  let foto = [];
  try { foto = daftarProyekFoto() || []; } catch { foto = []; }
  const items = susunItemKenangan({
    pinPribadi: cfg.pin,
    proyekPiksel: cachePiksel,
    proyekFoto: foto,
  });

  const labelGaya = cfg.gaya === 'film' ? tr('Film 35mm') : tr('Polaroid');
  const ikonGaya = cfg.gaya === 'film' ? 'film' : 'polaroid';

  return `<section class="bh-kartu bh-pinboard gaya-${cfg.gaya}" id="bh-kenangan-card" aria-label="${esc(tr('Papan Kenangan'))}">
    <div class="bh-pb-head">
      <div class="bh-pb-title">
        ${svg('frame', 'bh-pb-hico')}
        <span>${esc(tr('Papan Kenangan'))}</span>
        ${items.length ? `<span class="bh-pb-cnt">${items.length}</span>` : ''}
      </div>
      <div class="bh-pb-acts">
        <button type="button" class="bh-pb-btn" data-pb="ganti-gaya" title="${esc(tr('Ubah gaya bingkai'))}">
          ${svg(ikonGaya, 'bh-pb-bico')}<span>${esc(labelGaya)}</span>
        </button>
        <button type="button" class="bh-pb-btn pri" data-pb="pilih-foto" title="${esc(tr('Tambah foto kenangan'))}">
          ${svg('plus', 'bh-pb-bico')}<span>${esc(tr('Foto'))}</span>
        </button>
      </div>
    </div>
    <input type="file" id="bh-pb-file" accept="image/*" hidden>
    ${items.length
      ? `<div class="bh-pb-rail gaya-${cfg.gaya}" role="list">${items.map((it, i) => renderKartuKenangan(it, i, cfg.gaya)).join('')}</div>`
      : renderKosongKenangan(cfg.gaya)}
  </section>`;
}

export function segarkanKenanganDOM(tema) {
  const wadah = document.getElementById('bh-kenangan-wadah');
  if (!wadah) return;
  wadah.innerHTML = kenanganWidgetHtml(tema);
}

export async function muatUlangMediaKenangan() {
  const tok = ++tokenMuat;
  try {
    const cfg = ambilPengaturanKenangan();
    for (const p of cfg.pin) {
      if (cacheUrlPin.has(p.id)) continue;
      if (p.dataUrl) {
        cacheUrlPin.set(p.id, p.dataUrl);
        continue;
      }
      const blob = await bacaBlobPin(p.id);
      if (tok !== tokenMuat) return;
      if (blob && typeof URL !== 'undefined' && URL.createObjectURL) {
        try { cacheUrlPin.set(p.id, URL.createObjectURL(blob)); } catch {}
      }
    }
    const list = await daftarProyekPiksel();
    if (tok !== tokenMuat) return;
    cachePiksel = Array.isArray(list) ? list : [];
    if (cur === 'home') segarkanKenanganDOM();
  } catch {
    if (cur === 'home') segarkanKenanganDOM();
  }
}

/* ── Kompresi Gambar Ringan (60fps & Hemat Ruang) ── */
async function kompresFileGambar(file) {
  if (!file) return null;
  if (file.type === 'image/gif' && file.size <= 3 * 1024 * 1024) {
    return { blob: file, dataUrl: '' };
  }
  return new Promise(resolve => {
    const reader = new FileReader();
    reader.onerror = () => resolve({ blob: file, dataUrl: '' });
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => resolve({ blob: file, dataUrl: urlGambarAman(rawUrl) });
      img.onload = () => {
        try {
          const skala = Math.min(1, MAKS_DIMENSI_KOMPRES / Math.max(img.width || 1, img.height || 1));
          const w = Math.max(1, Math.round(img.width * skala));
          const h = Math.max(1, Math.round(img.height * skala));
          const cv = document.createElement('canvas');
          cv.width = w;
          cv.height = h;
          const ctx = cv.getContext?.('2d');
          if (!ctx) { resolve({ blob: file, dataUrl: urlGambarAman(rawUrl) }); return; }
          ctx.drawImage(img, 0, 0, w, h);
          cv.toBlob(b => {
            if (b) resolve({ blob: b, dataUrl: '' });
            else resolve({ blob: file, dataUrl: urlGambarAman(cv.toDataURL('image/jpeg', 0.84)) });
          }, 'image/jpeg', 0.84);
        } catch {
          resolve({ blob: file, dataUrl: urlGambarAman(rawUrl) });
        }
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

/* ── Mini Glass Lightbox Pratinjau Kenangan ── */
export function tutupLightboxKenangan() {
  itemLightboxAktif = null;
  const el = document.getElementById('bh-pb-lightbox');
  if (el) el.remove();
}

function bukaLightboxKenangan(item) {
  if (!item) return;
  tutupLightboxKenangan();
  itemLightboxAktif = item;
  const kelasPix = item.pixelArt ? ' is-pix' : '';
  const aksiHtml = item.sumber === 'pin'
    ? `<form class="bh-pb-lb-form" id="bh-pb-lb-form" autocomplete="off">
        <input type="text" class="bh-pb-lb-inp" id="bh-pb-lb-cap" maxlength="${MAKS_CAPTION}" value="${esc(item.judul)}" placeholder="${esc(tr('Tulis caption singkat…'))}" aria-label="${esc(tr('Caption kenangan'))}">
        <button type="submit" class="bh-pb-btn pri">${esc(tr('Simpan'))}</button>
        <button type="button" class="bh-pb-btn danger" data-pb="hapus-pin" data-pb-id="${esc(item.id)}" aria-label="${esc(tr('Hapus dari papan'))}">${svg('trash', 'bh-pb-bico')}</button>
      </form>`
    : `<div class="bh-pb-lb-bar">
        <div class="bh-pb-lb-meta">
          <b>${esc(item.judul)}</b>
          ${item.sub ? `<small>${esc(item.sub)}</small>` : ''}
        </div>
        <button type="button" class="bh-pb-btn pri" data-pb="buka-studio" data-sumber="${esc(item.sumber)}" data-pb-id="${esc(item.id)}">
          <span>${esc(tr('Buka di Studio'))}</span>${svg('arrow', 'bh-pb-bico')}
        </button>
      </div>`;

  const html = `<div class="bh-pb-lb" id="bh-pb-lightbox" role="dialog" aria-modal="true" aria-label="${esc(item.judul)}">
    <div class="bh-pb-lb-bg" data-pb="tutup-lb"></div>
    <div class="bh-pb-lb-box">
      <button type="button" class="bh-pb-lb-x" data-pb="tutup-lb" aria-label="${esc(tr('Tutup'))}">${svg('x')}</button>
      <div class="bh-pb-lb-stage${kelasPix}">
        ${item.src ? `<img class="bh-pb-lb-img${kelasPix}" src="${item.src}" alt="${esc(item.judul)}">` : ''}
      </div>
      ${aksiHtml}
    </div>
  </div>`;
  document.body.insertAdjacentHTML('beforeend', html);
}

let kenanganTerpasang = false;

export function pasangKenanganBeranda() {
  if (kenanganTerpasang) return;
  kenanganTerpasang = true;

  document.addEventListener('click', async e => {
    const tombol = e.target.closest?.('[data-pb]');
    if (!tombol) return;
    const aksi = tombol.dataset.pb;

    if (aksi === 'tutup-lb') {
      tutupLightboxKenangan();
      return;
    }

    if (cur !== 'home') return;

    if (aksi === 'ganti-gaya') {
      const cfg = ambilPengaturanKenangan();
      const baru = aturGayaKenangan(cfg.gaya === 'film' ? 'polaroid' : 'film');
      segarkanKenanganDOM();
      toast(baru === 'film' ? tr('Bingkai Film 35mm aktif') : tr('Bingkai Polaroid aktif'));
      return;
    }

    if (aksi === 'pilih-foto') {
      const inp = document.getElementById('bh-pb-file');
      if (inp) {
        inp.value = '';
        inp.click();
      }
      return;
    }

    if (aksi === 'studio') {
      const rute = tombol.dataset.rute;
      if (rute) go(rute);
      return;
    }

    if (aksi === 'buka') {
      const kunci = tombol.dataset.pbKunci || '';
      const cfg = ambilPengaturanKenangan();
      let foto = [];
      try { foto = daftarProyekFoto() || []; } catch { foto = []; }
      const daftar = susunItemKenangan({ pinPribadi: cfg.pin, proyekPiksel: cachePiksel, proyekFoto: foto });
      const pilih = daftar.find(x => x.kunci === kunci);
      if (pilih) bukaLightboxKenangan(pilih);
      return;
    }

    if (aksi === 'buka-studio') {
      const sumber = tombol.dataset.sumber;
      const id = tombol.dataset.pbId;
      tutupLightboxKenangan();
      if (sumber === 'piksel' && id) {
        antreBukaProyekPiksel(id);
        go('pixel');
      } else if (sumber === 'foto' && id) {
        go('foto');
        setTimeout(() => { bukaProyekFoto(id).catch?.(() => {}); }, 50);
      }
      return;
    }

    if (aksi === 'hapus-pin') {
      const id = tombol.dataset.pbId;
      if (id && await hapusPinKenangan(id)) {
        tutupLightboxKenangan();
        segarkanKenanganDOM();
        toast(tr('Foto dihapus dari Papan Kenangan'));
      }
    }
  });

  document.addEventListener('change', async e => {
    const inp = e.target;
    if (!inp || inp.id !== 'bh-pb-file' || cur !== 'home') return;
    const file = inp.files?.[0];
    if (!file) return;
    const hasil = await kompresFileGambar(file);
    if (!hasil) return;
    const namaBersih = String(file.name || '').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, MAKS_CAPTION);
    const entri = await tambahPinKenangan({ blob: hasil.blob, dataUrl: hasil.dataUrl, caption: namaBersih || tr('Kenangan') });
    if (entri) {
      segarkanKenanganDOM();
      toast(tr('Foto disematkan ke Papan Kenangan'));
    }
  });

  document.addEventListener('submit', e => {
    const form = e.target;
    if (!form || form.id !== 'bh-pb-lb-form' || !itemLightboxAktif) return;
    e.preventDefault();
    const inp = document.getElementById('bh-pb-lb-cap');
    const cap = (inp?.value || '').trim();
    if (ubahCaptionPinKenangan(itemLightboxAktif.id, cap || tr('Kenangan'))) {
      tutupLightboxKenangan();
      segarkanKenanganDOM();
      toast(tr('Caption kenangan disimpan'));
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && itemLightboxAktif) tutupLightboxKenangan();
  });
}
