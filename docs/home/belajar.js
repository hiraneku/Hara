import { state,save } from '../core/store.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { terlihat } from '../notes/kunci.js?v=20261216024527';
import { antrianAwal,catatNilai } from '../notes/kartu-murni.js?v=20261216024527';
import { privatAktif,privatWidget,tutupSlot } from './privat.js?v=20261216024527';

function tersedia() {
  if (privatAktif() || tutupSlot('belajar',privatWidget())) return [];
  const boleh = new Set((state.notes||[]).filter(n=>!n.deletedAt && terlihat(n)).map(n=>n.id));
  return (state.kartu||[]).filter(k=>!k.sumberId || boleh.has(k.sumberId));
}
export function segarBelajar() {
  const el = document.querySelector('.bh-belajar');
  if (!el || el.closest('[hidden]')) return;
  const semua = tersedia();
  const ids = antrianAwal(semua);
  const k = semua.find(x=>x.id===ids[0]);
  const balik = k && el.dataset.id===k.id && el.dataset.balik==='1';
  const tombol = (id,nama)=>`<button type="button" data-nilai="${id}">${t(nama)}</button>`;
  const isi = `<strong>${t('Latihan kartu')}</strong>
    <small>${t('Perlu diulas')}: ${ids.length} / ${semua.length}</small>
    ${semua.length?`<progress aria-label="${t('Kartu tanpa tunggakan')}" value="${semua.length-ids.length}" max="${semua.length}"></progress>`:''}
    ${k?`<p>${esc(k.depan)}</p>${balik?`<p>${esc(k.belakang)}</p><footer>${['Lagi','Sulit','Ingat','Mudah'].map((n,i)=>tombol(['again','hard','good','easy'][i],n)).join('')}</footer>`:tombol('balik','Lihat jawaban')}`:
    `<p>${t(semua.length?'Semua kartu sudah diulas.':'Belum ada kartu. Sorot teks, lalu pilih Jadikan kartu.')}</p>`}`;
  if (el.isi===isi && el.dataset.id===(k?.id||'')) return;
  el.isi = isi;
  el.dataset.id = k?.id||'';
  el.dataset.balik = balik?'1':'0';
  el.innerHTML = isi;
  el.onclick = e=>{
    const nilai = e.target.closest('[data-nilai]')?.dataset.nilai;
    if (!nilai || !k || !tersedia().includes(k)) return;
    if (nilai==='balik') el.dataset.balik = '1';
    else if (balik && antrianAwal([k]).length) {
      catatNilai(k,nilai);
      el.dataset.balik = '0';
      save();
    }
    segarBelajar();
    el.querySelector('button')?.focus({preventScroll:true});
  };
}
