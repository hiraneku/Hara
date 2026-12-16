/* ══ Penyimpanan Document Scanner Hara (IndexedDB + Folder + Brankas AES-GCM 256-bit) ══
   - Metadata & folder diIndexedDB (`hara-dokumen-v1`), gambar halaman terpisah per record
     supaya cepat dan mampu menampung puluhan halaman tanpa memenuhi batas localStorage.
   - Brankas AES-GCM 256-bit (PBKDF2 100.000 iterasi) mengunci folder sensitif (mis. KTP, Ijazah)
     dan library tanda tangan tersimpan. Saat terkunci, plaintext langsung dihapus dari memori.
   - Helper murni: auto-naming dari OCR, parser struk belanja untuk draf Dompet, merge/split. */

const DB_NAME = 'hara-dokumen-v1';
const DB_VER = 1;
const KEY_META_INDEX = 'hara.v1.dokumen.meta';
const ITERASI_PBKDF2 = 100000;

export const FOLDER_DEFAULT = [
  { id: 'umum', nama: 'Umum', sensitif: false },
  { id: 'identitas', nama: 'Identitas & KTP', sensitif: true },
  { id: 'struk', nama: 'Struk & Nota', sensitif: false },
  { id: 'kuliah', nama: 'Buku & Catatan', sensitif: false },
];

let dbPromise = null;
let cacheState = null; /* null bila belum dimuat; saat terkunci isi sensitif dibersihkan dari RAM */
let kunciMemori = null; /* CryptoKey AES-GCM hanya di RAM saat brankas terbuka */

