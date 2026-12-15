/* Studio Piksel Hara — UI Modal Fase 7: Finishing Touches, Color Mastering & Clean-Up Suite
   - Tab 'finishing' : Smart Auto-AA, Sel-Out, Rim Light, Double-Outline, Inline, Bevel/Emboss, Inner Glow/Shadow + Pemilih Sudut Cahaya 8-arah
   - Tab 'warna'     : Levels (+ Histogram SVG Live), Curves (+ Editor Kurva SVG + 6 Preset), Color Balance,
                       Gradient Map (+ Dither), Posterize, Threshold 1-Bit, Pixel Bloom, Chromatic Aberration, Vignette, Sharpen
   - Tab 'cleanup'   : Deteksi Jaggies / Doubles / Orphans / Banding / Pillow-Shading + Overlay Kanvas Live
                       + Perbaikan 1-Ketuk + Mode Inspeksi Non-Destruktif (Grayscale Value-Check & Siluet)
   - Pratinjau Before/After Live, saklar universal Palette-Lock, & cakupan batch (Cel / Semua Frame / Frame Tag). */

import { esc } from '../core/dom.js?v=20261215084641';
import { t as tr } from '../core/i18n.js?v=20261215084641';
import {
  PRESET_CURVES, PRESET_GRADIENT_MAP, bangunLutKurva,
} from './finishing.js?v=20261215084641';

const ico = id => `<svg class="px-ico-sm" aria-hidden="true"><use href="#${id}"/></svg>`;

const ARAH_CAHAYA = [
  [225, '↖'], [270, '↑'], [315, '↗'],
  [180, '←'], [null, '•'], [0, '→'],
  [135, '↙'], [90, '↓'], [45, '↘'],
];

/** Bangun SVG histogram RGB, Alpha & Luminance 256-bin yang tajam & ringan. */
export function renderHistogramSvg(hist, ch = 'rgb') {
  if (!hist || !hist.totalPiksel) {
    return `<div class="px-f7-hist-kosong">${esc(tr('Kanvas masih kosong'))}</div>`;
  }
  const aktifArr = ch === 'r' ? hist.r : ch === 'g' ? hist.g : ch === 'b' ? hist.b : ch === 'a' ? (hist.a || hist.lum) : hist.lum;
  let maks = 1;
  for (let i = 0; i < 256; i++) {
    const v = ch === 'rgb' ? Math.max(hist.r[i], hist.g[i], hist.b[i], hist.lum[i]) : aktifArr[i];
    if (v > maks) maks = v;
  }
  const pts = arr => {
    const out = ['0,48'];
    for (let i = 0; i < 256; i += 2) {
      const v = Math.max(arr[i], arr[i + 1] || 0);
      const x = ((i / 254) * 100).toFixed(1);
      const y = (48 - Math.pow(v / maks, 0.72) * 44).toFixed(1);
      out.push(`${x},${y}`);
    }
    out.push('100,48');
    return out.join(' ');
  };
  const body = ch === 'a'
    ? `<polygon points="${pts(hist.a || hist.lum)}" fill="rgba(148,163,184,0.38)" stroke="rgba(226,232,240,0.85)" stroke-width="0.7"/>`
    : `<polygon points="${pts(hist.r)}" fill="rgba(248,113,113,${ch === 'r' ? '0.58' : '0.22'})"${ch === 'r' ? ' stroke="rgba(248,113,113,0.9)" stroke-width="0.6"' : ''}/>
       <polygon points="${pts(hist.g)}" fill="rgba(74,222,128,${ch === 'g' ? '0.52' : '0.20'})"${ch === 'g' ? ' stroke="rgba(74,222,128,0.9)" stroke-width="0.6"' : ''}/>
       <polygon points="${pts(hist.b)}" fill="rgba(96,165,250,${ch === 'b' ? '0.58' : '0.22'})"${ch === 'b' ? ' stroke="rgba(96,165,250,0.9)" stroke-width="0.6"' : ''}/>
       ${ch === 'rgb' ? `<polygon points="${pts(hist.lum)}" fill="rgba(244,244,248,0.36)" stroke="rgba(244,244,248,0.75)" stroke-width="0.6"/>` : ''}`;
  return `<svg class="px-f7-hist" viewBox="0 0 100 48" preserveAspectRatio="none" aria-label="${esc(tr('Histogram warna'))}">${body}</svg>`;
}

