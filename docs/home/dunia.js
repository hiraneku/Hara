import { t } from '../core/i18n.js?v=20261216024527';
import { privatAktif } from './privat.js?v=20261216024527';

let dunia;
export function tutupDunia() {
  if (!dunia) return;
  const lama = dunia;
  dunia = null;
  lama.close();
  lama.remove();
}
export function bukaDunia() {
  if (dunia || privatAktif()) return;
  const el = document.createElement('dialog');
  el.className = 'hw-dunia';
  el.setAttribute('aria-labelledby','hw-judul');
  el.innerHTML = `<header><div><small>HARA · LIVING WORLD</small><h2 id="hw-judul">${t('Ruang senja')}</h2></div>
    <button type="button" data-hw-tutup aria-label="${t('Tutup')}">×</button></header>
    <div class="hw-panggung"><div class="hw-kamar"><img width="928" height="1152" draggable="false" alt="${t('Meja gambar di depan jendela dengan langit senja')}" src="${new URL('./aset/senja.webp',import.meta.url).href}"></div></div>`;
  el.querySelector('[data-hw-tutup]').onclick = tutupDunia;
  el.oncancel = e=>{ e.preventDefault(); tutupDunia(); };
  el.onclose = ()=>{ if (dunia===el) tutupDunia(); };
  el.onkeydown = e=>e.stopPropagation();
  document.body.append(el);
  dunia = el;
  el.showModal();
}
