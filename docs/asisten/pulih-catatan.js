import { state, simpanTahan } from '../core/store.js?v=20261216024527';
import { catatanTerlihat } from './rag-lokal.js?v=20261216024527';

export const GAGAL_TULIS=Symbol();

// Ambil versi saat aksi berhasil, bukan ketika pengguna menekan Undo.
export function pemulihCatatan(n, lama) {
  const versi=JSON.stringify(n);
  return async () => {
    const daftar=state.notes;
    const i=daftar.indexOf(n);
    if (i<0 || !catatanTerlihat(n) || JSON.stringify(n)!==versi) return false;
    if (!lama) {
      daftar.splice(i,1);
      const ok=await simpanTahan();
      if (state.notes!==daftar || daftar.some(x=>x.id===n.id)) return false;
      if (!ok) { daftar.splice(i,0,n); throw GAGAL_TULIS; }
      return ok;
    }
    const kini=Object.fromEntries(Object.keys(lama).map(k=>[k,n[k]]));
    Object.assign(n,lama);
    const pulih=JSON.stringify(n);
    const ok=await simpanTahan();
    if (!state.notes.includes(n) || JSON.stringify(n)!==pulih) return false;
    if (!ok) { Object.assign(n,kini); throw GAGAL_TULIS; }
    return ok && catatanTerlihat(n);
  };
}
