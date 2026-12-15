/* Studio Piksel Hara — UI Modal Fase 8: Game-Dev & Smart Assistive Engines
   - Tab 'relight' : Auto-Shading / Directional Relighting 360° (arah, elevasi, kekuatan, hue-shift, dither, Palette-Lock)
   - Tab 'pbr'     : Generator Normal (_n.png), Height/Bump, Emission, & Specular Map + Live Light Preview + Kuas Normal 8-arah
   - Tab 'tile'    : Offset Seamless (W/2, H/2), Edge Blender, & Autotile Generator 16-Tile / 47-Blob Atlas + Ekspor PNG
   - Tab 'guide'   : Auto-Background Removal (edge-flood + de-fringe) & Panduan Komposisi / Perspektif / Anatomi */

import { esc } from '../core/dom.js?v=20261215100515';
import { t as tr } from '../core/i18n.js?v=20261215100515';
import { NORMAL_8_ARAH } from './gamedev.js?v=20261215100515';

const ico = id => `<svg class="px-ico-sm" aria-hidden="true"><use href="#${id}"/></svg>`;

const ARAH_PAD = [
  [225, '↖'], [270, '↑'], [315, '↗'],
  [180, '←'], [null, '☀'], [0, '→'],
  [135, '↙'], [90, '↓'], [45, '↘'],
];

function renderTabRelight(st) {
  return `
    <div class="px-f">
      <div class="px-sec-h">
        <span>${esc(tr('Arah Cahaya 360°'))} (<b>${st.sudut}°</b> · ${esc(tr('Elevasi'))} <b>${st.elevasi}°</b>)</span>
      </div>
      <div class="px-f7-angle-wrap">
        <div class="px-f7-angle-pad">
          ${ARAH_PAD.map(([deg, sym]) => deg === null
            ? `<span class="px-f7-angle-mid">${sym}</span>`
            : `<button type="button" class="px-f7-ang-btn${st.sudut === deg ? ' on' : ''}" data-px-f8-sudut="${deg}" aria-label="${deg}°">${sym}</button>`
          ).join('')}
        </div>
        <div class="px-f7-angle-info">
          <label class="px-sl-row"><span>${esc(tr('Sudut'))}</span><input type="range" id="px-f8-sudut" min="0" max="355" step="5" value="${st.sudut}"><b id="px-f8-sudut-v">${st.sudut}°</b></label>
          <label class="px-sl-row"><span>${esc(tr('Elevasi'))}</span><input type="range" id="px-f8-elev" min="10" max="85" value="${st.elevasi}"><b id="px-f8-elev-v">${st.elevasi}°</b></label>
          <label class="px-sl-row"><span>${esc(tr('Kekuatan'))}</span><input type="range" id="px-f8-kek" min="15" max="100" value="${st.kekuatan}"><b id="px-f8-kek-v">${st.kekuatan}%</b></label>
        </div>
      </div>
    </div>

    <div class="px-tr-row">
      <label class="px-chk-row"><input type="checkbox" id="px-f8-hue"${st.hueShift ? ' checked' : ''}><span>Hue-Shift</span></label>
      <label class="px-chk-row"><input type="checkbox" id="px-f8-dither"${st.dither ? ' checked' : ''}><span>${esc(tr('Dither Bayer 4×4'))}</span></label>
      <label class="px-chk-row"><input type="checkbox" id="px-f8-lock"${st.kunciPalet ? ' checked' : ''}><span>${esc(tr('Kunci Palet'))}</span></label>
    </div>

    <button type="button" class="px-btn-pri" data-px-f8-apply="autoshade" style="width:100%;justify-content:center">${ico('i-bulb')} ${esc(tr('Terapkan Auto-Shading'))}</button>
    <div class="px-opt-note">${esc(tr('Membangun silhouette height map otomatis lalu menghitung bayangan & highlight 3D.'))}</div>`;
}