/** Bangun SVG visualisasi tone curve 5-titik kontrol dengan garis referensi diagonal. */
export function renderKurvaSvg(titik = [0, 64, 128, 192, 255]) {
  const lut = bangunLutKurva(titik);
  const d = [];
  for (let x = 0; x < 256; x += 4) {
    const px = ((x / 255) * 100).toFixed(1);
    const py = (100 - (lut[x] / 255) * 100).toFixed(1);
    d.push(`${x === 0 ? 'M' : 'L'}${px},${py}`);
  }
  const dots = [0, 64, 128, 192, 255].map((x, idx) => {
    const px = ((x / 255) * 100).toFixed(1);
    const py = (100 - (Math.max(0, Math.min(255, Number(titik[idx] ?? x))) / 255) * 100).toFixed(1);
    return `<circle cx="${px}" cy="${py}" r="3.2" fill="var(--px-acc, #41a6f6)" stroke="#0e1118" stroke-width="1"/>`;
  }).join('');
  return `<svg class="px-f7-curve" viewBox="0 0 100 100" aria-label="${esc(tr('Kurva nada'))}">
    <path d="M25,0 V100 M50,0 V100 M75,0 V100 M0,25 H100 M0,50 H100 M0,75 H100" stroke="rgba(255,255,255,0.08)" stroke-width="0.7" fill="none"/>
    <line x1="0" y1="100" x2="100" y2="0" stroke="rgba(255,255,255,0.22)" stroke-width="0.8" stroke-dasharray="2 2"/>
    <path d="${d.join(' ')}" fill="none" stroke="var(--px-acc, #41a6f6)" stroke-width="1.9"/>
    ${dots}
  </svg>`;
}

