import { state, onAfterSave } from '../core/store.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { cur, daftarkanPenanganKembali } from '../core/router.js?v=20261216024527';
import { openNote } from '../notes/model.js?v=20261216024527';
import { excerptOf } from '../notes/note-model.js?v=20261216024527';
import { isiPemilihCatatan, layakDisematkan } from './tautan-catatan.js?v=20261216024527';
import { RUANG_CATATAN, namaSematan } from './ruang-catatan.js?v=20261216024527';

const mode = { ringkas:'Cuplikan', tugas:'Daftar centang', judul:'Judul saja' };
const key = slot => `hara.beranda.${slot}.v1`;
function baca(slot) {
  try {
    const v = JSON.parse(localStorage.getItem(key(slot)));
    if (typeof v?.id === 'string' && v.id) return {id:v.id, gaya:Object.hasOwn(mode,v.gaya) ? v.gaya : 'ringkas'};
  } catch {}
  return {id:'',gaya:'ringkas'};
}
function sumber(id) {
  const n = id && state.notes.find(x => x?.id === id);
  return layakDisematkan(n) ? n : null;
}
function isi(n, gaya) {
  if (gaya === 'judul') return '';
  const blok = (n.blocks || []).filter(Boolean);
  const tugas = blok.filter(b => b.type === 'todo' && b.id);
  const teks = gaya === 'ringkas' ? excerptOf({blocks:blok.filter(b => ['paragraph','quote','heading','bullet','ordered-list'].includes(b.type)).slice(0,6)},180) : '';
  const selesai = tugas.filter(b => b.meta?.checked).length;
  const daftar = tugas.slice(0,gaya === 'ringkas' ? 3 : 30).map(b => `<label>
    <input type="checkbox" data-centang="${esc(b.id)}" ${b.meta?.checked ? 'checked' : ''}>
    <span>${esc(excerptOf({blocks:[b]},120) || t('Tanpa judul'))}</span></label>`).join('');
  return `${teks ? `<p>${esc(teks)}</p>` : ''}${daftar ? `<div class="bn-pasang"><small>${t('Tugas')} · ${selesai}/${tugas.length}</small>
    <progress aria-label="${t('Tugas')}" value="${selesai}" max="${tugas.length}"></progress></div>
    <div class="bh-semat-list">${daftar}</div>` : gaya === 'tugas' ? `<p>${t('Tidak ada tugas di catatan ini.')}</p>` : ''}`;
}
export function kartuSematan(slot) {
  const {id,gaya} = baca(slot);
  const n = sumber(id);
  return `<section class="bh-kartu bh-semat" data-semat="${slot}" aria-label="${t(namaSematan(slot))}">
    <header><small>${t(namaSematan(slot))}</small><button data-pin-note="pilih" aria-label="${t('Pilih catatan')}">${n ? '•••' : '+'}</button></header>
    ${n ? `<button class="bh-semat-judul" data-pin-note="buka" data-sumber="${esc(id)}">${esc(n.title?.trim() || t('Tanpa judul'))}</button>${isi(n,gaya)}`
    : `<button class="bh-semat-judul" data-pin-note="pilih">${id ? t('Catatan tidak tersedia') : t('Pilih catatan')}</button>`}
  </section>`;
}

// Pertahankan fokus dan posisi gulir bila sumber berubah di kartu lain.
export function sinkronSematan(tema) {
  for (const slot of RUANG_CATATAN) {
    const el = document.getElementById(`bh-${slot}-wadah`);
    if (!el) continue;
    const html = tema.widget.tampil[slot] ? kartuSematan(slot) : '';
    const fokus = el.contains(document.activeElement) ? document.activeElement.dataset : null;
    const atas = el.querySelector('.bh-semat-list')?.scrollTop || 0;
    el.innerHTML = html;
    const daftar = el.querySelector('.bh-semat-list');
    if (daftar) daftar.scrollTop = atas;
    if (fokus) {
      const tujuan = [...el.querySelectorAll('button,input')].find(x => fokus.centang ? x.dataset.centang === fokus.centang : x.dataset.pinNote === fokus.pinNote);
      (tujuan || el.querySelector('button'))?.focus({preventScroll:true});
    }
  }
}

