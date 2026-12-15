/* Studio Piksel Hara — Mesin Timeline Animasi, Cel Matrix, Onion Skinning, & Pemutar (Fase 4):
   - CRUD Frame (tambah, duplikat, hapus, geser urutan, durasi per frame & FPS massal)
   - Linked Cel (tautkan cel lintas frame untuk berbagi buffer live, lepas tautan 1-ketuk, & re-anchor aman)
   - Frame Tags ('idle', 'walk', 'attack', warna kustom, rentang [dari..ke] otomatis menyesuaikan saat tambah/hapus frame)
   - Onion Skinning berwarna (merah/magenta untuk frame sebelum, biru/cyan untuk frame sesudah, peluruhan opasitas)
   - Pemutar Animasi real-time berbasis rAF delta-time: Loop, Ping-Pong, Reverse, durasi per frame / FPS global, & Tag filter */

import { kunciCel, resolveKunciCel, komposisiFrame } from './mesin.js?v=20261215160235';

export const MAKS_FRAME = 120;
export const DURASI_MIN = 20;
export const DURASI_MAKS = 5000;

export const WARNA_TAG = Object.freeze([
  '#38bdf8',
  '#34d399',
  '#f59e0b',
  '#f472b6',
  '#a78bfa',
  '#f87171',
]);

export const MODE_PUTAR = Object.freeze([
  { id: 'loop', label: 'Loop' },
  { id: 'pingpong', label: 'Ping-Pong' },
  { id: 'reverse', label: 'Mundur' },
]);

function pastikanStrukturAnimasi(proyek) {
  if (!Array.isArray(proyek.tags)) proyek.tags = [];
  if (!proyek.celLinks || typeof proyek.celLinks !== 'object') proyek.celLinks = {};
}

function idFrameBaru(proyek) {
  let n = proyek.frame.length + 1;
  const ada = new Set(proyek.frame.map(f => f.id));
  while (ada.has(`F${n}`)) n++;
  return `F${n}`;
}

function idTagBaru(proyek) {
  let n = (proyek.tags?.length || 0) + 1;
  const ada = new Set((proyek.tags || []).map(t => t.id));
  while (ada.has(`T${n}`)) n++;
  return `T${n}`;
}

/* ══════════════ CRUD FRAME ══════════════ */

/** Tambah frame baru tepat setelah `frameAktif` (kosong, salinan penuh, atau tertaut). */
export function tambahFrame(proyek, { durasi = null, salin = false, tautkan = false } = {}) {
  if (!proyek || proyek.frame.length >= MAKS_FRAME) return null;
  pastikanStrukturAnimasi(proyek);
  const asalIdx = Math.max(0, Math.min(proyek.frame.length - 1, proyek.frameAktif || 0));
  const asalFrame = proyek.frame[asalIdx];
  const id = idFrameBaru(proyek);
  const dur = Math.max(DURASI_MIN, Math.min(DURASI_MAKS, Math.round(durasi ?? asalFrame?.durasi ?? 120)));
  const baru = { id, durasi: dur };
  const sisipIdx = asalIdx + 1;
  proyek.frame.splice(sisipIdx, 0, baru);

  const len = proyek.lebar * proyek.tinggi;
  for (const l of proyek.layer) {
    const kBaru = kunciCel(l.id, id);
    if (tautkan && asalFrame) {
      const target = resolveKunciCel(proyek, l.id, asalFrame.id);
      if (!(proyek.cels[target] instanceof Uint32Array)) proyek.cels[target] = new Uint32Array(len);
      proyek.celLinks[kBaru] = target;
    } else if (salin && asalFrame) {
      const src = proyek.cels[resolveKunciCel(proyek, l.id, asalFrame.id)];
      proyek.cels[kBaru] = src instanceof Uint32Array ? src.slice() : new Uint32Array(len);
    } else {
      proyek.cels[kBaru] = new Uint32Array(len);
    }
  }

  /* Geser rentang Frame Tags yang terpengaruh penyisipan */
  for (const tag of proyek.tags) {
    if (tag.dari >= sisipIdx) tag.dari++;
    if (tag.ke >= sisipIdx - 1 && tag.dari <= sisipIdx - 1) tag.ke++;
    else if (tag.ke >= sisipIdx) tag.ke++;
  }

  proyek.frameAktif = sisipIdx;
  proyek.diubah = Date.now();
  return baru;
}

