/* Studio Piksel Hara — Fase 12: Pro Rig & Live Engine
   - P12.1 Pixel Bone Rigging 2D (Sendi hierarkis + FK Mini) & RotSprite Bake
   - P12.2 Live Parallax Stage & Playtest Mini Physics Engine (WASD / Sentuh)
   - P12.3 True Live Indexed-Color Mode (binding slot indeks per piksel lintas semua frame) */

import { tambahLayer, kunciCel, komposisiFrame, resolveKunciCel } from './mesin.js?v=20261215143431';
import { tambahFrame } from './animasi.js?v=20261215143431';
import { rotSprite } from './seleksi-transform.js?v=20261215143431';
import { hexKeU32, u32KeHex } from './warna.js?v=20261215143431';

const getR = u => u & 255;
const getG = u => (u >>> 8) & 255;
const getB = u => (u >>> 16) & 255;
const getA = u => (u >>> 24) & 255;
const rgba = (r, g, b, a = 255) => (((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0;
const lum709 = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/* ══════════════ P12.1: PIXEL BONE RIGGING 2D (FK) & ROTSPRITE BAKE ══════════════ */

export const PRESET_GERAK_RIG = Object.freeze([
  { id: 'idle', nama: 'Idle' },
  { id: 'walk', nama: 'Walk' },
  { id: 'attack', nama: 'Attack' },
]);

/** Buat rig default: bila proyek memiliki >=2 layer piksel, ikat per layer;
 *  bila hanya 1 layer, otomatis bagi wilayah humanoid (kepala, badan, lengan, kaki). */
export function buatRigDefault(proyek) {
  const w = proyek?.lebar || 32;
  const h = proyek?.tinggi || 32;
  const cx = Math.round(w * 0.5);
  const pixelLayers = (proyek?.layer || []).filter(l => l.jenis === 'pixel');

  if (pixelLayers.length >= 2) {
    const bones = pixelLayers.map((l, idx) => ({
      id: `B_${idx + 1}`,
      nama: l.nama || `Bagian ${idx + 1}`,
      parentId: idx === 0 ? null : 'B_1',
      layerId: l.id,
      pivotX: cx,
      pivotY: Math.round(h * (idx === 0 ? 0.55 : 0.4)),
      sudut: 0,
      dx: 0,
      dy: 0,
      daerah: null,
    }));
    return { versi: 1, bones };
  }

  // Fallback 1 layer: pecah humanoid sederhana berdasarkan proporsi kanvas
  const hw = Math.max(2, Math.round(w * 0.34));
  const torsoY = Math.round(h * 0.34);
  const legY = Math.round(h * 0.64);
  return {
    versi: 1,
    bones: [
      { id: 'torso', nama: 'Badan', parentId: null, layerId: pixelLayers[0]?.id || null, pivotX: cx, pivotY: Math.round(h * 0.55), sudut: 0, dx: 0, dy: 0, daerah: { x: Math.max(0, cx - Math.round(hw * 0.7)), y: torsoY, w: Math.max(2, Math.round(hw * 1.4)), h: Math.max(2, legY - torsoY) } },
      { id: 'head', nama: 'Kepala', parentId: 'torso', layerId: pixelLayers[0]?.id || null, pivotX: cx, pivotY: torsoY, sudut: 0, dx: 0, dy: 0, daerah: { x: Math.max(0, cx - Math.round(hw * 0.8)), y: 0, w: Math.max(2, Math.round(hw * 1.6)), h: Math.max(2, torsoY) } },
      { id: 'arm_l', nama: 'Lengan Kiri', parentId: 'torso', layerId: pixelLayers[0]?.id || null, pivotX: Math.max(1, cx - Math.round(hw * 0.7)), pivotY: torsoY + 1, sudut: 0, dx: 0, dy: 0, daerah: { x: 0, y: torsoY, w: Math.max(2, cx - Math.round(hw * 0.6)), h: Math.max(2, legY - torsoY) } },
      { id: 'arm_r', nama: 'Lengan Kanan', parentId: 'torso', layerId: pixelLayers[0]?.id || null, pivotX: Math.min(w - 1, cx + Math.round(hw * 0.7)), pivotY: torsoY + 1, sudut: 0, dx: 0, dy: 0, daerah: { x: Math.min(w - 1, cx + Math.round(hw * 0.6)), y: torsoY, w: Math.max(2, w - (cx + Math.round(hw * 0.6))), h: Math.max(2, legY - torsoY) } },
      { id: 'leg_l', nama: 'Kaki Kiri', parentId: 'torso', layerId: pixelLayers[0]?.id || null, pivotX: Math.max(1, cx - Math.round(hw * 0.35)), pivotY: legY, sudut: 0, dx: 0, dy: 0, daerah: { x: 0, y: legY, w: Math.max(2, cx), h: Math.max(2, h - legY) } },
      { id: 'leg_r', nama: 'Kaki Kanan', parentId: 'torso', layerId: pixelLayers[0]?.id || null, pivotX: Math.min(w - 1, cx + Math.round(hw * 0.35)), pivotY: legY, sudut: 0, dx: 0, dy: 0, daerah: { x: Math.min(w - 1, cx), y: legY, w: Math.max(2, w - cx), h: Math.max(2, h - legY) } },
    ],
  };
}

export function normalisasiRig(proyek) {
  if (!proyek) return null;
  if (!proyek.rig || !Array.isArray(proyek.rig.bones) || !proyek.rig.bones.length) {
    proyek.rig = buatRigDefault(proyek);
  }
  return proyek.rig;
}

/** Hitung transformasi Forward Kinematics (posisi & sudut dunia tiap tulang). */
export function hitungTransformDuniaRig(rig) {
  const byId = new Map((rig?.bones || []).map(b => [b.id, b]));
  const cache = new Map();
  const visiting = new Set();

  function solve(bone) {
    if (!bone) return { wx: 0, wy: 0, ox: 0, oy: 0, sudutDunia: 0 };
    if (cache.has(bone.id)) return cache.get(bone.id);
    if (visiting.has(bone.id)) return { wx: bone.pivotX, wy: bone.pivotY, ox: bone.dx || 0, oy: bone.dy || 0, sudutDunia: bone.sudut || 0 };
    visiting.add(bone.id);

    const lx = (bone.dx || 0);
    const ly = (bone.dy || 0);
    const ls = (bone.sudut || 0);
    let res;
    if (bone.parentId && byId.has(bone.parentId)) {
      const par = byId.get(bone.parentId);
      const pt = solve(par);
      const rad = (pt.sudutDunia * Math.PI) / 180;
      const cos = Math.cos(rad), sin = Math.sin(rad);
      const rx = bone.pivotX - par.pivotX + lx;
      const ry = bone.pivotY - par.pivotY + ly;
      const wx = pt.wx + rx * cos - ry * sin;
      const wy = pt.wy + rx * sin + ry * cos;
      res = { wx, wy, ox: wx - bone.pivotX, oy: wy - bone.pivotY, sudutDunia: pt.sudutDunia + ls };
    } else {
      res = { wx: bone.pivotX + lx, wy: bone.pivotY + ly, ox: lx, oy: ly, sudutDunia: ls };
    }
    visiting.delete(bone.id);
    cache.set(bone.id, res);
    return res;
  }

  for (const b of rig?.bones || []) solve(b);
  return cache;
}

/** Evaluasi rig pada fase animasi t ∈ [0..1) untuk preset 'idle' | 'walk' | 'attack'. */
export function evaluasiRigPose(rig, preset = 'idle', t = 0) {
  const clone = {
    versi: 1,
    bones: (rig?.bones || []).map(b => ({ ...b, daerah: b.daerah ? { ...b.daerah } : null })),
  };
  const ang = t * Math.PI * 2;
  const s = Math.sin(ang);
  const c = Math.cos(ang);

  for (let i = 0; i < clone.bones.length; i++) {
    const b = clone.bones[i];
    const key = `${b.id} ${b.nama}`.toLowerCase();
    const isHead = /head|kepala/.test(key);
    const isArmL = /arm_l|lengan.*kiri|tangan.*kiri/.test(key);
    const isArmR = /arm_r|lengan.*kanan|tangan.*kanan/.test(key);
    const isLegL = /leg_l|kaki.*kiri/.test(key);
    const isLegR = /leg_r|kaki.*kanan/.test(key);
    const isRoot = !b.parentId;

    if (preset === 'idle') {
      if (isRoot) b.dy = (b.dy || 0) + Math.round(s * 1.1);
      else if (isHead) b.sudut = (b.sudut || 0) + Math.round(c * 4);
      else if (isArmL) b.sudut = (b.sudut || 0) + Math.round(s * 8);
      else if (isArmR) b.sudut = (b.sudut || 0) - Math.round(s * 8);
      else if (!isLegL && !isLegR) b.sudut = (b.sudut || 0) + Math.round(Math.sin(ang + i * 0.9) * 6);
    } else if (preset === 'walk') {
      if (isRoot) b.dy = (b.dy || 0) + Math.round(-Math.abs(s) * 1.6);
      else if (isHead) b.sudut = (b.sudut || 0) + Math.round(s * 5);
      else if (isLegL || (!isHead && !isArmL && !isArmR && !isLegR && i % 2 === 1)) b.sudut = (b.sudut || 0) + Math.round(s * 24);
      else if (isLegR || (!isHead && !isArmL && !isArmR && !isLegL && i % 2 === 0)) b.sudut = (b.sudut || 0) - Math.round(s * 24);
      else if (isArmL) b.sudut = (b.sudut || 0) - Math.round(s * 22);
      else if (isArmR) b.sudut = (b.sudut || 0) + Math.round(s * 22);
    } else if (preset === 'attack') {
      // Wind-up → tebasan cepat → kembali
      const swing = t < 0.3 ? -Math.sin((t / 0.3) * Math.PI * 0.5) : t < 0.6 ? -1 + ((t - 0.3) / 0.3) * 2.1 : 1.1 * (1 - (t - 0.6) / 0.4);
      if (isRoot) { b.dx = (b.dx || 0) + Math.round(swing * 2.2); b.sudut = (b.sudut || 0) + Math.round(swing * 8); }
      else if (isArmR || (!isHead && !isLegL && !isLegR && !isArmL && i === clone.bones.length - 1)) b.sudut = (b.sudut || 0) + Math.round(swing * 48);
      else if (isArmL) b.sudut = (b.sudut || 0) - Math.round(swing * 20);
      else if (isHead) b.sudut = (b.sudut || 0) + Math.round(swing * 10);
    }
  }
  return clone;
}

function salinDaerah(src, w, h, d) {
  const out = new Uint32Array(w * h);
  if (!d) return src.slice();
  const x0 = Math.max(0, Math.floor(d.x));
  const y0 = Math.max(0, Math.floor(d.y));
  const x1 = Math.min(w, Math.ceil(d.x + d.w));
  const y1 = Math.min(h, Math.ceil(d.y + d.h));
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) out[y * w + x] = src[y * w + x];
  }
  return out;
}

function blitAlphaOver(dst, w, h, src, sw, sh, destX, destY) {
  for (let y = 0; y < sh; y++) {
    const dy = destY + y;
    if (dy < 0 || dy >= h) continue;
    for (let x = 0; x < sw; x++) {
      const dx = destX + x;
      if (dx < 0 || dx >= w) continue;
      const c = src[y * sw + x];
      const sa = getA(c);
      if (sa === 0) continue;
      const di = dy * w + dx;
      if (sa === 255 || getA(dst[di]) === 0) {
        dst[di] = c;
      } else {
        const sA = sa / 255;
        const dA = getA(dst[di]) / 255;
        const oA = sA + dA * (1 - sA);
        const r = Math.round((getR(c) * sA + getR(dst[di]) * dA * (1 - sA)) / oA);
        const g = Math.round((getG(c) * sA + getG(dst[di]) * dA * (1 - sA)) / oA);
        const b = Math.round((getB(c) * sA + getB(dst[di]) * dA * (1 - sA)) / oA);
        dst[di] = rgba(r, g, b, Math.round(oA * 255));
      }
    }
  }
}

/** Render seluruh pose tulang ke buffer kanvas memakai RotSprite (bebas blur). */
export function renderPoseRig(proyek, rig, frameIdx = proyek?.frameAktif || 0) {
  const w = proyek.lebar;
  const h = proyek.tinggi;
  const out = new Uint32Array(w * h);
  if (!rig?.bones?.length) return komposisiFrame(proyek, frameIdx);
  const frame = proyek.frame[Math.max(0, Math.min(proyek.frame.length - 1, frameIdx))] || proyek.frame[0];
  const worldMap = hitungTransformDuniaRig(rig);
  const kompFallback = komposisiFrame(proyek, frameIdx);

  for (const bone of rig.bones) {
    let src = null;
    if (bone.layerId && proyek.layer.some(l => l.id === bone.layerId && l.jenis === 'pixel')) {
      src = proyek.cels[resolveKunciCel(proyek, bone.layerId, frame.id)];
    }
    if (!src) src = kompFallback;
    if (!src) continue;
    const part = salinDaerah(src, w, h, bone.daerah);

    // Cari bbox piksel terisi di part agar RotSprite cepat & rapat
    let minX = w, minY = h, maxX = -1, maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (getA(part[y * w + x]) > 0) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX) continue;

    const wt = worldMap.get(bone.id) || { wx: bone.pivotX, wy: bone.pivotY, sudutDunia: 0 };
    const radMax = Math.max(
      Math.abs(minX - bone.pivotX), Math.abs(maxX - bone.pivotX),
      Math.abs(minY - bone.pivotY), Math.abs(maxY - bone.pivotY)
    ) + 2;
    const padS = Math.min(192, Math.max(4, Math.ceil(radMax) * 2 + 1));
    const half = Math.floor(padS / 2);
    const pad = new Uint32Array(padS * padS);

    for (let y = minY; y <= maxY; y++) {
      const py = y - Math.round(bone.pivotY) + half;
      if (py < 0 || py >= padS) continue;
      for (let x = minX; x <= maxX; x++) {
        const px = x - Math.round(bone.pivotX) + half;
        if (px < 0 || px >= padS) continue;
        pad[py * padS + px] = part[y * w + x];
      }
    }

    const rotated = Math.abs(wt.sudutDunia % 360) > 0.5
      ? rotSprite(pad, padS, padS, wt.sudutDunia, { pertahankanUkuran: true })
      : { data: pad, w: padS, h: padS };
    const dx = Math.round(wt.wx - Math.floor(rotated.w / 2));
    const dy = Math.round(wt.wy - Math.floor(rotated.h / 2));
    blitAlphaOver(out, w, h, rotated.data, rotated.w, rotated.h, dx, dy);
  }

  return out;
}

