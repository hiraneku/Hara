export const langkah = {
  pagi:[['Cek tugas','task'],['Catat suasana hati','ritme']],
  belajar:[['Tinjau rencana','task'],['Siapkan musik','musik'],['Latihan kartu','kartu']],
  kreatif:[['Siapkan musik','musik'],['Buka studio','pixel']],
  tidur:[['Refleksi hari ini','ritme'],['Siapkan jam meja','standby']],
};
export function hariRutin(raw,now=new Date()) {
  const hari = now.toDateString();
  const jam = now.getHours();
  const awal = jam<5 || jam>=21?'tidur':jam<11?'pagi':jam<16?'belajar':'kreatif';
  const pilih = Object.keys(langkah).includes(raw?.pilih)?raw.pilih:awal;
  const valid = Object.entries(langkah).flatMap(([k,list])=>list.map(([,id])=>k+'-'+id));
  const cek = hari===raw?.hari && Array.isArray(raw.cek)?valid.filter(id=>raw.cek.includes(id)):[];
  return {hari,pilih,cek};
}
