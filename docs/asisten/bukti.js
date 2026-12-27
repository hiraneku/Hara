import { t } from '../core/i18n.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';

// Snapshot numerik saat pemeriksaan, bukan salinan isi atau skor keyakinan model.
const jenis=['cari','baca','banding','simpan','format','topik'];
const angka=['catatan','blok','cocok','media','ambigu','jumlah','unik','beda','identik','variasi','kandidat','masalah','terkait','konflik'];
export function normalisasiBukti(x) {
  if (!x || !jenis.includes(x.jenis) || !Number.isSafeInteger(x.waktu) || x.waktu<=0 || x.waktu>8640000000000000) return null;
  const b={jenis:x.jenis,waktu:x.waktu};
  for (const k of angka) {
    if (x[k]===undefined) continue;
    if (!Number.isSafeInteger(x[k]) || x[k]<0) return null;
    b[k]=x[k];
  }
  if (!b.catatan || b.blok===undefined || b.media>b.blok || b.cocok>b.blok || b.unik>b.jumlah) return null;
  if (b.jenis==='topik' && (b.terkait===undefined || b.terkait>b.catatan)) return null;
  if (b.jenis==='format' && (b.kandidat===undefined || b.masalah===undefined || b.masalah>b.kandidat)) return null;
  if (b.jenis==='cari' && b.cocok===undefined) return null;
  if (b.jenis==='baca' && (b.jumlah===undefined || b.unik===undefined)) return null;
  if (b.jenis==='banding' && (b.catatan!==2 || b.beda===undefined)) return null;
  if ((b.identik!==undefined || b.variasi!==undefined) &&
      (b.jenis!=='baca' || b.identik+b.variasi!==b.jumlah-b.unik)) return null;
  return b;
}
export const bukti=(jenis,data)=>normalisasiBukti({jenis,waktu:Date.now(),...data});

export function kartuBukti(msg) {
  const b=normalisasiBukti(msg.bukti);
  if (!b || msg.konfirmasi || msg.sumber!==(b.jenis==='simpan'?'aksi':'rag')) return '';
  const terbatas=!!(b.media||b.ambigu);
  const judul={topik:'Pencarian kata lokal',format:'Pemeriksaan format URL',cari:b.cocok?'Kecocokan ditemukan':'Tidak ditemukan dalam cakupan',baca:'Penghitungan lokal',banding:'Perbandingan literal',simpan:'Penyimpanan dikonfirmasi'}[b.jenis];
  const label={terkait:'Catatan cocok',kandidat:'Kandidat URL',masalah:'Perlu diperiksa',catatan:'Catatan',blok:'Blok dalam cakupan',cocok:'Blok cocok',media:'Media atau blok terbatas',ambigu:'Kunci ambigu',jumlah:'Tautan',unik:'Tautan unik',beda:'Nilai berbeda',identik:'URL identik',variasi:'Variasi URL',konflik:'Pernyataan relasi berbeda'};
  const data=angka.filter(k=>b[k]!==undefined && (b[k] || !['media','ambigu'].includes(k)));
  const waktu=new Date(b.waktu);
  return `<details class="ma-bukti" data-batas="${terbatas}"><summary>${esc(t(judul))}${terbatas?' · '+esc(t('Cakupan terbatas')):''}</summary>
    <dl>${data.map(k=>`<div><dt>${esc(t(label[k]))}</dt><dd>${b[k]}</dd></div>`).join('')}</dl>
    ${terbatas?`<p>${esc(t('Hanya data yang bisa dibaca dan dibedakan yang diperiksa.'))}</p>`:''}
    <time datetime="${waktu.toISOString()}">${esc(t('Saat pemeriksaan'))} · ${esc(waktu.toLocaleString())}</time></details>`;
}
