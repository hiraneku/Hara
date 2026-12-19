import { kandidatUrl, masalahFormat } from './format-koleksi.js?v=20261216024527';
import { statistikKoleksi } from './statistik-koleksi.js?v=20261216024527';
import { state } from '../core/store.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { bukti } from './bukti.js?v=20261216024527';
import { alamat, polaUrl, tanpaPembungkus } from './identitas-url.js?v=20261216024527';
import { bidangTautan } from './pembaca-blok.js?v=20261216024527';
import { catatanTerlihat } from './rag-lokal.js?v=20261216024527';
import { jadwalBaca } from './jeda-baca.js?v=20261216024527';

const nama=s=>String(s||'').trim().normalize('NFC').toLowerCase();
const gagal=teks=>({ok:false,sumber:'rag',teks:t(teks),aksi:[]});
export async function duplikatKoleksi(pesan) {
  const perintah=String(pesan).trim();
  const statistik=/\b(?:koleksi|link|tautan|url)\s+(?:di )?catatan\b/i.test(perintah) && perintah.match(/^(?:maou[, ]+)?(?:tolong )?(?:(?:cek|tampilkan|lihat) )?(?:statistik|analisis|analisa)(?: koleksi)?(?: link| tautan| url)? (?:di )?catatan (?:[“"]([^“”"\n]+)[”"]|(pixiv))[?!. ]*$/i);
  const audit=perintah.match(/^(?:maou[, ]+)?(?:tolong )?(?:(?:cek|periksa|cari) (?:format (?:link|tautan|url)|(?:link|tautan|url)(?: yang)? (?:rusak|bermasalah|tidak valid))|validasi (?:link|tautan|url)) di catatan (?:[“"]([^“”"\n]+)[”"]|(pixiv))[?!. ]*$/i);
  const m=audit || statistik || perintah.match(/^(?:maou[, ]+)?(?:tolong )?(?:cek|cari|hitung|tampilkan) (?:duplikat(?: (?:link|tautan|url))?|(?:link|tautan|url)(?: yang)? (?:duplikat|dobel|kembar)) di catatan (?:[“"]([^“”"\n]+)[”"]|(pixiv))[?!. ]*$/i);
  if (!m) return null;
  const ringkas=statistik && statistikKoleksi();
  const cari=()=>state.notes.filter(n=>catatanTerlihat(n) && (m[2]?/\bpixiv\b/i.test(n.title):nama(n.title)===nama(m[1])));
  const hasil=cari();
  if (hasil.length!==1 || !Array.isArray(hasil[0].blocks)) return gagal('Aku perlu satu catatan yang bisa dibaca dengan judul unik. Belum ada perubahan.');
  const n=hasil[0], {blocks,title,updatedAt}=n, blok=blocks.length;
  const valid=()=>state.notes.includes(n) && catatanTerlihat(n) && n.blocks===blocks && blocks.length===blok && n.title===title && n.updatedAt===updatedAt;
  const berubah=()=>gagal('Catatan atau aksesnya berubah saat diperiksa. Coba lagi, ya.');
  const jeda=jadwalBaca(), awal=new Map(), literal=new Map(), aksi=[], contoh=[];
  let kandidat=0,masalah=0,jumlah=0,media=0,identik=0,variasi=0;
  function lokasi({i,pos}) {
    const label=`#${i}`+(pos && pos!=='href'?` · ${pos}`:'');
    const sub=blocks[i]?.id;
    if (sub && sub.length<=100 && aksi.length<8 && !aksi.some(a=>a.sub===sub))
      aksi.push({jenis:'lokasi-catatan',target:n.id,sub,label});
    return label;
  }
  for (const [i,b] of blocks.entries()) {
    const tunggu=jeda();
    if (tunggu) { await tunggu; if (!valid()) return berubah(); }
    if (!b?.type) {media++;continue;}
    if (['file','image','pdf','audio','video'].includes(b.type) || (b.type==='table' &&
        (!Array.isArray(b.meta?.rows)||b.meta.rows.some(r=>!Array.isArray(r))))) media++;
    for (const {teks,pos} of bidangTautan(b,!!audit)) {
      const sela=jeda();
      if (sela) { await sela; if (!valid()) return berubah(); }
      for (const [raw] of (audit?kandidatUrl(teks,pos):teks.matchAll(polaUrl))) {
        const jedaUrl=jeda();
        if (jedaUrl) { await jedaUrl; if (!valid()) return berubah(); }
        if (audit) {
          kandidat++;
          const alasan=masalahFormat(raw);
          if (alasan) {
            masalah++;
            if (contoh.length<5) contoh.push(`• ${lokasi({i,pos})} · ${t(alasan)}`);
          }
          continue;
        }
        const key=alamat(raw);
        if (!key) continue;
        jumlah++;
        const url=tanpaPembungkus(raw), sama=literal.get(url), pertama=awal.get(key);
        ringkas?.catat(key,!pertama);
        const ref={i,pos};
        if (!sama) literal.set(url,ref);
        if (!pertama) {awal.set(key,ref);continue;}
        // Satu kemunculan hanya masuk satu kategori: A, B, B → variasi 1, identik 1.
        if (sama) identik++; else variasi++;
        if (!ringkas && contoh.length<5) contoh.push(`• ${t(sama?'URL identik':'Variasi URL')}: ${lokasi(sama||pertama)} → ${lokasi(ref)}`);
      }
    }
  }
  if (!valid() || cari().length!==1) return berubah();
  if (!aksi.length) aksi.push({jenis:'buka-catatan',target:n.id,label:t('Buka catatan')});
  if (audit) {
    const teks=[`“${title}”`,t('{n} kandidat URL · {m} perlu diperiksa',{n:kandidat,m:masalah}),...contoh,
      t('Hanya format lokal. Status online tidak diperiksa. Maksimal lima contoh, tanpa perubahan.')].join('\n');
    return {teks,sumber:'rag',aksi,bukti:bukti('format',{catatan:1,blok,media,kandidat,masalah})};
  }
  const unik=awal.size;
  const teks=[`“${title}”`,t('{n} tautan · {u} identitas unik',{n:jumlah,u:unik}),
    t('Pengulangan identik: {a} · Variasi tambahan: {b}',{a:identik,b:variasi}),...(ringkas?ringkas.laporan(jumlah,unik):contoh),
    ringkas?t('Pemeriksaan lokal, tanpa perubahan.'):t('Hanya tautan yang terbaca. Maksimal lima contoh. Tidak ada perubahan.')].join('\n');
  return {teks,sumber:'rag',aksi,bukti:bukti('baca',{catatan:1,blok,jumlah,unik,media,identik,variasi})};
}
