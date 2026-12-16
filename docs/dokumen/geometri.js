/* ══ Geometri Dokumen Murni (Pure-JS, 0 dependensi eksternal) ══
   - Deteksi 4 sudut batas dokumen otomatis (Sobel + Otsu + Convex/Quad Scoring)
   - Evaluasi ketajaman (variansi Laplacian) & pencahayaan (luminance rata-rata)
   - Pelacak stabilitas sudut untuk Auto-Shutter
   - Homografi DLT 8×8 (Gaussian elimination dengan partial pivoting)
   - Transformasi perspektif bilinear (crop & luruskan dokumen miring)
   - Deteksi halaman kosong (rasio tinta + variansi lokal) */

function jepit(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

export function keGrayscale(rgba, w, h) {
  const n = w * h;
  const g = new Uint8Array(n);
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    g[i] = (rgba[p] * 77 + rgba[p + 1] * 150 + rgba[p + 2] * 29) >> 8;
  }
  return g;
}

/* Hitung skor ketajaman (Laplacian variance) dan rata-rata kecerahan 0..255 */
export function evaluasiKualitasFrame(rgba, w, h) {
  if (!rgba || w < 8 || h < 8) return { tajam: 0, cerah: 128, status: 'cukup', pesan: '' };
  const sk = Math.min(1, 200 / Math.max(w, h));
  const sw = Math.max(16, Math.round(w * sk));
  const sh = Math.max(16, Math.round(h * sk));
  const g = new Uint8Array(sw * sh);
  let sumCerah = 0;
  for (let y = 0; y < sh; y++) {
    const sy = Math.min(h - 1, Math.floor(y / sk));
    for (let x = 0; x < sw; x++) {
      const sx = Math.min(w - 1, Math.floor(x / sk));
      const p = (sy * w + sx) * 4;
      const v = (rgba[p] * 77 + rgba[p + 1] * 150 + rgba[p + 2] * 29) >> 8;
      g[y * sw + x] = v;
      sumCerah += v;
    }
  }
  const cerah = sumCerah / (sw * sh);

  let sumLap = 0, sumLap2 = 0, cnt = 0;
  for (let y = 1; y < sh - 1; y++) {
    const r = y * sw;
    for (let x = 1; x < sw - 1; x++) {
      const i = r + x;
      const lap = g[i - sw] + g[i + sw] + g[i - 1] + g[i + 1] - 4 * g[i];
      sumLap += lap;
      sumLap2 += lap * lap;
      cnt++;
    }
  }
  const mean = cnt ? sumLap / cnt : 0;
  const tajam = cnt ? Math.max(0, sumLap2 / cnt - mean * mean) : 0;

  let status = 'bagus';
  let pesan = '';
  if (cerah < 55) { status = 'gelap'; pesan = 'Cahaya kurang — nyalakan lampu/flash.'; }
  else if (cerah > 242) { status = 'silau'; pesan = 'Terlalu terang/silau — kurangi pantulan.'; }
  else if (tajam < 45) { status = 'blur'; pesan = 'Gambar agak blur — tahan HP lebih stabil.'; }
  else if (tajam < 110) { status = 'cukup'; pesan = 'Fokus cukup baik.'; }

  return {
    tajam: Math.round(tajam * 10) / 10,
    cerah: Math.round(cerah),
    status,
    pesan,
  };
}

/* Urutkan 4 titik sembarang menjadi: [kiriAtas, kananAtas, kananBawah, kiriBawah] */
export function urutkanSudut(pts) {
  if (!Array.isArray(pts) || pts.length !== 4) return quadDefault();
  const s = pts.map(p => ({ x: Number(p.x) || 0, y: Number(p.y) || 0 }));
  const urutJumlah = [...s].sort((a, b) => (a.x + a.y) - (b.x + b.y));
  const ka = urutJumlah[0];
  const kb = urutJumlah[3];
  const tengah = urutJumlah.slice(1, 3);
  tengah.sort((a, b) => (b.x - b.y) - (a.x - a.y));
  const kna = tengah[0];
  const krb = tengah[1];
  return [ka, kna, kb, krb];
}

