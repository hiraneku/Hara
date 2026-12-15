/* Studio Piksel Hara — UI Modal & Menu Cepat Fase 6 (P6.1–P6.5):
   - P6.1 Modal Teks Piksel Tajam (3 font bitmap, skala, outline, shadow, pratinjau live)
   - P6.2 Modal Tilemap & Tileset (8/16/32px, ekstrak tileset, palet thumbnail, ekspor PNG + Tiled JSON)
   - P6.3 Modal Palette Remap & Indexed Color (Swap manual, Remap palet/suasana, Quantize, Ekstrak palet)
   - P6.4 Modal Animasi Lanjutan (Tween / In-Between + 5 Easing + Motion Trail / Afterimage)
   - P6.5 Menu Cepat Ujung Jempol (Quick Thumb / Radial Menu untuk HP & Shortcut Tab) */

import { esc } from '../core/dom.js?v=20261215101522';
import { t as tr } from '../core/i18n.js?v=20261215101522';
import { FONT_PIKSEL } from './teks-piksel.js?v=20261215101522';
import { daftarFontKustom } from './pro-pipeline.js?v=20261215101522';
import { UKURAN_TILE, tileKeDataUrl } from './tilemap.js?v=20261215101522';
import { PRESET_SUASANA_PALET, ekstrakPaletDariProyek } from './palet-remap.js?v=20261215101522';
import { KURVA_EASING } from './animasi-lanjut.js?v=20261215101522';
import { PALET_KURASI, u32KeHex } from './warna.js?v=20261215101522';

const ico = id => `<svg class="px-ico-sm" aria-hidden="true"><use href="#${id}"/></svg>`;

/* ══════════════ P6.1: MODAL TEKS PIKSEL ══════════════ */
export function renderModalTeks(stTeks, warnaPrimerHex) {
  return `<div class="px-modal-bg" data-px-modal-tutup>
    <div class="px-modal px-modal-lg" role="dialog" aria-modal="true" aria-label="${esc(tr('Teks Piksel'))}">
      <div class="px-modal-h">
        <h3>${esc(tr('Teks Piksel Tajam'))}</h3>
        <button type="button" class="px-ib-xs" data-px-modal-tutup>${ico('i-x')}</button>
      </div>

      <div class="px-f">
        <label for="px-txt-in">${esc(tr('Teks (mendukung banyak baris)'))}</label>
        <textarea id="px-txt-in" class="px-in px-txt-area" rows="2" placeholder="HARA PIXEL">${esc(stTeks.teks)}</textarea>
      </div>

      <div class="px-txt-prev-box">
        <canvas id="px-txt-prev" width="240" height="72"></canvas>
      </div>

      <div class="px-row-2">
        <div class="px-f">
          <label for="px-txt-font">${esc(tr('Font Bitmap'))}</label>
          <select id="px-txt-font" class="px-in">
            ${[...FONT_PIKSEL, ...daftarFontKustom()].map(f => `<option value="${esc(f.id)}"${stTeks.font === f.id ? ' selected' : ''}>${esc(f.nama)}</option>`).join('')}
          </select>
        </div>
        <div class="px-f">
          <label>${esc(tr('Perataan'))}</label>
          <div class="px-seg">
            ${[['kiri', 'Kiri'], ['tengah', 'Tengah'], ['kanan', 'Kanan']].map(([v, l]) =>
              `<button type="button" class="${stTeks.rata === v ? 'on' : ''}" data-px-txt-rata="${v}">${esc(tr(l))}</button>`
            ).join('')}
          </div>
        </div>
      </div>

      <div class="px-f">
        <label class="px-sl-row"><span>${esc(tr('Skala'))}</span><input type="range" id="px-txt-skala" min="1" max="4" value="${stTeks.skala}"><b id="px-txt-skala-v">${stTeks.skala}×</b></label>
        <label class="px-sl-row"><span>${esc(tr('Jarak Huruf'))}</span><input type="range" id="px-txt-sp" min="0" max="4" value="${stTeks.jarakHuruf}"><b id="px-txt-sp-v">${stTeks.jarakHuruf}px</b></label>
        <label class="px-sl-row"><span>${esc(tr('Jarak Baris'))}</span><input type="range" id="px-txt-lh" min="1" max="6" value="${stTeks.jarakBaris}"><b id="px-txt-lh-v">${stTeks.jarakBaris}px</b></label>
      </div>

      <div class="px-row-2">
        <label class="px-chk-row">
          <input type="checkbox" id="px-txt-out"${stTeks.outline ? ' checked' : ''}>
          <span>${esc(tr('Auto-Outline 1px'))}</span>
          <input type="color" id="px-txt-out-c" value="${esc(stTeks.outlineHex)}" title="${esc(tr('Warna outline'))}">
        </label>
        <label class="px-chk-row">
          <input type="checkbox" id="px-txt-sh"${stTeks.bayangan ? ' checked' : ''}>
          <span>${esc(tr('Drop Shadow 1px'))}</span>
        </label>
      </div>

      <p class="px-hint">${esc(tr('Warna teks mengikuti warna Primer'))} (<b style="color:${esc(warnaPrimerHex)}">${esc(warnaPrimerHex)}</b>). ${esc(tr('Setelah ditempel, teks bisa langsung digeser bebas di kanvas!'))}</p>

      <div class="px-modal-foot">
        <button type="button" class="px-btn-sec" data-px-modal-tutup>${esc(tr('Batal'))}</button>
        <button type="button" class="px-btn-pri" data-px-txt-ok>${ico('i-check2')} ${esc(tr('Tempel ke Kanvas'))}</button>
      </div>
    </div>
  </div>`;
}

