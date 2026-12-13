/* Renderer Panel Fase 2 Studio Foto:
   - F2.1: Tone Curve interaktif (RGB + R/G/B) berbasis SVG presisi tinggi
   - F2.2 & F2.3: HSL 8-Saluran + Split Toning / Color Grading 3-zona
   - F2.4: Teks & Tipografi (multi-lapisan, font, warna, latar, outline, bayangan, spasi, rotasi)
   - F2.5: Coretan, Bentuk, & Sensor Privasi (Kuas, Panah, Kotak, Lingkaran, Mosaic, Blur)
   - F2.6: Bingkai Estetik (Polos, Polaroid + Caption, Feed 1:1/4:5/16:9/9:16, Latar Buram) */

import { esc } from '../core/dom.js?v=20261213121516';
import { t as tr } from '../core/i18n.js?v=20261213121516';
import {
  HSL_SALURAN, FONT_TEKS, BINGKAI_JENIS, GRADIEN_BINGKAI, KURVA_PRESET,
  GRADIEN_TEKS, TEMPLAT_TEKS, KALIBRASI_PRESET, BW_TONING_OPSI,
  bangunLutKurva, warnaDariHue, kurvaAdalahIdentitas,
} from './logika.js?v=20261213121516';
import {
  MESH_BINGKAI, OUTPAINT_MODE, adalahJenisMockup, muatDaftarFontKustom,
} from './desain-pro.js?v=20261213121516';
import { ikon } from './ikon.js?v=20261213121516';

const RATA_6_TEKS = [
  { id: 'kiri',     label: 'Kiri' },
  { id: 'tengah-h', label: 'Tengah H' },
  { id: 'kanan',    label: 'Kanan' },
  { id: 'atas',     label: 'Atas' },
  { id: 'tengah-v', label: 'Tengah V' },
  { id: 'bawah',    label: 'Bawah' },
];

const WARNA_CEPAT = ['#ffffff', '#0f1115', '#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899'];
const WARNA_BINGKAI = ['#ffffff', '#0f1115', '#f5efe6', '#e5e7eb', '#1e293b', '#fef3c7'];

function renderSubmodeHslBar(mode, resetAttr) {
  return `<div class="ft-submode-bar">
    <button type="button" class="ft-pill${mode === 'mixer' ? ' on' : ''}" data-ft-hsl-mode="mixer">${tr('HSL Mixer')}</button>
    <button type="button" class="ft-pill${mode === 'point' ? ' on' : ''}" data-ft-hsl-mode="point">${tr('Point Color')}</button>
    <button type="button" class="ft-pill${mode === 'grading' ? ' on' : ''}" data-ft-hsl-mode="grading">${tr('Color Grading')}</button>
    <button type="button" class="ft-pill${mode === 'kalibrasi' ? ' on' : ''}" data-ft-hsl-mode="kalibrasi">${tr('Kalibrasi')}</button>
    <button type="button" class="ft-pill${mode === 'bw' ? ' on' : ''}" data-ft-hsl-mode="bw">${tr('B&W Pro')}</button>
    <button type="button" class="ft-pill ft-pill-kanan" ${resetAttr}>${ikon('reset')} ${tr('Reset')}</button>
  </div>`;
}

