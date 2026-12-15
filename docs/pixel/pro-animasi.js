/* Studio Piksel Hara — Fase 9 (P9.1 & P9.2):
   Secondary Motion, Idle Bounce, Squash & Stretch, Smear Frames, Impact Flash,
   Camera Shake Preview, Multi-Frame Shift, Pivot/Hitbox/Hurtbox/Socket Metadata,
   dan Sinkronisasi Timeline ke Beat/BPM Musik Hara. */

import {
  kunciCel, resolveKunciCel, komposisiFrame, tambahLayer,
} from './mesin.js?v=20261215142436';
import { hexKeU32 } from './warna.js?v=20261215142436';

const getR = u => u & 255;
const getG = u => (u >>> 8) & 255;
const getB = u => (u >>> 16) & 255;
const getA = u => (u >>> 24) & 255;
const rgba = (r, g, b, a) => (((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0;

function buatIdFrameUnik(proyek) {
  const pakai = new Set(proyek.frame.map(f => f.id));
  let n = proyek.frame.length + 1;
  while (pakai.has(`F${n}`)) n++;
  return `F${n}`;
}

function ambilBufferLayerFrame(proyek, layerId, frameIdx) {
  const f = proyek.frame[frameIdx];
  if (!f) return new Uint32Array(proyek.lebar * proyek.tinggi);
  const k = resolveKunciCel(proyek, layerId, f.id);
  const b = proyek.cels[k];
  return b instanceof Uint32Array ? b.slice() : new Uint32Array(proyek.lebar * proyek.tinggi);
}

function salinLayerKeFrameBaru(proyek, frameIdBaru, srcFrameIdx, mutatorLayerAktif) {
  const fSrc = proyek.frame[srcFrameIdx];
  const lAktif = proyek.layer[proyek.layerAktif];
  for (const l of proyek.layer) {
    if (l.jenis && l.jenis !== 'pixel') continue;
    const kSrc = resolveKunciCel(proyek, l.id, fSrc.id);
    const kDst = kunciCel(l.id, frameIdBaru);
    const srcBuf = proyek.cels[kSrc];
    const salinan = srcBuf instanceof Uint32Array ? srcBuf.slice() : new Uint32Array(proyek.lebar * proyek.tinggi);
    proyek.cels[kDst] = (lAktif && l.id === lAktif.id && mutatorLayerAktif)
      ? mutatorLayerAktif(salinan, proyek.lebar, proyek.tinggi)
      : salinan;
  }
}

/* ── P9.1: Secondary Motion (Ayunan Rambut / Jubah / Ekor Phase-Lag Loop) ── */
export function geserWaveSekunder(src, w, h, {
  fase = 0,
  amplitudo = 1.6,
  yMulai = Math.floor(h * 0.45),
  arah = 'bawah', // 'bawah' | 'samping'
  gelombang = 1.0,
} = {}) {
  const out = new Uint32Array(w * h);
  const y0 = Math.max(0, Math.min(h - 1, Math.round(yMulai)));
  const span = Math.max(1, h - 1 - y0);
  const amp = Math.max(0.25, Math.min(8, Number(amplitudo) || 1.6));
  const freq = Math.max(0.25, Math.min(3, Number(gelombang) || 1));

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sx = x;
      let sy = y;
      if (arah === 'samping') {
        const tx = Math.max(0, x) / Math.max(1, w - 1);
        const lag = fase - tx * Math.PI * freq;
        sy = Math.round(y - Math.sin(lag) * amp * tx);
      } else if (y >= y0) {
        const t = (y - y0) / span;
        const lag = fase - t * Math.PI * freq;
        sx = Math.round(x - Math.sin(lag) * amp * t);
      }
      if (sx >= 0 && sx < w && sy >= 0 && sy < h) {
        out[y * w + x] = src[sy * w + sx];
      }
    }
  }
  return out;
}

export function hasilkanSecondaryMotion(proyek, {
  jumlahFrame = 4,
  amplitudo = 1.6,
  yMulai = null,
  arah = 'bawah',
  gelombang = 1.0,
  durasi = 110,
} = {}) {
  const n = Math.max(2, Math.min(12, Math.round(jumlahFrame) || 4));
  const idxAsal = proyek.frameAktif || 0;
  const startY = yMulai == null ? Math.floor(proyek.tinggi * 0.4) : Math.round(yMulai);
  const dibuat = [];
  for (let i = 1; i < n; i++) {
    const fId = buatIdFrameUnik(proyek);
    const fase = (i / n) * Math.PI * 2;
    salinLayerKeFrameBaru(proyek, fId, idxAsal, (buf, w, h) =>
      geserWaveSekunder(buf, w, h, { fase, amplitudo, yMulai: startY, arah, gelombang })
    );
    proyek.frame.splice(idxAsal + i, 0, { id: fId, durasi: Math.max(30, Math.round(durasi) || 110) });
    dibuat.push(fId);
  }
  proyek.diubah = Date.now();
  return dibuat;
}

/* ── P9.1: Idle Bounce / Breathing + Kedip Mata Otomatis ── */
export function transformSkalaJangkar(src, w, h, sx = 1, sy = 1, dy = 0) {
  const out = new Uint32Array(w * h);
  const cx = (w - 1) / 2;
  const baseY = h - 1;
  const invX = 1 / Math.max(0.25, sx);
  const invY = 1 / Math.max(0.25, sy);
  for (let y = 0; y < h; y++) {
    const py = Math.round(baseY + (y - dy - baseY) * invY);
    if (py < 0 || py >= h) continue;
    for (let x = 0; x < w; x++) {
      const px = Math.round(cx + (x - cx) * invX);
      if (px >= 0 && px < w) out[y * w + x] = src[py * w + px];
    }
  }
  return out;
}

export function hasilkanIdleBounce(proyek, {
  jumlahFrame = 4,
  kekuatan = 0.08,
  kedip = true,
  durasi = 160,
} = {}) {
  const n = Math.max(2, Math.min(8, Math.round(jumlahFrame) || 4));
  const amp = Math.max(0.02, Math.min(0.25, Number(kekuatan) || 0.08));
  const idxAsal = proyek.frameAktif || 0;
  const dibuat = [];
  for (let i = 1; i < n; i++) {
    const fId = buatIdFrameUnik(proyek);
    const wave = Math.sin((i / n) * Math.PI * 2);
    const sy = 1 + wave * amp;
    const sx = 1 - wave * amp * 0.5;
    const dy = wave > 0.35 ? -1 : 0;
    const isBlink = kedip && i === Math.floor(n / 2);
    salinLayerKeFrameBaru(proyek, fId, idxAsal, (buf, w, h) => {
      const out = transformSkalaJangkar(buf, w, h, sx, sy, dy);
      if (isBlink) {
        // Kedip lembut di area sepertiga atas konten (garis kelopak mata gelap tipis)
        let minY = h, maxY = -1, minX = w, maxX = -1;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            if (getA(out[y * w + x]) > 128) {
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
            }
          }
        }
        if (maxY - minY >= 6 && maxX - minX >= 4) {
          const ey = Math.min(h - 1, Math.round(minY + (maxY - minY) * 0.34));
          const spanW = maxX - minX;
          const xL = Math.round(minX + spanW * 0.25);
          const xR = Math.round(minX + spanW * 0.75);
          for (let x = xL; x <= xR; x++) {
            const c = out[ey * w + x];
            if (getA(c) > 0 && (x <= xL + 1 || x >= xR - 1)) {
              out[ey * w + x] = rgba(Math.round(getR(c) * 0.28), Math.round(getG(c) * 0.28), Math.round(getB(c) * 0.35), getA(c));
            }
          }
        }
      }
      return out;
    });
    proyek.frame.splice(idxAsal + i, 0, { id: fId, durasi: Math.max(40, Math.round(durasi) || 160) });
    dibuat.push(fId);
  }
  proyek.diubah = Date.now();
  return dibuat;
}

