import { t } from '../core/i18n.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { daftarInbox, tangkapCepat, triageSelesai, bukaTriageInbox } from '../notes/inbox-cerdas.js?v=20261216024527';
import { privatAktif, privatWidget, tutupSlot } from './privat.js?v=20261216024527';

export function isiInbox(teks,mode,tanggal='') {
  const isi = teks.trim();
  if (!isi) return null;
  if (mode==='pengingat') {
    const d = new Date(tanggal+'T12:00:00Z');
    if (!Number.isFinite(+d) || d.toISOString().slice(0,10)!==tanggal) return null;
    return {jenis:'todo',judul:isi.slice(0,56),teks:tanggal+' '+isi};
  }
  if (mode==='todo' || /^\[ \]\s+\S/.test(isi)) return {jenis:'todo',teks:isi.replace(/^\[ \]\s+(?=\S)/,'')};
  return {jenis:/^https?:\/\/\S+$/i.test(isi)?'tautan':'catatan',teks:isi};
}
const privat = ()=>privatAktif() || tutupSlot('inbox',privatWidget());
function daftar() {
  if (privat()) return '';
  const items = daftarInbox();
  return `<button type="button" data-inbox-atur>${t('Rapikan Inbox')} <b>${items.length}</b></button>`+
    (items.length?items.slice(0,3).map(n=>{
      const tipe = n.blocks?.[0]?.type;
      const nama = t(tipe==='bookmark'?'Tautan':tipe==='todo'?'Tugas':'Catatan');
      return `<article><span><small>${nama}</small>${esc(n.title||nama)}</span><button type="button" data-inbox-id="${esc(n.id)}" title="${t('Keluarkan dari Inbox tanpa menghapus catatan')}" aria-label="${t('Keluarkan dari Inbox tanpa menghapus catatan')}: ${esc(n.title||nama)}">✓</button></article>`;
    }).join(''):`<p>${t('Inbox bersih!')}</p>`);
}
export function kartuInbox(tema) {
  return `<section class="bh-inbox"><strong>${t('Inbox')}</strong>
    <form><input name="isi" required maxlength="2000" autocomplete="off" aria-label="${t('Tangkap Cepat')}" placeholder="${t('Ide, tautan atau [ ] tugas')}">
    <select name="jenis" aria-label="${t('Jenis')}"><option value="auto">${t('Otomatis')}</option><option value="todo">${t('Tugas')}</option><option value="pengingat">${t('Pengingat')}</option></select>
    <input type="date" name="tanggal" hidden disabled required aria-label="${t('Tanggal')}"><button>${t('Simpan')}</button></form>
    <div>${tema.widget.tampil.inbox?daftar():''}</div></section>`;
}
export function segarInbox() {
  const el = document.querySelector('.bh-inbox');
  if (!el) return;
  if (privat() || el.closest('[hidden]')) {
    el.querySelector('div').replaceChildren();
    return;
  }
  const div = el.querySelector('div');
  const html = daftar();
  div.innerHTML = html;
}
export function pasangInbox(segar) {
  document.addEventListener('bh-privasi-slot',segarInbox);
  document.addEventListener('change',e=>{
    if (!e.target.matches('.bh-inbox select')) return;
    const tanggal = e.target.form.elements.tanggal;
    tanggal.disabled = tanggal.hidden = e.target.value!=='pengingat';
  });
  document.addEventListener('submit',e=>{
    if (!e.target.matches('.bh-inbox form')) return;
    e.preventDefault();
    if (privat()) return;
    const {isi,jenis,tanggal} = e.target.elements;
    const data = isiInbox(isi.value,jenis.value,tanggal.value);
    if (!data || !tangkapCepat(data)) return;
    e.target.reset();
    tanggal.hidden = tanggal.disabled = true;
    segar();
    isi.focus({preventScroll:true});
  });
  document.addEventListener('click',e=>{
    const btn = e.target.closest('.bh-inbox button[type=button]');
    if (!btn || privat()) return;
    if (btn.hasAttribute('data-inbox-atur')) return bukaTriageInbox();
    const id = btn.dataset.inboxId;
    if (daftarInbox().some(n=>n.id===id) && triageSelesai(id)) segar();
  });
}