/* ── F2.2, F2.3, F6.1, F6.3, & F7.1: Panel HSL + Point Color Pro + Color Grading + Kalibrasi + B&W Pro ── */
export function renderPanelHsl(resep, ui) {
  const mode = ui.hslMode || 'mixer'; /* 'mixer' | 'point' | 'grading' | 'kalibrasi' | 'bw' */

  if (mode === 'point') {
    const daftar = Array.isArray(resep.efek?.pointColor) ? resep.efek.pointColor : [];
    const aktif = daftar.find(x => x.id === ui.pointColorId) || daftar[0] || null;
    const fmt = v => `${v > 0 ? '+' : ''}${v || 0}`;
    return `<div class="ft-panel-isi">
      ${renderSubmodeHslBar(mode, 'data-ft-pc-reset')}
      <div class="ft-strip-chip">
        <button type="button" class="ft-chip ft-chip-aksen" data-ft-pc-tambah>+ ${tr('Tambah Warna')}</button>
        ${aktif ? `<button type="button" class="ft-chip${ui.pcPipet ? ' on' : ''}" data-ft-pc-pipet>${ikon('pipet')} ${tr(ui.pcPipet ? 'Ketuk foto…' : 'Pilih di Foto')}</button>
        <input type="color" class="ft-color-pick" data-ft-pc-warna value="${esc(aktif.target)}" aria-label="${tr('Warna target')}">
        <button type="button" class="ft-chip ft-chip-bahaya" data-ft-pc-hapus="${esc(aktif.id)}">${ikon('hapus')}</button>` : ''}
      </div>
      ${daftar.length ? `<div class="ft-hsl-bola-bar" role="radiogroup" aria-label="${tr('Daftar Point Color')}">
        ${daftar.map(p => `<button type="button" class="ft-hsl-bola${aktif && p.id === aktif.id ? ' on' : ''}${(p.hue || p.sat || p.lum) ? ' berubah' : ''}"
          data-ft-pc-pilih="${esc(p.id)}" style="--bola:${esc(p.target)}" title="${esc(p.target)}" aria-checked="${aktif && p.id === aktif.id}"></button>`).join('')}
        ${aktif ? `<span class="ft-hsl-nama">${esc(aktif.target.toUpperCase())}</span>` : ''}
      </div>` : `<small class="ft-kurva-tip">${tr('Point Color Pro memilih 1 warna spesifik di foto (CIE Lab ΔE) untuk diubah Hue/Saturasi/Luminansi tanpa menyentuh warna kulit.')}</small>`}
      ${aktif ? `<div class="ft-grid-slider-2">
        <label class="ft-mini-sl">
          <span>${tr('Rentang Presisi')} <b data-ft-val-pc="rentang">${aktif.rentang}</b></span>
          <input class="ft-slider" type="range" data-ft-pc-sl="rentang" min="10" max="100" step="1" value="${aktif.rentang}">
        </label>
        <label class="ft-mini-sl">
          <span>${tr('Geser Hue')} <b data-ft-val-pc="hue">${fmt(aktif.hue)}°</b></span>
          <input class="ft-slider" type="range" data-ft-pc-sl="hue" min="-180" max="180" step="1" value="${aktif.hue}">
        </label>
        <label class="ft-mini-sl">
          <span>${tr('Saturasi')} <b data-ft-val-pc="sat">${fmt(aktif.sat)}</b></span>
          <input class="ft-slider" type="range" data-ft-pc-sl="sat" min="-100" max="100" step="1" value="${aktif.sat}">
        </label>
        <label class="ft-mini-sl">
          <span>${tr('Luminansi')} <b data-ft-val-pc="lum">${fmt(aktif.lum)}</b></span>
          <input class="ft-slider" type="range" data-ft-pc-sl="lum" min="-100" max="100" step="1" value="${aktif.lum}">
        </label>
      </div>` : ''}
    </div>`;
  }

  if (mode === 'kalibrasi') {
    const k = resep.kalibrasi || {};
    const pr = ui.kalPrimer || 'b'; /* 'shadow' | 'r' | 'g' | 'b' */
    const dPrim = [
      { id: 'shadow', label: 'Bayangan', hex: '#94a3b8', aktif: (k.shadowTint || 0) !== 0 },
      { id: 'r',      label: 'Merah',    hex: '#ef4444', aktif: !!(k.rHue || k.rSat) },
      { id: 'g',      label: 'Hijau',    hex: '#22c55e', aktif: !!(k.gHue || k.gSat) },
      { id: 'b',      label: 'Biru',     hex: '#3b82f6', aktif: !!(k.bHue || k.bSat) },
    ];
    const fmt = v => `${v > 0 ? '+' : ''}${v || 0}`;
    return `<div class="ft-panel-isi">
      ${renderSubmodeHslBar(mode, 'data-ft-kal-reset')}
      <div class="ft-strip-chip">
        ${KALIBRASI_PRESET.map(p => `<button type="button" class="ft-chip" data-ft-kal-preset="${p.id}">${tr(p.label)}</button>`).join('')}
      </div>
      <div class="ft-param-strip">
        ${dPrim.map(p => `<button type="button" class="ft-pill${pr === p.id ? ' on' : ''}${p.aktif ? ' berubah' : ''}" data-ft-kal-prim="${p.id}">
          <span class="ft-titik-warna" style="background:${p.hex}"></span>${tr(p.label)}
        </button>`).join('')}
      </div>
      ${pr === 'shadow' ? `<label class="ft-mini-sl">
        <span>${tr('Tint Bayangan')} <b data-ft-val-kal="shadowTint">${fmt(k.shadowTint)}</b></span>
        <input class="ft-slider" type="range" data-ft-kal="shadowTint" min="-100" max="100" step="1" value="${k.shadowTint || 0}">
      </label>` : `<div class="ft-grid-slider-2">
        <label class="ft-mini-sl">
          <span>${tr('Rona Primer')} <b data-ft-val-kal="${pr}Hue">${fmt(k[pr + 'Hue'])}</b></span>
          <input class="ft-slider" type="range" data-ft-kal="${pr}Hue" min="-100" max="100" step="1" value="${k[pr + 'Hue'] || 0}">
        </label>
        <label class="ft-mini-sl">
          <span>${tr('Saturasi Primer')} <b data-ft-val-kal="${pr}Sat">${fmt(k[pr + 'Sat'])}</b></span>
          <input class="ft-slider" type="range" data-ft-kal="${pr}Sat" min="-100" max="100" step="1" value="${k[pr + 'Sat'] || 0}">
        </label>
      </div>`}
    </div>`;
  }

  if (mode === 'bw') {
    const bw = resep.bw || {};
    const salId = ui.bwSaluran || 'biru';
    const sal = HSL_SALURAN.find(x => x.id === salId) || HSL_SALURAN[5];
    const vSal = bw[sal.id] || 0;
    return `<div class="ft-panel-isi">
      ${renderSubmodeHslBar(mode, 'data-ft-bw-reset')}
      <div class="ft-baris-cepat">
        <button type="button" class="ft-tombol-mini${bw.aktif ? ' on' : ''}" data-ft-bw-toggle aria-pressed="${!!bw.aktif}">
          ${ikon('warna')}<span>${tr(bw.aktif ? 'Hitam-Putih Aktif' : 'Aktifkan Hitam-Putih')}</span>
        </button>
        ${BW_TONING_OPSI.map(o => `<button type="button" class="ft-chip${bw.toning === o.id ? ' on' : ''}" data-ft-bw-toning="${o.id}">${tr(o.label)}</button>`).join('')}
      </div>
      <div class="ft-hsl-bola-bar" role="radiogroup" aria-label="${tr('Campuran saluran B&W')}">
        ${HSL_SALURAN.map(s => {
          const berubah = !!(bw[s.id]);
          return `<button type="button" class="ft-hsl-bola${s.id === sal.id ? ' on' : ''}${berubah ? ' berubah' : ''}"
            data-ft-bw-sal="${s.id}" style="--bola:${s.hex}"
            title="${esc(tr(s.label))}" aria-label="${esc(tr(s.label))}" aria-checked="${s.id === sal.id}"></button>`;
        }).join('')}
        <span class="ft-hsl-nama">${tr(sal.label)}</span>
      </div>
      <div class="${bw.toning && bw.toning !== 'netral' ? 'ft-grid-slider-2' : ''}">
        <label class="ft-mini-sl">
          <span>${tr('Luminansi')} ${tr(sal.label)} <b data-ft-val-bw="${sal.id}">${vSal > 0 ? '+' : ''}${vSal}</b></span>
          <input class="ft-slider" type="range" data-ft-bw-sl="${sal.id}" min="-100" max="100" step="1" value="${vSal}">
        </label>
        ${bw.toning && bw.toning !== 'netral' ? `<label class="ft-mini-sl">
          <span>${tr('Intensitas Toning')} <b data-ft-val-bw="toningKuat">${bw.toningKuat ?? 45}%</b></span>
          <input class="ft-slider" type="range" data-ft-bw-sl="toningKuat" min="0" max="100" step="1" value="${bw.toningKuat ?? 45}">
        </label>` : ''}
      </div>
    </div>`;
  }

  if (mode === 'grading') {
    const zAktif = ui.gradingZona || 'bayangan';
    const g = resep.grading;
    const z = g[zAktif] || g.bayangan;
    const swatch = warnaDariHue(z.h, z.s / 100, 0.55);
    return `<div class="ft-panel-isi">
      ${renderSubmodeHslBar(mode, 'data-ft-grading-reset')}
      <div class="ft-param-strip">
        ${[
          { id: 'bayangan', label: 'Bayangan', s: g.bayangan.s, h: g.bayangan.h },
          { id: 'tengah',   label: 'Midtones', s: g.tengah.s,   h: g.tengah.h },
          { id: 'sorot',    label: 'Sorotan',  s: g.sorot.s,    h: g.sorot.h },
        ].map(item => `<button type="button" class="ft-pill${zAktif === item.id ? ' on' : ''}${item.s > 0 ? ' berubah' : ''}" data-ft-grading-zona="${item.id}">
          <span class="ft-titik-warna" style="background:${warnaDariHue(item.h, Math.max(0.35, item.s / 100), 0.55)}"></span>
          ${tr(item.label)}
        </button>`).join('')}
        <span class="ft-swatch-kini" style="background:${swatch}" title="Hue ${z.h}°"></span>
      </div>
      <div class="ft-grid-slider-3">
        <label class="ft-mini-sl">
          <span>${tr('Rona')} <b data-ft-val-gh>${z.h}°</b></span>
          <input class="ft-slider ft-slider-pelangi" type="range" data-ft-grading="h" min="0" max="360" step="1" value="${z.h}">
        </label>
        <label class="ft-mini-sl">
          <span>${tr('Saturasi')} <b data-ft-val-gs>${z.s}%</b></span>
          <input class="ft-slider" type="range" data-ft-grading="s" min="0" max="100" step="1" value="${z.s}">
        </label>
        <label class="ft-mini-sl">
          <span>${tr('Keseimbangan')} <b data-ft-val-gi>${g.imbang > 0 ? '+' : ''}${g.imbang}</b></span>
          <input class="ft-slider" type="range" data-ft-grading="imbang" min="-100" max="100" step="1" value="${g.imbang}">
        </label>
      </div>
    </div>`;
  }

  const salId = ui.hslSaluran || 'merah';
  const sal = HSL_SALURAN.find(x => x.id === salId) || HSL_SALURAN[0];
  const v = resep.hsl[sal.id] || { h: 0, s: 0, l: 0 };

  return `<div class="ft-panel-isi">
    ${renderSubmodeHslBar(mode, `data-ft-hsl-reset="${sal.id}"`)}
    <div class="ft-hsl-bola-bar" role="radiogroup" aria-label="${tr('Pilih saluran warna')}">
      ${HSL_SALURAN.map(s => {
        const d = resep.hsl[s.id];
        const berubah = !!(d && (d.h || d.s || d.l));
        return `<button type="button" class="ft-hsl-bola${s.id === sal.id ? ' on' : ''}${berubah ? ' berubah' : ''}"
          data-ft-hsl-sal="${s.id}" style="--bola:${s.hex}"
          title="${esc(tr(s.label))}" aria-label="${esc(tr(s.label))}" aria-checked="${s.id === sal.id}"></button>`;
      }).join('')}
      <span class="ft-hsl-nama">${tr(sal.label)}</span>
    </div>
    <div class="ft-grid-slider-3">
      <label class="ft-mini-sl">
        <span>${tr('Rona')} <b data-ft-val-hsl="h">${v.h > 0 ? '+' : ''}${v.h}</b></span>
        <input class="ft-slider" type="range" data-ft-hsl="h" min="-100" max="100" step="1" value="${v.h}">
      </label>
      <label class="ft-mini-sl">
        <span>${tr('Saturasi')} <b data-ft-val-hsl="s">${v.s > 0 ? '+' : ''}${v.s}</b></span>
        <input class="ft-slider" type="range" data-ft-hsl="s" min="-100" max="100" step="1" value="${v.s}">
      </label>
      <label class="ft-mini-sl">
        <span>${tr('Luminansi')} <b data-ft-val-hsl="l">${v.l > 0 ? '+' : ''}${v.l}</b></span>
        <input class="ft-slider" type="range" data-ft-hsl="l" min="-100" max="100" step="1" value="${v.l}">
      </label>
    </div>
  </div>`;
}

