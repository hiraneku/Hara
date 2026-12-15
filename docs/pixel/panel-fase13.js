/* Studio Piksel Hara — Modal Fase 13 (Texture & World + AI)
   + Floating Reference & Split-View 1:1 Inspector (P13.2). */

import { esc } from '../core/dom.js?v=20261215134451';
import { t as tr } from '../core/i18n.js?v=20261215134451';
import {
  JENIS_TEKSTUR, BIOME_PALET,
  hasilkanPaletMood, ambilPromptLatihanHarian,
  saranNamaLayerDanTag, analisisKritikKarya,
} from './world-ai.js?v=20261215134451';

function ico(id) {
  return `<svg class="ico" aria-hidden="true"><use href="#${id}"/></svg>`;
}

export function renderModalFase13(proyek, opsi, st) {
  const tab = st.tab || 'tekstur';
  let isi = '';

  if (tab === 'tekstur') {
    isi = `
      <div class="px-f11-prev-wrap">
        <canvas id="px-f13-tex-prev" class="px-f11-prev" width="${proyek.lebar}" height="${proyek.tinggi}"></canvas>
        <div class="px-f11-prev-meta">
          <strong>${esc(tr(st.isoMode ? 'Blok Isometrik 2:1' : 'Tekstur Seamless'))}</strong>
          <span>${proyek.lebar}×${proyek.tinggi} · Seed ${st.seed} · Bayer ${st.dither ? 'ON' : 'OFF'}</span>
          <div class="px-f11-chips" style="margin-top:4px">
            <button type="button" class="px-opt-pill${!st.isoMode ? ' on' : ''}" data-px-f13-mode="flat">${esc(tr('Tekstur 2D'))}</button>
            <button type="button" class="px-opt-pill${st.isoMode ? ' on' : ''}" data-px-f13-mode="iso">${esc(tr('Kubus Iso 2:1'))}</button>
          </div>
        </div>
      </div>

      <div class="px-f9-sec">
        <div class="px-f9-ttl">${esc(tr('Pola Prosedural'))}</div>
        <div class="px-f11-chips">
          ${JENIS_TEKSTUR.map(j => `<button type="button" class="px-btn${st.jenis === j.id ? ' px-btn-pri' : ''}" data-px-f13-jenis="${j.id}">${esc(tr(j.nama))}</button>`).join('')}
        </div>
      </div>

      <div class="px-f9-sec">
        <div class="px-f9-ttl">${esc(tr('Palet Biome'))}</div>
        <div class="px-f11-chips">
          ${BIOME_PALET.map(b => `<button type="button" class="px-btn${st.biome === b.id ? ' px-btn-pri' : ''}" data-px-f13-biome="${b.id}">${esc(tr(b.nama))}</button>`).join('')}
        </div>
        <div class="px-row-2" style="margin-top:8px">
          <label class="px-fld"><span>${esc(tr('Skala Pola'))} <b id="px-f13-sk-v">${st.skala}</b></span>
            <input type="range" id="px-f13-sk" min="2" max="10" value="${st.skala}"></label>
          <label class="px-fld"><span>Seed</span>
            <input type="number" id="px-f13-seed" min="1" max="999999" value="${st.seed}"></label>
        </div>
        <div class="px-f11-chips" style="margin-top:8px">
          <button type="button" class="px-opt-pill${st.dither ? ' on' : ''}" data-px-f13-act="tex-dither">Bayer Dither</button>
          <button type="button" class="px-opt-pill${st.shading ? ' on' : ''}" data-px-f13-act="tex-shade">${esc(tr('Shading Iso'))}</button>
          <button type="button" class="px-opt-pill${st.lockPal ? ' on' : ''}" data-px-f13-act="tex-lock">${esc(tr('Pakai Palet Proyek'))}</button>
          <button type="button" class="px-btn" data-px-f13-act="tex-rand">${esc(tr('Acak Seed'))}</button>
        </div>
      </div>

      <div class="px-f8-act-row">
        <button type="button" class="px-btn px-btn-pri" data-px-f13-act="tex-apply">${ico('i-globe')} ${esc(tr(st.isoMode ? 'Tempel Kubus Iso ke Layer Baru' : 'Tempel Tekstur ke Layer Baru'))}</button>
      </div>
    `;
  } else if (tab === 'inspector') {
    isi = `
      <div class="px-f9-sec">
        <div class="px-f9-ttl">${esc(tr('Split-View 1:1 & Referensi Melayang'))}</div>
        <p class="px-f8-note">${esc(tr('Tampilkan panel melayang yang bisa digeser saat menggambar: pratinjau 1:1 ukuran asli serta gambar referensi dengan pipet warna langsung.'))}</p>
        <div class="px-f8-act-row" style="margin-top:10px">
          <button type="button" class="px-btn${opsi.tampilInspector ? ' px-btn-pri' : ''}" data-px-f13-act="insp-toggle">${ico('i-eye')} ${esc(opsi.tampilInspector ? tr('Tutup Inspector Melayang') : tr('Buka Inspector Melayang'))}</button>
          <label class="px-btn">
            ${ico('i-img')} ${esc(tr('Muat Gambar Referensi'))}
            <input type="file" id="px-f13-ref-file" accept="image/*" hidden>
          </label>
          ${st.refUrl ? `<button type="button" class="px-btn danger" data-px-f13-act="insp-ref-clear">${esc(tr('Hapus Referensi'))}</button>` : ''}
        </div>
      </div>

      <div class="px-f9-sec">
        <div class="px-row-2">
          <label class="px-fld"><span>${esc(tr('Skala Split-View'))}</span>
            <select class="px-sel" id="px-f13-isp-sc">
              ${[1, 2, 3, 4].map(s => `<option value="${s}"${st.inspScale === s ? ' selected' : ''}>${s}×</option>`).join('')}
            </select></label>
          <label class="px-fld"><span>${esc(tr('Zoom Referensi'))} <b id="px-f13-irz-v">${st.refZoom.toFixed(1)}×</b></span>
            <input type="range" id="px-f13-irz" min="10" max="40" value="${Math.round(st.refZoom * 10)}"></label>
        </div>
        <div class="px-f11-chips" style="margin-top:8px">
          <button type="button" class="px-opt-pill${st.refGray ? ' on' : ''}" data-px-f13-act="insp-gray">${esc(tr('Referensi Grayscale'))}</button>
          <span class="px-opt-note">${esc(tr('Ketuk gambar referensi untuk ambil warna (pipet).'))}</span>
        </div>
      </div>
    `;
  } else {
    const moodPal = st.moodResult || hasilkanPaletMood(st.moodQuery);
    const daily = ambilPromptLatihanHarian(st.promptOffset);
    const kritik = analisisKritikKarya(proyek);
    const saranNama = saranNamaLayerDanTag(proyek);
    isi = `
      <div class="px-f9-sec">
        <div class="px-f9-ttl">${esc(tr('Generator Palet Mood'))}</div>
        <div class="px-f13-row-inp">
          <input type="text" id="px-f13-mood" class="px-cmd-inp" placeholder="${esc(tr('cth: gua kristal gelap, senja hangat, cyber neon...'))}" value="${esc(st.moodQuery)}">
          <button type="button" class="px-btn px-btn-pri" data-px-f13-act="ai-mood">${esc(tr('Buat'))}</button>
        </div>
        <div class="px-f13-palbar">
          <strong>${esc(moodPal.nama)}</strong>
          <div class="px-f11-ramp">${moodPal.warna.map(hx => `<i style="background:${hx}" title="${hx}"></i>`).join('')}</div>
          <button type="button" class="px-btn" data-px-f13-act="ai-mood-apply">${esc(tr('Pakai Palet'))}</button>
        </div>
      </div>

      <div class="px-f9-sec">
        <div class="px-f9-ttl">${esc(tr('Prompt Latihan Harian'))} · ${daily.tanggal}</div>
        <p class="px-f13-prompt">${esc(daily.prompt)}</p>
        <div class="px-f8-act-row">
          <button type="button" class="px-btn" data-px-f13-act="ai-prompt-next">${esc(tr('Prompt Lain'))} (${daily.indeks}/${daily.total})</button>
          <button type="button" class="px-btn" data-px-f13-act="ai-autoname">${esc(tr('Auto-Nama Layer'))} (${saranNama.layer.length})</button>
        </div>
      </div>

      <div class="px-f9-sec">
        <div class="px-f9-ttl">${esc(tr('Kritik Siluet & Kontras'))} · <b class="px-f13-score">${kritik.skor}/100</b></div>
        <div class="px-f13-stats">
          <span>${esc(tr('Isi Siluet'))}: <b>${kritik.rasioIsi}%</b></span>
          <span>${esc(tr('Kontras'))}: <b>${kritik.kontras}%</b></span>
          <span>${esc(tr('Warna'))}: <b>${kritik.warnaUnik}</b></span>
          <span>Orphan: <b>${kritik.orphan}</b></span>
        </div>
        <ul class="px-f13-tips">
          ${kritik.saran.map(s => `<li>${esc(s)}</li>`).join('')}
        </ul>
        <div class="px-f8-act-row">
          <button type="button" class="px-btn px-btn-pri" data-px-f13-act="ai-ask">${ico('i-brain')} ${esc(tr('Tanya AI Hara'))}</button>
        </div>
        ${st.aiReply ? `<div class="px-f13-reply"><small>${esc(st.aiSumber === 'ai-hara' ? 'AI Hara' : tr('Analisis Offline'))}</small><p>${esc(st.aiReply)}</p></div>` : ''}
      </div>
    `;
  }

  return `
    <div class="px-modal-bg" data-px-modal-tutup>
      <div class="px-modal px-f13-modal" role="dialog" aria-modal="true" aria-label="${esc(tr('Texture, World & AI'))}">
        <div class="px-modal-h">
          <h3>${ico('i-globe')} ${esc(tr('Texture, World & AI'))}</h3>
          <button type="button" class="px-ib" data-px-modal-tutup>${ico('i-x')}</button>
        </div>
        <div class="px-seg px-f11-tabs">
          <button type="button" class="${tab === 'tekstur' ? 'on' : ''}" data-px-f13-tab="tekstur">${esc(tr('Tekstur & Iso'))}</button>
          <button type="button" class="${tab === 'inspector' ? 'on' : ''}" data-px-f13-tab="inspector">Inspector</button>
          <button type="button" class="${tab === 'ai' ? 'on' : ''}" data-px-f13-tab="ai">AI Studio</button>
        </div>
        <div class="px-modal-b">${isi}</div>
      </div>
    </div>
  `;
}

