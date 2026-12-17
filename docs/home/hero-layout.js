// Satu katalog untuk normalisasi tema, pemilih dan tampilan langsung.
export const HERO = [
  ['klasik','Klasik'],
  ['minimal','Minimal'],
  ['sapaan','Sapaan'],
  ['editorial','Editorial'],
  ['karakter','Karakter'],
  ['lanskap','Lanskap'],
  ['pixel','Piksel'],
  ['compact','Kompak'],
  ['dashboard','Dasbor'],
];
export const gayaHero = nilai => HERO.some(([id]) => id === nilai) ? nilai : 'klasik';

export function pemilihHero(aktif,tr) {
  return `<div class="bh-sh-grp"><div class="bh-sh-lbl">${tr('Tata letak Hero')}</div>
    <div class="bh-hpilih" role="group" aria-label="${tr('Tata letak Hero')}">
    ${HERO.map(([id,label]) => `<button type="button" data-bha-set="hero.layout" data-val="${id}" aria-pressed="${aktif === id}">
      <span aria-hidden="true"><i></i><i></i><i></i></span>${tr(label)}</button>`).join('')}
    </div></div>`;
}
