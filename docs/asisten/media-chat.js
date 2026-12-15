/**
 * Penyimpanan Media Chat AI (100% Offline via IndexedDB Blob):
 *  - Avatar Karakter Foto & GIF Animasi (tidak dikompres agar animasi GIF utuh)
 *  - Background / Wallpaper Chat AI Foto, GIF Animasi, atau Preset Gradasi Estetik
 *  - Kontrol Blur, Kegelapan (Scrim), & Gelembung Kaca Transparan
 */

const DB_NAMA = 'hara.asisten.media.v1';
const DB_VERSI = 1;
const STORE = 'media';
const KUNCI_BG = 'hara.v7.asisten.bgChat';
export const BATAS_MEDIA_CHAT = 25 * 1024 * 1024; // 25 MB agar GIF HD berjalan mulus

export const PRESET_BG_CHAT = Object.freeze([
  { id: 'bawaan',   nama: 'Bawaan Tema',    grad: '' },
  { id: 'midnight', nama: 'Midnight Mist',  grad: 'linear-gradient(160deg, #0f172a 0%, #1e1b4b 52%, #090d16 100%)' },
  { id: 'coffee',   nama: 'Warm Coffee',    grad: 'linear-gradient(160deg, #241914 0%, #18110e 55%, #0d0907 100%)' },
  { id: 'aurora',   nama: 'Aurora Glass',   grad: 'linear-gradient(155deg, #0d2124 0%, #122036 52%, #1d1530 100%)' },
  { id: 'sakura',   nama: 'Sakura Dusk',    grad: 'linear-gradient(160deg, #281624 0%, #17101f 55%, #0b0810 100%)' },
]);

export const DEFAULT_BG_CHAT = Object.freeze({
  mode: 'bawaan',       /* 'bawaan' | 'preset' | 'media' */
  presetId: 'bawaan',
  adaMedia: false,
  blur: 4,              /* 0..20 px */
  gelap: 42,            /* 0..80 % */
  gelembungKaca: true,  /* kartu/gelembung chat transparan kaca saat latar aktif */
});

let cacheBg = null;
const cacheUrl = new Map(); /* key -> objectURL */

function clamp(v, min, max, def) {
  const n = Number(v);
  if (!Number.isFinite(n)) return def;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function normalisasiBgChat(raw = {}) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const mode = ['bawaan', 'preset', 'media'].includes(s.mode) ? s.mode : 'bawaan';
  const presetValid = PRESET_BG_CHAT.some(p => p.id === s.presetId) ? s.presetId : 'bawaan';
  return {
    mode,
    presetId: presetValid,
    adaMedia: !!s.adaMedia,
    blur: clamp(s.blur, 0, 20, DEFAULT_BG_CHAT.blur),
    gelap: clamp(s.gelap, 0, 80, DEFAULT_BG_CHAT.gelap),
    gelembungKaca: s.gelembungKaca !== false,
  };
}

export function ambilSetelanBgChat() {
  if (!cacheBg) {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KUNCI_BG) : null;
      cacheBg = normalisasiBgChat(raw ? JSON.parse(raw) : {});
    } catch {
      cacheBg = { ...DEFAULT_BG_CHAT };
    }
  }
  return { ...cacheBg };
}

export function simpanSetelanBgChat(patch = {}) {
  const baru = normalisasiBgChat({ ...ambilSetelanBgChat(), ...patch });
  cacheBg = baru;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KUNCI_BG, JSON.stringify(baru));
  } catch {}
  return { ...baru };
}

export function resetCacheMediaChat() {
  cacheBg = null;
  for (const url of cacheUrl.values()) {
    try { URL.revokeObjectURL(url); } catch {}
  }
  cacheUrl.clear();
}

function bukaDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB tidak tersedia'));
    const req = indexedDB.open(DB_NAMA, DB_VERSI);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Gagal membuka DB media chat'));
  });
}

async function tulisBlob(kunci, blob) {
  const db = await bukaDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(blob, kunci);
    tx.oncomplete = () => {
      const lama = cacheUrl.get(kunci);
      if (lama) { try { URL.revokeObjectURL(lama); } catch {} cacheUrl.delete(kunci); }
      resolve(true);
    };
    tx.onerror = () => reject(tx.error || new Error('Gagal menyimpan media'));
  });
}

async function bacaBlob(kunci) {
  const db = await bukaDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(kunci);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error || new Error('Gagal membaca media'));
  });
}

async function hapusBlob(kunci) {
  const lama = cacheUrl.get(kunci);
  if (lama) { try { URL.revokeObjectURL(lama); } catch {} cacheUrl.delete(kunci); }
  const db = await bukaDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(kunci);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error || new Error('Gagal menghapus media'));
  });
}

export function validasiBerkasMediaChat(file) {
  if (!file) return { ok: false, galat: 'Tidak ada berkas dipilih' };
  const tipe = String(file.type || '').toLowerCase();
  const nama = String(file.name || '').toLowerCase();
  const valid = tipe.startsWith('image/') || /\.(png|jpe?g|webp|gif|avif)$/i.test(nama);
  if (!valid) return { ok: false, galat: 'Format harus gambar atau GIF (PNG, JPG, WebP, GIF)' };
  if (Number(file.size) > BATAS_MEDIA_CHAT) return { ok: false, galat: 'Ukuran berkas terlalu besar (maks 25 MB)' };
  return { ok: true, adalahGif: tipe === 'image/gif' || nama.endsWith('.gif') };
}

