/* Pustaka Stiker Vektor SVG Offline & Integrasi Hamoji untuk Studio Foto (Fase 5B — F5.6).
   - 30 stiker vektor SVG tajam resolusi tak terbatas dalam 5 kategori (Kilau, Cuaca, Travel, Stempel, Komik)
   - Integrasi langsung koleksi Hamoji bawaan (HAMOJI_STICKER_SVGS) & Hamoji kustom pengguna (muatCustomHamoji)
   - Konversi 100% offline ke Data URL SVG siap tempel sebagai Layer (resep.lapisan) lengkap Selection Box & Blend Modes */

import { HAMOJI_STICKER_SVGS } from '../notes/hamoji-data.js?v=20261212080826';
import { muatCustomHamoji } from '../notes/hamoji-ringan.js?v=20261212080826';

export const KATEGORI_STIKER = Object.freeze([
  { id: 'kilau',   label: 'Kilau' },
  { id: 'cuaca',   label: 'Cuaca' },
  { id: 'travel',  label: 'Travel' },
  { id: 'stempel', label: 'Stempel' },
  { id: 'komik',   label: 'Komik' },
  { id: 'hamoji',  label: 'Hamoji' },
]);

export const WARNA_STIKER_HAMOJI = Object.freeze([
  '#ffffff', '#111214', '#facc15', '#fb7185', '#38bdf8', '#4ade80',
]);

