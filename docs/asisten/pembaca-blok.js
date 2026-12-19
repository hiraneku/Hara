import { plainText } from '../notes/note-model.js?v=20261216024527';

// Pisahkan bidang supaya frasa tidak cocok melintasi dua sel yang berbeda.
export function* bacaBlok(blok) {
  if (blok.type==='table' && Array.isArray(blok.meta?.rows)) {
    for (const [r,row] of blok.meta.rows.entries()) {
      if (!Array.isArray(row)) continue;
      for (const [c,value] of row.entries()) {
        yield {teks:String(value??''),pos:`R${r+1}C${c+1}`};
      }
    }
    return;
  }
  yield {teks:plainText({blocks:[blok]}),pos:''};
  if (['image','file','audio','code','math'].includes(blok.type)) return;
  for (const m of String(blok.content||'').matchAll(/<a\b[^>]*?\shref\s*=\s*(["'])(.*?)\1/gi)) {
    yield {teks:m[2].replace(/&amp;/g,'&'),pos:'href'};
  }
}

export function tingkat(b) {
  return b?.type==='heading' ? Number(b.meta?.level)||2 : 0;
}
