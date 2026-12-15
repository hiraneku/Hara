/* Renderer UI Fase 4 Bagian 2 Studio Foto:
   - F4.5: Panel Efek Optik & Analog (Tilt-Shift/Bokeh Blur, Light Leak, Film Date Stamp)
   - F4.7: Kartu Watermark Preset Sekali Simpan (1-ketuk & Pola Miring Transparan)
   - F4.8: Modal Info Foto & EXIF (Kamera, Lensa, ISO, Shutter, Tanggal, + Status Bersih GPS) */

import { esc } from '../core/dom.js?v=20261215142158';
import { t as tr } from '../core/i18n.js?v=20261215142158';
import {
  LEAK_PRESET, FLARE_PRESET, CERMIN_MODE, GAYA_ARTISTIK, WARNA_COLOR_POP,
  SCAN_DOKUMEN_MODE, GRADIEN_BINGKAI, dimensiOutput,
} from './logika.js?v=20261215142158';
import { LANGIT_PRESET, AI_ILUSTRASI_OPSI } from './ai-kreatif.js?v=20261215142158';
import { RELIGHT_PRESET } from './ai-lanjut.js?v=20261215142158';
import { ANAMORF_WARNA, MANGA_MODE, VISI_MODE } from './optik-bioskop.js?v=20261215142158';
import { infoPipelineGpu } from './mesin.js?v=20261215142158';
import { tutupDialogFoto } from './panel-ekspor.js?v=20261215142158';
import { ikon } from './ikon.js?v=20261215142158';

const WARNA_TANGGAL = ['#ff7b29', '#ef4444', '#facc15', '#ffffff'];
const WARNA_WM = ['#ffffff', '#000000', '#facc15', '#93c5fd'];

