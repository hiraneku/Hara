import { state } from '../core/store.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { catatanTerlihat } from './rag-lokal.js?v=20261216024527';
import { bacaBlok } from './pembaca-blok.js?v=20261216024527';
import { jadwalBaca } from './jeda-baca.js?v=20261216024527';
import { bukti } from './bukti.js?v=20261216024527';

// Kata utuh, bukan perkiraan semantik. Simpan lokasi pertama, bukan cuplikan isi.
function* kata(teks) {
  const normal=String(teks??'').normalize('NFC').toLowerCase();
  for (const [token] of normal.matchAll(/[\p{L}\p{N}\p{M}]+/gu)) yield token;
}
const metadata=n=>JSON.stringify([n.id,n.title,n.tags,n.tagsManual,n.updatedAt]);
const terlihat=()=>state.notes.filter(catatanTerlihat);
const gagal=teks=>({ok:false,sumber:'rag',teks:t(teks),aksi:[]});
const berubah=()=>gagal('Catatan atau aksesnya berubah saat diperiksa. Coba lagi, ya.');

async function indeks(n,jeda) {
  const {blocks}=n, meta=metadata(n), panjang=blocks.length;
  const valid=()=>n.blocks===blocks && panjang===blocks.length && meta===metadata(n) && catatanTerlihat(n);
  const lokasi=new Map();
  function tambah(teks,ref) {
    for (const token of kata(teks)) {
      if (!lokasi.has(token)) lokasi.set(token,ref);
    }
  }
  tambah(n.title,{jenis:'Judul',nilai:4});
  for (const tag of [...n.tags||[],...n.tagsManual||[]]) tambah(tag,{jenis:'Tag',nilai:2});
  let media=0;
  for (const [i,b] of blocks.entries()) {
    const tunggu=jeda();
    if (tunggu) { await tunggu; if (!valid()) return null; }
    if (!b?.type) {media++;continue;}
    if (['file','image','pdf','audio','video'].includes(b.type) || (b.type==='table' &&
        (!Array.isArray(b.meta?.rows)||b.meta.rows.some(r=>!Array.isArray(r))))) media++;
    for (const {teks,pos} of bacaBlok(b)) {
      const sela=jeda();
      if (sela) { await sela; if (!valid()) return null; }
      // Jangan jadikan parameter alamat tersembunyi sebagai kata kunci topik.
      if (pos==='href') continue;
      tambah(teks.replace(/https?:\/\/\S+/gi,' '),{i,pos,sub:b.id,nilai:1});
    }
  }
  return {lokasi,media,panjang,valid};
}

export async function cariPengetahuan(pesan) {
  const m=String(pesan).trim().match(/^(?:maou[, ]+)?(?:tolong )?(?:(?:cari|tampilkan|temukan) (?:semua )?catatan(?:ku)?|(?:dari semua catatanku,? )?(?:catatan )?mana saja) (?:yang )?(?:tentang|terkait|berhubungan dengan|membahas) (?:[“"]([^”"\n]+)[”"]|([\p{L}\p{M}\p{N} #_-]+?))(?: halaman ([1-9]\d{0,4}))?[?!. ]*$/iu);
  if (!m) return null;
  const topik=m[1]||m[2];
  const istilah=[...new Set(kata(topik))];
  if (!istilah.length || istilah.length>12 || topik.length>160 || /https?:\/\//i.test(topik)) return gagal('Gunakan 1–12 kata topik, bukan alamat tautan.');
  const daftar=terlihat(), jeda=jadwalBaca(), hasil=[], cek=[], ids=new Set();
  if (!daftar.length) return gagal('Aku belum menemukan catatan yang bisa dibaca. Bisa sebutkan judul lengkapnya?');
  let blok=0,media=0;
  for (const n of daftar) {
    if (!n.id || ids.has(n.id) || !Array.isArray(n.blocks)) return berubah();
    ids.add(n.id);
    const x=await indeks(n,jeda);
    if (!x) return berubah();
    cek.push(x.valid);
    blok+=x.panjang;
    media+=x.media;
    const refs=istilah.map(k=>x.lokasi.get(k));
    if (refs.every(Boolean)) hasil.push({n,refs,skor:refs.reduce((s,r)=>s+r.nilai,0)});
  }
  const kini=terlihat();
  if (kini.length!==daftar.length || cek.some((valid,i)=>kini[i]!==daftar[i] || !valid())) return berubah();
  hasil.sort((a,b)=>b.skor-a.skor);
  const halaman=Number(m[3]||1), maks=Math.max(1,Math.ceil(hasil.length/8));
  if (halaman>maks) return {ok:false,sumber:'rag',aksi:[],teks:t('Halaman terakhir: {n}',{n:maks})};
  const baris=[t('{n} dari {total} catatan memuat semua kata topik.',{n:hasil.length,total:daftar.length})],aksi=[];
  for (const {n,refs} of hasil.slice((halaman-1)*8,halaman*8)) {
    const judul=String(n.title||t('Tanpa judul')).slice(0,100);
    const label=r=>r.jenis?t(r.jenis):`#${r.i}${r.pos?' · '+r.pos:''}`;
    baris.push(`• ${judul} — ${[...new Set(refs.map(label))].join(', ')}`);
    const sub=refs.find(r=>r.sub && r.sub.length<=100)?.sub;
    aksi.push({jenis:sub?'lokasi-catatan':'buka-catatan',target:n.id,sub,label:judul});
  }
  if (maks>1) baris.push(t('Halaman {a}/{b} · Urutan catatan tidak berubah.',{a:halaman,b:maks}));
  return {sumber:'rag',aksi,teks:baris.join('\n'),bukti:bukti('topik',{catatan:daftar.length,blok,media,terkait:hasil.length})};
}
