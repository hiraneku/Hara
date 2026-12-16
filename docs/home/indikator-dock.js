import { tenggatTodo } from '../notes/pengingat.js?v=20261216024527';
import { punyaKunci } from '../notes/kunci.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';

// Batas sama dengan tugasMendatang dan tenggatHariIni. Satu lintasan,
// tanpa mengurutkan atau menyimpan teks, ID catatan maupun jumlah.
export function hitungIndikator(notes, waktu = new Date(), terkunci = punyaKunci) {
  const awal = new Date(waktu).setHours(0,0,0,0);
  const hari = 86400000;
  const hasil = {'u-task':0, 'u-rem':0};
  for (const n of notes || []) {
    if (!n || n.deletedAt || n.trashed || n.trashedAt || n.archived || n.locked || terkunci(n)) continue;
    for (const x of tenggatTodo(n)) {
      if (x.waktu < awal + 7 * hari) hasil['u-task']++;
      if (x.waktu < awal + hari && !x.blok.meta?.done) hasil['u-rem']++;
    }
  }
  return hasil;
}

export function perbaruiIndikator(dock, notes) {
  const mode = dock?.dataset.indikator;
  if (mode !== 'titik' && mode !== 'angka') return;
  const tombol = dock.querySelectorAll('[data-favorit="u-task"],[data-favorit="u-rem"]');
  if (!tombol.length) return;
  const hitung = hitungIndikator(notes);
  for (const btn of tombol) {
    const jumlah = hitung[btn.dataset.favorit];
    let tanda = btn.querySelector('.bh-indikator');
    if (!jumlah) {
      tanda?.remove();
      btn.setAttribute('aria-label',btn.title);
      continue;
    }
    if (!tanda) {
      tanda = document.createElement('i');
      tanda.className = 'bh-indikator';
      tanda.setAttribute('aria-hidden','true');
      btn.querySelector('.bh-alat-ikon').append(tanda);
    }
    const angka = mode === 'angka';
    tanda.textContent = angka ? (jumlah > 99 ? '99+' : String(jumlah)) : '';
    const info = angka ? `${t('Belum selesai')}: ${jumlah}` : t('Perlu perhatian');
    btn.setAttribute('aria-label',`${btn.title} · ${info}`);
  }
}