/* ── F2.1: Panel Tone Curve (RGB + R/G/B) ── */
export function bangunPathKurvaSvg(titik, lebar = 220, tinggi = 110) {
  const lut = bangunLutKurva(titik);
  const d = [];
  for (let i = 0; i < 256; i += 4) {
    const x = (i / 255) * lebar;
    const y = (1 - lut[i] / 255) * tinggi;
    d.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
  }
  d.push(`L${lebar.toFixed(1)},${((1 - lut[255] / 255) * tinggi).toFixed(1)}`);
  return d.join(' ');
}

export function renderPanelKurva(resep, ui) {
  const ch = ui.kurvaSaluran || 'rgb';
  const titik = resep.kurva[ch] || [[0, 0], [1, 1]];
  const warnaGaris = { rgb: '#f8fafc', r: '#ef4444', g: '#22c55e', b: '#3b82f6' }[ch] || '#f8fafc';
  const W = 220, H = 112;
  const path = bangunPathKurvaSvg(titik, W, H);
  const titikAktif = ui.kurvaTitikIdx ?? -1;

  return `<div class="ft-panel-isi">
    <div class="ft-kurva-layout">
      <div class="ft-kurva-kotak">
        <svg id="ft-kurva-svg" class="ft-kurva-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" data-ft-kurva-pad>
          <line x1="${W * 0.25}" y1="0" x2="${W * 0.25}" y2="${H}" class="ft-k-grid"/>
          <line x1="${W * 0.5}"  y1="0" x2="${W * 0.5}"  y2="${H}" class="ft-k-grid"/>
          <line x1="${W * 0.75}" y1="0" x2="${W * 0.75}" y2="${H}" class="ft-k-grid"/>
          <line x1="0" y1="${H * 0.25}" x2="${W}" y2="${H * 0.25}" class="ft-k-grid"/>
          <line x1="0" y1="${H * 0.5}"  x2="${W}" y2="${H * 0.5}"  class="ft-k-grid"/>
          <line x1="0" y1="${H * 0.75}" x2="${W}" y2="${H * 0.75}" class="ft-k-grid"/>
          <line x1="0" y1="${H}" x2="${W}" y2="0" class="ft-k-diag"/>
          <path d="${path}" fill="none" stroke="${warnaGaris}" stroke-width="2.2" stroke-linecap="round"/>
          ${titik.map((p, i) => `<circle class="ft-k-pt${i === titikAktif ? ' on' : ''}" data-ft-kurva-pt="${i}"
            cx="${(p[0] * W).toFixed(1)}" cy="${((1 - p[1]) * H).toFixed(1)}" r="6"
            fill="${warnaGaris}" stroke="#0f1115" stroke-width="2"/>`).join('')}
        </svg>
      </div>
      <div class="ft-kurva-samping">
        <div class="ft-kurva-sal">
          ${[
            { id: 'rgb', label: 'RGB', cls: '' },
            { id: 'r',   label: 'R',   cls: 'r' },
            { id: 'g',   label: 'G',   cls: 'g' },
            { id: 'b',   label: 'B',   cls: 'b' },
          ].map(s => `<button type="button" class="ft-pill ft-k-ch ${s.cls}${ch === s.id ? ' on' : ''}${!kurvaAdalahIdentitas(resep.kurva[s.id]) ? ' berubah' : ''}" data-ft-kurva-sal="${s.id}">${s.label}</button>`).join('')}
        </div>
        <div class="ft-kurva-preset-list">
          ${KURVA_PRESET.map(pr => `<button type="button" class="ft-chip" data-ft-kurva-preset="${pr.id}">${tr(pr.label)}</button>`).join('')}
        </div>
        <div class="ft-kurva-aksi">
          ${titikAktif > 0 && titikAktif < titik.length - 1 ? `<button type="button" class="ft-chip" data-ft-kurva-hapus-pt>${ikon('hapus')} ${tr('Hapus titik')}</button>` : ''}
          <button type="button" class="ft-chip" data-ft-kurva-reset>${ikon('reset')} ${tr('Reset')}</button>
        </div>
        <small class="ft-kurva-tip">${tr('Ketuk grafik untuk menambah titik, seret untuk melengkungkan.')}</small>
      </div>
    </div>
  </div>`;
}