/** Bake gerakan FK rig menjadi frame timeline nyata pada layer baru (karya asli tetap utuh). */
export function bakeRigKeTimeline(proyek, rig, { preset = 'walk', jumlahFrame = 6, durasi = 100 } = {}) {
  if (!proyek) return null;
  const r = rig || normalisasiRig(proyek);
  const nf = Math.max(2, Math.min(16, Math.round(jumlahFrame) || 6));
  const dur = Math.max(30, Math.min(1000, Math.round(durasi) || 100));
  const asalIdx = Math.max(0, Math.min(proyek.frame.length - 1, proyek.frameAktif || 0));

  // Snapshot pose tiap frame dari frame asal SEBELUM menambah frame baru
  const buffers = [];
  for (let i = 0; i < nf; i++) {
    const posed = evaluasiRigPose(r, preset, i / nf);
    buffers.push(renderPoseRig(proyek, posed, asalIdx));
  }

  while (proyek.frame.length < nf) tambahFrame(proyek, { durasi: dur, salin: false });
  const label = PRESET_GERAK_RIG.find(p => p.id === preset)?.nama || preset;
  const layer = tambahLayer(proyek, `Rig ${label}`);
  if (!layer) return null;

  const frameIds = [];
  for (let i = 0; i < nf; i++) {
    const f = proyek.frame[i];
    f.durasi = dur;
    proyek.cels[kunciCel(layer.id, f.id)] = buffers[i];
    frameIds.push(f.id);
  }
  proyek.frameAktif = 0;
  return { layerId: layer.id, namaLayer: layer.nama, frameIds, jumlahFrame: nf };
}