/* ══════════════ P6.2: MODAL TILEMAP & TILESET ══════════════ */
export function renderModalTilemap(proyek, opsi, stTile) {
  const s = opsi.tileUkuran || 16;
  const cols = Math.max(1, Math.floor(proyek.lebar / s));
  const rows = Math.max(1, Math.floor(proyek.tinggi / s));
  const tiles = stTile.tiles || [];

  return `<div class="px-modal-bg" data-px-modal-tutup>
    <div class="px-modal px-modal-lg" role="dialog" aria-modal="true" aria-label="${esc(tr('Tilemap & Tileset'))}">
      <div class="px-modal-h">
        <h3>${esc(tr('Tilemap & Tileset'))}</h3>
        <button type="button" class="px-ib-xs" data-px-modal-tutup>${ico('i-x')}</button>
      </div>

      <div class="px-row-2">
        <div class="px-f">
          <label>${esc(tr('Ukuran Tile'))}</label>
          <div class="px-seg">
            ${UKURAN_TILE.map(u => `<button type="button" class="${s === u ? 'on' : ''}" data-px-tm-uk="${u}">${u}×${u}</button>`).join('')}
          </div>
        </div>
        <div class="px-f">
          <label>${esc(tr('Grid Kanvas'))}</label>
          <div class="px-tm-meta">${cols} × ${rows} ${esc(tr('sel'))} · ${tiles.length} ${esc(tr('tile unik'))}</div>
        </div>
      </div>

      <div class="px-tr-grid">
        <button type="button" class="px-btn-pri" data-px-tm-ekstrak>${ico('i-sparkle')} ${esc(tr('Ekstrak Tileset dari Kanvas'))}</button>
        <button type="button" class="px-btn-sec" data-px-tm-pakai-alat>${ico('i-grid-canvas')} ${esc(tr('Mulai Stempel Tile'))}</button>
      </div>

      <div class="px-f">
        <label>${esc(tr('Palet Tileset'))} (${tiles.length})</label>
        <div class="px-tm-grid">
          ${tiles.length ? tiles.map((tl, i) => {
            const url = tl.url || (tl.url = tileKeDataUrl(tl.data, s));
            return `<button type="button" class="px-tm-item${stTile.pilihIdx === i ? ' on' : ''}" data-px-tm-pilih="${i}" title="Tile #${i + 1}">
              <img src="${url}" alt="Tile ${i + 1}">
              <span>#${i + 1}</span>
            </button>`;
          }).join('') : `<p class="px-hint">${esc(tr('Belum ada tile. Gambar di kanvas lalu ketuk Ekstrak Tileset dari Kanvas.'))}</p>`}
        </div>
      </div>

      <div class="px-f">
        <label>${esc(tr('Transformasi Stempel Tile'))}</label>
        <div class="px-tr-grid">
          <button type="button" class="px-opt-pill${opsi.tileFlipH ? ' on' : ''}" data-px-toggle="tileFlipH">${esc(tr('Balik H'))}</button>
          <button type="button" class="px-opt-pill${opsi.tileFlipV ? ' on' : ''}" data-px-toggle="tileFlipV">${esc(tr('Balik V'))}</button>
          <button type="button" class="px-opt-pill" data-px-tm-rot>${esc(tr('Putar'))} ${opsi.tileRot || 0}°</button>
          <button type="button" class="px-opt-pill${opsi.tileHapusMode ? ' on' : ''}" data-px-toggle="tileHapusMode">${esc(tr('Mode Hapus Sel'))}</button>
        </div>
      </div>

      <div class="px-eco-bar">
        <span>${esc(tr('Ekspor Tilemap (Tiled / Godot / Phaser)'))}</span>
        <div class="px-tr-grid">
          <button type="button" class="px-btn-sec" data-px-tm-exp-png>${ico('i-dl')} ${esc(tr('Unduh Tileset PNG'))}</button>
          <button type="button" class="px-btn-sec" data-px-tm-exp-json>${ico('i-dl')} ${esc(tr('Unduh Tilemap JSON'))}</button>
        </div>
      </div>
    </div>
  </div>`;
}