let dialog, segarDaftar;
export function tutupPemilihSematan() { dialog?.close(); }
function pilih(slot, segar) {
  if (dialog?.open) return;
  const awal = baca(slot);
  const d = document.createElement('dialog');
  dialog = d;
  d.className = 'bh-galeri bh-semat-pilih';
  d.setAttribute('aria-labelledby','bh-semat-nama');
  d.innerHTML = `<header><h2 id="bh-semat-nama">${t(namaSematan(slot))}</h2><button aria-label="${t('Tutup')}">×</button></header>
    <small>${t('Hanya catatan aktif tanpa kunci.')}</small>
    <select aria-label="${t('Tampilan catatan')}">${Object.entries(mode).map(([k,v])=>`<option value="${k}">${t(v)}</option>`).join('')}</select>
    <div class="bh-tautan-isi"></div><button data-lepas>${t('Lepas sematan')}</button>`;
  const gaya = d.querySelector('select');
  gaya.value = awal.gaya;
  function simpan(id, tutup = true) {
    try {
      if (id) localStorage.setItem(key(slot),JSON.stringify({id,gaya:gaya.value}));
      else localStorage.removeItem(key(slot));
    } catch {
      gaya.value = baca(slot).gaya;
      d.querySelector('[role=status]').textContent = t('Pengaturan gagal disimpan');
      return;
    }
    if (tutup) d.close();
    segar();
  }
  segarDaftar = isiPemilihCatatan(d.querySelector('.bh-tautan-isi'),{jenis:'catatan',id:awal.id},simpan);
  gaya.onchange = () => { if (sumber(awal.id)) simpan(awal.id,false); };
  d.querySelector('header button').onclick = () => d.close();
  const lepas = d.querySelector('[data-lepas]');
  lepas.hidden = !awal.id;
  lepas.onclick = () => simpan('');
  const hapus = daftarkanPenanganKembali(() => { if (!d.open) return false; d.close(); return true; });
  d.onclose = () => {
    hapus();
    d.remove();
    if (dialog === d) {
      dialog = null;
      segarDaftar = null;
      if (cur === 'home' && document.activeElement === document.body) {
        document.querySelector(`[data-semat="${slot}"] header button`)?.focus({preventScroll:true});
      }
    }
  };
  document.body.append(d);
  d.showModal();
  d.querySelector('input').focus();
}

export function pasangSematan(tema, agenda) {
  const segar = () => { if (cur === 'home') sinkronSematan(tema()); };
  const perbarui = () => {
    if (cur !== 'home') return;
    if (dialog?.open) segarDaftar();
    if (document.querySelector('[data-semat]')) segar();
  };
  onAfterSave(perbarui);
  document.addEventListener('hara-kunci-catatan',perbarui);
  window.addEventListener('storage', e => {
    if (!e.key || e.key === 'hara.v1.kunci' || RUANG_CATATAN.some(slot => key(slot) === e.key)) perbarui();
  });
  document.addEventListener('click', async e => {
    const kartu = e.target.closest?.('[data-semat]');
    if (!kartu || cur !== 'home' || kartu.closest('[inert]')) return;
    const slot = kartu.dataset.semat;
    if (!RUANG_CATATAN.includes(slot)) return;
    const aksi = e.target.closest('[data-pin-note]')?.dataset.pinNote;
    if (aksi === 'pilih') return pilih(slot,segar);
    const id = kartu.querySelector('[data-sumber]')?.dataset.sumber;
    if (!id || baca(slot).id !== id || !sumber(id)) return segar();
    if (aksi === 'buka') return openNote(id);
    const bid = e.target.dataset.centang;
    if (!bid) return;
    const input = e.target;
    if (input.hasAttribute('aria-busy')) { e.preventDefault(); return; }
    input.setAttribute('aria-busy','true');
    try {
      const blok = () => sumber(id)?.blocks?.find(b => b.id === bid && b.type === 'todo');
      const ulang = ['harian','mingguan','bulanan'].includes(blok()?.meta?.ulang);
      const m = ulang ? await import('../notes/tugas-lanjutan.js?v=20261216024527') : await import('../notes/views/tugas.js?v=20261216024527');
      const b = blok();
      if (!input.isConnected || cur !== 'home' || baca(slot).id !== id || !b || !!b.meta?.checked === input.checked) return;
      if (ulang) m.selesaikanTugasBerulang(sumber(id),bid);
      else m.toggleTodoDariDaftar(id,bid,agenda);
      agenda();
    } catch { toast(t('Pengaturan gagal disimpan')); }
    finally { if (input.isConnected) segar(); }
  });
}
