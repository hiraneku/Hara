/* Studio Piksel Hara — Mesin Warna, Konversi ABGR Uint32, Auto Hue-Shift Ramp,
   & 6 Palet Kurasi Industri Pixel Art + Impor/Ekspor .hex / .gpl. */

/** Kemas komponen RGBA (0–255) ke Uint32 little-endian ABGR (siap tulis langsung ke ImageData). */
export function rgbaKeU32(r, g, b, a = 255) {
  return (((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0;
}

/** Bongkar Uint32 ABGR ke objek { r, g, b, a }. */
export function u32KeRgba(u) {
  const v = u >>> 0;
  return {
    r: v & 255,
    g: (v >>> 8) & 255,
    b: (v >>> 16) & 255,
    a: (v >>> 24) & 255,
  };
}

/** Ubah string HEX (#rgb, #rrggbb, #rrggbbaa) ke Uint32 ABGR. */
export function hexKeU32(hex, alphaFallback = 255) {
  let s = String(hex || '').trim().replace(/^#/, '');
  if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  if (s.length === 4) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
  if (!/^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(s)) return rgbaKeU32(0, 0, 0, alphaFallback);
  const r = parseInt(s.slice(0, 2), 16);
  const g = parseInt(s.slice(2, 4), 16);
  const b = parseInt(s.slice(4, 6), 16);
  const a = s.length === 8 ? parseInt(s.slice(6, 8), 16) : alphaFallback;
  return rgbaKeU32(r, g, b, a);
}

/** Ubah Uint32 ABGR ke string HEX (#rrggbb atau #rrggbbaa bila semi-transparan). */
export function u32KeHex(u, sertakanAlpha = false) {
  const { r, g, b, a } = u32KeRgba(u);
  const h = n => n.toString(16).padStart(2, '0');
  if (sertakanAlpha && a < 255) return `#${h(r)}${h(g)}${h(b)}${h(a)}`;
  return `#${h(r)}${h(g)}${h(b)}`;
}

/** Konversi RGB (0–255) → HSV ({ h: 0..360, s: 0..1, v: 0..1 }). */
export function rgbKeHsv(r, g, b) {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

/** Konversi HSV ({ h: 0..360, s: 0..1, v: 0..1 }) → RGB ({ r, g, b } 0–255). */
export function hsvKeRgb(h, s, v) {
  const hh = ((h % 360) + 360) % 360;
  const ss = Math.max(0, Math.min(1, s));
  const vv = Math.max(0, Math.min(1, v));
  const c = vv * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = vv - c;
  let r1 = 0, g1 = 0, b1 = 0;
  if (hh < 60) [r1, g1, b1] = [c, x, 0];
  else if (hh < 120) [r1, g1, b1] = [x, c, 0];
  else if (hh < 180) [r1, g1, b1] = [0, c, x];
  else if (hh < 240) [r1, g1, b1] = [0, x, c];
  else if (hh < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

/**
 * Generator Hue-Shifting Color Ramp ala pixel artist profesional:
 * - Warna bayangan (lebih gelap) bergeser hue menuju dingin (ungu/biru ~250°) dengan saturasi sedikit naik.
 * - Warna sorotan (lebih terang) bergeser hue menuju hangat (kuning ~55°) dengan saturasi sedikit turun.
 */
export function buatRampHueShift(warnaU32, langkah = 7, { geserHue = 28 } = {}) {
  const jumlah = Math.max(3, Math.min(11, langkah | 1));
  const tengah = Math.floor(jumlah / 2);
  const { r, g, b, a } = u32KeRgba(warnaU32);
  const { h, s, v } = rgbKeHsv(r, g, b);

  /* Arah pergeseran hue terpendek menuju target sudut */
  const geserKe = (asal, target, rasio) => {
    let diff = ((target - asal + 540) % 360) - 180;
    return (asal + diff * rasio + 360) % 360;
  };

  const out = [];
  for (let i = 0; i < jumlah; i++) {
    const t = (i - tengah) / tengah; // -1 (gelap) .. 0 (inti) .. +1 (terang)
    if (i === tengah) {
      out.push(warnaU32 >>> 0);
      continue;
    }
    const bobot = Math.abs(t);
    const rasioHue = Math.min(0.65, (geserHue / 90) * bobot);
    let nh = h, ns = s, nv = v;
    if (t < 0) {
      /* Bayangan: ke dingin (255°), lebih gelap, saturasi sedikit lebih kaya */
      nh = s > 0.04 ? geserKe(h, 255, rasioHue) : h;
      ns = Math.min(1, s + (1 - s) * 0.22 * bobot);
      nv = Math.max(0.08, v * (1 - 0.68 * bobot));
    } else {
      /* Sorotan: ke hangat (55°), lebih terang, saturasi sedikit lebih lembut */
      nh = s > 0.04 ? geserKe(h, 55, rasioHue) : h;
      ns = Math.max(0.03, s * (1 - 0.42 * bobot));
      nv = Math.min(1, v + (1 - v) * 0.72 * bobot);
    }
    const rgb = hsvKeRgb(nh, ns, nv);
    out.push(rgbaKeU32(rgb.r, rgb.g, rgb.b, a || 255));
  }
  return out;
}

/** 6 Palet Kurasi Terbaik untuk Pixel Art. */
export const PALET_KURASI = [
  {
    id: 'endesga32',
    nama: 'Endesga 32',
    warna: [
      '#be4a2f', '#d77643', '#ead4aa', '#e4a672', '#b86f50', '#733e39', '#3e2731', '#a22633',
      '#e43b44', '#f77622', '#feae34', '#fee761', '#63c74d', '#3e8948', '#265c42', '#193c3e',
      '#124e89', '#0099db', '#2ce8f5', '#ffffff', '#c0cbdc', '#8b9bb4', '#5a6988', '#3a4466',
      '#262b44', '#181425', '#ff0044', '#68386c', '#b55088', '#f6757a', '#e8b796', '#c28569',
    ],
  },
  {
    id: 'sweetie16',
    nama: 'Sweetie 16',
    warna: [
      '#1a1c2c', '#5d275d', '#b13e53', '#ef7d57', '#ffcd75', '#a7f070', '#38b764', '#257179',
      '#29366f', '#3b5dc9', '#41a6f6', '#73eff7', '#f4f4f4', '#94b0c2', '#566c86', '#333c57',
    ],
  },
  {
    id: 'pico8',
    nama: 'PICO-8',
    warna: [
      '#000000', '#1d2b53', '#7e2553', '#008751', '#ab5236', '#5f574f', '#c2c3c7', '#fff1e8',
      '#ff004d', '#ffa300', '#ffec27', '#00e436', '#29adff', '#83769c', '#ff77a8', '#ffccaa',
    ],
  },
  {
    id: 'hara-pastel',
    nama: 'Pastel Hara',
    warna: [
      '#161822', '#2b2f42', '#4c5270', '#8d94b0', '#d8dce8', '#faf9f6',
      '#ff6b81', '#ff9f68', '#ffd166', '#95e1a3', '#4ecdc4', '#5c9eff',
      '#8c7ae6', '#e07be0', '#c44569', '#d35400', '#b7950b', '#27ae60',
      '#16a085', '#2980b9', '#574b90', '#8e44ad', '#a46b51', '#634133',
    ],
  },
  {
    id: 'gameboy',
    nama: 'GameBoy DMG',
    warna: ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'],
  },
  {
    id: 'resurrect64',
    nama: 'Resurrect 64',
    warna: [
      '#2e222f', '#3e3546', '#625565', '#966c6c', '#ab947a', '#694f62', '#7f708a', '#9babb2',
      '#c7dcd0', '#ffffff', '#6e2727', '#b33831', '#ea4f36', '#f57d4a', '#ae2334', '#e83b3b',
      '#fb6b1d', '#f79617', '#f9c22b', '#7a3045', '#9e4539', '#cd683d', '#e6904e', '#fbb954',
      '#4c3e24', '#676633', '#a2a947', '#d5e04b', '#fbff86', '#165a4c', '#239063', '#1ebc73',
      '#91db69', '#cddf6c', '#313638', '#374e4a', '#547e64', '#92a984', '#b2ba90', '#0b5e65',
      '#0b8a8f', '#0eaf9b', '#30e1b9', '#8ff8e2', '#323353', '#484a77', '#4d65b4', '#4d9be6',
      '#8fd3ff', '#45293f', '#6b3e75', '#905ea9', '#a884f3', '#eaaded', '#753c54', '#a24b6f',
      '#cf657f', '#ed8099', '#831c5d', '#c32454', '#f04f78', '#f68181', '#fca790', '#fdcbb0',
    ],
  },
];

export function cariPalet(id) {
  return PALET_KURASI.find(p => p.id === id) || PALET_KURASI[0];
}

/** Parse berkas palet .hex (1 warna per baris) atau .gpl (GIMP/Aseprite Palette). */
export function uraiBerkasPalet(teks) {
  const src = String(teks || '').replace(/\r\n/g, '\n');
  const hasil = [];
  const sudah = new Set();
  const tambah = hex => {
    const k = hex.toLowerCase();
    if (!sudah.has(k)) { sudah.add(k); hasil.push(k); }
  };

  if (/^GIMP Palette/i.test(src.trim())) {
    for (const line of src.split('\n')) {
      const m = /^\s*(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})/.exec(line);
      if (m) {
        const r = Math.min(255, +m[1]), g = Math.min(255, +m[2]), b = Math.min(255, +m[3]);
        tambah(u32KeHex(rgbaKeU32(r, g, b, 255)));
      }
    }
    return hasil;
  }

  for (const line of src.split('\n')) {
    const m = /#?([0-9a-fA-F]{6})\b/.exec(line.trim());
    if (m) tambah('#' + m[1]);
  }
  return hasil;
}

/** Ekspor daftar HEX menjadi format standar .gpl (kompatibel Aseprite, GIMP, Pixelorama). */
export function buatTeksGpl(nama, daftarHex) {
  const header = `GIMP Palette\nName: ${String(nama || 'Hara Palette').trim()}\nColumns: 8\n#\n`;
  const rows = (daftarHex || []).map(hex => {
    const { r, g, b } = u32KeRgba(hexKeU32(hex));
    return `${String(r).padStart(3)} ${String(g).padStart(3)} ${String(b).padStart(3)}\t${hex}`;
  });
  return header + rows.join('\n') + '\n';
}
