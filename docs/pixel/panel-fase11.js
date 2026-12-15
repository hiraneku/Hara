/* Studio Piksel Hara — Modal Fase 11 (Motion & Magic):
   3 Tab: VFX Partikel | Palette Cycling | Time-Lapse. */

import { esc } from '../core/dom.js?v=20261215105158';
import { t as tr } from '../core/i18n.js?v=20261215105158';
import { JENIS_VFX, PRESET_CYCLE, hitungTotalLangkahCycle } from './motion-magic.js?v=20261215105158';

function ico(id) {
  return `<svg class="ico" aria-hidden="true"><use href="#${id}"/></svg>`;
}

export function renderModalFase11(proyek, opsi, st, ekstra = {}) {
  const tab = st.tab || 'vfx';
  const tlInfo = ekstra.tlInfo || { jumlahLangkah: 0, jumlahDelta: 0, estimasiByte: 0, w: 0, h: 0 };
  const warnaKanvas = ekstra.warnaKanvas || [];
  const kb = (tlInfo.estimasiByte / 1024).toFixed(1);

  let isi = '';
  if (tab === 'vfx') {
    const meta = JENIS_VFX.find(j => j.id === st.vfxJenis) || JENIS_VFX[0];
    isi = `
      <div class="px-f11-prev-wrap">
        <canvas id="px-f11-vfx-prev" class="px-f11-prev" width="${proyek.lebar}" height="${proyek.tinggi}"></canvas>
        <div class="px-f11-prev-meta">
          <strong>${esc(tr(meta.nama))}</strong>
          <span>${meta.loop ? esc(tr('Loop seamless')) : esc(tr('Sekali jalan'))} · ${st.vfxFrames}f · ${proyek.lebar}×${proyek.tinggi}</span>
          <div class="px-f11-ramp">
            ${meta.palet.map(hx => `<i style="background:${hx}" title="${hx}"></i>`).join('')}
          </div>
        </div>
      </div>

      <div class="px-f9-sec">
        <div class="px-f9-ttl">${esc(tr('Preset VFX'))}</div>
        <div class="px-f11-chips">
          ${JENIS_VFX.map(j => `<button type="button" class="px-btn${st.vfxJenis === j.id ? ' px-btn-pri' : ''}" data-px-f11-vfx="${j.id}">${esc(tr(j.nama))}</button>`).join('')}
        </div>
      </div>

      <div class="px-f9-sec">
        <div class="px-row-2">
          <label class="px-fld"><span>${esc(tr('Jumlah Frame'))} <b id="px-f11-vf-v">${st.vfxFrames}</b></span>
            <input type="range" id="px-f11-vf" min="2" max="16" value="${st.vfxFrames}"></label>
          <label class="px-fld"><span>${esc(tr('Kepadatan'))} <b id="px-f11-vd-v">${st.vfxPadat}</b></span>
            <input type="range" id="px-f11-vd" min="6" max="60" value="${st.vfxPadat}"></label>
        </div>
        <div class="px-row-2">
          <label class="px-fld"><span>${esc(tr('Ukuran Partikel'))} <b id="px-f11-vu-v">${st.vfxUkuran}px</b></span>
            <input type="range" id="px-f11-vu" min="1" max="3" value="${st.vfxUkuran}"></label>
          <label class="px-fld"><span>${esc(tr('Durasi Frame'))} <b id="px-f11-vm-v">${st.vfxDurasi}ms</b></span>
            <input type="range" id="px-f11-vm" min="40" max="250" step="5" value="${st.vfxDurasi}"></label>
        </div>
        <div class="px-row-2">
          <label class="px-fld"><span>Seed</span>
            <input type="number" id="px-f11-vseed" min="1" max="999999" value="${st.vfxSeed}"></label>
          <div class="px-f11-togs">
            <button type="button" class="px-opt-pill${st.vfxGlow ? ' on' : ''}" data-px-f11-act="vfx-glow">${esc(tr('Glow Piksel'))}</button>
            <button type="button" class="px-opt-pill${st.vfxLockPal ? ' on' : ''}" data-px-f11-act="vfx-lock">${esc(tr('Kunci Palet'))}</button>
            <button type="button" class="px-btn" data-px-f11-act="vfx-rand">${esc(tr('Acak Seed'))}</button>
          </div>
        </div>
      </div>

      <div class="px-f8-act-row">
        <button type="button" class="px-btn px-btn-pri" data-px-f11-act="vfx-bake">${ico('i-flame')} ${esc(tr('Bake ke Layer FX Baru'))}</button>
      </div>
    `;
  } else if (tab === 'cycle') {
    const warnaAktif = Array.isArray(st.cycleColors) ? st.cycleColors : [];
    const totalStep = hitungTotalLangkahCycle(warnaAktif.length, st.cycleMode);
    isi = `
      <div class="px-f9-sec">
        <div class="px-f9-ttl">${esc(tr('Preset Siklus 16-Bit'))}</div>
        <div class="px-f11-chips">
          ${PRESET_CYCLE.map(pr => `<button type="button" class="px-btn${st.cyclePreset === pr.id ? ' px-btn-pri' : ''}" data-px-f11-cpre="${pr.id}">${esc(tr(pr.nama))}</button>`).join('')}
        </div>
      </div>

      <div class="px-f9-sec">
        <div class="px-f9-ttl">${esc(tr('Rentang Warna Siklus'))} (${warnaAktif.length})</div>
        <div class="px-f11-swatches">
          ${warnaAktif.length
            ? warnaAktif.map((hx, idx) => `<button type="button" class="px-f11-sw" data-px-f11-cdel="${idx}" style="background:${esc(hx)}" title="${esc(hx)} · ${esc(tr('Ketuk untuk hapus'))}"><span>×</span></button>`).join('')
            : `<span class="px-opt-note">${esc(tr('Pilih preset atau ambil warna dari kanvas.'))}</span>`}
        </div>
        ${warnaKanvas.length ? `
          <div class="px-f9-ttl" style="margin-top:10px">${esc(tr('Ambil dari Warna Kanvas'))}</div>
          <div class="px-f11-swatches">
            ${warnaKanvas.map(hx => `<button type="button" class="px-f11-sw pick${warnaAktif.includes(hx) ? ' on' : ''}" data-px-f11-cadd="${esc(hx)}" style="background:${esc(hx)}" title="${esc(hx)}"></button>`).join('')}
          </div>
        ` : ''}
      </div>

      <div class="px-f9-sec">
        <div class="px-row-2">
          <label class="px-fld"><span>${esc(tr('Arah Siklus'))}</span>
            <select class="px-sel" id="px-f11-cmode">
              <option value="forward"${st.cycleMode === 'forward' ? ' selected' : ''}>${esc(tr('Maju'))}</option>
              <option value="reverse"${st.cycleMode === 'reverse' ? ' selected' : ''}>${esc(tr('Mundur'))}</option>
              <option value="pingpong"${st.cycleMode === 'pingpong' ? ' selected' : ''}>Ping-Pong</option>
            </select></label>
          <label class="px-fld"><span>${esc(tr('Kecepatan'))} <b id="px-f11-cms-v">${st.cycleMs}ms</b></span>
            <input type="range" id="px-f11-cms" min="50" max="400" step="10" value="${st.cycleMs}"></label>
        </div>
        <div class="px-f8-act-row">
          <button type="button" class="px-btn${opsi.cycleAktif ? ' px-btn-pri' : ''}" data-px-f11-act="cycle-toggle">${ico(opsi.cycleAktif ? 'i-pause' : 'i-play')} ${esc(opsi.cycleAktif ? tr('Hentikan Pratinjau') : tr('Pratinjau Live'))}</button>
          <button type="button" class="px-btn" data-px-f11-act="cycle-bake">${esc(tr('Bake ke Frame'))} (${totalStep}f)</button>
          <button type="button" class="px-btn" data-px-f11-act="cycle-clear">${esc(tr('Kosongkan'))}</button>
        </div>
      </div>
    `;
  } else {
    const maks = Math.max(0, tlInfo.jumlahLangkah - 1);
    const cur = Math.max(0, Math.min(maks, st.tlIdx || 0));
    isi = `
      <div class="px-f11-prev-wrap tl">
        <canvas id="px-f11-tl-prev" class="px-f11-prev" width="${tlInfo.w || proyek.lebar}" height="${tlInfo.h || proyek.tinggi}"></canvas>
        <div class="px-f11-prev-meta">
          <strong>${tlInfo.jumlahLangkah} ${esc(tr('langkah terekam'))}</strong>
          <span>${tlInfo.jumlahDelta} delta · ${kb} KB</span>
          <span>${esc(tr('Langkah aktif'))}: <b id="px-f11-tl-v">${tlInfo.jumlahLangkah ? cur + 1 : 0}/${tlInfo.jumlahLangkah}</b></span>
        </div>
      </div>

      <div class="px-f9-sec">
        <label class="px-fld"><span>${esc(tr('Linimasa Speedpaint'))}</span>
          <input type="range" id="px-f11-tl-scrub" min="0" max="${maks}" value="${cur}" ${tlInfo.jumlahLangkah <= 1 ? 'disabled' : ''}></label>
        <div class="px-row-2">
          <label class="px-fld"><span>${esc(tr('Kecepatan Putar'))}</span>
            <select class="px-sel" id="px-f11-tl-spd">
              ${[1, 2, 4, 8].map(s => `<option value="${s}"${st.tlSpeed === s ? ' selected' : ''}>${s}×</option>`).join('')}
            </select></label>
          <label class="px-fld"><span>${esc(tr('Skala GIF'))}</span>
            <select class="px-sel" id="px-f11-tl-sc">
              ${[1, 2, 4, 6].map(s => `<option value="${s}"${st.tlSkala === s ? ' selected' : ''}>${s}×</option>`).join('')}
            </select></label>
        </div>
        <div class="px-f8-act-row">
          <button type="button" class="px-btn${st.tlPlaying ? ' px-btn-pri' : ''}" data-px-f11-act="tl-play" ${tlInfo.jumlahLangkah <= 1 ? 'disabled' : ''}>${ico(st.tlPlaying ? 'i-pause' : 'i-play')} ${esc(st.tlPlaying ? tr('Jeda') : tr('Putar'))}</button>
          <button type="button" class="px-btn" data-px-f11-act="tl-snap">${esc(tr('Rekam Sekarang'))}</button>
          <button type="button" class="px-btn px-btn-pri" data-px-f11-act="tl-gif" ${tlInfo.jumlahLangkah < 1 ? 'disabled' : ''}>${ico('i-dl')} ${esc(tr('Ekspor GIF'))}</button>
          <button type="button" class="px-btn danger" data-px-f11-act="tl-clear" ${tlInfo.jumlahLangkah < 1 ? 'disabled' : ''}>${ico('i-trash')} ${esc(tr('Hapus'))}</button>
        </div>
      </div>
    `;
  }

  return `
    <div class="px-modal-bg" data-px-modal-tutup>
      <div class="px-modal px-f11-modal" role="dialog" aria-modal="true" aria-label="${esc(tr('Motion & Magic'))}">
        <div class="px-modal-h">
          <h3>${ico('i-flame')} ${esc(tr('Motion & Magic'))}</h3>
          <button type="button" class="px-ib" data-px-modal-tutup>${ico('i-x')}</button>
        </div>
        <div class="px-seg px-f11-tabs">
          <button type="button" class="${tab === 'vfx' ? 'on' : ''}" data-px-f11-tab="vfx">${esc(tr('VFX Partikel'))}</button>
          <button type="button" class="${tab === 'cycle' ? 'on' : ''}" data-px-f11-tab="cycle">${esc(tr('Palette Cycling'))}</button>
          <button type="button" class="${tab === 'timelapse' ? 'on' : ''}" data-px-f11-tab="timelapse">Time-Lapse</button>
        </div>
        <div class="px-modal-b">${isi}</div>
      </div>
    </div>
  `;
}
