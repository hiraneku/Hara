/* Studio Piksel Hara — Fase 2: Mesin Seleksi Presisi & Transformasi Tajam (RotSprite)
   - Seleksi: Kotak, Elips, Lasso (scanline polygon), Magic Wand (Contiguous & Global)
   - Operasi Mask: Gabung (Baru/Tambah/Kurang), Inversi, Semua, BBox, Ekstrak Tepi (Marching Ants)
   - Clipboard & Floating Selection: Salin, Potong, Tempel, Hapus, Nudge 1px
   - Transformasi Tajam 0% Blur: Balik H/V, Putar 90° CW/CCW, RotSprite (EPX 3x -> Rotate -> Center Sample),
     Skala Nearest-Neighbor, Resize Kanvas 9-Jangkar, Rescale, & Pangkas / Auto-Trim */

import { u32KeRgba } from './warna.js?v=20261216024527';
import { titikGaris, titikElips, titikPoligon, gabungPiksel, resolveKunciCel } from './mesin.js?v=20261216024527';

/* ── 1. Pembentuk Mask Seleksi (Uint8Array: 0 = luar, 1 = terpilih) ── */

export function buatMaskKosong(w, h) {
  return new Uint8Array(Math.max(1, w * h));
}

export function seleksiSemua(w, h) {
  const m = new Uint8Array(w * h);
  m.fill(1);
  return m;
}

export function seleksiKotak(w, h, x0, y0, x1, y1) {
  const m = new Uint8Array(w * h);
  const minX = Math.max(0, Math.min(Math.round(x0), Math.round(x1)));
  const maxX = Math.min(w - 1, Math.max(Math.round(x0), Math.round(x1)));
  const minY = Math.max(0, Math.min(Math.round(y0), Math.round(y1)));
  const maxY = Math.min(h - 1, Math.max(Math.round(y0), Math.round(y1)));
  for (let y = minY; y <= maxY; y++) {
    const row = y * w;
    for (let x = minX; x <= maxX; x++) m[row + x] = 1;
  }
  return m;
}

export function seleksiElips(w, h, x0, y0, x1, y1) {
  const m = new Uint8Array(w * h);
  const pts = titikElips(x0, y0, x1, y1, true);
  for (const [x, y] of pts) {
    if (x >= 0 && y >= 0 && x < w && y < h) m[y * w + x] = 1;
  }
  return m;
}

export function seleksiLasso(w, h, verteks) {
  const m = new Uint8Array(w * h);
  if (!Array.isArray(verteks) || verteks.length < 2) return m;
  const norm = verteks
    .map(v => (Array.isArray(v) ? [v[0], v[1]] : [v?.x, v?.y]))
    .filter(v => Number.isFinite(v[0]) && Number.isFinite(v[1]));
  if (norm.length < 2) return m;
  const pts = titikPoligon(norm, true);
  for (const [x, y] of pts) {
    if (x >= 0 && y >= 0 && x < w && y < h) m[y * w + x] = 1;
  }
  return m;
}

function cocokWarnaSel(a, b, toleransi) {
  if (toleransi <= 0) return a === b;
  const ca = u32KeRgba(a), cb = u32KeRgba(b);
  return Math.abs(ca.r - cb.r) <= toleransi &&
    Math.abs(ca.g - cb.g) <= toleransi &&
    Math.abs(ca.b - cb.b) <= toleransi &&
    Math.abs(ca.a - cb.a) <= toleransi;
}

