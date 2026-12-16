/* ══ Mesin Kamera, Deteksi Real-Time, Auto-Shutter & Render Halaman Document Scanner ══ */

import {
  deteksiBatasDokumen,
  evaluasiKualitasFrame,
  buatPelacakStabilitas,
  koreksiPerspektif,
  deteksiHalamanKosong,
} from './geometri.js?v=20261216011832';
import {
  terapkanFilterDokumen,
  terapkanRedaksiBuffer,
  gambarWatermarkKanvas,
  gambarTandaTanganKanvas,
} from './filter.js?v=20261216011832';

/* Muat gambar (File/Blob/dataUrl) ke HTMLImageElement */
export async function muatGambarKeEl(sumber) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    let urlBuat = '';
    img.onload = () => {
      if (urlBuat) try { URL.revokeObjectURL(urlBuat); } catch { /* ok */ }
      resolve(img);
    };
    img.onerror = () => {
      if (urlBuat) try { URL.revokeObjectURL(urlBuat); } catch { /* ok */ }
      reject(new Error('Gagal membaca berkas gambar.'));
    };
    if (typeof sumber === 'string') {
      img.src = sumber;
    } else {
      urlBuat = URL.createObjectURL(sumber);
      img.src = urlBuat;
    }
  });
}

/* Kecilkan gambar terlalu besar (maks sisi 2200px) agar hemat RAM di WebView Android */
export function konversiImgKeDataUrl(img, maksSisi = 2000, kualitas = 0.88) {
  const nw = img.naturalWidth || img.width || 1;
  const nh = img.naturalHeight || img.height || 1;
  const sk = Math.min(1, maksSisi / Math.max(nw, nh));
  const w = Math.max(1, Math.round(nw * sk));
  const h = Math.max(1, Math.round(nh * sk));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return { dataUrl: c.toDataURL('image/jpeg', kualitas), w, h, canvas: c };
}