/* ── F2.4 + F5.7: Panel Teks, 10 Templat 1-Ketuk, Gradien, Glassmorphism, & Teks Melengkung ── */
export function renderPanelTeks(resep, ui) {
  const daftar = resep.teks || [];
  const aktif = daftar.find(x => x.id === ui.teksId) || daftar[daftar.length - 1] || null;
  const stripTemplat = `<div class="ft-strip-chip" role="group" aria-label="${tr('Templat teks 1-ketuk')}">
    ${TEMPLAT_TEKS.map(tpl => `<button type="button" class="ft-chip ft-tpl-chip" data-ft-teks-templat="${tpl.id}">${tr(tpl.label)}</button>`).join('')}
  </div>`;

  if (!aktif) {
    return `<div class="ft-panel-isi ft-panel-tengah">
      <button type="button" class="ft-btn-utama" data-ft-teks-aksi="tambah">${ikon('tambah')} ${tr('Tambah Teks')}</button>
      ${stripTemplat}
      <small class="ft-kurva-tip">${tr('Pilih templat 1-ketuk atau tambah teks polos, lalu seret langsung di kanvas.')}</small>
    </div>`;
  }

  return `<div class="ft-panel-isi">
    <div class="ft-param-strip">
      <button type="button" class="ft-chip ft-chip-aksen" data-ft-teks-aksi="tambah">${ikon('tambah')} ${tr('Tambah')}</button>
      ${daftar.map((t, i) => `<button type="button" class="ft-pill${t.id === aktif.id ? ' on' : ''}" data-ft-teks-pilih="${esc(t.id)}">${esc(t.isi.slice(0, 12) || (`Teks ${i + 1}`))}</button>`).join('')}
      <button type="button" class="ft-chip" data-ft-teks-aksi="duplikat" title="${tr('Duplikat teks')}">${ikon('salin')}</button>
      <button type="button" class="ft-chip ft-chip-bahaya" data-ft-teks-aksi="hapus" title="${tr('Hapus teks')}">${ikon('hapus')}</button>
    </div>

    ${stripTemplat}

    <div class="ft-teks-baris-input">
      <input type="text" class="ft-input-mini" data-ft-teks-isi value="${esc(aktif.isi)}" maxlength="240" placeholder="${esc(tr('Tulis teks…'))}" aria-label="${tr('Isi teks')}">
      <button type="button" class="ft-chip${aktif.tebal ? ' on' : ''}" data-ft-teks-toggle="tebal"><b>B</b></button>
      <button type="button" class="ft-chip${aktif.miring ? ' on' : ''}" data-ft-teks-toggle="miring"><i>I</i></button>
      <button type="button" class="ft-chip${aktif.bayangan ? ' on' : ''}" data-ft-teks-toggle="bayangan">${tr('Bayangan')}</button>
      <button type="button" class="ft-chip${aktif.neon ? ' on' : ''}" data-ft-teks-toggle="neon">${tr('Neon')}</button>
      <button type="button" class="ft-chip${aktif.belakangSubjek ? ' on' : ''}" data-ft-teks-toggle="belakangSubjek" title="${tr('Tempatkan teks di belakang subjek (Depth Text AI)')}">${tr('Belakang Subjek')}</button>
    </div>

    <div class="ft-strip-chip">
      ${FONT_TEKS.map(f => `<button type="button" class="ft-chip${aktif.font === f.id ? ' on' : ''}" data-ft-teks-font="${f.id}">${tr(f.label)}</button>`).join('')}
      ${muatDaftarFontKustom().map(cf => `<button type="button" class="ft-chip${aktif.font === cf.id ? ' on' : ''}" data-ft-teks-font="${esc(cf.id)}" style="font-family:'${esc(cf.family)}',sans-serif">${esc(cf.nama)}</button>`).join('')}
      <button type="button" class="ft-chip ft-chip-aksen" data-ft-teks-aksi="impor-font" title="${tr('Impor font .ttf / .otf / .woff2')}">${ikon('tambah')} ${tr('Font')}</button>
      <span class="ft-pemisah"></span>
      ${WARNA_CEPAT.map(w => `<button type="button" class="ft-warna-dot${!aktif.gradien && aktif.warna.toLowerCase() === w ? ' on' : ''}" data-ft-teks-warna="${w}" style="background:${w}" aria-label="${w}"></button>`).join('')}
      <input type="color" class="ft-color-pick" data-ft-teks-warna-pick value="${esc(aktif.warna)}" aria-label="${tr('Pilih warna teks')}">
      <span class="ft-pemisah"></span>
      ${GRADIEN_TEKS.map(g => `<button type="button" class="ft-grad-dot${aktif.gradien === g.id ? ' on' : ''}" data-ft-teks-gradien="${g.id}" style="background:${g.css}" title="${tr(g.label)}" aria-label="${tr(g.label)}"></button>`).join('')}
      <span class="ft-pemisah"></span>
      <button type="button" class="ft-chip${aktif.latar === 'none' ? ' on' : ''}" data-ft-teks-latar="none">${tr('Tanpa latar')}</button>
      <button type="button" class="ft-chip${aktif.latar !== 'none' && aktif.gayaLatar === 'glass' ? ' on' : ''}" data-ft-teks-latar="glass">${tr('Kaca')}</button>
      <button type="button" class="ft-chip${aktif.latar !== 'none' && aktif.gayaLatar === 'garis' ? ' on' : ''}" data-ft-teks-latar="garis">${tr('Garis')}</button>
      <button type="button" class="ft-chip${aktif.latar === '#0f1115' && aktif.gayaLatar === 'solid' ? ' on' : ''}" data-ft-teks-latar="#0f1115">${tr('Latar gelap')}</button>
      <button type="button" class="ft-chip${aktif.latar === '#ffffff' && aktif.gayaLatar === 'solid' ? ' on' : ''}" data-ft-teks-latar="#ffffff">${tr('Latar terang')}</button>
      <button type="button" class="ft-chip${aktif.latar === '#facc15' && aktif.gayaLatar === 'solid' ? ' on' : ''}" data-ft-teks-latar="#facc15">${tr('Sorot')}</button>
    </div>

    <div class="ft-strip-chip" role="group" aria-label="${tr('Perataan 6-arah')}">
      <span class="ft-kurva-tip">${tr('Ratakan')}:</span>
      ${RATA_6_TEKS.map(r => `<button type="button" class="ft-chip" data-ft-teks-rata="${r.id}">${tr(r.label)}</button>`).join('')}
    </div>

    <div class="ft-grid-slider-4">
      <label class="ft-mini-sl">
        <span>${tr('Ukuran')} <b>${aktif.ukuran}</b></span>
        <input class="ft-slider" type="range" data-ft-teks-sl="ukuran" min="2" max="24" step="0.5" value="${aktif.ukuran}">
      </label>
      <label class="ft-mini-sl">
        <span>${tr('Lengkung')} <b>${aktif.lengkung > 0 ? '+' : ''}${aktif.lengkung}</b></span>
        <input class="ft-slider" type="range" data-ft-teks-sl="lengkung" min="-100" max="100" step="5" value="${aktif.lengkung}">
      </label>
      <label class="ft-mini-sl">
        <span>${tr('Putar')} <b>${aktif.rotasi}°</b></span>
        <input class="ft-slider" type="range" data-ft-teks-sl="rotasi" min="-180" max="180" step="1" value="${aktif.rotasi}">
      </label>
      <label class="ft-mini-sl">
        <span>${tr('Outline')} <b>${aktif.outline}</b></span>
        <input class="ft-slider" type="range" data-ft-teks-sl="outline" min="0" max="12" step="1" value="${aktif.outline}">
      </label>
    </div>
  </div>`;
}