export function quadDefault(margin = 0.06) {
  const m = jepit(Number(margin) || 0.06, 0, 0.35);
  return [
    { x: m, y: m },
    { x: 1 - m, y: m },
    { x: 1 - m, y: 1 - m },
    { x: m, y: 1 - m },
  ];
}

/* Hitung luas poligon ternormalisasi (Shoelace formula) */
export function luasQuad(pts) {
  if (!Array.isArray(pts) || pts.length !== 4) return 0;
  let a = 0;
  for (let i = 0; i < 4; i++) {
    const p1 = pts[i], p2 = pts[(i + 1) % 4];
    a += p1.x * p2.y - p2.x * p1.y;
  }
  return Math.abs(a) * 0.5;
}

/* Periksa apakah quad cembung dan tidak terlalu pipih/kecil */
export function quadValid(pts) {
  if (!Array.isArray(pts) || pts.length !== 4) return false;
  const area = luasQuad(pts);
  if (area < 0.08 || area > 0.995) return false;
  let tanda = 0;
  for (let i = 0; i < 4; i++) {
    const a = pts[i], b = pts[(i + 1) % 4], c = pts[(i + 2) % 4];
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(cross) < 1e-6) return false;
    const s = Math.sign(cross);
    if (tanda === 0) tanda = s;
    else if (s !== tanda) return false;
  }
  return true;
}

/* Ambang Otsu untuk memisahkan kertas terang dari latar gelap */
function ambangOtsu(hist, total) {
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0, wB = 0, maxVar = -1, thr = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const v = wB * wF * (mB - mF) * (mB - mF);
    if (v > maxVar) { maxVar = v; thr = t; }
  }
  return thr;
}

/* Deteksi batas 4 sudut dokumen pada RGBA (bekerja pada resolusi berapapun;
   internal di-downsample ke maks ~240 px agar sangat ringan di WebView Android).
   Mengembalikan { sudut: [{x,y}×4] ternormalisasi 0..1, terdeteksi: boolean, keyakinan: 0..1, luas: 0..1 }. */
