import { t } from '../core/i18n.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { targetValid,ubahTarget } from './target.js?v=20261216024527';
const kunci = 'hara.beranda.target.v1';
export function isiTarget() {
  const el = document.querySelector('.bh-mini-target');
  if (!el || el.closest('[hidden]')) return;
  let data = [];
  try { data = targetValid(JSON.parse(localStorage.getItem(kunci))); } catch {}
  const tanda = JSON.stringify(data);
  if (el.tanda===tanda) return;
  el.tanda = tanda;
  el.innerHTML = `<strong>${t('Penghitung target')}</strong><div></div><form>
    <input name="nama" required maxlength="60" placeholder="${t('Nama target')}" aria-label="${t('Nama target')}">
    <input name="maks" required type="number" min="1" max="999999" placeholder="${t('Jumlah target')}" aria-label="${t('Jumlah target')}">
    <button>${t('Tambah')}</button></form>`;
  const form = el.querySelector('form');
  const list = el.querySelector('div');
  function gambar() {
    form.hidden = data.length>=6;
    list.innerHTML = data.map(({nama,maks,nilai},i)=>`<article data-idx="${i}"><b>${esc(nama)}</b>
      <progress value="${nilai}" max="${maks}" aria-label="${esc(nama)}"></progress>
      <footer><button type="button" data-delta="-1" aria-label="${t('Kurangi')} · ${esc(nama)}" ${nilai?'':'disabled'}>−</button>
      <output>${nilai} / ${maks}</output>
      <button type="button" data-delta="1" aria-label="${t('Tambah')} · ${esc(nama)}" ${nilai===maks?'disabled':''}>+</button>
      <button type="button" data-hapus aria-label="${t('Hapus')} · ${esc(nama)}">×</button></footer>${nilai===maks?`<small role="status">✓ ${t('Target tercapai')}</small>`:''}</article>`).join('');
  }
  function simpan(baru) {
    try { localStorage.setItem(kunci,JSON.stringify(baru)); }
    catch { toast(t('Pengaturan gagal disimpan')); return false; }
    data = baru;
    el.tanda = JSON.stringify(data);
    gambar();
    return true;
  }
  form.onsubmit = e=>{
    e.preventDefault();
    const baru = targetValid([...data,{nama:form.elements.nama.value.trim(),maks:form.elements.maks.valueAsNumber,nilai:0}]);
    if (baru.length>data.length && simpan(baru)) form.reset();
  };
  list.onclick = e=>{
    const btn = e.target.closest('button');
    if (!btn) return;
    const i = Number(btn.closest('article').dataset.idx);
    if (btn.hasAttribute('data-hapus')) {
      if (window.confirm(t('Hapus target ini?'))) simpan(data.filter((_,j)=>j!==i));
    } else {
      const delta = Number(btn.dataset.delta);
      if (simpan(ubahTarget(data,i,delta))) {
        const baris = list.children[i];
        const fokus = baris.querySelector(`[data-delta="${delta}"]:enabled`) || baris.querySelector('[data-delta]:enabled');
        fokus?.focus({preventScroll:true});
      }
    }
  };
  gambar();
}
export function pasangTarget() {
  window.addEventListener('storage',e=>{ if (!e.key || e.key===kunci) isiTarget(); });
}