/* ── P9.1: Squash & Stretch Sequence (Volume-Preserving) ── */
export function hasilkanSquashStretch(proyek, { intensitas = 0.22, durasi = 80 } = {}) {
  const k = Math.max(0.08, Math.min(0.45, Number(intensitas) || 0.22));
  const phases = [
    { sy: 1 - k, sx: 1 / (1 - k), dy: 0 },     // antisipasi / squash
    { sy: 1 + k, sx: 1 / (1 + k), dy: -1 },    // loncat / stretch
    { sy: 1 - k * 0.45, sx: 1 / (1 - k * 0.45), dy: 0 }, // overshoot turun
  ];
  const idxAsal = proyek.frameAktif || 0;
  const dibuat = [];
  for (let i = 0; i < phases.length; i++) {
    const ph = phases[i];
    const fId = buatIdFrameUnik(proyek);
    salinLayerKeFrameBaru(proyek, fId, idxAsal, (buf, w, h) => transformSkalaJangkar(buf, w, h, ph.sx, ph.sy, ph.dy));
    proyek.frame.splice(idxAsal + 1 + i, 0, { id: fId, durasi: Math.max(30, Math.round(durasi) || 80) });
    dibuat.push(fId);
  }
  proyek.diubah = Date.now();
  return dibuat;
}

