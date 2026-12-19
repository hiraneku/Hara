// URL harus eksplisit, bukan hasil resolusi terhadap alamat WebView.
function aman(s) {
  if (!/^https?:\/\//i.test(s) || /[\s<>\\\u0000-\u001f]/.test(s)) return false;
  try {
    const u=new URL(s);
    return !!u.hostname && !u.username && !u.password;
  } catch { return false; }
}

export function editTautan(blok,awal,akhir,instruksi) {
  const m=instruksi.match(/^ubah (label tautan|tautan) "([^"]+)" menjadi "([^"]+)"[.]?$/i);
  if (!m) return null;
  const label=m[1].toLowerCase()==='label tautan';
  const gagal={galat:'Gunakan satu tautan HTTP atau HTTPS yang unik dan label teks biasa.'};
  if (!aman(m[2]) || !(label?m[3].trim():aman(m[3]))) return gagal;
  let target;
  for (let i=awal;i<akhir;i++) {
    const b=blok[i];
    if (!['paragraph','bullet','ordered-list','todo','quote','toggle','callout'].includes(b.type) || !/<a\s/i.test(b.content)) continue;
    const tpl=document.createElement('template');
    tpl.innerHTML=b.content;
    for (const a of tpl.content.querySelectorAll('a[href]')) {
      if (a.getAttribute('href')!==m[2]) continue;
      if (target || a.closest('code,pre,[contenteditable=false]') || (label && a.childElementCount)) return gagal;
      target={i,tpl,a};
    }
  }
  if (!target) return gagal;
  const {i,tpl,a}=target;
  const lama=label?a.textContent:m[2];
  if (label) a.textContent=m[3];
  else a.setAttribute('href',m[3]);
  const hasil=blok.slice();
  hasil[i]={...blok[i],content:tpl.innerHTML};
  return {hasil,rincian:[`#${i} · ${m[1]}: “${lama}” → “${m[3]}”`]};
}
