/* Riwayat lokal pemutaran; bisa dimatikan dan dihapus pengguna kapan saja.
   B14: Top Lagu, total durasi mendengarkan, dan hapus 1 entri riwayat. */
const KUNCI = 'hara.v1.musik.riwayat';
const MAKS = 200;
let cache;

function muat() {
  if (cache) return cache;
  try {
    const x = JSON.parse(localStorage.getItem(KUNCI) || 'null');
    cache = { aktif: x?.aktif !== false, entri: Array.isArray(x?.entri) ? x.entri.filter(e => e && typeof e.id === 'string').slice(-MAKS) : [] };
  } catch { cache = { aktif: true, entri: [] }; }
  return cache;
}

function simpan() { try { localStorage.setItem(KUNCI, JSON.stringify(muat())); } catch {} }

export const riwayatAktif = () => muat().aktif;
export const ambilRiwayat = () => muat().entri.slice().reverse();

export function catatPutar(id, waktu = Date.now(), durasi = 0) {
  const x = muat();
  if (!x.aktif || typeof id !== 'string') return false;
  const terakhir = x.entri.at(-1);
  if (terakhir?.id === id && waktu - terakhir.waktu < 15000) return false;
  const entri = { id, waktu };
  if (Number.isFinite(durasi) && durasi > 0) entri.durasi = Math.round(durasi);
  x.entri.push(entri);
  if (x.entri.length > MAKS) x.entri.splice(0, x.entri.length - MAKS);
  simpan();
  return true;
}

export function aturRiwayatAktif(aktif) { muat().aktif = !!aktif; simpan(); }
export function hapusRiwayat() { muat().entri = []; simpan(); }

/* C10: Pulihkan riwayat dari cadangan JSON (gabung atau timpa). */
export function pulihkanRiwayat(data, mode = 'gabung') {
  const x = muat();
  if (!data || typeof data !== 'object') return 0;
  if (typeof data.aktif === 'boolean') x.aktif = data.aktif;
  const masuk = Array.isArray(data.entri)
    ? data.entri
      .filter(e => e && typeof e.id === 'string' && Number.isFinite(Number(e.waktu)))
      .map(e => {
        const o = { id: e.id, waktu: Math.round(Number(e.waktu)) };
        if (Number.isFinite(Number(e.durasi)) && Number(e.durasi) > 0) o.durasi = Math.round(Number(e.durasi));
        return o;
      })
    : [];
  if (mode === 'timpa') {
    x.entri = masuk.sort((a, b) => a.waktu - b.waktu).slice(-MAKS);
    simpan();
    return x.entri.length;
  }
  const kunciAda = new Set(x.entri.map(e => `${e.id}|${e.waktu}`));
  let tambah = 0;
  for (const e of masuk) {
    const k = `${e.id}|${e.waktu}`;
    if (!kunciAda.has(k)) { x.entri.push(e); kunciAda.add(k); tambah++; }
  }
  x.entri.sort((a, b) => a.waktu - b.waktu);
  if (x.entri.length > MAKS) x.entri.splice(0, x.entri.length - MAKS);
  simpan();
  return tambah;
}

/* B14: Hapus satu entri riwayat berdasarkan waktu & id. */
export function hapusEntriRiwayat(waktu, id) {
  const x = muat();
  const w = Number(waktu);
  const idx = x.entri.findIndex(e => e.waktu === w && (!id || e.id === id));
  if (idx < 0) return false;
  x.entri.splice(idx, 1);
  simpan();
  return true;
}

export function formatDurasiRingkas(detik) {
  const d = Math.max(0, Math.round(Number(detik) || 0));
  const jam = Math.floor(d / 3600);
  const menit = Math.floor((d % 3600) / 60);
  const sisa = d % 60;
  if (jam > 0) return `${jam}j ${menit}m`;
  if (menit > 0) return `${menit}m ${sisa}d`;
  return `${sisa}d`;
}

export function statistikRiwayat(ambilDurasi = null) {
  const hitung = new Map();
  const durPerLagu = new Map();
  let totalDetik = 0;
  for (const e of muat().entri) {
    hitung.set(e.id, (hitung.get(e.id) || 0) + 1);
    const d = Number(e.durasi) > 0
      ? Number(e.durasi)
      : (typeof ambilDurasi === 'function' ? Number(ambilDurasi(e.id) || 0) : 0);
    if (d > 0) {
      totalDetik += d;
      durPerLagu.set(e.id, (durPerLagu.get(e.id) || 0) + d);
    }
  }
  const topLagu = [...hitung.entries()]
    .map(([id, jumlah]) => ({ id, jumlah, totalDetik: Math.round(durPerLagu.get(id) || 0) }))
    .sort((a, b) => b.jumlah - a.jumlah || b.totalDetik - a.totalDetik)
    .slice(0, 5);
  return { total: muat().entri.length, lagu: hitung.size, totalDetik: Math.round(totalDetik), topLagu, hitung };
}