/* ── P9.1: Smear Frame Generator (Motion Streak / Echo) ── */
export function buatBufferSmear(src, w, h, { dx = 3, dy = 0, kekuatan = 0.7 } = {}) {
  const out = new Uint32Array(w * h);
  const steps = Math.max(2, Math.min(8, Math.max(Math.abs(dx), Math.abs(dy)) + 1));
  const str = Math.max(0.2, Math.min(1, Number(kekuatan) || 0.7));
  for (let s = steps; s >= 0; s--) {
    const t = s / steps;
    const ox = Math.round(-dx * t);
    const oy = Math.round(-dy * t);
    const op = s === 0 ? 1 : (1 - t * 0.75) * str;
    for (let y = 0; y < h; y++) {
      const sy = y - oy;
      if (sy < 0 || sy >= h) continue;
      for (let x = 0; x < w; x++) {
        const sx = x - ox;
        if (sx < 0 || sx >= w) continue;
        const p = src[sy * w + sx];
        if (!p || getA(p) === 0) continue;
        const di = y * w + x;
        if (s === 0 || getA(out[di]) === 0) {
          const na = Math.round(getA(p) * op);
          // Sedikit terang saat ekor gerak cepat
          const boost = s === 0 ? 0 : Math.round(28 * (1 - t));
          out[di] = rgba(
            Math.min(255, getR(p) + boost),
            Math.min(255, getG(p) + boost),
            Math.min(255, getB(p) + boost),
            na,
          );
        }
      }
    }
  }
  return out;
}

export function hasilkanSmearFrame(proyek, { dx = 3, dy = 0, kekuatan = 0.72, durasi = 60 } = {}) {
  const idxAsal = proyek.frameAktif || 0;
  const fId = buatIdFrameUnik(proyek);
  salinLayerKeFrameBaru(proyek, fId, idxAsal, (buf, w, h) => buatBufferSmear(buf, w, h, { dx, dy, kekuatan }));
  proyek.frame.splice(idxAsal + 1, 0, { id: fId, durasi: Math.max(25, Math.round(durasi) || 60) });
  proyek.diubah = Date.now();
  return fId;
}

