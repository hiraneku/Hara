/* Engine Ekspresi Avatar Dinamis (Fase 5.3):
   Menentukan nuansa ekspresi karakter secara organik dari konteks real-time:
   - berpikir  (saat LLM streaming / memproses)
   - musik     (saat lagu sedang diputar & izin musik aktif)
   - larut     (saat malam larut 22:00–04:59)
   - fokus     (saat ada beberapa tugas terbuka / agenda padat hari ini)
   - senang    (saat baru menerima 👍 atau mood Beranda senang)
   - menyapa   (default hangat) */

import { esc } from '../core/dom.js?v=20261215101129';
import { t as tr } from '../core/i18n.js?v=20261215101129';
import {
  EMOSI_8_META, PETA_EMOSI_KE_LAMA, KUNCI_EKSPRESI_EMOSI, tentukanEmosiKarakter,
} from './persona-runtime.js?v=20261215101129';

export { EMOSI_8_META, PETA_EMOSI_KE_LAMA, KUNCI_EKSPRESI_EMOSI, tentukanEmosiKarakter };

export const EKSPRESI_META = Object.freeze({
  menyapa:  { id: 'menyapa',  label: 'Menyapa',            ikon: '✦' },
  berpikir: { id: 'berpikir', label: 'Berpikir',           ikon: '⋯' },
  senang:   { id: 'senang',   label: 'Senang',             ikon: '◡' },
  fokus:    { id: 'fokus',    label: 'Fokus',              ikon: '◎' },
  larut:    { id: 'larut',    label: 'Larut Malam',        ikon: '☽' },
  musik:    { id: 'musik',    label: 'Mendengarkan Musik', ikon: '♪' },
});

export function tentukanEkspresiKarakter({
  sedangProses = false,
  sedangBerpikir = false,
  livingContext = null,
  lc = null,
  umpanBalikTerakhir = '',
  pesanTerakhir = null,
  jam = null,
} = {}) {
  const ctx = livingContext || lc || null;
  if (sedangProses || sedangBerpikir) return EKSPRESI_META.berpikir;

  const ub = umpanBalikTerakhir || pesanTerakhir?.umpanBalik || '';
  if (ub === 'bagus') return EKSPRESI_META.senang;

  const musik = ctx?.musikAktif || ctx?.musik || null;
  if (musik?.sedangPutar || musik?.bermain) return EKSPRESI_META.musik;

  const teksAkhir = String(pesanTerakhir?.teks || '').toLowerCase();
  if (/(?:terima kasih|makasih|thank you|thanks|ありがとう|keren|mantap|bagus banget)/.test(teksAkhir)) {
    return EKSPRESI_META.senang;
  }

  const hRaw = jam !== null && jam !== undefined ? jam : ctx?.jam;
  const h = Number.isFinite(Number(hRaw)) ? Number(hRaw) : new Date().getHours();
  if (h >= 22 || h < 5) return EKSPRESI_META.larut;

  const mood = String(ctx?.moodHariIni || ctx?.moodTerakhir || '').toLowerCase();
  if (/(?:senang|bahagia|semangat|happy|great|good|最高|嬉)/.test(mood)) {
    return EKSPRESI_META.senang;
  }

  const jmlTugas = Array.isArray(ctx?.tugasAktif) ? ctx.tugasAktif.length
    : (Array.isArray(ctx?.tugasTerbuka) ? ctx.tugasTerbuka.length : Number(ctx?.tugasTerbuka || 0));
  const padat = (ctx?.agendaHariIni?.length || 0) >= 2 || jmlTugas >= 3;
  if (padat) return EKSPRESI_META.fokus;

  return EKSPRESI_META.menyapa;
}

export function htmlBadgeEkspresi(ekspresi) {
  const meta = EKSPRESI_META[ekspresi?.id || ekspresi] || EKSPRESI_META.menyapa;
  return `<span class="as-expr-badge as-expr-${esc(meta.id)}" title="${esc(tr(meta.label))}" aria-label="${esc(tr(meta.label))}">${esc(meta.ikon)}</span>`;
}

/* Fase 6.5 — Avatar Ekspresi Kustom (Sprite Pack):
   Mengembalikan dataUrl / ref idb-avatar sprite untuk ekspresi tertentu bila karakter memilikinya,
   dengan fallback otomatis ke avatar utama karakter (termasuk GIF animasi). */
function adalahRefGambarAvatar(v) {
  if (typeof v !== 'string') return false;
  return v.startsWith('data:image/')
    || /^idb-avatar:[a-zA-Z0-9_-]{2,80}$/.test(v)
    || (/^asisten\/aset\/[a-z0-9._-]+\.(?:jpg|jpeg|png|webp)$/i.test(v) && !v.includes('..'));
}

export function ambilSpriteEkspresi(karakter, ekspresi) {
  const id = typeof ekspresi === 'string' ? ekspresi : (ekspresi?.id || 'menyapa');
  const sprites = karakter?.avatar?.ekspresiSprites;
  if (sprites && typeof sprites === 'object') {
    const kustom = sprites[id];
    if (adalahRefGambarAvatar(kustom)) return kustom;
    /* Fallback otomatis 8-state emosi -> 6 slot sprite lama */
    const idFallback = PETA_EMOSI_KE_LAMA[id];
    if (idFallback && adalahRefGambarAvatar(sprites[idFallback])) {
      return sprites[idFallback];
    }
  }
  const utama = karakter?.avatar?.dataUrl;
  return adalahRefGambarAvatar(utama) ? utama : '';
}

export function hitungJumlahSprite(karakter) {
  const sprites = karakter?.avatar?.ekspresiSprites;
  if (!sprites || typeof sprites !== 'object') return 0;
  return Object.keys(EKSPRESI_META).filter(k => adalahRefGambarAvatar(sprites[k])).length;
}

export function hitungJumlahSpriteEmosi(karakter) {
  const sprites = karakter?.avatar?.ekspresiSprites;
  if (!sprites || typeof sprites !== 'object') return 0;
  return KUNCI_EKSPRESI_EMOSI.filter(k => adalahRefGambarAvatar(sprites[k])).length;
}

export function hitungTotalSprite(karakter) {
  return hitungJumlahSprite(karakter) + hitungJumlahSpriteEmosi(karakter);
}