/** Magic Wand — Contiguous (scanline flood-select) atau Global. */
export function seleksiMagicWand(buf, w, h, sx, sy, { global = false, toleransi = 0 } = {}) {
  const m = new Uint8Array(w * h);
  const x0 = Math.round(sx), y0 = Math.round(sy);
  if (x0 < 0 || y0 < 0 || x0 >= w || y0 >= h) return m;
  const target = buf[y0 * w + x0];

  if (global) {
    for (let i = 0; i < w * h; i++) {
      if (cocokWarnaSel(buf[i], target, toleransi)) m[i] = 1;
    }
    return m;
  }

  const stack = [x0, y0];
  while (stack.length) {
    const cy = stack.pop();
    let cx = stack.pop();
    const row = cy * w;
    while (cx >= 0 && !m[row + cx] && cocokWarnaSel(buf[row + cx], target, toleransi)) cx--;
    cx++;
    let spanUp = false, spanDown = false;
    while (cx < w && !m[row + cx] && cocokWarnaSel(buf[row + cx], target, toleransi)) {
      m[row + cx] = 1;
      if (cy > 0) {
        const up = (cy - 1) * w + cx;
        const okUp = !m[up] && cocokWarnaSel(buf[up], target, toleransi);
        if (!spanUp && okUp) { stack.push(cx, cy - 1); spanUp = true; }
        else if (spanUp && !okUp) spanUp = false;
      }
      if (cy < h - 1) {
        const dn = (cy + 1) * w + cx;
        const okDn = !m[dn] && cocokWarnaSel(buf[dn], target, toleransi);
        if (!spanDown && okDn) { stack.push(cx, cy + 1); spanDown = true; }
        else if (spanDown && !okDn) spanDown = false;
      }
      cx++;
    }
  }
  return m;
}

/** Gabungkan mask seleksi baru dengan mask lama ('ganti' | 'tambah' | 'kurang'). */
export function gabungMask(lama, baru, mode = 'ganti') {
  if (!lama || mode === 'ganti') return baru.slice();
  const out = lama.slice();
  const len = Math.min(out.length, baru.length);
  if (mode === 'tambah') {
    for (let i = 0; i < len; i++) if (baru[i]) out[i] = 1;
  } else if (mode === 'kurang') {
    for (let i = 0; i < len; i++) if (baru[i]) out[i] = 0;
  }
  return out;
}

export function inversiMask(mask) {
  const out = new Uint8Array(mask.length);
  for (let i = 0; i < mask.length; i++) out[i] = mask[i] ? 0 : 1;
  return out;
}

/** Hitung bounding box mask seleksi; kembalikan null bila kosong. */
export function hitungBboxMask(mask, w, h) {
  if (!mask) return null;
  let minX = w, minY = h, maxX = -1, maxY = -1, jumlah = 0;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (mask[row + x]) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        jumlah++;
      }
    }
  }
  if (!jumlah) return null;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1, jumlah };
}

/** Ekstrak daftar segmen garis tepi [x0, y0, x1, y1] dalam koordinat piksel untuk Marching Ants. */
export function ekstrakTepiMask(mask, w, h) {
  if (!mask) return [];
  const seg = [];
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (!mask[row + x]) continue;
      if (y === 0 || !mask[(y - 1) * w + x]) seg.push([x, y, x + 1, y]);
      if (y === h - 1 || !mask[(y + 1) * w + x]) seg.push([x, y + 1, x + 1, y + 1]);
      if (x === 0 || !mask[row + x - 1]) seg.push([x, y, x, y + 1]);
      if (x === w - 1 || !mask[row + x + 1]) seg.push([x + 1, y, x + 1, y + 1]);
    }
  }
  return seg;
}

/* ── 2. Clipboard & Fragmen Seleksi Mengambang (Floating Selection) ── */

export function salinFragmen(buf, w, h, mask = null) {
  const bbox = mask ? hitungBboxMask(mask, w, h) : { x: 0, y: 0, w, h, jumlah: w * h };
  if (!bbox) return null;
  const data = new Uint32Array(bbox.w * bbox.h);
  const fMask = new Uint8Array(bbox.w * bbox.h);
  for (let dy = 0; dy < bbox.h; dy++) {
    for (let dx = 0; dx < bbox.w; dx++) {
      const si = (bbox.y + dy) * w + (bbox.x + dx);
      const di = dy * bbox.w + dx;
      if (!mask || mask[si]) {
        data[di] = buf[si];
        fMask[di] = 1;
      }
    }
  }
  return { x: bbox.x, y: bbox.y, w: bbox.w, h: bbox.h, data, mask: fMask };
}

export function hapusAreaMask(buf, mask) {
  if (!mask) return 0;
  let n = 0;
  for (let i = 0; i < buf.length && i < mask.length; i++) {
    if (mask[i] && buf[i] !== 0) { buf[i] = 0; n++; }
  }
  return n;
}

