/* Studio Piksel Hara — Fase 8 · P8.4: Smart Bucket, Kurva Bézier, Spray, Smudge, Lazy Mouse & Bentuk Geometri
   - floodFillCerdas: mendukung Reference Layer (lineart di atas), Gap-Closing 1px, Fill-Behind & Pattern Fill
   - POLA_FILL: pustaka pola siap pakai (checker, stripe-h, stripe-v, bata, titik, arsir)
   - titikBezierKuadrat / titikBezierKubik: kurva pixel-perfect halus
   - tulisKuasSpray / tulisKuasSmudge / hitungLazyMouse
   - titikBentukGeometri: Kubus Isometrik, Tangga Isometrik, Bintang, Gear, Kapsul */

import { titikGaris, titikPoligon, filterPixelPerfect } from './mesin.js?v=20261215154837';
import { rgbaKeU32, u32KeRgba } from './warna.js?v=20261215154837';

export const POLA_FILL = Object.freeze([
  { id: 'solid',    nama: 'Solid',    w: 1, h: 1, bits: [1] },
  { id: 'checker',  nama: 'Papan',    w: 2, h: 2, bits: [1, 0, 0, 1] },
  { id: 'stripe-h', nama: 'Garis H',  w: 2, h: 2, bits: [1, 1, 0, 0] },
  { id: 'stripe-v', nama: 'Garis V',  w: 2, h: 2, bits: [1, 0, 1, 0] },
  { id: 'dots',     nama: 'Bintik',   w: 4, h: 4, bits: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0] },
  { id: 'brick',    nama: 'Bata',     w: 4, h: 4, bits: [1, 1, 1, 0, 0, 0, 0, 1, 1, 0, 1, 1, 0, 1, 0, 0] },
  { id: 'hatch',    nama: 'Arsir',    w: 4, h: 4, bits: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] },
]);

const cocokWarnaTol = (a, b, tol) => {
  if (tol <= 0) return (a >>> 0) === (b >>> 0);
  const ca = u32KeRgba(a), cb = u32KeRgba(b);
  return Math.abs(ca.r - cb.r) <= tol
    && Math.abs(ca.g - cb.g) <= tol
    && Math.abs(ca.b - cb.b) <= tol
    && Math.abs(ca.a - cb.a) <= tol;
};

/** Bangun peta penghalang 1px untuk menutup celah diagonal & celah 1px pada lineart (Gap-Closing Fill). */
function bangunPetaBarrier(refBuf, w, h) {
  const bar = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (((refBuf[i] >>> 24) & 255) > 0) bar[i] = 1;
  }
  const out = bar.slice();
  /* Tutup celah 1px horizontal/vertikal antar dua piksel penghalang & sambungan diagonal */
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (bar[i]) continue;
      if ((bar[i - 1] && bar[i + 1]) || (bar[i - w] && bar[i + w])) {
        out[i] = 1;
      } else if ((bar[i - w - 1] && bar[i + w + 1] && !bar[i - w] && !bar[i + 1])
        || (bar[i - w + 1] && bar[i + w - 1] && !bar[i - w] && !bar[i - 1])) {
        out[i] = 1;
      }
    }
  }
  return out;
}

/**
 * Smart Bucket: mendukung Reference Layer, Gap-Closing 1px, Fill-Behind, dan Pattern Fill.
 * Mengembalikan jumlah piksel yang diubah.
 */
