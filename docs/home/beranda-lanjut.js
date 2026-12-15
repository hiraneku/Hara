/* Strip "Lanjutkan Terakhir" ("Continue & Creative Dock") di Beranda:
   - Header ringkas + 3 chip pintasan langsung (Studio Piksel, Studio Foto, Renamer).
   - Carousel kaca horizontal (scroll-snap halus) menampilkan:
     1. Catatan terbaru / disematkan (menghormati catatan terkunci)
     2. Karya Studio Piksel terbaru (thumbnail pixel-perfect tajam + dimensi)
     3. Karya Studio Foto terbaru (atau pintasan cepat Studio Foto)
     4. Pintasan cepat Renamer Berkas
   - 100% offline, serasi dengan warna aksen & transparansi kartu Beranda. */

import { t as tr, bahasaSekarang } from '../core/i18n.js?v=20261215084641';
import { esc } from '../core/dom.js?v=20261215084641';
import { go, cur } from '../core/router.js?v=20261215084641';
import { state } from '../core/store.js?v=20261215084641';
import { openNote } from '../notes/model.js?v=20261215084641';
import { terlihat } from '../notes/kunci.js?v=20261215084641';
import { daftarProyek as daftarProyekPiksel } from '../pixel/simpan.js?v=20261215084641';
import { antreBukaProyekPiksel } from '../pixel/layar.js?v=20261215084641';
import { daftarProyek as daftarProyekFoto } from '../foto/simpan.js?v=20261215084641';
import { bukaProyekFoto } from '../foto/layar.js?v=20261215084641';

const ICO = {
  layers: '<path d="m12 3 9 4.5-9 4.5-9-4.5L12 3z"/><path d="m3 12 9 4.5 9-4.5"/><path d="m3 16.5 9 4.5 9-4.5"/>',
  note: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
  pin: '<path d="M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1h.5V4h-9v2H8a1 1 0 0 1 1 1z"/>',
  pixel: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  foto: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M21 15l-4.5-4.5L9 18"/>',
  rename: '<path d="M4 7h10M4 12h6M4 17h8"/><path d="m15 16 5-5-2.5-2.5-5 5V16H15z"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
};
const ico = (nama, cls = '') =>
  `<svg class="bh-ln-ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[nama] || ICO.layers}</svg>`;

