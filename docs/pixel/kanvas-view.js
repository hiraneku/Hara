/* Studio Piksel Hara — Viewport Kanvas Pro 60 FPS (Fase 1 + Fase 2):
   - Render nearest-neighbor tajam (Uint32Array → Offscreen Canvas → Viewport)
   - Pinch-zoom & pan 2 jari presisi + Scroll zoom ke posisi kursor + Space-pan
   - Pixel Grid adaptif + Sub-Grid 8×8/16×16 + Checkerboard transparansi
   - Semua alat gambar inti (Pensil Pixel-Perfect, Penghapus, Garis, Persegi, Elips,
     Poligon multi-titik, Ember Cat, Pipet, Pengganti Warna, Tangan) menghormati Alpha Lock & Selection Mask
   - Fase 2: Seleksi Kotak, Elips, Lasso, Magic Wand (Contiguous/Global), Marching Ants 60 FPS,
     Floating Selection (drag bebas, nudge 1px, salin/potong/tempel), & Transformasi Tajam (RotSprite)
   - Mode Kursor Presisi (Trackpad + Loupe 7×7 + Tombol Jempol Gambar) untuk HP
   - Mini Live Preview 1× / 2× / 4× real-time */

import {
  ambilCelAktif, ambilBufferReferensi, buatPatchDiff, buatSnapshotStruktur, resolveKunciCel,
  tulisKuas, titikGaris, filterPixelPerfect,
  titikPersegi, titikElips, titikPoligon, floodFill, gantiWarnaCel, komposisiFrame,
} from './mesin.js?v=20261215135429';
import {
  seleksiKotak, seleksiElips, seleksiLasso, seleksiMagicWand, seleksiSemua,
  gabungMask, inversiMask, hitungBboxMask, ekstrakTepiMask,
  salinFragmen, hapusAreaMask, tempelFragmen,
  geserBuffer, balikHorizontal, balikVertikal, putar90, rotSprite, skalaNearest,
} from './seleksi-transform.js?v=20261215135429';
import {
  hitungTitikSimetri, tulisKuasDither, gambarGradienDither,
  tulisKuasShading, tulisStamp,
  efekAutoOutline, efekDropShadow, efekColorSwap, efekHSB, efekInvert, efekDesaturate,
} from './artistik.js?v=20261215135429';
import { daftarFrameOnion, buatBufferOnionTint } from './animasi.js?v=20261215135429';
import { stempelTileKeBuffer, hapusTileDiBuffer } from './tilemap.js?v=20261215135429';
import {
  deteksiCleanUp, ubahBufferGrayscaleCek, ubahBufferSiluetCek,
} from './finishing.js?v=20261215135429';
import {
  hasilkanNormalMap, pratinjauCahayaNormal, NORMAL_8_ARAH,
} from './gamedev.js?v=20261215135429';
import {
  floodFillCerdas, titikBezierKuadrat, tulisKuasSpray, tulisKuasSmudge,
  hitungLazyMouse, titikBentukGeometri,
} from './alat-lanjut.js?v=20261215135429';
import { hitungShakeOffset } from './pro-animasi.js?v=20261215135429';
import { simulasiButaWarna } from './pro-pipeline.js?v=20261215135429';
import { terapkanCycleKeBuffer } from './motion-magic.js?v=20261215135429';
import { u32KeHex } from './warna.js?v=20261215135429';

const ALAT_SELEKSI = new Set(['sel-kotak', 'sel-elips', 'sel-lasso', 'sel-wand']);

