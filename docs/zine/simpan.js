/* Studio Zine & Komik — Penyimpanan Proyek & Jembatan Aset Foto/Piksel. */
import { daftarProyek as daftarFoto, ambilBlobFoto } from '../foto/simpan.js?v=20261215140721';
import { daftarProyek as daftarPiksel } from '../pixel/simpan.js?v=20261215140721';
import { proyekZineBaru, normalisasiProyekZine } from './logika.js?v=20261215140721';

const KUNCI_ZINE = 'hara.v1.zine';
const MAKS_PROYEK = 12;

function bacaSemua() {
  try {
    const raw = localStorage.getItem(KUNCI_ZINE);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.map(normalisasiProyekZine) : [];
  } catch { return []; }
}

function tulisSemua(arr) {
  try {
    localStorage.setItem(KUNCI_ZINE, JSON.stringify(arr.slice(0, MAKS_PROYEK)));
    return true;
  } catch { return false; }
}

export function daftarProyekZine() {
  return bacaSemua().sort((a, b) => (b.diubah || 0) - (a.diubah || 0));
}

export function muatProyekZineAktif() {
  const list = daftarProyekZine();
  return list[0] || proyekZineBaru();
}

export function simpanProyekZine(proyek) {
  const bersih = normalisasiProyekZine({ ...proyek, diubah: Date.now() });
  const list = bacaSemua().filter(x => x.id !== bersih.id);
  list.unshift(bersih);
  const ok = tulisSemua(list);
  return { ok, proyek: bersih };
}

export function hapusProyekZine(id) {
  tulisSemua(bacaSemua().filter(x => x.id !== id));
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
