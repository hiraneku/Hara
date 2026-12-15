/* Memori "Insane" 4-Lapis Berbasis IndexedDB (M3 & S11 — 100% lokal & terisolasi 2-kompartemen).
   Store:
   1. core     — Core Identity Vault (fakta abadi + riwayat perubahan dulu -> sekarang)
   2. entities — Entity & Topic Graph (orang, proyek, tempat, topik yang ditautkan otomatis)
   3. timeline — Deep Episodic Timeline lintas bulan/tahun (tanpa batas 80 item localStorage)
   4. diary    — Buku Catatan Maou (S11: refleksi harian opsional yang bisa disunting/dihapus)

   Dilengkapi fallback in-memory murni agar berjalan mulus di WebView, browser, maupun uji Node/jsdom. */

const DB_NAME = 'hara-maou-memori';
const DB_VER = 1;
const STORES = ['core', 'entities', 'timeline', 'diary'];

const memCache = {
  core: [],
  entities: [],
  timeline: [],
  diary: [],
};
let dbPromise = null;

function normKomp(k) {
  return k === 'owner' ? 'owner' : 'ordinary';
}

function idUnik(p = 'm4') {
  return `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/* Penjaga privasi ketat: tolak API key, password, token, seed phrase, & rahasia */
export function mengandungRahasiaMemori(teks = '') {
  const s = String(teks || '');
  return /(?:sk-[a-z0-9]{16,}|AIza[0-9A-Za-z\-_]{20,}|ghp_[A-Za-z0-9]{20,}|password\s*[:=]|kata\s+sandi\s*[:=]|pin\s*[:=]\s*\d{4,}|seed\s+phrase|private\s+key)/i.test(s);
}

function bukaDb() {
  if (dbPromise) return dbPromise;
  if (typeof indexedDB === 'undefined') {
    dbPromise = Promise.resolve(null);
    return dbPromise;
  }
  dbPromise = new Promise(resolve => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const name of STORES) {
          if (!db.objectStoreNames.contains(name)) {
            db.createObjectStore(name, { keyPath: 'id' });
          }
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

async function simpanItemStore(storeName, item) {
  const db = await bukaDb();
  if (!db) return false;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(item);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function hapusItemStore(storeName, id) {
  const db = await bukaDb();
  if (!db) return false;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

/* Muat seluruh 4 lapis ke RAM cache agar pencarianSinkron super cepat (< 2 ms) */
export async function muatSemuaMemoriDalam() {
  const db = await bukaDb();
  if (!db) return { ...memCache, mode: 'memory-fallback' };
  for (const name of STORES) {
    const rows = await new Promise(resolve => {
      try {
        const tx = db.transaction(name, 'readonly');
        const req = tx.objectStore(name).getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
    if (rows.length) memCache[name] = rows;
  }
  return {
    core: memCache.core.length,
    entities: memCache.entities.length,
    timeline: memCache.timeline.length,
    diary: memCache.diary.length,
    mode: 'indexeddb',
  };
}

function tokenEntitas(teks = '') {
  return [...new Set(String(teks || '').toLowerCase().match(/[a-z0-9\u3040-\u9fff]{3,}/g) || [])].slice(0, 16);
}

/* 1. Core Identity Vault (mendukung riwayat perubahan dulu -> sekarang!) */
export async function simpanMemoriInti({ kunci = '', nilai = '', kategori = 'preferensi', kompartemen = 'ordinary', karakterId = 'maou-sylvaine' } = {}) {
  const v = String(nilai || '').trim().slice(0, 320);
  if (!v || mengandungRahasiaMemori(v)) return null;
  const k = normKomp(kompartemen);
  const keySlug = String(kunci || v.slice(0, 32)).toLowerCase().replace(/[^a-z0-9\u3040-\u9fff]+/g, '-').slice(0, 40);
  const lama = memCache.core.find(x => x.kunci === keySlug && x.kompartemen === k && x.karakterId === karakterId);
  const sekarang = Date.now();
  let item;
  if (lama) {
    const riwayat = Array.isArray(lama.riwayatPerubahan) ? [...lama.riwayatPerubahan] : [];
    if (lama.nilai !== v) riwayat.unshift({ nilai: lama.nilai, pada: lama.diubah || sekarang });
    item = { ...lama, nilai: v, kategori, riwayatPerubahan: riwayat.slice(0, 10), diubah: sekarang };
    const idx = memCache.core.findIndex(x => x.id === lama.id);
    memCache.core[idx] = item;
  } else {
    item = { id: idUnik('core'), kunci: keySlug, nilai: v, kategori, kompartemen: k, karakterId, riwayatPerubahan: [], dibuat: sekarang, diubah: sekarang };
    memCache.core.unshift(item);
  }
  await simpanItemStore('core', item);
  return { ...item };
}

/* 2. Entity & Topic Graph */
export async function catatEntitasMemori({ nama = '', jenis = 'topik', catatan = '', relasi = [], kompartemen = 'ordinary', karakterId = 'maou-sylvaine' } = {}) {
  const n = String(nama || '').trim().slice(0, 64);
  const c = String(catatan || '').trim().slice(0, 280);
  if (!n || mengandungRahasiaMemori(c)) return null;
  const k = normKomp(kompartemen);
  const slug = n.toLowerCase();
  const ada = memCache.entities.find(x => x.slug === slug && x.kompartemen === k && x.karakterId === karakterId);
  const sekarang = Date.now();
  let item;
  if (ada) {
    const gabRelasi = [...new Set([...(ada.relasi || []), ...(Array.isArray(relasi) ? relasi : [])])].slice(0, 16);
    item = { ...ada, catatan: c || ada.catatan, relasi: gabRelasi, frekuensi: (ada.frekuensi || 1) + 1, diubah: sekarang };
    memCache.entities[memCache.entities.findIndex(x => x.id === ada.id)] = item;
  } else {
    item = {
      id: idUnik('ent'),
      slug,
      nama: n,
      jenis,
      catatan: c,
      relasi: Array.isArray(relasi) ? relasi.slice(0, 16) : [],
      frekuensi: 1,
      kompartemen: k,
      karakterId,
      dibuat: sekarang,
      diubah: sekarang,
    };
    memCache.entities.unshift(item);
  }
  await simpanItemStore('entities', item);
  return { ...item };
}

/* 3. Deep Episodic Timeline lintas bulan/tahun */
export async function simpanTimelineEpisodik({ judul = '', ringkasan = '', tanggalIso = '', kompartemen = 'ordinary', karakterId = 'maou-sylvaine' } = {}) {
  const r = String(ringkasan || '').trim().slice(0, 500);
  if (!r || mengandungRahasiaMemori(r)) return null;
  const d = new Date();
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(tanggalIso)
    ? tanggalIso
    : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const item = {
    id: idUnik('tl'),
    judul: String(judul || r.slice(0, 48)).trim().slice(0, 80),
    ringkasan: r,
    tanggalIso: iso,
    bulan: iso.slice(0, 7),
    kataKunci: tokenEntitas(`${judul} ${r}`),
    kompartemen: normKomp(kompartemen),
    karakterId,
    waktu: Date.now(),
  };
  memCache.timeline.unshift(item);
  await simpanItemStore('timeline', item);
  return { ...item };
}

/* 4. Buku Catatan Maou (S11 — Diary harian opsional, terisolasi per kompartemen) */
export async function tulisBukuCatatanMaou({ tanggalIso = '', isi = '', mood = 'nyaman', kompartemen = 'ordinary', karakterId = 'maou-sylvaine' } = {}) {
  const teks = String(isi || '').trim().slice(0, 800);
  if (!teks || mengandungRahasiaMemori(teks)) return null;
  const d = new Date();
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(tanggalIso)
    ? tanggalIso
    : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const item = {
    id: idUnik('dry'),
    tanggalIso: iso,
    isi: teks,
    mood,
    kompartemen: normKomp(kompartemen),
    karakterId,
    waktu: Date.now(),
  };
  memCache.diary.unshift(item);
  await simpanItemStore('diary', item);
  return { ...item };
}

export function daftarBukuCatatanMaou({ kompartemen = 'ordinary', karakterId = 'maou-sylvaine', batas = 30 } = {}) {
  const k = normKomp(kompartemen);
  return memCache.diary
    .filter(x => x.kompartemen === k && (!karakterId || x.karakterId === karakterId))
    .sort((a, b) => (b.waktu || 0) - (a.waktu || 0))
    .slice(0, batas)
    .map(x => ({ ...x }));
}

export async function hapusBukuCatatanMaou(id, { kompartemen = 'ordinary' } = {}) {
  const k = normKomp(kompartemen);
  const idx = memCache.diary.findIndex(x => x.id === id && x.kompartemen === k);
  if (idx < 0) return false;
  memCache.diary.splice(idx, 1);
  await hapusItemStore('diary', id);
  return true;
}

/* Precision Retrieval Lintas 4 Lapis (hanya kembalikan yang relevan & cocok kompartemen!) */
export function cariMemoriDalam(kueri = '', {
  kompartemen = 'ordinary',
  karakterId = 'maou-sylvaine',
  batas = 6,
  izinkanTimeline = false,
} = {}) {
  const k = normKomp(kompartemen);
  const toks = tokenEntitas(kueri);
  if (!toks.length) return [];
  const kandidat = [];

  for (const c of memCache.core) {
    if (c.kompartemen !== k || c.karakterId !== karakterId) continue;
    const hay = `${c.kunci} ${c.nilai}`.toLowerCase();
    let skor = 0;
    for (const t of toks) if (hay.includes(t)) skor += 14;
    if (skor > 0) kandidat.push({ lapis: 'core', skor, id: c.id, teks: c.nilai, sumber: c.kunci, waktu: c.diubah });
  }
  for (const e of memCache.entities) {
    if (e.kompartemen !== k || e.karakterId !== karakterId) continue;
    const hay = `${e.nama} ${e.catatan} ${(e.relasi || []).join(' ')}`.toLowerCase();
    let skor = 0;
    for (const t of toks) {
      if (e.slug.includes(t)) skor += 16;
      else if (hay.includes(t)) skor += 8;
    }
    if (skor > 0) kandidat.push({ lapis: 'entity', skor, id: e.id, teks: `${e.nama}: ${e.catatan}`, sumber: e.nama, waktu: e.diubah });
  }
  if (izinkanTimeline) {
    for (const tl of memCache.timeline) {
      if (tl.kompartemen !== k || tl.karakterId !== karakterId) continue;
      const hay = `${tl.judul} ${tl.ringkasan} ${(tl.kataKunci || []).join(' ')}`.toLowerCase();
      let skor = 0;
      for (const t of toks) if (hay.includes(t)) skor += 12;
      if (skor >= 12) kandidat.push({ lapis: 'timeline', skor, id: tl.id, teks: `[${tl.tanggalIso}] ${tl.judul}: ${tl.ringkasan}`, sumber: tl.tanggalIso, waktu: tl.waktu });
    }
  }

  kandidat.sort((a, b) => b.skor - a.skor || (b.waktu || 0) - (a.waktu || 0));
  return kandidat.slice(0, batas);
}

export function statistikMemoriDalam(kompartemen = 'ordinary') {
  const k = normKomp(kompartemen);
  return {
    core: memCache.core.filter(x => x.kompartemen === k).length,
    entities: memCache.entities.filter(x => x.kompartemen === k).length,
    timeline: memCache.timeline.filter(x => x.kompartemen === k).length,
    diary: memCache.diary.filter(x => x.kompartemen === k).length,
  };
}

export function resetCacheMemoriDalamUntukUji() {
  for (const name of STORES) memCache[name] = [];
}