/* ══════════════ P6.3: MODAL PALETTE REMAP & INDEXED COLOR ══════════════ */
export function renderModalRemap(proyek, stRemap) {
  const cak = stRemap.cakupan || 'semua';
  const warnaKanvas = ekstrakPaletDariProyek(proyek, { cakupan: cak, maks: 32 });
  const tab = stRemap.tab || 'swap';

  return `<div class="px-modal-bg" data-px-modal-tutup>
    <div class="px-modal px-modal-lg" role="dialog" aria-modal="true" aria-label="${esc(tr('Palette Remap & Indexed Color'))}">
      <div class="px-modal-h">
        <h3>${esc(tr('Palette Remap & Indexed'))}</h3>
        <button type="button" class="px-ib-xs" data-px-modal-tutup>${ico('i-x')}</button>
      </div>

      <div class="px-f">
        <label>${esc(tr('Cakupan Perubahan'))}</label>
        <div class="px-seg">
          ${[['cel', 'Cel Aktif'], ['layer', 'Layer Aktif'], ['semua', 'Semua Frame']].map(([v, l]) =>
            `<button type="button" class="${cak === v ? 'on' : ''}" data-px-rm-cak="${v}">${esc(tr(l))}</button>`
          ).join('')}
        </div>
      </div>

      <div class="px-seg">
        <button type="button" class="${tab === 'swap' ? 'on' : ''}" data-px-rm-tab="swap">${esc(tr('Swap Warna'))}</button>
        <button type="button" class="${tab === 'palet' ? 'on' : ''}" data-px-rm-tab="palet">${esc(tr('Remap Palet'))}</button>
        <button type="button" class="${tab === 'quant' ? 'on' : ''}" data-px-rm-tab="quant">${esc(tr('Kurangi Warna'))}</button>
      </div>

      ${tab === 'swap' ? `
        <div class="px-f">
          <div class="px-rm-bar">
            <span>${warnaKanvas.length} ${esc(tr('warna terdeteksi'))}</span>
            <button type="button" class="px-opt-pill" data-px-rm-ekstrak>${ico('i-plus')} ${esc(tr('Simpan ke Palet Proyek'))}</button>
          </div>
          <div class="px-rm-list">
            ${warnaKanvas.length ? warnaKanvas.map(w => {
              const target = stRemap.peta[w.hex] || w.hex;
              const beda = target.toLowerCase() !== w.hex.toLowerCase();
              return `<label class="px-rm-row${beda ? ' chg' : ''}">
                <span class="px-rm-sw" style="background:${w.hex}"></span>
                <code>${w.hex}</code>
                <span class="px-rm-arr">→</span>
                <input type="color" value="${target}" data-px-rm-c="${w.hex}">
                <small>${w.jumlah}px</small>
              </label>`;
            }).join('') : `<p class="px-hint">${esc(tr('Kanvas masih kosong.'))}</p>`}
          </div>
          <div class="px-modal-foot">
            <button type="button" class="px-btn-sec" data-px-rm-reset>${esc(tr('Reset Peta'))}</button>
            <button type="button" class="px-btn-pri" data-px-rm-ok-swap>${ico('i-check2')} ${esc(tr('Terapkan Swap Warna'))}</button>
          </div>
        </div>
      ` : ''}

      ${tab === 'palet' ? `
        <div class="px-f">
          <label>${esc(tr('Suasana Instan (Siang → Malam / Tema)'))}</label>
          <div class="px-rm-presets">
            ${PRESET_SUASANA_PALET.map(p => `<button type="button" class="px-rm-pre${stRemap.targetId === 'mood:' + p.id ? ' on' : ''}" data-px-rm-target="mood:${p.id}">
              <b>${esc(tr(p.nama))}</b>
              <span class="px-rm-strip">${p.warna.map(c => `<i style="background:${c}"></i>`).join('')}</span>
            </button>`).join('')}
          </div>
        </div>
        <div class="px-f">
          <label>${esc(tr('Palet Kurasi'))}</label>
          <div class="px-rm-presets">
            ${PALET_KURASI.map(p => `<button type="button" class="px-rm-pre${stRemap.targetId === 'cur:' + p.id ? ' on' : ''}" data-px-rm-target="cur:${p.id}">
              <b>${esc(p.nama)}</b>
              <span class="px-rm-strip">${p.warna.slice(0, 8).map(c => `<i style="background:${c}"></i>`).join('')}</span>
            </button>`).join('')}
          </div>
        </div>
        <div class="px-row-2">
          <div class="px-seg">
            <button type="button" class="${stRemap.mode === 'terdekat' ? 'on' : ''}" data-px-rm-mode="terdekat">${esc(tr('Warna Terdekat'))}</button>
            <button type="button" class="${stRemap.mode === 'luminansi' ? 'on' : ''}" data-px-rm-mode="luminansi">${esc(tr('Peta Luminansi'))}</button>
          </div>
          <label class="px-chk-row">
            <input type="checkbox" id="px-rm-dith"${stRemap.dither ? ' checked' : ''}>
            <span>Bayer Dither 4×4</span>
          </label>
        </div>
        <div class="px-modal-foot">
          <button type="button" class="px-btn-sec" data-px-modal-tutup>${esc(tr('Batal'))}</button>
          <button type="button" class="px-btn-pri" data-px-rm-ok-palet>${ico('i-check2')} ${esc(tr('Terapkan Remap'))}</button>
        </div>
      ` : ''}

      ${tab === 'quant' ? `
        <div class="px-f">
          <label>${esc(tr('Target Jumlah Warna (Median-Cut)'))}</label>
          <div class="px-seg">
            ${[4, 8, 12, 16, 24, 32].map(n => `<button type="button" class="${stRemap.jumlah === n ? 'on' : ''}" data-px-rm-q="${n}">${n}</button>`).join('')}
          </div>
          <label class="px-chk-row">
            <input type="checkbox" id="px-rm-qdith"${stRemap.dither ? ' checked' : ''}>
            <span>${esc(tr('Aktifkan Bayer Dither 4×4'))}</span>
          </label>
          <p class="px-hint">${esc(tr('Meringkas warna berlebih agar sprite rapi & bergaya retro konsisten.'))}</p>
        </div>
        <div class="px-modal-foot">
          <button type="button" class="px-btn-sec" data-px-modal-tutup>${esc(tr('Batal'))}</button>
          <button type="button" class="px-btn-pri" data-px-rm-ok-quant>${ico('i-check2')} ${esc(tr('Kurangi Warna'))}</button>
        </div>
      ` : ''}
    </div>
  </div>`;
}

