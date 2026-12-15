/* Studio Piksel Hara — Fase 2 + Fase 8: Panel Multi-Layer Pro
   - Tambah Layer, Group/Folder, Adjustment Layer, Duplikat, Gabung ke Bawah, Susun Ulang, Hapus
   - Kontrol Layer Aktif: 17 Blend Modes, Opacity 0–100%, Alpha Lock, Clipping Mask, Reference Layer, & Live FX Stack
   - Daftar tumpukan atas-ke-bawah dengan thumbnail tajam per layer, ikon grup/adjust, mata, & kunci */

import { esc } from '../core/dom.js?v=20261215152734';
import { t as tr } from '../core/i18n.js?v=20261215152734';
import { BLEND_MODES, MAKS_LAYER, renderThumbLayer } from './mesin.js?v=20261215152734';

const ic = id => `<svg class="px-ico-sm" aria-hidden="true"><use href="#${id}"/></svg>`;

export function renderIsiLayer(proyek) {
  if (!proyek || !Array.isArray(proyek.layer) || !proyek.layer.length) return '';
  const idxAktif = Math.min(proyek.layer.length - 1, Math.max(0, proyek.layerAktif || 0));
  const aktif = proyek.layer[idxAktif];
  const isPixel = aktif.jenis === 'pixel' || !aktif.jenis;
  const isGroup = aktif.jenis === 'group';
  const isAdjust = aktif.jenis === 'adjust';
  const opPct = Math.round((aktif.opacity ?? 1) * 100);
  const bisaTambah = proyek.layer.length < MAKS_LAYER;
  const bisaHapus = proyek.layer.length > 1;
  const bawah = idxAktif > 0 ? proyek.layer[idxAktif - 1] : null;
  const bisaGabung = idxAktif > 0 && isPixel && (!bawah.jenis || bawah.jenis === 'pixel');
  const bisaNaik = idxAktif < proyek.layer.length - 1;
  const bisaTurun = idxAktif > 0;
  const daftarGrup = proyek.layer.filter(l => l.jenis === 'group');
  const grupCollapsed = new Set(daftarGrup.filter(g => g.collapsed).map(g => g.id));

  /* Tampilkan dari paling atas (index terbesar) ke paling bawah (index 0) */
  const baris = [];
  for (let i = proyek.layer.length - 1; i >= 0; i--) {
    const l = proyek.layer[i];
    if (l.groupId && grupCollapsed.has(l.groupId)) continue;
    const on = i === idxAktif;
    const lJenis = l.jenis || 'pixel';
    const thumb = lJenis === 'pixel' ? renderThumbLayer(proyek, l.id) : '';
    const lOp = Math.round((l.opacity ?? 1) * 100);
    const metaParts = [];
    if (lJenis === 'group') metaParts.push(tr('Grup'));
    else if (lJenis === 'adjust') metaParts.push(`Adj · ${l.adjust?.jenis || 'grayscale'}`);
    else if (l.blend && l.blend !== 'normal') metaParts.push(l.blend);
    if (lOp < 100) metaParts.push(`${lOp}%`);
    if (l.alphaLock && lJenis === 'pixel') metaParts.push('α');
    if (l.isReference && lJenis === 'pixel') metaParts.push('Ref');
    if (l.fx && lJenis === 'pixel') metaParts.push('FX');
    if (l.clipping && i > 0) metaParts.push('Clip');

    const thumbHtml = lJenis === 'group'
      ? `<div class="px-lyr-thumb px-lyr-ic">${ic('i-folder')}</div>`
      : lJenis === 'adjust'
        ? `<div class="px-lyr-thumb px-lyr-ic">${ic('i-filter')}</div>`
        : `<div class="px-lyr-thumb">${thumb ? `<img src="${thumb}" alt="">` : ''}</div>`;

    baris.push(`<div class="px-lyr-row${on ? ' on' : ''}${l.tampil ? '' : ' off'}${l.clipping && i > 0 ? ' clip' : ''}${l.groupId ? ' in-grp' : ''}${lJenis === 'group' ? ' is-grp' : ''}" data-px-l-pilih="${i}">
      ${lJenis === 'group' ? `<button type="button" class="px-ib-xs px-grp-tog" data-px-l-collapse="${i}" title="${esc(l.collapsed ? tr('Buka grup') : tr('Lipat grup'))}">${l.collapsed ? '▸' : '▾'}</button>` : ''}
      ${l.clipping && i > 0 ? `<span class="px-lyr-clip-ind" title="${esc(tr('Clipping Mask'))}">↳</span>` : ''}
      ${thumbHtml}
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
      <button type="button" class="px-ib-xs" data-px-l-act="tambah-grup" ${bisaTambah ? '' : 'disabled'} title="${esc(tr('Grup / Folder baru'))}">${ic('i-folder')}</button>
      <button type="button" class="px-ib-xs" data-px-l-act="tambah-adj" ${bisaTambah ? '' : 'disabled'} title="${esc(tr('Adjustment Layer baru'))}">${ic('i-filter')}</button>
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
        ${isPixel ? `<select class="px-sel px-lyr-blend" data-px-l-blend aria-label="${esc(tr('Blend Mode'))}">
          ${BLEND_MODES.map(m => `<option value="${m.id}"${aktif.blend === m.id ? ' selected' : ''}>${esc(m.nama)}</option>`).join('')}
        </select>` : isAdjust ? `<select class="px-sel px-lyr-blend" data-px-l-adj-jenis aria-label="${esc(tr('Jenis Adjustment'))}">
          ${[['grayscale', 'Grayscale'], ['invert', 'Invert'], ['hue', 'Hue Shift'], ['levels', 'Levels Gamma'], ['posterize', 'Posterize']].map(([v, lb]) =>
            `<option value="${v}"${aktif.adjust?.jenis === v ? ' selected' : ''}>${esc(lb)}</option>`).join('')}
        </select>` : `<span class="px-opt-note">${esc(tr('Folder Grup'))}</span>`}
      </div>
      <label class="px-sl-row">
        <span>${esc(tr('Opasitas'))}</span>
        <input type="range" min="0" max="100" value="${opPct}" data-px-l-opacity>
        <b data-px-l-op-val>${opPct}%</b>
      </label>
      ${isAdjust && ['hue', 'levels', 'posterize'].includes(aktif.adjust?.jenis) ? `
        <label class="px-sl-row">
          <span>${aktif.adjust.jenis === 'hue' ? 'Hue' : aktif.adjust.jenis === 'levels' ? 'Gamma' : 'Level'}</span>
          <input type="range" data-px-l-adj-val
            min="${aktif.adjust.jenis === 'hue' ? -180 : aktif.adjust.jenis === 'levels' ? 30 : 2}"
            max="${aktif.adjust.jenis === 'hue' ? 180 : aktif.adjust.jenis === 'levels' ? 250 : 12}"
            value="${aktif.adjust.jenis === 'levels' ? Math.round((aktif.adjust.gamma ?? 1.15) * 100) : Math.round(aktif.adjust.nilai ?? (aktif.adjust.jenis === 'hue' ? 30 : 4))}">
          <b data-px-l-adj-v>${aktif.adjust.jenis === 'levels' ? (aktif.adjust.gamma ?? 1.15).toFixed(2) : Math.round(aktif.adjust.nilai ?? (aktif.adjust.jenis === 'hue' ? 30 : 4))}</b>
        </label>
      ` : ''}
      ${isPixel ? `
        <div class="px-lyr-togs">
          <button type="button" class="px-opt-pill${aktif.alphaLock ? ' on' : ''}" data-px-l-act="alpha-lock" title="${esc(tr('Kunci piksel transparan agar hanya mewarnai siluet yang sudah ada'))}">
            ${ic('i-lock')} ${esc(tr('Alpha Lock'))}
          </button>
          <button type="button" class="px-opt-pill${aktif.clipping && idxAktif > 0 ? ' on' : ''}" data-px-l-act="clipping" ${idxAktif === 0 ? 'disabled' : ''} title="${esc(tr('Klip layer ini ke bentuk layer di bawahnya'))}">
            ${ic('i-clip')} ${esc(tr('Clipping'))}
          </button>
          <button type="button" class="px-opt-pill${aktif.isReference ? ' on' : ''}" data-px-l-act="reference" title="${esc(tr('Jadikan acuan lineart untuk Smart Bucket'))}">
            ${esc(tr('Ref'))}
          </button>
        </div>
        <div class="px-lyr-togs" style="margin-top:4px">
          <button type="button" class="px-opt-pill${aktif.fx?.outline ? ' on' : ''}" data-px-l-fx="outline" title="${esc(tr('Outline live non-destruktif'))}">FX:Out</button>
          <button type="button" class="px-opt-pill${aktif.fx?.shadow ? ' on' : ''}" data-px-l-fx="shadow" title="${esc(tr('Bayangan live non-destruktif'))}">FX:Sh</button>
          <button type="button" class="px-opt-pill${aktif.fx?.glow ? ' on' : ''}" data-px-l-fx="glow" title="${esc(tr('Glow live non-destruktif'))}">FX:Glow</button>
        </div>
        ${aktif.fx ? `
          <div class="px-fx-ctrl">
            ${aktif.fx.outline ? `<label class="px-fx-item"><span>Out</span>
              <input type="color" data-px-l-fx-col="outline" value="${esc(aktif.fx.outline.warna || '#000000')}">
              <button type="button" class="px-opt-pill${aktif.fx.outline.arah === 8 ? ' on' : ''}" data-px-l-fx-arah>${aktif.fx.outline.arah === 8 ? '8×' : '4×'}</button>
            </label>` : ''}
            ${aktif.fx.shadow ? `<label class="px-fx-item"><span>Sh</span>
              <input type="color" data-px-l-fx-col="shadow" value="${esc(aktif.fx.shadow.warna || '#0c0e16')}">
              <input type="number" min="-8" max="8" data-px-l-fx-sh="dx" value="${aktif.fx.shadow.dx ?? 1}" title="dx">
              <input type="number" min="-8" max="8" data-px-l-fx-sh="dy" value="${aktif.fx.shadow.dy ?? 2}" title="dy">
            </label>` : ''}
            ${aktif.fx.glow ? `<label class="px-fx-item"><span>Glow</span>
              <input type="color" data-px-l-fx-col="glow" value="${esc(aktif.fx.glow.warna || '#38bdf8')}">
              <input type="range" min="1" max="4" data-px-l-fx-rad value="${aktif.fx.glow.radius ?? 2}" title="Radius">
            </label>` : ''}
          </div>
        ` : ''}
      ` : ''}
      ${!isGroup && daftarGrup.length ? `
        <div class="px-lyr-row-c" style="margin-top:4px">
          <span class="px-opt-note">${esc(tr('Grup'))}</span>
          <select class="px-sel px-lyr-blend" data-px-l-setgrp aria-label="${esc(tr('Pilih Grup'))}">
            <option value="">—</option>
            ${daftarGrup.map(g => `<option value="${g.id}"${aktif.groupId === g.id ? ' selected' : ''}>${esc(g.nama)}</option>`).join('')}
          </select>
        </div>
      ` : ''}
    </div>

    <div class="px-lyr-list">${baris.join('')}</div>
  `;
}
