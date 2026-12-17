// Parser murni: tidak membaca penyimpanan, membuka layar, atau menjalankan aksi.
function nominal(s) {
  const m = s.match(/^(?:(pemasukan|pengeluaran|masuk|keluar)\s+)?(.+?)\s+(rp\.?\s*)?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,3}))?\s*(rb|ribu|k|jt|juta)?$/i);
  if (!m || (!m[1] && !m[3] && !m[6]) || (m[5] && !m[6])) return null;
  const isi = m[2].trim();
  if (!/\p{L}/u.test(isi) || /[\d.,+-]$/.test(isi)) return null;
  const faktor = !m[6] ? 1 : /^j/i.test(m[6]) ? 1000000 : 1000;
  const nilai = Number(m[4].replaceAll('.',''))*faktor + Number((m[5] || '').padEnd(3,'0'))*(faktor/1000);
  if (!Number.isSafeInteger(nilai) || nilai<=0) return null;
  const masuk = m[1] ? /^(pemasukan|masuk)$/i.test(m[1]) : /^(gaji|bonus|pendapatan)\b|\bmasuk$/i.test(isi);
  return {jenis:'transaksi',isi,nilai,arah:masuk?'masuk':'keluar'};
}

export function perintahLokal(raw,sekarang = new Date()) {
  const s = String(raw ?? '').trim().replace(/\s+/g,' ');
  if (!s || s.length>500 || /^(?:ai\b|\/ai\b|\?|tanya\b)/i.test(s)) return null;
  let m = s.match(/^(?:cari|putar playlist|ganti tema|catat|buat catatan) (.+)$/i);
  if (m) {
    const jenis = /^cari /i.test(s)?'cari':/^putar/i.test(s)?'playlist':/^ganti/i.test(s)?'tema':'catatan';
    return {jenis,isi:m[1]};
  }
  m = s.match(/^fokus (\d{1,3}) menit$/i);
  if (m) return +m[1]>0 ? {jenis:'fokus',menit:+m[1]} : null;
  m = s.match(/^ingatkan(?: aku| saya)? (\d{1,4}) (menit|jam) lagi(?: (.+))?$/i);
  if (m) {
    const menit = +m[1]*(m[2].toLowerCase()==='jam'?60:1);
    if (!menit || menit>1440) return null;
    return {jenis:'pengingat',isi:m[3]||'',waktu:+sekarang+menit*60000};
  }
  if (/^(?:note|catatan|n:) /i.test(s)) return null;
  const hari = s.match(/\b(besok|hari ini)\b/gi) || [];
  // Abaikan angka biasa seperti nomor ruang; hanya satu waktu yang tegas.
  const waktu = [...s.matchAll(/\b(?:jam |pukul )?(\d{1,2})(?:[:.](\d{2}))?(?: (pagi|siang|sore|malam))?(?![:.]\d)\b/gi)]
    .filter(x=>x[2] || x[3] || /^(jam|pukul)/i.test(x[0]));
  const jam = waktu[0];
  if (waktu.length>1) return null;
  if (jam && (hari.length || /^(?:jam|pukul|agenda|tugas|todo) /i.test(s))) {
    let h = +jam[1];
    const fase = jam[3]?.toLowerCase();
    if (hari.length>1 || h>23 || +jam[2]>59 || (fase && (h<1 || h>12))) return null;
    if (fase==='pagi' || (fase==='malam' && h===12)) h %= 12;
    else if (fase && !(fase==='siang' && h===11)) h = h%12 + 12;
    const isi = (s.slice(0,jam.index)+' '+s.slice(jam.index+jam[0].length)).replace(/\b(besok|hari ini)\b/i,' ').replace(/^(?:agenda|tugas|todo) /i,'').replace(/\s+/g,' ').trim();
    if (!isi || /\b(?:jam|pukul) \d|\d[:.]\d\d/.test(isi)) return null;
    return {jenis:/^(todo|tugas) /i.test(s)?'todo':'agenda',isi,hariGeser:hari[0]?.toLowerCase()==='besok'?1:0,jam:`${String(h).padStart(2,'0')}:${jam[2]||'00'}`};
  }
  if (/^(?:agenda |tugas |todo |@|t:|a:)/i.test(s)) return null;
  return nominal(s);
}
