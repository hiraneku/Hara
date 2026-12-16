/* ══ Penyimpanan Calculator Suite Hara (localStorage ringan & 100% offline) ══ */

import { KURS_DEFAULT_IDR } from './konverter.js?v=20261216024527';

const KEY_STORE = 'hara.v1.kalkulator.v1';
const MAKS_RIWAYAT = 150;
const MAKS_SNAPSHOT = 30;

let cache = null;

const uid = (p = 'kl') => `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

function stateAwal() {
  return {
    versi: 1,
    riwayat: [],      /* [{ id, ekspresi, hasil, nilai, mode, label, waktu }] */
    memori: 0,
    ans: 0,
    favoritUnit: ['length:m', 'length:km', 'weight:kg', 'temperature:c', 'data:mb', 'currency:USD'],
    kursIdr: { ...KURS_DEFAULT_IDR },
    snapshot: [],     /* [{ id, judul, jenis, ringkas, waktu }] */
    pref: {
      sudut: 'deg',
      sciMode: false,
      haptic: true,
      dataBase: 'si',
      ppnPersen: 11,
    },
  };
}

export function resetCacheKalkulatorUntukUji() { cache = null; }

export function muatStateKalkulator() {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY_STORE);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === 'object') {
      const def = stateAwal();
      cache = {
        ...def,
        ...parsed,
        riwayat: Array.isArray(parsed.riwayat) ? parsed.riwayat : [],
        favoritUnit: Array.isArray(parsed.favoritUnit) ? parsed.favoritUnit : def.favoritUnit,
        kursIdr: { ...KURS_DEFAULT_IDR, ...(parsed.kursIdr || {}) },
        snapshot: Array.isArray(parsed.snapshot) ? parsed.snapshot : [],
        pref: { ...def.pref, ...(parsed.pref || {}) },
      };
      return cache;
    }
  } catch { /* abaikan */ }
  cache = stateAwal();
  return cache;
}

function simpan() {
  try { localStorage.setItem(KEY_STORE, JSON.stringify(muatStateKalkulator())); } catch { /* abaikan */ }
}

export function simpanPrefKalkulator(patch) {
  const st = muatStateKalkulator();
  st.pref = { ...st.pref, ...(patch || {}) };
  simpan();
  return st.pref;
}

export function catatRiwayatKalkulator({ ekspresi = '', hasil = '', nilai = 0, mode = 'basic', label = '' } = {}) {
  const st = muatStateKalkulator();
  const item = {
    id: uid('kh'),
    ekspresi: String(ekspresi).slice(0, 180),
    hasil: String(hasil).slice(0, 64),
    nilai: Number(nilai) || 0,
    mode: mode === 'sci' ? 'sci' : 'basic',
    label: String(label || '').trim().slice(0, 50),
    waktu: Date.now(),
  };
  st.ans = item.nilai;
  st.riwayat.unshift(item);
  if (st.riwayat.length > MAKS_RIWAYAT) st.riwayat.length = MAKS_RIWAYAT;
  simpan();
  return item;
}

export function beriLabelRiwayat(id, label) {
  const st = muatStateKalkulator();
  const it = st.riwayat.find(x => x.id === id);
  if (it) { it.label = String(label || '').trim().slice(0, 50); simpan(); }
  return it || null;
}

export function hapusRiwayatItem(id) {
  const st = muatStateKalkulator();
  st.riwayat = st.riwayat.filter(x => x.id !== id);
  simpan();
}

export function bersihkanRiwayatKalkulator() {
  const st = muatStateKalkulator();
  st.riwayat = [];
  simpan();
}

/* Memori klasik kalkulator (MC / MR / MS / M+ / M-) */
export function operasiMemori(aksi, nilai = 0) {
  const st = muatStateKalkulator();
  const v = Number(nilai) || 0;
  if (aksi === 'MC') st.memori = 0;
  else if (aksi === 'MS') st.memori = v;
  else if (aksi === 'M+') st.memori = Number((st.memori + v).toPrecision(12));
  else if (aksi === 'M-') st.memori = Number((st.memori - v).toPrecision(12));
  simpan();
  return st.memori;
}

export function ubahKursOffline(kode, nilaiIdr) {
  const st = muatStateKalkulator();
  const v = Number(nilaiIdr);
  if (kode && kode !== 'IDR' && Number.isFinite(v) && v > 0) {
    st.kursIdr[kode] = v;
    simpan();
  }
  return st.kursIdr;
}

export function toggleFavoritUnit(kunci) {
  const st = muatStateKalkulator();
  if (st.favoritUnit.includes(kunci)) st.favoritUnit = st.favoritUnit.filter(x => x !== kunci);
  else st.favoritUnit.unshift(kunci);
  simpan();
  return st.favoritUnit;
}

export function simpanSnapshotKalkulator({ judul = '', jenis = 'loan', ringkas = '' } = {}) {
  const st = muatStateKalkulator();
  const item = {
    id: uid('sn'),
    judul: String(judul || 'Simulasi').trim().slice(0, 60),
    jenis: String(jenis || 'loan'),
    ringkas: String(ringkas || '').slice(0, 260),
    waktu: Date.now(),
  };
  st.snapshot.unshift(item);
  if (st.snapshot.length > MAKS_SNAPSHOT) st.snapshot.length = MAKS_SNAPSHOT;
  simpan();
  return item;
}

export function hapusSnapshotKalkulator(id) {
  const st = muatStateKalkulator();
  st.snapshot = st.snapshot.filter(x => x.id !== id);
  simpan();
}

export function ambilRingkasanKalkulator() {
  const st = muatStateKalkulator();
  return {
    jumlahRiwayat: st.riwayat.length,
    memori: st.memori,
    ans: st.ans,
    riwayatTerbaru: st.riwayat.slice(0, 3).map(x => `${x.ekspresi} = ${x.hasil}`),
    jumlahSnapshot: st.snapshot.length,
  };
}