/* ══════════════ P12.2: LIVE PARALLAX STAGE & PLAYTEST MINI ══════════════ */

export function buatStatePlaytest({ stageW = 360, stageH = 192, groundH = 34 } = {}) {
  return {
    stageW,
    stageH,
    groundY: stageH - groundH,
    x: 72,
    y: stageH - groundH,
    vx: 0,
    vy: 0,
    facing: 1,
    onGround: true,
    coyoteMs: 0,
    camX: 0,
    animT: 0,
    frameIdx: 0,
    skala: 2,
    speed: 135,
    jumpVel: 235,
    parallaxBg: 0.15,
    parallaxMid: 0.42,
  };
}

/** Langkah fisika murni untuk playtest mini (dapat diuji langsung di Node tanpa DOM). */
export function langkahPlaytest(st, input = {}, dtSec = 1 / 60, totalFrame = 1, fps = 8) {
  const dt = Math.max(0.001, Math.min(0.05, Number(dtSec) || 1 / 60));
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (dir !== 0) {
    st.vx = dir * st.speed;
    st.facing = dir;
  } else {
    st.vx *= Math.pow(0.002, dt);
    if (Math.abs(st.vx) < 2) st.vx = 0;
  }

  if (st.onGround) st.coyoteMs = 85;
  else st.coyoteMs = Math.max(0, st.coyoteMs - dt * 1000);

  if (input.jump && st.coyoteMs > 0) {
    st.vy = -st.jumpVel;
    st.onGround = false;
    st.coyoteMs = 0;
  }

  st.vy += 620 * dt;
  st.x += st.vx * dt;
  st.y += st.vy * dt;

  if (st.y >= st.groundY) {
    st.y = st.groundY;
    st.vy = 0;
    st.onGround = true;
  }
  st.camX += ((st.x - st.stageW * 0.42) - st.camX) * Math.min(1, dt * 7);

  if (totalFrame > 1) {
    const rate = Math.abs(st.vx) > 8 ? Math.max(4, fps) : Math.max(2, fps * 0.5);
    st.animT += dt * rate;
    st.frameIdx = Math.floor(st.animT) % totalFrame;
  } else {
    st.frameIdx = 0;
  }
  return {
    offsetBg: -st.camX * st.parallaxBg,
    offsetMid: -st.camX * st.parallaxMid,
    offsetFg: -st.camX,
  };
}