function renderTabPbr(st, opsi) {
  return `
    <div class="px-seg">
      ${[['lit', 'Live Light'], ['normal', 'Normal _n'], ['height', 'Height'], ['emission', 'Emission'], ['specular', 'Specular']].map(([v, lb]) =>
        `<button type="button" class="${st.pbrView === v ? 'on' : ''}" data-px-f8-pbrv="${v}">${esc(lb)}</button>`
      ).join('')}
    </div>
    <div class="px-f">
      <label class="px-sl-row"><span>${esc(tr('Kedalaman Normal'))}</span><input type="range" id="px-f8-nstr" min="5" max="80" value="${Math.round(st.normalStr * 10)}"><b id="px-f8-nstr-v">${st.normalStr.toFixed(1)}</b></label>
      <label class="px-sl-row"><span>${esc(tr('Ambang Emisi'))}</span><input type="range" id="px-f8-ethr" min="80" max="245" value="${st.emisThr}"><b id="px-f8-ethr-v">${st.emisThr}</b></label>
      <div class="px-tr-row">
        <label class="px-chk-row"><input type="checkbox" id="px-f8-invy"${st.invertY ? ' checked' : ''}><span>DirectX (Invert Y)</span></label>
        <button type="button" class="px-opt-pill${opsi.liveLightAktif ? ' on' : ''}" data-px-toggle="liveLightAktif" style="margin-left:auto">${ico('i-bulb')} ${esc(tr('Cahaya Live Kanvas'))}</button>
      </div>
    </div>

    <div class="px-tr-grid">
      <button type="button" class="px-btn-pri" data-px-f8-dlmap="normal">${ico('i-dl')} Normal _n.png</button>
      <button type="button" class="px-btn-sec" data-px-f8-dlmap="height">${ico('i-dl')} Height _h.png</button>
      <button type="button" class="px-btn-sec" data-px-f8-dlmap="emission">${ico('i-dl')} Emission _e.png</button>
      <button type="button" class="px-btn-sec" data-px-f8-dlmap="specular">${ico('i-dl')} Specular _s.png</button>
    </div>

    <div class="px-f" style="margin-top:4px">
      <div class="px-sec-h">
        <span>${esc(tr('Kuas Hand-Paint Normal 8-Arah'))}</span>
        <button type="button" class="px-mini-link" data-px-f8-norm-layer>${esc(tr('Buat Layer Normal'))}</button>
      </div>
      <div class="px-f8-norm-pad">
        ${NORMAL_8_ARAH.map((n, idx) => {
          const r = n.u32 & 255, g = (n.u32 >>> 8) & 255, b = (n.u32 >>> 16) & 255;
          return `<button type="button" class="px-f8-nbtn${opsi.normalArahIdx === idx ? ' on' : ''}" data-px-f8-nidx="${idx}" style="--nc:rgb(${r},${g},${b})" title="${n.label}">${n.label}</button>`;
        }).join('')}
      </div>
    </div>`;
}

function renderTabTile(st) {
  return `
    <div class="px-f">
      <label>${esc(tr('Pembuat Ubin Seamless'))}</label>
      <div class="px-tr-grid">
        <button type="button" class="px-opt-pill" data-px-f8-apply="offset">${esc(tr('Offset W/2, H/2'))}</button>
        <button type="button" class="px-btn-pri" data-px-f8-apply="blend-tile">${esc(tr('Blend Tepi Mulus'))}</button>
      </div>
      <label class="px-sl-row" style="margin-top:6px"><span>${esc(tr('Lebar Blend'))}</span><input type="range" id="px-f8-tlebar" min="1" max="16" value="${st.tileBlendW}"><b id="px-f8-tlebar-v">${st.tileBlendW}px</b></label>
      <label class="px-chk-row"><input type="checkbox" id="px-f8-tdith"${st.tileDither ? ' checked' : ''}><span>${esc(tr('Dither sambungan tepi'))}</span></label>
    </div>

    <div class="px-f">
      <label>${esc(tr('Generator Atlas Autotile / Wang Tile'))}</label>
      <div class="px-seg">
        <button type="button" class="${st.autoMode === '16' ? 'on' : ''}" data-px-f8-amode="16">${esc(tr('16-Tile (4×4)'))}</button>
        <button type="button" class="${st.autoMode === '47' ? 'on' : ''}" data-px-f8-amode="47">${esc(tr('47-Blob RPG (8×6)'))}</button>
      </div>
      <div class="px-tr-row" style="margin-top:6px">
        <label class="px-chk-row"><span>${esc(tr('Warna Tepi'))}</span><input type="color" id="px-f8-acol" value="${esc(st.autoTepiHex)}"></label>
        <label class="px-sl-row" style="flex:1"><span>${esc(tr('Tebal'))}</span><input type="range" id="px-f8-atbl" min="1" max="6" value="${st.autoTebal}"><b id="px-f8-atbl-v">${st.autoTebal}px</b></label>
      </div>
      <button type="button" class="px-btn-pri" data-px-f8-dl-auto style="width:100%;justify-content:center;margin-top:6px">${ico('i-dl')} ${esc(tr('Unduh Atlas Autotile PNG'))}</button>
    </div>`;
}

