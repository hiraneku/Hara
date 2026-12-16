/**
 * Mesin Partikel Atmosfer & Nuansa Waktu Beranda (Ultra-Ringan ~30fps)
 * - 1 kanvas tunggal di belakang konten Hero (.bh-hero-bg)
 * - DPR dibatasi <= 1.5, partikel sedikit (16–28), auto-pause saat hidden / keluar Beranda / mode hemat
 */

export const MODE_PARTIKEL = Object.freeze(['mati', 'auto', 'kunang', 'hujan', 'sakura', 'bintang']);

/**
 * Tentukan fase waktu nyata:
 * - pagi  : 05:00 – 10:59
 * - siang : 11:00 – 15:59
 * - senja : 16:00 – 18:59
 * - malam : 19:00 – 04:59
 */
export function faseWaktuSekarang(d = new Date()) {
  const j = d.getHours();
  if (j >= 5 && j < 11) return 'pagi';
  if (j >= 11 && j < 16) return 'siang';
  if (j >= 16 && j < 19) return 'senja';
  return 'malam';
}

/**
 * Resolve mode partikel aktual (menangani 'auto' berdasarkan cuaca & jam).
 * @param {string} mode 'mati' | 'auto' | 'kunang' | 'hujan' | 'sakura' | 'bintang'
 * @param {{ cuacaIkon?: string, jam?: number, hemat?: boolean }} ctx
 */
export function tentukanPartikelEfektif(mode, ctx = {}) {
  if (ctx.hemat) return 'mati';
  if (!MODE_PARTIKEL.includes(mode) || mode === 'mati') return 'mati';
  if (mode !== 'auto') return mode;

  const ikon = String(ctx.cuacaIkon || '').toLowerCase();
  if (ikon === 'rain' || ikon === 'storm' || ikon === 'drizzle') return 'hujan';
  const jam = typeof ctx.jam === 'number' ? ctx.jam : new Date().getHours();
  if (jam >= 19 || jam < 5) return 'bintang';
  if (jam >= 16 && jam < 19) return 'kunang';
  return 'kunang';
}

