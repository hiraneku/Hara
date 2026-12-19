import { bukti } from './bukti.js?v=20261216024527';
import { daftarRuang, jalurRuang } from '../notes/ruang.js?v=20261216024527';
import { state, save, simpanTahan } from '../core/store.js?v=20261216024527';
import { makeNote } from '../notes/note-model.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { catatanTerlihat } from './rag-lokal.js?v=20261216024527';

let rencana;
const gagal=teks=>({ok:false,teks:t(teks),sumber:'aksi',aksi:[]});
const kunci=s=>s.normalize('NFC').trim().toLowerCase().replace(/\s+/g,' ');
const ada=judul=>state.notes.some(n=>catatanTerlihat(n) && kunci(n.title||'')===kunci(judul));

function tujuan(nama) {
  const daftar=daftarRuang();
  const cari=kunci(nama).replace(/\s*\/\s*/g,' / ');
  const cocok=daftar.filter(r=>kunci(r.nama)===cari || kunci(jalurRuang(r.id,daftar))===cari);
  if (cocok.length!==1) return null;
  return {id:cocok[0].id,jalur:jalurRuang(cocok[0].id,daftar),nama};
}
const salahRuang=()=>gagal('Pilih satu ruang yang tersedia dengan jalur lengkap, misalnya Hobi / Anime.');

export function siapkanCatatan(pesan) {
  const m=String(pesan).trim().match(/^(?:maou[, ]+)?(?:tolong )?(?:buat(?:kan)?|bikin) catatan(?: baru)?(?: berjudul)? [“"]([^”"\n]+)[”"]([\s\S]*)$/i);
  if (!m) return null;
  rencana=null;
  const title=m[1].trim();
  const format=()=>gagal('Gunakan judul dalam tanda kutip, lalu pisahkan bagian, checklist, poin atau isi dengan baris baru.');
  if (!title || title.length>120 || m[2].length>5000) return format();
  if (ada(title)) return gagal('Judul itu sudah ada. Pilih judul lain atau edit catatan yang ada.');
  const data=uraiKonten(m[2]);
  if (!data.ok) return data;
  const {blocks,preview,ruang,tags,props}=data;
  const token=crypto.randomUUID();
  rencana={token,title,blocks,ruang,tags,props,akhir:Date.now()+300000};
  const ringkasan=t('Buat catatan “{judul}”?',{judul:title});
  return {ok:true,sumber:'aksi',teks:[ringkasan,...preview].join('\n'),aksi:[],
    konfirmasi:{tool:'catatan_buat_terstruktur',args:{token},status:'menunggu',ringkasan}};
}

export async function buatTerstruktur(token,undo) {
  const p=rencana;
  if (!p || token!==p.token || Date.now()>p.akhir) return gagal('Pratinjau tidak aktif. Buat ulang permintaannya.');
  rencana=null;
  if (ada(p.title)) return gagal('Judul itu sudah ada. Pilih judul lain atau edit catatan yang ada.');
  if (p.ruang) {
    const kini=tujuan(p.ruang.nama);
    if (kini?.id!==p.ruang.id || kini.jalur!==p.ruang.jalur) return salahRuang();
  }
  const n=makeNote({title:p.title,blocks:p.blocks,folderId:p.ruang?.id,tags:p.tags,tagsManual:p.tags,props:p.props});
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
  return {ok:true,bukti:bukti('simpan',{catatan:1,blok:n.blocks.length}),teks:t('Catatan "{judul}" berhasil dibuat.',{judul:n.title}),aksi:[{jenis:'buka-catatan',target:n.id,label:n.title}]};
}

export function uraiKonten(teks) {
  const format=()=>gagal('Gunakan judul dalam tanda kutip, lalu pisahkan bagian, checklist, poin atau isi dengan baris baru.');
  if (teks.length>5000) return format();
  const blocks=[], preview=[], tags=[], props=[];
  let ruang=null;
  const isi=teks.trim().replace(/^[:,]\s*/, '');
  for (const baris of isi.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)) {
    const lokasi=baris.match(/^(?:di )?(?:folder|ruang)\s*:?\s+[“"]([^”"]+)[”"]$/i);
    if (lokasi) {
      if (ruang) return salahRuang();
      ruang=tujuan(lokasi[1]);
      if (!ruang) return salahRuang();
      preview.push(`▸ ${ruang.jalur}`);
      continue;
    }
    const label=baris.match(/^tag\s*:?\s+[“"]([^”"]+)[”"]$/i);
    if (label) {
      for (const item of label[1].split(',')) {
        const tag=kunci(item).replace(/^#/,'');
        if (!/^[\p{L}\p{N}_-]{1,32}$/u.test(tag)) return format();
        if (!tags.includes(tag)) { tags.push(tag); preview.push(`#${tag}`); }
      }
      continue;
    }
    const prop=baris.match(/^properti\s+[“"]([^”"]+)[”"]\s*=\s*[“"]([^”"]+)[”"]$/i);
    if (prop) {
      const k=prop[1].trim(), v=prop[2];
      if (!k || !v.trim() || props.some(x=>kunci(x.k)===kunci(k))) return format();
      props.push({k,v});
      preview.push(`${k}: ${v}`);
      continue;
    }
    if (blocks.length>=100) return format();
    const lipat=baris.match(/^(?:toggle|lipat)\s+[“"]([^”"]+)[”"]\s*:\s*[“"]([^”"]+)[”"]$/i);
    if (lipat) {
      blocks.push({type:'toggle',meta:{summary:lipat[1],open:false},content:esc(lipat[2])});
      preview.push(`▸ ${lipat[1]}: ${lipat[2]}`);
      continue;
    }
    const tabel=baris.match(/^tabel\s+[“"]([^”"]+)[”"]$/i);
    if (tabel) {
      const rows=tabel[1].split(';').map(row=>row.split('|').map(x=>x.trim()));
      const header=rows[0];
      if (rows.length<2 || header.length<2 || header.some(x=>!x) || rows.some(r=>r.length!==header.length)) {
        return gagal('Pisahkan kolom dengan | dan baris dengan ;. Jumlah kolom harus sama dengan judul tabel.');
      }
      blocks.push({type:'table',meta:{rows}});
      preview.push(...rows.map(r=>r.join(' │ ')));
      continue;
    }
    const op=baris.match(/^(bagian|subbagian|checklist|poin|isi|nomor|callout)\s*:?\s+[“"]([^”"]+)[”"]$/i);
    if (!op || !op[2].trim()) return format();
    const jenis=op[1].toLowerCase();
    const type=({bagian:'heading',subbagian:'heading',checklist:'todo',nomor:'ordered-list',callout:'callout',poin:'bullet',isi:'paragraph'})[jenis];
    if (jenis==='subbagian' && !blocks.some(b=>b.meta.level===1)) return format();
    const meta=type==='heading'?{level:jenis==='bagian'?1:2}:type==='todo'?{checked:false}:{};
    blocks.push({type,meta,content:esc(op[2])});
    preview.push(`${({bagian:'§',subbagian:'↳',checklist:'☐',nomor:'1.',callout:'💡',poin:'•',isi:''})[jenis]} ${op[2]}`);
  }
  return {ok:true,blocks,preview,ruang,tags,props};
}