/** Duplikat frame pada indeks tertentu beserta seluruh cel-nya. */
export function duplikatFrame(proyek, idx = proyek.frameAktif) {
  if (!proyek || idx < 0 || idx >= proyek.frame.length) return null;
  proyek.frameAktif = idx;
  return tambahFrame(proyek, { durasi: proyek.frame[idx].durasi, salin: true });
}

/** Hapus frame pada indeks `idx` (minimal 1 frame tersisa), sambil menjaga Linked Cel & Tags tetap valid! */
export function hapusFrame(proyek, idx = proyek.frameAktif) {
  if (!proyek || proyek.frame.length <= 1) return false;
  if (idx < 0 || idx >= proyek.frame.length) return false;
  pastikanStrukturAnimasi(proyek);
  const [buang] = proyek.frame.splice(idx, 1);

  for (const l of proyek.layer) {
    const kBuang = kunciCel(l.id, buang.id);
    /* Jika ada linked cel lain yang menunjuk ke kBuang, promosikan salah satunya menjadi pemilik buffer baru */
    const penunjuk = Object.keys(proyek.celLinks).filter(k => proyek.celLinks[k] === kBuang);
    if (penunjuk.length) {
      const pemilikBaru = penunjuk[0];
      if (proyek.cels[kBuang] instanceof Uint32Array) {
        proyek.cels[pemilikBaru] = proyek.cels[kBuang];
      } else {
        proyek.cels[pemilikBaru] = new Uint32Array(proyek.lebar * proyek.tinggi);
      }
      delete proyek.celLinks[pemilikBaru];
      for (let i = 1; i < penunjuk.length; i++) {
        proyek.celLinks[penunjuk[i]] = pemilikBaru;
      }
    }
    delete proyek.cels[kBuang];
    delete proyek.celLinks[kBuang];
  }

  /* Sesuaikan rentang Frame Tags */
  const tagsBaru = [];
  for (const tag of proyek.tags) {
    let { dari, ke } = tag;
    if (dari === idx && ke === idx) continue; // tag hanya berisi frame yang dihapus
    if (idx < dari) dari--;
    if (idx <= ke) ke--;
    dari = Math.max(0, Math.min(proyek.frame.length - 1, dari));
    ke = Math.max(dari, Math.min(proyek.frame.length - 1, ke));
    tagsBaru.push({ ...tag, dari, ke });
  }
  proyek.tags = tagsBaru;

  if (idx < proyek.frameAktif) proyek.frameAktif--;
  else if (idx === proyek.frameAktif) proyek.frameAktif = Math.max(0, Math.min(proyek.frame.length - 1, idx > 0 ? idx - 1 : 0));
  else proyek.frameAktif = Math.min(proyek.frame.length - 1, proyek.frameAktif);
  proyek.diubah = Date.now();
  return true;
}

/** Geser urutan frame dari indeks `dari` ke `ke`. */
export function geserUrutanFrame(proyek, dari, ke) {
  if (!proyek) return false;
  if (dari < 0 || dari >= proyek.frame.length || ke < 0 || ke >= proyek.frame.length || dari === ke) return false;
  const [item] = proyek.frame.splice(dari, 1);
  proyek.frame.splice(ke, 0, item);
  proyek.frameAktif = ke;
  proyek.diubah = Date.now();
  return true;
}

/** Atur durasi (ms) untuk 1 frame. */
export function aturDurasiFrame(proyek, idx, ms) {
  if (!proyek || !proyek.frame[idx]) return false;
  const val = Math.max(DURASI_MIN, Math.min(DURASI_MAKS, Math.round(Number(ms) || 120)));
  proyek.frame[idx].durasi = val;
  proyek.diubah = Date.now();
  return true;
}

