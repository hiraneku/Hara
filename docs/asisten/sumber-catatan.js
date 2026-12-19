import { state } from '../core/store.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { lompatKe } from '../notes/lompat-tautan.js?v=20261216024527';
import { catatanTerlihat } from './rag-lokal.js?v=20261216024527';

// Kartu riwayat dapat hidup lebih lama daripada izin, catatan, atau bloknya.
export function bukaSumberCatatan(jenis,target,sub,sebelumBuka) {
  const lokasi=jenis==='lokasi-catatan';
  const tujuan=state.notes.filter(n=>n?.id===target);
  const n=tujuan[0];
  if ((!lokasi && jenis!=='buka-catatan') || !target || tujuan.length!==1 ||
      !catatanTerlihat(n) || !Array.isArray(n.blocks) ||
      (lokasi && (!sub || n.blocks.filter(b=>b?.id===sub).length!==1))) {
    toast(t('Lokasi tidak tersedia. Cari ulang di catatan.'));
    return false;
  }
  sebelumBuka?.();
  lompatKe(target,lokasi?sub:null);
  return true;
}