export function floodFillCerdas(refBuf, targetBuf, w, h, sx, sy, warnaBaru, {
  tutupCelah = false,
  fillBehind = false,
  toleransi = 0,
  patternId = 'solid',
  warnaKedua = 0,
  alphaLock = false,
  mask = null,
} = {}) {
  const x0 = Math.round(sx), y0 = Math.round(sy);
  if (!refBuf || !targetBuf || x0 < 0 || y0 < 0 || x0 >= w || y0 >= h) return 0;
  const i0 = y0 * w + x0;
  if (mask && !mask[i0]) return 0;

  const ref = refBuf;
  const pola = POLA_FILL.find(p => p.id === patternId) || POLA_FILL[0];
  const baru = warnaBaru >>> 0;
  const kedua = warnaKedua >>> 0;
  const targetRef = ref[i0] >>> 0;
  const barrier = tutupCelah ? bangunPetaBarrier(ref, w, h) : null;
  if (barrier && barrier[i0] && ((ref[i0] >>> 24) & 255) === 0) {
    /* Titik klik tepat di celah tertutup: jangan bocor keluar */
    return 0;
  }

  const visited = new Uint8Array(w * h);
  const stack = [x0, y0];
  const boleh = (x, y) => {
    const i = y * w + x;
    if (visited[i] || (mask && !mask[i])) return false;
    if (barrier && barrier[i] && i !== i0) return false;
    return cocokWarnaTol(ref[i], targetRef, toleransi);
  };

  let berubah = 0;
  while (stack.length) {
    const cy = stack.pop();
    let cx = stack.pop();
    while (cx >= 0 && boleh(cx, cy)) cx--;
    cx++;
    let spanUp = false, spanDown = false;
    while (cx < w && boleh(cx, cy)) {
      const i = cy * w + cx;
      visited[i] = 1;
      const bit = pola.bits[(cy % pola.h) * pola.w + (cx % pola.w)];
      const col = bit ? baru : kedua;
      const dst = targetBuf[i] >>> 0;
      const da = (dst >>> 24) & 255;
      if (fillBehind && da > 0) {
        /* Fill-Behind hanya mengisi piksel kosong/transparan */
      } else if (alphaLock && da === 0) {
        /* Alpha Lock menjaga piksel transparan */
      } else if (pola.id === 'solid' || bit || kedua !== 0) {
        const nilai = alphaLock ? (((da << 24) | (col & 0x00ffffff)) >>> 0) : col;
        if (nilai !== dst) { targetBuf[i] = nilai; berubah++; }
      }

      if (cy > 0) {
        const okUp = boleh(cx, cy - 1);
        if (!spanUp && okUp) { stack.push(cx, cy - 1); spanUp = true; }
        else if (spanUp && !okUp) spanUp = false;
      }
      if (cy < h - 1) {
        const okDn = boleh(cx, cy + 1);
        if (!spanDown && okDn) { stack.push(cx, cy + 1); spanDown = true; }
        else if (spanDown && !okDn) spanDown = false;
      }
      cx++;
    }
  }
  return berubah;
}

/* ══════════════════ KURVA BÉZIER / SPLINE PIXEL-PERFECT ══════════════════ */

function dedupDanBersih(pts, pixelPerfect = true) {
  const unik = [];
  let prev = '';
  for (let i = 0; i < pts.length; i++) {
    const k = `${pts[i][0]},${pts[i][1]}`;
    if (k === prev) continue;
    prev = k;
    unik.push(pts[i]);
  }
  return pixelPerfect ? filterPixelPerfect(unik) : unik;
}

/** Kurva Bézier Kuadratik (3 titik: awal, kontrol, akhir) tersambung rapat & bersih. */
export function titikBezierKuadrat(p0, p1, p2, { pixelPerfect = true } = {}) {
  const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
  const steps = Math.max(8, Math.min(256, Math.ceil(len * 2)));
  const raw = [];
  let px = Math.round(p0[0]), py = Math.round(p0[1]);
  raw.push([px, py]);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const it = 1 - t;
    const x = Math.round(it * it * p0[0] + 2 * it * t * p1[0] + t * t * p2[0]);
    const y = Math.round(it * it * p0[1] + 2 * it * t * p1[1] + t * t * p2[1]);
    if (x !== px || y !== py) {
      const seg = titikGaris(px, py, x, y);
      for (let s = 1; s < seg.length; s++) raw.push(seg[s]);
      px = x; py = y;
    }
  }
  return dedupDanBersih(raw, pixelPerfect);
}

/** Kurva Bézier Kubik (4 titik) tersambung rapat & bebas L-corner ganda. */
export function titikBezierKubik(p0, p1, p2, p3, { pixelPerfect = true } = {}) {
  const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1])
    + Math.hypot(p2[0] - p1[0], p2[1] - p1[1])
    + Math.hypot(p3[0] - p2[0], p3[1] - p2[1]);
  const steps = Math.max(12, Math.min(320, Math.ceil(len * 2)));
  const raw = [];
  let px = Math.round(p0[0]), py = Math.round(p0[1]);
  raw.push([px, py]);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const it = 1 - t;
    const x = Math.round(it * it * it * p0[0] + 3 * it * it * t * p1[0] + 3 * it * t * t * p2[0] + t * t * t * p3[0]);
    const y = Math.round(it * it * it * p0[1] + 3 * it * it * t * p1[1] + 3 * it * t * t * p2[1] + t * t * t * p3[1]);
    if (x !== px || y !== py) {
      const seg = titikGaris(px, py, x, y);
      for (let s = 1; s < seg.length; s++) raw.push(seg[s]);
      px = x; py = y;
    }
  }
  return dedupDanBersih(raw, pixelPerfect);
}