/* 30 Stiker Vektor SVG 100% Offline (viewBox 0 0 128 128) */
export const STIKER_BAWAAN = Object.freeze([
  /* ── Kilau & Estetik ── */
  {
    id: 'kilau-emas', grup: 'kilau', nama: 'Kilau Emas',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><path d="M64 8 C66 44 84 62 120 64 C84 66 66 84 64 120 C62 84 44 66 8 64 C44 62 62 44 64 8 Z" fill="#fde047" stroke="#ca8a04" stroke-width="3"/><path d="M98 18 C99 28 104 33 114 34 C104 35 99 40 98 50 C97 40 92 35 82 34 C92 33 97 28 98 18 Z" fill="#fef08a"/></svg>`,
  },
  {
    id: 'bintang-pop', grup: 'kilau', nama: 'Bintang',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><polygon points="64,10 80,44 118,49 90,74 97,112 64,94 31,112 38,74 10,49 48,44" fill="#facc15" stroke="#ffffff" stroke-width="5" stroke-linejoin="round"/></svg>`,
  },
  {
    id: 'hati-merah', grup: 'kilau', nama: 'Hati',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><path d="M64 110 C24 82 14 58 14 40 C14 24 27 14 42 14 C52 14 60 20 64 28 C68 20 76 14 86 14 C101 14 114 24 114 40 C114 58 104 82 64 110 Z" fill="#fb3765" stroke="#ffffff" stroke-width="5" stroke-linejoin="round"/><path d="M32 36 C32 28 38 24 44 24" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="5" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'mahkota', grup: 'kilau', nama: 'Mahkota',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><path d="M16 94 L24 38 L48 64 L64 28 L80 64 L104 38 L112 94 Z" fill="#f59e0b" stroke="#ffffff" stroke-width="4" stroke-linejoin="round"/><rect x="18" y="96" width="92" height="14" rx="6" fill="#fbbf24" stroke="#ffffff" stroke-width="4"/><circle cx="64" cy="24" r="7" fill="#fef08a"/><circle cx="23" cy="34" r="6" fill="#fef08a"/><circle cx="105" cy="34" r="6" fill="#fef08a"/></svg>`,
  },
  {
    id: 'pelangi', grup: 'kilau', nama: 'Pelangi',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><path d="M16 96 A48 48 0 0 1 112 96" fill="none" stroke="#ef4444" stroke-width="10" stroke-linecap="round"/><path d="M26 96 A38 38 0 0 1 102 96" fill="none" stroke="#f59e0b" stroke-width="10" stroke-linecap="round"/><path d="M36 96 A28 28 0 0 1 92 96" fill="none" stroke="#22c55e" stroke-width="10" stroke-linecap="round"/><path d="M46 96 A18 18 0 0 1 82 96" fill="none" stroke="#3b82f6" stroke-width="10" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'bunga-sakura', grup: 'kilau', nama: 'Bunga',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><g fill="#f9a8d4" stroke="#ffffff" stroke-width="3"><circle cx="64" cy="30" r="20"/><circle cx="96" cy="54" r="20"/><circle cx="84" cy="92" r="20"/><circle cx="44" cy="92" r="20"/><circle cx="32" cy="54" r="20"/></g><circle cx="64" cy="64" r="16" fill="#fde047" stroke="#ffffff" stroke-width="3"/></svg>`,
  },

  /* ── Cuaca & Alam ── */
  {
    id: 'matahari', grup: 'cuaca', nama: 'Matahari',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><g stroke="#fbbf24" stroke-width="7" stroke-linecap="round"><line x1="64" y1="8" x2="64" y2="24"/><line x1="64" y1="104" x2="64" y2="120"/><line x1="8" y1="64" x2="24" y2="64"/><line x1="104" y1="64" x2="120" y2="64"/><line x1="24" y1="24" x2="36" y2="36"/><line x1="92" y1="92" x2="104" y2="104"/><line x1="104" y1="24" x2="92" y2="36"/><line x1="36" y1="92" x2="24" y2="104"/></g><circle cx="64" cy="64" r="28" fill="#fde047" stroke="#f59e0b" stroke-width="4"/></svg>`,
  },
  {
    id: 'bulan-sabit', grup: 'cuaca', nama: 'Bulan',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><path d="M84 18 A44 44 0 1 0 108 92 A34 34 0 1 1 84 18 Z" fill="#fef08a" stroke="#eab308" stroke-width="4" stroke-linejoin="round"/><circle cx="92" cy="36" r="4" fill="#ffffff"/><circle cx="106" cy="54" r="3" fill="#ffffff"/></svg>`,
  },
  {
    id: 'awan-lembut', grup: 'cuaca', nama: 'Awan',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><path d="M32 94 H96 A20 20 0 0 0 98 54 A28 28 0 0 0 44 46 A22 22 0 0 0 32 94 Z" fill="#ffffff" stroke="#93c5fd" stroke-width="4" stroke-linejoin="round"/></svg>`,
  },
  {
    id: 'petir', grup: 'cuaca', nama: 'Petir',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><polygon points="74,8 26,70 58,70 46,120 102,54 70,54" fill="#facc15" stroke="#ffffff" stroke-width="4" stroke-linejoin="round"/></svg>`,
  },
  {
    id: 'salju', grup: 'cuaca', nama: 'Salju',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><g stroke="#e0f2fe" stroke-width="6" stroke-linecap="round"><line x1="64" y1="12" x2="64" y2="116"/><line x1="12" y1="64" x2="116" y2="64"/><line x1="26" y1="26" x2="102" y2="102"/><line x1="102" y1="26" x2="26" y2="102"/></g><circle cx="64" cy="64" r="10" fill="#38bdf8" stroke="#ffffff" stroke-width="3"/></svg>`,
  },
  {
    id: 'daun-tropis', grup: 'cuaca', nama: 'Daun',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><path d="M22 106 C20 56 54 18 108 18 C108 72 72 106 22 106 Z" fill="#22c55e" stroke="#ffffff" stroke-width="4" stroke-linejoin="round"/><path d="M22 106 L88 40 M50 78 L46 52 M68 60 L92 64" fill="none" stroke="#dcfce7" stroke-width="4" stroke-linecap="round"/></svg>`,
  },

  /* ── Travel & Lifestyle ── */
  {
    id: 'pesawat', grup: 'travel', nama: 'Pesawat',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><path d="M114 18 L14 58 L52 72 L66 110 L80 78 L114 18 Z" fill="#38bdf8" stroke="#ffffff" stroke-width="4" stroke-linejoin="round"/><path d="M52 72 L114 18" stroke="#e0f2fe" stroke-width="3"/></svg>`,
  },
  {
    id: 'pin-lokasi', grup: 'travel', nama: 'Lokasi',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><path d="M64 116 C64 116 24 78 24 48 A40 40 0 1 1 104 48 C104 78 64 116 64 116 Z" fill="#ef4444" stroke="#ffffff" stroke-width="5"/><circle cx="64" cy="48" r="15" fill="#ffffff"/></svg>`,
  },
  {
    id: 'kamera-retro', grup: 'travel', nama: 'Kamera',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect x="14" y="34" width="100" height="72" rx="14" fill="#1e293b" stroke="#ffffff" stroke-width="4"/><path d="M40 34 L48 20 H80 L88 34 Z" fill="#334155" stroke="#ffffff" stroke-width="4" stroke-linejoin="round"/><circle cx="64" cy="70" r="22" fill="#38bdf8" stroke="#ffffff" stroke-width="4"/><circle cx="64" cy="70" r="10" fill="#0f172a"/><circle cx="96" cy="50" r="5" fill="#facc15"/></svg>`,
  },
  {
    id: 'kompas', grup: 'travel', nama: 'Kompas',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><circle cx="64" cy="64" r="50" fill="#0f172a" stroke="#facc15" stroke-width="6"/><polygon points="64,22 76,64 64,74 52,64" fill="#ef4444"/><polygon points="64,106 76,64 64,54 52,64" fill="#e2e8f0"/><circle cx="64" cy="64" r="6" fill="#facc15"/></svg>`,
  },
  {
    id: 'kopi-cangkir', grup: 'travel', nama: 'Kopi',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><path d="M24 44 H88 V76 A24 24 0 0 1 64 100 H48 A24 24 0 0 1 24 76 Z" fill="#fef3c7" stroke="#78350f" stroke-width="5"/><path d="M88 52 H102 A12 12 0 0 1 102 76 H88" fill="none" stroke="#78350f" stroke-width="5"/><path d="M42 30 Q46 20 42 14 M58 30 Q62 20 58 14 M74 30 Q78 20 74 14" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'musik-nada', grup: 'travel', nama: 'Musik',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><path d="M48 94 V30 L104 20 V84" fill="none" stroke="#a78bfa" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="38" cy="96" r="14" fill="#c084fc" stroke="#ffffff" stroke-width="4"/><circle cx="94" cy="86" r="14" fill="#c084fc" stroke="#ffffff" stroke-width="4"/></svg>`,
  },

  /* ── Stempel & Badge ── */
  {
    id: 'stempel-new', grup: 'stempel', nama: 'NEW',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 72"><rect x="6" y="8" width="148" height="56" rx="14" fill="#ef4444" stroke="#ffffff" stroke-width="5"/><text x="80" y="47" text-anchor="middle" font-family="Inter,sans-serif" font-weight="800" font-size="32" letter-spacing="4" fill="#ffffff">NEW</text></svg>`,
  },
  {
    id: 'stempel-best', grup: 'stempel', nama: 'BEST',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140"><circle cx="70" cy="70" r="58" fill="#f59e0b" stroke="#ffffff" stroke-width="6"/><circle cx="70" cy="70" r="46" fill="none" stroke="#fef3c7" stroke-width="3" stroke-dasharray="6 5"/><text x="70" y="79" text-anchor="middle" font-family="Inter,sans-serif" font-weight="900" font-size="30" letter-spacing="3" fill="#ffffff">BEST</text></svg>`,
  },
  {
    id: 'stempel-vintage', grup: 'stempel', nama: 'VINTAGE',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 84"><rect x="6" y="8" width="188" height="68" rx="8" fill="none" stroke="#f59e0b" stroke-width="5"/><rect x="13" y="15" width="174" height="54" rx="4" fill="rgba(17,18,20,0.55)" stroke="#f59e0b" stroke-width="2" stroke-dasharray="6 4"/><text x="100" y="51" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="28" letter-spacing="4" fill="#fde68a">VINTAGE</text></svg>`,
  },
  {
    id: 'stempel-rec', grup: 'stempel', nama: 'REC',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 156 64"><rect x="6" y="8" width="144" height="48" rx="24" fill="rgba(15,17,21,0.78)" stroke="rgba(255,255,255,0.45)" stroke-width="3"/><circle cx="38" cy="32" r="11" fill="#ef4444"/><text x="96" y="42" text-anchor="middle" font-family="monospace" font-weight="800" font-size="28" letter-spacing="3" fill="#ffffff">REC</text></svg>`,
  },
  {
    id: 'stempel-approved', grup: 'stempel', nama: 'APPROVED',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 216 84"><rect x="6" y="10" width="204" height="64" rx="10" fill="none" stroke="#22c55e" stroke-width="6"/><text x="108" y="52" text-anchor="middle" font-family="Inter,sans-serif" font-weight="900" font-size="27" letter-spacing="3" fill="#22c55e">APPROVED</text></svg>`,
  },
  {
    id: 'stempel-tahun', grup: 'stempel', nama: '2026',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 176 76"><rect x="6" y="8" width="164" height="60" rx="30" fill="#ffffff" stroke="#111214" stroke-width="4"/><text x="88" y="49" text-anchor="middle" font-family="Inter,sans-serif" font-weight="900" font-size="32" letter-spacing="4" fill="#111214">2026</text></svg>`,
  },

  /* ── Komik, Panah, & Scrapbook ── */
  {
    id: 'gelembung-bicara', grup: 'komik', nama: 'Gelembung',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 124"><path d="M26 16 H134 A16 16 0 0 1 150 32 V76 A16 16 0 0 1 134 92 H64 L32 114 L40 92 H26 A16 16 0 0 1 10 76 V32 A16 16 0 0 1 26 16 Z" fill="#ffffff" stroke="#111214" stroke-width="6" stroke-linejoin="round"/></svg>`,
  },
  {
    id: 'komik-wow', grup: 'komik', nama: 'WOW!',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 164 128"><polygon points="82,8 98,34 134,20 124,52 156,66 124,84 136,114 98,100 82,122 66,100 28,114 40,84 8,66 40,52 30,20 66,34" fill="#facc15" stroke="#ef4444" stroke-width="5" stroke-linejoin="round"/><text x="82" y="76" text-anchor="middle" font-family="Inter,sans-serif" font-weight="900" font-size="30" fill="#111214">WOW!</text></svg>`,
  },
  {
    id: 'panah-lengkung', grup: 'komik', nama: 'Panah',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><path d="M20 96 C26 44 62 28 104 38" fill="none" stroke="#ffffff" stroke-width="9" stroke-linecap="round"/><path d="M84 18 L108 38 L82 56" fill="none" stroke="#ffffff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  },
  {
    id: 'sorot-garis', grup: 'komik', nama: 'Sorot',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><g stroke="#fde047" stroke-width="8" stroke-linecap="round"><line x1="22" y1="90" x2="48" y2="34"/><line x1="60" y1="88" x2="72" y2="20"/><line x1="94" y1="92" x2="108" y2="42"/></g></svg>`,
  },
  {
    id: 'washi-pink', grup: 'komik', nama: 'Washi',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 190 56"><polygon points="8,8 182,8 176,20 184,32 178,48 12,48 4,34 12,20" fill="rgba(251,146,168,0.86)" stroke="rgba(255,255,255,0.45)" stroke-width="2"/></svg>`,
  },
  {
    id: 'cek-bulat', grup: 'komik', nama: 'Centang',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><circle cx="64" cy="64" r="50" fill="#22c55e" stroke="#ffffff" stroke-width="6"/><polyline points="38,66 56,84 92,46" fill="none" stroke="#ffffff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  },
]);

/* Ubah markup SVG menjadi Data URL mandiri 100% offline (tanpa blob/jaringan) */
export function svgKeDataUrl(svgMarkup, warnaTeks = '#ffffff') {
  let s = String(svgMarkup || '').trim();
  if (!s.includes('xmlns=')) {
    s = s.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (warnaTeks) {
    s = s.replace(/currentColor/g, warnaTeks);
  }
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s)}`;
}

/* Ambil daftar stiker Hamoji (koleksi kustom pengguna + 16 varian SVG Hamoji pilihan) */
export function daftarStikerHamoji(warna = '#ffffff') {
  const hasil = [];

  /* 1. Hamoji kustom buatan pengguna di Catatan Hara */
  try {
    const kustom = muatCustomHamoji();
    for (const item of kustom) {
      if (item && item.dataUrl) {
        hasil.push({
          id: `hk-${item.id}`,
          nama: item.name || 'Hamoji',
          dataUrl: item.dataUrl,
          previewHtml: `<img src="${item.dataUrl}" alt="${item.name || 'Hamoji'}">`,
        });
      }
    }
  } catch {}

  /* 2. Koleksi Vektor SVG Hamoji bawaan Hara */
  const entri = Object.entries(HAMOJI_STICKER_SVGS || {}).slice(0, 20);
  for (const [kode, svg] of entri) {
    const berwarna = svg.replace(/currentColor/g, warna || '#ffffff');
    hasil.push({
      id: `hm-${kode}`,
      nama: `Hamoji ${kode.toUpperCase()}`,
      svg: berwarna,
      dataUrl: svgKeDataUrl(svg, warna || '#ffffff'),
      previewHtml: berwarna,
    });
  }
  return hasil;
}

export function ambilStikerDenganId(id, warnaHamoji = '#ffffff') {
  const bawaan = STIKER_BAWAAN.find(s => s.id === id);
  if (bawaan) {
    return { id: bawaan.id, nama: bawaan.nama, dataUrl: svgKeDataUrl(bawaan.svg) };
  }
  const ham = daftarStikerHamoji(warnaHamoji).find(h => h.id === id);
  if (ham) return { id: ham.id, nama: ham.nama, dataUrl: ham.dataUrl };
  return null;
}