/* ── F2.5 + F6.15: Panel Coretan, Bentuk, Sensor Privasi, & Anotasi Modern (Loupe/Spotlight/Nomor Langkah) ── */
export function renderPanelCoret(resep, ui) {
  const alat = ui.coretAlat || 'kuas';
  const adalahSensor = alat === 'sensor-mosaic' || alat === 'sensor-blur';
  const adalahLoupe = alat === 'loupe';
  const adalahSpot = alat === 'spotlight';
  const adalahLangkah = alat === 'langkah';
  const jumlah = (resep.goresan || []).length;
  const pakaiKuat = adalahSensor || adalahLoupe || adalahSpot;
  const labelKuat = adalahLoupe
    ? `${tr('Pembesaran')} <b data-ft-val-ckuat>${(2 + ((ui.sensorKuat ?? 50) / 100) * 2).toFixed(1)}×</b>`
    : (adalahSpot
      ? `${tr('Gelap sekitar')} <b data-ft-val-ckuat>${ui.sensorKuat || 65}%</b>`
      : `${tr('Kekuatan sensor')} <b data-ft-val-ckuat>${ui.sensorKuat || 60}%</b>`);

  return `<div class="ft-panel-isi">
    <div class="ft-strip-chip">
      ${[
        { id: 'kuas',          label: 'Kuas',      ik: 'coret' },
        { id: 'panah',         label: 'Panah',     ik: 'panah' },
        { id: 'kotak',         label: 'Kotak',     ik: 'kotak' },
        { id: 'lingkaran',     label: 'Lingkaran', ik: 'lingkaran' },
        { id: 'loupe',         label: 'Loupe',     ik: 'zoomIn' },
        { id: 'spotlight',     label: 'Spotlight', ik: 'cahaya' },
        { id: 'langkah',       label: 'Nomor ①',   ik: 'tambah' },
        { id: 'sensor-mosaic', label: 'Mosaic',    ik: 'mosaic' },
        { id: 'sensor-blur',   label: 'Blur',      ik: 'blur' },
      ].map(a => `<button type="button" class="ft-pill${alat === a.id ? ' on' : ''}" data-ft-coret-alat="${a.id}">${ikon(a.ik)} ${tr(a.label)}</button>`).join('')}
    </div>

    <div class="ft-strip-chip">
      ${adalahSensor ? `
        <button type="button" class="ft-chip${(ui.sensorMode || 'kotak') === 'kotak' ? ' on' : ''}" data-ft-sensor-mode="kotak">${tr('Area Kotak')}</button>
        <button type="button" class="ft-chip${ui.sensorMode === 'kuas' ? ' on' : ''}" data-ft-sensor-mode="kuas">${tr('Sapuan Kuas')}</button>
      ` : `
        ${WARNA_CEPAT.map(w => `<button type="button" class="ft-warna-dot${(ui.coretWarna || '#ef4444').toLowerCase() === w ? ' on' : ''}" data-ft-coret-warna="${w}" style="background:${w}" aria-label="${w}"></button>`).join('')}
        <input type="color" class="ft-color-pick" data-ft-coret-warna-pick value="${esc(ui.coretWarna || '#ef4444')}" aria-label="${tr('Warna kuas')}">
      `}
      <span class="ft-pemisah"></span>
      <button type="button" class="ft-chip" data-ft-coret-aksi="urungkan"${jumlah ? '' : ' disabled'}>${ikon('undo')} ${tr('Hapus terakhir')}</button>
      <button type="button" class="ft-chip ft-chip-bahaya" data-ft-coret-aksi="bersihkan"${jumlah ? '' : ' disabled'}>${ikon('hapus')} ${tr('Bersihkan')} (${jumlah})</button>
    </div>

    <div class="ft-grid-slider-2">
      <label class="ft-mini-sl">
        <span>${tr(adalahLangkah ? 'Ukuran lencana' : 'Ketebalan')} <b data-ft-val-ctebal>${ui.coretTebal || 12}</b></span>
        <input class="ft-slider" type="range" data-ft-coret-sl="tebal" min="2" max="60" step="1" value="${ui.coretTebal || 12}">
      </label>
      ${pakaiKuat ? `<label class="ft-mini-sl">
        <span>${labelKuat}</span>
        <input class="ft-slider" type="range" data-ft-coret-sl="kuat" min="15" max="100" step="1" value="${ui.sensorKuat || 60}">
      </label>` : `<label class="ft-mini-sl">
        <span>${tr('Opasitas')} <b data-ft-val-copas>${ui.coretOpasitas || 100}%</b></span>
        <input class="ft-slider" type="range" data-ft-coret-sl="opasitas" min="15" max="100" step="1" value="${ui.coretOpasitas || 100}">
      </label>`}
    </div>
    ${adalahLoupe ? `<small class="ft-kurva-tip">${tr('Seret di foto untuk menggambar kaca pembesar 2×–4× pada detail penting.')}</small>` : ''}
    ${adalahSpot ? `<small class="ft-kurva-tip">${tr('Seret di foto untuk menyorot area penting sambil meredupkan sekelilingnya.')}</small>` : ''}
    ${adalahLangkah ? `<small class="ft-kurva-tip">${tr('Ketuk titik di foto untuk menempel nomor langkah otomatis ① ② ③…')}</small>` : ''}
  </div>`;
}