/* ══════════════ P6.4: MODAL TWEEN / IN-BETWEEN & MOTION TRAIL ══════════════ */
export function renderModalTween(proyek, stTween) {
  return `<div class="px-modal-bg" data-px-modal-tutup>
    <div class="px-modal px-modal-lg" role="dialog" aria-modal="true" aria-label="${esc(tr('Tween & Motion Trail'))}">
      <div class="px-modal-h">
        <h3>${esc(tr('Tween / In-Between & Motion Trail'))}</h3>
        <button type="button" class="px-ib-xs" data-px-modal-tutup>${ico('i-x')}</button>
      </div>

      <div class="px-f">
        <label class="px-sl-row"><span>${esc(tr('Jumlah Frame Baru'))}</span><input type="range" id="px-tw-n" min="1" max="16" value="${stTween.jumlah}"><b id="px-tw-n-v">${stTween.jumlah}F</b></label>
        <label class="px-sl-row"><span>${esc(tr('Geser X (px)'))}</span><input type="range" id="px-tw-dx" min="-64" max="64" value="${stTween.dx}"><b id="px-tw-dx-v">${stTween.dx}px</b></label>
        <label class="px-sl-row"><span>${esc(tr('Geser Y (px)'))}</span><input type="range" id="px-tw-dy" min="-64" max="64" value="${stTween.dy}"><b id="px-tw-dy-v">${stTween.dy}px</b></label>
        <label class="px-sl-row"><span>${esc(tr('Putar RotSprite (°)'))}</span><input type="range" id="px-tw-rot" min="-360" max="360" step="5" value="${stTween.sudut}"><b id="px-tw-rot-v">${stTween.sudut}°</b></label>
        <label class="px-sl-row"><span>${esc(tr('Opasitas Akhir (%)'))}</span><input type="range" id="px-tw-a1" min="0" max="100" value="${stTween.alphaAkhir}"><b id="px-tw-a1-v">${stTween.alphaAkhir}%</b></label>
      </div>

      <div class="px-row-2">
        <div class="px-f">
          <label for="px-tw-ease">${esc(tr('Kurva Easing'))}</label>
          <select id="px-tw-ease" class="px-in">
            ${KURVA_EASING.map(k => `<option value="${k.id}"${stTween.easing === k.id ? ' selected' : ''}>${esc(tr(k.nama))}</option>`).join('')}
          </select>
        </div>
        <div class="px-f">
          <label for="px-tw-tr">${esc(tr('Motion Trail (Ekor)'))}</label>
          <select id="px-tw-tr" class="px-in">
            ${[0, 1, 2, 3, 4].map(v => `<option value="${v}"${stTween.jejak === v ? ' selected' : ''}>${v === 0 ? esc(tr('Nonaktif')) : `${v} ${esc(tr('frame jejak'))}`}</option>`).join('')}
          </select>
        </div>
      </div>

      <label class="px-chk-row">
        <input type="checkbox" id="px-tw-tint"${stTween.pakaiWarnaJejak ? ' checked' : ''}>
        <span>${esc(tr('Beri warna khusus pada jejak bayangan'))}</span>
        <input type="color" id="px-tw-tint-c" value="${esc(stTween.warnaJejakHex)}">
      </label>

      <div class="px-modal-foot">
        <button type="button" class="px-btn-sec" data-px-tw-trail ${proyek.frame.length < 2 ? 'disabled' : ''}>${esc(tr('Motion Trail ke Frame Ada'))}</button>
        <button type="button" class="px-btn-pri" data-px-tw-ok>${ico('i-sparkle')} ${esc(tr('Buat Frame Tween'))}</button>
      </div>
    </div>
  </div>`;
}