/* ══════════════════ KUAS SPRAY, SMUDGE & LAZY MOUSE ══════════════════ */

function buatRng(seed) {
  let s = (seed >>> 0) || 123456789;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Kuas Spray / Airbrush berbasis partikel cakram untuk tekstur batu, awan, & gradasi retro. */
export function tulisKuasSpray(buf, w, h, cx, cy, warna, {
  radius = 4,
  kepadatan = 0.25,
  rng = null,
  alphaLock = false,
  mask = null,
  wrap = false,
} = {}) {
  if (!buf || w < 1 || h < 1) return 0;
  const r = Math.max(1, Math.min(16, Math.round(radius) || 4));
  const rnd = typeof rng === 'function' ? rng : Math.random;
  const jumlah = Math.max(1, Math.round(Math.PI * r * r * Math.max(0.05, Math.min(1, kepadatan)) * 0.45));
  const col = warna >>> 0;
  let berubah = 0;

  for (let k = 0; k < jumlah; k++) {
    const a = rnd() * Math.PI * 2;
    const dist = Math.sqrt(rnd()) * r;
    let px = Math.round(cx + Math.cos(a) * dist);
    let py = Math.round(cy + Math.sin(a) * dist);
    if (wrap) { px = ((px % w) + w) % w; py = ((py % h) + h) % h; }
    else if (px < 0 || py < 0 || px >= w || py >= h) continue;
    const i = py * w + px;
    if (mask && !mask[i]) continue;
    const dst = buf[i] >>> 0;
    if (alphaLock) {
      const da = (dst >>> 24) & 255;
      if (da === 0) continue;
      const baru = ((da << 24) | (col & 0x00ffffff)) >>> 0;
      if (baru !== dst) { buf[i] = baru; berubah++; }
    } else if (dst !== col) {
      buf[i] = col;
      berubah++;
    }
  }
  return berubah;
}

/** Kuas Smudge / Dither-Mix: mendorong & membaurkan warna dari titik sebelumnya. */
export function tulisKuasSmudge(buf, w, h, cx, cy, warnaBawa, {
  ukuran = 2,
  kekuatan = 0.55,
  dither = true,
  alphaLock = false,
  mask = null,
} = {}) {
  if (!buf || ((warnaBawa >>> 24) & 255) === 0) return 0;
  const sz = Math.max(1, Math.min(8, Math.round(ukuran) || 2));
  const off = Math.floor((sz - 1) / 2);
  const k = Math.max(0.1, Math.min(1, Number(kekuatan) || 0.55));
  const wc = u32KeRgba(warnaBawa);
  let berubah = 0;

  for (let dy = 0; dy < sz; dy++) {
    const py = Math.round(cy) - off + dy;
    if (py < 0 || py >= h) continue;
    for (let dx = 0; dx < sz; dx++) {
      const px = Math.round(cx) - off + dx;
      if (px < 0 || px >= w) continue;
      const i = py * w + px;
      if (mask && !mask[i]) continue;
      const dst = buf[i] >>> 0;
      const da = (dst >>> 24) & 255;
      if (alphaLock && da === 0) continue;
      if (dither && ((px + py) & 1) === 1 && k < 0.85) continue;
      let baru;
      if (da === 0) {
        baru = warnaBawa >>> 0;
      } else {
        const dc = u32KeRgba(dst);
        baru = rgbaKeU32(
          Math.round(dc.r * (1 - k) + wc.r * k),
          Math.round(dc.g * (1 - k) + wc.g * k),
          Math.round(dc.b * (1 - k) + wc.b * k),
          da
        );
      }
      if (baru !== dst) { buf[i] = baru; berubah++; }
    }
  }
  return berubah;
}

/** Lazy Mouse Stabilizer (string-pulling): menahan jitter tangan dengan jarak tali `radius` piksel. */
export function hitungLazyMouse(kursor, target, radius = 0) {
  const r = Math.max(0, Number(radius) || 0);
  if (r <= 0 || !kursor) return { x: target.x, y: target.y };
  const dx = target.x - kursor.x;
  const dy = target.y - kursor.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= r) return { x: kursor.x, y: kursor.y };
  const gerak = dist - r;
  return {
    x: kursor.x + (dx / dist) * gerak,
    y: kursor.y + (dy / dist) * gerak,
  };
}

/* ══════════════════ GENERATOR BENTUK ISOMETRIK & GEOMETRI ══════════════════ */