export function deteksiBatasDokumen(rgba, w, h) {
  if (!rgba || w < 16 || h < 16) {
    return { sudut: quadDefault(), terdeteksi: false, keyakinan: 0, luas: 0.77 };
  }
  const maks = 220;
  const sk = Math.min(1, maks / Math.max(w, h));
  const sw = Math.max(24, Math.round(w * sk));
  const sh = Math.max(24, Math.round(h * sk));
  const n = sw * sh;
  const gray = new Uint8Array(n);
  const hist = new Uint32Array(256);

  for (let y = 0; y < sh; y++) {
    const sy = Math.min(h - 1, Math.floor(y / sk));
    for (let x = 0; x < sw; x++) {
      const sx = Math.min(w - 1, Math.floor(x / sk));
      const p = (sy * w + sx) * 4;
      const v = (rgba[p] * 77 + rgba[p + 1] * 150 + rgba[p + 2] * 29) >> 8;
      gray[y * sw + x] = v;
      hist[v]++;
    }
  }

  /* Blur box 3×3 cepat agar tekstur kertas / noise tidak mengganggu */
  const halus = new Uint8Array(n);
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      let s = 0, c = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= sh) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= sw) continue;
          s += gray[yy * sw + xx];
          c++;
        }
      }
      halus[y * sw + x] = (s / c) | 0;
    }
  }

  /* Metode A: Segmentasi kertas terang (Otsu + tepi komponen terbesar) */
  const thr = ambangOtsu(hist, n);
  /* Bandingkan rata-rata tepi frame vs tengah frame: biasanya kertas lebih terang dari meja */
  let sumTepi = 0, cntTepi = 0;
  for (let x = 0; x < sw; x++) {
    sumTepi += halus[x] + halus[(sh - 1) * sw + x];
    cntTepi += 2;
  }
  for (let y = 1; y < sh - 1; y++) {
    sumTepi += halus[y * sw] + halus[y * sw + sw - 1];
    cntTepi += 2;
  }
  const rataTepi = sumTepi / Math.max(1, cntTepi);
  const kertasLebihTerang = thr > rataTepi + 10 || rataTepi < 130;

  let biner = new Uint8Array(n);
  let totalFg = 0;
  for (let i = 0; i < n; i++) {
    const ok = kertasLebihTerang ? (halus[i] >= thr) : (halus[i] <= thr);
    if (ok) { biner[i] = 1; totalFg++; }
  }

  let kandidat = null;
  let skorTerbaik = 0;

  if (totalFg > n * 0.12 && totalFg < n * 0.92) {
    /* Cari komponen terhubung terbesar dengan BFS sederhana */
    const label = new Uint8Array(n);
    const q = new Int32Array(n);
    let bestSize = 0;
    let bestPts = [];
    for (let i = 0; i < n; i++) {
      if (!biner[i] || label[i]) continue;
      let head = 0, tail = 0;
      q[tail++] = i;
      label[i] = 1;
      const border = [];
      let sz = 0;
      while (head < tail) {
        const cur = q[head++];
        sz++;
        const cy = (cur / sw) | 0;
        const cx = cur - cy * sw;
        let adalahTepi = cx === 0 || cy === 0 || cx === sw - 1 || cy === sh - 1;
        if (cx > 0) { const nb = cur - 1; if (biner[nb]) { if (!label[nb]) { label[nb] = 1; q[tail++] = nb; } } else adalahTepi = true; }
        if (cx < sw - 1) { const nb = cur + 1; if (biner[nb]) { if (!label[nb]) { label[nb] = 1; q[tail++] = nb; } } else adalahTepi = true; }
        if (cy > 0) { const nb = cur - sw; if (biner[nb]) { if (!label[nb]) { label[nb] = 1; q[tail++] = nb; } } else adalahTepi = true; }
        if (cy < sh - 1) { const nb = cur + sw; if (biner[nb]) { if (!label[nb]) { label[nb] = 1; q[tail++] = nb; } } else adalahTepi = true; }
        if (adalahTepi) border.push(cur);
      }
      if (sz > bestSize) { bestSize = sz; bestPts = border; }
    }

    if (bestSize > n * 0.12 && bestSize < n * 0.93 && bestPts.length >= 20) {
      /* Ekstrak 4 sudut ekstrem: min(x+y), max(x-y), max(x+y), min(x-y) */
      let minSum = Infinity, maxSum = -Infinity, maxDiff = -Infinity, minDiff = Infinity;
      let pKA = { x: 0, y: 0 }, pKNA = { x: sw - 1, y: 0 }, pKB = { x: sw - 1, y: sh - 1 }, pKRB = { x: 0, y: sh - 1 };
      for (let k = 0; k < bestPts.length; k++) {
        const idx = bestPts[k];
        const y = (idx / sw) | 0;
        const x = idx - y * sw;
        const sm = x + y;
        const df = x - y;
        if (sm < minSum) { minSum = sm; pKA = { x, y }; }
        if (sm > maxSum) { maxSum = sm; pKB = { x, y }; }
        if (df > maxDiff) { maxDiff = df; pKNA = { x, y }; }
        if (df < minDiff) { minDiff = df; pKRB = { x, y }; }
      }
      const quad = urutkanSudut([
        { x: pKA.x / (sw - 1), y: pKA.y / (sh - 1) },
        { x: pKNA.x / (sw - 1), y: pKNA.y / (sh - 1) },
        { x: pKB.x / (sw - 1), y: pKB.y / (sh - 1) },
        { x: pKRB.x / (sw - 1), y: pKRB.y / (sh - 1) },
      ]);
      if (quadValid(quad)) {
        const areaQuad = luasQuad(quad);
        const rasioIsi = (bestSize / n) / Math.max(0.01, areaQuad);
        /* Kertas sungguhan mengisi >= 68% bounding quad-nya */
        if (rasioIsi > 0.65 && rasioIsi < 1.15) {
          /* Cek apakah tepi hanya menempel batas layar penuh */
          const menempelSemua = quad.every(p => p.x < 0.015 || p.x > 0.985 || p.y < 0.015 || p.y > 0.985);
          const skor = jepit(rasioIsi * 0.65 + (menempelSemua ? 0.0 : 0.3), 0, 1);
          if (skor > skorTerbaik) {
            skorTerbaik = skor;
            kandidat = quad;
          }
        }
      }
    }
  }

  /* Metode B (cadangan): Gradien Sobel kuat untuk kasus kertas & meja kecerahan hampir sama */
  if (!kandidat || skorTerbaik < 0.55) {
    const tepi = new Float32Array(n);
    let maxG = 0;
    for (let y = 1; y < sh - 1; y++) {
      for (let x = 1; x < sw - 1; x++) {
        const i = y * sw + x;
        const gx = -halus[i - sw - 1] + halus[i - sw + 1] - 2 * halus[i - 1] + 2 * halus[i + 1] - halus[i + sw - 1] + halus[i + sw + 1];
        const gy = -halus[i - sw - 1] - 2 * halus[i - sw] - halus[i - sw + 1] + halus[i + sw - 1] + 2 * halus[i + sw] + halus[i + sw + 1];
        const m = Math.abs(gx) + Math.abs(gy);
        tepi[i] = m;
        if (m > maxG) maxG = m;
      }
    }
    const amb = Math.max(70, maxG * 0.32);
    let minSum = Infinity, maxSum = -Infinity, maxDiff = -Infinity, minDiff = Infinity;
    let pKA = null, pKNA = null, pKB = null, pKRB = null, cntE = 0;
    for (let y = 2; y < sh - 2; y++) {
      for (let x = 2; x < sw - 2; x++) {
        if (tepi[y * sw + x] < amb) continue;
        cntE++;
        const sm = x + y, df = x - y;
        if (sm < minSum) { minSum = sm; pKA = { x, y }; }
        if (sm > maxSum) { maxSum = sm; pKB = { x, y }; }
        if (df > maxDiff) { maxDiff = df; pKNA = { x, y }; }
        if (df < minDiff) { minDiff = df; pKRB = { x, y }; }
      }
    }
    if (cntE >= 30 && pKA && pKNA && pKB && pKRB) {
      const quad = urutkanSudut([
        { x: pKA.x / (sw - 1), y: pKA.y / (sh - 1) },
        { x: pKNA.x / (sw - 1), y: pKNA.y / (sh - 1) },
        { x: pKB.x / (sw - 1), y: pKB.y / (sh - 1) },
        { x: pKRB.x / (sw - 1), y: pKRB.y / (sh - 1) },
      ]);
      if (quadValid(quad) && luasQuad(quad) >= 0.14 && luasQuad(quad) <= 0.94) {
        if (!kandidat || skorTerbaik < 0.45) {
          kandidat = quad;
          skorTerbaik = 0.52;
        }
      }
    }
  }

  if (kandidat) {
    return {
      sudut: kandidat.map(p => ({ x: jepit(p.x, 0, 1), y: jepit(p.y, 0, 1) })),
      terdeteksi: true,
      keyakinan: Math.round(skorTerbaik * 100) / 100,
      luas: Math.round(luasQuad(kandidat) * 1000) / 1000,
    };
  }

  return { sudut: quadDefault(0.06), terdeteksi: false, keyakinan: 0, luas: 0.774 };
}

