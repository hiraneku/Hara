/* C3.27 · Tugas Berulang (Recurring Tasks), Prioritas (P1–P3) & Sub-Tugas:
   - Pengulangan: harian · mingguan · bulanan (hitung tanggal aman akhir bulan).
   - Prioritas: P1 (Kritis), P2 (Penting), P3 (Normal).
   - Sub-tugas bersarang per blok to-do (`block.meta.sub = [{ id, teks, done }]`).
   Menghormati privasi catatan terkunci (terlihat(n)). */

import { state, save } from '../core/store.js?v=20261215162703';
import { esc } from '../core/dom.js?v=20261215162703';
import { toast } from '../core/toast.js?v=20261215162703';
import { t as tr } from '../core/i18n.js?v=20261215162703';
import { terlihat } from './kunci.js?v=20261215162703';
import { touch } from './note-model.js?v=20261215162703';
import { openNote } from './model.js?v=20261215162703';
import { openPop } from './menus/pop.js?v=20261215162703';

export const PRIORITAS_VALID = ['P1', 'P2', 'P3'];
export const ULANG_VALID = ['harian', 'mingguan', 'bulanan'];

const stripHtml = s => String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const uidSub = () => 'st_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

/** Hitung tanggal ISO berikutnya untuk jadwal berulang ('harian'|'mingguan'|'bulanan'). */
export function hitungTenggatBerikutnya(tenggatIso, ulang) {
  if (!ULANG_VALID.includes(ulang)) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(tenggatIso || '').trim());
  const d = m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : new Date();
  if (ulang === 'harian') d.setUTCDate(d.getUTCDate() + 1);
  else if (ulang === 'mingguan') d.setUTCDate(d.getUTCDate() + 7);
  else if (ulang === 'bulanan') {
    const hariAsal = d.getUTCDate();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + 1);
    const akhirBulan = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    d.setUTCDate(Math.min(hariAsal, akhirBulan));
  }
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

function cariBlokTodo(note, blockId) {
  if (!note || !Array.isArray(note.blocks)) return null;
  const b = note.blocks.find(x => x && x.id === blockId && x.type === 'todo');
  if (b && (!b.meta || typeof b.meta !== 'object')) b.meta = {};
  return b || null;
}

export function aturPrioritasTugas(note, blockId, prio) {
  const b = cariBlokTodo(note, blockId);
  if (!b) return false;
  b.meta.prio = PRIORITAS_VALID.includes(prio) ? prio : '';
  touch(note);
  save();
  return true;
}

