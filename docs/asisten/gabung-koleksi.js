import { t } from '../core/i18n.js?v=20261216024527';
import { makeBlock, plainText } from '../notes/note-model.js?v=20261216024527';
import { alamat, tanpaPembungkus } from './identitas-url.js?v=20261216024527';
import { masalahFormat } from './format-koleksi.js?v=20261216024527';
import { bukti } from './bukti.js?v=20261216024527';
import { sumberKoleksi, indeksKoleksi, barisKoleksi, gagalKoleksi } from './daftar-koleksi.js?v=20261216024527';
import { pratinjauGabungan } from './edit-presisi.js?v=20261216024527';

const tolak=teks=>({ok:false,sumber:'aksi',aksi:[],teks:t(teks)});
const petunjuk=()=>tolak('Gunakan: Gabungkan koleksi "Sumber" ke "Tujuan". Sumber tidak dihapus.');

// Jangan memecah sel, menyalin HTML aktif, atau membuang teks di sekitar URL.
function mandiri(b,key) {
  if (!['paragraph','bullet','ordered-list'].includes(b.type) || /[<>]/.test(b.content) || Object.keys(b.meta||{}).length) return false;
  const teks=plainText({blocks:[b]}).trim();
  return teks.length<=240 && !masalahFormat(teks) && tanpaPembungkus(teks)===teks && alamat(teks)===key;
}

export async function gabungKoleksi(pesan) {
  const s=String(pesan).trim().replace(/[“”]/g,'"').replace(/^(?:maou[, ]+)?(?:tolong )?/i,'');
  const tulis=/^gabung(?:kan)? koleksi\b/i.test(s);
  const m=tulis ? s.match(/^gabung(?:kan)? koleksi (?:catatan )?"([^"\n]+)" ke (?:catatan )?"([^"\n]+)"(?: tanpa (?:duplikat|memasukkan duplikat))?(?: dan pertahankan format aslinya)?[.!]?$/i)
    : s.match(/^bandingkan koleksi (?:catatan )?"([^"\n]+)" (?:dan|dengan|vs) (?:catatan )?"([^"\n]+)"[.!?]?$/i);
  if (!m) return tulis?petunjuk():null;
  const a=sumberKoleksi(m[1]), b=sumberKoleksi(m[2]);
  if (!a || !b || a.n===b.n) return gagalKoleksi();
  const versi=()=>JSON.stringify([a.n.blocks,b.n.blocks]);
  const awal=tulis?versi():null;
  const kiri=await indeksKoleksi(a);
  if (!kiri || !b.unik()) return gagalKoleksi();
  const kanan=await indeksKoleksi(b);
  if (!kanan || !a.unik() || !b.unik() || (tulis && awal!==versi())) return gagalKoleksi();
  const aksi=[], contoh=[], baru=[];
  let sama=0;
  for (const x of kiri.data.values()) {
    if (kanan.data.has(x.key)) {sama++;continue;}
    if (tulis) {
      if (baru.length>=100) return tolak('Terlalu banyak perubahan. Pilih bagian yang lebih kecil.');
      const blok=a.n.blocks[x.i];
      if (!mandiri(blok,x.key)) return tolak('Gabungan dibatalkan. Gunakan URL mandiri dalam paragraf, poin atau nomor tanpa format tambahan.');
      baru.push({type:blok.type,content:blok.content});
    } else if (contoh.length<4) contoh.push(barisKoleksi(a.n,x,aksi,'A '));
  }
  if (tulis) {
    if (kiri.media || kanan.media || b.n.blocks.some(x=>x?.type==='heading'))
      return tolak('Gabungan dibatalkan. Gunakan koleksi tanpa media terbatas dan tujuan tanpa judul bagian.');
    if (!baru.length) return {sumber:'rag',aksi:[],teks:t('Tidak ada identitas tautan baru untuk ditambahkan.')};
    const ringkas=t('Salin {n} tautan unik dari “{asal}” ke akhir “{tujuan}”. Sumber tetap utuh.',{n:baru.length,asal:a.n.title,tujuan:b.n.title});
    return pratinjauGabungan(b.n,baru.map(x=>makeBlock(x)),ringkas,()=>a.unik() && b.unik() && versi()===awal);
  }
  const batas=contoh.length+4;
  for (const x of kanan.data.values()) {
    if (contoh.length>=batas) break;
    if (!kiri.data.has(x.key)) contoh.push(barisKoleksi(b.n,x,aksi,'B '));
  }
  const l=kiri.data.size-sama,r=kanan.data.size-sama;
  const teks=[`A · ${a.n.title}`,`B · ${b.n.title}`,t('Sama {s} · Hanya A {a} · Hanya B {b} · Gabungan unik {u}',{s:sama,a:l,b:r,u:sama+l+r}),
    ...contoh,t('Maksimal empat contoh per sisi. Hanya tautan terbaca, tanpa perubahan.')].join('\n');
  return {sumber:'rag',teks,aksi,bukti:bukti('banding',{catatan:2,blok:a.blok+b.blok,media:kiri.media+kanan.media,beda:l+r})};
}
