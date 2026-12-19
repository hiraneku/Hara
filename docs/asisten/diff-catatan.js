import { esc } from '../core/dom.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { plainText } from '../notes/note-model.js?v=20261216024527';

export function bedaBlok(lama,baru) {
  const kunci=b=>b.id||b;
  const asal=new Map(lama.map(b=>[kunci(b),b]));
  const sisa=new Set(baru.map(kunci));
  const beda=[];
  baru.forEach((b,i)=>{
    const a=asal.get(kunci(b));
    if (a!==b && JSON.stringify(a)!==JSON.stringify(b)) beda.push({i,a,b});
  });
  lama.forEach((a,i)=>{if (!sisa.has(kunci(a))) beda.push({i,a});});
  return beda.sort((a,b)=>a.i-b.i);
}

function teks(b) {
  const tanda={todo:b.meta?.checked?'☑ ':'☐ ',bullet:'• ',heading:'§ ',toggle:b.meta?.open===false?'▸ ':'▾ ',callout:'◇ ','ordered-list':'1. '};
  return (tanda[b.type]||'')+plainText({blocks:[b]});
}
function baris(tanda,isi) {
  return `<div class="ma-beda-baris" data-arah="${tanda}"><b aria-hidden="true">${tanda}</b><span class="ma-sr">${esc(t(tanda==='+'?'Setelah perubahan':'Sebelum perubahan'))}: </span><span>${esc(isi.slice(0,240))}${isi.length>240?'…':''}</span></div>`;
}
function pasangan(a,b) {
  if (!a) return baris('+',teks(b));
  if (!b) return baris('−',teks(a));
  if (a.type==='table' && b.type==='table') {
    const awal=a.meta.rows, akhir=b.meta.rows;
    const sel=[];
    akhir.forEach((r,i)=>r.forEach((v,j)=>{
      if (v===awal[i]?.[j]) return;
      const lokasi=`R${i+1}C${j+1} · `;
      sel.push((awal[i]?.[j]!==undefined?baris('−',lokasi+awal[i][j]):'')+baris('+',lokasi+v));
    }));
    return sel.join('');
  }
  let x=teks(a),y=teks(b);
  // HTML ditampilkan sebagai teks bila hanya format atau href yang berubah.
  if (x===y) { x=a.content; y=b.content; }
  let p=0;
  while (p<x.length && x[p]===y[p]) p++;
  const mulai=Math.max(0,p-45);
  const potong=s=>(mulai?'…':'')+s.slice(mulai);
  return baris('−',potong(x))+baris('+',potong(y));
}
export function kartuBeda(draf) {
  if (!draf) return '';
  if (draf.pindah) return `<div class="ma-pindah">${esc(t('Pindah blok #{a} → #{b}',draf.pindah))}</div>`;
  const {beda,pilih,lewati}=draf;
  const isi=beda.map(({i,a,b})=>{
    const label=pilih?`<label><input type="checkbox" aria-label="${esc(t(draf.hapus?'Hapus blok #{n}':'Sertakan blok #{n}',{n:i}))}" data-ma-blok="${i}" ${lewati.has(i)?'':'checked'}> #${i}</label>`:`<strong>#${i}</strong>`;
    const acuan=draf.hapus?`<small>${esc(t('Dipertahankan: #{n}',{n:draf.hapus.get(i)}))}</small>`:'';
    return `<section>${label}${acuan}${pasangan(a,b)}</section>`;
  }).join('');
  const status=draf.hapus && pilih?`<div role="status" data-ma-jumlah>${esc(t('Dipilih untuk dihapus: {n}',{n:beda.length-lewati.size}))}</div>`:'';
  return `<details class="ma-beda" ${beda.length<=3?'open':''}><summary>${esc(t(draf.hapus?'Blok yang akan dihapus':'Perubahan per blok'))} · ${beda.length}</summary>${status}${isi}</details>`;
}

export function sinkronPilihan(cek,tombol,valid) {
  const kartu=cek.closest('.ma-beda');
  const jumlah=kartu.querySelectorAll('[data-ma-blok]:checked').length;
  tombol.disabled=!valid || !jumlah;
  const status=kartu.querySelector('[data-ma-jumlah]');
  if (status) status.textContent=valid?t('Dipilih untuk dihapus: {n}',{n:jumlah}):t('Pratinjau tidak aktif. Buat ulang permintaannya.');
}
