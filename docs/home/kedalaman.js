// Ambil sampel kecil dari potongan cover yang terlihat, bukan seluruh foto.
export function kegelapan(rgba,lebar = 3) {
  const wilayah = [0,0,0];
  for (let i=0;i<rgba.length;i+=4) {
    const nilai = (.213*rgba[i]+.715*rgba[i+1]+.072*rgba[i+2])/255;
    const kolom = Math.floor(((i/4)%lebar)*3/lebar);
    wilayah[kolom] += nilai * nilai * rgba[i+3]/255;
  }
  return wilayah.map(n => Math.max(0,Math.sqrt(n*12/rgba.length)-.32)*.82);
}

function kontras(bg,img,atas,depan) {
  const c = document.createElement('canvas');
  c.width = 24;
  c.height = 12;
  const ctx = c.getContext('2d');
  for (const sumber of [img,depan]) {
    if (!sumber?.naturalWidth) continue;
    const skala = Math.max(bg.clientWidth/sumber.naturalWidth,bg.clientHeight/sumber.naturalHeight)*atas.zoom/100;
    const w = bg.clientWidth/skala, h = bg.clientHeight/skala;
    ctx.drawImage(sumber,(sumber.naturalWidth-w)*atas.posX/100,(sumber.naturalHeight-h)*atas.posY/100,w,h,0,0,24,12);
  }
  const warna = kegelapan(ctx.getImageData(0,0,24,12).data,24).map(n => `rgba(4,12,22,${n.toFixed(3)})`);
  return `linear-gradient(90deg,${warna.join(',')})`;
}

let pemantau;
export function lepasKontras() {
  pemantau?.disconnect();
  pemantau = null;
}

export async function pasangVisual(img,url,atas,opsi,valid) {
  const bg = img.parentElement;
  const ganti = img.getAttribute('src') !== url;
  let baru = img;
  if (ganti && img.decode) {
    baru = img.cloneNode(false);
    baru.src = url;
    await baru.decode();
    if (!valid()) return;
  }
  let depan = bg.querySelector('.bh-depan');
  const lama = depan;
  if (!opsi.png) depan = null;
  else if (depan?.src !== opsi.png) {
    depan = new Image();
    depan.alt = '';
    depan.className = 'bh-hero-img bh-depan';
    depan.src = opsi.png;
    try { await depan.decode(); } catch { depan = null; }
    if (!valid()) return;
  }
  const halus = opsi.halus && !bg.closest('.bh-gerak-hemat') && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (ganti || !halus) bg.querySelector('.bh-pudar')?.remove();
  if (ganti && baru !== img) {
    img.replaceWith(baru);
    if (halus && img.naturalWidth && img.animate) {
      img.removeAttribute('id');
      img.classList.add('bh-pudar');
      baru.after(img);
      const anim = img.animate([{opacity:1},{opacity:0}],{duration:520,easing:'ease-in-out'});
      anim.finished.then(()=>img.remove(),()=>img.remove());
    }
  } else if (ganti) img.src = url;
  if (depan !== lama) {
    lama?.remove();
    if (depan) {
      bg.querySelector('.bh-hero-scrim').before(depan);
      if (halus) depan.animate?.([{opacity:0},{opacity:1}],{duration:460});
    }
  }
  lepasKontras();
  const hitung = () => sesuaikanKontras(bg,baru,url,atas,opsi,depan);
  hitung();
  if (opsi.adaptif && typeof ResizeObserver !== 'undefined') {
    pemantau = new ResizeObserver(hitung);
    pemantau.observe(bg);
  }
}

function sesuaikanKontras(bg,baru,url,atas,opsi,depan) {
  const scrim = bg.querySelector('.bh-hero-scrim');
  if (!scrim) return;
  const kunci = [url,opsi.png,atas.zoom,atas.posX,atas.posY,bg.clientWidth,bg.clientHeight].join('|');
  if (opsi.adaptif && baru.naturalWidth && bg.clientWidth && bg.clientHeight) {
    if (scrim.dataset.sampel === kunci) return;
    try {
      scrim.style.setProperty('--pl-kontras',kontras(bg,baru,atas,depan));
      scrim.dataset.sampel = kunci;
      return;
    } catch { /* pertahankan lapisan gelap manual */ }
  }
  delete scrim.dataset.sampel;
  scrim.style.removeProperty('--pl-kontras');
}