/** Gambar panggung retro parallax 2D + sprite proyek teranimasi pada canvas HTML. */
export function gambarStageParallax(ctx, st, proyek, spriteFrameBuf = null) {
  if (!ctx || !st || !proyek) return;
  const W = st.stageW, H = st.stageH, GY = st.groundY;
  ctx.imageSmoothingEnabled = false;

  // Langit senja piksel
  const grad = ctx.createLinearGradient(0, 0, 0, GY);
  grad.addColorStop(0, '#090d1b');
  grad.addColorStop(0.6, '#172544');
  grad.addColorStop(1, '#2d3f66');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, GY);

  // Bulan & bintang (parallax sangat pelan)
  const bx = (((W * 0.72 - st.camX * 0.04) % W) + W) % W;
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(Math.round(bx), 22, 16, 16);
  ctx.fillStyle = '#090d1b';
  ctx.fillRect(Math.round(bx + 5), 20, 12, 12);
  ctx.fillStyle = 'rgba(226,232,240,0.65)';
  for (let i = 0; i < 16; i++) {
    const sx = (((i * 47 - st.camX * 0.06) % W) + W) % W;
    const sy = 10 + ((i * 29) % (GY - 56));
    ctx.fillRect(Math.round(sx), Math.round(sy), i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 2 : 1);
  }

  // Bukit jauh (parallaxBg)
  ctx.fillStyle = '#18243d';
  const periodFar = 120;
  const startFar = -((st.camX * st.parallaxBg) % periodFar) - periodFar;
  for (let x = startFar; x < W + periodFar; x += periodFar) {
    ctx.fillRect(Math.round(x), GY - 48, 56, 48);
    ctx.fillRect(Math.round(x + 12), GY - 64, 34, 16);
    ctx.fillRect(Math.round(x + 56), GY - 36, 64, 36);
    ctx.fillRect(Math.round(x + 70), GY - 50, 30, 14);
  }

  // Bukit/gedung tengah (parallaxMid)
  ctx.fillStyle = '#1f334f';
  const periodMid = 96;
  const startMid = -((st.camX * st.parallaxMid) % periodMid) - periodMid;
  for (let x = startMid; x < W + periodMid; x += periodMid) {
    ctx.fillRect(Math.round(x), GY - 26, 42, 26);
    ctx.fillRect(Math.round(x + 10), GY - 36, 18, 10);
    ctx.fillRect(Math.round(x + 54), GY - 18, 30, 18);
  }

  // Lantai tileset foreground (1.0x)
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, GY, W, H - GY);
  const tile = 16;
  const startFg = -((st.camX % tile) + tile) % tile;
  for (let x = startFg - tile; x < W + tile; x += tile) {
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(Math.round(x), GY, tile - 1, 4);
    ctx.fillStyle = '#15803d';
    ctx.fillRect(Math.round(x + 2), GY + 4, tile - 4, 2);
    ctx.fillStyle = '#334155';
    ctx.fillRect(Math.round(x + 1), GY + 7, tile - 2, 10);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(Math.round(x + 1), GY + 18, tile - 2, 12);
  }

  // Bayangan pijakan sprite
  const spW = proyek.lebar * st.skala;
  const spH = proyek.tinggi * st.skala;
  const sx = Math.round(st.x - st.camX);
  const sy = Math.round(st.y - spH);
  const tinggiDariTanah = Math.max(0, GY - st.y);
  const shW = Math.max(10, Math.round(spW * 0.65 * Math.max(0.35, 1 - tinggiDariTanah / 120)));
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillRect(Math.round(sx - shW * 0.5), GY - 2, shW, 4);

  // Sprite proyek aktif
  const buf = spriteFrameBuf || komposisiFrame(proyek, st.frameIdx % Math.max(1, proyek.frame.length));
  if (buf && proyek.lebar && proyek.tinggi) {
    const tmp = typeof document !== 'undefined' ? document.createElement('canvas') : null;
    if (tmp) {
      tmp.width = proyek.lebar;
      tmp.height = proyek.tinggi;
      const tctx = tmp.getContext('2d');
      const img = tctx.createImageData(proyek.lebar, proyek.tinggi);
      new Uint32Array(img.data.buffer).set(buf);
      tctx.putImageData(img, 0, 0);
      ctx.save();
      ctx.translate(sx, sy);
      if (st.facing < 0) { ctx.scale(-1, 1); ctx.drawImage(tmp, -spW * 0.5, 0, spW, spH); }
      else ctx.drawImage(tmp, -spW * 0.5, 0, spW, spH);
      ctx.restore();
    }
  }
}