/* Pelacak stabilitas sudut untuk Auto-Shutter (~1 detik stabil + tajam) */
export function buatPelacakStabilitas({ toleransi = 0.032, durasiMs = 950, minKeyakinan = 0.5 } = {}) {
  let jangkar = null;
  let mulaiStabil = 0;

  return {
    perbarui(deteksi, kualitas, sekarang = Date.now()) {
      if (!deteksi?.terdeteksi || (deteksi.keyakinan || 0) < minKeyakinan) {
        jangkar = null; mulaiStabil = 0;
        return { stabil: false, progres: 0, siapJepret: false };
      }
      if (kualitas && (kualitas.status === 'blur' || kualitas.status === 'gelap')) {
        jangkar = deteksi.sudut; mulaiStabil = sekarang;
        return { stabil: false, progres: 0, siapJepret: false };
      }
      if (!jangkar) {
        jangkar = deteksi.sudut;
        mulaiStabil = sekarang;
        return { stabil: false, progres: 0.05, siapJepret: false };
      }
      let maksGerak = 0;
      for (let i = 0; i < 4; i++) {
        const dx = deteksi.sudut[i].x - jangkar[i].x;
        const dy = deteksi.sudut[i].y - jangkar[i].y;
        maksGerak = Math.max(maksGerak, Math.hypot(dx, dy));
      }
      if (maksGerak > toleransi) {
        jangkar = deteksi.sudut;
        mulaiStabil = sekarang;
        return { stabil: false, progres: 0.05, siapJepret: false };
      }
      const lama = Math.max(0, sekarang - mulaiStabil);
      const progres = jepit(lama / durasiMs, 0, 1);
      return { stabil: true, progres, siapJepret: progres >= 1 };
    },
    reset() { jangkar = null; mulaiStabil = 0; },
  };
}

