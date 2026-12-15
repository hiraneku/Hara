/* Studio Piksel Hara — Panel Timeline Animasi & Cel Matrix (Fase 4)
   100% ikon SVG monokrom, mendukung Linked Cel, Frame Tags, Onion Skinning, & Pemutar Real-Time. */

import { esc } from '../core/dom.js?v=20261215100515';
import { t as tr } from '../core/i18n.js?v=20261215100515';
import {
  MAKS_FRAME, MODE_PUTAR, celBerisiPiksel, statusTautanCel,
} from './animasi.js?v=20261215100515';

const ico = id => `<svg class="px-ico-sm" aria-hidden="true"><use href="#${id}"/></svg>`;

/** Render isi lengkap panel Timeline Matrix (Frame × Layer). */
export function renderIsiTimeline(proyek, opsi, sedangPutar = false) {
  if (!proyek) return '';
  const frames = proyek.frame || [];
  const layers = proyek.layer || [];
  const fAktif = proyek.frameAktif || 0;
  const lAktif = proyek.layerAktif || 0;
  const frameObj = frames[fAktif] || { durasi: 120 };
  const durasi = frameObj.durasi || 120;
  const fpsEst = Math.max(1, Math.round(1000 / durasi));
  const stLink = statusTautanCel(proyek, lAktif, fAktif);
  const bisaLink = !stLink.tertaut && fAktif > 0;
  const tags = Array.isArray(proyek.tags) ? proyek.tags : [];

  /* Strip Frame Tags (jika ada) */
  const tagsHtml = tags.length ? `
    <div class="px-tl-tags">
      <button type="button" class="px-tl-tag${!opsi.tagAktifId ? ' on' : ''}" data-px-tl-tag="">${esc(tr('Semua'))}</button>
      ${tags.map(tg => `<button type="button" class="px-tl-tag${opsi.tagAktifId === tg.id ? ' on' : ''}" data-px-tl-tag="${esc(tg.id)}" style="--tag-c:${esc(tg.warna)}">
        <span class="px-tl-tag-dot"></span>${esc(tg.nama)} <em>${tg.dari + 1}–${tg.ke + 1}</em>
      </button>`).join('')}
    </div>` : '';

  /* Header nomor frame */
  const headCols = frames.map((f, fi) => `
    <button type="button" class="px-tl-fh${fi === fAktif ? ' on' : ''}" data-px-tl-f="${fi}" title="${esc(tr('Frame'))} ${fi + 1} (${f.durasi || 120}ms)">
      <b>${fi + 1}</b><span>${f.durasi || 120}ms</span>
    </button>`).join('');

  /* Baris Cel Matrix (Layer dari atas ke bawah) */
  const rows = [];
  for (let li = layers.length - 1; li >= 0; li--) {
    const l = layers[li];
    const cells = frames.map((f, fi) => {
      const isi = celBerisiPiksel(proyek, l.id, f.id);
      const lnk = statusTautanCel(proyek, li, fi);
      const aktif = li === lAktif && fi === fAktif;
      const cls = [
        'px-tl-cel',
        aktif ? 'on' : '',
        fi === fAktif ? 'col-on' : '',
        lnk.tertaut ? 'linked' : '',
        lnk.induk ? 'link-src' : '',
      ].filter(Boolean).join(' ');
      return `<button type="button" class="${cls}" data-px-tl-cel="${li}:${fi}" title="${esc(l.nama)} · F${fi + 1}${lnk.tertaut ? ' (Linked)' : ''}">
        <span class="px-cel-dot${isi ? ' isi' : ''}${lnk.tertaut || lnk.induk ? ' lnk' : ''}"></span>
      </button>`;
    }).join('');

    rows.push(`<div class="px-tl-row${li === lAktif ? ' on' : ''}">
      <button type="button" class="px-tl-ln" data-px-l-pilih="${li}" title="${esc(l.nama)}">${esc(l.nama)}</button>
      <div class="px-tl-cels">${cells}</div>
    </div>`);
  }

  return `
    <div class="px-tl-bar">
      <button type="button" class="px-ib-xs${sedangPutar ? ' pri' : ''}" data-px-tl-act="play" title="${esc(tr(sedangPutar ? 'Jeda Animasi' : 'Putar Animasi'))}">
        ${ico(sedangPutar ? 'i-pause' : 'i-play')}
      </button>
      <button type="button" class="px-ib-xs" data-px-tl-act="prev" ${frames.length <= 1 ? 'disabled' : ''} title="${esc(tr('Frame sebelumnya'))} (,)">${ico('i-back')}</button>
      <button type="button" class="px-ib-xs" data-px-tl-act="next" ${frames.length <= 1 ? 'disabled' : ''} title="${esc(tr('Frame berikutnya'))} (.)">${ico('i-fwd')}</button>

      <select class="px-sel px-tl-mode" data-px-tl-mode aria-label="${esc(tr('Mode putar'))}">
        ${MODE_PUTAR.map(m => `<option value="${m.id}"${opsi.modePutar === m.id ? ' selected' : ''}>${esc(tr(m.label))}</option>`).join('')}
      </select>

      <select class="px-sel px-tl-spd" data-px-tl-spd aria-label="${esc(tr('Kecepatan putar'))}" title="${esc(tr('Kecepatan putar animasi'))}">
        ${[0.25, 0.5, 1, 1.5, 2].map(v => `<option value="${v}"${Number(opsi.kecepatanPutar || 1) === v ? ' selected' : ''}>${v}×</option>`).join('')}
      </select>

      <label class="px-tl-dur" title="${esc(tr('Durasi frame aktif (ms)'))}">
        <input type="number" data-px-tl-dur min="20" max="5000" step="10" value="${durasi}">
        <span>ms · ${fpsEst}fps</span>
      </label>

      <div class="px-sp"></div>

      <button type="button" class="px-ib-xs pri" data-px-tl-act="tambah" ${frames.length >= MAKS_FRAME ? 'disabled' : ''} title="${esc(tr('Frame baru'))}">${ico('i-plus')}</button>
      <button type="button" class="px-ib-xs" data-px-tl-act="duplikat" ${frames.length >= MAKS_FRAME ? 'disabled' : ''} title="${esc(tr('Duplikat frame'))}">${ico('i-copy')}</button>
      <button type="button" class="px-ib-xs${stLink.tertaut ? ' pri' : ''}" data-px-tl-act="${stLink.tertaut ? 'unlink' : 'link'}" ${(!stLink.tertaut && !bisaLink) ? 'disabled' : ''} title="${esc(tr(stLink.tertaut ? 'Lepas tautan cel (Unlink)' : 'Tautkan cel ke frame sebelumnya (Linked Cel)'))}">
        ${ico('i-link')}
      </button>
      <button type="button" class="px-ib-xs danger" data-px-tl-act="hapus" ${frames.length <= 1 ? 'disabled' : ''} title="${esc(tr('Hapus frame'))}">${ico('i-trash')}</button>

      <button type="button" class="px-opt-pill${opsi.onionAktif ? ' on' : ''}" data-px-toggle="onionAktif" title="${esc(tr('Onion Skinning (bayangan frame sebelum/sesudah)'))}">
        ${ico('i-eye')} ${esc(tr('Onion'))}
      </button>
      <button type="button" class="px-opt-pill" data-px-modal="tween" title="${esc(tr('Tween / In-Between & Motion Trail otomatis'))}">
        ${ico('i-sparkle')} ${esc(tr('Tween'))}
      </button>
      <button type="button" class="px-ib-xs" data-px-modal="animasi" title="${esc(tr('Pengaturan Onion Skin & Frame Tags'))}">${ico('i-tag')}</button>
      <button type="button" class="px-ib-xs" data-px-toggle-tl title="${esc(tr('Tutup timeline'))}">${ico('i-x')}</button>
    </div>

    ${tagsHtml}

    <div class="px-tl-matrix">
      <div class="px-tl-row head">
        <div class="px-tl-ln head">${esc(tr('Layer'))} (${frames.length}F)</div>
        <div class="px-tl-cels">${headCols}</div>
      </div>
      ${rows.join('')}
    </div>
  `;
}
