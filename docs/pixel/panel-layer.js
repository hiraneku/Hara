/* Studio Piksel Hara — Fase 2: Panel Multi-Layer Pro
   - Tambah, Duplikat, Gabung ke Bawah (Merge Down), Susun Ulang (Naik/Turun), Hapus
   - Kontrol Layer Aktif: 7 Blend Modes, Opacity 0–100%, Alpha Lock, & Clipping Mask
   - Daftar tumpukan atas-ke-bawah dengan thumbnail tajam per layer, mata, & kunci */

import { esc } from '../core/dom.js?v=20261215051021';
import { t as tr } from '../core/i18n.js?v=20261215051021';
import { BLEND_MODES, MAKS_LAYER, renderThumbLayer } from './mesin.js?v=20261215051021';

const ic = id => `<svg class="px-ico-sm" aria-hidden="true"><use href="#${id}"/></svg>`;

export function renderIsiLayer(proyek) {
  if (!proyek || !Array.isArray(proyek.layer) || !proyek.layer.length) return '';
  const idxAktif = Math.min(proyek.layer.length - 1, Math.max(0, proyek.layerAktif || 0));
  const aktif = proyek.layer[idxAktif];
  const opPct = Math.round((aktif.opacity ?? 1) * 100);
  const bisaTambah = proyek.layer.length < MAKS_LAYER;
  const bisaHapus = proyek.layer.length > 1;
  const bisaGabung = idxAktif > 0;
  const bisaNaik = idxAktif < proyek.layer.length - 1;
  const bisaTurun = idxAktif > 0;

  /* Tampilkan dari paling atas (index terbesar) ke paling bawah (index 0) */
  const baris = [];
  for (let i = proyek.layer.length - 1; i >= 0; i--) {
    const l = proyek.layer[i];
    const on = i === idxAktif;
    const thumb = renderThumbLayer(proyek, l.id);
    const lOp = Math.round((l.opacity ?? 1) * 100);
    const metaParts = [];
    if (l.blend && l.blend !== 'normal') metaParts.push(l.blend);
    if (lOp < 100) metaParts.push(`${lOp}%`);
    if (l.alphaLock) metaParts.push('α');
    if (l.clipping && i > 0) metaParts.push('Clip');

    baris.push(`<div class="px-lyr-row${on ? ' on' : ''}${l.tampil ? '' : ' off'}${l.clipping && i > 0 ? ' clip' : ''}" data-px-l-pilih="${i}">
      ${l.clipping && i > 0 ? `<span class="px-lyr-clip-ind" title="${esc(tr('Clipping Mask'))}">↳</span>` : ''}
      <div class="px-lyr-thumb">${thumb ? `<img src="${thumb}" alt="">` : ''}</div>
      <div class="px-lyr-info">
        <div class="px-lyr-name">${esc(l.nama)}</div>
        <div class="px-lyr-meta">${metaParts.length ? esc(metaParts.join(' · ')) : esc(tr('Normal · 100%'))}</div>
      </div>
      <div class="px-lyr-btns">
        <button type="button" class="px-ib-xs${l.tampil ? '' : ' muted'}" data-px-l-tampil="${i}" title="${esc(l.tampil ? tr('Sembunyikan layer') : tr('Tampilkan layer'))}">${ic(l.tampil ? 'i-eye' : 'i-eye-off')}</button>
        <button type="button" class="px-ib-xs${l.kunci ? ' warn' : ''}" data-px-l-kunci="${i}" title="${esc(l.kunci ? tr('Buka kunci layer') : tr('Kunci layer'))}">${ic(l.kunci ? 'i-lock' : 'i-unlock')}</button>
      </div>
    </div>`);
  }

  return `
    <div class="px-lyr-bar">
      <button type="button" class="px-ib-xs pri" data-px-l-act="tambah" ${bisaTambah ? '' : 'disabled'} title="${esc(tr('Layer baru'))}">${ic('i-plus')}</button>
      <button type="button" class="px-ib-xs" data-px-l-act="duplikat" ${bisaTambah ? '' : 'disabled'} title="${esc(tr('Duplikat layer'))}">${ic('i-copy')}</button>
      <button type="button" class="px-ib-xs" data-px-l-act="gabung" ${bisaGabung ? '' : 'disabled'} title="${esc(tr('Gabung ke bawah (Merge Down)'))}">${ic('i-down')}</button>
      <button type="button" class="px-ib-xs" data-px-l-act="naik" ${bisaNaik ? '' : 'disabled'} title="${esc(tr('Geser layer ke atas'))}">${ic('i-up')}</button>
      <button type="button" class="px-ib-xs" data-px-l-act="turun" ${bisaTurun ? '' : 'disabled'} title="${esc(tr('Geser layer ke bawah'))}">${ic('i-chev')}</button>
      <div class="px-sp"></div>
      <button type="button" class="px-ib-xs danger" data-px-l-act="hapus" ${bisaHapus ? '' : 'disabled'} title="${esc(tr('Hapus layer'))}">${ic('i-trash')}</button>
    </div>

    <div class="px-lyr-ctrl">
      <div class="px-lyr-row-c">
        <input type="text" class="px-lyr-name-in" data-px-l-rename value="${esc(aktif.nama)}" maxlength="32" aria-label="${esc(tr('Nama layer'))}">
        <select class="px-sel px-lyr-blend" data-px-l-blend aria-label="${esc(tr('Blend Mode'))}">
          ${BLEND_MODES.map(m => `<option value="${m.id}"${aktif.blend === m.id ? ' selected' : ''}>${esc(m.nama)}</option>`).join('')}
        </select>
      </div>
      <label class="px-sl-row">
        <span>${esc(tr('Opasitas'))}</span>
        <input type="range" min="0" max="100" value="${opPct}" data-px-l-opacity>
        <b data-px-l-op-val>${opPct}%</b>
      </label>
      <div class="px-lyr-togs">
        <button type="button" class="px-opt-pill${aktif.alphaLock ? ' on' : ''}" data-px-l-act="alpha-lock" title="${esc(tr('Kunci piksel transparan agar hanya mewarnai siluet yang sudah ada'))}">
          ${ic('i-lock')} ${esc(tr('Alpha Lock'))}
        </button>
        <button type="button" class="px-opt-pill${aktif.clipping && idxAktif > 0 ? ' on' : ''}" data-px-l-act="clipping" ${idxAktif === 0 ? 'disabled' : ''} title="${esc(tr('Klip layer ini ke bentuk layer di bawahnya'))}">
          ${ic('i-clip')} ${esc(tr('Clipping'))}
        </button>
      </div>
    </div>

    <div class="px-lyr-list">${baris.join('')}</div>
  `;
}
