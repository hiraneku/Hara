/* QR & Barcode Toolkit — Scanner Terpadu (Kamera Live + Galeri Gambar + Batch Scan).
   Strategi offline-first berlapis:
   1. Accelerator native `BarcodeDetector` bila tersedia di browser/WebView (mendukung QR + banyak 1D/2D).
   2. Fallback 100% offline pure-JS: `jsQR` (lazy-load `./vendor/jsqr/jsQR.js`) untuk QR
      + `decodeBarcode1DDariImageData` untuk EAN-13, EAN-8, UPC-A, Code-128, Code-39, ITF. */

import { decodeBarcode1DDariImageData } from './barcode-scan.js?v=20261216024527';

const FORMAT_NATIVE = [
  'qr_code', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39',
  'code_93', 'itf', 'codabar', 'data_matrix', 'pdf417', 'aztec',
];

let jsQrPromise = null;
let nativeDetector = null;
let nativeSudahDicek = false;

function normalisasiFormat(fmt = 'qr_code') {
  const f = String(fmt || 'QR_CODE').toUpperCase().replace(/-/g, '_');
  const peta = {
    QR_CODE: 'QR_CODE', EAN_13: 'EAN_13', EAN_8: 'EAN_8',
    UPC_A: 'UPC_A', UPC_E: 'UPC_E', CODE_128: 'CODE_128',
    CODE_39: 'CODE_39', CODE_93: 'CODE_93', ITF: 'ITF',
    ITF_14: 'ITF_14', CODABAR: 'CODABAR', DATA_MATRIX: 'DATA_MATRIX',
    PDF417: 'PDF417', PDF_417: 'PDF417', AZTEC: 'AZTEC',
  };
  return peta[f] || f;
}

/* Muat lazy jsQR UMD lokal hanya saat scanner benar-benar dibuka (0 beban di startup Hara!) */
export async function muatJsQr() {
  if (typeof globalThis.jsQR === 'function') return globalThis.jsQR;
  if (typeof document === 'undefined') return null;
  if (jsQrPromise) return jsQrPromise;
  jsQrPromise = new Promise(resolve => {
    const skrip = document.createElement('script');
    skrip.src = './vendor/jsqr/jsQR.js?v=20261215162703';
    skrip.async = true;
    skrip.onload = () => resolve(typeof globalThis.jsQR === 'function' ? globalThis.jsQR : null);
    skrip.onerror = () => { jsQrPromise = null; resolve(null); };
    document.head.appendChild(skrip);
  });
  return jsQrPromise;
}

async function ambilDetectorNative() {
  if (nativeSudahDicek) return nativeDetector;
  nativeSudahDicek = true;
  if (typeof globalThis.BarcodeDetector === 'undefined') return null;
  try {
    const didukung = typeof globalThis.BarcodeDetector.getSupportedFormats === 'function'
      ? await globalThis.BarcodeDetector.getSupportedFormats()
      : FORMAT_NATIVE;
    const dipilih = FORMAT_NATIVE.filter(f => didukung.includes(f));
    if (!dipilih.length) return null;
    nativeDetector = new globalThis.BarcodeDetector({ formats: dipilih });
  } catch {
    nativeDetector = null;
  }
  return nativeDetector;
}

/* Umpan balik lembut (getar + bunyi beep Web Audio halus) saat berhasil scan */
export function bunyiDanGetarScan({ getar = true, suara = true } = {}) {
  try {
    if (getar && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(28);
    }
  } catch { /* abaikan */ }
  try {
    if (suara && typeof AudioContext !== 'undefined') {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(988, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1318, ctx.currentTime + 0.06);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
      setTimeout(() => { try { ctx.close(); } catch { /* ok */ } }, 200);
    }
  } catch { /* abaikan autoplay policy */ }
}

/* Decode QR/barcode langsung dari objek ImageData (juga dapat dipanggil unit test!) */
export function decodeDariImageData(imageData, { jsQrFn = null } = {}) {
  if (!imageData?.data || !imageData.width || !imageData.height) return null;
  const fnQr = jsQrFn || (typeof globalThis.jsQR === 'function' ? globalThis.jsQR : null);
  if (fnQr) {
    try {
      const qr = fnQr(imageData.data, imageData.width, imageData.height, { inversionAttempts: 'attemptBoth' });
      if (qr?.data) return { teks: qr.data, format: 'QR_CODE', mesin: 'jsQR' };
    } catch { /* lanjut ke 1D */ }
  }
  const b1 = decodeBarcode1DDariImageData(imageData);
  if (b1?.teks) return { teks: b1.teks, format: normalisasiFormat(b1.format), mesin: 'barcode1d-js' };
  return null;
}