function tambahGarisUnik(map, x0, y0, x1, y1) {
  for (const [x, y] of titikGaris(x0, y0, x1, y1)) {
    map.set(`${x},${y}`, [x, y]);
  }
}

/**
 * Generator bentuk khusus pixel art:
 * - 'kubus-iso' : kubus isometrik 2:1
 * - 'tangga-iso': anak tangga isometrik 3-undakan
 * - 'bintang'   : bintang 5-titik tajam
 * - 'gear'      : roda gigi retro
 * - 'kapsul'    : pil / kapsul berujung bulat
 */
export function titikBentukGeometri(jenis, x0, y0, x1, y1, { isi = false, gigi = 8 } = {}) {
  const minX = Math.min(Math.round(x0), Math.round(x1));
  const maxX = Math.max(Math.round(x0), Math.round(x1));
  const minY = Math.min(Math.round(y0), Math.round(y1));
  const maxY = Math.max(Math.round(y0), Math.round(y1));
  const w = Math.max(2, maxX - minX);
  const h = Math.max(2, maxY - minY);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const unik = new Map();

  if (jenis === 'kubus-iso') {
    const t = [Math.round(cx), minY];
    const r = [maxX, Math.round(minY + h * 0.28)];
    const l = [minX, Math.round(minY + h * 0.28)];
    const m = [Math.round(cx), Math.round(minY + h * 0.56)];
    const bl = [minX, Math.round(maxY - h * 0.22)];
    const br = [maxX, Math.round(maxY - h * 0.22)];
    const bm = [Math.round(cx), maxY];
    if (isi) {
      for (const p of titikPoligon([t, r, br, bm, bl, l], true)) unik.set(`${p[0]},${p[1]}`, p);
    }
    for (const [a, b] of [[t, r], [r, m], [m, l], [l, t], [l, bl], [bl, bm], [bm, br], [br, r], [m, bm]]) {
      tambahGarisUnik(unik, a[0], a[1], b[0], b[1]);
    }
    return [...unik.values()];
  }

  if (jenis === 'tangga-iso') {
    const langkah = 3;
    const dx = Math.max(2, Math.round(w / (langkah + 1)));
    const dy = Math.max(2, Math.round(h / (langkah + 1)));
    let curX = minX, curY = maxY;
    const verts = [[minX, maxY]];
    for (let s = 0; s < langkah; s++) {
      verts.push([curX, curY - dy]);
      verts.push([curX + dx, curY - dy]);
      curX += dx;
      curY -= dy;
    }
    verts.push([maxX, curY]);
    verts.push([maxX, maxY]);
    return titikPoligon(verts, isi);
  }

  if (jenis === 'bintang') {
    const rx = w / 2, ry = h / 2;
    const verts = [];
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const sc = (i & 1) === 0 ? 1 : 0.42;
      verts.push([Math.round(cx + Math.cos(ang) * rx * sc), Math.round(cy + Math.sin(ang) * ry * sc)]);
    }
    return titikPoligon(verts, isi);
  }

  if (jenis === 'gear') {
    const nGigi = Math.max(5, Math.min(14, Math.round(gigi) || 8));
    const rx = w / 2, ry = h / 2;
    const verts = [];
    const total = nGigi * 4;
    for (let i = 0; i < total; i++) {
      const ang = (i / total) * Math.PI * 2;
      const sc = (i % 4 < 2) ? 1.0 : 0.72;
      verts.push([Math.round(cx + Math.cos(ang) * rx * sc), Math.round(cy + Math.sin(ang) * ry * sc)]);
    }
    return titikPoligon(verts, isi);
  }

  // Default: 'kapsul' (pil horizontal/vertikal)
  const rad = Math.min(w, h) / 2;
  const horiz = w >= h;
  const dalam = (x, y) => {
    if (horiz) {
      const xA = minX + rad, xB = maxX - rad;
      const dx = x < xA ? xA - x : x > xB ? x - xB : 0;
      const dy = y - cy;
      return dx * dx + dy * dy <= rad * rad + 0.2;
    }
    const yA = minY + rad, yB = maxY - rad;
    const dy = y < yA ? yA - y : y > yB ? y - yB : 0;
    const dx = x - cx;
    return dx * dx + dy * dy <= rad * rad + 0.2;
  };
  const out = [];
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (!dalam(x, y)) continue;
      if (isi) out.push([x, y]);
      else if (!dalam(x - 1, y) || !dalam(x + 1, y) || !dalam(x, y - 1) || !dalam(x, y + 1)) out.push([x, y]);
    }
  }
  return out;
}

export { buatRng };
