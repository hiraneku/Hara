import { t } from '../core/i18n.js?v=20261216024527';
import { go } from '../core/router.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { langkah,hariRutin } from './rutinitas.js?v=20261216024527';
import { bukaStandBy } from './beranda-standby.js?v=20261216024527';
import { bukaLatihan } from '../notes/kartu.js?v=20261216024527';
const kunci = 'hara.beranda.rutin.v1';
const nama = {pagi:'Pagi',belajar:'Belajar',kreatif:'Kreatif',tidur:'Tidur'};
export function isiRutin() {
  const el = document.querySelector('.bh-mini-rutin');
  if (!el || el.closest('[hidden]')) return;
  let raw;
  try { raw = JSON.parse(localStorage.getItem(kunci)); } catch {}
  const data = hariRutin(raw);
  const tanda = JSON.stringify(data);
  if (el.tanda===tanda) return;
  el.tanda = tanda;
  const {pilih,cek} = data;
  const list = langkah[pilih];
  const jumlah = list.filter(([,id])=>cek.includes(pilih+'-'+id)).length;
  el.innerHTML = `<strong>${t('Rutinitas harian')} · ${jumlah}/${list.length}</strong>
    <select aria-label="${t('Pilih rutinitas')}">${Object.keys(nama).map(k=>`<option value="${k}" ${k===pilih?'selected':''}>${t(nama[k])}</option>`).join('')}</select>
    <progress value="${jumlah}" max="${list.length}" aria-label="${t(nama[pilih])}"></progress>
    ${list.map(([label,id])=>`<footer><label><input type="checkbox" aria-label="${t(label)}" value="${id}" ${cek.includes(pilih+'-'+id)?'checked':''}></label>
    <button type="button" data-langkah="${id}">${t(label)} ↗</button></footer>`).join('')}`;
  el.onchange = e=>{
    const select = e.target.matches('select');
    const id = pilih+'-'+e.target.value;
    const baru = hariRutin(data);
    if (select) baru.pilih = e.target.value;
    else if (e.target.checked) baru.cek.push(id);
    else baru.cek = baru.cek.filter(x=>x!==id);
    try { localStorage.setItem(kunci,JSON.stringify(baru)); }
    catch { toast(t('Pengaturan gagal disimpan')); el.tanda = ''; }
    isiRutin();
    el.querySelector(select?'select':`input[value="${e.target.value}"]`)?.focus({preventScroll:true});
  };
  el.onclick = e=>{
    const id = e.target.closest('[data-langkah]')?.dataset.langkah;
    if (!list.some(([,k])=>k===id)) return;
    if (id==='standby') bukaStandBy();
    else if (id==='kartu') bukaLatihan();
    else go(id);
  };
}
export function pasangRutin() {
  window.addEventListener('storage',e=>{ if (!e.key || e.key===kunci) isiRutin(); });
}