export async function dataUrlKeJpegBytes(dataUrl) {
  const idx = String(dataUrl).indexOf(',');
  const b64 = idx >= 0 ? dataUrl.slice(idx + 1) : '';
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/* Deteksi opsional QR code di dalam gambar dokumen (lazy import modul QR Hara) */
export async function cekQrPadaKanvas(canvas) {
  try {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return '';
    const sk = Math.min(1, 900 / Math.max(canvas.width, canvas.height));
    const sw = Math.max(16, Math.round(canvas.width * sk));
    const sh = Math.max(16, Math.round(canvas.height * sk));
    const tmp = document.createElement('canvas');
    tmp.width = sw; tmp.height = sh;
    tmp.getContext('2d').drawImage(canvas, 0, 0, sw, sh);
    if (typeof BarcodeDetector !== 'undefined') {
      try {
        const det = new BarcodeDetector({ formats: ['qr_code'] });
        const list = await det.detect(tmp);
        if (list?.[0]?.rawValue) return String(list[0].rawValue);
      } catch { /* jatuh ke jsQR */ }
    }
    if (typeof window !== 'undefined' && !window.jsQR) {
      await new Promise(res => {
        const s = document.createElement('script');
        s.src = './vendor/jsqr/jsQR.js';
        s.onload = res; s.onerror = res;
        document.head.appendChild(s);
      });
    }
    if (typeof window !== 'undefined' && typeof window.jsQR === 'function') {
      const id = tmp.getContext('2d').getImageData(0, 0, sw, sh);
      const hit = window.jsQR(id.data, sw, sh, { inversionAttempts: 'dontInvert' });
      if (hit?.data) return String(hit.data);
    }
  } catch { /* tidak kritis */ }
  return '';
}

/* Putar kanvas kelipatan 90 derajat */
export function putarKanvas(src, derajat = 0) {
  const norm = ((Math.round(derajat / 90) * 90) % 360 + 360) % 360;
  if (norm === 0) return src;
  const swap = norm === 90 || norm === 270;
  const c = document.createElement('canvas');
  c.width = swap ? src.height : src.width;
  c.height = swap ? src.width : src.height;
  const ctx = c.getContext('2d');
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate((norm * Math.PI) / 180);
  ctx.drawImage(src, -src.width / 2, -src.height / 2);
  return c;
}

/* Pipeline lengkap satu halaman: crop perspektif -> rotasi -> filter -> redaksi burn-in -> watermark -> tanda tangan */
export async function prosesHalamanPenuh(asliDataUrl, opsi = {}, { skalaEkspor = 1, kualitasJpeg = 0.86, ttdDataUrl = '' } = {}) {
  const img = await muatGambarKeEl(asliDataUrl);
  const nw = img.naturalWidth || img.width;
  const nh = img.naturalHeight || img.height;
  const srcC = document.createElement('canvas');
  srcC.width = nw; srcC.height = nh;
  const sctx = srcC.getContext('2d', { willReadFrequently: true });
  sctx.fillStyle = '#fff';
  sctx.fillRect(0, 0, nw, nh);
  sctx.drawImage(img, 0, 0);
  const srcId = sctx.getImageData(0, 0, nw, nh);

  const maksSisi = Math.max(320, Math.round(1800 * Math.min(1, skalaEkspor)));
  let warped;
  if (Array.isArray(opsi.sudut) && opsi.sudut.length === 4) {
    warped = koreksiPerspektif(srcId.data, nw, nh, opsi.sudut);
    /* Skalakan bila terlalu besar */
    if (Math.max(warped.w, warped.h) > maksSisi) {
      const f = maksSisi / Math.max(warped.w, warped.h);
      const cw = Math.max(16, Math.round(warped.w * f));
      const ch = Math.max(16, Math.round(warped.h * f));
      warped = koreksiPerspektif(srcId.data, nw, nh, opsi.sudut, cw, ch);
    }
  } else {
    warped = { data: new Uint8ClampedArray(srcId.data), w: nw, h: nh };
  }

  let rgba = terapkanFilterDokumen(warped.data, warped.w, warped.h, opsi.filter || 'magic');
  const kosongInfo = deteksiHalamanKosong(rgba, warped.w, warped.h);

  /* Buat kanvas sementara dari hasil crop + filter lalu putar 90° jika diminta */
  let c = document.createElement('canvas');
  c.width = warped.w;
  c.height = warped.h;
  const idOut = new ImageData(rgba, warped.w, warped.h);
  c.getContext('2d').putImageData(idOut, 0, 0);

  if (opsi.rotasi) c = putarKanvas(c, opsi.rotasi);

  const ctx = c.getContext('2d', { willReadFrequently: true });
  /* Redaksi burn-in (permanen pada piksel!) */
  if (Array.isArray(opsi.redaksi) && opsi.redaksi.length) {
    const rd = ctx.getImageData(0, 0, c.width, c.height);
    const burned = terapkanRedaksiBuffer(rd.data, c.width, c.height, opsi.redaksi);
    ctx.putImageData(new ImageData(burned, c.width, c.height), 0, 0);
  }
  /* Watermark diagonal */
  if (opsi.wm?.aktif) gambarWatermarkKanvas(ctx, c.width, c.height, opsi.wm);
  /* Tanda tangan */
  if (ttdDataUrl) {
    try {
      const tImg = await muatGambarKeEl(ttdDataUrl);
      gambarTandaTanganKanvas(ctx, c.width, c.height, tImg, opsi.ttdPos || {});
    } catch { /* abaikan bila tanda tangan tak terbaca */ }
  }

  const hasilDataUrl = c.toDataURL('image/jpeg', kualitasJpeg);
  /* Thumbnail ringan untuk strip multi-halaman & kartu arsip */
  const tSk = Math.min(1, 280 / Math.max(c.width, c.height));
  const tc = document.createElement('canvas');
  tc.width = Math.max(16, Math.round(c.width * tSk));
  tc.height = Math.max(16, Math.round(c.height * tSk));
  tc.getContext('2d').drawImage(c, 0, 0, tc.width, tc.height);
  const thumbDataUrl = tc.toDataURL('image/jpeg', 0.72);

  return {
    canvas: c,
    w: c.width,
    h: c.height,
    hasilDataUrl,
    thumbDataUrl,
    kosong: kosongInfo.kosong,
  };
}

/* Kontroler live kamera Document Scanner (anti-flicker pasangVideo + deteksi tepi + Auto-Shutter) */
export function buatKontrolerKameraDokumen({ videoEl, onDeteksi, onAutoJepret, autoShutter = false } = {}) {
  let stream = null;
  let track = null;
  let aktif = false;
  let facing = 'environment';
  let torchOn = false;
  let timer = null;
  let modeAuto = Boolean(autoShutter);
  let lastAuto = 0;
  const pelacak = buatPelacakStabilitas({ durasiMs: 950, toleransi: 0.032 });
  const cLoop = typeof document !== 'undefined' ? document.createElement('canvas') : null;

  async function mulai() {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Kamera tidak tersedia di perangkat ini — gunakan tombol Kamera Sistem atau Galeri.');
    }
    hentikan();
    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: facing },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
      audio: false,
    });
    track = stream.getVideoTracks()[0] || null;
    aktif = true;
    pasangVideo(videoEl);
    jalankanLoop();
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

  function jalankanLoop() {
    clearInterval(timer);
    if (!cLoop) return;
    timer = setInterval(() => {
      if (!aktif || !videoEl || videoEl.readyState < 2 || !videoEl.videoWidth) return;
      const vw = videoEl.videoWidth, vh = videoEl.videoHeight;
      const sk = Math.min(1, 240 / Math.max(vw, vh));
      const sw = Math.max(24, Math.round(vw * sk));
      const sh = Math.max(24, Math.round(vh * sk));
      cLoop.width = sw; cLoop.height = sh;
      const ctx = cLoop.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(videoEl, 0, 0, sw, sh);
      const id = ctx.getImageData(0, 0, sw, sh);
      const deteksi = deteksiBatasDokumen(id.data, sw, sh);
      const kualitas = evaluasiKualitasFrame(id.data, sw, sh);
      const st = modeAuto ? pelacak.perbarui(deteksi, kualitas) : { stabil: false, progres: 0, siapJepret: false };
      onDeteksi?.({ deteksi, kualitas, stabilitas: st });
      if (modeAuto && st.siapJepret && Date.now() - lastAuto > 2200) {
        lastAuto = Date.now();
        pelacak.reset();
        onAutoJepret?.(deteksi);
      }
    }, 160);
  }

  function jepretFrame() {
    if (!aktif || !videoEl || !videoEl.videoWidth) return null;
    const c = document.createElement('canvas');
    c.width = videoEl.videoWidth;
    c.height = videoEl.videoHeight;
    c.getContext('2d').drawImage(videoEl, 0, 0, c.width, c.height);
    return {
      dataUrl: c.toDataURL('image/jpeg', 0.92),
      w: c.width,
      h: c.height,
      canvas: c,
    };
  }

  async function toggleTorch() {
    if (!track?.applyConstraints) return false;
    try {
      torchOn = !torchOn;
      await track.applyConstraints({ advanced: [{ torch: torchOn }] });
      return torchOn;
    } catch {
      torchOn = false;
      return false;
    }
  }

  async function balikKamera() {
    facing = facing === 'environment' ? 'user' : 'environment';
    await mulai();
    return facing;
  }

  function setAutoShutter(on) {
    modeAuto = Boolean(on);
    pelacak.reset();
  }

  function hentikan() {
    clearInterval(timer);
    timer = null;
    aktif = false;
    torchOn = false;
    pelacak.reset();
    if (stream) {
      for (const t of stream.getTracks()) { try { t.stop(); } catch { /* ok */ } }
      stream = null;
    }
    track = null;
    if (videoEl) { try { videoEl.srcObject = null; } catch { /* ok */ } }
  }

  return {
    mulai,
    hentikan,
    pasangVideo,
    jepretFrame,
    toggleTorch,
    balikKamera,
    setAutoShutter,
    sedangAktif: () => aktif,
    statusTorch: () => torchOn,
  };
}
