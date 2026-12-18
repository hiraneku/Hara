import { t } from '../core/i18n.js?v=20261216024527';
const paket = {senja:'Ruang senja',bintang:'Atap bintang',rimba:'Rumah rimba'};
const key = 'hara.dunia.paket.v1';
export function pasangLingkungan(el) {
  const pilih = el.querySelector('[data-paket]');
  const img = el.querySelector('.hw-kamar>img');
  pilih.innerHTML = Object.entries(paket).map(([id,n])=>`<option value="${id}">${t(n)}</option>`).join('');
  function ganti(id) {
    if (!Object.hasOwn(paket,id)) id='senja';
    pilih.value = el.dataset.paket = id;
    el.querySelector('h2').textContent = img.alt = t(paket[id]);
    img.src = new URL(`./aset/${id}.webp`,import.meta.url).href;
  }
  let awal;
  try { awal = localStorage.getItem(key); } catch {}
  img.onerror = ()=>{ if (pilih.value!=='senja') ganti('senja'); };
  ganti(awal);
  pilih.onchange = ()=>{
    ganti(pilih.value);
    try { localStorage.setItem(key,pilih.value); } catch {}
  };
}