/** Atur durasi seluruh frame berdasarkan nilai FPS seragam (1–60 FPS). */
export function aturFpsSemuaFrame(proyek, fps) {
  if (!proyek || !proyek.frame.length) return false;
  const f = Math.max(1, Math.min(60, Number(fps) || 8));
  const ms = Math.max(DURASI_MIN, Math.round(1000 / f));
  for (const fr of proyek.frame) fr.durasi = ms;
  proyek.diubah = Date.now();
  return true;
}

/* ══════════════ LINKED CEL & STATUS CEL ══════════════ */

/** Tautkan cel pada (layerIdx, frameIdx) ke cel (layerIdx, targetFrameIdx) agar berbagi piksel live. */
export function tautkanCel(proyek, layerIdx, frameIdx, targetFrameIdx = frameIdx - 1) {
  if (!proyek) return false;
  pastikanStrukturAnimasi(proyek);
  const l = proyek.layer[layerIdx];
  const f = proyek.frame[frameIdx];
  const ft = proyek.frame[targetFrameIdx];
  if (!l || !f || !ft || frameIdx === targetFrameIdx) return false;

  const kAsal = kunciCel(l.id, f.id);
  const kTarget = resolveKunciCel(proyek, l.id, ft.id);
  if (kAsal === kTarget) return false;

  /* Jika sebelumnya ada cel lain yg menunjuk ke kAsal, alihkan ke kTarget juga */
  for (const [k, v] of Object.entries(proyek.celLinks)) {
    if (v === kAsal) proyek.celLinks[k] = kTarget;
  }
  if (!(proyek.cels[kTarget] instanceof Uint32Array)) {
    proyek.cels[kTarget] = new Uint32Array(proyek.lebar * proyek.tinggi);
  }
  proyek.celLinks[kAsal] = kTarget;
  delete proyek.cels[kAsal];
  proyek.diubah = Date.now();
  return true;
}

/** Lepas tautan (*Unlink*) cel sehingga memiliki salinan buffer `Uint32Array` mandiri. */
export function lepasTautanCel(proyek, layerIdx, frameIdx) {
  if (!proyek || !proyek.celLinks) return false;
  const l = proyek.layer[layerIdx];
  const f = proyek.frame[frameIdx];
  if (!l || !f) return false;
  const k = kunciCel(l.id, f.id);
  if (!proyek.celLinks[k]) return false;
  const kRes = resolveKunciCel(proyek, l.id, f.id);
  const src = proyek.cels[kRes];
  proyek.cels[k] = src instanceof Uint32Array ? src.slice() : new Uint32Array(proyek.lebar * proyek.tinggi);
  delete proyek.celLinks[k];
  proyek.diubah = Date.now();
  return true;
}

/** Cek apakah cel (layerIdx, frameIdx) berstatus Linked Cel (baik penunjuk maupun induk tertaut). */
export function statusTautanCel(proyek, layerIdx, frameIdx) {
  if (!proyek || !proyek.celLinks) return { tertaut: false, induk: false };
  const l = proyek.layer[layerIdx];
  const f = proyek.frame[frameIdx];
  if (!l || !f) return { tertaut: false, induk: false };
  const k = kunciCel(l.id, f.id);
  if (proyek.celLinks[k]) return { tertaut: true, induk: false, target: proyek.celLinks[k] };
  const jadiInduk = Object.values(proyek.celLinks).includes(k);
  return { tertaut: false, induk: jadiInduk };
}

/** Cek cepat apakah sebuah cel memiliki minimal 1 piksel tak-transparan. */
export function celBerisiPiksel(proyek, layerId, frameId) {
  const buf = proyek?.cels?.[resolveKunciCel(proyek, layerId, frameId)];
  if (!(buf instanceof Uint32Array)) return false;
  for (let i = 0; i < buf.length; i++) {
    if ((buf[i] >>> 24) > 0) return true;
  }
  return false;
}

/* ══════════════ FRAME TAGS ══════════════ */

