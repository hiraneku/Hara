import { tingkat } from './pembaca-blok.js?v=20261216024527';
import { plainText } from '../notes/note-model.js?v=20261216024527';
// Sunting node teks terpisah dalam template inert, bukan atribut HTML.
const jenis=new Set(['paragraph','todo','bullet','ordered-list','quote','callout','toggle']);
const huruf=/[\p{L}\p{N}\p{M}_]/u;
const batas=(s,i,j)=>!huruf.test(s.slice(Math.max(0,i-2),i).match(/.$/u)?.[0]||'') && !huruf.test(s.slice(j,j+2).match(/^./u)?.[0]||'');

export function gantiTeks(blok,awal,akhir,perintah) {
  const [utama,...kecuali]=perintah.split(/,?\s+kecuali bagian\s+(?="[^"\n]+"(?:,?\s+kecuali bagian |[.!]?$))/i);
  const hapus=utama.match(/^hapus\s+(?:(semua|pertama|terakhir)\s+)?(kata|frasa|kalimat|teks)\s+"([^"\n]+)"[.!]?$/i);
  const m=hapus || utama.match(/^(?:ganti|ubah)\s+(?:(semua|pertama|terakhir)\s+)?(kata|frasa|kalimat|teks)\s+"([^"\n]+)"\s+(?:menjadi|dengan)\s+"([^"\n]+)"[.!]?$/i);
  if (!m) return null;
  const [,pilihan,tipe,dari,ke='']=m;
  const mode=pilihan?.toLowerCase();
  if (!dari.trim() || (!hapus && !ke.trim()) || dari===ke) return {galat:'Teks asal dan pengganti harus berbeda dan tidak kosong.'};
  const lewati=pengecualian(blok,awal,akhir,kecuali);
  if (lewati.galat) return lewati;
  const hasil=blok.slice(), rincian=[];
  let total=0, terakhir;
  for (let i=awal;i<akhir;i++) {
    const b=blok[i];
    if (lewati.has(i) || !jenis.has(b.type) || !b.content) continue;
    if (!b.content.includes(dari) && !b.content.includes('&')) continue;
    const tpl=document.createElement('template');
    tpl.innerHTML=b.content;
    const walker=document.createTreeWalker(tpl.content,4);
    const daftar=[];
    for (let node=walker.nextNode();node;node=walker.nextNode()) {
      if (node.parentElement?.closest('a,code,pre,script,style,[contenteditable=false],[data-tag]')) continue;
      const s=node.data;
      const url=[...s.matchAll(/(?:https?:\/\/|www\.)\S+/gi)];
      for (let p=s.indexOf(dari);p>=0;p=s.indexOf(dari,p+dari.length)) {
        const q=p+dari.length;
        if (tipe.toLowerCase()==='kata' && !batas(s,p,q)) continue;
        if (url.some(x=>p<x.index+x[0].length && q>x.index)) continue;
        total++;
        if (!mode && total>1) return {galat:'Ada beberapa kecocokan. Pilih pertama, terakhir, atau semua.'};
        const edit={node,p,q};
        if (mode==='terakhir') terakhir={i,tpl,edit};
        else daftar.push(edit);
        if (mode==='pertama') break;
        if (mode==='semua' && total>100) return {galat:'Terlalu banyak perubahan. Pilih bagian yang lebih kecil.'};
      }
      if (mode==='pertama' && daftar.length) break;
    }
    if (daftar.length) terapkan(i,tpl,daftar);
    if (mode==='pertama' && total) break;
  }
  if (terakhir) terapkan(terakhir.i,terakhir.tpl,[terakhir.edit]);
  if (!total) return {galat:'Tidak ada teks yang cocok untuk diedit. Tautan dan kode dilindungi.'};
  return {hasil,rincian,jumlah:mode==='terakhir'?1:total};

  function terapkan(i,tpl,daftar) {
    for (const {node,p,q} of daftar.reverse()) node.replaceData(p,q-p,ke);
    hasil[i]={...blok[i],content:tpl.innerHTML};
    rincian.push(`#${i} × ${daftar.length} · “${dari}” → ${hapus?'∅':`“${ke}”`}`);
  }
}

export function pengecualian(blok,awal,akhir,kecuali) {
  const lewati=new Set();
  for (const klausa of kecuali) {
    const nama=klausa.match(/^"([^"\n]+)"[.!]?$/)?.[1];
    const matches=[];
    for (let i=awal;i<akhir;i++) {
      if (tingkat(blok[i]) && plainText({blocks:[blok[i]]}).trim()===nama) matches.push(i);
    }
    if (matches.length!==1) return {galat:'Bagian pengecualian tidak ditemukan atau tidak unik.'};
    const idx=matches[0];
    for (let j=idx+1;j<akhir;j++) {
      if (tingkat(blok[j]) && tingkat(blok[j])<=tingkat(blok[idx])) break;
      lewati.add(j);
    }
  }
  return lewati;
}
