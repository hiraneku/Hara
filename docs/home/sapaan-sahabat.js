import { t } from '../core/i18n.js?v=20261216024527';

// Tetap sama saat kartu disegarkan. Tidak ada riwayat pribadi yang disimpan.
const sapaan = {
  pagi:['Selamat pagi{nama}. Mulai pelan-pelan, ya.','Pagi{nama}. Kita buka halaman baru?'],
  siang:['Selamat siang{nama}. Mau cerita sebentar?','Siang{nama}. Aku baru menutup buku.'],
  sore:['Sore{nama}. Bagaimana harimu?','Selamat sore{nama}. Kita rehat sebentar?'],
  malam:['Malam{nama}. Perpustakaan sudah sepi.','Selamat malam{nama}. Aku di sini.'],
  larut:['Sudah larut{nama}. Aku temani sebentar.','Malam ini sunyi sekali{nama}.'],
};
export function pesanSahabat(lc,waktu,{maou,nama,salam,hening}) {
  if (hening) return {teks:t('Aku di sini, menemanimu.')};
  const dekat = lc.agendaHariIni?.find(a=>!a.sepanjangHari && a.mulai>waktu.getTime() && a.mulai-waktu.getTime()<=3600000);
  let saran;
  if (dekat) saran = {jenis:'agenda',teks:t('Sebentar lagi ada agenda. Mau lihat jadwalnya?'),detail:dekat.judul};
  else if (lc.tugasTerbuka>0) saran = {jenis:'tugas',teks:t('Ada {n} tugas terbuka. Kita pilih satu dulu?',{n:lc.tugasTerbuka})};
  else if (lc.musik?.sedangPutar) saran = {jenis:'musik',teks:t('Mau ngobrol tentang lagu ini?'),detail:lc.musik.judul};
  if (saran) return maou ? saran : {...saran,teks:salam,detail:saran.teks};
  if (!maou) return {teks:salam};
  const hari = Date.UTC(waktu.getFullYear(),waktu.getMonth(),waktu.getDate())/86400000;
  const pilihan = sapaan[lc.faseWaktu] || sapaan.larut;
  return {teks:t(pilihan[Math.abs(hari)%pilihan.length],{nama:nama?`, ${nama}`:''})};
}
