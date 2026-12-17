import { t } from '../core/i18n.js?v=20261216024527';

// Hanya label statis dan rute internal; jangan sisipkan isi pengguna di sini.
const ajakan = {
  hari:['cal','Hari ini masih lapang.','Tambah agenda','data-bh="buat-agenda"'],
  agenda:['cal','Tidak ada agenda pada rentang ini.','Tambah agenda','data-bh="buat-agenda"'],
  terlambat:['cal','Tidak ada tugas terlambat.','Kalender','data-bh="kalender"'],
  fokus:['target','Apa yang ingin kamu selesaikan hari ini?','Tambah prioritas','data-f3="edit" data-idx="0"'],
  foto:['img','Simpan momen yang berarti.','Pilih foto','data-pb="pilih-foto"'],
  catatan:['note','Ide besar dimulai dari satu kalimat.','Buat catatan','data-bh="buat-catatan"'],
  habit:['heart','Mulai dari langkah kecil.','Tambah kebiasaan','data-bwx="habit-edit"'],
  musik:['music','Temukan musik untuk menemani harimu.','Buka Musik','data-bh="musik-buka"'],
};
export function ajakanKosong(jenis) {
  const [ikon,pesan,label,aksi] = ajakan[jenis];
  return `<button type="button" class="bh-ajakan" data-kosong="${jenis}" ${aksi}>
    <svg class="ico" aria-hidden="true"><use href="#i-${ikon}"/></svg>
    <span>${t(pesan)}<strong>${t(label)} <i aria-hidden="true">→</i></strong></span>
  </button>`;
}