/** Floating draggable Split-View 1:1 & Reference Inspector di dalam viewport kanvas. */
export function renderInspectorHtml(proyek, opsi, st) {
  if (!proyek) return '';
  const pxW = Math.min(128, Math.max(24, proyek.lebar * (st.inspScale || 1)));
  const pxH = Math.min(128, Math.max(24, proyek.tinggi * (st.inspScale || 1)));
  return `
    <aside class="px-insp" id="px-insp" style="left:${st.inspX}px;top:${st.inspY}px" ${opsi.tampilInspector ? '' : 'hidden'}>
      <div class="px-insp-h" data-px-insp-drag>
        <span>${esc(tr('Split 1:1 & Ref'))}</span>
        <div>
          <button type="button" class="px-ib-xs" data-px-insp-scale title="${esc(tr('Ubah skala'))}">${st.inspScale || 1}×</button>
          <button type="button" class="px-ib-xs" data-px-insp-close aria-label="${esc(tr('Tutup'))}">${ico('i-x')}</button>
        </div>
      </div>
      <div class="px-insp-b">
        <canvas id="px-insp-1x" class="px-insp-cv" width="${proyek.lebar}" height="${proyek.tinggi}" style="width:${pxW}px;height:${pxH}px"></canvas>
        ${st.refUrl ? `
          <div class="px-insp-ref-wrap">
            <canvas id="px-insp-ref" class="px-insp-ref${st.refGray ? ' gray' : ''}" title="${esc(tr('Ketuk untuk ambil warna'))}"></canvas>
          </div>
        ` : `<button type="button" class="px-btn px-insp-up" data-px-insp-open>${ico('i-img')} ${esc(tr('Muat Ref'))}</button>`}
      </div>
    </aside>
  `;
}