/* ── P9.1: Impact Flash Frame (Putih/Warna Kilat + Opsi Invert) ── */
export function sisipkanImpactFlash(proyek, { warnaHex = '#ffffff', invert = false, durasi = 50 } = {}) {
  const idxAsal = proyek.frameAktif || 0;
  const fId = buatIdFrameUnik(proyek);
  const tint = hexKeU32(warnaHex || '#ffffff');
  salinLayerKeFrameBaru(proyek, fId, idxAsal, (buf, w, h) => {
    const out = new Uint32Array(w * h);
    for (let i = 0; i < buf.length; i++) {
      const p = buf[i];
      if (!p || getA(p) === 0) continue;
      if (invert) out[i] = rgba(255 - getR(p), 255 - getG(p), 255 - getB(p), getA(p));
      else out[i] = rgba(getR(tint), getG(tint), getB(tint), getA(p));
    }
    return out;
  });
  proyek.frame.splice(idxAsal + 1, 0, { id: fId, durasi: Math.max(25, Math.round(durasi) || 50) });
  proyek.diubah = Date.now();
  return fId;
}

/* ── P9.1: Camera Shake Preview Offset (Deterministik) ── */
export function hitungShakeOffset(frameIdx = 0, waktuMs = 0, amplitudo = 2) {
  const amp = Math.max(0, Math.min(12, Number(amplitudo) || 0));
  if (!amp) return { x: 0, y: 0 };
  const s = Math.sin(frameIdx * 12.9898 + Math.floor(waktuMs / 35) * 4.1414) * 43758.5453;
  const t = Math.cos(frameIdx * 78.233 + Math.floor(waktuMs / 35) * 9.317) * 24634.6345;
  const rx = (s - Math.floor(s)) * 2 - 1;
  const ry = (t - Math.floor(t)) * 2 - 1;
  return { x: Math.round(rx * amp), y: Math.round(ry * amp) };
}

/* ── P9.2: Multi-Frame Shift (Deduplikasi Linked Cels agar tidak geser ganda!) ── */
export function geserLintasFrame(proyek, dx = 0, dy = 0, {
  wrap = false,
  hanyaLayerAktif = false,
  frameMulai = 0,
  frameAkhir = null,
} = {}) {
  const ox = Math.round(Number(dx) || 0);
  const oy = Math.round(Number(dy) || 0);
  if (!ox && !oy) return 0;
  const w = proyek.lebar, h = proyek.tinggi;
  const f0 = Math.max(0, Math.round(frameMulai) || 0);
  const f1 = Math.min(proyek.frame.length - 1, frameAkhir == null ? proyek.frame.length - 1 : Math.round(frameAkhir));
  const lAktif = proyek.layer[proyek.layerAktif];
  const targetLayers = hanyaLayerAktif && lAktif
    ? [lAktif]
    : proyek.layer.filter(l => !l.jenis || l.jenis === 'pixel');

  const sudah = new Set();
  let digeser = 0;
  for (let fi = f0; fi <= f1; fi++) {
    const f = proyek.frame[fi];
    if (!f) continue;
    for (const l of targetLayers) {
      if (l.jenis && l.jenis !== 'pixel') continue;
      const k = resolveKunciCel(proyek, l.id, f.id);
      if (sudah.has(k)) continue;
      sudah.add(k);
      const src = proyek.cels[k];
      if (!(src instanceof Uint32Array)) continue;
      const out = new Uint32Array(w * h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          let sx = x - ox, sy = y - oy;
          if (wrap) {
            sx = ((sx % w) + w) % w;
            sy = ((sy % h) + h) % h;
          } else if (sx < 0 || sx >= w || sy < 0 || sy >= h) continue;
          out[y * w + x] = src[sy * w + sx];
        }
      }
      proyek.cels[k] = out;
      digeser++;
    }
  }
  proyek.diubah = Date.now();
  return digeser;
}