/* ── BACKGROUND CHAT AI (FOTO / GIF) ── */

function bacaFileSebagaiDataUrl(file) {
  return new Promise((resolve, reject) => {
    try {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result || ''));
      fr.onerror = () => reject(new Error('Gagal membaca berkas'));
      fr.readAsDataURL(file);
    } catch (err) {
      reject(err);
    }
  });
}

function buatUrlMedia(blob) {
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    try { return URL.createObjectURL(blob); } catch {}
  }
  return '';
}

function bersihkanKunci(raw, fallback = 'hara') {
  const s = String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return s || fallback;
}

export function ambilUrlBgTerCache() {
  return cacheUrl.get('bg_chat') || '';
}

export async function simpanMediaBgChat(file) {
  const cek = validasiBerkasMediaChat(file);
  if (!cek.ok) return cek;
  let url = buatUrlMedia(file);
  try {
    await tulisBlob('bg_chat', file);
  } catch {
    /* Fallback bila IndexedDB tidak tersedia: tetap tampil di sesi berjalan */
    if (!url) url = await bacaFileSebagaiDataUrl(file).catch(() => '');
  }
  if (!url) url = await bacaFileSebagaiDataUrl(file).catch(() => '');
  if (url) cacheUrl.set('bg_chat', url);
  simpanSetelanBgChat({ mode: 'media', adaMedia: true });
  return { ok: true, url, adalahGif: cek.adalahGif };
}

export async function muatUrlBgChat() {
  if (cacheUrl.has('bg_chat')) return cacheUrl.get('bg_chat');
  try {
    const blob = await bacaBlob('bg_chat');
    if (!blob) return '';
    const url = buatUrlMedia(blob) || (await bacaFileSebagaiDataUrl(blob).catch(() => ''));
    if (url) cacheUrl.set('bg_chat', url);
    return url;
  } catch {
    return '';
  }
}

export async function hapusMediaBgChat() {
  try { await hapusBlob('bg_chat'); } catch {}
  simpanSetelanBgChat({ mode: 'bawaan', adaMedia: false });
  return true;
}

/* ── AVATAR KARAKTER (FOTO & GIF ANIMASI UTUH) ── */

export const PREFIX_AVATAR_IDB = 'idb-avatar:';

export function adalahRefAvatarIdb(str = '') {
  return typeof str === 'string' && /^idb-avatar:[a-zA-Z0-9_-]{2,80}$/.test(str);
}

export async function simpanAvatarMediaKarakter(karakterId, file, kunciKustom = '') {
  const cek = validasiBerkasMediaChat(file);
  if (!cek.ok) return cek;
  const kunci = kunciKustom
    ? bersihkanKunci(kunciKustom, 'av_hara')
    : `av_${bersihkanKunci(karakterId, 'hara')}`;
  let url = buatUrlMedia(file);
  try {
    await tulisBlob(kunci, file);
  } catch {
    /* Fallback: simpan sebagai data URL bila IndexedDB tak tersedia & ukuran wajar */
    const dataUrl = await bacaFileSebagaiDataUrl(file).catch(() => '');
    if (dataUrl) {
      cacheUrl.set(kunci, dataUrl);
      if (dataUrl.length <= 220000) {
        return { ok: true, ref: dataUrl, url: dataUrl, adalahGif: cek.adalahGif };
      }
      return { ok: true, ref: `${PREFIX_AVATAR_IDB}${kunci}`, url: dataUrl, adalahGif: cek.adalahGif };
    }
    return { ok: false, galat: 'Gagal menyimpan foto/GIF ke penyimpanan lokal' };
  }
  if (!url) url = await bacaFileSebagaiDataUrl(file).catch(() => '');
  if (url) cacheUrl.set(kunci, url);
  return { ok: true, ref: `${PREFIX_AVATAR_IDB}${kunci}`, url, adalahGif: cek.adalahGif };
}

export function ambilUrlAvatarTerCache(avatarStr = '') {
  const s = String(avatarStr || '');
  if (!s.startsWith(PREFIX_AVATAR_IDB)) return s;
  const kunci = s.slice(PREFIX_AVATAR_IDB.length);
  return cacheUrl.get(kunci) || '';
}

export async function muatUrlAvatarMedia(avatarStr = '') {
  const s = String(avatarStr || '');
  if (!s.startsWith(PREFIX_AVATAR_IDB)) return s;
  const kunci = s.slice(PREFIX_AVATAR_IDB.length);
  if (cacheUrl.has(kunci)) return cacheUrl.get(kunci);
  try {
    const blob = await bacaBlob(kunci);
    if (!blob) return '';
    const url = buatUrlMedia(blob) || (await bacaFileSebagaiDataUrl(blob).catch(() => ''));
    if (url) cacheUrl.set(kunci, url);
    return url;
  } catch {
    return '';
  }
}

export async function hapusAvatarMediaKarakter(karakterIdAtauRef) {
  const s = String(karakterIdAtauRef || '');
  const kunci = s.startsWith(PREFIX_AVATAR_IDB)
    ? s.slice(PREFIX_AVATAR_IDB.length)
    : `av_${bersihkanKunci(s, 'hara')}`;
  try { await hapusBlob(kunci); } catch {}
  return true;
}
