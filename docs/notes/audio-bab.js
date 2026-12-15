/* C3.32 · Audio Bookmark, Bab Rekaman & Pencarian dalam Suara:
   - Mencari kata kunci di seluruh transkrip & penanda bab blok `audio` di semua catatan terbuka.
   - Menghormati privasi catatan terkunci (terlihat(n)).
   - Klik hasil langsung membuka catatan & melompat ke detik audio yang tepat. */

import { state } from '../core/store.js?v=20261215074956';
import { esc } from '../core/dom.js?v=20261215074956';
import { t as tr } from '../core/i18n.js?v=20261215074956';
import { terlihat } from './kunci.js?v=20261215074956';
import { openNote } from './model.js?v=20261215074956';
import { openPop, closeAll } from './menus/pop.js?v=20261215074956';

export function formatDetikBab(detik) {
  const s = Math.max(0, Math.floor(Number(detik) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
    : `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

/** Gabungkan `marks` (bookmark) & `transcript` sebuah blok audio menjadi daftar bab kronologis. */
export function ekstrakBabRekaman(meta = {}) {
  const out = [];
  for (const m of (Array.isArray(meta.marks) ? meta.marks : [])) {
    if (!m) continue;
    out.push({
      jenis: 'bab',
      detik: Math.max(0, Number(m.t ?? m.time ?? m.detik ?? 0)),
      teks: String(m.label || m.text || m.teks || '').trim() || tr('Penanda'),
    });
  }
  for (const trk of (Array.isArray(meta.transcript) ? meta.transcript : [])) {
    if (!trk) continue;
    const teks = String(trk.text || trk.teks || '').trim();
    if (!teks) continue;
    out.push({
      jenis: 'transkrip',
      detik: Math.max(0, Number(trk.t ?? trk.start ?? trk.detik ?? 0)),
      teks,
    });
  }
  out.sort((a, b) => a.detik - b.detik);
  return out;
}

/**
 * Cari kata kunci di seluruh memo suara (bookmark bab + segmen transkrip) pada seluruh vault.
 * Jika `query` kosong, mengembalikan seluruh bab & segmen transkrip (maks 60).
 */
export function cariDalamSuara(query, notes = state.notes) {
  const q = String(query || '').trim().toLowerCase();
  const hasil = [];
  for (const n of (Array.isArray(notes) ? notes : [])) {
    if (!n || n.deletedAt || n.archived || !terlihat(n)) continue;
    for (const b of (n.blocks || [])) {
      if (!b || b.type !== 'audio') continue;
      const judulAudio = String(b.meta?.title || tr('Memo suara')).trim();
      const babList = ekstrakBabRekaman(b.meta);
      for (const item of babList) {
        if (q && !item.teks.toLowerCase().includes(q) && !judulAudio.toLowerCase().includes(q)) continue;
        hasil.push({
          noteId: n.id,
          judulCatatan: n.title || tr('Tanpa judul'),
          blockId: b.id || '',
          judulAudio,
          jenis: item.jenis,
          detik: item.detik,
          teks: item.teks,
        });
      }
    }
  }
  return hasil.slice(0, 60);
}

/** Buka catatan & lompat pemutar blok audio langsung ke detik yang dipilih. */
export function lompatKeDetikAudio(noteId, blockId, detik) {
  openNote(noteId);
  setTimeout(() => {
    const blok = blockId
      ? document.querySelector(`.b-audio[data-bid="${CSS.escape(blockId)}"]`)
      : document.querySelector('.b-audio');
    if (!blok) return;
    blok.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    const audio = blok.querySelector('audio');
    if (audio) {
      try {
        audio.currentTime = Math.max(0, Number(detik) || 0);
        audio.play?.().catch(() => {});
      } catch {}
    }
  }, 140);
}

export function bukaPencarianSuara(kueriAwal = '') {
  let q = kueriAwal;

  const render = () => {
    const daftar = cariDalamSuara(q);
    const rows = daftar.map((it, i) => `<button type="button" class="qry-item" data-ab-go="${i}">
      <span class="qry-ico"><svg class="ico-sm" aria-hidden="true"><use href="#${it.jenis === 'bab' ? 'i-bookmark' : 'i-mic'}"/></svg></span>
      <span class="qry-main">
        <span class="qry-t">${esc(it.teks)}</span>
        <span class="qry-s">${esc(it.judulCatatan)} · ${esc(it.judulAudio)} · <b>${formatDetikBab(it.detik)}</b></span>
      </span>
    </button>`).join('');

    openPop(`<div class="rn-modal-box" style="max-width:540px;max-height:82vh;overflow:auto">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
        <h3 class="rn-modal-title" style="margin:0"><svg class="ico-sm" aria-hidden="true"><use href="#i-mic"/></svg> ${esc(tr('Pencarian dalam Suara & Bab'))}</h3>
        <button type="button" class="iconbtn" data-pop-close style="width:28px;height:28px"><svg class="ico"><use href="#i-x"/></svg></button>
      </div>
      <input type="search" class="in" id="ab-q" value="${esc(q)}" placeholder="${esc(tr('Cari kata di transkrip atau penanda bab audio…'))}" style="margin:8px 0">
      <div class="qry-list">
        ${rows || `<p class="qry-empty">${esc(tr('Belum ada penanda bab atau transkrip memo suara yang cocok.'))}</p>`}
      </div>
    </div>`);

    const pop = document.getElementById('pop');
    if (!pop) return;
    const inp = document.getElementById('ab-q');
    if (inp) {
      inp.oninput = () => {
        q = inp.value;
        const pos = inp.selectionStart;
        render();
        const baru = document.getElementById('ab-q');
        if (baru) { baru.focus(); try { baru.setSelectionRange(pos, pos); } catch {} }
      };
    }
    pop.onclick = e => {
      const btn = e.target.closest('[data-ab-go]');
      if (!btn) return;
      const it = daftar[Number(btn.dataset.abGo)];
      if (!it) return;
      closeAll();
      lompatKeDetikAudio(it.noteId, it.blockId, it.detik);
    };
  };

  render();
}
