import { t } from '../core/i18n.js?v=20261216024527';

const mode = {avatar:'Avatar',compact:'Ringkas',kartu:'Kartu',hero:'Hero',melayang:'Melayang',penuh:'Penuh',pixel:'Pixel'};
export function gayaSahabat(raw) {
  return {mode:typeof raw?.mode==='string' && Object.hasOwn(mode,raw.mode)?raw.mode:'kartu',kiri:raw?.kiri===true};
}
export function pilihanSahabat(tema) {
  const {mode:pilih,kiri} = tema.sahabat;
  const aktif = tema.widget.tampil.sahabat;
  return `<div class="bh-mode-sahabat" role="group" aria-label="${t('Sahabat Hara')}">
    ${Object.entries({mati:'Nonaktif',...mode}).map(([id,nama])=>`<button type="button" data-mode-sahabat="${id}" aria-pressed="${id===(aktif?pilih:'mati')}">${t(nama)}</button>`).join('')}
    ${aktif && pilih==='melayang'?`<button type="button" data-sisi-sahabat aria-pressed="${kiri}">${t('Posisi kiri')}</button>`:''}
  </div>`;
}
