/* Studio Piksel Hara — Modal Fase 12 (Pro Rig & Live Engine):
   3 Tab: Bone Rig 2D | Playtest Parallax | Indexed Live. */

import { esc } from '../core/dom.js?v=20261215135627';
import { t as tr } from '../core/i18n.js?v=20261215135627';
import { PRESET_GERAK_RIG, PRESET_VARIAN_INDEKS, normalisasiRig } from './rig-engine.js?v=20261215135627';

function ico(id) {
  return `<svg class="ico" aria-hidden="true"><use href="#${id}"/></svg>`;
}

export function renderModalFase12(proyek, opsi, st) {
  const tab = st.tab || 'rig';
  let isi = '';

  if (tab === 'rig') {
    const rig = normalisasiRig(proyek);
    isi = `
      <div class="px-f11-prev-wrap">
        <canvas id="px-f12-rig-prev" class="px-f11-prev" width="${proyek.lebar}" height="${proyek.tinggi}"></canvas>
        <div class="px-f11-prev-meta">
          <strong>${esc(tr('Pixel Bone Rig 2D'))}</strong>
          <span>${rig.bones.length} ${esc(tr('sendi aktif'))} · RotSprite FK</span>
          <div class="px-f11-chips" style="margin-top:4px">
            <button type="button" class="px-opt-pill${st.rigPlaying ? ' on' : ''}" data-px-f12-act="rig-play">${ico(st.rigPlaying ? 'i-pause' : 'i-play')} ${esc(st.rigPlaying ? tr('Jeda') : tr('Pratinjau'))}</button>
            <button type="button" class="px-opt-pill${st.rigOverlay ? ' on' : ''}" data-px-f12-act="rig-ov">${esc(tr('Garis Tulang'))}</button>
          </div>
        </div>
      </div>

      <div class="px-f9-sec">
        <div class="px-f9-ttl">${esc(tr('Preset Gerak Prosedural'))}</div>
        <div class="px-f11-chips">
          ${PRESET_GERAK_RIG.map(pr => `<button type="button" class="px-btn${st.rigPreset === pr.id ? ' px-btn-pri' : ''}" data-px-f12-rpre="${pr.id}">${esc(tr(pr.nama))}</button>`).join('')}
          <button type="button" class="px-btn${st.rigPreset === 'rest' ? ' px-btn-pri' : ''}" data-px-f12-rpre="rest">${esc(tr('Pose Manual'))}</button>
        </div>
        <div class="px-row-2" style="margin-top:8px">
          <label class="px-fld"><span>${esc(tr('Jumlah Frame'))} <b id="px-f12-rf-v">${st.rigFrames}</b></span>
            <input type="range" id="px-f12-rf" min="2" max="12" value="${st.rigFrames}"></label>
          <label class="px-fld"><span>${esc(tr('Durasi Frame'))} <b id="px-f12-rm-v">${st.rigDurasi}ms</b></span>
            <input type="range" id="px-f12-rm" min="50" max="240" step="10" value="${st.rigDurasi}"></label>
        </div>
      </div>

      <div class="px-f9-sec">
        <div class="px-f9-ttl">${esc(tr('Sudut Sendi (FK)'))}</div>
        <div class="px-f12-bones">
          ${rig.bones.map(b => `
            <label class="px-f12-bone">
              <span>${esc(tr(b.nama))} <b data-px-f12-bv="${esc(b.id)}">${Math.round(b.sudut || 0)}°</b></span>
              <input type="range" min="-90" max="90" value="${Math.round(b.sudut || 0)}" data-px-f12-bang="${esc(b.id)}">
            </label>
          `).join('')}
        </div>
        <div class="px-f8-act-row">
          <button type="button" class="px-btn px-btn-pri" data-px-f12-act="rig-bake">${ico('i-bolt')} ${esc(tr('Bake ke Timeline'))}</button>
          <button type="button" class="px-btn" data-px-f12-act="rig-reset">${esc(tr('Reset Pose'))}</button>
          <button type="button" class="px-btn" data-px-f12-act="rig-rebuild">${esc(tr('Auto-Rig Ulang'))}</button>
        </div>
      </div>
    `;
  } else if (tab === 'stage') {
    isi = `
      <div class="px-f12-stage-wrap">
        <canvas id="px-f12-stage-cv" class="px-f12-stage" width="360" height="192"></canvas>
        <div class="px-f12-pad">
          <div class="px-f12-dpad">
            <button type="button" class="px-btn" data-px-f12-key="left" aria-label="${esc(tr('Kiri'))}">◀</button>
            <button type="button" class="px-btn" data-px-f12-key="right" aria-label="${esc(tr('Kanan'))}">▶</button>
          </div>
          <span class="px-opt-note">WASD / Arrow / Space</span>
          <button type="button" class="px-btn px-btn-pri" data-px-f12-key="jump">⤒ ${esc(tr('Lompat'))}</button>
        </div>
      </div>

      <div class="px-f9-sec">
        <div class="px-row-2">
          <label class="px-fld"><span>${esc(tr('Skala Sprite'))} <b id="px-f12-sc-v">${st.stageSkala}×</b></span>
            <input type="range" id="px-f12-sc" min="1" max="4" value="${st.stageSkala}"></label>
          <label class="px-fld"><span>${esc(tr('Kecepatan Gerak'))} <b id="px-f12-spd-v">${st.stageSpeed}</b></span>
            <input type="range" id="px-f12-spd" min="60" max="240" step="10" value="${st.stageSpeed}"></label>
        </div>
        <div class="px-row-2">
          <label class="px-fld"><span>${esc(tr('Parallax Latar'))} <b id="px-f12-pbg-v">${st.stageBg.toFixed(2)}×</b></span>
            <input type="range" id="px-f12-pbg" min="0" max="60" value="${Math.round(st.stageBg * 100)}"></label>
          <label class="px-fld"><span>${esc(tr('Parallax Tengah'))} <b id="px-f12-pmid-v">${st.stageMid.toFixed(2)}×</b></span>
            <input type="range" id="px-f12-pmid" min="10" max="95" value="${Math.round(st.stageMid * 100)}"></label>
        </div>
        <div class="px-f8-act-row">
          <button type="button" class="px-btn" data-px-f12-act="stage-reset">${esc(tr('Reset Posisi'))}</button>
          <span class="px-opt-note">${proyek.frame.length} ${esc(tr('frame animasi aktif'))}</span>
        </div>
      </div>
    `;
  } else {
    const ind = proyek.indeks;
    const aktif = !!(ind && ind.aktif && Array.isArray(ind.slots));
    isi = `
      <div class="px-f9-sec">
        <div class="px-f9-ttl">${esc(tr('True Live Indexed-Color Mode'))}</div>
        <p class="px-f8-note">${esc(tr('Setiap piksel terikat ke slot indeks palet. Ubah 1 swatch maka seluruh frame & layer langsung ikut berubah.'))}</p>
        <div class="px-f8-act-row" style="margin-top:8px">
          ${aktif
            ? `<button type="button" class="px-btn" data-px-f12-act="ind-reset">${esc(tr('Reset Asli'))}</button>
               <button type="button" class="px-btn px-btn-pri" data-px-f12-act="ind-off">${esc(tr('Kunci ke RGBA'))}</button>`
            : `<button type="button" class="px-btn px-btn-pri" data-px-f12-act="ind-on">${ico('i-palette')} ${esc(tr('Aktifkan Indexed Live'))}</button>`}
        </div>
      </div>

      ${aktif ? `
        <div class="px-f9-sec">
          <div class="px-f9-ttl">${esc(tr('Varian Musuh / Tema 1-Ketuk'))}</div>
          <div class="px-f11-chips">
            ${PRESET_VARIAN_INDEKS.map(pr => `<button type="button" class="px-btn" data-px-f12-ivar="${pr.id}">${esc(tr(pr.nama))}</button>`).join('')}
          </div>
        </div>
        <div class="px-f9-sec">
          <div class="px-f9-ttl">${esc(tr('Slot Palet Hidup'))} (${ind.slots.length})</div>
          <div class="px-f12-slots">
            ${ind.slots.map((hx, idx) => `
              <label class="px-f12-slot" title="#${idx + 1} · ${esc(hx)}">
                <input type="color" value="${esc(hx)}" data-px-f12-slot="${idx}">
                <span>#${idx + 1}</span>
              </label>
            `).join('')}
          </div>
        </div>
      ` : ''}
    `;
  }

  return `
    <div class="px-modal-bg" data-px-modal-tutup>
      <div class="px-modal px-f12-modal" role="dialog" aria-modal="true" aria-label="${esc(tr('Pro Rig & Live Engine'))}">
        <div class="px-modal-h">
          <h3>${ico('i-anchor')} ${esc(tr('Pro Rig & Live Engine'))}</h3>
          <button type="button" class="px-ib" data-px-modal-tutup>${ico('i-x')}</button>
        </div>
        <div class="px-seg px-f11-tabs">
          <button type="button" class="${tab === 'rig' ? 'on' : ''}" data-px-f12-tab="rig">Bone Rig 2D</button>
          <button type="button" class="${tab === 'stage' ? 'on' : ''}" data-px-f12-tab="stage">Playtest</button>
          <button type="button" class="${tab === 'indexed' ? 'on' : ''}" data-px-f12-tab="indexed">Indexed Live</button>
        </div>
        <div class="px-modal-b">${isi}</div>
      </div>
    </div>
  `;
}