function renderTabFinishing(st, warnaPrimerHex, warnaSekunderHex) {
  return `
    <div class="px-f">
      <div class="px-sec-h">
        <span>${esc(tr('Arah Cahaya'))} (<b>${st.sudut}°</b>)</span>
        <span class="px-opt-note">${esc(tr('Dipakai Sel-Out, Rim Light, & Bevel'))}</span>
      </div>
      <div class="px-f7-angle-wrap">
        <div class="px-f7-angle-pad">
          ${ARAH_CAHAYA.map(([deg, sym]) => deg === null
            ? `<span class="px-f7-angle-mid">☀</span>`
            : `<button type="button" class="px-f7-ang-btn${st.sudut === deg ? ' on' : ''}" data-px-f7-sudut="${deg}" aria-label="${deg}°">${sym}</button>`
          ).join('')}
        </div>
        <div class="px-f7-angle-info">
          <label class="px-sl-row"><span>${esc(tr('Kekuatan'))}</span><input type="range" id="px-f7-kekuatan" min="15" max="100" value="${st.kekuatan}"><b id="px-f7-kek-v">${st.kekuatan}%</b></label>
          <label class="px-sl-row"><span>${esc(tr('Radius / Tebal'))}</span><input type="range" id="px-f7-radius" min="1" max="5" value="${st.radius}"><b id="px-f7-rad-v">${st.radius}px</b></label>
        </div>
      </div>
    </div>

    <div class="px-f">
      <label>${esc(tr('Smart Auto-Anti-Aliasing (AA)'))}</label>
      <div class="px-tr-grid-3">
        ${[['halus', 'Halus'], ['sedang', 'Sedang'], ['tajam', 'Tajam']].map(([v, l]) =>
          `<button type="button" class="px-opt-pill${st.aaLevel === v ? ' on' : ''}" data-px-f7-aa="${v}">${esc(tr(l))}</button>`
        ).join('')}
      </div>
      <div class="px-tr-row" style="margin-top:6px">
        <label class="px-chk-row"><input type="checkbox" id="px-f7-aa-sil"${st.aaJagaSiluet ? ' checked' : ''}><span>${esc(tr('Jaga siluet luar'))}</span></label>
        <button type="button" class="px-btn-pri" data-px-f7-apply="aa" style="margin-left:auto">${esc(tr('Terapkan AA'))}</button>
      </div>
    </div>

    <div class="px-f">
      <label>${esc(tr('Gaya Tepi & Cahaya 1-Ketuk'))}</label>
      <div class="px-tr-grid">
        <button type="button" class="px-opt-pill" data-px-f7-apply="selout">${ico('i-sparkle')} ${esc(tr('Sel-Out'))}</button>
        <button type="button" class="px-opt-pill" data-px-f7-apply="rim">${ico('i-sun')} ${esc(tr('Rim Light 1px'))}</button>
        <button type="button" class="px-opt-pill" data-px-f7-apply="double-out">${esc(tr('Double-Outline'))}</button>
        <button type="button" class="px-opt-pill" data-px-f7-apply="inline">${esc(tr('Inner-Line (Inline)'))}</button>
        <button type="button" class="px-opt-pill" data-px-f7-apply="bevel-up">${esc(tr('Bevel Timbul'))}</button>
        <button type="button" class="px-opt-pill" data-px-f7-apply="bevel-down">${esc(tr('Bevel Cekung'))}</button>
        <button type="button" class="px-opt-pill" data-px-f7-apply="inner-glow">${esc(tr('Inner Glow'))}</button>
        <button type="button" class="px-opt-pill" data-px-f7-apply="inner-shadow">${esc(tr('Inner Shadow'))}</button>
      </div>
      <div class="px-tr-row" style="margin-top:6px">
        <label class="px-chk-row"><span>${esc(tr('Warna Aksen'))}</span><input type="color" id="px-f7-col" value="${esc(st.warnaFxHex || warnaPrimerHex)}"></label>
        <label class="px-chk-row" style="margin-left:auto"><span>${esc(tr('Warna Luar'))}</span><input type="color" id="px-f7-col2" value="${esc(st.warnaFx2Hex || warnaSekunderHex)}"></label>
      </div>
    </div>`;
}

