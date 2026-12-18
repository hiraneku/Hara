// Ikuti opsi yang sudah disaring menurut privasi, tanpa daftar mode kedua.
export function arahGeser(dx,dy,ms,lebar) {
  const ambang = Math.max(48,Math.min(96,lebar*.13));
  if (ms>850 || ms<0 || Math.abs(dx)<ambang || Math.abs(dx)<1.6*Math.abs(dy)) return 0;
  return dx<0 ? 1 : -1;
}

export function navigasiMeja(bg,pilih) {
  const win = bg.ownerDocument.defaultView;
  const titik = bg.ownerDocument.createElement('span');
  titik.className = 'sb-titik';
  titik.setAttribute('aria-hidden','true');
  const status = bg.ownerDocument.createElement('span');
  status.className = 'sb-status';
  status.setAttribute('role','status');
  pilih.after(titik,status);
  for (const opsi of pilih.options) titik.append(bg.ownerDocument.createElement('i'));
  let awal, indeks = pilih.selectedIndex, animasi;
  function indikator() {
    const i = pilih.selectedIndex;
    for (const [n,dot] of Array.from(titik.children).entries()) dot.classList.toggle('aktif',n===i);
    if (indeks===i) return;
    const arah = Math.sign(i-indeks);
    indeks = i;
    status.textContent = `${pilih.options[i].text} · ${i+1}/${pilih.length}`;
    bg.scrollTop = 0;
    animasi?.cancel();
    if (win.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const bidang = bg.querySelector(i===0?'.bh-sb-mid':'.sb-meja>div');
    animasi = bidang?.animate?.([{opacity:.45,transform:`translateX(${arah*12}px)`},{opacity:1,transform:'none'}],{duration:230,easing:'ease-out'});
  }
  indikator();
  const terhalang = ()=>bg.querySelector('.sb-galeri[open]');
  function pindah(arah) {
    const i = pilih.selectedIndex+arah;
    if (!arah || i<0 || i>=pilih.length || terhalang()) return;
    const fokus = bg.ownerDocument.activeElement;
    if (fokus?.closest('.sb-meja,.bh-sb-mid,.bh-sb-dock,[data-sb=gaya],[data-sb=bersih]')) bg.focus({preventScroll:true});
    pilih.selectedIndex = i;
    pilih.dispatchEvent(new win.Event('change',{bubbles:true}));
  }
  function mulai(e) {
    awal = null;
    if (!e.isPrimary || e.button!==0 || terhalang() || e.target.closest('button,input,select,textarea,a,summary,.sb-galeri')) return;
    awal = {id:e.pointerId,x:e.clientX,y:e.clientY,w:e.timeStamp};
    bg.setPointerCapture?.(e.pointerId);
  }
  function batal() { awal = null; }
  function selesai(e) {
    if (!awal || awal.id!==e.pointerId) return;
    const {x,y,w} = awal;
    batal();
    pindah(arahGeser(e.clientX-x,e.clientY-y,e.timeStamp-w,bg.clientWidth));
  }
  function tombol(e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing || terhalang() || e.target.closest('input,select,textarea,[contenteditable=true]')) return;
    if (e.key!=='ArrowLeft' && e.key!=='ArrowRight') return;
    e.preventDefault();
    if (!e.repeat) pindah(e.key==='ArrowRight'?1:-1);
  }
  const acara = {pointerdown:mulai,pointerup:selesai,pointercancel:batal,lostpointercapture:batal,keydown:tombol};
  for (const [k,fn] of Object.entries(acara)) bg.addEventListener(k,fn);
  win.addEventListener('resize',batal);
  return {indikator,lepas(){
    animasi?.cancel();
    win.removeEventListener('resize',batal);
    for (const [k,fn] of Object.entries(acara)) bg.removeEventListener(k,fn);
    titik.remove(); status.remove();
  }};
}