/** Tambah Frame Tag baru (mis. 'idle', 'walk', 'attack') pada rentang [dari..ke] (0-based inklusif). */
export function tambahTag(proyek, { nama = 'idle', dari = 0, ke = 0, warna = null } = {}) {
  if (!proyek || !proyek.frame.length) return null;
  pastikanStrukturAnimasi(proyek);
  const maks = proyek.frame.length - 1;
  const a = Math.max(0, Math.min(maks, Math.round(dari)));
  const b = Math.max(0, Math.min(maks, Math.round(ke)));
  const tag = {
    id: idTagBaru(proyek),
    nama: String(nama || 'tag').trim().slice(0, 24) || 'tag',
    dari: Math.min(a, b),
    ke: Math.max(a, b),
    warna: warna || WARNA_TAG[proyek.tags.length % WARNA_TAG.length],
  };
  proyek.tags.push(tag);
  proyek.diubah = Date.now();
  return tag;
}

export function hapusTag(proyek, tagId) {
  if (!proyek || !Array.isArray(proyek.tags)) return false;
  const sebelum = proyek.tags.length;
  proyek.tags = proyek.tags.filter(t => t.id !== tagId);
  if (proyek.tags.length !== sebelum) { proyek.diubah = Date.now(); return true; }
  return false;
}

/* ══════════════ ONION SKINNING BERWARNA ══════════════ */

/**
 * Hitung daftar frame onion skinning (sebelum & sesudah frame aktif) beserta opasitas & warna tint.
 * - Frame sebelum: tint merah/magenta (`[244, 63, 94]`)
 * - Frame sesudah: tint biru/cyan (`[56, 189, 248]`)
 */
export function daftarFrameOnion(proyek, {
  jumlahSebelum = 2,
  jumlahSesudah = 1,
  opasitas = 0.38,
  loop = false,
} = {}) {
  const n = proyek?.frame?.length || 0;
  if (n <= 1) return [];
  const cur = proyek.frameAktif || 0;
  const hasil = [];

  for (let d = jumlahSebelum; d >= 1; d--) {
    let idx = cur - d;
    if (idx < 0) {
      if (!loop) continue;
      idx = ((idx % n) + n) % n;
    }
    if (idx === cur) continue;
    const faktor = 1 - (d - 1) / (jumlahSebelum + 0.6);
    hasil.push({
      frameIdx: idx,
      jenis: 'sebelum',
      jarak: d,
      opasitas: Math.max(0.06, Math.min(0.85, opasitas * faktor)),
      tint: [244, 63, 94],
    });
  }

  for (let d = 1; d <= jumlahSesudah; d++) {
    let idx = cur + d;
    if (idx >= n) {
      if (!loop) continue;
      idx = idx % n;
    }
    if (idx === cur) continue;
    const faktor = 1 - (d - 1) / (jumlahSesudah + 0.6);
    hasil.push({
      frameIdx: idx,
      jenis: 'sesudah',
      jarak: d,
      opasitas: Math.max(0.06, Math.min(0.85, opasitas * faktor)),
      tint: [56, 189, 248],
    });
  }
  return hasil;
}

/**
 * Buat buffer `Uint32Array` frame onion skin dengan warna tint (65% tint + 35% warna asli) & opasitas terskala.
 */
export function buatBufferOnionTint(proyek, frameIdx, tintRgb, opasitas = 0.35) {
  const komp = komposisiFrame(proyek, frameIdx);
  const out = new Uint32Array(komp.length);
  const [tr, tg, tb] = tintRgb;
  const op = Math.max(0.02, Math.min(1, opasitas));
  for (let i = 0; i < komp.length; i++) {
    const px = komp[i];
    const a = (px >>> 24) & 255;
    if (a === 0) continue;
    const r = px & 255;
    const g = (px >>> 8) & 255;
    const b = (px >>> 16) & 255;
    const nr = Math.round(r * 0.32 + tr * 0.68);
    const ng = Math.round(g * 0.32 + tg * 0.68);
    const nb = Math.round(b * 0.32 + tb * 0.68);
    const na = Math.round(a * op);
    out[i] = ((na << 24) | (nb << 16) | (ng << 8) | nr) >>> 0;
  }
  return out;
}

/* ══════════════ PEMUTAR ANIMASI REAL-TIME (LOOP / PING-PONG / REVERSE) ══════════════ */

