/* C3.25 · Diff Kata & Time-Travel Slider Riwayat Versi + Pulihkan 1 Blok Selektif:
   - Time-Travel Slider untuk menggeser antar snapshot riwayat versi secara instan.
   - Word-level diff (sorotan hijau <ins> untuk ditambah, merah <del> untuk dihapus).
   - Pulihkan 1 blok tertentu secara selektif ke catatan aktif tanpa menimpa blok lain. */

import { state, save } from '../core/store.js?v=20261213092449';
import { esc, stamp } from '../core/dom.js?v=20261213092449';
import { flush } from '../core/autosave.js?v=20261213092449';
import { toast } from '../core/toast.js?v=20261213092449';
import { t as tr } from '../core/i18n.js?v=20261213092449';
import { ambilVersiCatatan, pulihkanVersiCatatan } from './ruang.js?v=20261213092449';
import { makeBlock, touch, plainText } from './note-model.js?v=20261213092449';
import { openNote } from './model.js?v=20261213092449';
import { openPop, closeAll } from './menus/pop.js?v=20261213092449';

const blockToPlain = b => plainText({ title: '', blocks: b ? [b] : [] });

/** Diff tingkat kata (LCS) antara teks lama dan teks sekarang. */
export function diffKata(teksLama, teksBaru) {
  const a = String(teksLama || '').trim().split(/\s+/).filter(Boolean);
  const b = String(teksBaru || '').trim().split(/\s+/).filter(Boolean);
  const m = a.length, n = b.length;
  if (m * n > 120_000) {
    return [...a.map(w => ({ op: '-', w })), ...b.map(w => ({ op: '+', w }))];
  }
  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out = [];
  let i = 0, j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) { out.push({ op: ' ', w: a[i++] }); j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) out.push({ op: '-', w: a[i++] });
    else out.push({ op: '+', w: b[j++] });
  }
  while (i < m) out.push({ op: '-', w: a[i++] });
  while (j < n) out.push({ op: '+', w: b[j++] });
  return out;
}

export function renderDiffKataHtml(teksLama, teksBaru) {
  const ops = diffKata(teksLama, teksBaru);
  return ops.map(x => {
    if (x.op === '+') return `<ins class="tt-ins">${esc(x.w)}</ins>`;
    if (x.op === '-') return `<del class="tt-del">${esc(x.w)}</del>`;
    return esc(x.w);
  }).join(' ');
}

/** Pulihkan 1 blok dari versi lama ke catatan aktif (ganti blok ber-id sama atau tambahkan). */
export function pulihkanSatuBlok(note, blokSumber) {
  if (!note || !blokSumber) return false;
  if (!Array.isArray(note.blocks)) note.blocks = [];
  const salinan = makeBlock({
    type: blokSumber.type,
    content: blokSumber.content || '',
    meta: blokSumber.meta ? JSON.parse(JSON.stringify(blokSumber.meta)) : {},
  });
  const idx = blokSumber.id ? note.blocks.findIndex(b => b.id === blokSumber.id) : -1;
  if (idx >= 0) {
    salinan.id = blokSumber.id;
    note.blocks[idx] = salinan;
  } else {
    note.blocks.push(salinan);
  }
  touch(note);
  save();
  return true;
}

export async function bukaTimeTravelVersi() {
  flush();
  const n = (state.notes || []).find(x => x.id === state.openId);
  if (!n) { toast(tr('Buka catatan dulu')); return; }
  const versi = await ambilVersiCatatan(n.id);

  if (!versi.length) {
    openPop(`<div class="rn-modal-box" style="max-width:460px">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
        <h3 class="rn-modal-title" style="margin:0"><svg class="ico-sm" aria-hidden="true"><use href="#i-history"/></svg> ${esc(tr('Time-Travel Riwayat Versi'))}</h3>
        <button type="button" class="iconbtn" data-pop-close style="width:28px;height:28px"><svg class="ico"><use href="#i-x"/></svg></button>
      </div>
      <p style="font-size:12.5px;color:var(--muted)">${esc(tr('Belum ada versi tersimpan untuk catatan ini. Versi direkam otomatis saat kamu menyunting.'))}</p>
    </div>`);
    return;
  }

  let idx = 0;

  const render = () => {
    const v = versi[idx] || versi[0];
    const blokV = Array.isArray(v.blocks) ? v.blocks : [];
    const blokSekarang = Array.isArray(n.blocks) ? n.blocks : [];
    const teksV = blokV.map(blockToPlain).filter(Boolean).join(' ');
    const teksNow = blokSekarang.map(blockToPlain).filter(Boolean).join(' ');

    const daftarBlok = blokV.map((b, bi) => {
      const t = blockToPlain(b).trim() || `[${b.type}]`;
      return `<div class="tt-blk">
        <span class="tt-blk-t">${esc(t.slice(0, 140))}</span>
        <button type="button" class="chart-tab" data-tt-pick="${bi}">${esc(tr('Pulihkan blok'))}</button>
      </div>`;
    }).join('');

    openPop(`<div class="rn-modal-box" style="max-width:560px;max-height:84vh;overflow:auto">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
        <h3 class="rn-modal-title" style="margin:0"><svg class="ico-sm" aria-hidden="true"><use href="#i-history"/></svg> ${esc(tr('Time-Travel Riwayat Versi'))}</h3>
        <button type="button" class="iconbtn" data-pop-close style="width:28px;height:28px"><svg class="ico"><use href="#i-x"/></svg></button>
      </div>
      <div class="tt-slider-box">
        <div class="rl-prog-top">
          <span>${esc(tr('Versi'))} ${idx + 1} / ${versi.length}</span>
          <b>${esc(stamp(v.at))}</b>
        </div>
        <input type="range" class="pg-range" id="tt-range" min="0" max="${Math.max(0, versi.length - 1)}" value="${idx}" aria-label="${esc(tr('Geser versi'))}">
      </div>
      <div class="tt-sec">
        <div class="tt-sub">${esc(tr('Perbedaan kata (Versi ini → Sekarang)'))}</div>
        <div class="tt-diff">${renderDiffKataHtml(teksV, teksNow) || esc(tr('Kosong'))}</div>
      </div>
      <div class="tt-sec">
        <div class="tt-sub">${esc(tr('Pulihkan 1 blok secara selektif'))}</div>
        <div class="tt-blks">${daftarBlok}</div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px">
        <button type="button" class="btn btn-pri" data-tt-full="${idx}">${esc(tr('Pulihkan seluruh versi ini'))}</button>
      </div>
    </div>`);

    const pop = document.getElementById('pop');
    if (!pop) return;
    pop.oninput = e => {
      if (e.target.id === 'tt-range') { idx = Number(e.target.value) || 0; render(); }
    };
    pop.onclick = async e => {
      const pick = e.target.closest('[data-tt-pick]');
      if (pick) {
        const b = blokV[Number(pick.dataset.ttPick)];
        if (b && pulihkanSatuBlok(n, b)) {
          openNote(n.id);
          toast(tr('1 blok berhasil dipulihkan'));
        }
        return;
      }
      const full = e.target.closest('[data-tt-full]');
      if (full) {
        const ok = await pulihkanVersiCatatan(n.id, Number(full.dataset.ttFull));
        closeAll();
        if (ok) { openNote(n.id); toast(tr('Versi catatan dipulihkan')); }
      }
    };
  };

  render();
}