/* ── Eliminasi Gauss 8×8 dengan partial pivoting untuk solusi homografi ── */
function selesaikanLinear(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    }
    if (Math.abs(M[pivot][col]) < 1e-10) throw new Error('Homografi singular — sudut tidak valid.');
    if (pivot !== col) { const tmp = M[col]; M[col] = M[pivot]; M[pivot] = tmp; }
    const div = M[col][col];
    for (let c = col; c <= n; c++) M[col][c] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = M[r][col];
      for (let c = col; c <= n; c++) M[r][c] -= f * M[col][c];
    }
  }
  return M.map(row => row[n]);
}

/* Hitung matriks homografi 3×3 (9 angka, H[8]=1) yang memetakan 4 titik src -> 4 titik dst */
export function hitungMatriksHomografi(src, dst) {
  const A = [];
  const b = [];
  for (let i = 0; i < 4; i++) {
    const sx = src[i].x, sy = src[i].y;
    const dx = dst[i].x, dy = dst[i].y;
    A.push([sx, sy, 1, 0, 0, 0, -dx * sx, -dx * sy]);
    b.push(dx);
    A.push([0, 0, 0, sx, sy, 1, -dy * sx, -dy * sy]);
    b.push(dy);
  }
  const h = selesaikanLinear(A, b);
  return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
}

export function terapkanHomografi(H, x, y) {
  const d = H[6] * x + H[7] * y + H[8];
  return {
    x: (H[0] * x + H[1] * y + H[2]) / d,
    y: (H[3] * x + H[4] * y + H[5]) / d,
  };
}

/* Hitung dimensi output alami dokumen (dalam piksel) dari 4 sudut ternormalisasi */
export function hitungDimensiHasil(sudut, srcW, srcH, maksSisi = 2000) {
  const p = urutkanSudut(sudut).map(pt => ({ x: pt.x * srcW, y: pt.y * srcH }));
  const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
  const wAtas = dist(p[0], p[1]);
  const wBawah = dist(p[3], p[2]);
  const hKiri = dist(p[0], p[3]);
  const hKanan = dist(p[1], p[2]);
  let w = Math.max(16, Math.round(Math.max(wAtas, wBawah)));
  let h = Math.max(16, Math.round(Math.max(hKiri, hKanan)));
  const sisi = Math.max(w, h);
  if (sisi > maksSisi) {
    const f = maksSisi / sisi;
    w = Math.max(16, Math.round(w * f));
    h = Math.max(16, Math.round(h * f));
  }
  return { w, h };
}

