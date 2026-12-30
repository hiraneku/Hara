import { state, simpanTahan } from '../core/store.js?v=20261216024527';
import { catatanTerlihat } from './rag-lokal.js?v=20261216024527';
import { barisPerubahanJudul, catatRiwayatCatatan } from './riwayat-catatan.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';

const klonBlok = (blok) => JSON.parse(JSON.stringify(blok || []));

export const GAGAL_TULIS=Symbol();

// Ambil versi saat aksi berhasil, bukan ketika pengguna menekan Undo.
export function pemulihCatatan(n, lama) {
  const versi=JSON.stringify(n);
  return async () => {
    const daftar=state.notes;
    const i=daftar.indexOf(n);
    if (i<0 || !catatanTerlihat(n) || JSON.stringify(n)!==versi) return false;
    if (!lama) {
      const sebelumHapus=klonBlok(n.blocks);
      daftar.splice(i,1);
      const ok=await simpanTahan();
      if (state.notes!==daftar || daftar.some(x=>x.id===n.id)) return false;
      if (!ok) { daftar.splice(i,0,n); throw GAGAL_TULIS; }
      /* 22.3: transit undo juga perubahan nyata — terekam apa adanya. */
      if (ok) catatRiwayatCatatan({ noteId:n.id, judul:n.title, label:t('Urungkan perubahan') }, sebelumHapus, []);
      return ok;
    }
    const kini=Object.fromEntries(Object.keys(lama).map(k=>[k,n[k]]));
    const sebelumPulih=klonBlok(n.blocks);
    const judulSebelum=n.title;
    Object.assign(n,lama);
    const pulih=JSON.stringify(n);
    const ok=await simpanTahan();
    if (!state.notes.includes(n) || JSON.stringify(n)!==pulih) return false;
    if (!ok) { Object.assign(n,kini); throw GAGAL_TULIS; }
    if (ok) catatRiwayatCatatan({ noteId:n.id, judul:n.title, label:t('Urungkan perubahan') }, sebelumPulih, klonBlok(lama.blocks), barisPerubahanJudul(judulSebelum, n.title));
    return ok && catatanTerlihat(n);
  };
}