/** Hitung frame berikutnya & arah baru untuk mode `loop`, `pingpong`, atau `reverse` pada rentang `[dari..ke]`. */
export function langkahFrameBerikutnya(cur, arah, dari, ke, mode = 'loop') {
  if (ke <= dari) return { frame: dari, arah: 1 };
  if (mode === 'reverse') {
    const next = cur - 1;
    return { frame: next < dari ? ke : next, arah: -1 };
  }
  if (mode === 'pingpong') {
    let dir = arah >= 0 ? 1 : -1;
    let next = cur + dir;
    if (next > ke) { dir = -1; next = ke - 1; }
    else if (next < dari) { dir = 1; next = dari + 1; }
    return { frame: Math.max(dari, Math.min(ke, next)), arah: dir };
  }
  /* default: loop */
  const next = cur + 1;
  return { frame: next > ke ? dari : next, arah: 1 };
}

/**
 * Buat kontrol pemutar animasi berbasis `requestAnimationFrame` delta-time.
 * Memanggil `onFrameUbah(idx)` tepat saat waktu durasi frame (ms) terpenuhi!
 */
export function hitungDurasiFrame(p, idx, op = {}) {
  const spd = Math.max(0.25, Math.min(4, Number(op.kecepatanPutar) || 1));
  const dasar = (op.pakaiFpsGlobal && op.fps > 0)
    ? Math.round(1000 / op.fps)
    : (p?.frame?.[idx]?.durasi || 120);
  return Math.max(DURASI_MIN, Math.round(dasar / spd));
}

export function buatPemutarAnimasi({ getProyek, getOpsiPutar, onFrameUbah, onStatusUbah }) {
  let sedangPutar = false;
  let rafId = 0;
  let waktuTerakhir = 0;
  let sisaMs = 0;
  let arah = 1;

  function rentangAktif(p, op) {
    const maks = Math.max(0, (p?.frame?.length || 1) - 1);
    if (op.tagAktifId && Array.isArray(p?.tags)) {
      const tg = p.tags.find(t => t.id === op.tagAktifId);
      if (tg) return { dari: Math.max(0, Math.min(maks, tg.dari)), ke: Math.max(0, Math.min(maks, tg.ke)) };
    }
    return { dari: 0, ke: maks };
  }

  function durasiFrame(p, idx, op) {
    return hitungDurasiFrame(p, idx, op);
  }

  function tick(ts) {
    if (!sedangPutar) return;
    const p = getProyek();
    const op = getOpsiPutar();
    if (!p || p.frame.length <= 1) { berhenti(); return; }

    const dt = waktuTerakhir ? Math.min(250, ts - waktuTerakhir) : 0;
    waktuTerakhir = ts;
    sisaMs -= dt;

    if (sisaMs <= 0) {
      const { dari, ke } = rentangAktif(p, op);
      const step = langkahFrameBerikutnya(p.frameAktif, arah, dari, ke, op.modePutar || 'loop');
      arah = step.arah;
      p.frameAktif = step.frame;
      sisaMs = durasiFrame(p, p.frameAktif, op);
      if (typeof onFrameUbah === 'function') onFrameUbah(p.frameAktif);
    }
    rafId = requestAnimationFrame(tick);
  }

  function mulai() {
    const p = getProyek();
    const op = getOpsiPutar();
    if (!p || p.frame.length <= 1) return false;
    const { dari, ke } = rentangAktif(p, op);
    if (p.frameAktif < dari || p.frameAktif > ke) {
      p.frameAktif = op.modePutar === 'reverse' ? ke : dari;
      if (typeof onFrameUbah === 'function') onFrameUbah(p.frameAktif);
    }
    sedangPutar = true;
    arah = op.modePutar === 'reverse' ? -1 : 1;
    waktuTerakhir = 0;
    sisaMs = durasiFrame(p, p.frameAktif, op);
    if (typeof onStatusUbah === 'function') onStatusUbah(true);
    rafId = requestAnimationFrame(tick);
    return true;
  }

  function berhenti() {
    if (!sedangPutar && !rafId) return;
    sedangPutar = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    if (typeof onStatusUbah === 'function') onStatusUbah(false);
  }

  return {
    mulai,
    berhenti,
    toggle: () => (sedangPutar ? (berhenti(), false) : mulai()),
    sedangPutar: () => sedangPutar,
  };
}
