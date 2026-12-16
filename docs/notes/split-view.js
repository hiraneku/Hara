/* C3.21 · Mode Split-View / Dual-Pane Editor:
   Membuka catatan kedua berdampingan dengan editor aktif (untuk riset, membandingkan,
   atau merangkum), lengkap dengan pencarian cepat catatan, tombol tukar posisi,
   & 1-ketuk sisipkan kutipan ke catatan utama. Menghormati privasi catatan terkunci (terlihat). */

import { state } from '../core/store.js?v=20261216013918';
import { esc } from '../core/dom.js?v=20261216013918';
import { toast } from '../core/toast.js?v=20261216013918';
import { t as tr } from '../core/i18n.js?v=20261216013918';
import { terlihat } from './kunci.js?v=20261216013918';
import { plainText, blockToHtml } from './note-model.js?v=20261216013918';
import { openNote } from './model.js?v=20261216013918';

let _paneEl = null;
let _refId = null;
let _hashHook = false;

export function splitViewAktif() {
  return !!(_paneEl && _paneEl.isConnected);
}

export function tutupSplitView() {
  if (_paneEl) _paneEl.remove();
  _paneEl = null;
  document.body?.classList?.remove('split-on');
}

export function kandidatCatatanSplit(excludeId = state.openId, query = '') {
  const q = String(query || '').trim().toLowerCase();
  return (state.notes || [])
    .filter(n => n && !n.deletedAt && !n.archived && terlihat(n) && n.id !== excludeId)
    .filter(n => !q || (n.title || '').toLowerCase().includes(q) || plainText(n).toLowerCase().includes(q))
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export function bukaSplitView(targetId = null) {
  const kandidat = kandidatCatatanSplit(state.openId);
  if (!kandidat.length) {
    toast(tr('Buat minimal dua catatan untuk menggunakan Split-View'));
    return;
  }
  _refId = (targetId && kandidat.some(n => n.id === targetId)) ? targetId : kandidat[0].id;
  if (!_paneEl) {
    _paneEl = document.createElement('aside');
    _paneEl.className = 'sp-pane';
    _paneEl.setAttribute('aria-label', tr('Panel Split-View'));
    document.body.appendChild(_paneEl);
  }
  document.body.classList.add('split-on');
  if (!_hashHook && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    _hashHook = true;
    window.addEventListener('hashchange', () => {
      if (splitViewAktif() && !String(window.location?.hash || '').includes('editor')) tutupSplitView();
    });
  }
  renderPane('');
}

export function toggleSplitView() {
  if (splitViewAktif()) tutupSplitView();
  else bukaSplitView();
}

function renderPane(cari = '') {
  if (!_paneEl) return;
  const list = kandidatCatatanSplit(state.openId, cari);
  const aktif = list.find(n => n.id === _refId) || list[0] || null;
  if (aktif) _refId = aktif.id;

  const opts = list.slice(0, 40).map(n =>
    `<option value="${esc(n.id)}"${aktif && n.id === aktif.id ? ' selected' : ''}>${esc(n.title || tr('Tanpa judul'))}</option>`
  ).join('');

  const isiHtml = aktif
    ? `<div class="sp-doc">
        <h3 class="sp-doc-t">${esc(aktif.title || tr('Tanpa judul'))}</h3>
        <div class="sp-doc-b">${(aktif.blocks || []).map(b => blockToHtml(b)).join('')}</div>
      </div>`
    : `<p class="qry-empty">${esc(tr('Tidak ada catatan yang cocok.'))}</p>`;

  _paneEl.innerHTML = `<div class="sp-hd">
      <strong class="sp-lbl">◫ ${esc(tr('Split-View'))}</strong>
      <div class="sp-acts">
        ${aktif ? `<button type="button" class="chart-tab" data-sp-swap title="${esc(tr('Tukar dengan editor utama'))}">⇄ ${esc(tr('Tukar'))}</button>` : ''}
        ${aktif ? `<button type="button" class="chart-tab" data-sp-cite title="${esc(tr('Sisipkan tautan ke catatan utama'))}">[[ ]]</button>` : ''}
        <button type="button" class="iconbtn" data-sp-close style="width:28px;height:28px" aria-label="${esc(tr('Tutup'))}"><svg class="ico"><use href="#i-x"/></svg></button>
      </div>
    </div>
    <div class="sp-pick">
      <input type="search" class="in sp-q" data-sp-q value="${esc(cari)}" placeholder="${esc(tr('Cari catatan pembanding…'))}">
      <select class="in sp-sel" data-sp-sel aria-label="${esc(tr('Pilih catatan'))}">${opts}</select>
    </div>
    <div class="sp-body">${isiHtml}</div>`;

  /* Nonaktifkan contenteditable di panel baca agar aman sebagai referensi berdampingan */
  _paneEl.querySelectorAll('.sp-doc-b [contenteditable]').forEach(el => el.setAttribute('contenteditable', 'false'));

  _paneEl.onclick = e => {
    if (e.target.closest('[data-sp-close]')) { tutupSplitView(); return; }
    if (e.target.closest('[data-sp-swap]') && aktif) {
      const utamaLama = state.openId;
      openNote(aktif.id);
      _refId = utamaLama;
      setTimeout(() => renderPane(cari), 40);
      return;
    }
    if (e.target.closest('[data-sp-cite]') && aktif) {
      const judul = aktif.title || tr('Tanpa judul');
      const ed = document.getElementById('ed');
      if (ed) {
        const p = document.createElement('div');
        p.className = 'b-p';
        p.setAttribute('contenteditable', 'true');
        p.innerHTML = `<span class="wl" contenteditable="false">[[${esc(judul)}]]</span> `;
        ed.appendChild(p);
        ed.dispatchEvent(new Event('input', { bubbles: true }));
        toast(tr('Tautan disisipkan ke catatan utama'));
      }
    }
  };
  _paneEl.onchange = e => {
    const sel = e.target.closest('[data-sp-sel]');
    if (sel) { _refId = sel.value; renderPane(cari); }
  };
  _paneEl.oninput = e => {
    const inp = e.target.closest('[data-sp-q]');
    if (inp) {
      const pos = inp.selectionStart;
      renderPane(inp.value);
      const baru = _paneEl?.querySelector('[data-sp-q]');
      if (baru) { baru.focus(); try { baru.setSelectionRange(pos, pos); } catch {} }
    }
  };
}
