import { faseHarian,jamTenang } from './fase-harian.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';

const nama = {pagi:'Pagi',siang:'Siang',sore:'Sore',malam:'Malam'};
export function pantauCahaya(el,perbarui=()=>{}) {
  let timer;
  function segar() {
    clearTimeout(timer);
    if (document.hidden) return;
    const now = new Date();
    const fase = faseHarian(now);
    el.dataset.fase = fase;
    el.toggleAttribute('data-hening',jamTenang(now));
    el.querySelector('.hw-fase').textContent = t(nama[fase]);
    perbarui(now);
    timer = setTimeout(segar,60050-Date.now()%60000);
  }
  document.addEventListener('visibilitychange',segar);
  segar();
  return ()=>{
    clearTimeout(timer);
    document.removeEventListener('visibilitychange',segar);
  };
}