/* ══════════════ P12.3: TRUE LIVE INDEXED-COLOR MODE ══════════════ */

export const PRESET_VARIAN_INDEKS = Object.freeze([
  { id: 'api', nama: 'Api', warna: ['#1f0909', '#5c1216', '#b91c1c', '#f97316', '#fde047', '#fffbeb'] },
  { id: 'es', nama: 'Es', warna: ['#0c192c', '#1e3a5f', '#2563eb', '#38bdf8', '#bae6fd', '#f0f9ff'] },
  { id: 'racun', nama: 'Racun', warna: ['#0a1f10', '#14532d', '#16a34a', '#84cc16', '#d9f99d', '#f7fee7'] },
  { id: 'emas', nama: 'Emas', warna: ['#271406', '#78350f', '#b45309', '#f59e0b', '#facc15', '#fefce8'] },
  { id: 'bayangan', nama: 'Bayangan', warna: ['#09090b', '#18181b', '#3f3f46', '#71717a', '#a855f7', '#e9d5ff'] },
]);

function u16KeB64(u16) {
  const bytes = new Uint8Array(u16.buffer, u16.byteOffset, u16.byteLength);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return typeof btoa === 'function' ? btoa(bin) : Buffer.from(bytes).toString('base64');
}

function b64KeU16(b64) {
  if (typeof b64 !== 'string') return null;
  let bytes;
  if (typeof atob === 'function') {
    const bin = atob(b64);
    bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  } else {
    const b = Buffer.from(b64, 'base64');
    bytes = new Uint8Array(b.buffer, b.byteOffset, b.byteLength).slice();
  }
  if (bytes.byteLength % 2 !== 0) return null;
  return new Uint16Array(bytes.buffer.slice(0));
}