/* Transformasi perspektif penuh (RGBA -> RGBA baru) menggunakan inverse homografi + bilinear sampling */
export function koreksiPerspektif(srcRgba, srcW, srcH, sudutNorm, dstW = 0, dstH = 0) {
  const ord = urutkanSudut(sudutNorm);
  const dim = (dstW > 0 && dstH > 0) ? { w: dstW, h: dstH } : hitungDimensiHasil(ord, srcW, srcH);
  const W = dim.w, H = dim.h;

  const srcPts = ord.map(p => ({ x: p.x * (srcW - 1), y: p.y * (srcH - 1) }));
  const dstPts = [
    { x: 0, y: 0 },
    { x: W - 1, y: 0 },
    { x: W - 1, y: H - 1 },
    { x: 0, y: H - 1 },
  ];
  /* Petakan piksel tujuan -> sumber (inverse mapping agar tidak ada lubang piksel) */
  const Hinv = hitungMatriksHomografi(dstPts, srcPts);
  const out = new Uint8ClampedArray(W * H * 4);

  const h0 = Hinv[0], h1 = Hinv[1], h2 = Hinv[2];
  const h3 = Hinv[3], h4 = Hinv[4], h5 = Hinv[5];
  const h6 = Hinv[6], h7 = Hinv[7], h8 = Hinv[8];
  const maxX = srcW - 1, maxY = srcH - 1;

  for (let y = 0; y < H; y++) {
    const yOff = y * W * 4;
    for (let x = 0; x < W; x++) {
      const denom = h6 * x + h7 * y + h8;
      const sx = jepit((h0 * x + h1 * y + h2) / denom, 0, maxX);
      const sy = jepit((h3 * x + h4 * y + h5) / denom, 0, maxY);
      const x0 = Math.floor(sx), y0 = Math.floor(sy);
      const x1 = Math.min(maxX, x0 + 1), y1 = Math.min(maxY, y0 + 1);
      const fx = sx - x0, fy = sy - y0;
      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;
      const i00 = (y0 * srcW + x0) * 4;
      const i10 = (y0 * srcW + x1) * 4;
      const i01 = (y1 * srcW + x0) * 4;
      const i11 = (y1 * srcW + x1) * 4;
      const o = yOff + x * 4;
      out[o] = srcRgba[i00] * w00 + srcRgba[i10] * w10 + srcRgba[i01] * w01 + srcRgba[i11] * w11;
      out[o + 1] = srcRgba[i00 + 1] * w00 + srcRgba[i10 + 1] * w10 + srcRgba[i01 + 1] * w01 + srcRgba[i11 + 1] * w11;
      out[o + 2] = srcRgba[i00 + 2] * w00 + srcRgba[i10 + 2] * w10 + srcRgba[i01 + 2] * w01 + srcRgba[i11 + 2] * w11;
      out[o + 3] = 255;
    }
  }
  return { data: out, w: W, h: H };
}

/* Deteksi apakah halaman hampir kosong (putih polos / tanpa teks bermakna) */
export function deteksiHalamanKosong(rgba, w, h) {
  if (!rgba || w < 8 || h < 8) return { kosong: true, rasioTinta: 0, deviasi: 0 };
  const n = w * h;
  const g = keGrayscale(rgba, w, h);
  let sum = 0, sum2 = 0, gelap = 0;
  for (let i = 0; i < n; i++) {
    const v = g[i];
    sum += v;
    sum2 += v * v;
    if (v < 195) gelap++;
  }
  const mean = sum / n;
  const deviasi = Math.sqrt(Math.max(0, sum2 / n - mean * mean));
  const rasioTinta = gelap / n;
  return {
    kosong: rasioTinta < 0.008 && deviasi < 14,
    rasioTinta: Math.round(rasioTinta * 10000) / 10000,
    deviasi: Math.round(deviasi * 10) / 10,
  };
}