export function tempelFragmen(buf, w, h, frag, ox = frag.x, oy = frag.y, { alphaLock = false, timpaTransparan = false } = {}) {
  if (!frag || !frag.data) return 0;
  let n = 0;
  const rx = Math.round(ox), ry = Math.round(oy);
  for (let dy = 0; dy < frag.h; dy++) {
    const py = ry + dy;
    if (py < 0 || py >= h) continue;
    for (let dx = 0; dx < frag.w; dx++) {
      const px = rx + dx;
      if (px < 0 || px >= w) continue;
      const fi = dy * frag.w + dx;
      if (frag.mask && !frag.mask[fi]) continue;
      const src = frag.data[fi];
      const di = py * w + px;
      if (alphaLock && ((buf[di] >>> 24) === 0)) continue;
      if ((src >>> 24) === 0 && !timpaTransparan) continue;
      buf[di] = timpaTransparan ? src : gabungPiksel(buf[di], src);
      n++;
    }
  }
  return n;
}

/* ── 3. Transformasi Piksel Tajam (0% Blur) ── */

/** Geser piksel (nudge) sebesar (dx, dy); jika wrap = false, area keluar terpotong bersih. */
export function geserBuffer(buf, w, h, dx, dy, { wrap = false } = {}) {
  const sx = Math.round(dx), sy = Math.round(dy);
  const out = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let nx = x + sx;
      let ny = y + sy;
      if (wrap) {
        nx = ((nx % w) + w) % w;
        ny = ((ny % h) + h) % h;
      } else if (nx < 0 || ny < 0 || nx >= w || ny >= h) {
        continue;
      }
      out[ny * w + nx] = buf[y * w + x];
    }
  }
  return out;
}

export function balikHorizontal(buf, w, h) {
  const out = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) out[row + (w - 1 - x)] = buf[row + x];
  }
  return out;
}

export function balikVertikal(buf, w, h) {
  const out = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) {
    out.set(buf.subarray(y * w, (y + 1) * w), (h - 1 - y) * w);
  }
  return out;
}

/** Putar 90° CW atau CCW eksak — mengembalikan { data, w, h } baru (w & h bertukar). */
export function putar90(buf, w, h, searahJarumJam = true) {
  const nw = h, nh = w;
  const out = new Uint32Array(nw * nh);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const val = buf[y * w + x];
      if (searahJarumJam) out[x * nw + (h - 1 - y)] = val;
      else out[(w - 1 - x) * nw + y] = val;
    }
  }
  return { data: out, w: nw, h: nh };
}

/** Skala nearest-neighbor 100% tajam (tanpa blur). */
export function skalaNearest(buf, w, h, baruW, baruH) {
  const nw = Math.max(1, Math.min(512, Math.round(baruW) || w));
  const nh = Math.max(1, Math.min(512, Math.round(baruH) || h));
  const out = new Uint32Array(nw * nh);
  for (let y = 0; y < nh; y++) {
    const sy = Math.min(h - 1, Math.floor((y * h) / nh));
    const sRow = sy * w;
    const dRow = y * nw;
    for (let x = 0; x < nw; x++) {
      const sx = Math.min(w - 1, Math.floor((x * w) / nw));
      out[dRow + x] = buf[sRow + sx];
    }
  }
  return { data: out, w: nw, h: nh };
}

/**
 * Algoritma Scale3x (AdvMAME3x) untuk tahap upscaling 3× pada RotSprite:
 * Menghaluskan sudut diagonal secara diskrit tanpa mencampur warna baru!
 */