/** Aktifkan True Live Indexed-Color Mode: setiap piksel terikat ke slot indeks palet. */
export function aktifkanModeIndeks(proyek, { maksSlot = 32 } = {}) {
  if (!proyek) return null;
  const freq = new Map();
  for (const buf of Object.values(proyek.cels || {})) {
    if (!(buf instanceof Uint32Array)) continue;
    for (let i = 0; i < buf.length; i++) {
      const p = buf[i];
      if (getA(p) === 0) continue;
      const rgb = p & 0x00ffffff;
      freq.set(rgb, (freq.get(rgb) || 0) + 1);
    }
  }
  const unik = [...freq.keys()]
    .sort((a, b) => lum709(getR(a), getG(a), getB(a)) - lum709(getR(b), getG(b), getB(b)));
  const lim = Math.max(2, Math.min(64, Math.round(maksSlot) || 32));
  const pilihRgb = unik.slice(0, lim);
  const rgbToSlot = new Map(pilihRgb.map((rgb, idx) => [rgb, idx + 1]));
  const slots = pilihRgb.map(rgb => u32KeHex((0xff000000 | rgb) >>> 0, false));

  const cariTerdekat = rgb => {
    const hit = rgbToSlot.get(rgb);
    if (hit !== undefined) return hit;
    if (!pilihRgb.length) return 0;
    const r = getR(rgb), g = getG(rgb), b = getB(rgb);
    let best = 1, bestD = Infinity;
    for (let i = 0; i < pilihRgb.length; i++) {
      const u = pilihRgb[i];
      const dr = r - getR(u), dg = g - getG(u), db = b - getB(u);
      const d = dr * dr + dg * dg + db * db;
      if (d < bestD) { bestD = d; best = i + 1; }
    }
    return best;
  };

  const celsB64 = {};
  for (const [key, buf] of Object.entries(proyek.cels || {})) {
    if (!(buf instanceof Uint32Array)) continue;
    const map = new Uint16Array(buf.length);
    for (let i = 0; i < buf.length; i++) {
      if (getA(buf[i]) === 0) continue;
      map[i] = cariTerdekat(buf[i] & 0x00ffffff);
    }
    celsB64[key] = u16KeB64(map);
  }

  proyek.indeks = { aktif: true, slots, asli: slots.slice(), celsB64 };
  return proyek.indeks;
}