export function buatKontrolKanvas({
  stageEl,
  canvasEl,
  previewEl,
  loupeEl,
  getProyek,
  getOpsi,
  riwayat,
  onStatus,
  onMutasi,
  onAmbilWarna,
  onSeleksiUbah,
  onGestureUndo,
  onGestureRedo,
}) {
  const ctx = canvasEl.getContext('2d', { alpha: false });
  const offCv = document.createElement('canvas');
  const offCtx = offCv.getContext('2d');
  let imgData = null;
  const offOnionCv = document.createElement('canvas');
  const offOnionCtx = offOnionCv.getContext('2d');
  let onionImgData = null;

  /* Transformasi viewport: layarX = panX + px * zoom */
  let zoom = 14;
  let panX = 0;
  let panY = 0;
  let dpr = Math.min(3, window.devicePixelRatio || 1);
  let viewW = 1, viewH = 1;

  /* Interaksi pointer & gesture */
  const pointers = new Map();
  let gesturePinch = null;
  let multiTap = null; // { mulaiMs, maksJari, awal: Map<id, {x,y}>, batal: boolean }
  let sedangGambar = false;
  let sedangPan = false;
  let panAwal = null;
  let spaceTahan = false;
  let altTahan = false;
  let shiftTahan = false;

  /* Status alat & pratinjau */
  let kursor = { x: -1, y: -1, valid: false };
  let kursorPresisi = { x: 8, y: 8 };
  let presisiTerakhir = null;
  let presisiTahanGambar = false;

  let snapshotSebelum = null;
  let jalurMentah = [];
  let bentukAwal = null;
  let titikPratinjau = [];
  let poligonVerteks = [];

  /* Fase 2: Seleksi, Marching Ants, Clipboard, & Floating Selection */
  let seleksiMask = null;      // Uint8Array(w*h) atau null
  let tepiSeleksi = [];       // Array segmen [x0,y0,x1,y1]
  let pratinjauSelMask = null;
  let lassoTitik = [];
  let floating = null;        // { frag, x, y, sebelumBuf }
  let sedangGeserFloat = false;
  let floatGeserAwal = null;
  let clipboardFrag = null;
  let pratinjauTransform = null; // { frag, x, y, sembunyiMask? }
  let antsPhase = 0;
  let antsTimer = null;

  /* Fase 3: Alat Artistik Pro (Shading stroke guard, Gradient preview, Stamp, Reference Image, Pinch guard) */
  let sudahDisentuhShading = null;
  let gradienAkhir = null;
  let stampAktif = null;
  let refImg = null;
  let abstainSetelahPinch = false;
  let versiRender = 0;
  let diagCache = null;
  let smudgeWarna = 0;
  let lazyPos = null;
  let bezierTitik = [];
  let normalCache = null;

  let rafId = 0;
  let skalaMini = 2;

  function daftarSimetri(p, o, x, y) {
    if (!o.simetri || o.simetri === 'off') return [[x, y]];
    const sx = Number.isFinite(o.simetriX) ? o.simetriX : p.lebar / 2;
    const sy = Number.isFinite(o.simetriY) ? o.simetriY : p.tinggi / 2;
    return hitungTitikSimetri(x, y, p.lebar, p.tinggi, {
      mode: o.simetri,
      sumbuX: sx,
      sumbuY: sy,
      segmenRadial: o.simetriSegmen || 6,
    });
  }

  function gambarTitikAlat(buf, p, o, layer, x, y, alat, sekunder) {
    const wrap = !!o.tiledMode;
    const pts = daftarSimetri(p, o, x, y);
    if (alat === 'dither') {
      const wA = warnaAktif(sekunder);
      const wB = sekunder ? o.warnaPrimer : (o.ditherTransparan ? 0 : o.warnaSekunder);
      for (const [px, py] of pts) {
        tulisKuasDither(buf, p.lebar, p.tinggi, px, py, wA, wB, {
          ukuran: o.ukuranKuas,
          bentuk: o.bentukKuas,
          pola: o.ditherPola || 'bayer4',
          densitas: (o.ditherDensitas ?? 50) / 100,
          alphaLock: layer.alphaLock,
          mask: seleksiMask,
          wrap,
        });
      }
      return;
    }
    if (alat === 'shading') {
      const mode = sekunder ? (o.shadingMode === 'lighten' ? 'darken' : 'lighten') : (o.shadingMode || 'darken');
      for (const [px, py] of pts) {
        tulisKuasShading(buf, p.lebar, p.tinggi, px, py, {
          ukuran: o.ukuranKuas,
          bentuk: o.bentukKuas,
          mode,
          kekuatan: (o.shadingKekuatan ?? 14) / 100,
          hueShift: o.shadingHueShift !== false,
          mask: seleksiMask,
          wrap,
          sudahDisentuh: sudahDisentuhShading,
        });
      }
      return;
    }
    if (alat === 'stamp') {
      if (!stampAktif) return;
      for (const [px, py] of pts) {
        tulisStamp(buf, p.lebar, p.tinggi, px, py, stampAktif, {
          alphaLock: layer.alphaLock,
          mask: seleksiMask,
          wrap,
        });
      }
      return;
    }
    if (alat === 'spray') {
      const col = warnaAktif(sekunder);
      for (const [px, py] of pts) {
        tulisKuasSpray(buf, p.lebar, p.tinggi, px, py, col, {
          radius: Math.max(2, o.ukuranKuas * 2),
          kepadatan: (o.sprayKepadatan ?? 30) / 100,
          alphaLock: layer.alphaLock,
          mask: seleksiMask,
          wrap,
        });
      }
      return;
    }
    if (alat === 'smudge') {
      if (!smudgeWarna) return;
      for (const [px, py] of pts) {
        tulisKuasSmudge(buf, p.lebar, p.tinggi, px, py, smudgeWarna, {
          ukuran: Math.max(1, o.ukuranKuas),
          kekuatan: (o.smudgeKekuatan ?? 55) / 100,
          dither: o.smudgeDither !== false,
          alphaLock: layer.alphaLock,
          mask: seleksiMask,
        });
      }
      return;
    }
    if (alat === 'normal-kuas') {
      const item = NORMAL_8_ARAH[o.normalArahIdx ?? 4] || NORMAL_8_ARAH[4];
      for (const [px, py] of pts) {
        tulisKuas(buf, p.lebar, p.tinggi, px, py, item.u32, {
          ukuran: o.ukuranKuas,
          bentuk: o.bentukKuas,
          alphaLock: layer.alphaLock,
          mask: seleksiMask,
          wrap,
        });
      }
      return;
    }
    const warna = alat === 'hapus' ? 0 : warnaAktif(sekunder);
    const timpa = alat === 'hapus' || ((warna >>> 24) === 255);
    for (const [px, py] of pts) {
      tulisKuas(buf, p.lebar, p.tinggi, px, py, warna, {
        ukuran: o.ukuranKuas,
        bentuk: o.bentukKuas,
        timpa,
        alphaLock: layer.alphaLock,
        mask: seleksiMask,
        wrap,
      });
    }
  }

  function jadwalRender() {
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      render();
    });
  }

  function sinkronTimerAnts() {
    const perlu = !!(seleksiMask || floating || pratinjauSelMask);
    if (perlu && !antsTimer) {
      antsTimer = setInterval(() => {
        antsPhase = (antsPhase + 1) % 8;
        jadwalRender();
      }, 130);
    } else if (!perlu && antsTimer) {
      clearInterval(antsTimer);
      antsTimer = null;
    }
  }

  function aturSeleksiMask(maskBaru) {
    const p = getProyek();
    if (!p || !maskBaru) {
      seleksiMask = null;
      tepiSeleksi = [];
    } else {
      const bbox = hitungBboxMask(maskBaru, p.lebar, p.tinggi);
      if (!bbox) {
        seleksiMask = null;
        tepiSeleksi = [];
      } else {
        seleksiMask = maskBaru;
        tepiSeleksi = ekstrakTepiMask(maskBaru, p.lebar, p.tinggi);
      }
    }
    sinkronTimerAnts();
    if (typeof onSeleksiUbah === 'function') onSeleksiUbah();
    jadwalRender();
  }

  function maskDariFloating(fl, w, h) {
    const m = new Uint8Array(w * h);
    const rx = Math.round(fl.x), ry = Math.round(fl.y);
    for (let dy = 0; dy < fl.frag.h; dy++) {
      const py = ry + dy;
      if (py < 0 || py >= h) continue;
      for (let dx = 0; dx < fl.frag.w; dx++) {
        const px = rx + dx;
        if (px < 0 || px >= w) continue;
        if (!fl.frag.mask || fl.frag.mask[dy * fl.frag.w + dx]) m[py * w + px] = 1;
      }
    }
    return m;
  }

  /** Komit Floating Selection ke cel aktif & dorong patch diff ke Undo Stack. */
  function komitFloating({ pertahankanSeleksi = true } = {}) {
    if (!floating) return false;
    const p = getProyek();
    if (!p) { floating = null; return false; }
    const { buf, layer } = ambilCelAktif(p);
    const sebelum = floating.sebelumBuf;
    tempelFragmen(buf, p.lebar, p.tinggi, floating.frag, floating.x, floating.y, { alphaLock: layer.alphaLock });
    const maskAkhir = pertahankanSeleksi ? maskDariFloating(floating, p.lebar, p.tinggi) : null;
    floating = null;
    sedangGeserFloat = false;
    floatGeserAwal = null;
    selesaiOperasi(sebelum);
    aturSeleksiMask(maskAkhir);
    return true;
  }

  /** Batalkan Floating Selection tanpa menyimpan (pulihkan cel ke keadaan sebelum diangkat — untuk Ctrl+Z!). */
  function batalFloating() {
    if (!floating) return false;
    const p = getProyek();
    if (p && floating.sebelumBuf) {
      const { buf } = ambilCelAktif(p);
      if (buf.length === floating.sebelumBuf.length) buf.set(floating.sebelumBuf);
    }
    floating = null;
    sedangGeserFloat = false;
    floatGeserAwal = null;
    aturSeleksiMask(null);
    kirimStatus();
    jadwalRender();
    return true;
  }

  /** Angkat isi seleksi aktif pada cel menjadi Floating Selection agar bisa digeser/ditransformasi bebas. */
  function angkatSeleksiKeFloating() {
    if (floating) return true;
    const p = getProyek();
    if (!p || !seleksiMask) return false;
    const { buf, layer } = ambilCelAktif(p);
    if (layer.kunci) return false;
    const frag = salinFragmen(buf, p.lebar, p.tinggi, seleksiMask);
    if (!frag) return false;
    const sebelumBuf = buf.slice();
    hapusAreaMask(buf, seleksiMask);
    floating = { frag, x: frag.x, y: frag.y, sebelumBuf };
    sinkronTimerAnts();
    if (typeof onSeleksiUbah === 'function') onSeleksiUbah();
    jadwalRender();
    return true;
  }

  function muatUlangUkuranOffscreen() {
    const p = getProyek();
    if (!p) return;
    if (offCv.width !== p.lebar || offCv.height !== p.tinggi) {
      offCv.width = p.lebar;
      offCv.height = p.tinggi;
      imgData = offCtx.createImageData(p.lebar, p.tinggi);
      offOnionCv.width = p.lebar;
      offOnionCv.height = p.tinggi;
      onionImgData = offOnionCtx.createImageData(p.lebar, p.tinggi);
      if (seleksiMask && seleksiMask.length !== p.lebar * p.tinggi) aturSeleksiMask(null);
      floating = null;
      /* Hanya pusatkan kursor presisi saat proyek/ukuran baru — bukan tiap kali ganti warna/undo! */
      kursorPresisi.x = Math.max(0, Math.min(p.lebar - 1, Math.floor(p.lebar / 2)));
      kursorPresisi.y = Math.max(0, Math.min(p.tinggi - 1, Math.floor(p.tinggi / 2)));
    } else {
      kursorPresisi.x = Math.max(0, Math.min(p.lebar - 1, kursorPresisi.x));
      kursorPresisi.y = Math.max(0, Math.min(p.tinggi - 1, kursorPresisi.y));
    }
  }

  function sesuaikanUkuranStage() {
    const rect = stageEl.getBoundingClientRect();
    viewW = Math.max(100, Math.floor(rect.width));
    viewH = Math.max(100, Math.floor(rect.height));
    dpr = Math.min(3, window.devicePixelRatio || 1);
    canvasEl.width = Math.round(viewW * dpr);
    canvasEl.height = Math.round(viewH * dpr);
    canvasEl.style.width = `${viewW}px`;
    canvasEl.style.height = `${viewH}px`;
    jadwalRender();
  }

  function fitLayar() {
    const p = getProyek();
    if (!p) return;
    muatUlangUkuranOffscreen();
    sesuaikanUkuranStage();
    const pad = Math.min(viewW, viewH) < 440 ? 28 : 56;
    const z = Math.min((viewW - pad) / p.lebar, (viewH - pad) / p.tinggi);
    zoom = Math.max(1, Math.min(48, Math.floor(z * 10) / 10));
    panX = Math.round((viewW - p.lebar * zoom) / 2);
    panY = Math.round((viewH - p.tinggi * zoom) / 2);
    kirimStatus();
    jadwalRender();
  }

  function aturZoom(nilaiBaru, fokusX = viewW / 2, fokusY = viewH / 2) {
    const z = Math.max(1, Math.min(64, nilaiBaru));
    const px = (fokusX - panX) / zoom;
    const py = (fokusY - panY) / zoom;
    zoom = z;
    panX = fokusX - px * zoom;
    panY = fokusY - py * zoom;
    kirimStatus();
    jadwalRender();
  }

  function layarKePiksel(clientX, clientY) {
    const rect = canvasEl.getBoundingClientRect();
    const lx = clientX - rect.left;
    const ly = clientY - rect.top;
    const x = Math.floor((lx - panX) / zoom);
    const y = Math.floor((ly - panY) / zoom);
    return { x, y, lx, ly };
  }

  function kunciRasioShift(x0, y0, x1, y1, alat) {
    if (!shiftTahan) return [x1, y1];
    const dx = x1 - x0;
    const dy = y1 - y0;
    if (alat === 'garis') {
      const sudut = Math.atan2(dy, dx);
      const snap = Math.round(sudut / (Math.PI / 4)) * (Math.PI / 4);
      const dist = Math.hypot(dx, dy);
      return [Math.round(x0 + Math.cos(snap) * dist), Math.round(y0 + Math.sin(snap) * dist)];
    }
    const sisi = Math.max(Math.abs(dx), Math.abs(dy));
    return [x0 + (dx < 0 ? -sisi : sisi), y0 + (dy < 0 ? -sisi : sisi)];
  }

  function kirimStatus(infoTambahan = '') {
    if (typeof onStatus !== 'function') return;
    const p = getProyek();
    const o = getOpsi();
    const pos = o.modePresisi ? kursorPresisi : kursor;
    let dimensi = '';
    if (bentukAwal && (o.alat === 'garis' || o.alat === 'persegi' || o.alat === 'elips' || o.alat === 'sel-kotak' || o.alat === 'sel-elips')) {
      const [tx, ty] = kunciRasioShift(bentukAwal.x, bentukAwal.y, pos.x, pos.y, o.alat);
      dimensi = `${Math.abs(tx - bentukAwal.x) + 1}×${Math.abs(ty - bentukAwal.y) + 1}`;
    } else if (floating) {
      dimensi = `Sel ${floating.frag.w}×${floating.frag.h} (${Math.round(floating.x)},${Math.round(floating.y)})`;
    } else if (seleksiMask && p) {
      const bb = hitungBboxMask(seleksiMask, p.lebar, p.tinggi);
      if (bb) dimensi = `Sel ${bb.w}×${bb.h}`;
    } else if (o.alat === 'poligon' && poligonVerteks.length) {
      dimensi = `${poligonVerteks.length} titik`;
    }
    onStatus({
      x: pos.x,
      y: pos.y,
      valid: o.modePresisi || kursor.valid,
      zoom: Math.round(zoom * 100),
      dimensi: infoTambahan || dimensi,
    });
  }

  function warnaAktif(sekunder = false) {
    const o = getOpsi();
    return sekunder ? o.warnaSekunder : o.warnaPrimer;
  }

  function diDalamFloating(x, y) {
    if (!floating) return false;
    return x >= floating.x && y >= floating.y && x < floating.x + floating.frag.w && y < floating.y + floating.frag.h;
  }

  function mulaiGoresan(x, y, { sekunder = false } = {}) {
    const p = getProyek();
    const o = getOpsi();
    if (!p) return;
    const alat = altTahan ? 'pipet' : o.alat;
    const { buf, layer } = ambilCelAktif(p);

    /* Alat Seleksi Fase 2 */
    if (ALAT_SELEKSI.has(alat)) {
      /* Jika klik di dalam floating selection → geser floating */
      if (floating) {
        if (diDalamFloating(x, y)) {
          sedangGeserFloat = true;
          floatGeserAwal = { x, y, fx: floating.x, fy: floating.y };
          return;
        }
        /* Klik di luar floating → komit floating dulu */
        komitFloating({ pertahankanSeleksi: false });
      }

      /* Jika sudah ada seleksi dan klik di dalamnya dengan mode 'ganti' (kecuali wand) → angkat & geser! */
      if (seleksiMask && o.modeSeleksi === 'ganti' && alat !== 'sel-wand' &&
          x >= 0 && y >= 0 && x < p.lebar && y < p.tinggi && seleksiMask[y * p.lebar + x] && !layer.kunci) {
        if (angkatSeleksiKeFloating()) {
          sedangGeserFloat = true;
          floatGeserAwal = { x, y, fx: floating.x, fy: floating.y };
          return;
        }
      }

      if (alat === 'sel-wand') {
        if (x < 0 || y < 0 || x >= p.lebar || y >= p.tinggi) return;
        const m = seleksiMagicWand(buf, p.lebar, p.tinggi, x, y, { global: o.emberGlobal, toleransi: o.toleransi });
        aturSeleksiMask(gabungMask(seleksiMask, m, o.modeSeleksi || 'ganti'));
        kirimStatus();
        return;
      }

      sedangGambar = true;
      bentukAwal = { x, y, sekunder, alat };
      if (alat === 'sel-lasso') {
        lassoTitik = [[x, y]];
        pratinjauSelMask = null;
      } else {
        perbaruiPratinjauSeleksi(x, y);
      }
      sinkronTimerAnts();
      return;
    }

    /* Bila sedang ada floating selection dan pengguna mulai menggambar → komit dulu */
    if (floating && alat !== 'pipet' && alat !== 'tangan') {
      if (alat === 'teks' && diDalamFloating(x, y)) {
        sedangGeserFloat = true;
        floatGeserAwal = { x, y, fx: floating.x, fy: floating.y };
        return;
      }
      komitFloating({ pertahankanSeleksi: true });
    }

    if (layer.kunci && alat !== 'pipet' && alat !== 'tangan') return;
    if (layer.jenis && layer.jenis !== 'pixel' && alat !== 'pipet' && alat !== 'tangan') return;

    /* Fase 6 · P6.2: Alat Tilemap Stamp (snap-to-grid ukuran tile) */
    if (alat === 'tilemap') {
      const s = Math.max(4, Math.min(64, Math.round(o.tileUkuran) || 16));
      const tx = Math.floor(x / s);
      const ty = Math.floor(y / s);
      if (tx < 0 || ty < 0 || tx * s >= p.lebar || ty * s >= p.tinggi) return;
      sedangGambar = true;
      snapshotSebelum = buf.slice();
      bentukAwal = { x: tx, y: ty, sekunder, alat: 'tilemap', lastTx: tx, lastTy: ty };
      if (sekunder || o.tileHapusMode) {
        hapusTileDiBuffer(buf, p.lebar, p.tinggi, tx, ty, s);
      } else if (o.tileAktifBuf instanceof Uint32Array) {
        stempelTileKeBuffer(buf, p.lebar, p.tinggi, tx, ty, o.tileAktifBuf, s, {
          flipH: !!o.tileFlipH,
          flipV: !!o.tileFlipV,
          rot: o.tileRot || 0,
        });
      }
      jadwalRender();
      return;
    }

    if (alat === 'pipet') {
      if (x >= 0 && y >= 0 && x < p.lebar && y < p.tinggi) {
        const komp = komposisiFrame(p);
        const w = komp[y * p.lebar + x];
        if ((w >>> 24) > 0 && typeof onAmbilWarna === 'function') onAmbilWarna(w, sekunder);
      }
      return;
    }

    if (alat === 'ember') {
      if (x < 0 || y < 0 || x >= p.lebar || y >= p.tinggi) return;
      const sebelum = buf.slice();
      const pakaiCerdas = !!(o.emberTutupCelah || o.emberFillBehind || o.emberPakaiRef || (o.emberPola && o.emberPola !== 'solid'));
      const n = pakaiCerdas
        ? floodFillCerdas(
            (o.emberPakaiRef ? ambilBufferReferensi(p) : null) || buf,
            buf, p.lebar, p.tinggi, x, y, warnaAktif(sekunder),
            {
              tutupCelah: !!o.emberTutupCelah,
              fillBehind: !!o.emberFillBehind,
              toleransi: o.toleransi,
              patternId: o.emberPola || 'solid',
              warnaKedua: sekunder ? o.warnaPrimer : (o.ditherTransparan ? 0 : o.warnaSekunder),
              alphaLock: layer.alphaLock,
              mask: seleksiMask,
            }
          )
        : floodFill(buf, p.lebar, p.tinggi, x, y, warnaAktif(sekunder), {
            global: o.emberGlobal,
            toleransi: o.toleransi,
            alphaLock: layer.alphaLock,
            mask: seleksiMask,
          });
      if (n > 0) selesaiOperasi(sebelum);
      return;
    }

    if (alat === 'bezier') {
      bezierTitik.push([x, y]);
      if (bezierTitik.length === 1) {
        titikPratinjau = [[x, y]];
        kirimStatus('Bézier: pilih titik akhir');
        jadwalRender();
        return;
      }
      if (bezierTitik.length === 2) {
        titikPratinjau = titikGaris(bezierTitik[0][0], bezierTitik[0][1], x, y);
        kirimStatus('Bézier: pilih titik lengkung');
        jadwalRender();
        return;
      }
      const [p0, p2, p1] = bezierTitik;
      const sebelum = buf.slice();
      const pts = titikBezierKuadrat(p0, p1, p2, { pixelPerfect: !!o.pixelPerfect });
      const warna = warnaAktif(sekunder);
      const wrap = !!o.tiledMode;
      for (const [px, py] of pts) {
        for (const [sx, sy] of daftarSimetri(p, o, px, py)) {
          tulisKuas(buf, p.lebar, p.tinggi, sx, sy, warna, {
            ukuran: o.ukuranKuas, bentuk: o.bentukKuas, alphaLock: layer.alphaLock, mask: seleksiMask, wrap,
          });
        }
      }
      bezierTitik = [];
      titikPratinjau = [];
      selesaiOperasi(sebelum);
      kirimStatus();
      return;
    }

    if (alat === 'ganti-warna') {
      if (x < 0 || y < 0 || x >= p.lebar || y >= p.tinggi) return;
      const sebelum = buf.slice();
      const lama = buf[y * p.lebar + x];
      const n = gantiWarnaCel(buf, lama, warnaAktif(sekunder), {
        alphaLock: layer.alphaLock,
        mask: seleksiMask,
      });
      if (n > 0) selesaiOperasi(sebelum);
      return;
    }

    if (alat === 'poligon') {
      if (poligonVerteks.length >= 3) {
        const [fx, fy] = poligonVerteks[0];
        if (Math.abs(fx - x) <= 1 && Math.abs(fy - y) <= 1) {
          terapkanPoligon(sekunder);
          return;
        }
      }
      poligonVerteks.push([x, y]);
      titikPratinjau = titikPoligon(poligonVerteks, o.isiBentuk);
      kirimStatus();
      jadwalRender();
      return;
    }

    snapshotSebelum = buf.slice();
    sedangGambar = true;
    jalurMentah = [[x, y]];
    lazyPos = { x, y };
    bentukAwal = { x, y, sekunder, alat };
    sudahDisentuhShading = alat === 'shading' ? new Set() : null;
    gradienAkhir = alat === 'grad-dither' ? { x, y } : null;
    if (alat === 'smudge') {
      smudgeWarna = (x >= 0 && y >= 0 && x < p.lebar && y < p.tinggi) ? buf[y * p.lebar + x] : warnaAktif(sekunder);
      if ((smudgeWarna >>> 24) === 0) smudgeWarna = warnaAktif(sekunder);
    }

    if (alat === 'pensil' || alat === 'hapus' || alat === 'dither' || alat === 'shading' || alat === 'stamp' || alat === 'spray' || alat === 'smudge' || alat === 'normal-kuas') {
      gambarTitikAlat(buf, p, o, layer, x, y, alat, sekunder);
      jadwalRender();
    } else if (alat === 'grad-dither') {
      kirimStatus();
      jadwalRender();
    } else {
      perbaruiPratinjauBentuk(x, y);
    }
  }

  function perbaruiPratinjauSeleksi(x, y) {
    const p = getProyek();
    const o = getOpsi();
    if (!p || !bentukAwal) return;
    const [tx, ty] = kunciRasioShift(bentukAwal.x, bentukAwal.y, x, y, o.alat);
    if (o.alat === 'sel-kotak') pratinjauSelMask = seleksiKotak(p.lebar, p.tinggi, bentukAwal.x, bentukAwal.y, tx, ty);
    else if (o.alat === 'sel-elips') pratinjauSelMask = seleksiElips(p.lebar, p.tinggi, bentukAwal.x, bentukAwal.y, tx, ty);
    kirimStatus();
    jadwalRender();
  }

  function lanjutGoresan(x, y) {
    if (sedangGeserFloat && floating && floatGeserAwal) {
      floating.x = floatGeserAwal.fx + (x - floatGeserAwal.x);
      floating.y = floatGeserAwal.fy + (y - floatGeserAwal.y);
      kirimStatus();
      jadwalRender();
      return;
    }

    if (!sedangGambar || !bentukAwal) return;
    const p = getProyek();
    const o = getOpsi();
    if (!p) return;
    const alat = bentukAwal.alat || o.alat;

    if (alat === 'sel-kotak' || alat === 'sel-elips') {
      perbaruiPratinjauSeleksi(x, y);
      return;
    }
    if (alat === 'sel-lasso') {
      const last = lassoTitik[lassoTitik.length - 1];
      if (!last || last[0] !== x || last[1] !== y) lassoTitik.push([x, y]);
      jadwalRender();
      return;
    }

    const { buf, layer } = ambilCelAktif(p);
    if (alat === 'tilemap') {
      const s = Math.max(4, Math.min(64, Math.round(o.tileUkuran) || 16));
      const tx = Math.floor(x / s);
      const ty = Math.floor(y / s);
      if (tx === bentukAwal.lastTx && ty === bentukAwal.lastTy) return;
      if (tx < 0 || ty < 0 || tx * s >= p.lebar || ty * s >= p.tinggi) return;
      bentukAwal.lastTx = tx;
      bentukAwal.lastTy = ty;
      if (bentukAwal.sekunder || o.tileHapusMode) {
        hapusTileDiBuffer(buf, p.lebar, p.tinggi, tx, ty, s);
      } else if (o.tileAktifBuf instanceof Uint32Array) {
        stempelTileKeBuffer(buf, p.lebar, p.tinggi, tx, ty, o.tileAktifBuf, s, {
          flipH: !!o.tileFlipH,
          flipV: !!o.tileFlipV,
          rot: o.tileRot || 0,
        });
      }
      jadwalRender();
      return;
    }

    if (alat === 'grad-dither') {
      gradienAkhir = { x, y };
      kirimStatus(`${Math.round(Math.hypot(x - bentukAwal.x, y - bentukAwal.y))}px`);
      jadwalRender();
      return;
    }

    if (alat === 'pensil' || alat === 'hapus' || alat === 'dither' || alat === 'shading' || alat === 'stamp' || alat === 'spray' || alat === 'smudge' || alat === 'normal-kuas') {
      /* Fase 8: Lazy Mouse Stabilizer (string-pulling anti jitter) */
      let tx = x, ty = y;
      const lr = Number(o.lazyRadius) || 0;
      if (lr > 0 && alat !== 'stamp' && alat !== 'smudge' && lazyPos) {
        const res = hitungLazyMouse(lazyPos, { x, y }, lr);
        lazyPos = res;
        tx = Math.round(res.x);
        ty = Math.round(res.y);
      }
      const akhir = jalurMentah[jalurMentah.length - 1];
      if (akhir && akhir[0] === tx && akhir[1] === ty) return;
      const segmen = akhir ? titikGaris(akhir[0], akhir[1], tx, ty) : [[tx, ty]];
      for (let i = akhir ? 1 : 0; i < segmen.length; i++) jalurMentah.push(segmen[i]);

      if ((alat === 'pensil' || alat === 'hapus') && o.pixelPerfect && o.ukuranKuas === 1 && snapshotSebelum) {
        buf.set(snapshotSebelum);
        const mulus = filterPixelPerfect(jalurMentah);
        for (const [px, py] of mulus) {
          gambarTitikAlat(buf, p, o, layer, px, py, alat, bentukAwal.sekunder);
        }
      } else {
        for (const [px, py] of segmen) {
          gambarTitikAlat(buf, p, o, layer, px, py, alat, bentukAwal.sekunder);
        }
      }
      jadwalRender();
      return;
    }

    perbaruiPratinjauBentuk(x, y);
  }

  function perbaruiPratinjauBentuk(x, y) {
    const o = getOpsi();
    if (!bentukAwal) return;
    const [tx, ty] = kunciRasioShift(bentukAwal.x, bentukAwal.y, x, y, o.alat);
    if (o.alat === 'garis') titikPratinjau = titikGaris(bentukAwal.x, bentukAwal.y, tx, ty);
    else if (o.alat === 'persegi') titikPratinjau = titikPersegi(bentukAwal.x, bentukAwal.y, tx, ty, o.isiBentuk);
    else if (o.alat === 'elips') titikPratinjau = titikElips(bentukAwal.x, bentukAwal.y, tx, ty, o.isiBentuk);
    else if (o.alat === 'bentuk-iso') titikPratinjau = titikBentukGeometri(o.bentukJenis || 'kubus-iso', bentukAwal.x, bentukAwal.y, tx, ty, { isi: o.isiBentuk });
    kirimStatus();
    jadwalRender();
  }

  function akhiriGoresan() {
    if (sedangGeserFloat) {
      sedangGeserFloat = false;
      floatGeserAwal = null;
      kirimStatus();
      jadwalRender();
      return;
    }

    if (!sedangGambar) return;
    const p = getProyek();
    const o = getOpsi();
    const alat = bentukAwal?.alat || o.alat;
    sedangGambar = false;

    if (p && (alat === 'sel-kotak' || alat === 'sel-elips' || alat === 'sel-lasso')) {
      let maskHasil = null;
      if (alat === 'sel-lasso') {
        if (lassoTitik.length >= 3) maskHasil = seleksiLasso(p.lebar, p.tinggi, lassoTitik);
        lassoTitik = [];
      } else {
        maskHasil = pratinjauSelMask;
        pratinjauSelMask = null;
      }
      if (maskHasil) {
        const bb = hitungBboxMask(maskHasil, p.lebar, p.tinggi);
        /* Ketuk 1 piksel kecil dengan mode 'ganti' tanpa seret membatalkan seleksi */
        if (bb && bb.w === 1 && bb.h === 1 && o.modeSeleksi === 'ganti' && seleksiMask) {
          aturSeleksiMask(null);
        } else {
          aturSeleksiMask(gabungMask(seleksiMask, maskHasil, o.modeSeleksi || 'ganti'));
        }
      } else {
        sinkronTimerAnts();
      }
      bentukAwal = null;
      kirimStatus();
      jadwalRender();
      return;
    }

    if (p && snapshotSebelum) {
      const { buf, layer } = ambilCelAktif(p);
      if (alat === 'grad-dither' && bentukAwal && gradienAkhir) {
        const wA = warnaAktif(bentukAwal.sekunder);
        const wB = bentukAwal.sekunder ? o.warnaPrimer : (o.ditherTransparan ? 0 : o.warnaSekunder);
        gambarGradienDither(buf, p.lebar, p.tinggi, bentukAwal.x, bentukAwal.y, gradienAkhir.x, gradienAkhir.y, wA, wB, {
          pola: o.ditherPola || 'bayer4',
          alphaLock: layer.alphaLock,
          mask: seleksiMask,
        });
      } else if (titikPratinjau.length && (alat === 'garis' || alat === 'persegi' || alat === 'elips' || alat === 'bentuk-iso')) {
        const warna = warnaAktif(bentukAwal?.sekunder);
        const uk = o.isiBentuk && alat !== 'garis' ? 1 : o.ukuranKuas;
        const wrap = !!o.tiledMode;
        for (const [px, py] of titikPratinjau) {
          for (const [sx, sy] of daftarSimetri(p, o, px, py)) {
            tulisKuas(buf, p.lebar, p.tinggi, sx, sy, warna, {
              ukuran: uk, bentuk: o.bentukKuas, alphaLock: layer.alphaLock, mask: seleksiMask, wrap,
            });
          }
        }
      }
      selesaiOperasi(snapshotSebelum);
    }
    snapshotSebelum = null;
    bentukAwal = null;
    jalurMentah = [];
    titikPratinjau = [];
    sudahDisentuhShading = null;
    gradienAkhir = null;
    lazyPos = null;
    smudgeWarna = 0;
    kirimStatus();
    jadwalRender();
  }

  function terapkanPoligon(sekunder = false) {
    const p = getProyek();
    const o = getOpsi();
    if (!p || poligonVerteks.length < 2) { batalPoligon(); return; }
    const { buf, layer } = ambilCelAktif(p);
    if (layer.kunci) { batalPoligon(); return; }
    const sebelum = buf.slice();
    const pts = titikPoligon(poligonVerteks, o.isiBentuk);
    const warna = warnaAktif(sekunder);
    const uk = o.isiBentuk ? 1 : o.ukuranKuas;
    const wrap = !!o.tiledMode;
    for (const [px, py] of pts) {
      for (const [sx, sy] of daftarSimetri(p, o, px, py)) {
        tulisKuas(buf, p.lebar, p.tinggi, sx, sy, warna, {
          ukuran: uk, bentuk: o.bentukKuas, alphaLock: layer.alphaLock, mask: seleksiMask, wrap,
        });
      }
    }
    poligonVerteks = [];
    titikPratinjau = [];
    selesaiOperasi(sebelum);
  }

  function batalPoligon() {
    poligonVerteks = [];
    titikPratinjau = [];
    kirimStatus();
    jadwalRender();
  }

  function selesaiOperasi(sebelum) {
    const p = getProyek();
    if (!p) return;
    versiRender++;
    const { kunci, buf } = ambilCelAktif(p);
    const patch = buatPatchDiff(kunci, sebelum, buf);
    if (patch) {
      riwayat.dorong(patch);
      p.diubah = Date.now();
      if (typeof onMutasi === 'function') onMutasi();
    }
    jadwalRender();
  }

  /* ── Operasi Seleksi, Clipboard, Nudge, & Transformasi Fase 2 ── */

  function pilihSemua() {
    const p = getProyek();
    if (!p) return;
    if (floating) komitFloating({ pertahankanSeleksi: false });
    aturSeleksiMask(seleksiSemua(p.lebar, p.tinggi));
    kirimStatus();
  }

  function batalSeleksi() {
    if (floating) komitFloating({ pertahankanSeleksi: false });
    else aturSeleksiMask(null);
    kirimStatus();
  }

  function inversiSeleksi() {
    const p = getProyek();
    if (!p) return;
    if (floating) komitFloating({ pertahankanSeleksi: true });
    const dasar = seleksiMask || new Uint8Array(p.lebar * p.tinggi);
    aturSeleksiMask(inversiMask(dasar));
    kirimStatus();
  }

  function salinSeleksi() {
    const p = getProyek();
    if (!p) return false;
    if (floating) {
      clipboardFrag = {
        x: Math.round(floating.x),
        y: Math.round(floating.y),
        w: floating.frag.w,
        h: floating.frag.h,
        data: floating.frag.data.slice(),
        mask: floating.frag.mask ? floating.frag.mask.slice() : null,
      };
      return true;
    }
    const { buf } = ambilCelAktif(p);
    const frag = salinFragmen(buf, p.lebar, p.tinggi, seleksiMask);
    if (!frag) return false;
    clipboardFrag = frag;
    return true;
  }

  function hapusSeleksi() {
    const p = getProyek();
    if (!p) return false;
    const { buf, layer } = ambilCelAktif(p);
    if (layer.kunci) return false;
    if (floating) {
      const sebelum = floating.sebelumBuf;
      floating = null;
      selesaiOperasi(sebelum);
      aturSeleksiMask(null);
      return true;
    }
    if (!seleksiMask) return false;
    const sebelum = buf.slice();
    if (hapusAreaMask(buf, seleksiMask) > 0) selesaiOperasi(sebelum);
    return true;
  }

  function potongSeleksi() {
    if (!salinSeleksi()) return false;
    return hapusSeleksi();
  }

  function tempelClipboard() {
    const p = getProyek();
    if (!p || !clipboardFrag) return false;
    const { buf, layer } = ambilCelAktif(p);
    if (layer.kunci) return false;
    if (floating) komitFloating({ pertahankanSeleksi: false });
    const frag = {
      x: Math.max(0, Math.min(p.lebar - 1, clipboardFrag.x)),
      y: Math.max(0, Math.min(p.tinggi - 1, clipboardFrag.y)),
      w: clipboardFrag.w,
      h: clipboardFrag.h,
      data: clipboardFrag.data.slice(),
      mask: clipboardFrag.mask ? clipboardFrag.mask.slice() : null,
    };
    floating = { frag, x: frag.x, y: frag.y, sebelumBuf: buf.slice() };
    aturSeleksiMask(maskDariFloating(floating, p.lebar, p.tinggi));
    kirimStatus();
    return true;
  }

  /** Muat fragmen piksel kustom (mis. hasil Teks Piksel P6.1) ke Floating Selection agar bisa digeser bebas! */
  function muatFragmenKeFloating(fragIn, { x = null, y = null } = {}) {
    const p = getProyek();
    if (!p || !fragIn || !(fragIn.data instanceof Uint32Array)) return false;
    const { buf, layer } = ambilCelAktif(p);
    if (layer.kunci) return false;
    if (floating) komitFloating({ pertahankanSeleksi: false });
    const px = x === null ? Math.floor((p.lebar - fragIn.w) / 2) : Math.round(x);
    const py = y === null ? Math.floor((p.tinggi - fragIn.h) / 2) : Math.round(y);
    const mask = new Uint8Array(fragIn.w * fragIn.h);
    for (let i = 0; i < fragIn.data.length; i++) if ((fragIn.data[i] >>> 24) > 0) mask[i] = 1;
    const frag = { x: px, y: py, w: fragIn.w, h: fragIn.h, data: fragIn.data.slice(), mask };
    floating = { frag, x: px, y: py, sebelumBuf: buf.slice() };
    aturSeleksiMask(maskDariFloating(floating, p.lebar, p.tinggi));
    kirimStatus();
    jadwalRender();
    return true;
  }

  function nudge(dx, dy) {
    const p = getProyek();
    if (!p) return false;
    const { buf, layer } = ambilCelAktif(p);
    if (layer.kunci) return false;
    if (floating) {
      floating.x += dx;
      floating.y += dy;
      kirimStatus();
      jadwalRender();
      return true;
    }
    if (seleksiMask) {
      if (!angkatSeleksiKeFloating()) return false;
      floating.x += dx;
      floating.y += dy;
      kirimStatus();
      jadwalRender();
      return true;
    }
    const sebelum = buf.slice();
    const baru = geserBuffer(buf, p.lebar, p.tinggi, dx, dy);
    buf.set(baru);
    selesaiOperasi(sebelum);
    return true;
  }

  /** Transformasi tajam pada Floating / Area Seleksi / Layer Aktif (0% blur). */
  function terapkanTransformasi(jenis, nilai = 0) {
    const p = getProyek();
    if (!p) return false;
    const { buf, layer } = ambilCelAktif(p);
    if (layer.kunci) return false;

    const olahFrag = frag => {
      if (jenis === 'balik-h') return { ...frag, data: balikHorizontal(frag.data, frag.w, frag.h), mask: frag.mask ? ubahMask(frag.mask, frag.w, frag.h, 'h') : null };
      if (jenis === 'balik-v') return { ...frag, data: balikVertikal(frag.data, frag.w, frag.h), mask: frag.mask ? ubahMask(frag.mask, frag.w, frag.h, 'v') : null };
      if (jenis === 'putar-cw' || jenis === 'putar-ccw') {
        const res = putar90(frag.data, frag.w, frag.h, jenis === 'putar-cw');
        const m = new Uint8Array(res.w * res.h);
        for (let i = 0; i < res.data.length; i++) if (res.data[i] >>> 24) m[i] = 1;
        return { x: frag.x, y: frag.y, w: res.w, h: res.h, data: res.data, mask: m };
      }
      if (jenis === 'rotsprite') {
        const res = rotSprite(frag.data, frag.w, frag.h, nilai, { pertahankanUkuran: false });
        const m = new Uint8Array(res.w * res.h);
        for (let i = 0; i < res.data.length; i++) if (res.data[i] >>> 24) m[i] = 1;
        const cx = frag.x + frag.w / 2;
        const cy = frag.y + frag.h / 2;
        return { x: Math.round(cx - res.w / 2), y: Math.round(cy - res.h / 2), w: res.w, h: res.h, data: res.data, mask: m };
      }
      if (jenis === 'skala') {
        const persen = Math.max(25, Math.min(400, Number(nilai) || 100)) / 100;
        const nw = Math.max(1, Math.min(p.lebar, Math.round(frag.w * persen)));
        const nh = Math.max(1, Math.min(p.tinggi, Math.round(frag.h * persen)));
        const res = skalaNearest(frag.data, frag.w, frag.h, nw, nh);
        const m = new Uint8Array(res.w * res.h);
        for (let i = 0; i < res.data.length; i++) if (res.data[i] >>> 24) m[i] = 1;
        const cx = frag.x + frag.w / 2;
        const cy = frag.y + frag.h / 2;
        return { x: Math.round(cx - res.w / 2), y: Math.round(cy - res.h / 2), w: res.w, h: res.h, data: res.data, mask: m };
      }
      return frag;
    };

    /* Jika ada floating atau seleksi → transformasikan sebagai floating agar posisinya bisa digeser lagi! */
    if (floating || seleksiMask) {
      if (!floating && !angkatSeleksiKeFloating()) return false;
      const lamaW = floating.frag.w;
      const lamaH = floating.frag.h;
      const cx = floating.x + lamaW / 2;
      const cy = floating.y + lamaH / 2;
      const hasil = olahFrag(floating.frag);
      floating.frag = hasil;
      if (jenis === 'rotsprite' || jenis === 'skala' || jenis === 'putar-cw' || jenis === 'putar-ccw') {
        floating.x = Math.round(cx - hasil.w / 2);
        floating.y = Math.round(cy - hasil.h / 2);
      }
      aturSeleksiMask(maskDariFloating(floating, p.lebar, p.tinggi));
      kirimStatus();
      jadwalRender();
      return true;
    }

    /* Tanpa seleksi → transformasikan langsung seluruh cel layer aktif */
    const sebelum = buf.slice();
    if (jenis === 'balik-h') {
      buf.set(balikHorizontal(buf, p.lebar, p.tinggi));
    } else if (jenis === 'balik-v') {
      buf.set(balikVertikal(buf, p.lebar, p.tinggi));
    } else if (jenis === 'putar-cw' || jenis === 'putar-ccw') {
      const res = putar90(buf, p.lebar, p.tinggi, jenis === 'putar-cw');
      buf.fill(0);
      const ox = Math.floor((p.lebar - res.w) / 2);
      const oy = Math.floor((p.tinggi - res.h) / 2);
      tempelFragmen(buf, p.lebar, p.tinggi, { x: ox, y: oy, w: res.w, h: res.h, data: res.data }, ox, oy, { timpaTransparan: false });
    } else if (jenis === 'rotsprite') {
      const res = rotSprite(buf, p.lebar, p.tinggi, nilai, { pertahankanUkuran: true });
      buf.set(res.data);
    } else if (jenis === 'skala') {
      const persen = Math.max(25, Math.min(400, Number(nilai) || 100)) / 100;
      const nw = Math.max(1, Math.min(512, Math.round(p.lebar * persen)));
      const nh = Math.max(1, Math.min(512, Math.round(p.tinggi * persen)));
      const res = skalaNearest(buf, p.lebar, p.tinggi, nw, nh);
      buf.fill(0);
      const ox = Math.floor((p.lebar - res.w) / 2);
      const oy = Math.floor((p.tinggi - res.h) / 2);
      tempelFragmen(buf, p.lebar, p.tinggi, { x: ox, y: oy, w: res.w, h: res.h, data: res.data }, ox, oy, { timpaTransparan: false });
    }
    selesaiOperasi(sebelum);
    return true;
  }

  function ubahMask(mask, w, h, arah) {
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = arah === 'h' ? (w - 1 - x) : x;
        const dy = arah === 'v' ? (h - 1 - y) : y;
        out[dy * w + dx] = mask[y * w + x];
      }
    }
    return out;
  }

  /* ── Fase 3: Custom Stamp & Efek 1-Ketuk ── */
  function buatStampDariKanvas() {
    const p = getProyek();
    if (!p) return false;
    komitFloating({ pertahankanSeleksi: true });
    const { buf } = ambilCelAktif(p);
    const frag = salinFragmen(buf, p.lebar, p.tinggi, seleksiMask);
    if (!frag) return false;
    stampAktif = { w: frag.w, h: frag.h, data: frag.data };
    jadwalRender();
    return true;
  }

  function terapkanEfek(jenis, param = {}) {
    const p = getProyek();
    const o = getOpsi();
    if (!p) return false;
    komitFloating({ pertahankanSeleksi: true });
    const { buf, layer } = ambilCelAktif(p);
    if (layer.kunci) return false;

    const sebelum = buf.slice();
    let berubah = 0;
    if (jenis === 'outline') {
      berubah = efekAutoOutline(buf, p.lebar, p.tinggi, param.warna ?? o.warnaPrimer, {
        arah: param.arah === 8 ? 8 : 4,
        posisi: param.posisi === 'dalam' ? 'dalam' : 'luar',
        mask: seleksiMask,
      });
    } else if (jenis === 'shadow') {
      berubah = efekDropShadow(buf, p.lebar, p.tinggi, {
        dx: Number(param.dx ?? 2),
        dy: Number(param.dy ?? 2),
        warna: param.warna ?? o.warnaSekunder,
        opacity: Number(param.opacity ?? 0.65),
        mask: seleksiMask,
      });
    } else if (jenis === 'swap') {
      berubah = efekColorSwap(buf, o.warnaPrimer, o.warnaSekunder, { mask: seleksiMask });
    } else if (jenis === 'hsb') {
      berubah = efekHSB(buf, {
        hue: Number(param.hue || 0),
        sat: Number(param.sat || 0),
        bright: Number(param.bright || 0),
        mask: seleksiMask,
      });
    } else if (jenis === 'invert') {
      berubah = efekInvert(buf, { mask: seleksiMask });
    } else if (jenis === 'desaturate') {
      berubah = efekDesaturate(buf, { mask: seleksiMask });
    }
    if (berubah > 0) selesaiOperasi(sebelum);
    return berubah > 0;
  }

  /** Jalankan operasi piksel Fase 7 pada Cel Aktif (diff Undo) atau batch Frame/Tag (snapshot Undo atomik). */
  function terapkanOperasiBatch(fn, { cakupan = 'cel', tagAktifId = '' } = {}) {
    const p = getProyek();
    if (!p || typeof fn !== 'function') return { ok: false, berubah: 0, frameCount: 0 };
    komitFloating({ pertahankanSeleksi: true });
    const layer = p.layer[p.layerAktif];
    if (!layer || layer.kunci) return { ok: false, berubah: 0, frameCount: 0, terkunci: true };

    /* Jika ada seleksi aktif atau cakupan 'cel', jalankan pada cel aktif memakai diff patch hemat RAM */
    if (seleksiMask || cakupan === 'cel') {
      const { buf } = ambilCelAktif(p);
      const sebelum = buf.slice();
      const berubah = Number(fn(buf, p.lebar, p.tinggi, { mask: seleksiMask, proyek: p })) || 0;
      if (berubah > 0) selesaiOperasi(sebelum);
      return { ok: berubah > 0, berubah, frameCount: berubah > 0 ? 1 : 0 };
    }

    /* Tentukan daftar indeks frame target untuk batch 'semua' atau 'tag' */
    let idxFrames = [];
    if (cakupan === 'tag' && tagAktifId) {
      const tag = (p.tags || []).find(t => t.id === tagAktifId);
      if (tag) {
        const d = Math.max(0, Math.min(p.frame.length - 1, tag.dari));
        const s = Math.max(d, Math.min(p.frame.length - 1, tag.sampai));
        for (let i = d; i <= s; i++) idxFrames.push(i);
      }
    }
    if (!idxFrames.length) {
      for (let i = 0; i < p.frame.length; i++) idxFrames.push(i);
    }

    /* Deduplikasi kunci cel yang tertaut (Linked Cels) agar tidak terproses dua kali! */
    const kunciTerproses = new Set();
    const targetBufs = [];
    for (const fi of idxFrames) {
      const f = p.frame[fi];
      if (!f) continue;
      const kRes = resolveKunciCel(p, layer.id, f.id);
      if (kunciTerproses.has(kRes)) continue;
      const buf = p.cels[kRes];
      if (buf instanceof Uint32Array) {
        kunciTerproses.add(kRes);
        targetBufs.push(buf);
      }
    }
    if (!targetBufs.length) return { ok: false, berubah: 0, frameCount: 0 };

    const sebelumSnap = buatSnapshotStruktur(p);
    let totalBerubah = 0;
    for (const buf of targetBufs) {
      totalBerubah += Number(fn(buf, p.lebar, p.tinggi, { mask: null, proyek: p })) || 0;
    }
    if (totalBerubah > 0) {
      versiRender++;
      p.diubah = Date.now();
      riwayat.dorongStruktur(sebelumSnap, buatSnapshotStruktur(p));
      if (typeof onMutasi === 'function') onMutasi();
      jadwalRender();
    }
    return { ok: totalBerubah > 0, berubah: totalBerubah, frameCount: targetBufs.length };
  }

  function ambilDiagCleanUp() {
    const p = getProyek();
    if (!p) return null;
    const komp = komposisiFrame(p, p.frameAktif);
    return deteksiCleanUp(komp, p.lebar, p.tinggi, { mask: seleksiMask });
  }

  /* ── Render utama 60 FPS ── */
  function render() {
    const p = getProyek();
    const o = getOpsi();
    if (!p || !imgData) return;

    const komp = komposisiFrame(p, p.frameAktif, { sisipFloating: pratinjauTransform || floating });
    const cycleOn = o.cycleAktif && Array.isArray(o.cycleColors) && o.cycleColors.length >= 2;
    const perluSalin = o.cekSiluet || o.cekGrayscale || o.liveLightAktif || cycleOn || (o.butaWarna && o.butaWarna !== 'off');
    let kompTampil = perluSalin ? komp.slice() : komp;
    if (cycleOn) {
      terapkanCycleKeBuffer(kompTampil, o.cycleColors, o.cycleStep || 0, { mode: o.cycleMode || 'forward', inplace: true });
    }
    if (o.liveLightAktif && !o.cekSiluet) {
      const nStr = Number(o.liveLightNormalStr) || 2.6;
      const nKey = `${versiRender}:${p.frameAktif}:${p.lebar}x${p.tinggi}:${nStr.toFixed(1)}`;
      if (!normalCache || normalCache.kunci !== nKey) {
        const nLayer = p.layer.find(l => l.jenis === 'pixel' && /normal/i.test(l.nama) && l.tampil);
        const nMap = nLayer
          ? (p.cels[resolveKunciCel(p, nLayer.id, (p.frame[p.frameAktif] || p.frame[0]).id)] || hasilkanNormalMap(komp, p.lebar, p.tinggi, { kekuatan: nStr }))
          : hasilkanNormalMap(komp, p.lebar, p.tinggi, { kekuatan: nStr });
        normalCache = { kunci: nKey, data: nMap };
      }
      kompTampil = pratinjauCahayaNormal(komp, normalCache.data, p.lebar, p.tinggi, {
        sudutDerajat: o.liveLightSudut ?? 225,
        elevasi: o.liveLightElev ?? 45,
      });
    }
    if (o.cekSiluet) ubahBufferSiluetCek(kompTampil, 0xffdce4e8);
    else if (o.cekGrayscale) ubahBufferGrayscaleCek(kompTampil);
    else if (o.butaWarna && o.butaWarna !== 'off') simulasiButaWarna(kompTampil, o.butaWarna);
    new Uint32Array(imgData.data.buffer).set(kompTampil);
    offCtx.putImageData(imgData, 0, 0);

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    /* Latar gelap netral ruang kerja + dot-grid halus ala studio pro */
    ctx.fillStyle = '#0b0d13';
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
    for (let gy = 10; gy < viewH; gy += 24) {
      for (let gx = 10; gx < viewW; gx += 24) {
        ctx.fillRect(gx, gy, 1.5, 1.5);
      }
    }

    /* Fase 9 · P9.1: Camera Shake Preview Offset (non-destruktif saat aktif) */
    const shake = o.shakeAmp > 0 ? hitungShakeOffset(p.frameAktif || 0, Date.now(), o.shakeAmp) : { x: 0, y: 0 };
    if (shake.x || shake.y) ctx.translate(shake.x * zoom * 0.5, shake.y * zoom * 0.5);

    const cw = p.lebar * zoom;
    const ch = p.tinggi * zoom;

    /* Elevasi halus & bingkai tipis di sekeliling kanvas utama agar karya menonjol */
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.62)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = '#181c26';
    ctx.fillRect(panX, panY, cw, ch);
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(panX - 0.5, panY - 0.5, cw + 1, ch + 1);
    ctx.restore();

    /* Fase 3: Tiled Mode 3×3 Real-Time (8 ubin sekeliling seamless) */
    if (o.tiledMode) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 0.72;
      for (let ty = -1; ty <= 1; ty++) {
        for (let tx = -1; tx <= 1; tx++) {
          if (tx === 0 && ty === 0) continue;
          const bx = panX + tx * cw;
          const by = panY + ty * ch;
          ctx.fillStyle = '#1d212a';
          ctx.fillRect(bx, by, cw, ch);
          ctx.drawImage(offCv, bx, by, cw, ch);
          ctx.strokeStyle = 'rgba(56,189,248,0.18)';
          ctx.lineWidth = 1;
          ctx.strokeRect(Math.round(bx) + 0.5, Math.round(by) + 0.5, Math.round(cw), Math.round(ch));
        }
      }
      ctx.restore();
    }

    /* Bayangan lembut bingkai kanvas */
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(panX + 4, panY + 6, cw, ch);

    /* Checkerboard transparansi */
    const chk = Math.max(4, Math.min(16, Math.round(zoom >= 4 ? zoom / 2 : 8)));
    ctx.save();
    ctx.beginPath();
    ctx.rect(panX, panY, cw, ch);
    ctx.clip();
    ctx.fillStyle = '#252932';
    ctx.fillRect(panX, panY, cw, ch);
    ctx.fillStyle = '#1c2028';
    const cols = Math.ceil(cw / chk);
    const rows = Math.ceil(ch / chk);
    for (let r = 0; r < rows; r++) {
      for (let c = (r & 1); c < cols; c += 2) {
        ctx.fillRect(panX + c * chk, panY + r * chk, chk, chk);
      }
    }

    /* Fase 3: Reference Image Overlay (di bawah piksel) */
    if (refImg && o.refTampil && !o.refDiAtas) {
      ctx.save();
      ctx.globalAlpha = Math.max(0.05, Math.min(0.95, (o.refOpacity ?? 45) / 100));
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(refImg, panX, panY, cw, ch);
      ctx.restore();
    }

    /* Fase 4: Onion Skinning berwarna (Merah = sebelum, Biru = sesudah; otomatis sembunyi saat memutar!) */
    const gambarOnion = () => {
      if (!o.onionAktif || o.sedangPutarAnimasi || !onionImgData || p.frame.length <= 1) return;
      const list = daftarFrameOnion(p, {
        jumlahSebelum: o.onionSebelum ?? 2,
        jumlahSesudah: o.onionSesudah ?? 1,
        opasitas: (o.onionOpasitas ?? 38) / 100,
        loop: !!o.onionLoop,
      });
      ctx.imageSmoothingEnabled = false;
      for (const item of list) {
        const bufO = buatBufferOnionTint(p, item.frameIdx, item.tint, item.opasitas);
        new Uint32Array(onionImgData.data.buffer).set(bufO);
        offOnionCtx.putImageData(onionImgData, 0, 0);
        ctx.drawImage(offOnionCv, panX, panY, cw, ch);
      }
    };
    if (!o.onionDiAtas) gambarOnion();

    /* Blit kanvas piksel tajam */
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(offCv, panX, panY, cw, ch);

    /* Fase 7: Overlay Diagnostik Clean-Up Live (Jaggies, Doubles, Orphans, Banding) */
    if (o.cekCleanUp) {
      const ck = `${versiRender}:${p.frameAktif}:${p.lebar}x${p.tinggi}`;
      if (!diagCache || diagCache.kunci !== ck) {
        diagCache = { kunci: ck, data: deteksiCleanUp(komp, p.lebar, p.tinggi) };
      }
      const dg = diagCache.data;
      const lw = Math.max(1, Math.min(2, zoom * 0.14));
      ctx.save();
      ctx.lineWidth = lw;
      if (dg.banding.length) {
        ctx.fillStyle = 'rgba(167, 139, 250, 0.34)';
        for (const pt of dg.banding) ctx.fillRect(panX + pt.x * zoom, panY + pt.y * zoom, zoom, zoom);
      }
      if (dg.jaggies.length) {
        ctx.strokeStyle = 'rgba(244, 114, 182, 0.92)';
        for (const pt of dg.jaggies) ctx.strokeRect(panX + pt.x * zoom + 0.5, panY + pt.y * zoom + 0.5, Math.max(1, zoom - 1), Math.max(1, zoom - 1));
      }
      if (dg.doubles.length) {
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.96)';
        for (const pt of dg.doubles) ctx.strokeRect(panX + pt.x * zoom + 0.5, panY + pt.y * zoom + 0.5, Math.max(1, zoom - 1), Math.max(1, zoom - 1));
      }
      if (dg.orphans.length) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.48)';
        ctx.strokeStyle = '#38bdf8';
        for (const pt of dg.orphans) {
          ctx.fillRect(panX + pt.x * zoom, panY + pt.y * zoom, zoom, zoom);
          ctx.strokeRect(panX + pt.x * zoom + 0.5, panY + pt.y * zoom + 0.5, Math.max(1, zoom - 1), Math.max(1, zoom - 1));
        }
      }
      ctx.restore();
    }

    if (o.onionDiAtas) gambarOnion();

    /* Fase 3: Reference Image Overlay (di atas piksel untuk tracing) */
    if (refImg && o.refTampil && o.refDiAtas) {
      ctx.save();
      ctx.globalAlpha = Math.max(0.05, Math.min(0.95, (o.refOpacity ?? 45) / 100));
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(refImg, panX, panY, cw, ch);
      ctx.restore();
    }

    /* Pratinjau bentuk live (Garis / Persegi / Elips / Poligon — menghormati Simetri, Ukuran Kuas, & Tiled Wrap!) */
    if (titikPratinjau.length) {
      ctx.fillStyle = u32KeHex(warnaAktif(bentukAwal?.sekunder), true);
      const alatPrat = bentukAwal?.alat || o.alat;
      const uk = o.isiBentuk && alatPrat !== 'garis' ? 1 : Math.max(1, Math.min(16, Math.round(o.ukuranKuas) || 1));
      const offK = Math.floor((uk - 1) / 2);
      const rad = uk / 2;
      const rad2 = rad * rad;
      const wrap = !!o.tiledMode;
      for (const [px, py] of titikPratinjau) {
        for (const [sx, sy] of daftarSimetri(p, o, px, py)) {
          if (uk === 1) {
            let rx = sx, ry = sy;
            if (wrap) { rx = ((rx % p.lebar) + p.lebar) % p.lebar; ry = ((ry % p.tinggi) + p.tinggi) % p.tinggi; }
            else if (rx < 0 || ry < 0 || rx >= p.lebar || ry >= p.tinggi) continue;
            if (seleksiMask && !seleksiMask[ry * p.lebar + rx]) continue;
            ctx.fillRect(panX + rx * zoom, panY + ry * zoom, zoom, zoom);
          } else {
            for (let dy = 0; dy < uk; dy++) {
              let ry = sy - offK + dy;
              if (wrap) ry = ((ry % p.tinggi) + p.tinggi) % p.tinggi;
              else if (ry < 0 || ry >= p.tinggi) continue;
              for (let dx = 0; dx < uk; dx++) {
                if (o.bentukKuas === 'bulat') {
                  const rxC = dx + 0.5 - rad, ryC = dy + 0.5 - rad;
                  if (rxC * rxC + ryC * ryC > rad2 + 0.15) continue;
                }
                let rx = sx - offK + dx;
                if (wrap) rx = ((rx % p.lebar) + p.lebar) % p.lebar;
                else if (rx < 0 || rx >= p.lebar) continue;
                if (seleksiMask && !seleksiMask[ry * p.lebar + rx]) continue;
                ctx.fillRect(panX + rx * zoom, panY + ry * zoom, zoom, zoom);
              }
            }
          }
        }
      }
    }

    /* Fase 6 · P6.2: Overlay Grid Tilemap & kotak sel target */
    if (o.alat === 'tilemap' || o.tileGridTampil) {
      const ts = Math.max(4, Math.min(64, Math.round(o.tileUkuran) || 16));
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      for (let gx = ts; gx < p.lebar; gx += ts) {
        const sx = Math.round(panX + gx * zoom) + 0.5;
        ctx.moveTo(sx, panY);
        ctx.lineTo(sx, panY + ch);
      }
      for (let gy = ts; gy < p.tinggi; gy += ts) {
        const sy = Math.round(panY + gy * zoom) + 0.5;
        ctx.moveTo(panX, sy);
        ctx.lineTo(panX + cw, sy);
      }
      ctx.stroke();

      if (o.alat === 'tilemap' && kursor.valid) {
        const tx = Math.floor(kursor.x / ts);
        const ty = Math.floor(kursor.y / ts);
        ctx.strokeStyle = o.tileHapusMode ? '#f87171' : '#38bdf8';
        ctx.lineWidth = 2;
        ctx.strokeRect(panX + tx * ts * zoom + 1, panY + ty * ts * zoom + 1, ts * zoom - 2, ts * zoom - 2);
      }
      ctx.restore();
    }

    /* Pratinjau garis vektor Gradient Dither */
    if (o.alat === 'grad-dither' && sedangGambar && bentukAwal && gradienAkhir) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.moveTo(panX + (bentukAwal.x + 0.5) * zoom, panY + (bentukAwal.y + 0.5) * zoom);
      ctx.lineTo(panX + (gradienAkhir.x + 0.5) * zoom, panY + (gradienAkhir.y + 0.5) * zoom);
      ctx.stroke();
      ctx.restore();
    }

    /* Pixel Grid adaptif (tampil halus saat zoom >= 5) */
    if (o.tampilGrid && zoom >= 5) {
      ctx.strokeStyle = 'rgba(255,255,255,0.09)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 1; x < p.lebar; x++) {
        const lx = Math.round(panX + x * zoom) + 0.5;
        ctx.moveTo(lx, panY); ctx.lineTo(lx, panY + ch);
      }
      for (let y = 1; y < p.tinggi; y++) {
        const ly = Math.round(panY + y * zoom) + 0.5;
        ctx.moveTo(panX, ly); ctx.lineTo(panX + cw, ly);
      }
      ctx.stroke();
    }

    /* Sub-Grid Tile 8×8 atau 16×16 */
    if (o.subGrid > 0 && zoom >= 2.5) {
      ctx.strokeStyle = 'rgba(96,165,250,0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = o.subGrid; x < p.lebar; x += o.subGrid) {
        const lx = Math.round(panX + x * zoom) + 0.5;
        ctx.moveTo(lx, panY); ctx.lineTo(lx, panY + ch);
      }
      for (let y = o.subGrid; y < p.tinggi; y += o.subGrid) {
        const ly = Math.round(panY + y * zoom) + 0.5;
        ctx.moveTo(panX, ly); ctx.lineTo(panX + cw, ly);
      }
      ctx.stroke();
    }

    /* Fase 3: Isometric Grid 2:1 (slope ±0.5) */
    if (o.isoGrid && zoom >= 2) {
      const step = Math.max(8, o.subGrid || 16);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let off = -p.tinggi * 2; off <= p.lebar + p.tinggi * 2; off += step) {
        /* Garis turun ke kanan (slope +0.5) */
        ctx.moveTo(panX + off * zoom, panY);
        ctx.lineTo(panX + (off + p.tinggi * 2) * zoom, panY + ch);
        /* Garis turun ke kiri (slope -0.5) */
        ctx.moveTo(panX + off * zoom, panY);
        ctx.lineTo(panX + (off - p.tinggi * 2) * zoom, panY + ch);
      }
      ctx.stroke();
    }

    /* Fase 8 · P8.6: Panduan Komposisi, Perspektif 1/2/3 Titik & Anatomi 8-Kepala */
    if (o.guideThirds) {
      ctx.save();
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(panX + cw / 3, panY); ctx.lineTo(panX + cw / 3, panY + ch);
      ctx.moveTo(panX + (cw * 2) / 3, panY); ctx.lineTo(panX + (cw * 2) / 3, panY + ch);
      ctx.moveTo(panX, panY + ch / 3); ctx.lineTo(panX + cw, panY + ch / 3);
      ctx.moveTo(panX, panY + (ch * 2) / 3); ctx.lineTo(panX + cw, panY + (ch * 2) / 3);
      ctx.stroke();
      ctx.restore();
    }
    if (o.guideGolden) {
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.52)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(panX + cw * 0.382, panY); ctx.lineTo(panX + cw * 0.382, panY + ch);
      ctx.moveTo(panX + cw * 0.618, panY); ctx.lineTo(panX + cw * 0.618, panY + ch);
      ctx.moveTo(panX, panY + ch * 0.382); ctx.lineTo(panX + cw, panY + ch * 0.382);
      ctx.moveTo(panX, panY + ch * 0.618); ctx.lineTo(panX + cw, panY + ch * 0.618);
      ctx.stroke();
      ctx.restore();
    }
    if (o.guideSafe) {
      ctx.save();
      ctx.strokeStyle = 'rgba(134, 239, 172, 0.62)';
      ctx.lineWidth = 1.1;
      ctx.setLineDash([5, 3]);
      ctx.strokeRect(panX + cw * 0.1, panY + ch * 0.1, cw * 0.8, ch * 0.8);
      ctx.restore();
    }
    if (o.guideAnatomi) {
      ctx.save();
      ctx.strokeStyle = 'rgba(244, 114, 182, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      // Garis tengah vertikal (tulang punggung) + 8 garis proporsi kepala
      ctx.moveTo(panX + cw / 2, panY); ctx.lineTo(panX + cw / 2, panY + ch);
      for (let hIdx = 1; hIdx < 8; hIdx++) {
        const gy = panY + (ch * hIdx) / 8;
        ctx.moveTo(panX + cw * 0.18, gy);
        ctx.lineTo(panX + cw * 0.82, gy);
      }
      ctx.stroke();
      ctx.restore();
    }
    if (o.guidePersp > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(129, 140, 248, 0.45)';
      ctx.lineWidth = 1;
      const hy = panY + ch * 0.48;
      const vps = o.guidePersp === 1
        ? [[panX + cw / 2, hy]]
        : o.guidePersp === 2
          ? [[panX - cw * 0.18, hy], [panX + cw * 1.18, hy]]
          : [[panX - cw * 0.18, hy], [panX + cw * 1.18, hy], [panX + cw / 2, panY + ch * 1.35]];
      ctx.beginPath();
      ctx.moveTo(panX, hy); ctx.lineTo(panX + cw, hy);
      for (const [vx, vy] of vps) {
        for (let r = 0; r < 10; r++) {
          const ang = (r / 10) * Math.PI * 2;
          ctx.moveTo(vx, vy);
          ctx.lineTo(vx + Math.cos(ang) * cw * 1.8, vy + Math.sin(ang) * ch * 1.8);
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    /* Fase 9 · P9.2: Overlay Pivot, Hitbox/Hurtbox/Socket & 9-Slice Guides */
    if (o.tampilPivotHitbox && p.pivot) {
      ctx.save();
      const px = panX + p.pivot.x * zoom;
      const py = panY + p.pivot.y * zoom;
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px - 6, py); ctx.lineTo(px + 6, py);
      ctx.moveTo(px, py - 6); ctx.lineTo(px, py + 6);
      ctx.stroke();
      for (const hb of (p.hitboxes || [])) {
        ctx.strokeStyle = hb.jenis === 'hurtbox' ? '#38bdf8' : hb.jenis === 'socket' ? '#facc15' : '#f43f5e';
        ctx.strokeRect(panX + hb.x * zoom, panY + hb.y * zoom, hb.w * zoom, hb.h * zoom);
      }
      const ns = p.nineSlice;
      if (ns && (ns.l || ns.r || ns.t || ns.b)) {
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.72)';
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        if (ns.l) { ctx.moveTo(panX + ns.l * zoom, panY); ctx.lineTo(panX + ns.l * zoom, panY + ch); }
        if (ns.r) { ctx.moveTo(panX + (p.lebar - ns.r) * zoom, panY); ctx.lineTo(panX + (p.lebar - ns.r) * zoom, panY + ch); }
        if (ns.t) { ctx.moveTo(panX, panY + ns.t * zoom); ctx.lineTo(panX + cw, panY + ns.t * zoom); }
        if (ns.b) { ctx.moveTo(panX, panY + (p.tinggi - ns.b) * zoom); ctx.lineTo(panX + cw, panY + (p.tinggi - ns.b) * zoom); }
        ctx.stroke();
      }
      ctx.restore();
    }

    /* Fase 3: Garis Panduan Sumbu Simetri Real-Time */
    if (o.simetri && o.simetri !== 'off') {
      const sx = Number.isFinite(o.simetriX) ? o.simetriX : p.lebar / 2;
      const sy = Number.isFinite(o.simetriY) ? o.simetriY : p.tinggi / 2;
      const gx = panX + sx * zoom;
      const gy = panY + sy * zoom;
      ctx.save();
      ctx.strokeStyle = 'rgba(244, 114, 182, 0.78)';
      ctx.lineWidth = 1.25;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      if (o.simetri === 'h' || o.simetri === 'hv') {
        ctx.moveTo(gx, panY); ctx.lineTo(gx, panY + ch);
      }
      if (o.simetri === 'v' || o.simetri === 'hv') {
        ctx.moveTo(panX, gy); ctx.lineTo(panX + cw, gy);
      }
      if (o.simetri === 'diag') {
        const d = Math.max(cw, ch);
        ctx.moveTo(gx - d, gy - d); ctx.lineTo(gx + d, gy + d);
        ctx.moveTo(gx - d, gy + d); ctx.lineTo(gx + d, gy - d);
      }
      if (o.simetri === 'radial') {
        const n = Math.max(3, Math.min(12, o.simetriSegmen || 6));
        const rad = Math.hypot(cw, ch);
        for (let k = 0; k < n; k++) {
          const ang = (k * Math.PI * 2) / n;
          ctx.moveTo(gx, gy);
          ctx.lineTo(gx + Math.cos(ang) * rad, gy + Math.sin(ang) * rad);
        }
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(gx, gy, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    /* Bingkai tepi kanvas */
    ctx.strokeStyle = 'rgba(255,255,255,0.24)';
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(panX) + 0.5, Math.round(panY) + 0.5, Math.round(cw), Math.round(ch));

    /* Fase 2: Gambar Garis Marching Ants untuk Seleksi Aktif / Pratinjau Seleksi / Lasso / Floating */
    const segAktif = pratinjauSelMask ? ekstrakTepiMask(pratinjauSelMask, p.lebar, p.tinggi) : tepiSeleksi;
    if (segAktif.length && !floating) {
      gambarMarchingAnts(segAktif, '#ffffff', '#090b10');
    }
    if (lassoTitik.length >= 2) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(panX + (lassoTitik[0][0] + 0.5) * zoom, panY + (lassoTitik[0][1] + 0.5) * zoom);
      for (let i = 1; i < lassoTitik.length; i++) {
        ctx.lineTo(panX + (lassoTitik[i][0] + 0.5) * zoom, panY + (lassoTitik[i][1] + 0.5) * zoom);
      }
      ctx.stroke();
      ctx.restore();
    }
    if (floating) {
      const fx = panX + floating.x * zoom;
      const fy = panY + floating.y * zoom;
      const fw = floating.frag.w * zoom;
      const fh = floating.frag.h * zoom;
      ctx.save();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#090b10';
      ctx.strokeRect(fx + 0.5, fy + 0.5, fw, fh);
      ctx.strokeStyle = '#38bdf8';
      ctx.setLineDash([5, 3]);
      ctx.lineDashOffset = -antsPhase;
      ctx.strokeRect(fx + 0.5, fy + 0.5, fw, fh);
      ctx.restore();
    }

    /* Kursor piksel aktif (hover desktop atau Mode Kursor Presisi HP) */
    const pos = o.modePresisi ? kursorPresisi : (kursor.valid ? kursor : null);
    if (pos && pos.x >= 0 && pos.y >= 0 && pos.x < p.lebar && pos.y < p.tinggi) {
      if (o.alat === 'stamp' && stampAktif) {
        const ox = pos.x - Math.floor(stampAktif.w / 2);
        const oy = pos.y - Math.floor(stampAktif.h / 2);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(panX + ox * zoom + 0.5, panY + oy * zoom + 0.5, stampAktif.w * zoom - 1, stampAktif.h * zoom - 1);
        ctx.setLineDash([]);
      } else {
        const kuasAktif = o.alat === 'pensil' || o.alat === 'hapus' || o.alat === 'dither' || o.alat === 'shading';
        const sz = kuasAktif ? o.ukuranKuas : 1;
        const off = Math.floor((sz - 1) / 2);
        const rx = panX + (pos.x - off) * zoom;
        const ry = panY + (pos.y - off) * zoom;
        const rw = sz * zoom;
        ctx.strokeStyle = o.modePresisi ? '#38bdf8' : 'rgba(255,255,255,0.9)';
        ctx.lineWidth = o.modePresisi ? 2 : 1.2;
        ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rw - 1);
        ctx.strokeStyle = 'rgba(0,0,0,0.65)';
        ctx.lineWidth = 1;
        ctx.strokeRect(rx - 0.5, ry - 0.5, rw + 1, rw + 1);

        if (o.modePresisi) {
          const cx = panX + (pos.x + 0.5) * zoom;
          const cy = panY + (pos.y + 0.5) * zoom;
          ctx.strokeStyle = 'rgba(56,189,248,0.85)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(cx - rw * 0.85, cy); ctx.lineTo(cx - rw * 0.55, cy);
          ctx.moveTo(cx + rw * 0.55, cy); ctx.lineTo(cx + rw * 0.85, cy);
          ctx.moveTo(cx, cy - rw * 0.85); ctx.lineTo(cx, cy - rw * 0.55);
          ctx.moveTo(cx, cy + rw * 0.55); ctx.lineTo(cx, cy + rw * 0.85);
          ctx.stroke();
        }
      }
    }

    ctx.restore();
    renderMiniPreview(p);
    renderLoupe(p, o);
  }

  function gambarMarchingAnts(segmen, warnaA, warnaB) {
    ctx.save();
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    for (const [x0, y0, x1, y1] of segmen) {
      ctx.moveTo(Math.round(panX + x0 * zoom) + 0.5, Math.round(panY + y0 * zoom) + 0.5);
      ctx.lineTo(Math.round(panX + x1 * zoom) + 0.5, Math.round(panY + y1 * zoom) + 0.5);
    }
    ctx.strokeStyle = warnaB;
    ctx.stroke();
    ctx.setLineDash([4, 4]);
    ctx.lineDashOffset = -antsPhase;
    ctx.strokeStyle = warnaA;
    ctx.stroke();
    ctx.restore();
  }

  function renderMiniPreview(p) {
    if (!previewEl || previewEl.hidden) return;
    const cv = previewEl.querySelector('canvas');
    if (!cv) return;
    const maxSisi = 88;
    const fitRatio = maxSisi / Math.max(p.lebar, p.tinggi);
    const downscale = fitRatio < 1;
    const effScale = downscale ? fitRatio : Math.min(skalaMini, Math.floor(fitRatio) || 1);
    const cssW = Math.max(1, Math.round(p.lebar * effScale));
    const cssH = Math.max(1, Math.round(p.tinggi * effScale));
    /* Backing store DPR-aware & nearest-neighbor murni agar pratinjau pixel art selalu tajam (tidak buram di layar HiDPI/HP). */
    const dprPrev = Math.min(3, window.devicePixelRatio || 1);
    let bufW, bufH;
    if (downscale) {
      /* Untuk kanvas besar (mis. 256×256), pertahankan piksel asli hingga 512px supaya 1:1 tajam pada layar DPR 2–3×. */
      const batas = Math.max(Math.round(maxSisi * dprPrev), Math.min(512, Math.max(p.lebar, p.tinggi)));
      const rBuf = Math.min(1, batas / Math.max(p.lebar, p.tinggi));
      bufW = Math.max(1, Math.round(p.lebar * rBuf));
      bufH = Math.max(1, Math.round(p.tinggi * rBuf));
    } else {
      const skalaInt = Math.max(1, Math.round(effScale * dprPrev));
      bufW = Math.max(1, p.lebar * skalaInt);
      bufH = Math.max(1, p.tinggi * skalaInt);
    }
    if (cv.width !== bufW || cv.height !== bufH) { cv.width = bufW; cv.height = bufH; }
    cv.style.width = `${cssW}px`;
    cv.style.height = `${cssH}px`;
    const mctx = cv.getContext('2d');
    mctx.clearRect(0, 0, bufW, bufH);
    mctx.imageSmoothingEnabled = false;
    mctx.drawImage(offCv, 0, 0, bufW, bufH);
    const lbl = previewEl.querySelector('#px-mini-sc');
    if (lbl) lbl.textContent = downscale ? 'Fit' : `${effScale}×`;
  }

  function renderLoupe(p, o) {
    if (!loupeEl) return;
    const tampil = !!o.modePresisi;
    loupeEl.hidden = !tampil;
    if (!tampil) return;
    const cv = loupeEl.querySelector('canvas');
    if (!cv) return;
    const radius = 3;
    const sel = 12;
    const sisi = (radius * 2 + 1) * sel;
    if (cv.width !== sisi || cv.height !== sisi) { cv.width = sisi; cv.height = sisi; }
    const lctx = cv.getContext('2d');
    lctx.fillStyle = '#181b22';
    lctx.fillRect(0, 0, sisi, sisi);
    const komp = komposisiFrame(p, p.frameAktif, { sisipFloating: floating });
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const px = kursorPresisi.x + dx;
        const py = kursorPresisi.y + dy;
        const sx = (dx + radius) * sel;
        const sy = (dy + radius) * sel;
        lctx.fillStyle = ((dx + dy) & 1) ? '#252932' : '#1d2129';
        lctx.fillRect(sx, sy, sel, sel);
        if (px >= 0 && py >= 0 && px < p.lebar && py < p.tinggi) {
          const u = komp[py * p.lebar + px];
          if (u >>> 24) {
            lctx.fillStyle = u32KeHex(u, true);
            lctx.fillRect(sx, sy, sel, sel);
          }
        }
      }
    }
    const mid = radius * sel;
    lctx.strokeStyle = '#38bdf8';
    lctx.lineWidth = 2;
    lctx.strokeRect(mid + 1, mid + 1, sel - 2, sel - 2);
  }

  /* ── Pointer Events (Mouse + Touch + Pinch 2 Jari + Mode Presisi) ── */
  function onPointerDown(e) {
    if (e.target !== canvasEl) return;
    e.preventDefault();
    canvasEl.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size >= 2) {
      abstainSetelahPinch = true;
      if (sedangGambar) {
        const p = getProyek();
        if (p && snapshotSebelum) ambilCelAktif(p).buf.set(snapshotSebelum);
        sedangGambar = false;
        snapshotSebelum = null;
        titikPratinjau = [];
        pratinjauSelMask = null;
        lassoTitik = [];
        gradienAkhir = null;
        sudahDisentuhShading = null;
      }
      /* Fase 6 · P6.5: Lacak ketukan 2 jari (Undo) & 3 jari (Redo) tanpa mengganggu Pinch */
      if (!multiTap) {
        multiTap = { mulaiMs: Date.now(), maksJari: pointers.size, awal: new Map(), batal: false };
        for (const [pid, pt] of pointers.entries()) multiTap.awal.set(pid, { x: pt.x, y: pt.y });
      } else {
        multiTap.maksJari = Math.max(multiTap.maksJari, pointers.size);
        if (!multiTap.awal.has(e.pointerId)) multiTap.awal.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const rect = canvasEl.getBoundingClientRect();
        gesturePinch = {
          dist: Math.hypot(b.x - a.x, b.y - a.y) || 1,
          midX: (a.x + b.x) / 2 - rect.left,
          midY: (a.y + b.y) / 2 - rect.top,
          zoomAwal: zoom,
          panXAwal: panX,
          panYAwal: panY,
        };
      } else {
        gesturePinch = null;
      }
      return;
    }

    const o = getOpsi();
    const { x, y, lx, ly } = layarKePiksel(e.clientX, e.clientY);
    kursor = { x, y, valid: true };

    if (e.button === 1 || spaceTahan || o.alat === 'tangan') {
      sedangPan = true;
      panAwal = { x: lx, y: ly, px: panX, py: panY };
      return;
    }

    if (o.modePresisi && e.pointerType !== 'mouse') {
      presisiTerakhir = { x: e.clientX, y: e.clientY, fx: kursorPresisi.x, fy: kursorPresisi.y };
      return;
    }

    mulaiGoresan(x, y, { sekunder: e.button === 2 });
    kirimStatus();
  }

  function onPointerMove(e) {
    if (pointers.has(e.pointerId)) {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (multiTap && !multiTap.batal) {
        const p0 = multiTap.awal.get(e.pointerId);
        if (p0 && Math.hypot(e.clientX - p0.x, e.clientY - p0.y) > 14) multiTap.batal = true;
      }
    }

    if (gesturePinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const rect = canvasEl.getBoundingClientRect();
      const dist = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const midX = (a.x + b.x) / 2 - rect.left;
      const midY = (a.y + b.y) / 2 - rect.top;
      const zBaru = Math.max(1, Math.min(64, gesturePinch.zoomAwal * (dist / gesturePinch.dist)));
      const px = (gesturePinch.midX - gesturePinch.panXAwal) / gesturePinch.zoomAwal;
      const py = (gesturePinch.midY - gesturePinch.panYAwal) / gesturePinch.zoomAwal;
      zoom = zBaru;
      panX = midX - px * zoom;
      panY = midY - py * zoom;
      kirimStatus();
      jadwalRender();
      return;
    }

    if (abstainSetelahPinch) return;

    const { x, y, lx, ly } = layarKePiksel(e.clientX, e.clientY);
    const p = getProyek();
    const oMov = getOpsi();
    /* Pratinjau live kurva Bézier saat memilih titik akhir / titik lengkung */
    if (!sedangGambar && oMov.alat === 'bezier' && bezierTitik.length > 0 && p) {
      if (bezierTitik.length === 1) {
        titikPratinjau = titikGaris(bezierTitik[0][0], bezierTitik[0][1], x, y);
      } else if (bezierTitik.length === 2) {
        titikPratinjau = titikBezierKuadrat(bezierTitik[0], [x, y], bezierTitik[1], { pixelPerfect: !!oMov.pixelPerfect });
      }
      jadwalRender();
    }
    const o = getOpsi();

    if (sedangPan && panAwal) {
      panX = panAwal.px + (lx - panAwal.x);
      panY = panAwal.py + (ly - panAwal.y);
      jadwalRender();
      return;
    }

    if (o.modePresisi && presisiTerakhir && pointers.size === 1 && e.pointerType !== 'mouse' && p) {
      const sens = Math.max(10, Math.min(22, zoom));
      const nx = Math.max(0, Math.min(p.lebar - 1, Math.round(presisiTerakhir.fx + (e.clientX - presisiTerakhir.x) / sens)));
      const ny = Math.max(0, Math.min(p.tinggi - 1, Math.round(presisiTerakhir.fy + (e.clientY - presisiTerakhir.y) / sens)));
      if (nx !== kursorPresisi.x || ny !== kursorPresisi.y) {
        kursorPresisi.x = nx;
        kursorPresisi.y = ny;
        if (presisiTahanGambar && (sedangGambar || sedangGeserFloat)) lanjutGoresan(nx, ny);
        kirimStatus();
        jadwalRender();
      }
      return;
    }

    kursor = { x, y, valid: !!(p && x >= 0 && y >= 0 && x < p.lebar && y < p.tinggi) };
    if (sedangGambar || sedangGeserFloat) lanjutGoresan(x, y);
    kirimStatus();
    jadwalRender();
  }

  function onPointerUp(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) gesturePinch = null;
    if (pointers.size === 0) {
      if (multiTap && !multiTap.batal && (Date.now() - multiTap.mulaiMs) <= 280) {
        if (multiTap.maksJari === 2 && typeof onGestureUndo === 'function') onGestureUndo();
        else if (multiTap.maksJari >= 3 && typeof onGestureRedo === 'function') onGestureRedo();
      }
      multiTap = null;
      abstainSetelahPinch = false;
    }
    if (sedangPan && pointers.size === 0) { sedangPan = false; panAwal = null; }
    presisiTerakhir = null;
    if ((sedangGambar || sedangGeserFloat) && !presisiTahanGambar) akhiriGoresan();
  }

  function onWheel(e) {
    e.preventDefault();
    const rect = canvasEl.getBoundingClientRect();
    const faktor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
    aturZoom(zoom * faktor, e.clientX - rect.left, e.clientY - rect.top);
  }

  function onContextMenu(e) { e.preventDefault(); }
  function onDblClick() {
    if (getOpsi().alat === 'poligon' && poligonVerteks.length >= 2) terapkanPoligon(false);
  }

  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => sesuaikanUkuranStage()) : null;
  if (ro) ro.observe(stageEl);

  canvasEl.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  canvasEl.addEventListener('wheel', onWheel, { passive: false });
  canvasEl.addEventListener('contextmenu', onContextMenu);
  canvasEl.addEventListener('dblclick', onDblClick);

  muatUlangUkuranOffscreen();
  sesuaikanUkuranStage();

  return {
    fitLayar,
    segarkan() { versiRender++; normalCache = null; muatUlangUkuranOffscreen(); jadwalRender(); },
    zoomIn() { aturZoom(zoom * 1.25); },
    zoomOut() { aturZoom(zoom / 1.25); },
    zoom100() { aturZoom(4); },
    gantiSkalaMini() {
      skalaMini = skalaMini === 1 ? 2 : skalaMini === 2 ? 4 : 1;
      jadwalRender();
      return skalaMini;
    },
    setModifier({ space, alt, shift }) {
      if (space !== undefined) spaceTahan = space;
      if (alt !== undefined) altTahan = alt;
      if (shift !== undefined) shiftTahan = shift;
    },
    presisiTekanMulai() {
      presisiTahanGambar = true;
      mulaiGoresan(kursorPresisi.x, kursorPresisi.y, { sekunder: false });
      kirimStatus();
    },
    presisiTekanSelesai() {
      presisiTahanGambar = false;
      akhiriGoresan();
    },
    terapkanPoligon: () => terapkanPoligon(false),
    batalPoligon,
    adaPoligonAktif: () => poligonVerteks.length > 0,
    /* API Seleksi & Transformasi Fase 2 */
    adaSeleksi: () => !!(seleksiMask || floating),
    adaFloating: () => !!floating,
    adaClipboard: () => !!clipboardFrag,
    bboxSeleksi() {
      const p = getProyek();
      if (!p) return null;
      if (floating) return { x: Math.round(floating.x), y: Math.round(floating.y), w: floating.frag.w, h: floating.frag.h };
      return seleksiMask ? hitungBboxMask(seleksiMask, p.lebar, p.tinggi) : null;
    },
    komitFloating,
    batalFloating,
    pilihSemua,
    batalSeleksi,
    inversiSeleksi,
    salinSeleksi,
    potongSeleksi,
    tempelClipboard,
    muatFragmenKeFloating,
    hapusSeleksi,
    nudge,
    terapkanTransformasi,
    /* API Alat Artistik & Viewport Fase 3 */
    buatStampDariKanvas,
    adaStamp: () => !!stampAktif,
    infoStamp: () => (stampAktif ? `${stampAktif.w}×${stampAktif.h}` : ''),
    setGambarReferensi(img) { refImg = img || null; jadwalRender(); },
    adaReferensi: () => !!refImg,
    terapkanEfek,
    /* API Finishing & Color Mastering Fase 7 */
    getSeleksiMask: () => (seleksiMask ? new Uint8Array(seleksiMask) : null),
    ambilDiagCleanUp,
    terapkanOperasiBatch,
    /* API Game-Dev & Smart Tools Fase 8 */
    batalBezier() { bezierTitik = []; titikPratinjau = []; jadwalRender(); },
    adaBezierAktif: () => bezierTitik.length > 0,
    setNormalCacheDirty() { normalCache = null; jadwalRender(); },
    hancurkan() {
      if (rafId) cancelAnimationFrame(rafId);
      if (antsTimer) clearInterval(antsTimer);
      if (ro) ro.disconnect();
      canvasEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      canvasEl.removeEventListener('wheel', onWheel);
      canvasEl.removeEventListener('contextmenu', onContextMenu);
      canvasEl.removeEventListener('dblclick', onDblClick);
    },
  };
}
