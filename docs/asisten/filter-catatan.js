import { daftarRuang, jalurRuang } from '../notes/ruang.js?v=20261216024527';

const norm=x=>String(x??'').normalize('NFC').trim().toLowerCase();
const jenis={tabel:'table',judul:'heading',paragraf:'paragraph',gambar:'image',berkas:'file',checklist:'todo',poin:'bullet',kode:'code',lipat:'toggle'};

// Sintaks eksplisit: cari "mata" dan "biru" di semua catatan tag "seni" blok "tabel".
export function filterCatatan(teks) {
  const m=teks.match(/^(?:maou[, ]+)?cari\s+((?:"[^"]+"\s+dan\s+)*"[^"]+")\s+di semua catatan(.*)$/i);
  if (!m) return null;
  const istilah=[...m[1].matchAll(/"([^"]+)"/g)].map(x=>x[1].trim().replace(/\s+/g,' '));
  if (istilah.some(x=>!x) || istilah.length>8) return {galat:true};
  let s=m[2].trim(), tipe;
  const tes=[];
  while (s) {
    const op=s.match(/^(tag|folder|ruang|blok|properti|sejak|sampai)\s+"([^"]+)"(?:\s+|$)/i);
    if (!op) return {galat:true};
    s=s.slice(op[0].length);
    const k=op[1].toLowerCase(), v=norm(op[2]);
    if (!v) return {galat:true};
    if (k==='blok') {
      if (tipe) return {galat:true};
      tipe=Object.hasOwn(jenis,v)?jenis[v]:v;
    } else if (k==='tag') tes.push(n=>[...n.tags||[],...n.tagsManual||[]].some(x=>norm(x)===v.replace(/^#/,'')));
    else if (k==='properti') {
      const i=v.indexOf('=');
      if (i<1) return {galat:true};
      tes.push(n=>n.props?.some(p=>norm(p.k)===v.slice(0,i).trim() && norm(p.v)===v.slice(i+1).trim()));
    } else if (k==='sejak'||k==='sampai') {
      const d=new Date(v+'T00:00:00Z');
      if (!Number.isFinite(+d)||d.toISOString().slice(0,10)!==v) return {galat:true};
      const batas=new Date(v+'T00:00:00');
      if (k==='sampai') batas.setDate(batas.getDate()+1);
      tes.push(n=>k==='sejak'?n.updatedAt>=+batas:n.updatedAt<+batas);
    } else {
      const ruang=daftarRuang();
      const cocok=ruang.filter(r=>norm(jalurRuang(r.id,ruang))===v.replace(/\s*\/\s*/g,' / '));
      if (cocok.length!==1) return {galat:true};
      tes.push(n=>n.folderId===cocok[0].id);
    }
  }
  return {istilah,tipe,terima:n=>tes.every(fn=>fn(n))};
}