/** Tulis ulang seluruh cel terikat dari tabel slot `proyek.indeks.slots` (menjaga alpha piksel asli). */
export function sinkronCelsDariIndeks(proyek) {
  const ind = proyek?.indeks;
  if (!ind?.aktif || !Array.isArray(ind.slots) || !ind.celsB64) return false;
  const slotU32 = ind.slots.map(hx => hexKeU32(hx, 255) & 0x00ffffff);
  for (const [key, b64] of Object.entries(ind.celsB64)) {
    const buf = proyek.cels[key];
    if (!(buf instanceof Uint32Array)) continue;
    const map = b64KeU16(b64);
    if (!map || map.length !== buf.length) continue;
    for (let i = 0; i < buf.length; i++) {
      const s = map[i];
      if (!s || s > slotU32.length) continue;
      const a = getA(buf[i]);
      if (a === 0) continue;
      buf[i] = ((a << 24) | slotU32[s - 1]) >>> 0;
    }
  }
  return true;
}

/** Ubah 1 swatch slot indeks — langsung memperbarui seluruh piksel slot itu di semua frame & layer! */
export function ubahWarnaSlotIndeks(proyek, slotIdx, hexBaru) {
  const ind = proyek?.indeks;
  if (!ind?.aktif || !Array.isArray(ind.slots)) return false;
  if (slotIdx < 0 || slotIdx >= ind.slots.length) return false;
  const norm = /^#[0-9a-f]{6}$/i.test(String(hexBaru || '').trim()) ? String(hexBaru).trim().toLowerCase() : null;
  if (!norm) return false;
  ind.slots[slotIdx] = norm;
  return sinkronCelsDariIndeks(proyek);
}

