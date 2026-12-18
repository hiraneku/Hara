import { state, save, simpanTahan } from '../core/store.js?v=20261216024527';
import { makeNote } from '../notes/note-model.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { catatanTerlihat } from './rag-lokal.js?v=20261216024527';

let rencana;
const gagal=teks=>({ok:false,teks:t(teks),sumber:'aksi',aksi:[]});
const kunci=s=>s.normalize('NFC').trim().toLowerCase().replace(/\s+/g,' ');
const ada=judul=>state.notes.some(n=>catatanTerlihat(n) && kunci(n.title||'')===kunci(judul));

export function siapkanCatatan(pesan) {
  const m=String(pesan).trim().match(/^(?:maou[, ]+)?(?:tolong )?(?:buat(?:kan)?|bikin) catatan(?: baru)?(?: berjudul)? [“"]([^”"\n]+)[”"]([\s\S]*)$/i);
  if (!m) return null;
  rencana=null;
  const title=m[1].trim();
  const format=()=>gagal('Gunakan judul dalam tanda kutip, lalu pisahkan bagian, checklist, poin atau isi dengan baris baru.');
  if (!title || title.length>120 || m[2].length>5000) return format();
  if (ada(title)) return gagal('Judul itu sudah ada. Pilih judul lain atau edit catatan yang ada.');
  const blocks=[], preview=[];
  const isi=m[2].trim().replace(/^[:,]\s*/, '');
  for (const baris of isi.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)) {
    const op=baris.match(/^(bagian|subbagian|checklist|poin|isi)\s*:?\s+[“"]([^”"]+)[”"]$/i);
    if (!op || !op[2].trim() || blocks.length>=100) return format();
    const jenis=op[1].toLowerCase();
    const type=({bagian:'heading',subbagian:'heading',checklist:'todo',poin:'bullet',isi:'paragraph'})[jenis];
    if (jenis==='subbagian' && !blocks.some(b=>b.meta.level===1)) return format();
    const meta=type==='heading'?{level:jenis==='bagian'?1:2}:type==='todo'?{checked:false}:{};
    blocks.push({type,meta,content:esc(op[2])});
    preview.push(`${({bagian:'§',subbagian:'↳',checklist:'☐',poin:'•',isi:''})[jenis]} ${op[2]}`);
  }
  const token=crypto.randomUUID();
  rencana={token,title,blocks,akhir:Date.now()+300000};
  const ringkasan=t('Buat catatan “{judul}”?',{judul:title});
  return {ok:true,sumber:'aksi',teks:[ringkasan,...preview].join('\n'),aksi:[],
    konfirmasi:{tool:'catatan_buat_terstruktur',args:{token},status:'menunggu',ringkasan}};
}

export async function buatTerstruktur(token,undo) {
  const p=rencana;
  if (!p || token!==p.token || Date.now()>p.akhir) return gagal('Pratinjau tidak aktif. Buat ulang permintaannya.');
  rencana=null;
  if (ada(p.title)) return gagal('Judul itu sudah ada. Pilih judul lain atau edit catatan yang ada.');
  const n=makeNote({title:p.title,blocks:p.blocks});
  const versi=JSON.stringify(n);
  state.notes.unshift(n);
  const utuh=()=>state.notes.includes(n) && catatanTerlihat(n) && JSON.stringify(n)===versi;
  if (!await simpanTahan()) {
    if (utuh()) state.notes.splice(state.notes.indexOf(n),1);
    return gagal('Penyimpanan gagal. Periksa kembali catatanmu.');
  }
  if (!utuh()) return gagal('Catatan berubah saat disimpan. Periksa hasilnya.');
  undo(t('Buat catatan "{judul}"',{judul:n.title}),()=>{
    if (!utuh()) return false;
    const i=state.notes.indexOf(n);
    state.notes.splice(i,1);
    if (save()) return true;
    state.notes.splice(i,0,n);
    return false;
  });
  return {ok:true,teks:t('Catatan "{judul}" berhasil dibuat.',{judul:n.title}),aksi:[{jenis:'buka-catatan',target:n.id,label:n.title}]};
}