const kupasHtml = h => String(h || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

function cuplikanNote(n) {
  const parts = [];
  for (const b of (n?.blocks || [])) {
    const s = kupasHtml(b?.content || b?.meta?.title || '');
    if (s) parts.push(s);
    if (parts.join(' ').length > 100) break;
  }
  return parts.join(' · ').slice(0, 92).trim();
}

export function waktuRelatifSingkat(ms, sekarang = Date.now()) {
  if (!Number.isFinite(ms) || ms <= 0) return '';
  const selisih = Math.max(0, sekarang - ms);
  const menit = Math.floor(selisih / 60000);
  if (menit < 2) return tr('baru saja');
  if (menit < 60) return tr('{n} mnt lalu', { n: menit });
  const jam = Math.floor(menit / 60);
  if (jam < 24) return tr('{n} jam lalu', { n: jam });
  const hari = Math.floor(jam / 24);
  if (hari < 7) return tr('{n} hari lalu', { n: hari });
  const lok = { id: 'id-ID', en: 'en-US', ja: 'ja-JP' }[bahasaSekarang()] || 'id-ID';
  try {
    return new Intl.DateTimeFormat(lok, { day: 'numeric', month: 'short' }).format(new Date(ms));
  } catch { return ''; }
}

/**
 * Susun daftar kartu strip Lanjutkan Terakhir secara murni (mudah diuji unit).
 * Prioritas: maks 2 catatan (disematkan / terbaru) + maks 2 karya piksel + 1 karya/pintasan foto + 1 pintasan renamer.
 */
export function susunItemLanjutkan({
  notes = state.notes || [],
  proyekPiksel = [],
  proyekFoto = [],
  cekTerlihat = terlihat,
  sekarang = Date.now(),
} = {}) {
  const items = [];

  // 1. Catatan disematkan / terakhir disentuh (skip welcome jika ada catatan buatan user)
  const aktif = (notes || []).filter(n => n && !n.deletedAt && !n.archived && (!cekTerlihat || cekTerlihat(n)));
  const nonWelcome = aktif.filter(n => !n.welcome);
  const sumberCatatan = nonWelcome.length ? nonWelcome : aktif;
  const urutCatatan = sumberCatatan.slice().sort((a, b) =>
    (Number(!!b.pinned) - Number(!!a.pinned)) || ((b.updated || 0) - (a.updated || 0))
  ).slice(0, 2);

  for (const n of urutCatatan) {
    items.push({
      tipe: 'catatan',
      id: n.id,
      pinned: !!n.pinned,
      judul: n.title || tr('Tanpa judul'),
      cuplikan: cuplikanNote(n) || tr('Ketuk untuk lanjut menulis…'),
      tags: Array.isArray(n.tags) ? n.tags.slice(0, 2) : [],
      waktu: waktuRelatifSingkat(n.updated, sekarang),
    });
  }

  // 2. Karya Studio Piksel terbaru (maks 2; atau 1 kartu ajakan jika belum ada)
  const pikselList = (proyekPiksel || []).slice(0, 2);
  if (pikselList.length) {
    for (const p of pikselList) {
      items.push({
        tipe: 'piksel',
        id: p.id,
        judul: p.nama || tr('Karya Piksel'),
        dimensi: `${p.lebar || 32}×${p.tinggi || 32}`,
        preview: p.preview || '',
        waktu: waktuRelatifSingkat(p.diubah, sekarang),
      });
    }
  } else {
    items.push({
      tipe: 'aksi-piksel',
      judul: tr('Studio Piksel'),
      ket: tr('Buat sprite, animasi GIF & tilemap'),
    });
  }

  // 3. Karya Studio Foto terbaru (jika ada) atau kartu pintasan Studio Foto
  const fotoList = (proyekFoto || []).slice(0, 1);
  if (fotoList.length) {
    const f = fotoList[0];
    items.push({
      tipe: 'foto',
      id: f.id,
      judul: f.nama || tr('Editan Foto'),
      dimensi: f.lebar && f.tinggi ? `${f.lebar}×${f.tinggi}` : '',
      thumb: f.thumb || '',
      waktu: waktuRelatifSingkat(f.diubah, sekarang),
    });
  } else {
    items.push({
      tipe: 'aksi-foto',
      judul: tr('Studio Foto'),
      ket: tr('Darkroom, kolase, LUT & retouch offline'),
    });
  }

  // 4. Pintasan Renamer Berkas
  items.push({
    tipe: 'aksi-renamer',
    judul: tr('Renamer'),
    ket: tr('Ubah nama massal, aturan cerdas & ZIP'),
  });

  return items;
}

function renderKartuItem(it) {
  if (it.tipe === 'catatan') {
    return `<button type="button" class="bh-kartu bh-ln-card bh-ln-note" data-ln="note" data-ln-id="${esc(it.id)}">
      <div class="bh-ln-ctop">
        <span class="bh-ln-badge${it.pinned ? ' pin' : ''}">${ico(it.pinned ? 'pin' : 'note')}<span>${esc(it.pinned ? tr('Disematkan') : tr('Catatan'))}</span></span>
        ${it.waktu ? `<span class="bh-ln-wkt">${esc(it.waktu)}</span>` : ''}
      </div>
      <b class="bh-ln-jdl">${esc(it.judul)}</b>
      <p class="bh-ln-cup">${esc(it.cuplikan)}</p>
      <div class="bh-ln-foot">
        <div class="bh-ln-tags">${it.tags.map(t => `<span>#${esc(t)}</span>`).join('')}</div>
        <span class="bh-ln-go">${ico('arrow')}</span>
      </div>
    </button>`;
  }

  if (it.tipe === 'piksel') {
    return `<button type="button" class="bh-kartu bh-ln-card bh-ln-media bh-ln-pix" data-ln="piksel" data-ln-id="${esc(it.id)}">
      <div class="bh-ln-prev bh-ln-prev-pix">
        ${it.preview ? `<img src="${it.preview}" alt="${esc(it.judul)}" decoding="async">` : `<span class="bh-ln-prev-ph">${ico('pixel')}</span>`}
        <span class="bh-ln-dim">${esc(it.dimensi)}</span>
      </div>
      <div class="bh-ln-mtxt">
        <span class="bh-ln-sub">${ico('pixel')} ${esc(tr('Studio Piksel'))}</span>
        <b class="bh-ln-jdl">${esc(it.judul)}</b>
      </div>
    </button>`;
  }

  if (it.tipe === 'foto') {
    return `<button type="button" class="bh-kartu bh-ln-card bh-ln-media bh-ln-foto" data-ln="foto" data-ln-id="${esc(it.id)}">
      <div class="bh-ln-prev bh-ln-prev-foto">
        ${it.thumb ? `<img src="${it.thumb}" alt="${esc(it.judul)}" decoding="async">` : `<span class="bh-ln-prev-ph">${ico('foto')}</span>`}
        ${it.dimensi ? `<span class="bh-ln-dim">${esc(it.dimensi)}</span>` : ''}
      </div>
      <div class="bh-ln-mtxt">
        <span class="bh-ln-sub">${ico('foto')} ${esc(tr('Studio Foto'))}</span>
        <b class="bh-ln-jdl">${esc(it.judul)}</b>
      </div>
    </button>`;
  }

  const ikonMap = { 'aksi-piksel': 'pixel', 'aksi-foto': 'foto', 'aksi-renamer': 'rename' };
  const ruteMap = { 'aksi-piksel': 'pixel', 'aksi-foto': 'foto', 'aksi-renamer': 'renamer' };
  const toneMap = { 'aksi-piksel': 'pix', 'aksi-foto': 'fot', 'aksi-renamer': 'ren' };
  return `<button type="button" class="bh-kartu bh-ln-card bh-ln-tool bh-ln-t-${toneMap[it.tipe] || 'pix'}" data-ln="rute" data-ln-id="${ruteMap[it.tipe]}">
    <span class="bh-ln-t-orb">${ico(ikonMap[it.tipe])}</span>
    <b class="bh-ln-jdl">${esc(it.judul)}</b>
    <p class="bh-ln-cup">${esc(it.ket)}</p>
    <span class="bh-ln-open">${esc(tr('Buka'))} ${ico('arrow')}</span>
  </button>`;
}

/* Cache karya Studio Piksel terbaru agar render sinkron tetap instan */
let cachePikselLanjut = [];
let tokenMuat = 0;

export function lanjutDockHtml(tema) {
  if (tema?.kartu?.lanjut === false) return '';
  let foto = [];
  try { foto = daftarProyekFoto() || []; } catch { foto = []; }

  const items = susunItemLanjutkan({
    notes: state.notes || [],
    proyekPiksel: cachePikselLanjut,
    proyekFoto: foto,
  });

  return `<section class="bh-lanjut" id="bh-lanjut" aria-label="${esc(tr('Lanjutkan Terakhir'))}">
    <header class="bh-ln-head">
      <div class="bh-ln-h-l">${ico('layers')}<span>${esc(tr('Lanjutkan'))}</span></div>
      <div class="bh-ln-chips">
        <button type="button" class="bh-ln-chip" data-ln="rute" data-ln-id="pixel">${ico('pixel')}<span>${esc(tr('Piksel'))}</span></button>
        <button type="button" class="bh-ln-chip" data-ln="rute" data-ln-id="foto">${ico('foto')}<span>${esc(tr('Foto'))}</span></button>
        <button type="button" class="bh-ln-chip" data-ln="rute" data-ln-id="renamer">${ico('rename')}<span>${esc(tr('Renamer'))}</span></button>
      </div>
    </header>
    <div class="bh-ln-rail" role="list">
      ${items.map(renderKartuItem).join('')}
    </div>
  </section>`;
}

export function segarkanLanjutDOM() {
  const wadah = document.getElementById('bh-lanjut-wadah');
  if (!wadah || !wadah.querySelector('#bh-lanjut')) return;
  wadah.innerHTML = lanjutDockHtml({ kartu: { lanjut: true } });
}

export async function muatUlangMediaLanjut() {
  const tok = ++tokenMuat;
  try {
    const list = await daftarProyekPiksel();
    if (tok !== tokenMuat) return;
    cachePikselLanjut = Array.isArray(list) ? list : [];
    if (cur === 'home') segarkanLanjutDOM();
  } catch {
    cachePikselLanjut = [];
  }
}

let lanjutTerpasang = false;
export function pasangLanjutBeranda() {
  if (lanjutTerpasang) return;
  lanjutTerpasang = true;

  document.addEventListener('click', e => {
    if (cur !== 'home') return;
    const btn = e.target.closest?.('[data-ln]');
    if (!btn) return;
    const jenis = btn.dataset.ln;
    const id = btn.dataset.lnId || '';

    if (jenis === 'note' && id) {
      openNote(id);
    } else if (jenis === 'piksel' && id) {
      antreBukaProyekPiksel(id);
      go('pixel');
    } else if (jenis === 'foto' && id) {
      go('foto');
      setTimeout(() => { bukaProyekFoto(id).catch?.(() => {}); }, 50);
    } else if (jenis === 'rute' && id) {
      go(id);
    }
  });
}