/** Terapkan preset varian musuh/suasana (Api/Es/Racun/Emas/Bayangan) berdasarkan urutan luminansi slot. */
export function terapkanVarianIndeks(proyek, presetId) {
  const ind = proyek?.indeks;
  if (!ind?.aktif || !ind.slots.length) return false;
  const pr = PRESET_VARIAN_INDEKS.find(x => x.id === presetId);
  if (!pr) return false;
  const n = ind.slots.length;
  const rampU32 = pr.warna.map(hx => hexKeU32(hx, 255));
  const rank = ind.asli.map((hx, idx) => {
    const u = hexKeU32(hx, 255);
    return { idx, lum: lum709(getR(u), getG(u), getB(u)) };
  }).sort((a, b) => a.lum - b.lum);

  for (let r = 0; r < rank.length; r++) {
    const t = n <= 1 ? 0.5 : r / (n - 1);
    const f = t * (rampU32.length - 1);
    const i0 = Math.floor(f);
    const i1 = Math.min(rampU32.length - 1, i0 + 1);
    const k = f - i0;
    const c0 = rampU32[i0], c1 = rampU32[i1];
    const rr = Math.round(getR(c0) + (getR(c1) - getR(c0)) * k);
    const gg = Math.round(getG(c0) + (getG(c1) - getG(c0)) * k);
    const bb = Math.round(getB(c0) + (getB(c1) - getB(c0)) * k);
    ind.slots[rank[r].idx] = u32KeHex(rgba(rr, gg, bb, 255), false);
  }
  return sinkronCelsDariIndeks(proyek);
}

export function resetWarnaIndeks(proyek) {
  const ind = proyek?.indeks;
  if (!ind?.aktif || !Array.isArray(ind.asli)) return false;
  ind.slots = ind.asli.slice();
  return sinkronCelsDariIndeks(proyek);
}

export function nonaktifkanModeIndeks(proyek) {
  if (!proyek) return false;
  proyek.indeks = null;
  return true;
}