/* ── P9.2: Pivot, Hitbox/Hurtbox/Socket & 9-Slice Metadata ── */
export function normalisasiMetaProyek(proyek) {
  const w = proyek.lebar || 32, h = proyek.tinggi || 32;
  if (!proyek.pivot || typeof proyek.pivot !== 'object') {
    proyek.pivot = { x: Math.floor(w / 2), y: h - 1 };
  } else {
    proyek.pivot = {
      x: Math.max(0, Math.min(w, Math.round(Number(proyek.pivot.x) || 0))),
      y: Math.max(0, Math.min(h, Math.round(Number(proyek.pivot.y) || 0))),
    };
  }
  if (!Array.isArray(proyek.hitboxes)) proyek.hitboxes = [];
  proyek.hitboxes = proyek.hitboxes.map((hb, i) => ({
    id: String(hb?.id || `HB${i + 1}`),
    nama: String(hb?.nama || `Box ${i + 1}`).slice(0, 32),
    jenis: ['hitbox', 'hurtbox', 'socket'].includes(hb?.jenis) ? hb.jenis : 'hitbox',
    x: Math.max(0, Math.min(w, Math.round(Number(hb?.x) || 0))),
    y: Math.max(0, Math.min(h, Math.round(Number(hb?.y) || 0))),
    w: Math.max(1, Math.min(w, Math.round(Number(hb?.w) || 8))),
    h: Math.max(1, Math.min(h, Math.round(Number(hb?.h) || 8))),
  }));
  const ns = proyek.nineSlice;
  if (!ns || typeof ns !== 'object') {
    proyek.nineSlice = { l: 0, r: 0, t: 0, b: 0 };
  } else {
    proyek.nineSlice = {
      l: Math.max(0, Math.min(w, Math.round(Number(ns.l) || 0))),
      r: Math.max(0, Math.min(w, Math.round(Number(ns.r) || 0))),
      t: Math.max(0, Math.min(h, Math.round(Number(ns.t) || 0))),
      b: Math.max(0, Math.min(h, Math.round(Number(ns.b) || 0))),
    };
  }
  return proyek;
}

export function eksporCollisionJson(proyek) {
  normalisasiMetaProyek(proyek);
  return {
    nama: proyek.nama,
    ukuran: { w: proyek.lebar, h: proyek.tinggi },
    pivot: { ...proyek.pivot },
    nineSlice: { ...proyek.nineSlice },
    hitboxes: proyek.hitboxes.map(hb => ({ ...hb })),
    frameTags: (proyek.tags || []).map(t => ({ nama: t.nama, dari: t.dari, ke: t.ke })),
    frames: proyek.frame.map((f, i) => ({ index: i, id: f.id, durasi: f.durasi })),
  };
}

/* ── P9.2: Audio Sync / Sinkronisasi Beat BPM Musik Hara ── */
export function hitungDurasiDariBpm(bpm = 120, divisi = 4) {
  const b = Math.max(40, Math.min(300, Number(bpm) || 120));
  const d = Math.max(1, Math.min(16, Number(divisi) || 4)); // 1=whole beat, 2=8th, 4=16th
  return Math.max(25, Math.min(5000, Math.round((60000 / b) * (4 / d) / 4)));
}

export function sinkronTimelineKeBpm(proyek, bpm = 120, divisi = 4) {
  const ms = hitungDurasiDariBpm(bpm, divisi);
  for (const f of proyek.frame) f.durasi = ms;
  proyek.diubah = Date.now();
  return ms;
}

export function ambilInfoAudioAktif(musikState = null) {
  if (!musikState) return { tersedia: false, judul: '', bpmSaran: 120 };
  const bpm = Number(musikState.bpm || musikState.lagu?.bpm) || 120;
  return {
    tersedia: !!musikState.judul || !!musikState.lagu?.judul,
    judul: String(musikState.judul || musikState.lagu?.judul || ''),
    bpmSaran: Math.max(40, Math.min(300, Math.round(bpm))),
    memutar: !!musikState.memutar,
  };
}

export { ambilBufferLayerFrame, komposisiFrame, tambahLayer };