/* ── F2.6 + F5.4 + F6.11 + F6.12: Panel Bingkai Estetik, Smart Mockup 3D, Mesh+Noise, & Perluas Kanvas (Outpaint) ── */
export function renderPanelBingkai(resep) {
  const b = resep.bingkai;
  const aktif = b.jenis !== 'tanpa';
  const mockupMode = adalahJenisMockup(b.jenis);
  const rasioMode = b.jenis.startsWith('rasio-');
  const bolehBuram = !mockupMode && b.jenis !== 'polaroid' && b.jenis !== 'instax-mini' && b.jenis !== 'film-35mm';
  const bolehGradien = b.jenis !== 'film-35mm';

  let blokTeks = '';
  if (b.jenis === 'polaroid' || b.jenis === 'washi') {
    blokTeks = `<input type="text" class="ft-input-mini" data-ft-bingkai-teks value="${esc(b.teksBawah)}" maxlength="64"
      placeholder="${esc(tr('Tulis catatan kecil di bawah foto…'))}" aria-label="${tr('Caption Polaroid')}">`;
  } else if (b.jenis === 'instax-mini') {
    blokTeks = `<div class="ft-grid-input-2">
      <input type="text" class="ft-input-mini" data-ft-bingkai-teks value="${esc(b.teksBawah)}" maxlength="64"
        placeholder="${esc(tr('Tulis kenangan Instax…'))}" aria-label="${tr('Caption Instax')}">
      <input type="text" class="ft-input-mini" data-ft-bingkai-sub value="${esc(b.teksSub)}" maxlength="32"
        placeholder="${esc(tr('Tanggal (mis. 12.12.26)'))}" aria-label="${tr('Tanggal Instax')}">
    </div>`;
  } else if (b.jenis === 'exif-kamera') {
    blokTeks = `<div class="ft-grid-input-2">
      <input type="text" class="ft-input-mini" data-ft-bingkai-judul value="${esc(b.teksJudul)}" maxlength="48"
        placeholder="${esc(tr('Nama kamera (otomatis EXIF)'))}" aria-label="${tr('Nama kamera')}">
      <input type="text" class="ft-input-mini" data-ft-bingkai-sub value="${esc(b.teksSub)}" maxlength="64"
        placeholder="${esc(tr('28mm · f/1.8 · 1/125s · ISO 100'))}" aria-label="${tr('Detail lensa EXIF')}">
    </div>`;
  } else if (b.jenis === 'film-35mm') {
    blokTeks = `<div class="ft-grid-input-2">
      <input type="text" class="ft-input-mini" data-ft-bingkai-judul value="${esc(b.teksJudul)}" maxlength="48"
        placeholder="${esc(tr('Label film (mis. KODAK 400)'))}" aria-label="${tr('Label film')}">
      <input type="text" class="ft-input-mini" data-ft-bingkai-sub value="${esc(b.teksSub)}" maxlength="16"
        placeholder="${esc(tr('No. frame (mis. 36A)'))}" aria-label="${tr('Nomor frame')}">
    </div>`;
  } else if (b.jenis === 'majalah') {
    blokTeks = `<div class="ft-grid-input-2">
      <input type="text" class="ft-input-mini" data-ft-bingkai-judul value="${esc(b.teksJudul)}" maxlength="48"
        placeholder="${esc(tr('Judul majalah / perjalanan…'))}" aria-label="${tr('Judul majalah')}">
      <input type="text" class="ft-input-mini" data-ft-bingkai-sub value="${esc(b.teksSub)}" maxlength="64"
        placeholder="${esc(tr('Lokasi atau edisi…'))}" aria-label="${tr('Subjudul majalah')}">
    </div>`;
  } else if (b.jenis === 'mockup-browser') {
    blokTeks = `<input type="text" class="ft-input-mini" data-ft-bingkai-judul value="${esc(b.teksJudul)}" maxlength="48"
      placeholder="${esc(tr('Alamat URL bilah browser (mis. hara.app)'))}" aria-label="${tr('Alamat URL browser')}">`;
  } else if (b.jenis === 'palet-warna') {
    blokTeks = `<small class="ft-kurva-tip">${tr('5 warna dominan & kode #HEX diekstrak otomatis dari fotomu.')}</small>`;
  }

  return `<div class="ft-panel-isi">
    <div class="ft-strip-chip">
      ${BINGKAI_JENIS.map(j => `<button type="button" class="ft-pill${b.jenis === j.id ? ' on' : ''}" data-ft-bingkai-jenis="${j.id}">${tr(j.label)}</button>`).join('')}
    </div>

    ${rasioMode ? `<div class="ft-strip-chip" role="group" aria-label="${tr('Perluas Kanvas (Outpaint)')}">
      <span class="ft-kurva-tip">${tr('Perluas Kanvas')}:</span>
      ${OUTPAINT_MODE.map(o => `<button type="button" class="ft-chip${(b.isianPerluas || 'standar') === o.id ? ' on' : ''}" data-ft-bingkai-outpaint="${o.id}">${tr(o.label)}</button>`).join('')}
    </div>` : ''}

    ${aktif ? `<div class="ft-strip-chip">
      ${!mockupMode ? `${WARNA_BINGKAI.map(w => `<button type="button" class="ft-warna-dot${!b.latarBuram && !b.gradien && !b.mesh && b.warna.toLowerCase() === w ? ' on' : ''}" data-ft-bingkai-warna="${w}" style="background:${w}" aria-label="${w}"></button>`).join('')}
      <input type="color" class="ft-color-pick" data-ft-bingkai-warna-pick value="${esc(b.warna)}" aria-label="${tr('Warna bingkai')}">` : ''}
      ${bolehGradien && !mockupMode ? GRADIEN_BINGKAI.map(g => `<button type="button" class="ft-grad-dot${!b.latarBuram && !b.mesh && b.gradien === g.id ? ' on' : ''}" data-ft-bingkai-gradien="${g.id}" style="background:linear-gradient(${g.sudut}deg,${g.dari},${g.ke})" title="${esc(tr(g.label))}" aria-label="${esc(tr(g.label))}"></button>`).join('') : ''}
      ${bolehGradien ? `<span class="ft-pemisah"></span>
      <span class="ft-kurva-tip">${tr('Mesh')}:</span>
      ${MESH_BINGKAI.map(m => `<button type="button" class="ft-grad-dot${(b.mesh || (mockupMode ? 'aurora' : '')) === m.id ? ' on' : ''}" data-ft-bingkai-mesh="${m.id}" style="background:radial-gradient(circle at 25% 25%,${m.c1},${m.c2} 55%,${m.dasar})" title="${esc(tr(m.label))}" aria-label="${esc(tr(m.label))}"></button>`).join('')}` : ''}
      ${bolehBuram ? `<button type="button" class="ft-chip${b.latarBuram ? ' on' : ''}" data-ft-bingkai-buram>${tr('Latar buram')}</button>` : ''}
      ${!mockupMode ? `<button type="button" class="ft-chip${b.garisDalam ? ' on' : ''}" data-ft-bingkai-garis>${tr('Garis dalam')}</button>` : ''}
    </div>

    <div class="${(mockupMode || b.mesh) ? 'ft-grid-slider-4' : 'ft-grid-slider-3'}">
      <label class="ft-mini-sl">
        <span>${tr('Ketebalan')} <b data-ft-val-btebal>${b.tebal}%</b></span>
        <input class="ft-slider" type="range" data-ft-bingkai-sl="tebal" min="0" max="100" step="1" value="${b.tebal}">
      </label>
      <label class="ft-mini-sl">
        <span>${tr('Sudut')} <b data-ft-val-bsudut>${b.sudut}%</b></span>
        <input class="ft-slider" type="range" data-ft-bingkai-sl="sudut" min="0" max="40" step="1" value="${b.sudut}">
      </label>
      <label class="ft-mini-sl">
        <span>${tr('Bayangan')} <b data-ft-val-bbay>${b.bayangan}%</b></span>
        <input class="ft-slider" type="range" data-ft-bingkai-sl="bayangan" min="0" max="100" step="1" value="${b.bayangan}">
      </label>
      ${(mockupMode || b.mesh) ? `<label class="ft-mini-sl">
        <span>${tr('Noise')} <b data-ft-val-bnoise>${b.noise || 0}%</b></span>
        <input class="ft-slider" type="range" data-ft-bingkai-sl="noise" min="0" max="100" step="1" value="${b.noise || 0}">
      </label>` : ''}
    </div>

    ${blokTeks}
    ` : `<div class="ft-strip-chip" style="justify-content:safe center">
      <button type="button" class="ft-chip ft-chip-aksen" data-ft-bingkai-perluas="rasio-9:16">${tr('Perluas Story 9:16')}</button>
      <button type="button" class="ft-chip ft-chip-aksen" data-ft-bingkai-perluas="rasio-16:9">${tr('Perluas 16:9')}</button>
      <button type="button" class="ft-chip ft-chip-aksen" data-ft-bingkai-jenis="mockup-browser">${tr('Mockup Browser')}</button>
      <button type="button" class="ft-chip ft-chip-aksen" data-ft-bingkai-jenis="mockup-kartu3d">${tr('Kartu 3D')}</button>
    </div>
    <small class="ft-kurva-tip">${tr('Pilih bingkai estetik, Mockup Browser/Ponsel/3D berlatar Mesh Gradient, atau Perluas Kanvas (Outpaint).')}</small>`}
  </div>`;
}