const uid = (p = 'dk') => `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

function adaIdb() { return typeof indexedDB !== 'undefined'; }

function bukaDb() {
  if (!adaIdb()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('state')) db.createObjectStore('state');
      if (!db.objectStoreNames.contains('media')) db.createObjectStore('media');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Gagal membuka IndexedDB dokumen.'));
  });
  return dbPromise;
}

async function idbGet(store, key) {
  const db = await bukaDb();
  if (!db) return null;
  return new Promise((res, rej) => {
    const tx = db.transaction(store, 'readonly');
    const r = tx.objectStore(store).get(key);
    r.onsuccess = () => res(r.result ?? null);
    r.onerror = () => rej(r.error);
  });
}

async function idbSet(store, key, val) {
  const db = await bukaDb();
  if (!db) return false;
  return new Promise((res, rej) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).put(val, key);
    tx.oncomplete = () => res(true);
    tx.onerror = () => rej(tx.error);
  });
}

async function idbDel(store, key) {
  const db = await bukaDb();
  if (!db) return false;
  return new Promise((res, rej) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).delete(key);
    tx.oncomplete = () => res(true);
    tx.onerror = () => rej(tx.error);
  });
}

function b64DariBytes(u8) {
  let s = '';
  for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
  return btoa(s);
}

function bytesDariB64(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function turunkanKunci(sandi, saltBytes) {
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey('raw', enc.encode(String(sandi)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: saltBytes, iterations: ITERASI_PBKDF2, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function enkripsiString(teks, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(teks));
  return { iv: b64DariBytes(iv), ct: b64DariBytes(new Uint8Array(ct)) };
}

async function dekripsiString(pkt, key) {
  const pt = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytesDariB64(pkt.iv) },
    key,
    bytesDariB64(pkt.ct)
  );
  return new TextDecoder().decode(pt);
}

function stateKosong() {
  return {
    versi: 1,
    folder: FOLDER_DEFAULT.map(f => ({ ...f })),
    dokumen: [],    /* [{ id, judul, folderId, sensitif, dibuat, diubah, halaman: [{ id, w, h, filter, sudut, rotasi, redaksi, wm, ttdPos, ocrTeks, ocrItems, kosong, qrTerdeteksi }] }] */
    tandaTangan: [],/* [{ id, nama, dataUrl, dibuat }] */
    brankas: null,  /* { aktif: true, salt, verifier, dataTerenkripsi } */
    pref: {
      kertas: 'a4',
      orientasi: 'auto',
      marginPt: 18,
      nomorHalaman: true,
      searchable: true,
      filterDefault: 'magic',
      autoShutter: false,
      targetUkuran: 'asli',
    },
  };
}

function bacaMetaSync() {
  try {
    const raw = localStorage.getItem(KEY_META_INDEX);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function tulisMetaSync(st) {
  try {
    const brankasAktif = Boolean(st?.brankas?.aktif);
    const meta = {
      brankasAktif,
      jumlahDokumen: (st.dokumen || []).filter(d => !(brankasAktif && d.sensitif)).length,
      jumlahTerkunci: (st.dokumen || []).filter(d => d.sensitif).length,
      jumlahFolder: (st.folder || []).length,
      diubah: Date.now(),
    };
    localStorage.setItem(KEY_META_INDEX, JSON.stringify(meta));
  } catch { /* abaikan di Node tanpa localStorage */ }
}

export function resetCacheDokumenUntukUji() {
  dbPromise = null;
  cacheState = null;
  kunciMemori = null;
}

export async function muatStateDokumen() {
  if (cacheState) return cacheState;
  let tersimpan = null;
  try { tersimpan = await idbGet('state', 'root'); } catch { tersimpan = null; }
  if (!tersimpan) {
    cacheState = stateKosong();
  } else {
    cacheState = {
      ...stateKosong(),
      ...tersimpan,
      folder: Array.isArray(tersimpan.folder) && tersimpan.folder.length ? tersimpan.folder : FOLDER_DEFAULT.map(f => ({ ...f })),
      dokumen: Array.isArray(tersimpan.dokumen) ? tersimpan.dokumen : [],
      tandaTangan: Array.isArray(tersimpan.tandaTangan) ? tersimpan.tandaTangan : [],
      pref: { ...stateKosong().pref, ...(tersimpan.pref || {}) },
    };
  }
  tulisMetaSync(cacheState);
  return cacheState;
}

export function brankasDokumenAktif() {
  return Boolean(cacheState?.brankas?.aktif || bacaMetaSync()?.brankasAktif);
}

export function brankasDokumenTerkunci() {
  if (!cacheState?.brankas?.aktif) return Boolean(bacaMetaSync()?.brankasAktif && !kunciMemori);
  return !kunciMemori;
}

async function simpanRoot() {
  const st = await muatStateDokumen();
  if (st.brankas?.aktif && kunciMemori) {
    /* Pisahkan dokumen sensitif & tanda tangan ke payload terenkripsi */
    const sensitif = {
      dokumen: st.dokumen.filter(d => d.sensitif),
      tandaTangan: st.tandaTangan,
    };
    st.brankas.dataTerenkripsi = await enkripsiString(JSON.stringify(sensitif), kunciMemori);
    const untukDisk = {
      ...st,
      dokumen: st.dokumen.filter(d => !d.sensitif),
      tandaTangan: [],
    };
    await idbSet('state', 'root', untukDisk);
    tulisMetaSync(untukDisk);
    return;
  }
  await idbSet('state', 'root', st);
  tulisMetaSync(st);
}

export async function simpanPrefDokumen(patch) {
  const st = await muatStateDokumen();
  st.pref = { ...st.pref, ...(patch || {}) };
  await simpanRoot();
  return st.pref;
}

/* Media halaman: { asliDataUrl, hasilDataUrl, thumbDataUrl } disimpan terpisah di objectStore `media` */
export async function simpanMediaHalaman(halamanId, media) {
  const st = await muatStateDokumen();
  if (st.brankas?.aktif && kunciMemori && media?.sensitif) {
    const enc = await enkripsiString(JSON.stringify(media), kunciMemori);
    await idbSet('media', halamanId, { terenkripsi: true, enc });
  } else {
    await idbSet('media', halamanId, media);
  }
}

export async function ambilMediaHalaman(halamanId) {
  const raw = await idbGet('media', halamanId);
  if (!raw) return null;
  if (raw.terenkripsi) {
    if (!kunciMemori) return null;
    try { return JSON.parse(await dekripsiString(raw.enc, kunciMemori)); } catch { return null; }
  }
  return raw;
}

/* ── Brankas AES-GCM 256-bit ── */
export async function aktifkanBrankasDokumen(frasa) {
  const f = String(frasa || '');
  if (f.length < 6) throw new Error('Frasa sandi minimal 6 karakter.');
  const st = await muatStateDokumen();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await turunkanKunci(f, salt);
  kunciMemori = key;
  const verifier = await enkripsiString('HARA-DOK-OK', key);
  st.brankas = {
    aktif: true,
    salt: b64DariBytes(salt),
    verifier,
    dataTerenkripsi: null,
  };
  await simpanRoot();
  return true;
}

export function kunciBrankasDokumen() {
  if (!cacheState?.brankas?.aktif) return false;
  /* Hapus plaintext sensitif & tanda tangan dari RAM! */
  cacheState.dokumen = cacheState.dokumen.filter(d => !d.sensitif);
  cacheState.tandaTangan = [];
  kunciMemori = null;
  tulisMetaSync(cacheState);
  return true;
}

export async function bukaBrankasDokumen(frasa) {
  const st = await muatStateDokumen();
  if (!st.brankas?.aktif) return true;
  const key = await turunkanKunci(String(frasa || ''), bytesDariB64(st.brankas.salt));
  try {
    const cek = await dekripsiString(st.brankas.verifier, key);
    if (cek !== 'HARA-DOK-OK') throw new Error('Verifikasi gagal');
  } catch {
    throw new Error('Frasa sandi salah.');
  }
  kunciMemori = key;
  if (st.brankas.dataTerenkripsi) {
    const json = JSON.parse(await dekripsiString(st.brankas.dataTerenkripsi, key));
    const nonSensitif = st.dokumen.filter(d => !d.sensitif);
    st.dokumen = [...(json.dokumen || []), ...nonSensitif].sort((a, b) => (b.diubah || 0) - (a.diubah || 0));
    st.tandaTangan = Array.isArray(json.tandaTangan) ? json.tandaTangan : [];
  }
  tulisMetaSync(st);
  return true;
}

export async function nonaktifkanBrankasDokumen(frasa) {
  await bukaBrankasDokumen(frasa);
  const st = await muatStateDokumen();
  st.brankas = null;
  kunciMemori = null;
  await simpanRoot();
  return true;
}

/* ── Folder ── */
export async function daftarFolderDokumen() {
  const st = await muatStateDokumen();
  return st.folder.slice();
}

export async function tambahFolderDokumen(nama, sensitif = false) {
  const bersih = String(nama || '').trim().slice(0, 40);
  if (!bersih) throw new Error('Nama folder wajib diisi.');
  const st = await muatStateDokumen();
  const f = { id: uid('fld'), nama: bersih, sensitif: Boolean(sensitif) };
  st.folder.push(f);
  await simpanRoot();
  return f;
}

export async function hapusFolderDokumen(folderId) {
  if (folderId === 'umum') throw new Error('Folder Umum tidak dapat dihapus.');
  const st = await muatStateDokumen();
  st.folder = st.folder.filter(f => f.id !== folderId);
  for (const d of st.dokumen) {
    if (d.folderId === folderId) { d.folderId = 'umum'; d.sensitif = false; }
  }
  await simpanRoot();
}

/* ── Dokumen & Halaman ── */
export async function buatDokumen({ judul = '', folderId = 'umum', mode = 'dokumen' } = {}) {
  const st = await muatStateDokumen();
  const folder = st.folder.find(f => f.id === folderId) || st.folder[0];
  if (folder?.sensitif && brankasDokumenTerkunci()) {
    throw new Error('Folder sensitif sedang terkunci. Buka brankas AES-GCM terlebih dahulu.');
  }
  const now = Date.now();
  const doc = {
    id: uid('dk'),
    judul: String(judul || '').trim() || `Dokumen ${new Date(now).toISOString().slice(0, 10)}`,
    folderId: folder ? folder.id : 'umum',
    sensitif: Boolean(folder?.sensitif),
    mode: mode === 'ktp' ? 'ktp' : 'dokumen',
    dibuat: now,
    diubah: now,
    halaman: [],
  };
  st.dokumen.unshift(doc);
  await simpanRoot();
  return doc;
}

export async function daftarDokumen({ folderId = 'semua', kueri = '' } = {}) {
  const st = await muatStateDokumen();
  const terkunci = brankasDokumenTerkunci();
  const q = String(kueri || '').trim().toLowerCase();
  return st.dokumen
    .filter(d => !(terkunci && d.sensitif))
    .filter(d => folderId === 'semua' || d.folderId === folderId)
    .filter(d => {
      if (!q) return true;
      if ((d.judul || '').toLowerCase().includes(q)) return true;
      return (d.halaman || []).some(h => (h.ocrTeks || '').toLowerCase().includes(q));
    })
    .sort((a, b) => (b.diubah || 0) - (a.diubah || 0));
}

export async function ambilDokumen(docId) {
  const st = await muatStateDokumen();
  const d = st.dokumen.find(x => x.id === docId) || null;
  if (d && d.sensitif && brankasDokumenTerkunci()) return null;
  return d;
}

export async function ubahDokumen(docId, patch) {
  const st = await muatStateDokumen();
  const d = st.dokumen.find(x => x.id === docId);
  if (!d) throw new Error('Dokumen tidak ditemukan.');
  if (patch.judul !== undefined) d.judul = String(patch.judul).trim().slice(0, 100) || d.judul;
  if (patch.folderId !== undefined) {
    const f = st.folder.find(x => x.id === patch.folderId);
    if (f) {
      if (f.sensitif && brankasDokumenTerkunci()) throw new Error('Buka brankas AES-GCM sebelum memindah ke folder sensitif.');
      d.folderId = f.id;
      d.sensitif = Boolean(f.sensitif);
    }
  }
  d.diubah = Date.now();
  await simpanRoot();
  return d;
}

export async function hapusDokumen(docId) {
  const st = await muatStateDokumen();
  const d = st.dokumen.find(x => x.id === docId);
  if (d) {
    for (const h of d.halaman || []) await idbDel('media', h.id);
  }
  st.dokumen = st.dokumen.filter(x => x.id !== docId);
  await simpanRoot();
}

export async function tambahHalamanDokumen(docId, meta = {}, media = null) {
  const st = await muatStateDokumen();
  const d = st.dokumen.find(x => x.id === docId);
  if (!d) throw new Error('Dokumen tidak ditemukan.');
  if (d.sensitif && brankasDokumenTerkunci()) throw new Error('Dokumen sensitif terkunci.');
  const hal = {
    id: uid('pg'),
    w: Number(meta.w) || 0,
    h: Number(meta.h) || 0,
    filter: meta.filter || st.pref.filterDefault || 'magic',
    sudut: meta.sudut || [{ x: 0.05, y: 0.05 }, { x: 0.95, y: 0.05 }, { x: 0.95, y: 0.95 }, { x: 0.05, y: 0.95 }],
    rotasi: Number(meta.rotasi) || 0,
    redaksi: Array.isArray(meta.redaksi) ? meta.redaksi : [],
    wm: meta.wm || null,
    ttdId: meta.ttdId || '',
    ttdPos: meta.ttdPos || { x: 0.72, y: 0.82, skala: 0.28, opasitas: 0.96 },
    ocrTeks: String(meta.ocrTeks || ''),
    ocrItems: Array.isArray(meta.ocrItems) ? meta.ocrItems : [],
    kosong: Boolean(meta.kosong),
    qrTerdeteksi: String(meta.qrTerdeteksi || ''),
  };
  if (media) await simpanMediaHalaman(hal.id, { ...media, sensitif: d.sensitif });
  d.halaman.push(hal);
  d.diubah = Date.now();
  await simpanRoot();
  return hal;
}

export async function ubahHalamanDokumen(docId, halId, patch, mediaBaru = null) {
  const st = await muatStateDokumen();
  const d = st.dokumen.find(x => x.id === docId);
  if (!d) throw new Error('Dokumen tidak ditemukan.');
  const h = d.halaman.find(x => x.id === halId);
  if (!h) throw new Error('Halaman tidak ditemukan.');
  Object.assign(h, patch);
  if (mediaBaru) await simpanMediaHalaman(h.id, { ...mediaBaru, sensitif: d.sensitif });
  d.diubah = Date.now();
  await simpanRoot();
  return h;
}

export async function hapusHalamanDokumen(docId, halId) {
  const st = await muatStateDokumen();
  const d = st.dokumen.find(x => x.id === docId);
  if (!d) return;
  d.halaman = d.halaman.filter(x => x.id !== halId);
  await idbDel('media', halId);
  d.diubah = Date.now();
  await simpanRoot();
}

export async function pindahUrutanHalaman(docId, idxAsal, idxTujuan) {
  const st = await muatStateDokumen();
  const d = st.dokumen.find(x => x.id === docId);
  if (!d) return;
  if (idxAsal < 0 || idxTujuan < 0 || idxAsal >= d.halaman.length || idxTujuan >= d.halaman.length) return;
  const [item] = d.halaman.splice(idxAsal, 1);
  d.halaman.splice(idxTujuan, 0, item);
  d.diubah = Date.now();
  await simpanRoot();
}

export async function duplikatHalaman(docId, halId) {
  const st = await muatStateDokumen();
  const d = st.dokumen.find(x => x.id === docId);
  if (!d) return null;
  const idx = d.halaman.findIndex(x => x.id === halId);
  if (idx < 0) return null;
  const asli = d.halaman[idx];
  const media = await ambilMediaHalaman(halId);
  const salinan = { ...JSON.parse(JSON.stringify(asli)), id: uid('pg') };
  if (media) await simpanMediaHalaman(salinan.id, { ...media, sensitif: d.sensitif });
  d.halaman.splice(idx + 1, 0, salinan);
  d.diubah = Date.now();
  await simpanRoot();
  return salinan;
}

export async function gabungDokumen(docIdUtama, docIdSumber) {
  if (docIdUtama === docIdSumber) throw new Error('Pilih dua dokumen berbeda untuk digabung.');
  const st = await muatStateDokumen();
  const a = st.dokumen.find(x => x.id === docIdUtama);
  const b = st.dokumen.find(x => x.id === docIdSumber);
  if (!a || !b) throw new Error('Dokumen tidak ditemukan.');
  a.halaman.push(...b.halaman);
  a.diubah = Date.now();
  st.dokumen = st.dokumen.filter(x => x.id !== docIdSumber);
  await simpanRoot();
  return a;
}

export async function pisahDokumen(docId, mulaiIdx) {
  const st = await muatStateDokumen();
  const a = st.dokumen.find(x => x.id === docId);
  if (!a || mulaiIdx <= 0 || mulaiIdx >= a.halaman.length) {
    throw new Error('Pilih titik pisah halaman yang valid.');
  }
  const potongan = a.halaman.splice(mulaiIdx);
  a.diubah = Date.now();
  const baru = {
    id: uid('dk'),
    judul: `${a.judul} (Bagian 2)`,
    folderId: a.folderId,
    sensitif: a.sensitif,
    mode: 'dokumen',
    dibuat: Date.now(),
    diubah: Date.now(),
    halaman: potongan,
  };
  st.dokumen.unshift(baru);
  await simpanRoot();
  return baru;
}

/* ── Library Tanda Tangan (ikut terenkripsi bila brankas aktif!) ── */
export async function daftarTandaTangan() {
  const st = await muatStateDokumen();
  if (brankasDokumenTerkunci()) return [];
  return st.tandaTangan.slice();
}

export async function simpanTandaTangan({ nama = 'Tanda Tangan', dataUrl = '' } = {}) {
  if (!String(dataUrl).startsWith('data:image/')) throw new Error('Gambar tanda tangan tidak valid.');
  const st = await muatStateDokumen();
  if (brankasDokumenTerkunci()) throw new Error('Buka brankas AES-GCM terlebih dahulu untuk menyimpan tanda tangan.');
  const ttd = {
    id: uid('ttd'),
    nama: String(nama || 'Tanda Tangan').trim().slice(0, 40),
    dataUrl,
    dibuat: Date.now(),
  };
  st.tandaTangan.unshift(ttd);
  await simpanRoot();
  return ttd;
}

export async function hapusTandaTangan(ttdId) {
  const st = await muatStateDokumen();
  if (brankasDokumenTerkunci()) throw new Error('Brankas sedang terkunci.');
  st.tandaTangan = st.tandaTangan.filter(x => x.id !== ttdId);
  await simpanRoot();
}

/* ── Auto-Naming & Parser Struk → Draf Transaksi Dompet ── */
export function usulkanNamaDokumen(ocrTeks, tanggalISO = '') {
  const tgl = tanggalISO || new Date().toISOString().slice(0, 10);
  const baris = String(ocrTeks || '')
    .split(/\r?\n/)
    .map(s => s.replace(/[^\p{L}\p{N}\s._-]+/gu, ' ').replace(/\s+/g, ' ').trim())
    .filter(s => s.length >= 3);
  if (!baris.length) return `Dokumen ${tgl}`;
  const judul = baris[0].slice(0, 42).trim();
  return `${judul} (${tgl})`;
}

export function analisisStrukUntukDompet(ocrTeks) {
  const teks = String(ocrTeks || '');
  const baris = teks.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const merchant = (baris[0] || 'Belanja Struk').slice(0, 48);

  /* Cari nominal TOTAL paling relevan (IDR/Rp) */
  let nominal = 0;
  const reTotal = /(?:grand\s*total|total\s*(?:bayar|belanja|harga|netto)?|jumlah|subtotal)\s*[:=-]?\s*(?:rp\.?\s*)?([\d.,]+)/ig;
  let m;
  while ((m = reTotal.exec(teks)) !== null) {
    const num = parseNominalId(m[1]);
    if (num >= nominal && num >= 100) nominal = num;
  }
  if (!nominal) {
    const semua = teks.match(/(?:rp\.?\s*)([\d]{1,3}(?:[.,]\d{3})+)/ig) || [];
    for (const s of semua) {
      const n = parseNominalId(s);
      if (n > nominal) nominal = n;
    }
  }

  /* Cari tanggal (YYYY-MM-DD atau DD/MM/YYYY atau DD-MM-YYYY) */
  let tanggal = new Date().toISOString().slice(0, 10);
  const mIso = teks.match(/\b(20\d{2})[-/](0?[1-9]|1[0-2])[-/](0?[1-9]|[12]\d|3[01])\b/);
  const mId = teks.match(/\b(0?[1-9]|[12]\d|3[01])[-/](0?[1-9]|1[0-2])[-/](20\d{2})\b/);
  if (mIso) tanggal = `${mIso[1]}-${String(mIso[2]).padStart(2, '0')}-${String(mIso[3]).padStart(2, '0')}`;
  else if (mId) tanggal = `${mId[3]}-${String(mId[2]).padStart(2, '0')}-${String(mId[1]).padStart(2, '0')}`;

  return {
    merchant,
    nominal,
    tanggal,
    catatan: `Scan struk: ${merchant}`.slice(0, 80),
  };
}

function parseNominalId(raw) {
  const bersih = String(raw || '').replace(/[^\d.,]/g, '');
  if (!bersih) return 0;
  /* Hilangkan sen desimal ",00" atau ".00" di akhir */
  const tanpaSen = bersih.replace(/[.,]00$/, '');
  const angka = parseInt(tanpaSen.replace(/[.,]/g, ''), 10);
  return Number.isFinite(angka) ? angka : 0;
}

/* ── Konteks Layar Asisten Maou (wajib patuhi privasi AES-GCM!) ── */
export function ambilRingkasanAmanDokumen() {
  const terkunci = brankasDokumenTerkunci();
  const docs = (cacheState?.dokumen || []).filter(d => !(terkunci && d.sensitif));
  return {
    terkunci,
    jumlahDokumen: docs.length,
    jumlahHalaman: docs.reduce((s, d) => s + (d.halaman?.length || 0), 0),
    jumlahFolder: (cacheState?.folder || FOLDER_DEFAULT).length,
    judulTerbaru: docs.slice(0, 3).map(d => d.judul),
  };
}