function renderTabGuide(st, opsi) {
  return `
    <div class="px-f">
      <label>${esc(tr('Hapus Latar Belakang Otomatis (Edge-Flood)'))}</label>
      <label class="px-sl-row"><span>${esc(tr('Toleransi'))}</span><input type="range" id="px-f8-bgtol" min="0" max="80" value="${st.bgTol}"><b id="px-f8-bgtol-v">${st.bgTol}</b></label>
      <div class="px-tr-row">
        <label class="px-chk-row"><input type="checkbox" id="px-f8-bgfr"${st.bgDeFringe ? ' checked' : ''}><span>${esc(tr('De-Fringe tepi 1px'))}</span></label>
        <button type="button" class="px-btn-pri" data-px-f8-apply="rmbg" style="margin-left:auto">${esc(tr('Hapus Latar'))}</button>
      </div>
      <div class="px-opt-note">${esc(tr('Mendeteksi warna dominan dari 4 sudut kanvas secara offline & mendukung Undo.'))}</div>
    </div>

    <div class="px-f">
      <label>${esc(tr('Panduan Komposisi, Perspektif & Anatomi'))}</label>
      <div class="px-tr-grid">
        <button type="button" class="px-opt-pill${opsi.guideThirds ? ' on' : ''}" data-px-toggle="guideThirds">${esc(tr('Rule of Thirds'))}</button>
        <button type="button" class="px-opt-pill${opsi.guideGolden ? ' on' : ''}" data-px-toggle="guideGolden">${esc(tr('Golden Ratio'))}</button>
        <button type="button" class="px-opt-pill${opsi.guideAnatomi ? ' on' : ''}" data-px-toggle="guideAnatomi">${esc(tr('Proporsi 8-Kepala'))}</button>
        <button type="button" class="px-opt-pill${opsi.guideSafe ? ' on' : ''}" data-px-toggle="guideSafe">${esc(tr('Safe Area 10%'))}</button>
      </div>
      <div class="px-f" style="margin-top:6px">
        <label>${esc(tr('Grid Perspektif'))}</label>
        <div class="px-seg">
          ${[[0, 'Off'], [1, '1-Titik'], [2, '2-Titik'], [3, '3-Titik']].map(([n, lb]) =>
            `<button type="button" class="${(opsi.guidePersp || 0) === n ? 'on' : ''}" data-px-f8-persp="${n}">${esc(tr(lb))}</button>`
          ).join('')}
        </div>
      </div>
    </div>`;
}

export function renderModalGameDev(proyek, opsi, st) {
  return `<div class="px-modal-bg" data-px-modal-tutup>
    <div class="px-modal px-modal-lg px-f8-modal" role="dialog" aria-modal="true" aria-label="${esc(tr('Game-Dev & Smart Assistive'))}">
      <div class="px-modal-h">
        <h3>${ico('i-bulb')} ${esc(tr('Game-Dev & Smart Assistive'))}</h3>
        <button type="button" class="px-ib-xs" data-px-modal-tutup>${ico('i-x')}</button>
      </div>

      <div class="px-f7-prev-row">
        <div class="px-f7-prev-box">
          <canvas id="px-f8-prev" width="144" height="144"></canvas>
          <span class="px-f7-ba-btn" id="px-f8-prev-lbl">${esc(st.tab === 'pbr' ? st.pbrView.toUpperCase() : st.tab === 'tile' ? (st.autoMode === '47' ? '47-BLOB' : '16-TILE') : tr('PRATINJAU'))}</span>
        </div>
        <div class="px-f7-meta">
          <div class="px-tr-sub"><b>${esc(proyek.nama)}</b> · ${proyek.lebar}×${proyek.tinggi}</div>
          <div class="px-opt-note">${esc(tr('Semua generator berjalan 100% offline berbasis Uint32Array & siap Undo/Redo.'))}</div>
          <div class="px-f7-quick-checks">
            <button type="button" class="px-opt-pill${opsi.liveLightAktif ? ' on' : ''}" data-px-toggle="liveLightAktif">${esc(tr('Live Light'))}</button>
            <button type="button" class="px-opt-pill${opsi.tiledMode ? ' on' : ''}" data-px-toggle="tiledMode">3×3</button>
            <button type="button" class="px-opt-pill${opsi.guideThirds ? ' on' : ''}" data-px-toggle="guideThirds">3rds</button>
          </div>
        </div>
      </div>

      <div class="px-seg px-f7-tabs">
        <button type="button" class="${st.tab === 'relight' ? 'on' : ''}" data-px-f8-tab="relight">${esc(tr('Relight'))}</button>
        <button type="button" class="${st.tab === 'pbr' ? 'on' : ''}" data-px-f8-tab="pbr">${esc(tr('PBR / Normal'))}</button>
        <button type="button" class="${st.tab === 'tile' ? 'on' : ''}" data-px-f8-tab="tile">${esc(tr('Tile Pro'))}</button>
        <button type="button" class="${st.tab === 'guide' ? 'on' : ''}" data-px-f8-tab="guide">${esc(tr('BG & Guide'))}</button>
      </div>

      <div class="px-f7-body">
        ${st.tab === 'relight'
          ? renderTabRelight(st)
          : st.tab === 'pbr'
            ? renderTabPbr(st, opsi)
            : st.tab === 'tile'
              ? renderTabTile(st)
              : renderTabGuide(st, opsi)}
      </div>

      <div class="px-modal-foot">
        <button type="button" class="px-btn-sec" data-px-modal="finishing">${ico('i-sun')} ${esc(tr('Finishing'))}</button>
        <button type="button" class="px-btn-pri" data-px-modal-tutup>${esc(tr('Selesai'))}</button>
      </div>
    </div>
  </div>`;
}
