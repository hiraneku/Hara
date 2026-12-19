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

// Untuk inventaris URL, tujuan anchor adalah sumber, bukan tulisan labelnya.
export function* bidangTautan(b) {
  if (/<a\s/i.test(b.content) && !['code','table','image','file','audio','math'].includes(b.type)) {
    const tpl=document.createElement('template');
    tpl.innerHTML=b.content;
    for (const a of tpl.content.querySelectorAll('a[href]')) {
      const href=a.getAttribute('href');
      if (/^https?:\/\//i.test(href)) yield {teks:href,pos:'href'};
      a.replaceWith(' ');
    }
    b={...b,content:tpl.innerHTML};
  }
  yield* bacaBlok(b);
}
