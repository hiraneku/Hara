import { perilaku,tenangLokal } from './perilaku-sahabat.js?v=20261216024527';
import { pesanSahabat } from './sapaan-sahabat.js?v=20261216024527';
import { ambilStatusFokus } from './beranda-bento.js?v=20261216024527';
import { privatWidget } from './privat.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';

const key = 'hara.dunia.maou.v1';
export function pasangMaou(el) {
  const btn = el.querySelector('.hw-maou');
  const pilihan = el.querySelector('[data-hw-maou]');
  const link = el.querySelector('nav [data-tujuan=asisten]');
  const info = el.querySelector('footer div');
  const buka = el.querySelector('[data-hw-buka]');
  pilihan.checked = true;
  try { pilihan.checked = localStorage.getItem(key)!=='0'; } catch {}
  function segar(now) {
    const privat = privatWidget().has('sahabat');
    pilihan.parentElement.hidden = privat;
    btn.hidden = link.hidden = privat || !pilihan.checked;
    if (!btn.hidden && !btn.firstElementChild) {
      const img = new Image();
      img.alt = '';
      img.src = new URL('../asisten/aset/maou-chibi.webp',import.meta.url).href;
      btn.append(img);
    }
    const p = perilaku();
    const hening = el.hasAttribute('data-hening') || tenangLokal(p,now) || ambilStatusFokus().berjalan;
    btn.classList.toggle('hw-hidup',!hening && p.gerak!=='mati');
    btn.style.setProperty('--napas',p.gerak==='halus'?'10s':'6s');
    if (buka.dataset.tujuan!=='asisten') return;
    if (btn.hidden) {
      btn.setAttribute('aria-pressed','false');
      info.textContent = t('Pilih benda di ruangan');
      buka.hidden = true;
      delete buka.dataset.tujuan;
    } else {
      const faseWaktu = now.getHours()<4?'larut':el.dataset.fase;
      const teks = 'Maou · '+pesanSahabat({faseWaktu},now,{maou:true,hening}).teks;
      if (info.textContent!==teks) info.textContent = teks;
    }
  }
  pilihan.onchange = ()=>{
    try { localStorage.setItem(key,pilihan.checked?'1':'0'); } catch {}
    segar(new Date());
  };
  return segar;
}