/* ══════════════ P6.5: MENU CEPAT UJUNG JEMPOL (QUICK THUMB MENU) ══════════════ */
export function renderMenuCepatJempol(terbuka, opsi, bisaUndo, bisaRedo) {
  const cPri = u32KeHex(opsi.warnaPrimer);
  const cSek = u32KeHex(opsi.warnaSekunder);
  return `<div class="px-thumb-wrap${terbuka ? ' open' : ''}" id="px-thumb-wrap">
    ${terbuka ? `<div class="px-thumb-pop" role="menu" aria-label="${esc(tr('Menu Cepat'))}">
      <button type="button" class="px-tm-q${opsi.alat === 'pensil' ? ' on' : ''}" data-px-q="alat:pensil">${esc(tr('Pensil'))}</button>
      <button type="button" class="px-tm-q${opsi.alat === 'hapus' ? ' on' : ''}" data-px-q="alat:hapus">${esc(tr('Hapus'))}</button>
      <button type="button" class="px-tm-q${opsi.alat === 'ember' ? ' on' : ''}" data-px-q="alat:ember">${esc(tr('Ember'))}</button>
      <button type="button" class="px-tm-q${opsi.alat === 'pipet' ? ' on' : ''}" data-px-q="alat:pipet">${esc(tr('Pipet'))}</button>
      <button type="button" class="px-tm-q" data-px-q="modal:teks">${esc(tr('Teks'))}</button>
      <button type="button" class="px-tm-q" data-px-q="modal:tilemap">${esc(tr('Tilemap'))}</button>
      <button type="button" class="px-tm-q" data-px-q="modal:remap">${esc(tr('Remap'))}</button>
      <button type="button" class="px-tm-q" data-px-q="modal:finishing">${esc(tr('Finish'))}</button>
      <button type="button" class="px-tm-q" data-px-q="modal:gamedev">${esc(tr('Game-Dev'))}</button>
      <button type="button" class="px-tm-q" data-px-q="modal:pro">${esc(tr('Pro'))}</button>
      <button type="button" class="px-tm-q" data-px-q="tukar"><i class="px-q-sw" style="background:${cPri}"></i>⇄<i class="px-q-sw" style="background:${cSek}"></i></button>
      <button type="button" class="px-tm-q" data-px-q="undo" ${bisaUndo ? '' : 'disabled'}>${ico('i-undo')} ${esc(tr('Undo'))}</button>
      <button type="button" class="px-tm-q" data-px-q="redo" ${bisaRedo ? '' : 'disabled'}>${ico('i-redo')} ${esc(tr('Redo'))}</button>
      <button type="button" class="px-tm-q${opsi.modePresisi ? ' on' : ''}" data-px-q="presisi">${esc(tr('Presisi'))}</button>
      <button type="button" class="px-tm-q" data-px-q="fit">${esc(tr('Pas Layar'))}</button>
    </div>` : ''}
    <button type="button" class="px-thumb-fab${terbuka ? ' on' : ''}" data-px-thumb-toggle title="${esc(tr('Menu Cepat Jempol (Tab)'))}" aria-label="${esc(tr('Menu Cepat Jempol'))}">
      ${ico(terbuka ? 'i-x' : 'i-sparkle')}
    </button>
  </div>`;
}