function kurangGerakSistem() {
  try {
    return typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

let rafId = 0;
let modeAktif = 'mati';
let aksenRgbAktif = '169, 207, 166';
let partikel = [];
let kanvasEl = null;
let lebar = 0;
let tinggi = 0;
let waktuTerakhir = 0;
let visListenerTerpasang = false;

function buatPartikel(jenis, w, h) {
  const rand = (a, b) => a + Math.random() * (b - a);
  const daftar = [];
  if (jenis === 'hujan') {
    for (let i = 0; i < 26; i++) {
      daftar.push({
        x: rand(0, w),
        y: rand(0, h),
        len: rand(12, 24),
        vx: rand(-0.6, -0.25),
        vy: rand(5.2, 8.4),
        op: rand(0.18, 0.42),
      });
    }
  } else if (jenis === 'sakura') {
    for (let i = 0; i < 16; i++) {
      daftar.push({
        x: rand(0, w),
        y: rand(0, h),
        r: rand(2.6, 5.2),
        vx: rand(-0.35, 0.25),
        vy: rand(0.35, 0.8),
        fase: rand(0, Math.PI * 2),
        rot: rand(0, Math.PI * 2),
        vrot: rand(-0.025, 0.025),
        op: rand(0.28, 0.62),
      });
    }
  } else if (jenis === 'bintang') {
    for (let i = 0; i < 24; i++) {
      daftar.push({
        x: rand(0, w),
        y: rand(0, h * 0.78),
        r: rand(0.8, 2.0),
        fase: rand(0, Math.PI * 2),
        kecepatan: rand(0.015, 0.045),
        op: rand(0.22, 0.72),
      });
    }
  } else if (jenis === 'kunang') {
    for (let i = 0; i < 18; i++) {
      daftar.push({
        x: rand(0, w),
        y: rand(0, h),
        r: rand(1.4, 3.0),
        vx: rand(-0.18, 0.18),
        vy: rand(-0.32, -0.08),
        fase: rand(0, Math.PI * 2),
        kecepatan: rand(0.02, 0.05),
        op: rand(0.22, 0.65),
      });
    }
  }
  return daftar;
}

function ukurKanvas(cv) {
  const parent = cv.parentElement;
  const w = Math.max(1, Math.round(parent?.clientWidth || 360));
  const h = Math.max(1, Math.round(parent?.clientHeight || 280));
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  if (w !== lebar || h !== tinggi || cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    lebar = w;
    tinggi = h;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    const ctx = cv.getContext?.('2d');
    if (ctx && typeof ctx.setTransform === 'function') ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  return { w: lebar, h: tinggi };
}

function gambarFrame(ts) {
  rafId = 0;
  if (!kanvasEl || !kanvasEl.isConnected || modeAktif === 'mati') return;
  if (typeof document !== 'undefined' && document.hidden) return;

  // Batasi pekerjaan canvas juga pada layar 90/120 Hz.
  if (ts - waktuTerakhir < (maksimal ? 16 : 32)) {
    rafId = requestAnimationFrame(gambarFrame);
    return;
  }
  const langkah = waktuTerakhir ? Math.min(2, (ts - waktuTerakhir) * 0.03) : 1;
  waktuTerakhir = ts;

  const ctx = kanvasEl.getContext?.('2d');
  if (!ctx) return;
  const { w, h } = ukurKanvas(kanvasEl);
  ctx.clearRect(0, 0, w, h);

  if (modeAktif === 'hujan') {
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.1;
    for (const p of partikel) {
      p.x += (p.vx) * langkah;
      p.y += (p.vy) * langkah;
      if (p.y > h + 20) { p.y = -20; p.x = Math.random() * (w + 40); }
      if (p.x < -20) p.x = w + 10;
      ctx.strokeStyle = `rgba(215, 232, 248, ${p.op.toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + p.vx * 2.6, p.y + p.len);
      ctx.stroke();
    }
  } else if (modeAktif === 'sakura') {
    for (const p of partikel) {
      p.fase += (0.035) * langkah;
      p.rot += (p.vrot) * langkah;
      p.x += (p.vx + Math.sin(p.fase) * 0.42) * langkah;
      p.y += (p.vy) * langkah;
      if (p.y > h + 12) { p.y = -10; p.x = Math.random() * w; }
      if (p.x < -12) p.x = w + 10;
      if (p.x > w + 12) p.x = -10;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = `rgba(255, 204, 218, ${p.op.toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.r, p.r * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (modeAktif === 'bintang') {
    for (const p of partikel) {
      p.fase += (p.kecepatan) * langkah;
      const a = p.op * (0.35 + 0.65 * Math.abs(Math.sin(p.fase)));
      ctx.fillStyle = `rgba(246, 248, 255, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (modeAktif === 'kunang') {
    for (const p of partikel) {
      p.fase += (p.kecepatan) * langkah;
      p.x += (p.vx + Math.sin(p.fase) * 0.24) * langkah;
      p.y += (p.vy) * langkah;
      if (p.y < -12) { p.y = h + 10; p.x = Math.random() * w; }
      if (p.x < -12) p.x = w + 10;
      if (p.x > w + 12) p.x = -10;
      const a = p.op * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(p.fase)));
      ctx.fillStyle = `rgba(${aksenRgbAktif}, ${(a * 0.32).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 250, 232, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  rafId = requestAnimationFrame(gambarFrame);
}

function pasangVisListener() {
  if (visListenerTerpasang || typeof document === 'undefined') return;
  visListenerTerpasang = true;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    } else if (modeAktif !== 'mati' && kanvasEl && kanvasEl.isConnected && !rafId) {
      waktuTerakhir = 0;
      rafId = requestAnimationFrame(gambarFrame);
    }
  });
}

export function hentikanAtmosfer() {
  if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  modeAktif = 'mati';
  partikel = [];
  if (kanvasEl) {
    const ctx = kanvasEl.getContext?.('2d');
    if (ctx) ctx.clearRect(0, 0, kanvasEl.width, kanvasEl.height);
    kanvasEl.hidden = true;
  }
}

let maksimal = false;
export function sinkronAtmosfer(kanvas, mode, { cuacaIkon = '', aksenRgb = '169, 207, 166', hemat = false } = {}) {
  maksimal = !!kanvas?.closest?.('.bh-gerak-maksimal');
  kanvasEl = kanvas || null;
  if (!kanvasEl) { hentikanAtmosfer(); return 'mati'; }

  const efektif = kurangGerakSistem()
    ? 'mati'
    : tentukanPartikelEfektif(mode, { cuacaIkon, hemat });

  aksenRgbAktif = aksenRgb || '169, 207, 166';
  kanvasEl.dataset.partikel = efektif;

  if (efektif === 'mati') {
    hentikanAtmosfer();
    return 'mati';
  }

  kanvasEl.hidden = false;
  const { w, h } = ukurKanvas(kanvasEl);
  if (efektif !== modeAktif || partikel.length === 0) {
    modeAktif = efektif;
    partikel = buatPartikel(efektif, w, h);
  }
  pasangVisListener();

  if (!rafId && typeof requestAnimationFrame === 'function') {
    waktuTerakhir = 0;
    rafId = requestAnimationFrame(gambarFrame);
  }
  return efektif;
}