/* ── F4.5 + F5.5: Panel Efek Optik, Analog, Distorsi, & Artistik ── */
export function renderPanelEfek(resep, ui) {
  const e = resep.efek;
  const sub = ui.efekSub || 'bokeh';
  const cahayaBerubah = (e.leakJenis !== 'tanpa' && e.leakKuat > 0) || e.bloomKuat > 0 || e.debuKuat > 0 || (e.flareJenis !== 'tanpa' && e.flareKuat > 0) || (e.halasiKuat || 0) > 0 || (e.grainFilmKuat || 0) > 0 || (e.anamorfKuat || 0) > 0 || (e.ortonKuat || 0) > 0;
  const distorsiBerubah = e.rgbSplit > 0 || e.cermin !== 'tanpa' || (e.airKuat || 0) > 0 || (e.tinyPlanetKuat || 0) > 0 || (e.vhsKuat || 0) > 0 || (e.glitchKuat || 0) > 0;
  const artistikBerubah = e.colorPopAktif || e.gayaJenis !== 'tanpa' || e.aiIlustrasiJenis !== 'tanpa' || (e.aiWarnaBwKuat || 0) > 0 || (e.mangaMode && e.mangaMode !== 'tanpa') || (e.visiMode && e.visiMode !== 'tanpa');
  const cerdasBerubah = e.scanDokumen !== 'tanpa' || e.chromaAktif || (!!e.aiSubjekMask && e.aiSubjekMode !== 'asli') || (e.aiMalamKuat || 0) > 0 || (!!e.aiDepthMask && ((e.aiDepthBlur || 0) > 0 || (e.aiDepthKabut || 0) > 0)) || (!!e.aiLangitMask && e.aiLangitPreset !== 'asli');

  const subNav = `<div class="ft-param-strip">
    <button type="button" class="ft-pill${sub === 'bokeh' ? ' on' : ''}${e.bokehJenis !== 'tanpa' && e.bokehKuat > 0 ? ' berubah' : ''}" data-ft-efek-sub="bokeh">${tr('Bokeh / Tilt-Shift')}</button>
    <button type="button" class="ft-pill${sub === 'leak' ? ' on' : ''}${cahayaBerubah ? ' berubah' : ''}" data-ft-efek-sub="leak">${tr('Light Leak & Film')}</button>
    <button type="button" class="ft-pill${sub === 'distorsi' ? ' on' : ''}${distorsiBerubah ? ' berubah' : ''}" data-ft-efek-sub="distorsi">${tr('Distorsi')}</button>
    <button type="button" class="ft-pill${sub === 'artistik' ? ' on' : ''}${artistikBerubah ? ' berubah' : ''}" data-ft-efek-sub="artistik">${tr('Artistik')}</button>
    <button type="button" class="ft-pill${sub === 'cerdas' ? ' on' : ''}${cerdasBerubah ? ' berubah' : ''}" data-ft-efek-sub="cerdas">${tr('Pindai & Latar')}</button>
    <button type="button" class="ft-pill${sub === 'tanggal' ? ' on' : ''}${e.tanggalAktif ? ' berubah' : ''}" data-ft-efek-sub="tanggal">${tr('Tanggal Film')}</button>
  </div>`;

  if (sub === 'bokeh') {
    return `<div class="ft-panel-isi">
      ${subNav}
      <div class="ft-strip-chip">
        ${[
          { id: 'tanpa',  label: 'Tanpa' },
          { id: 'radial', label: 'Fokus Radial' },
          { id: 'linear', label: 'Tilt-Shift Linear' },
        ].map(m => `<button type="button" class="ft-chip${e.bokehJenis === m.id ? ' on' : ''}" data-ft-efek-bokeh="${m.id}">${tr(m.label)}</button>`).join('')}
      </div>
      ${e.bokehJenis !== 'tanpa' ? `<div class="${e.bokehJenis === 'linear' ? 'ft-grid-slider-3' : 'ft-grid-slider-2'}">
        <label class="ft-mini-sl">
          <span>${tr('Kekuatan')} <b data-ft-val-bkuat>${e.bokehKuat}%</b></span>
          <input class="ft-slider" type="range" data-ft-efek-sl="bokehKuat" min="0" max="100" step="1" value="${e.bokehKuat}">
        </label>
        <label class="ft-mini-sl">
          <span>${tr('Area fokus')} <b data-ft-val-buk>${e.bokehUkuran}%</b></span>
          <input class="ft-slider" type="range" data-ft-efek-sl="bokehUkuran" min="10" max="80" step="1" value="${e.bokehUkuran}">
        </label>
        ${e.bokehJenis === 'linear' ? `<label class="ft-mini-sl">
          <span>${tr('Sudut')} <b data-ft-val-bsud>${e.bokehSudut}°</b></span>
          <input class="ft-slider" type="range" data-ft-efek-sl="bokehSudut" min="-90" max="90" step="1" value="${e.bokehSudut}">
        </label>` : ''}
      </div>
      <small class="ft-kurva-tip">${tr('Ketuk atau seret foto untuk memindahkan titik fokus bokeh.')}</small>` : `<small class="ft-kurva-tip">${tr('Ciptakan efek fokus dangkal ala kamera lensa bukaan besar f/1.4.')}</small>`}
    </div>`;
  }

  if (sub === 'leak') {
    return `<div class="ft-panel-isi">
      ${subNav}
      <div class="ft-strip-chip">
        ${LEAK_PRESET.map(p => `<button type="button" class="ft-chip${e.leakJenis === p.id ? ' on' : ''}" data-ft-efek-leak="${p.id}">${tr(p.label)}</button>`).join('')}
        <span class="ft-pemisah"></span>
        ${FLARE_PRESET.map(f => `<button type="button" class="ft-chip${e.flareJenis === f.id ? ' on' : ''}" data-ft-efek-flare="${f.id}">${f.id === 'tanpa' ? tr('Tanpa Flare') : tr(f.label)}</button>`).join('')}
      </div>
      <div class="ft-grid-slider-2">
        <label class="ft-mini-sl">
          <span>${tr('CineBloom Glow')} <b data-ft-val-bloom>${e.bloomKuat}%</b></span>
          <input class="ft-slider" type="range" data-ft-efek-sl="bloomKuat" min="0" max="100" step="1" value="${e.bloomKuat}">
        </label>
        <label class="ft-mini-sl">
          <span>${tr('Debu & Goresan')} <b data-ft-val-debu>${e.debuKuat}%</b></span>
          <input class="ft-slider" type="range" data-ft-efek-sl="debuKuat" min="0" max="100" step="1" value="${e.debuKuat}">
        </label>
      </div>
      <div class="ft-ai-blok">
        <div class="ft-grid-slider-2">
          <label class="ft-mini-sl">
            <span>${tr('True Halation Film')} <b data-ft-val-halasi>${e.halasiKuat || 0}%</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="halasiKuat" min="0" max="100" step="1" value="${e.halasiKuat || 0}">
          </label>
          <label class="ft-mini-sl">
            <span>${tr('Organic Film Grain')} <b data-ft-val-gfilm>${e.grainFilmKuat || 0}%</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="grainFilmKuat" min="0" max="100" step="1" value="${e.grainFilmKuat || 0}">
          </label>
        </div>
        ${(e.halasiKuat || 0) > 0 ? `<div class="ft-grid-slider-2">
          <label class="ft-mini-sl">
            <span>${tr('Ambang Halasi')} <b data-ft-val-halamb>${e.halasiAmbang ?? 205}</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="halasiAmbang" min="150" max="250" step="1" value="${e.halasiAmbang ?? 205}">
          </label>
          <label class="ft-mini-sl">
            <span>${tr('Radius Halasi')} <b data-ft-val-halrad>${e.halasiRadius ?? 10}</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="halasiRadius" min="2" max="24" step="1" value="${e.halasiRadius ?? 10}">
          </label>
        </div>` : ''}
        ${(e.grainFilmKuat || 0) > 0 ? `<div class="ft-grid-slider-2">
          <label class="ft-mini-sl">
            <span>${tr('Ukuran Butiran')} <b data-ft-val-gfilmuk>${e.grainFilmUkuran ?? 2}</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="grainFilmUkuran" min="1" max="4" step="1" value="${e.grainFilmUkuran ?? 2}">
          </label>
          <label class="ft-mini-sl">
            <span>${tr('Warna Butiran (C-41)')} <b data-ft-val-gfilmwr>${e.grainFilmWarna ?? 35}%</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="grainFilmWarna" min="0" max="100" step="1" value="${e.grainFilmWarna ?? 35}">
          </label>
        </div>` : ''}
      </div>
      ${(e.leakJenis !== 'tanpa' || e.flareJenis !== 'tanpa') ? `<div class="ft-grid-slider-2">
        ${e.leakJenis !== 'tanpa' ? `<label class="ft-mini-sl">
          <span>${tr('Intensitas cahaya')} <b data-ft-val-lkuat>${e.leakKuat}%</b></span>
          <input class="ft-slider" type="range" data-ft-efek-sl="leakKuat" min="0" max="100" step="1" value="${e.leakKuat}">
        </label>` : ''}
        ${e.flareJenis !== 'tanpa' ? `<label class="ft-mini-sl">
          <span>${tr('Kekuatan Flare')} <b data-ft-val-fkuat>${e.flareKuat}%</b></span>
          <input class="ft-slider" type="range" data-ft-efek-sl="flareKuat" min="0" max="100" step="1" value="${e.flareKuat}">
        </label>` : ''}
      </div>` : ''}
      ${e.flareJenis !== 'tanpa' ? `<small class="ft-kurva-tip">${tr('Ketuk atau seret foto untuk memindahkan posisi sinar flare.')}</small>` : ''}
      <div class="ft-ai-blok">
        <div class="ft-grid-slider-2">
          <label class="ft-mini-sl">
            <span>${tr('Anamorphic Flare')} <b data-ft-val-anamorf>${e.anamorfKuat || 0}%</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="anamorfKuat" min="0" max="100" step="1" value="${e.anamorfKuat || 0}">
          </label>
          <label class="ft-mini-sl">
            <span>${tr('Orton Glow')} <b data-ft-val-orton>${e.ortonKuat || 0}%</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="ortonKuat" min="0" max="100" step="1" value="${e.ortonKuat || 0}">
          </label>
        </div>
        ${(e.anamorfKuat || 0) > 0 ? `<div class="ft-strip-chip">
          ${ANAMORF_WARNA.map(w => `<button type="button" class="ft-chip${(e.anamorfWarna || 'biru') === w.id ? ' on' : ''}" data-ft-efek-anamorf="${w.id}">${tr(w.label)}</button>`).join('')}
        </div>` : ''}
      </div>
    </div>`;
  }

  if (sub === 'distorsi') {
    return `<div class="ft-panel-isi">
      ${subNav}
      <div class="ft-strip-chip">
        ${CERMIN_MODE.map(m => `<button type="button" class="ft-chip${e.cermin === m.id ? ' on' : ''}" data-ft-efek-cermin="${m.id}">${tr(m.label)}</button>`).join('')}
      </div>
      <div class="ft-slider-grup">
        <div class="ft-slider-kepala">
          <span class="ft-slider-nama">${tr('Chromatic / RGB Split')}</span>
          <strong data-ft-val-rgb>${e.rgbSplit}%</strong>
        </div>
        <input class="ft-slider" type="range" data-ft-efek-sl="rgbSplit" min="0" max="100" step="1" value="${e.rgbSplit}">
      </div>
      <div class="ft-ai-blok">
        <div class="ft-grid-slider-2">
          <label class="ft-mini-sl">
            <span>${tr('Pantulan Air Beriak')} <b data-ft-val-airk>${e.airKuat || 0}%</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="airKuat" min="0" max="100" step="1" value="${e.airKuat || 0}">
          </label>
          <label class="ft-mini-sl">
            <span>${tr('Tiny Planet 360°')} <b data-ft-val-tpk>${e.tinyPlanetKuat || 0}%</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="tinyPlanetKuat" min="0" max="100" step="1" value="${e.tinyPlanetKuat || 0}">
          </label>
        </div>
        ${(e.airKuat || 0) > 0 ? `<label class="ft-mini-sl">
          <span>${tr('Garis Horizon Air')} <b data-ft-val-airh>${e.airHorizon ?? 58}%</b></span>
          <input class="ft-slider" type="range" data-ft-efek-sl="airHorizon" min="25" max="85" step="1" value="${e.airHorizon ?? 58}">
        </label>` : ''}
        ${(e.tinyPlanetKuat || 0) > 0 ? `<label class="ft-mini-sl">
          <span>${tr('Putar Tiny Planet')} <b data-ft-val-tpp>${e.tinyPlanetPutar ?? 0}°</b></span>
          <input class="ft-slider" type="range" data-ft-efek-sl="tinyPlanetPutar" min="-180" max="180" step="1" value="${e.tinyPlanetPutar ?? 0}">
        </label>` : ''}
        <div class="ft-grid-slider-2">
          <label class="ft-mini-sl">
            <span>${tr('VHS Camcorder')} <b data-ft-val-vhs>${e.vhsKuat || 0}%</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="vhsKuat" min="0" max="100" step="1" value="${e.vhsKuat || 0}">
          </label>
          <label class="ft-mini-sl">
            <span>${tr('Glitch Slice')} <b data-ft-val-glitch>${e.glitchKuat || 0}%</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="glitchKuat" min="0" max="100" step="1" value="${e.glitchKuat || 0}">
          </label>
        </div>
      </div>
      <small class="ft-kurva-tip">${tr('Geser RGB Split di atas 55% untuk aksen glitch sinematik, atau pilih refleksi cermin & kaleidoskop.')}</small>
    </div>`;
  }

  if (sub === 'artistik') {
    return `<div class="ft-panel-isi">
      ${subNav}
      <div class="ft-strip-chip">
        <button type="button" class="ft-chip${e.colorPopAktif ? ' on' : ''}" data-ft-efek-pop="toggle">
          ${ikon(e.colorPopAktif ? 'centang' : 'efek')} ${tr('Color Pop')}
        </button>
        ${e.colorPopAktif ? WARNA_COLOR_POP.map(c => `<button type="button" class="ft-warna-dot${e.colorPopHue === c.hue ? ' on' : ''}" data-ft-efek-pophue="${c.hue}" style="background:${c.hex}" title="${tr(c.label)}" aria-label="${tr(c.label)}"></button>`).join('') : ''}
        <span class="ft-pemisah"></span>
        ${GAYA_ARTISTIK.map(g => `<button type="button" class="ft-chip${e.gayaJenis === g.id ? ' on' : ''}" data-ft-efek-gaya="${g.id}">${tr(g.label)}</button>`).join('')}
      </div>
      ${(e.colorPopAktif || e.gayaJenis !== 'tanpa') ? `<div class="ft-grid-slider-2">
        ${e.colorPopAktif ? `<label class="ft-mini-sl">
          <span>${tr('Rentang warna')} <b data-ft-val-popr>${e.colorPopRentang}°</b></span>
          <input class="ft-slider" type="range" data-ft-efek-sl="colorPopRentang" min="12" max="90" step="1" value="${e.colorPopRentang}">
        </label>` : ''}
        ${e.gayaJenis !== 'tanpa' ? `<label class="ft-mini-sl">
          <span>${tr('Intensitas gaya')} <b data-ft-val-gkuat>${e.gayaKuat}%</b></span>
          <input class="ft-slider" type="range" data-ft-efek-sl="gayaKuat" min="10" max="100" step="1" value="${e.gayaKuat}">
        </label>` : ''}
      </div>` : `<small class="ft-kurva-tip">${tr('Aktifkan Color Pop agar hanya 1 warna tetap hidup, atau ubah foto jadi Pixel Art, Halftone, & Sketsa Pensil.')}</small>`}
      <div class="ft-ai-blok">
        <div class="ft-strip-chip">
          ${AI_ILUSTRASI_OPSI.map(g => `<button type="button" class="ft-chip${e.aiIlustrasiJenis === g.id ? ' on' : ''}" data-ft-ai-ilustrasi="${g.id}">${tr(g.label)}</button>`).join('')}
        </div>
        <div class="ft-grid-slider-2">
          ${e.aiIlustrasiJenis !== 'tanpa' ? `<label class="ft-mini-sl">
            <span>${tr('Intensitas Ilustrasi AI')} <b data-ft-val-aiilus>${e.aiIlustrasiKuat}%</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="aiIlustrasiKuat" min="10" max="100" step="1" value="${e.aiIlustrasiKuat}">
          </label>` : ''}
          <label class="ft-mini-sl">
            <span>${tr('Warnai Foto B&W AI')} <b data-ft-val-aibw>${e.aiWarnaBwKuat || 0}%</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="aiWarnaBwKuat" min="0" max="100" step="1" value="${e.aiWarnaBwKuat || 0}">
          </label>
        </div>
      </div>
      <div class="ft-ai-blok">
        <div class="ft-strip-chip">
          ${MANGA_MODE.map(m => `<button type="button" class="ft-chip${(e.mangaMode || 'tanpa') === m.id ? ' on' : ''}" data-ft-efek-manga="${m.id}">${m.id === 'tanpa' ? tr('Tanpa Manga') : tr(m.label)}</button>`).join('')}
          <span class="ft-pemisah"></span>
          ${VISI_MODE.map(v => `<button type="button" class="ft-chip${(e.visiMode || 'tanpa') === v.id ? ' on' : ''}" data-ft-efek-visi="${v.id}">${v.id === 'tanpa' ? tr('Normal') : tr(v.label)}</button>`).join('')}
        </div>
        ${((e.mangaMode && e.mangaMode !== 'tanpa') || (e.visiMode && e.visiMode !== 'tanpa')) ? `<div class="ft-grid-slider-2">
          ${(e.mangaMode && e.mangaMode !== 'tanpa') ? `<label class="ft-mini-sl">
            <span>${tr('Kekuatan Manga')} <b data-ft-val-mangak>${e.mangaKuat ?? 75}%</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="mangaKuat" min="10" max="100" step="1" value="${e.mangaKuat ?? 75}">
          </label>` : ''}
          ${(e.visiMode && e.visiMode !== 'tanpa') ? `<label class="ft-mini-sl">
            <span>${tr('Intensitas Visi')} <b data-ft-val-visik>${e.visiKuat ?? 85}%</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="visiKuat" min="10" max="100" step="1" value="${e.visiKuat ?? 85}">
          </label>` : ''}
        </div>` : ''}
      </div>
    </div>`;
  }

  if (sub === 'cerdas') {
    const gantiOpsi = [
      { id: 'transparan', label: 'Transparan' },
      { id: '#dc2626',    label: 'Merah' },
      { id: '#1d4ed8',    label: 'Biru' },
      { id: '#ffffff',    label: 'Putih' },
    ];
    const modeAiOpsi = [
      { id: 'asli',    label: 'Asli' },
      { id: 'hapus',   label: 'Hapus Latar' },
      { id: 'bokeh',   label: 'Bokeh AI' },
      { id: 'warna',   label: 'Warna' },
      { id: 'gradien', label: 'Gradien' },
    ];
    const warnaAiCepat = ['#ffffff', '#000000', '#dc2626', '#1d4ed8', '#f5f0e6'];
    const adaMaskAi = !!e.aiSubjekMask;
    return `<div class="ft-panel-isi">
      ${subNav}
      <div class="ft-ai-blok">
        <div class="ft-strip-chip">
          <button type="button" class="ft-chip ft-chip-aksen${adaMaskAi ? ' on' : ''}" data-ft-ai-subjek="deteksi">
            ${ikon('efek')} ${tr(adaMaskAi ? 'Deteksi Ulang AI' : 'Subjek AI (Hapus Latar / Bokeh)')}
          </button>
          <button type="button" class="ft-chip" data-ft-ai-subjek="color-pop">${tr('Color Pop Subjek')}</button>
          <button type="button" class="ft-chip" data-ft-aksi="pusat-ai">${tr('Pusat Model AI')}</button>
          ${adaMaskAi ? `<button type="button" class="ft-chip" data-ft-ai-subjek="hapus-mask">${tr('Reset AI')}</button>` : ''}
        </div>
        ${adaMaskAi ? `<div class="ft-strip-chip">
          ${modeAiOpsi.map(m => `<button type="button" class="ft-chip${e.aiSubjekMode === m.id ? ' on' : ''}" data-ft-ai-mode="${m.id}">${tr(m.label)}</button>`).join('')}
        </div>
        ${e.aiSubjekMode === 'warna' ? `<div class="ft-warna-baris">
          ${warnaAiCepat.map(w => `<button type="button" class="ft-warna-dot${e.aiSubjekWarna === w ? ' on' : ''}" data-ft-ai-warna="${w}" style="--c:${w}" aria-label="${w}"></button>`).join('')}
          <input type="color" class="ft-color-pick" data-ft-ai-warna-pick value="${esc(e.aiSubjekWarna)}" aria-label="${tr('Warna latar AI')}">
        </div>` : ''}
        ${e.aiSubjekMode === 'gradien' ? `<div class="ft-strip-chip">
          ${GRADIEN_BINGKAI.map(g => `<button type="button" class="ft-chip${e.aiSubjekGradien === g.id ? ' on' : ''}" data-ft-ai-gradien="${g.id}">${tr(g.label)}</button>`).join('')}
        </div>` : ''}
        ${e.aiSubjekMode !== 'asli' ? `<div class="ft-grid-slider-2">
          ${e.aiSubjekMode === 'bokeh' ? `<label class="ft-mini-sl">
            <span>${tr('Kekuatan Bokeh AI')} <b data-ft-val-aibokeh>${e.aiSubjekBokeh}%</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="aiSubjekBokeh" min="5" max="100" step="1" value="${e.aiSubjekBokeh}">
          </label>` : ''}
          <label class="ft-mini-sl">
            <span>${tr('Halus tepi')} <b data-ft-val-aifeather>${e.aiSubjekFeather}</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="aiSubjekFeather" min="0" max="20" step="1" value="${e.aiSubjekFeather}">
          </label>
          <label class="ft-mini-sl">
            <span>${tr('Koreksi tepi')} <b data-ft-val-aikor>${e.aiSubjekKoreksi > 0 ? `+${e.aiSubjekKoreksi}` : e.aiSubjekKoreksi}</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="aiSubjekKoreksi" min="-6" max="6" step="1" value="${e.aiSubjekKoreksi}">
          </label>
          ${['warna', 'gradien', 'bokeh'].includes(e.aiSubjekMode) ? `<label class="ft-mini-sl">
            <span>${tr('Bayangan Realistis AI')} <b data-ft-val-aibay>${e.aiBayanganKuat || 0}%</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="aiBayanganKuat" min="0" max="100" step="1" value="${e.aiBayanganKuat || 0}">
          </label>` : ''}
        </div>
        ${['warna', 'gradien', 'bokeh'].includes(e.aiSubjekMode) && (e.aiBayanganKuat || 0) > 0 ? `<div class="ft-grid-slider-3">
          <label class="ft-mini-sl">
            <span>${tr('Arah Cahaya')} <b data-ft-val-aibaysud>${(e.aiBayanganSudut ?? 25) > 0 ? '+' : ''}${e.aiBayanganSudut ?? 25}°</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="aiBayanganSudut" min="-80" max="80" step="1" value="${e.aiBayanganSudut ?? 25}">
          </label>
          <label class="ft-mini-sl">
            <span>${tr('Panjang Bayangan')} <b data-ft-val-aibaypj>${e.aiBayanganPanjang ?? 45}%</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="aiBayanganPanjang" min="10" max="100" step="1" value="${e.aiBayanganPanjang ?? 45}">
          </label>
          <label class="ft-mini-sl">
            <span>${tr('Kelembutan Bayangan')} <b data-ft-val-aibaylmb>${e.aiBayanganLembut ?? 14}</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="aiBayanganLembut" min="2" max="40" step="1" value="${e.aiBayanganLembut ?? 14}">
          </label>
        </div>` : ''}` : ''}` : ''}
        <div class="ft-strip-chip">
          <button type="button" class="ft-chip" data-ft-ai-upscale="2">${ikon('efek')} ${tr('Perbesar AI 2×')}</button>
          <button type="button" class="ft-chip" data-ft-ai-upscale="4">${ikon('efek')} ${tr('Perbesar AI 4×')}</button>
          <button type="button" class="ft-chip${e.aiDepthMask ? ' on' : ''}" data-ft-ai-depth>${ikon('efek')} ${tr('Depth 3D AI')}</button>
          <button type="button" class="ft-chip${e.aiLangitMask ? ' on' : ''}" data-ft-ai-langit>${ikon('efek')} ${tr('Langit AI')}</button>
        </div>
        ${e.aiDepthMask ? `<div class="ft-grid-slider-3">
          <label class="ft-mini-sl">
            <span>${tr('Lens Blur 3D')} <b data-ft-val-aidblur>${e.aiDepthBlur || 0}%</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="aiDepthBlur" min="0" max="100" step="1" value="${e.aiDepthBlur || 0}">
          </label>
          <label class="ft-mini-sl">
            <span>${tr('Titik Fokus')} <b data-ft-val-aidfok>${e.aiDepthFokus ?? 75}%</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="aiDepthFokus" min="0" max="100" step="1" value="${e.aiDepthFokus ?? 75}">
          </label>
          <label class="ft-mini-sl">
            <span>${tr('Kabut 3D')} <b data-ft-val-aidkab>${e.aiDepthKabut || 0}%</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="aiDepthKabut" min="0" max="100" step="1" value="${e.aiDepthKabut || 0}">
          </label>
        </div>` : ''}
        ${e.aiLangitMask ? `<div class="ft-strip-chip">
          ${LANGIT_PRESET.map(p => `<button type="button" class="ft-chip${e.aiLangitPreset === p.id ? ' on' : ''}" data-ft-ai-langit-preset="${p.id}">${tr(p.label)}</button>`).join('')}
        </div>
        ${e.aiLangitPreset !== 'asli' ? `<div class="ft-slider-grup">
          <div class="ft-slider-kepala">
            <span class="ft-slider-nama">${tr('Kekuatan Langit')}</span>
            <strong data-ft-val-ailangit>${e.aiLangitKuat ?? 85}%</strong>
          </div>
          <input class="ft-slider" type="range" data-ft-efek-sl="aiLangitKuat" min="10" max="100" step="1" value="${e.aiLangitKuat ?? 85}">
        </div>` : ''}` : ''}
        <div class="ft-slider-grup">
          <div class="ft-slider-kepala">
            <span class="ft-slider-nama">${tr('AI Foto Malam (Zero-DCE)')}</span>
            <strong data-ft-val-aimalam>${e.aiMalamKuat || 0}%</strong>
          </div>
          <input class="ft-slider" type="range" data-ft-efek-sl="aiMalamKuat" min="0" max="100" step="1" value="${e.aiMalamKuat || 0}">
        </div>
        <div class="ft-ai-blok">
          <div class="ft-strip-chip">
            <strong class="ft-kurva-tip" style="margin:0">${tr('AI 3D Relight (Lampu Virtual)')}</strong>
            <input type="color" class="ft-color-pick" data-ft-ai-relight-warna value="${esc(e.aiRelightWarna || '#fff4e6')}" aria-label="${tr('Warna lampu 3D')}">
            ${RELIGHT_PRESET.map(p => `<button type="button" class="ft-chip" data-ft-ai-relight-preset="${p.id}">${tr(p.label)}</button>`).join('')}
          </div>
          <div class="ft-grid-slider-2">
            <label class="ft-mini-sl">
              <span>${tr('Lampu 3D')} <b data-ft-val-airelk>${e.aiRelightKuat || 0}%</b></span>
              <input class="ft-slider" type="range" data-ft-efek-sl="aiRelightKuat" min="0" max="100" step="1" value="${e.aiRelightKuat || 0}">
            </label>
            <label class="ft-mini-sl">
              <span>${tr('Redup Sekitar')} <b data-ft-val-airelamb>${e.aiRelightAmbient ?? 40}%</b></span>
              <input class="ft-slider" type="range" data-ft-efek-sl="aiRelightAmbient" min="0" max="100" step="1" value="${e.aiRelightAmbient ?? 40}">
            </label>
          </div>
          ${(e.aiRelightKuat || 0) > 0 ? `<div class="ft-grid-slider-2">
            <label class="ft-mini-sl">
              <span>${tr('Posisi Lampu X')} <b data-ft-val-airelx>${Math.round((e.aiRelightX ?? 0.25) * 100)}%</b></span>
              <input class="ft-slider" type="range" data-ft-efek-sl="aiRelightX" min="0" max="100" step="1" value="${Math.round((e.aiRelightX ?? 0.25) * 100)}">
            </label>
            <label class="ft-mini-sl">
              <span>${tr('Posisi Lampu Y')} <b data-ft-val-airely>${Math.round((e.aiRelightY ?? 0.22) * 100)}%</b></span>
              <input class="ft-slider" type="range" data-ft-efek-sl="aiRelightY" min="0" max="100" step="1" value="${Math.round((e.aiRelightY ?? 0.22) * 100)}">
            </label>
          </div>` : ''}
        </div>
        <div class="ft-ai-blok">
          <div class="ft-strip-chip">
            <strong class="ft-kurva-tip" style="margin:0">${tr('Restorasi Optik AI (Anti-Goyang & Silau)')}</strong>
            ${(e.aiDeblurKuat || 0) > 0 ? `<button type="button" class="ft-chip" data-ft-ai-deblur-auto>${tr('Sudut Auto')}</button>` : ''}
          </div>
          <div class="ft-grid-slider-3">
            <label class="ft-mini-sl">
              <span>${tr('Anti-Goyang (Deblur)')} <b data-ft-val-aideb>${e.aiDeblurKuat || 0}%</b></span>
              <input class="ft-slider" type="range" data-ft-efek-sl="aiDeblurKuat" min="0" max="100" step="1" value="${e.aiDeblurKuat || 0}">
            </label>
            <label class="ft-mini-sl">
              <span>${tr('Hapus Silau & Pantulan')} <b data-ft-val-aiglare>${e.aiGlareKuat || 0}%</b></span>
              <input class="ft-slider" type="range" data-ft-efek-sl="aiGlareKuat" min="0" max="100" step="1" value="${e.aiGlareKuat || 0}">
            </label>
            <label class="ft-mini-sl">
              <span>${tr('Anti-Moiré Layar')} <b data-ft-val-aimoire>${e.aiMoireKuat || 0}%</b></span>
              <input class="ft-slider" type="range" data-ft-efek-sl="aiMoireKuat" min="0" max="100" step="1" value="${e.aiMoireKuat || 0}">
            </label>
          </div>
          ${(e.aiDeblurKuat || 0) > 0 ? `<div class="ft-grid-slider-2">
            <label class="ft-mini-sl">
              <span>${tr('Jejak Goyang')} <b data-ft-val-aidebpj>${e.aiDeblurPanjang ?? 7}px</b></span>
              <input class="ft-slider" type="range" data-ft-efek-sl="aiDeblurPanjang" min="3" max="19" step="2" value="${e.aiDeblurPanjang ?? 7}">
            </label>
            <label class="ft-mini-sl">
              <span>${tr('Sudut Goyang')} <b data-ft-val-aidebsud>${(e.aiDeblurSudut ?? -1) < 0 ? tr('Auto') : `${e.aiDeblurSudut}°`}</b></span>
              <input class="ft-slider" type="range" data-ft-efek-sl="aiDeblurSudut" min="0" max="180" step="5" value="${(e.aiDeblurSudut ?? -1) < 0 ? 0 : e.aiDeblurSudut}">
            </label>
          </div>` : ''}
        </div>
      </div>
      <div class="ft-strip-chip">
        ${SCAN_DOKUMEN_MODE.map(m => `<button type="button" class="ft-chip${e.scanDokumen === m.id ? ' on' : ''}" data-ft-efek-scan="${m.id}">${tr(m.label)}</button>`).join('')}
      </div>
      <div class="ft-strip-chip">
        <button type="button" class="ft-chip${e.chromaAktif ? ' on' : ''}" data-ft-efek-chroma="toggle">
          ${ikon(e.chromaAktif ? 'centang' : 'pipet')} ${tr('Hapus / Ganti Latar')}
        </button>
        ${e.chromaAktif ? `<button type="button" class="ft-chip ft-chip-aksen" data-ft-efek-chroma="auto">${tr('Deteksi Tepi')}</button>
        <input type="color" class="ft-color-pick" data-ft-efek-chroma-target value="${esc(e.chromaTarget)}" aria-label="${tr('Warna latar dihapus')}">
        <span class="ft-pemisah"></span>
        ${gantiOpsi.map(g => `<button type="button" class="ft-chip${e.chromaGanti === g.id ? ' on' : ''}" data-ft-efek-chroma-ganti="${g.id}">${tr(g.label)}</button>`).join('')}` : ''}
      </div>
      ${e.chromaAktif ? `<div class="ft-slider-grup">
        <div class="ft-slider-kepala">
          <span class="ft-slider-nama">${tr('Toleransi latar')}</span>
          <strong data-ft-val-ctol>${e.chromaToleransi}</strong>
        </div>
        <input class="ft-slider" type="range" data-ft-efek-sl="chromaToleransi" min="5" max="95" step="1" value="${e.chromaToleransi}">
      </div>` : `<small class="ft-kurva-tip">${tr('Pindai dokumen anti-bayangan untuk catatan/kertas, atau hapus/ganti latar seragam (ekspor PNG untuk transparan).')}</small>`}
    </div>`;
  }

  /* Sub: Film Date Stamp */
  return `<div class="ft-panel-isi">
    ${subNav}
    <div class="ft-strip-chip">
      <button type="button" class="ft-chip${e.tanggalAktif ? ' on' : ''}" data-ft-efek-tgl="toggle">
        ${ikon(e.tanggalAktif ? 'centang' : 'tambah')} ${tr(e.tanggalAktif ? 'Stempel Aktif' : 'Aktifkan Tanggal')}
      </button>
      ${e.tanggalAktif ? [
        { id: 'br', label: 'Kanan Bawah' },
        { id: 'bl', label: 'Kiri Bawah' },
        { id: 'tr', label: 'Kanan Atas' },
      ].map(p => `<button type="button" class="ft-chip${e.tanggalPosisi === p.id ? ' on' : ''}" data-ft-efek-tgl-pos="${p.id}">${tr(p.label)}</button>`).join('') : ''}
    </div>
    ${e.tanggalAktif ? `<div class="ft-teks-baris">
      <input type="text" class="ft-input-mini" data-ft-efek-tgl-teks value="${esc(e.tanggalTeks)}" maxlength="24"
        placeholder="${esc(tr("Otomatis ('YY MM DD)"))}" aria-label="${tr('Teks stempel tanggal')}">
      <div class="ft-warna-baris">
        ${WARNA_TANGGAL.map(w => `<button type="button" class="ft-warna-dot${e.tanggalWarna === w ? ' on' : ''}" data-ft-efek-tgl-warna="${w}" style="--c:${w}" aria-label="${w}"></button>`).join('')}
      </div>
    </div>` : `<small class="ft-kurva-tip">${tr('Stempel tanggal bergaya kamera film quartz 90-an (otomatis membaca tanggal EXIF bila tersedia).')}</small>`}
  </div>`;
}

/* ── F4.7: Kartu Watermark Preset 1-Ketuk (di dalam tab Lapisan) ── */
export function renderKartuWatermark(resep, wmTersimpan) {
  const wm = resep.watermark;
  return `<div class="ft-wm-kartu">
    <div class="ft-wm-kepala">
      <span class="ft-wm-judul">${ikon('watermark')} ${tr('Watermark 1-Ketuk')}</span>
      <div class="ft-wm-aksi">
        ${wmTersimpan ? `<button type="button" class="ft-chip ft-chip-aksen" data-ft-wm-aksi="terapkan-default">${tr('Pakai Default')}</button>` : ''}
        <button type="button" class="ft-chip${wm.aktif ? ' on' : ''}" data-ft-wm-aksi="toggle">${tr(wm.aktif ? 'Aktif' : 'Nonaktif')}</button>
      </div>
    </div>
    ${wm.aktif ? `<div class="ft-teks-baris">
      <input type="text" class="ft-input-mini" data-ft-wm-teks value="${esc(wm.teks)}" maxlength="64"
        placeholder="${esc(tr('Contoh: © Nama Anda'))}" aria-label="${tr('Teks watermark')}">
      <button type="button" class="ft-chip" data-ft-wm-aksi="simpan-default" title="${tr('Simpan sebagai watermark default')}">${tr('Simpan Default')}</button>
    </div>
    <div class="ft-strip-chip">
      ${[
        { id: 'br',     label: 'Kanan Bawah' },
        { id: 'bl',     label: 'Kiri Bawah' },
        { id: 'tr',     label: 'Kanan Atas' },
        { id: 'tl',     label: 'Kiri Atas' },
        { id: 'tengah', label: 'Tengah' },
        { id: 'pola',   label: 'Pola Miring' },
      ].map(p => `<button type="button" class="ft-chip${wm.posisi === p.id ? ' on' : ''}" data-ft-wm-pos="${p.id}">${tr(p.label)}</button>`).join('')}
    </div>
    <div class="ft-grid-slider-2">
      <label class="ft-mini-sl">
        <span>${tr('Ukuran')} <b data-ft-val-wmuk>${wm.ukuran}%</b></span>
        <input class="ft-slider" type="range" data-ft-wm-sl="ukuran" min="1.5" max="10" step="0.2" value="${wm.ukuran}">
      </label>
      <label class="ft-mini-sl">
        <span>${tr('Opasitas')} <b data-ft-val-wmop>${wm.opasitas}%</b></span>
        <input class="ft-slider" type="range" data-ft-wm-sl="opasitas" min="10" max="100" step="1" value="${wm.opasitas}">
      </label>
    </div>
    <div class="ft-warna-baris">
      ${WARNA_WM.map(w => `<button type="button" class="ft-warna-dot${wm.warna === w ? ' on' : ''}" data-ft-wm-warna="${w}" style="--c:${w}" aria-label="${w}"></button>`).join('')}
    </div>` : ''}
  </div>`;
}

/* ── F4.8: Modal Info Foto & EXIF ── */
function gcd(a, b) {
  let x = Math.abs(Math.round(a)), y = Math.abs(Math.round(b));
  while (y) { const t = y; y = x % y; x = t; }
  return x || 1;
}

function formatUkuran(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function bukaDialogInfoFoto(sesi) {
  if (!sesi) return;
  tutupDialogFoto();
  const ex = sesi.exif || {};
  const out = dimensiOutput(sesi.lebar, sesi.tinggi, sesi.resep, 0);
  const g = gcd(sesi.lebar, sesi.tinggi);
  const rasio = `${Math.round(sesi.lebar / g)}:${Math.round(sesi.tinggi / g)}`;
  const kameraSpek = [ex.fokal, ex.aperture, ex.shutter, ex.iso].filter(Boolean).join(' · ');
  const gpu = infoPipelineGpu();
  const labelGpu = gpu.siap
    ? `${gpu.versi}${gpu.float16 ? ' · 16-bit Float (RGBA16F)' : ' · 8-bit'}`
    : 'CPU 2D';

  const modal = document.createElement('div');
  modal.id = 'ft-modal';
  modal.className = 'ft-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', tr('Info Foto & EXIF'));

  modal.innerHTML = `<div class="ft-modal-kartu ft-modal-kecil">
    <div class="ft-modal-kepala">
      <h3>${ikon('info')} ${tr('Info Foto & EXIF')}</h3>
      <button type="button" class="ft-btn-ikon" data-ft-info-tutup aria-label="${tr('Tutup')}">${ikon('tutup')}</button>
    </div>
    <div class="ft-modal-badan">
      <dl class="ft-info-dl">
        <div><dt>${tr('Nama berkas')}</dt><dd>${esc(sesi.nama || '—')}</dd></div>
        <div><dt>${tr('Resolusi asli')}</dt><dd>${sesi.lebar} × ${sesi.tinggi} px (${rasio})</dd></div>
        <div><dt>${tr('Ukuran ekspor')}</dt><dd>${out.w} × ${out.h} px</dd></div>
        <div><dt>${tr('Ukuran berkas')}</dt><dd>${formatUkuran(sesi.ukuran)}</dd></div>
        <div><dt>${tr('Pipeline GPU')}</dt><dd>${esc(labelGpu)}</dd></div>
        ${ex.kamera ? `<div><dt>${tr('Kamera')}</dt><dd>${esc(ex.kamera)}</dd></div>` : ''}
        ${ex.tanggal ? `<div><dt>${tr('Tanggal ambil')}</dt><dd>${esc(ex.tanggal)}</dd></div>` : ''}
        ${kameraSpek ? `<div><dt>${tr('Pengaturan lensa')}</dt><dd>${esc(kameraSpek)}</dd></div>` : ''}
        ${ex.artist ? `<div><dt>${tr('Fotografer')}</dt><dd>${esc(ex.artist)}</dd></div>` : ''}
        ${ex.copyright ? `<div><dt>${tr('Hak cipta')}</dt><dd>${esc(ex.copyright)}</dd></div>` : ''}
        ${ex.deskripsi ? `<div><dt>${tr('Deskripsi')}</dt><dd>${esc(ex.deskripsi)}</dd></div>` : ''}
      </dl>
      ${!ex.adaExif ? `<p class="ft-catatan-kecil">${tr('Berkas ini tidak menyertakan metadata EXIF kamera (atau berformat PNG/WebP).')}</p>` : ''}
      <div class="ft-privasi-lencana">
        ${ikon('perisai')}
        <div>
          <strong>${ex.adaGps ? tr('GPS terdeteksi pada berkas asli') : tr('Privasi Ekspor Aman')}</strong>
          <p>${tr('Saat ekspor JPEG, Anda dapat membersihkan semua EXIF, menghapus GPS saja, atau menyematkan hak cipta fotografer.')}</p>
        </div>
      </div>
    </div>
    <div class="ft-modal-kaki">
      <button type="button" class="ft-btn-utama" data-ft-info-tutup>${tr('Tutup')}</button>
    </div>
  </div>`;

  document.body.appendChild(modal);
  modal.addEventListener('click', e => {
    if (e.target === modal || e.target.closest('[data-ft-info-tutup]')) tutupDialogFoto();
  });
}
