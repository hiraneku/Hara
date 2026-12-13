/* Studio Piksel Hara — Viewport Kanvas Pro 60 FPS:
   - Render nearest-neighbor tajam (Uint32Array → Offscreen Canvas → Viewport)
   - Pinch-zoom & pan 2 jari presisi + Scroll zoom ke posisi kursor + Space-pan
   - Pixel Grid adaptif + Sub-Grid 8×8 + Checkerboard transparansi
   - Semua alat gambar inti (Pensil Pixel-Perfect, Penghapus, Garis, Persegi, Elips,
     Poligon multi-titik, Ember Cat Contiguous/Global, Pipet, Pengganti Warna, Tangan)
   - Mode Kursor Presisi (Trackpad + Loupe 7×7 + Tombol Jempol Gambar) untuk HP
   - Mini Live Preview 1× / 2× / 4× real-time */

import {
  ambilCelAktif, buatPatchDiff, tulisKuas, titikGaris, filterPixelPerfect,
  titikPersegi, titikElips, titikPoligon, floodFill, gantiWarnaCel, komposisiFrame,
} from './mesin.js?v=20261213083342';
import { u32KeHex } from './warna.js?v=20261213083342';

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
}) {
  const ctx = canvasEl.getContext('2d', { alpha: false });
  const offCv = document.createElement('canvas');
  const offCtx = offCv.getContext('2d');
  let imgData = null;

  /* Transformasi viewport: layarX = panX + px * zoom */
  let zoom = 14;
  let panX = 0;
  let panY = 0;
  let dpr = Math.min(2, window.devicePixelRatio || 1);
  let viewW = 1, viewH = 1;

  /* Interaksi pointer & gesture */
  const pointers = new Map();
  let gesturePinch = null;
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
  let rafId = 0;
  let skalaMini = 2;

  function jadwalRender() {
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      render();
    });
  }

  function muatUlangUkuranOffscreen() {
    const p = getProyek();
    if (!p) return;
    if (offCv.width !== p.lebar || offCv.height !== p.tinggi) {
      offCv.width = p.lebar;
      offCv.height = p.tinggi;
      imgData = offCtx.createImageData(p.lebar, p.tinggi);
    }
    kursorPresisi.x = Math.max(0, Math.min(p.lebar - 1, Math.floor(p.lebar / 2)));
    kursorPresisi.y = Math.max(0, Math.min(p.tinggi - 1, Math.floor(p.tinggi / 2)));
  }

  function sesuaikanUkuranStage() {
    const rect = stageEl.getBoundingClientRect();
    viewW = Math.max(100, Math.floor(rect.width));
    viewH = Math.max(100, Math.floor(rect.height));
    dpr = Math.min(2, window.devicePixelRatio || 1);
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
    const o = getOpsi();
    const pos = o.modePresisi ? kursorPresisi : kursor;
    let dimensi = '';
    if (bentukAwal && (o.alat === 'garis' || o.alat === 'persegi' || o.alat === 'elips')) {
      const [tx, ty] = kunciRasioShift(bentukAwal.x, bentukAwal.y, pos.x, pos.y, o.alat);
      dimensi = `${Math.abs(tx - bentukAwal.x) + 1}×${Math.abs(ty - bentukAwal.y) + 1}`;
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

  function mulaiGoresan(x, y, { sekunder = false } = {}) {
    const p = getProyek();
    const o = getOpsi();
    if (!p) return;
    const alat = altTahan ? 'pipet' : o.alat;
    const { buf, layer } = ambilCelAktif(p);
    if (layer.kunci && alat !== 'pipet' && alat !== 'tangan') return;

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
      const n = floodFill(buf, p.lebar, p.tinggi, x, y, warnaAktif(sekunder), { global: o.emberGlobal, toleransi: o.toleransi });
      if (n > 0) selesaiOperasi(sebelum);
      return;
    }

    if (alat === 'ganti-warna') {
      if (x < 0 || y < 0 || x >= p.lebar || y >= p.tinggi) return;
      const sebelum = buf.slice();
      const lama = buf[y * p.lebar + x];
      const n = gantiWarnaCel(buf, lama, warnaAktif(sekunder));
      if (n > 0) selesaiOperasi(sebelum);
      return;
    }

    if (alat === 'poligon') {
      /* Klik titik yang dekat titik awal (>= 3 verteks) → langsung tutup & gambar poligon */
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
    bentukAwal = { x, y, sekunder };

    if (alat === 'pensil' || alat === 'hapus') {
      const warna = alat === 'hapus' ? 0 : warnaAktif(sekunder);
      const timpa = alat === 'hapus' || ((warna >>> 24) === 255);
      tulisKuas(buf, p.lebar, p.tinggi, x, y, warna, { ukuran: o.ukuranKuas, bentuk: o.bentukKuas, timpa });
      jadwalRender();
    } else {
      perbaruiPratinjauBentuk(x, y);
    }
  }

  function lanjutGoresan(x, y) {
    if (!sedangGambar || !bentukAwal) return;
    const p = getProyek();
    const o = getOpsi();
    if (!p) return;
    const alat = o.alat;
    const { buf } = ambilCelAktif(p);

    if (alat === 'pensil' || alat === 'hapus') {
      const akhir = jalurMentah[jalurMentah.length - 1];
      if (akhir && akhir[0] === x && akhir[1] === y) return;
      const segmen = akhir ? titikGaris(akhir[0], akhir[1], x, y) : [[x, y]];
      for (let i = akhir ? 1 : 0; i < segmen.length; i++) jalurMentah.push(segmen[i]);

      const warna = alat === 'hapus' ? 0 : warnaAktif(bentukAwal.sekunder);
      const timpa = alat === 'hapus' || ((warna >>> 24) === 255);

      /* Jika Pixel-Perfect aktif pada kuas 1px, gambar ulang dari snapshot agar L-corner langsung hilang real-time! */
      if (o.pixelPerfect && o.ukuranKuas === 1 && snapshotSebelum) {
        buf.set(snapshotSebelum);
        const mulus = filterPixelPerfect(jalurMentah);
        for (const [px, py] of mulus) {
          tulisKuas(buf, p.lebar, p.tinggi, px, py, warna, { ukuran: 1, bentuk: o.bentukKuas, timpa });
        }
      } else {
        for (const [px, py] of segmen) {
          tulisKuas(buf, p.lebar, p.tinggi, px, py, warna, { ukuran: o.ukuranKuas, bentuk: o.bentukKuas, timpa });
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
    kirimStatus();
    jadwalRender();
  }

  function akhiriGoresan() {
    if (!sedangGambar) return;
    const p = getProyek();
    const o = getOpsi();
    sedangGambar = false;
    if (p && snapshotSebelum) {
      const { buf } = ambilCelAktif(p);
      if (titikPratinjau.length && (o.alat === 'garis' || o.alat === 'persegi' || o.alat === 'elips')) {
        const warna = warnaAktif(bentukAwal?.sekunder);
        const uk = o.isiBentuk && o.alat !== 'garis' ? 1 : o.ukuranKuas;
        for (const [px, py] of titikPratinjau) {
          tulisKuas(buf, p.lebar, p.tinggi, px, py, warna, { ukuran: uk, bentuk: o.bentukKuas });
        }
      }
      selesaiOperasi(snapshotSebelum);
    }
    snapshotSebelum = null;
    bentukAwal = null;
    jalurMentah = [];
    titikPratinjau = [];
    kirimStatus();
    jadwalRender();
  }

  function terapkanPoligon(sekunder = false) {
    const p = getProyek();
    const o = getOpsi();
    if (!p || poligonVerteks.length < 2) { batalPoligon(); return; }
    const { buf } = ambilCelAktif(p);
    const sebelum = buf.slice();
    const pts = titikPoligon(poligonVerteks, o.isiBentuk);
    const warna = warnaAktif(sekunder);
    const uk = o.isiBentuk ? 1 : o.ukuranKuas;
    for (const [px, py] of pts) {
      tulisKuas(buf, p.lebar, p.tinggi, px, py, warna, { ukuran: uk, bentuk: o.bentukKuas });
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
    const { kunci, buf } = ambilCelAktif(p);
    const patch = buatPatchDiff(kunci, sebelum, buf);
    if (patch) {
      riwayat.dorong(patch);
      p.diubah = Date.now();
      if (typeof onMutasi === 'function') onMutasi();
    }
    jadwalRender();
  }

  /* ── Render utama 60 FPS ── */
  function render() {
    const p = getProyek();
    const o = getOpsi();
    if (!p || !imgData) return;

    const komp = komposisiFrame(p);
    new Uint32Array(imgData.data.buffer).set(komp);
    offCtx.putImageData(imgData, 0, 0);

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    /* Latar gelap netral ruang kerja */
    ctx.fillStyle = '#0d0f14';
    ctx.fillRect(0, 0, viewW, viewH);

    const cw = p.lebar * zoom;
    const ch = p.tinggi * zoom;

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

    /* Blit kanvas piksel tajam */
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(offCv, panX, panY, cw, ch);

    /* Pratinjau bentuk live (Garis / Persegi / Elips / Poligon) */
    if (titikPratinjau.length) {
      ctx.fillStyle = u32KeHex(warnaAktif(bentukAwal?.sekunder), true);
      for (const [px, py] of titikPratinjau) {
        if (px < 0 || py < 0 || px >= p.lebar || py >= p.tinggi) continue;
        ctx.fillRect(panX + px * zoom, panY + py * zoom, zoom, zoom);
      }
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
    ctx.restore();

    /* Bingkai tepi kanvas */
    ctx.strokeStyle = 'rgba(255,255,255,0.24)';
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(panX) + 0.5, Math.round(panY) + 0.5, Math.round(cw), Math.round(ch));

    /* Kursor piksel aktif (hover desktop atau Mode Kursor Presisi HP) */
    const pos = o.modePresisi ? kursorPresisi : (kursor.valid ? kursor : null);
    if (pos && pos.x >= 0 && pos.y >= 0 && pos.x < p.lebar && pos.y < p.tinggi) {
      const sz = (o.alat === 'pensil' || o.alat === 'hapus') ? o.ukuranKuas : 1;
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
        /* Garis bidik crosshair halus di sekitar piksel target */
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

    ctx.restore();
    renderMiniPreview(p);
    renderLoupe(p, o);
  }

  function renderMiniPreview(p) {
    if (!previewEl || previewEl.hidden) return;
    const cv = previewEl.querySelector('canvas');
    if (!cv) return;
    const maxSisi = 92;
    const s = Math.max(1, Math.min(skalaMini, Math.floor(maxSisi / Math.max(p.lebar, p.tinggi)) || 1));
    const w = Math.min(maxSisi, p.lebar * s);
    const h = Math.min(maxSisi, p.tinggi * s);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const mctx = cv.getContext('2d');
    mctx.clearRect(0, 0, w, h);
    mctx.imageSmoothingEnabled = false;
    mctx.drawImage(offCv, 0, 0, w, h);
  }

  function renderLoupe(p, o) {
    if (!loupeEl) return;
    const tampil = !!o.modePresisi;
    loupeEl.hidden = !tampil;
    if (!tampil) return;
    const cv = loupeEl.querySelector('canvas');
    if (!cv) return;
    const radius = 3; // 7×7 piksel
    const sel = 12;
    const sisi = (radius * 2 + 1) * sel;
    if (cv.width !== sisi || cv.height !== sisi) { cv.width = sisi; cv.height = sisi; }
    const lctx = cv.getContext('2d');
    lctx.fillStyle = '#181b22';
    lctx.fillRect(0, 0, sisi, sisi);
    const komp = komposisiFrame(p);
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
    /* Sorot piksel tengah */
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

    /* 2 jari → Pinch Zoom & Pan 2 jari */
    if (pointers.size === 2) {
      if (sedangGambar) {
        /* Batalkan goresan tak sengaja saat mulai pinch */
        const p = getProyek();
        if (p && snapshotSebelum) ambilCelAktif(p).buf.set(snapshotSebelum);
        sedangGambar = false;
        snapshotSebelum = null;
        titikPratinjau = [];
      }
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
      return;
    }

    const o = getOpsi();
    const { x, y, lx, ly } = layarKePiksel(e.clientX, e.clientY);
    kursor = { x, y, valid: true };

    /* Klik tengah / Space tahan / Alat Tangan → Pan */
    if (e.button === 1 || spaceTahan || o.alat === 'tangan') {
      sedangPan = true;
      panAwal = { x: lx, y: ly, px: panX, py: panY };
      return;
    }

    /* Mode Kursor Presisi (HP): geser jari menggerakkan kursor crosshair tanpa menggambar langsung */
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

    const { x, y, lx, ly } = layarKePiksel(e.clientX, e.clientY);
    const p = getProyek();
    const o = getOpsi();

    if (sedangPan && panAwal) {
      panX = panAwal.px + (lx - panAwal.x);
      panY = panAwal.py + (ly - panAwal.y);
      jadwalRender();
      return;
    }

    /* Trackpad Mode Kursor Presisi (HP): geser jari memindahkan kursor 1 piksel per ~14px gerakan */
    if (o.modePresisi && presisiTerakhir && pointers.size === 1 && e.pointerType !== 'mouse' && p) {
      const sens = Math.max(10, Math.min(22, zoom));
      const nx = Math.max(0, Math.min(p.lebar - 1, Math.round(presisiTerakhir.fx + (e.clientX - presisiTerakhir.x) / sens)));
      const ny = Math.max(0, Math.min(p.tinggi - 1, Math.round(presisiTerakhir.fy + (e.clientY - presisiTerakhir.y) / sens)));
      if (nx !== kursorPresisi.x || ny !== kursorPresisi.y) {
        kursorPresisi.x = nx;
        kursorPresisi.y = ny;
        if (presisiTahanGambar && sedangGambar) lanjutGoresan(nx, ny);
        kirimStatus();
        jadwalRender();
      }
      return;
    }

    kursor = { x, y, valid: !!(p && x >= 0 && y >= 0 && x < p.lebar && y < p.tinggi) };
    if (sedangGambar) lanjutGoresan(x, y);
    kirimStatus();
    jadwalRender();
  }

  function onPointerUp(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) gesturePinch = null;
    if (sedangPan && pointers.size === 0) { sedangPan = false; panAwal = null; }
    presisiTerakhir = null;
    if (sedangGambar && !presisiTahanGambar) akhiriGoresan();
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
    segarkan() { muatUlangUkuranOffscreen(); jadwalRender(); },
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
    /* Aksi tombol jempol untuk Mode Kursor Presisi di HP */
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
    hancurkan() {
      if (rafId) cancelAnimationFrame(rafId);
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
