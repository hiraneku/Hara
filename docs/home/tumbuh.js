export function tanggalKebun(d=new Date()) {
  return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0')).join('-');
}
export function tanaman(raw) {
  const jumlah = Number.isSafeInteger(raw?.jumlah) && raw.jumlah>0?raw.jumlah:0;
  const hari = jumlah && /^\d{4}-\d\d-\d\d$/.test(raw?.hari)?raw.hari:'';
  const tahap = [1,3,5,7].filter(n=>jumlah>=n).length;
  return {jumlah,hari,tahap};
}
export function siram(raw,d=new Date()) {
  const lama = tanaman(raw);
  const hari = tanggalKebun(d);
  return hari<=lama.hari?lama:tanaman({hari,jumlah:lama.jumlah+1});
}