function scale3x(buf, w, h) {
  const nw = w * 3, nh = h * 3;
  const out = new Uint32Array(nw * nh);
  const at = (x, y) => {
    const cx = x < 0 ? 0 : x >= w ? w - 1 : x;
    const cy = y < 0 ? 0 : y >= h ? h - 1 : y;
    return buf[cy * w + cx];
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const A = at(x - 1, y - 1), B = at(x, y - 1), C = at(x + 1, y - 1);
      const D = at(x - 1, y),     E = at(x, y),     F = at(x + 1, y);
      const G = at(x - 1, y + 1), H = at(x, y + 1), I = at(x + 1, y + 1);

      let e0 = E, e1 = E, e2 = E;
      let e3 = E, e4 = E, e5 = E;
      let e6 = E, e7 = E, e8 = E;

      if (B !== H && D !== F) {
        e0 = D === B ? D : E;
        e1 = (D === B && E !== C) || (B === F && E !== A) ? B : E;
        e2 = B === F ? F : E;
        e3 = (D === B && E !== G) || (D === H && E !== A) ? D : E;
        e5 = (B === F && E !== I) || (H === F && E !== C) ? F : E;
        e6 = D === H ? D : E;
        e7 = (D === H && E !== I) || (H === F && E !== G) ? H : E;
        e8 = H === F ? F : E;
      }

      const ox = x * 3, oy = y * 3;
      out[oy * nw + ox] = e0;
      out[oy * nw + ox + 1] = e1;
      out[oy * nw + ox + 2] = e2;
      out[(oy + 1) * nw + ox] = e3;
      out[(oy + 1) * nw + ox + 1] = e4;
      out[(oy + 1) * nw + ox + 2] = e5;
      out[(oy + 2) * nw + ox] = e6;
      out[(oy + 2) * nw + ox + 1] = e7;
      out[(oy + 2) * nw + ox + 2] = e8;
    }
  }
  return { data: out, w: nw, h: nh };
}

/**
 * Algoritma RotSprite (Standar Emas Rotasi Pixel Art):
 * 1. Untuk kelipatan 90° eksak, pakai rotasi lossless langsung.
 * 2. Untuk sudut bebas, jalankan Scale3x → Rotasi Nearest-Neighbor di resolusi 3× → Downscale 1×
 *    memakai sampling pusat sehingga hasil jauh lebih rapi dari nearest-neighbor biasa & 100% bebas blur!
 */
