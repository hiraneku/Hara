import { daftarkanPenanganKembali } from '../core/router.js?v=20261216024527';
import { aturDunia } from './atur-dunia.js?v=20261216024527';
import { pasangLingkungan } from './lingkungan.js?v=20261216024527';
import { pasangKonstelasi } from './konstelasi.js?v=20261216024527';
import { pasangKebun } from './kebun.js?v=20261216024527';
import { pasangMaou } from './maou-dunia.js?v=20261216024527';
import { pantauCahaya } from './cahaya-dunia.js?v=20261216024527';
import { objekDunia } from './objek-dunia.js?v=20261216024527';
import { go } from '../core/router.js?v=20261216024527';
import { bukaStandBy } from './beranda-standby.js?v=20261216024527';
import { bukaCuacaSheet } from './beranda-cuaca.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { privatAktif } from './privat.js?v=20261216024527';

let dunia;
export function tutupDunia() {
  if (!dunia) return;
  const lama = dunia;
  dunia = null;
  lama.querySelector('.hw-kebun[open]')?.close();
  lama.lepasKembali();
  lama.lepasLangit();
  lama.lepas();
  lama.close();
  lama.remove();
}
export function bukaDunia() {
  if (dunia || privatAktif()) return;
  const el = document.createElement('dialog');
  el.className = 'hw-dunia';
  el.setAttribute('aria-labelledby','hw-judul');
  const benda = [...objekDunia,{id:'asisten',nama:'Maou',fitur:'Asisten Hara'}];
  const label = o=>`${t(o.nama)} · ${t(o.fitur)}`;
  el.innerHTML = `<header><div><small>HARA · <span class="hw-fase"></span></small><h2 id="hw-judul">${t('Ruang senja')}</h2></div>
    <button type="button" data-hw-tutup aria-label="${t('Tutup')}">×</button></header>
    <div class="hw-panggung"><div class="hw-kamar"><img width="928" height="1152" draggable="false" alt="${t('Ruang senja')}">
    <i aria-hidden="true" class="hw-langit"></i><i aria-hidden="true" class="hw-lampu"></i>
    ${objekDunia.map(o=>`<button type="button" class="hw-titik" data-objek="${o.id}" style="left:${o.x}%;top:${o.y}%" title="${label(o)}" aria-label="${label(o)}" aria-pressed="false"></button>`).join('')}
    <button type="button" data-objek="asisten" class="hw-maou" aria-label="Maou · ${t('Asisten Hara')}" aria-pressed="false"></button></div></div>
    <footer><div aria-live="polite">${t('Pilih benda di ruangan')}</div>
    <button type="button" data-hw-buka hidden>${t('Buka')} ↗</button></footer>
    <div class="hw-menu"><button type="button" data-langit>✦ ${t('Konstelasi kenangan')}</button>
    <details><summary>${t('Suasana & privasi')}</summary><label class="hw-paket">${t('Lingkungan')}<select data-paket aria-label="${t('Lingkungan')}"></select></label><div class="hw-atur"></div></details>
    <details><summary>${t('Daftar benda')}</summary><label class="hw-pilihan"><input type="checkbox" data-hw-maou>${t('Tampilkan Maou')}</label><nav>${benda.map(o=>`<button type="button" data-tujuan="${o.id}">${label(o)}</button>`).join('')}</nav></details></div>
    <dialog class="hw-kebun" aria-labelledby="hw-kebun-judul">
      <header><h2 id="hw-kebun-judul">${t('Kebun pribadi')}</h2><button type="button" data-kembali aria-label="${t('Kembali')}">×</button></header>
      <figure></figure><output></output>
      <p>${t('Siram sekali sehari. Tidak perlu berurutan, tanamanmu tetap tumbuh saat dirawat.')}</p>
      <button type="button" data-siram></button>
    </dialog>`;
  aturDunia(el);
  pasangLingkungan(el);
  el.lepasLangit = pasangKonstelasi(el,tutupDunia);
  const kebun = pasangKebun(el);
  const buka = el.querySelector('[data-hw-buka]');
  const maou = pasangMaou(el);
  el.onclick = e=>{
    const btn = e.target.closest('button');
    if (!btn || dunia!==el || privatAktif()) return;
    const o = benda.find(x=>x.id===(btn.dataset.objek || btn.dataset.tujuan));
    if (!o) return;
    if (btn.dataset.objek) {
      for (const node of el.querySelectorAll('[data-objek]')) node.setAttribute('aria-pressed',String(node===btn));
      el.querySelector('footer div').textContent = label(o);
      buka.dataset.tujuan = o.id;
      buka.hidden = false;
      if (o.id==='asisten') maou(new Date());
      return;
    }
    if (o.id==='kebun') return kebun.buka();
    tutupDunia();
    if (o.id==='standby') return bukaStandBy();
    if (o.id==='cuaca') return bukaCuacaSheet();
    go(o.id);
    if (o.id==='task') requestAnimationFrame(()=>document.getElementById('kal-bagian')?.scrollIntoView());
  };
  el.querySelector('[data-hw-tutup]').onclick = tutupDunia;
  el.oncancel = e=>{ e.preventDefault(); tutupDunia(); };
  el.onclose = ()=>{ if (dunia===el) tutupDunia(); };
  el.onkeydown = e=>e.stopPropagation();
  document.body.append(el);
  dunia = el;
  el.lepas = pantauCahaya(el,now=>{ maou(now); kebun.segar(); });
  el.showModal();
  el.lepasKembali = daftarkanPenanganKembali(()=>{
    const anak = el.querySelector('dialog[open]');
    if (anak) anak.querySelector('[data-kembali],[data-balik]').click();
    else tutupDunia();
    return true;
  });
}