export function aturUlangTugas(note, blockId, ulang, tenggat = '') {
  const b = cariBlokTodo(note, blockId);
  if (!b) return false;
  b.meta.ulang = ULANG_VALID.includes(ulang) ? ulang : '';
  if (tenggat) b.meta.due = tenggat;
  else if (b.meta.ulang && !b.meta.due) {
    const now = new Date();
    b.meta.due = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
  touch(note);
  save();
  return true;
}

/**
 * Selesaikan tugas: jika berulang, otomatis geser `meta.due` ke siklus berikutnya,
 * reset sub-tugas & `checked = false`, serta naikkan `selesaiKali`.
 */
export function selesaikanTugasBerulang(note, blockId) {
  const b = cariBlokTodo(note, blockId);
  if (!b) return null;
  if (ULANG_VALID.includes(b.meta.ulang)) {
    const berikut = hitungTenggatBerikutnya(b.meta.due, b.meta.ulang);
    b.meta.due = berikut;
    b.meta.checked = false;
    b.meta.selesaiKali = (Number(b.meta.selesaiKali) || 0) + 1;
    if (Array.isArray(b.meta.sub)) b.meta.sub.forEach(s => { s.done = false; });
    touch(note);
    save();
    return { diulang: true, tenggatBaru: berikut, selesaiKali: b.meta.selesaiKali };
  }
  b.meta.checked = !b.meta.checked;
  touch(note);
  save();
  return { diulang: false, checked: b.meta.checked };
}

export function tambahSubTugas(note, blockId, teks) {
  const b = cariBlokTodo(note, blockId);
  const bersih = String(teks || '').trim();
  if (!b || !bersih) return null;
  if (!Array.isArray(b.meta.sub)) b.meta.sub = [];
  const item = { id: uidSub(), teks: bersih, done: false };
  b.meta.sub.push(item);
  touch(note);
  save();
  return item;
}

export function toggleSubTugas(note, blockId, subId) {
  const b = cariBlokTodo(note, blockId);
  if (!b || !Array.isArray(b.meta.sub)) return false;
  const s = b.meta.sub.find(x => x.id === subId);
  if (!s) return false;
  s.done = !s.done;
  touch(note);
  save();
  return true;
}

export function kumpulkanTugasPro(notes = state.notes, filter = {}) {
  const out = [];
  const bobotPrio = p => (p === 'P1' ? 1 : p === 'P2' ? 2 : p === 'P3' ? 3 : 4);
  for (const n of (Array.isArray(notes) ? notes : [])) {
    if (!n || n.deletedAt || n.archived || !terlihat(n)) continue;
    if (filter.noteId && n.id !== filter.noteId) continue;
    for (const b of (n.blocks || [])) {
      if (!b || b.type !== 'todo') continue;
      const prio = b.meta?.prio || '';
      const ulang = b.meta?.ulang || '';
      if (filter.prio && prio !== filter.prio) continue;
      if (filter.hanyaUlang && !ulang) continue;
      const sub = Array.isArray(b.meta?.sub) ? b.meta.sub : [];
      out.push({
        note: n,
        noteId: n.id,
        judulCatatan: n.title || tr('Tanpa judul'),
        blockId: b.id,
        teks: stripHtml(b.content) || tr('(Tugas kosong)'),
        checked: !!b.meta?.checked,
        prio,
        ulang,
        due: b.meta?.due || '',
        selesaiKali: Number(b.meta?.selesaiKali) || 0,
        sub,
      });
    }
  }
  out.sort((a, b) => Number(a.checked) - Number(b.checked) || bobotPrio(a.prio) - bobotPrio(b.prio));
  return out;
}

export function bukaManajerTugasPro(hanyaCatatanAktif = false) {
  let scopeAktif = hanyaCatatanAktif;
  let filterPrio = '';
  let hanyaUlang = false;

  const render = () => {
    const daftar = kumpulkanTugasPro(state.notes, {
      noteId: scopeAktif ? state.openId : null,
      prio: filterPrio,
      hanyaUlang,
    });

    const cards = daftar.map((t, idx) => {
      const subDone = t.sub.filter(s => s.done).length;
      const subHtml = t.sub.map(s => `<label class="tp-sub-row">
        <input type="checkbox" data-tp-sub-chk="${idx}|${esc(s.id)}"${s.done ? ' checked' : ''}>
        <span class="${s.done ? 'done' : ''}">${esc(s.teks)}</span>
      </label>`).join('');

      return `<div class="tp-card${t.checked ? ' done' : ''}">
        <div class="tp-top">
          <button type="button" class="dp-chk" data-tp-done="${idx}" title="${esc(t.ulang ? tr('Selesaikan & jadwalkan siklus berikutnya') : tr('Tandai selesai'))}"><svg class="ico-sm" aria-hidden="true"><use href="#${t.checked ? 'i-check-box' : 'i-check-box-empty'}"/></svg></button>
          <div class="tp-main">
            <div class="tp-t">${t.prio ? `<span class="pr-b pr-${esc(t.prio)}">${esc(t.prio)}</span> ` : ''}${esc(t.teks)}</div>
            <div class="tp-meta">
              <span>${esc(t.judulCatatan)}</span>
              ${t.due ? ` · <svg class="ico-sm" aria-hidden="true"><use href="#i-cal"/></svg> ${esc(t.due)}` : ''}
              ${t.ulang ? ` · <svg class="ico-sm" aria-hidden="true"><use href="#i-repeat"/></svg> ${esc(tr(t.ulang))}${t.selesaiKali ? ` (×${t.selesaiKali})` : ''}` : ''}
              ${t.sub.length ? ` · <svg class="ico-sm" aria-hidden="true"><use href="#i-check2"/></svg> ${subDone}/${t.sub.length}` : ''}
            </div>
          </div>
        </div>
        <div class="tp-ctrls">
          <select class="in tp-sel" data-tp-prio="${idx}" aria-label="${esc(tr('Prioritas'))}">
            <option value="">${esc(tr('Prioritas'))}</option>
            ${PRIORITAS_VALID.map(p => `<option value="${p}"${t.prio === p ? ' selected' : ''}>${p}</option>`).join('')}
          </select>
          <select class="in tp-sel" data-tp-ulang="${idx}" aria-label="${esc(tr('Pengulangan'))}">
            <option value="">${esc(tr('Sekali'))}</option>
            ${ULANG_VALID.map(u => `<option value="${u}"${t.ulang === u ? ' selected' : ''}>${esc(tr(u))}</option>`).join('')}
          </select>
          <input type="text" class="in tp-sub-in" data-tp-sub-in="${idx}" placeholder="${esc(tr('+ Sub-tugas lalu Enter'))}">
        </div>
        ${subHtml ? `<div class="tp-subs">${subHtml}</div>` : ''}
      </div>`;
    }).join('');

    openPop(`<div class="rn-modal-box" style="max-width:580px;max-height:84vh;overflow:auto">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <h3 class="rn-modal-title" style="margin:0"><svg class="ico-sm" aria-hidden="true"><use href="#i-check-box"/></svg> ${esc(tr('Tugas Pro: Prioritas, Berulang & Sub-Tugas'))}</h3>
        <button type="button" class="iconbtn" data-pop-close style="width:28px;height:28px"><svg class="ico"><use href="#i-x"/></svg></button>
      </div>
      <div class="tp-filters">
        <button type="button" class="chart-tab${!scopeAktif ? ' on' : ''}" data-tp-scope="all">${esc(tr('Semua catatan'))}</button>
        <button type="button" class="chart-tab${scopeAktif ? ' on' : ''}" data-tp-scope="cur">${esc(tr('Catatan ini'))}</button>
        ${['', 'P1', 'P2', 'P3'].map(p => `<button type="button" class="chart-tab${filterPrio === p ? ' on' : ''}" data-tp-fp="${p}">${p || esc(tr('Semua'))}</button>`).join('')}
        <button type="button" class="chart-tab${hanyaUlang ? ' on' : ''}" data-tp-fu="1"><svg class="ico-sm" aria-hidden="true"><use href="#i-repeat"/></svg> ${esc(tr('Berulang'))}</button>
      </div>
      <div class="tp-list">${cards || `<p class="qry-empty">${esc(tr('Tidak ada tugas yang cocok.'))}</p>`}</div>
    </div>`);

    const pop = document.getElementById('pop');
    if (!pop) return;
    const segarkanEditorBilaAktif = n => { if (n && n.id === state.openId) openNote(n.id); };

    pop.onchange = e => {
      const sp = e.target.closest('[data-tp-prio]');
      if (sp) {
        const t = daftar[Number(sp.dataset.tpPrio)];
        if (t && aturPrioritasTugas(t.note, t.blockId, sp.value)) render();
        return;
      }
      const su = e.target.closest('[data-tp-ulang]');
      if (su) {
        const t = daftar[Number(su.dataset.tpUlang)];
        if (t && aturUlangTugas(t.note, t.blockId, su.value)) render();
        return;
      }
      const sc = e.target.closest('[data-tp-sub-chk]');
      if (sc) {
        const [iStr, subId] = sc.dataset.tpSubChk.split('|');
        const t = daftar[Number(iStr)];
        if (t && toggleSubTugas(t.note, t.blockId, subId)) render();
      }
    };
    pop.onkeydown = e => {
      if (e.key === 'Enter' && e.target.matches('[data-tp-sub-in]')) {
        e.preventDefault();
        const t = daftar[Number(e.target.dataset.tpSubIn)];
        if (t && tambahSubTugas(t.note, t.blockId, e.target.value)) render();
      }
    };
    pop.onclick = e => {
      const sc = e.target.closest('[data-tp-scope]');
      if (sc) { scopeAktif = sc.dataset.tpScope === 'cur'; render(); return; }
      const fp = e.target.closest('[data-tp-fp]');
      if (fp) { filterPrio = fp.dataset.tpFp; render(); return; }
      if (e.target.closest('[data-tp-fu]')) { hanyaUlang = !hanyaUlang; render(); return; }
      const dn = e.target.closest('[data-tp-done]');
      if (dn) {
        const t = daftar[Number(dn.dataset.tpDone)];
        if (!t) return;
        const r = selesaikanTugasBerulang(t.note, t.blockId);
        if (r?.diulang) toast(tr('Selesai! Dijadwalkan ulang ke {t}', { t: r.tenggatBaru }));
        segarkanEditorBilaAktif(t.note);
        render();
      }
    };
  };

  render();
}