export function rotSprite(buf, w, h, sudutDerajat, { pertahankanUkuran = false } = {}) {
  const norm = ((Math.round(sudutDerajat) % 360) + 360) % 360;
  if (norm === 0) return { data: buf.slice(), w, h };
  if (norm === 90 && !pertahankanUkuran) return putar90(buf, w, h, true);
  if (norm === 270 && !pertahankanUkuran) return putar90(buf, w, h, false);
  if (norm === 180) {
    const out = new Uint32Array(w * h);
    for (let i = 0; i < w * h; i++) out[w * h - 1 - i] = buf[i];
    return { data: out, w, h };
  }

  const rad = (norm * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const up = scale3x(buf, w, h);
  const nw = pertahankanUkuran ? w : Math.max(1, Math.min(512, Math.ceil(Math.abs(w * cos) + Math.abs(h * sin))));
  const nh = pertahankanUkuran ? h : Math.max(1, Math.min(512, Math.ceil(Math.abs(w * sin) + Math.abs(h * cos))));

  const out = new Uint32Array(nw * nh);
  const cxDst = (nw - 1) / 2;
  const cyDst = (nh - 1) / 2;
  const cxUp = (up.w - 1) / 2;
  const cyUp = (up.h - 1) / 2;

  for (let y = 0; y < nh; y++) {
    const dy = (y - cyDst) * 3;
    const row = y * nw;
    for (let x = 0; x < nw; x++) {
      const dx = (x - cxDst) * 3;
      /* Inverse mapping dari tujuan → sumber 3× */
      const ux = Math.round(cxUp + dx * cos + dy * sin);
      const uy = Math.round(cyUp - dx * sin + dy * cos);
      if (ux >= 0 && uy >= 0 && ux < up.w && uy < up.h) {
        out[row + x] = up.data[uy * up.w + ux];
      }
    }
  }
  return { data: out, w: nw, h: nh };
}

/* ── 4. Ubah Ukuran & Pangkas Kanvas Proyek (Multi-Layer × Multi-Frame) ── */

/**
 * Ubah ukuran kanvas proyek seluruh layer & frame.
 * jangkar: 'tl'|'tc'|'tr'|'ml'|'mc'|'mr'|'bl'|'bc'|'br'
 * skalaKonten: true = rescale nearest-neighbor seluruh gambar, false = perluas/potong kanvas sesuai jangkar.
 */
export function ubahUkuranKanvas(proyek, baruW, baruH, { jangkar = 'mc', skalaKonten = false } = {}) {
  const nw = Math.max(4, Math.min(512, Math.round(baruW) || proyek.lebar));
  const nh = Math.max(4, Math.min(512, Math.round(baruH) || proyek.tinggi));
  const ow = proyek.lebar, oh = proyek.tinggi;
  if (nw === ow && nh === oh) return false;

  const col = jangkar[1] === 'l' ? 0 : jangkar[1] === 'r' ? 2 : 1;
  const row = jangkar[0] === 't' ? 0 : jangkar[0] === 'b' ? 2 : 1;
  const offX = col === 0 ? 0 : col === 2 ? (nw - ow) : Math.floor((nw - ow) / 2);
  const offY = row === 0 ? 0 : row === 2 ? (nh - oh) : Math.floor((nh - oh) / 2);

  const celsBaru = {};
  for (const [k, buf] of Object.entries(proyek.cels || {})) {
    if (!(buf instanceof Uint32Array)) continue;
    if (skalaKonten) {
      celsBaru[k] = skalaNearest(buf, ow, oh, nw, nh).data;
    } else {
      const dst = new Uint32Array(nw * nh);
      for (let y = 0; y < oh; y++) {
        const ny = y + offY;
        if (ny < 0 || ny >= nh) continue;
        for (let x = 0; x < ow; x++) {
          const nx = x + offX;
          if (nx < 0 || nx >= nw) continue;
          dst[ny * nw + nx] = buf[y * ow + x];
        }
      }
      celsBaru[k] = dst;
    }
  }
  proyek.lebar = nw;
  proyek.tinggi = nh;
  proyek.cels = celsBaru;
  proyek.diubah = Date.now();
  return true;
}

/** Pangkas kanvas proyek ke kotak { x, y, w, h } tertentu di seluruh layer & frame. */
export function pangkasKanvas(proyek, kotak) {
  if (!kotak) return false;
  const ow = proyek.lebar, oh = proyek.tinggi;
  const nw = Math.min(ow, Math.max(4, Math.round(kotak.w) || ow));
  const nh = Math.min(oh, Math.max(4, Math.round(kotak.h) || oh));
  const sx = Math.max(0, Math.min(ow - nw, Math.round(kotak.x) || 0));
  const sy = Math.max(0, Math.min(oh - nh, Math.round(kotak.y) || 0));
  if (sx === 0 && sy === 0 && nw === ow && nh === oh) return false;

  const celsBaru = {};
  for (const [k, buf] of Object.entries(proyek.cels || {})) {
    if (!(buf instanceof Uint32Array)) continue;
    const dst = new Uint32Array(nw * nh);
    for (let y = 0; y < nh; y++) {
      for (let x = 0; x < nw; x++) {
        dst[y * nw + x] = buf[(sy + y) * ow + (sx + x)];
      }
    }
    celsBaru[k] = dst;
  }
  proyek.lebar = nw;
  proyek.tinggi = nh;
  proyek.cels = celsBaru;
  proyek.diubah = Date.now();
  return true;
}

/** Hitung bounding box piksel tak-transparan dari seluruh layer tampak untuk Auto-Trim (menghormati Linked Cel). */
export function hitungBboxKonten(proyek) {
  const ow = proyek.lebar, oh = proyek.tinggi;
  let minX = ow, minY = oh, maxX = -1, maxY = -1;
  for (const f of proyek.frame) {
    for (const l of proyek.layer) {
      if (!l.tampil) continue;
      const buf = proyek.cels[resolveKunciCel(proyek, l.id, f.id)];
      if (!buf) continue;
      for (let y = 0; y < oh; y++) {
        const row = y * ow;
        for (let x = 0; x < ow; x++) {
          if ((buf[row + x] >>> 24) > 0) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;
  return { x: minX, y: minY, w: Math.max(4, maxX - minX + 1), h: Math.max(4, maxY - minY + 1) };
}