function renderTabWarna(st, hist) {
  const sub = st.subWarna || 'levels';
  const subBtns = [
    ['levels', 'Levels'],
    ['curves', 'Curves'],
    ['balance', 'Balance'],
    ['gradmap', 'Gradient Map'],
    ['fx', 'Post-FX'],
  ];
  let isi = '';

  if (sub === 'levels') {
    isi = `
      <div id="px-f7-hist-wrap">${renderHistogramSvg(hist, st.lvlCh)}</div>
      <div class="px-seg">
        ${[['rgb', 'RGB'], ['r', 'R'], ['g', 'G'], ['b', 'B'], ['a', 'A']].map(([v, l]) =>
          `<button type="button" class="${st.lvlCh === v ? 'on' : ''}" data-px-f7-lvlch="${v}">${l}</button>`
        ).join('')}
      </div>
      <label class="px-sl-row"><span>${esc(tr('Hitam'))}</span><input type="range" id="px-f7-lvl-ib" min="0" max="200" value="${st.lvlInBlack}"><b id="px-f7-lvl-ib-v">${st.lvlInBlack}</b></label>
      <label class="px-sl-row"><span>${esc(tr('Gamma'))}</span><input type="range" id="px-f7-lvl-gm" min="25" max="280" value="${Math.round(st.lvlGamma * 100)}"><b id="px-f7-lvl-gm-v">${st.lvlGamma.toFixed(2)}</b></label>
      <label class="px-sl-row"><span>${esc(tr('Putih'))}</span><input type="range" id="px-f7-lvl-iw" min="40" max="255" value="${st.lvlInWhite}"><b id="px-f7-lvl-iw-v">${st.lvlInWhite}</b></label>
      <label class="px-sl-row"><span>${esc(tr('Out Min'))}</span><input type="range" id="px-f7-lvl-ob" min="0" max="200" value="${st.lvlOutBlack}"><b id="px-f7-lvl-ob-v">${st.lvlOutBlack}</b></label>
      <label class="px-sl-row"><span>${esc(tr('Out Max'))}</span><input type="range" id="px-f7-lvl-ow" min="55" max="255" value="${st.lvlOutWhite}"><b id="px-f7-lvl-ow-v">${st.lvlOutWhite}</b></label>
      <div class="px-tr-row">
        <button type="button" class="px-btn-sec" data-px-f7-reset-sub="levels">${esc(tr('Reset'))}</button>
        <button type="button" class="px-btn-pri" data-px-f7-apply="levels" style="flex:1;justify-content:center">${esc(tr('Terapkan Levels'))}</button>
      </div>`;
  } else if (sub === 'curves') {
    const lblTitik = ['0%', '25%', '50%', '75%', '100%'];
    isi = `
      <div class="px-f7-curve-row">
        <div id="px-f7-curve-wrap">${renderKurvaSvg(st.kurvaTitik)}</div>
        <div class="px-f7-curve-presets">
          ${PRESET_CURVES.map(pr =>
            `<button type="button" class="px-opt-pill${st.kurvaPreset === pr.id ? ' on' : ''}" data-px-f7-curve="${pr.id}">${esc(tr(pr.nama))}</button>`
          ).join('')}
        </div>
      </div>
      ${lblTitik.map((lb, idx) =>
        `<label class="px-sl-row"><span>${lb}</span><input type="range" data-px-f7-cv="${idx}" min="0" max="255" value="${st.kurvaTitik[idx]}"><b id="px-f7-cv-v${idx}">${st.kurvaTitik[idx]}</b></label>`
      ).join('')}
      <button type="button" class="px-btn-pri" data-px-f7-apply="curves" style="width:100%;justify-content:center">${esc(tr('Terapkan Curves'))}</button>`;
  } else if (sub === 'balance') {
    isi = `
      <div class="px-f7-bal-lbl">${esc(tr('Bayangan (Shadows)'))}</div>
      <label class="px-sl-row"><span>C↔R</span><input type="range" id="px-f7-bsr" min="-100" max="100" value="${st.balShR}"><b id="px-f7-bsr-v">${st.balShR}</b></label>
      <label class="px-sl-row"><span>Y↔B</span><input type="range" id="px-f7-bsb" min="-100" max="100" value="${st.balShB}"><b id="px-f7-bsb-v">${st.balShB}</b></label>
      <div class="px-f7-bal-lbl">${esc(tr('Tengah (Midtones)'))}</div>
      <label class="px-sl-row"><span>C↔R</span><input type="range" id="px-f7-bmr" min="-100" max="100" value="${st.balMidR}"><b id="px-f7-bmr-v">${st.balMidR}</b></label>
      <label class="px-sl-row"><span>M↔G</span><input type="range" id="px-f7-bmg" min="-100" max="100" value="${st.balMidG}"><b id="px-f7-bmg-v">${st.balMidG}</b></label>
      <div class="px-f7-bal-lbl">${esc(tr('Sorotan (Highlights)'))}</div>
      <label class="px-sl-row"><span>C↔R</span><input type="range" id="px-f7-bhr" min="-100" max="100" value="${st.balHiR}"><b id="px-f7-bhr-v">${st.balHiR}</b></label>
      <label class="px-sl-row"><span>Y↔B</span><input type="range" id="px-f7-bhb" min="-100" max="100" value="${st.balHiB}"><b id="px-f7-bhb-v">${st.balHiB}</b></label>
      <div class="px-tr-row">
        <button type="button" class="px-btn-sec" data-px-f7-reset-sub="balance">${esc(tr('Reset'))}</button>
        <button type="button" class="px-btn-pri" data-px-f7-apply="balance" style="flex:1;justify-content:center">${esc(tr('Terapkan Balance'))}</button>
      </div>`;
  } else if (sub === 'gradmap') {
    isi = `
      <div class="px-f7-gm-grid">
        ${PRESET_GRADIENT_MAP.map(gm => {
          const grad = `linear-gradient(90deg, ${gm.stops.join(', ')})`;
          return `<button type="button" class="px-f7-gm-card${st.gradMapId === gm.id ? ' on' : ''}" data-px-f7-gm="${gm.id}">
            <span class="px-f7-gm-bar" style="background:${grad}"></span>
            <small>${esc(tr(gm.nama))}</small>
          </button>`;
        }).join('')}
      </div>
      <label class="px-chk-row"><input type="checkbox" id="px-f7-gm-dither"${st.gradMapDither ? ' checked' : ''}><span>${esc(tr('Dither Bayer 4×4'))}</span></label>
      <button type="button" class="px-btn-pri" data-px-f7-apply="gradmap" style="width:100%;justify-content:center">${esc(tr('Terapkan Gradient Map'))}</button>`;
  } else {
    isi = `
      <div class="px-tr-grid">
        <div class="px-f7-fx-card">
          <b>${esc(tr('Pixel Bloom / Glow'))}</b>
          <label class="px-sl-row"><span>${esc(tr('Ambang'))}</span><input type="range" id="px-f7-bl-t" min="80" max="245" value="${st.bloomThr}"><b id="px-f7-bl-tv">${st.bloomThr}</b></label>
          <button type="button" class="px-btn-sec" data-px-f7-apply="bloom">${esc(tr('Terapkan'))}</button>
        </div>
        <div class="px-f7-fx-card">
          <b>${esc(tr('RGB Split (Glitch)'))}</b>
          <label class="px-sl-row"><span>dx</span><input type="range" id="px-f7-ca-dx" min="1" max="4" value="${st.caDx}"><b id="px-f7-ca-dxv">${st.caDx}px</b></label>
          <button type="button" class="px-btn-sec" data-px-f7-apply="chromatic">${esc(tr('Terapkan'))}</button>
        </div>
        <div class="px-f7-fx-card">
          <b>${esc(tr('Vignette Piksel'))}</b>
          <label class="px-chk-row"><input type="checkbox" id="px-f7-vig-d"${st.vigDither ? ' checked' : ''}><span>Dither</span></label>
          <button type="button" class="px-btn-sec" data-px-f7-apply="vignette">${esc(tr('Terapkan'))}</button>
        </div>
        <div class="px-f7-fx-card">
          <b>${esc(tr('Posterize'))}</b>
          <label class="px-sl-row"><span>${esc(tr('Level'))}</span><input type="range" id="px-f7-pos-l" min="2" max="12" value="${st.postLevel}"><b id="px-f7-pos-lv">${st.postLevel}</b></label>
          <button type="button" class="px-btn-sec" data-px-f7-apply="posterize">${esc(tr('Terapkan'))}</button>
        </div>
        <div class="px-f7-fx-card">
          <b>${esc(tr('Threshold 1-Bit'))}</b>
          <label class="px-sl-row"><span>${esc(tr('Ambang'))}</span><input type="range" id="px-f7-thr-v" min="20" max="235" value="${st.thrVal}"><b id="px-f7-thr-vv">${st.thrVal}</b></label>
          <button type="button" class="px-btn-sec" data-px-f7-apply="threshold">${esc(tr('Terapkan'))}</button>
        </div>
        <div class="px-f7-fx-card">
          <b>${esc(tr('Sharpen & Kunci'))}</b>
          <div class="px-tr-row">
            <button type="button" class="px-btn-sec" data-px-f7-apply="sharpen" style="flex:1">${esc(tr('Sharpen'))}</button>
            <button type="button" class="px-btn-sec" data-px-f7-apply="lock-pal" style="flex:1">${esc(tr('Snap Palet'))}</button>
          </div>
        </div>
      </div>`;
  }

  return `
    <div class="px-seg px-f7-subseg">
      ${subBtns.map(([v, l]) => `<button type="button" class="${sub === v ? 'on' : ''}" data-px-f7-sub="${v}">${esc(tr(l))}</button>`).join('')}
    </div>
    ${isi}`;
}