/* Pindai satu sumber visual (Image, Canvas, Video, ImageBitmap) */
export async function pindaiSumberVisual(sumber, { kanvas = null } = {}) {
  /* 1. Jalur cepat native BarcodeDetector bila aktif */
  const det = await ambilDetectorNative();
  if (det) {
    try {
      const res = await det.detect(sumber);
      if (res?.length && res[0].rawValue) {
        return {
          teks: res[0].rawValue,
          format: normalisasiFormat(res[0].format),
          mesin: 'native',
        };
      }
    } catch { /* lanjut fallback offline pure-JS */ }
  }

  /* 2. Jalur universal offline pure-JS (jsQR + Barcode 1D) */
  const wAsli = sumber.videoWidth || sumber.naturalWidth || sumber.width || 0;
  const hAsli = sumber.videoHeight || sumber.naturalHeight || sumber.height || 0;
  if (!wAsli || !hAsli) return null;

  const maks = 960;
  const skala = Math.min(1, maks / Math.max(wAsli, hAsli));
  const w = Math.max(1, Math.round(wAsli * skala));
  const h = Math.max(1, Math.round(hAsli * skala));
  const c = kanvas || document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(sumber, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const jsQrFn = await muatJsQr();
  return decodeDariImageData(imgData, { jsQrFn });
}

/* Pindai File gambar dari galeri/berkas lokal */
export async function pindaiBerkasGambar(file) {
  if (!file) throw new Error('Pilih berkas gambar terlebih dahulu.');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((ok, gagal) => {
      img.onload = ok;
      img.onerror = () => gagal(new Error('Gambar tidak dapat dibaca.'));
      img.src = url;
    });
    /* Coba ukuran normal dulu */
    const hasil = await pindaiSumberVisual(img);
    if (hasil) return hasil;
    /* Coba rotasi 90° bila barcode miring vertikal */
    const c = document.createElement('canvas');
    const maks = 960;
    const sk = Math.min(1, maks / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || 1) * sk));
    const h = Math.max(1, Math.round((img.naturalHeight || 1) * sk));
    c.width = h;
    c.height = w;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.translate(h / 2, w / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    const jsQrFn = await muatJsQr();
    return decodeDariImageData(ctx.getImageData(0, 0, h, w), { jsQrFn });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/* Pengendali Live Camera Scanner (getUserMedia + torch + flip + batch cooldown!) */
export function buatKontrolerKamera({
  videoEl,
  onHasil,
  onStatus,
  cooldownMs = 1500,
} = {}) {
  let stream = null;
  let rafId = 0;
  let aktif = false;
  let sedangProses = false;
  let facingMode = 'environment';
  let torchAktif = false;
  let terakhirTeks = '';
  let terakhirWaktu = 0;
  let terakhirTick = 0;
  const kanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;

  function cekDukungTorch() {
    const tr = stream?.getVideoTracks?.()[0];
    if (!tr?.getCapabilities) return false;
    try { return Boolean(tr.getCapabilities().torch); } catch { return false; }
  }

  function hentikan() {
    aktif = false;
    torchAktif = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    if (stream) {
      stream.getTracks().forEach(t => { try { t.stop(); } catch { /* ok */ } });
      stream = null;
    }
    if (videoEl) videoEl.srcObject = null;
    onStatus?.({ aktif: false, torchDidukung: false, torchAktif: false, facingMode });
  }

  async function loop(ts) {
    if (!aktif) return;
    rafId = requestAnimationFrame(loop);
    if (sedangProses || ts - terakhirTick < 140) return;
    if (!videoEl || videoEl.readyState < 2) return;
    terakhirTick = ts;
    sedangProses = true;
    try {
      const hit = await pindaiSumberVisual(videoEl, { kanvas });
      if (hit?.teks && aktif) {
        const kini = Date.now();
        if (hit.teks === terakhirTeks && kini - terakhirWaktu < cooldownMs) return;
        terakhirTeks = hit.teks;
        terakhirWaktu = kini;
        onHasil?.(hit);
      }
    } finally {
      sedangProses = false;
    }
  }

  async function mulai(mode = facingMode) {
    hentikan();
    facingMode = mode;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      throw new Error('Kamera tidak tersedia di perangkat/browser ini. Gunakan pemindai gambar dari galeri.');
    }
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: { ideal: facingMode },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
    });
    if (videoEl) {
      videoEl.srcObject = stream;
      videoEl.setAttribute('playsinline', '');
      videoEl.muted = true;
      await videoEl.play();
    }
    aktif = true;
    onStatus?.({ aktif: true, torchDidukung: cekDukungTorch(), torchAktif: false, facingMode });
    rafId = requestAnimationFrame(loop);
  }

  async function toggleTorch() {
    const tr = stream?.getVideoTracks?.()[0];
    if (!tr?.applyConstraints || !cekDukungTorch()) return false;
    torchAktif = !torchAktif;
    await tr.applyConstraints({ advanced: [{ torch: torchAktif }] });
    onStatus?.({ aktif, torchDidukung: true, torchAktif, facingMode });
    return torchAktif;
  }

  async function balikKamera() {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    await mulai(next);
  }

  function pasangVideo(elBaru) {
    if (!elBaru) return;
    videoEl = elBaru;
    if (stream && aktif) {
      videoEl.srcObject = stream;
      videoEl.setAttribute('playsinline', '');
      videoEl.muted = true;
      videoEl.play?.().catch?.(() => {});
    }
  }

  return {
    mulai,
    hentikan,
    toggleTorch,
    balikKamera,
    pasangVideo,
    sedangAktif: () => aktif,
    resetCooldown: () => { terakhirTeks = ''; terakhirWaktu = 0; },
  };
}
