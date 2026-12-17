import { PROFIL, pilihProfil } from './jadwal-studio.js?v=20261216024527';
import { TEMA_STUDIO } from './tema-studio.js?v=20261216024527';
import { paduVisual } from './beranda-tema.js?v=20261216024527';
import { pustaka } from './pustaka-studio.js?v=20261216024527';
import { t, bahasaSekarang } from '../core/i18n.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';

export function visualProfil(tema,id) {
  if (!id || id==='dasar') return tema;
  const corak = PROFIL.find(x=>x[0]===id)?.[2];
  const patch = id==='pribadi' ? pustaka().find(x=>x.id===tema.profilStudio.pribadi)?.visual
    : TEMA_STUDIO.find(x=>x.id===corak)?.patch;
  return patch ? paduVisual(tema,patch) : tema;
}

export function panelProfil(p,fokus) {
  const daftar = pustaka();
  const opsi = (k,label,kosong) => `<label>${t(label)}<select class="bh-sh-in" data-profil="${k}">
    ${kosong?`<option value="">${t(kosong)}</option>`:''}
    ${PROFIL.map(([id,l,corak])=>`<option value="${id}" ${p[k]===id?'selected':''}>${t(l)}${corak?' · '+TEMA_STUDIO.find(x=>x.id===corak).nama:''}</option>`).join('')}</select></label>`;
  const aktif = pilihProfil(p,new Date(),fokus);
  const tersedia = aktif !== 'pribadi' || daftar.some(x=>x.id===p.pribadi);
  const nama = PROFIL.find(x=>x[0]===(tersedia ? aktif : 'dasar'))[1];
  const hari = new Intl.DateTimeFormat(bahasaSekarang(),{weekday:'short'});
  return `<section class="hs-profil">
    <strong>${t('Profil aktif')}: ${t(nama)}</strong>
    <p>${t('Urutan: manual, sesi fokus, jadwal, lalu tema dasar.')}</p>
    ${opsi('manual','Pilihan manual','Otomatis')}
    ${opsi('fokus','Saat Pomodoro berjalan','Mati')}
    <label>${t('Tema profil pribadi')}<select class="bh-sh-in" data-profil="pribadi">
      <option value="">${t('Bawaan')}</option>${daftar.map(x=>`<option value="${x.id}" ${x.id===p.pribadi?'selected':''}>${esc(x.nama)}</option>`).join('')}</select></label>
    <label class="hs-rim"><input type="checkbox" data-profil="otomatis" ${p.otomatis?'checked':''}>${t('Jadwal mingguan')}</label>
    ${p.otomatis?`${opsi('waktu','Profil terjadwal')}
      <div class="hs-jam">${['mulai','akhir'].map((k,i)=>`<label>${t(i?'Sampai':'Mulai')}<input class="bh-sh-in" type="time" data-profil="${k}" value="${p[k]}"></label>`).join('')}</div>
      <p>${t('Pilih hari mulai. Jam yang sama berarti sehari penuh.')}</p>
      <div class="hs-hari">${[1,2,3,4,5,6,0].map(i=>`<button type="button" data-hs-hari="${i}" aria-pressed="${p.hari.includes(i)}">${hari.format(new Date(2024,0,7+i))}</button>`).join('')}</div>`:''}
  </section>`;
}