function renderTabCleanUp(opsi, diag) {
  const d = diag || { jaggies: [], doubles: [], orphans: [], banding: [], pillowShading: { terdeteksi: false, skor: 0 } };
  return `
    <div class="px-f7-diag-grid">
      <div class="px-f7-diag-card" style="--dg:#f472b6"><b>${d.jaggies.length}</b><span>Jaggies</span></div>
      <div class="px-f7-diag-card" style="--dg:#fbbf24"><b>${d.doubles.length}</b><span>Doubles</span></div>
      <div class="px-f7-diag-card" style="--dg:#38bdf8"><b>${d.orphans.length}</b><span>Orphans</span></div>
      <div class="px-f7-diag-card" style="--dg:#a78bfa"><b>${d.banding.length}</b><span>Banding</span></div>
    </div>
    <div class="px-f7-pillow${d.pillowShading.terdeteksi ? ' warn' : ''}">
      <span>${d.pillowShading.terdeteksi
        ? esc(tr('Peringatan Pillow-Shading terdeteksi ({s}/100) — coba tambah arah cahaya jelas.', { s: d.pillowShading.skor }))
        : esc(tr('Arah cahaya & kontras bentuk terlihat sehat ({s}/100).', { s: d.pillowShading.skor }))}</span>
    </div>

    <div class="px-tr-grid">
      <button type="button" class="px-opt-pill${opsi.cekCleanUp ? ' on' : ''}" data-px-toggle="cekCleanUp">${ico('i-eye')} ${esc(tr('Overlay Diagnostik'))}</button>
      <button type="button" class="px-opt-pill" data-px-f7-rescan>${ico('i-sparkle')} ${esc(tr('Pindai Ulang'))}</button>
      <button type="button" class="px-btn-pri" data-px-f7-apply="fix-doubles">${esc(tr('Hapus Doubles'))} (${d.doubles.length})</button>
      <button type="button" class="px-btn-pri" data-px-f7-apply="fix-orphans">${esc(tr('Hapus Orphans'))} (${d.orphans.length})</button>
    </div>

    <div class="px-f" style="margin-top:8px">
      <label>${esc(tr('Mode Inspeksi Visual (Non-Destruktif)'))}</label>
      <div class="px-tr-grid">
        <button type="button" class="px-opt-pill${opsi.cekGrayscale ? ' on' : ''}" data-px-toggle="cekGrayscale">${esc(tr('Grayscale Value-Check'))}</button>
        <button type="button" class="px-opt-pill${opsi.cekSiluet ? ' on' : ''}" data-px-toggle="cekSiluet">${esc(tr('Uji Siluet'))}</button>
      </div>
      <div class="px-opt-note" style="margin-top:4px">${esc(tr('Hanya memengaruhi tampilan sementara — tidak mengubah warna asli karya.'))}</div>
    </div>`;
}

