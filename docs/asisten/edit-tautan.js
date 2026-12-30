// URL harus eksplisit, bukan hasil resolusi terhadap alamat WebView.
function aman(s) {
  if (!/^https?:\/\//i.test(s) || /[\s<>\\\u0000-\u001f]/.test(s)) return false;
  try {
    const u=new URL(s);
    return !!u.hostname && !u.username && !u.password;
  } catch { return false; }
}

export function editTautan(blok,awal,akhir,instruksi) {
  /* 22.8: URL lama dan label/URL baru boleh berkutip atau polos (URL polos
     adalah bentuk naturalnya); validasi aman() di bawah tidak berubah. */
  const m=instruksi.match(/^ubah (label tautan|tautan)\s+(?:"([^"]+)"|(\S+))\s+menjadi\s+(?:"([^"]+)"|(.+?))[.]?$/i);
  if (!m) return null;
  const label=m[1].toLowerCase()==='label tautan';
  const dari=m[2]??m[3];
  const keMentah=(m[4]??m[5]).trim();
  const ke=m[4]?keMentah:keMentah.replace(/[.]$/,'');
  const gagal={galat:'Gunakan satu tautan HTTP atau HTTPS yang unik dan label teks biasa.'};
  if (!aman(dari) || !(label?ke.trim():aman(ke))) return gagal;
  let target;
  for (let i=awal;i<akhir;i++) {
    const b=blok[i];
    if (!['paragraph','bullet','ordered-list','todo','quote','toggle','callout'].includes(b.type) || !/<a\s/i.test(b.content)) continue;
    const tpl=document.createElement('template');
    tpl.innerHTML=b.content;
    for (const a of tpl.content.querySelectorAll('a[href]')) {
      if (a.getAttribute('href')!==dari) continue;
      if (target || a.closest('code,pre,[contenteditable=false]') || (label && a.childElementCount)) return gagal;
      target={i,tpl,a};
    }
  }
  if (!target) return gagal;
  const {i,tpl,a}=target;
  const lama=label?a.textContent:dari;
  if (label) a.textContent=ke;
  else a.setAttribute('href',ke);
  const hasil=blok.slice();
  hasil[i]={...blok[i],content:tpl.innerHTML};
  return {hasil,rincian:[`#${i} · ${m[1]}: “${lama}” → “${ke}”`]};
}
