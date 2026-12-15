/* Studio Zine & Komik — Penyimpanan Proyek Besar (IndexedDB + Fallback localStorage) & Jembatan Foto/Piksel. */
import { daftarProyek as daftarFoto, ambilBlobFoto } from '../foto/simpan.js?v=20261215142158';
import { daftarProyek as daftarPiksel } from '../pixel/simpan.js?v=20261215142158';
import { proyekZineBaru, normalisasiProyekZine, idAcakZine } from './logika.js?v=20261215142158';
import { idbSimpanProyek, idbDaftarProyek, idbHapusProyek } from './aset-db.js?v=20261215142158';

const KUNCI_ZINE = 'hara.v1.zine';
const MAKS_PROYEK = 32;

function bacaLs() {
  try {
    const raw = localStorage.getItem(KUNCI_ZINE);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.map(normalisasiProyekZine) : [];
  } catch { return []; }
}

function tulisLsRingan(arr) {
  try {
    localStorage.setItem(KUNCI_ZINE, JSON.stringify(arr.slice(0, 12)));
    return true;
  } catch { return false; }
}

export function daftarProyekZine() {
  return bacaLs().sort((a, b) => (b.diubah || 0) - (a.diubah || 0));
}

export async function daftarProyekZineAsync() {
  const idb = await idbDaftarProyek();
  const ls = bacaLs();
  const peta = new Map();
  for (const x of [...ls, ...idb]) {
    const ok = normalisasiProyekZine(x);
    const ada = peta.get(ok.id);
    if (!ada || (ok.diubah || 0) > (ada.diubah || 0)) peta.set(ok.id, ok);
  }
  return [...peta.values()].sort((a, b) => (b.diubah || 0) - (a.diubah || 0)).slice(0, MAKS_PROYEK);
}

export function muatProyekZineAktif() {
  const list = daftarProyekZine();
  return list[0] || proyekZineBaru();
}

export function simpanProyekZine(proyek) {
  const bersih = normalisasiProyekZine({ ...proyek, diubah: Date.now() });
  // Tulis asinkron ke IndexedDB untuk kapasitas gambar besar tanpa batas 5 MB
  idbSimpanProyek(bersih).catch(() => {});
  // Sinkron cepat ke localStorage bila muat (juga menjadi penunjuk proyek terbaru)
  const list = bacaLs().filter(x => x.id !== bersih.id);
  list.unshift(bersih);
  const okLs = tulisLsRingan(list);
  // Bila localStorage penuh akibat base64 besar, tetap sukses karena tersimpan di IndexedDB
  return { ok: true, idb: true, ls: okLs, proyek: bersih };
}

export function duplikatProyekZine(proyek) {
  const salin = normalisasiProyekZine({
    ...JSON.parse(JSON.stringify(proyek)),
    id: idAcakZine('zn'),
    judul: `${proyek.judul || 'Zine'} (Salinan)`.slice(0, 80),
    diubah: Date.now(),
  });
  simpanProyekZine(salin);
  return salin;
}

export function hapusProyekZine(id) {
  idbHapusProyek(id).catch(() => {});
  tulisLsRingan(bacaLs().filter(x => x.id !== id));
}

export function ringkasZineUntukBeranda() {
  const list = daftarProyekZine();
  if (!list.length) return null;
  const p = list[0];
  return { id: p.id, judul: p.judul, jumlahHal: p.halaman.length, edisi: p.edisi || '' };
}

/* Ambil daftar aset siap pakai dari Studio Foto & Studio Piksel */
export function daftarAsetStudioFoto() {
  try { return (daftarFoto() || []).slice(0, 24); } catch { return []; }
}

export async function ambilDataUrlFoto(id) {
  try {
    const blob = await ambilBlobFoto(id);
    if (!blob) return '';
    return await new Promise((ok, gagal) => {
      const r = new FileReader();
      r.onload = () => ok(typeof r.result === 'string' ? r.result : '');
      r.onerror = gagal;
      r.readAsDataURL(blob);
    });
  } catch { return ''; }
}

export async function daftarAsetStudioPiksel() {
  try { return (await daftarPiksel() || []).slice(0, 24); } catch { return []; }
}