export function renderModalFinishing(proyek, opsi, st, { hist = null, diag = null, warnaPrimerHex = '#41a6f6', warnaSekunderHex = '#1a1c2c', adaSeleksi = false } = {}) {
  const tagAktif = (proyek.tags || []).find(t => t.id === opsi.tagAktifId);
  const scopeLabel = adaSeleksi
    ? tr('Area Seleksi')
    : (st.cakupan === 'semua' ? tr('Semua Frame ({n})', { n: proyek.frame.length })
      : (st.cakupan === 'tag' && tagAktif ? `${tr('Tag')}: ${tagAktif.nama}` : tr('Cel Aktif')));

  return `<div class="px-modal-bg" data-px-modal-tutup>
    <div class="px-modal px-modal-lg px-f7-modal" role="dialog" aria-modal="true" aria-label="${esc(tr('Finishing & Color Mastering'))}">
      <div class="px-modal-h">
        <h3>${ico('i-sparkle')} ${esc(tr('Finishing & Color Mastering'))}</h3>
        <button type="button" class="px-ib-xs" data-px-modal-tutup>${ico('i-x')}</button>
      </div>

      <div class="px-f7-prev-row">
        <div class="px-f7-prev-box">
          <canvas id="px-f7-prev" width="144" height="144"></canvas>
          <button type="button" class="px-f7-ba-btn${st.tampilAsli ? ' on' : ''}" data-px-f7-ba>${st.tampilAsli ? esc(tr('ASLI')) : esc(tr('PRATINJAU'))}</button>
        </div>
        <div class="px-f7-meta">
          <div class="px-tr-sub">${esc(tr('Target'))}: <b>${esc(scopeLabel)}</b></div>
          <label class="px-chk-row">
            <input type="checkbox" id="px-f7-lock"${st.kunciPalet ? ' checked' : ''}>
            <span>${esc(tr('Kunci ke Palet Proyek'))}</span>
          </label>
          <div class="px-seg" style="margin-top:4px">
            <button type="button" class="${st.cakupan === 'cel' ? 'on' : ''}" data-px-f7-scope="cel">${esc(tr('Cel'))}</button>
            <button type="button" class="${st.cakupan === 'semua' ? 'on' : ''}" data-px-f7-scope="semua">${esc(tr('Semua'))}</button>
            <button type="button" class="${st.cakupan === 'tag' ? 'on' : ''}" data-px-f7-scope="tag"${tagAktif ? '' : ' disabled'}>${esc(tr('Tag'))}</button>
          </div>
          <div class="px-f7-quick-checks">
            <button type="button" class="px-opt-pill${opsi.cekGrayscale ? ' on' : ''}" data-px-toggle="cekGrayscale" title="${esc(tr('Grayscale Value-Check'))}">BW</button>
            <button type="button" class="px-opt-pill${opsi.cekSiluet ? ' on' : ''}" data-px-toggle="cekSiluet" title="${esc(tr('Uji Siluet'))}">${esc(tr('Siluet'))}</button>
            <button type="button" class="px-opt-pill${opsi.cekCleanUp ? ' on' : ''}" data-px-toggle="cekCleanUp" title="${esc(tr('Overlay Diagnostik'))}">QA</button>
          </div>
        </div>
      </div>

      <div class="px-seg px-f7-tabs">
        <button type="button" class="${st.tab === 'finishing' ? 'on' : ''}" data-px-f7-tab="finishing">${esc(tr('Finishing'))}</button>
        <button type="button" class="${st.tab === 'warna' ? 'on' : ''}" data-px-f7-tab="warna">${esc(tr('Warna & FX'))}</button>
        <button type="button" class="${st.tab === 'cleanup' ? 'on' : ''}" data-px-f7-tab="cleanup">${esc(tr('Clean-Up'))}</button>
      </div>

      <div class="px-f7-body">
        ${st.tab === 'finishing'
          ? renderTabFinishing(st, warnaPrimerHex, warnaSekunderHex)
          : (st.tab === 'warna'
            ? renderTabWarna(st, hist)
            : renderTabCleanUp(opsi, diag))}
      </div>

      <div class="px-modal-foot">
        <button type="button" class="px-btn-sec" data-px-modal="efek">${esc(tr('Efek Cepat'))}</button>
        <button type="button" class="px-btn-pri" data-px-modal-tutup>${esc(tr('Selesai'))}</button>
      </div>
    </div>
  </div>`;
}
