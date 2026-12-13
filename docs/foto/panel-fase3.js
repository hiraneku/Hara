/* Renderer Panel Fase 3 Studio Foto:
   - F3.1: Sistem Multi-Layer & 8 Blend Modes (Gambar Overlay / Watermark PNG)
   - F3.2: Selective Edit & Masking (Gradien Linear, Radial, Kuas Masker + 7 Parameter Lokal)
   - F3.3: Retouch Lokal (Spot Healing otomatis & Clone Stamp dengan titik sumber) */

import { esc } from '../core/dom.js?v=20261213014208';
import { t as tr } from '../core/i18n.js?v=20261213014208';
import { BLEND_MODES, MASKER_PARAM } from './logika.js?v=20261213014208';
import { muatWatermarkTersimpan } from './simpan.js?v=20261213014208';
import { renderKartuWatermark } from './panel-fase4.js?v=20261213014208';
import { KATEGORI_STIKER, STIKER_BAWAAN, WARNA_STIKER_HAMOJI, daftarStikerHamoji } from './stiker.js?v=20261213014208';
import { LAYER_MASK_JENIS, BENTUK_VEKTOR } from './desain-pro.js?v=20261213014208';
import { ikon } from './ikon.js?v=20261213014208';

const RATA_6_OPSI = [
  { id: 'kiri',     label: 'Kiri' },
  { id: 'tengah-h', label: 'Tengah H' },
  { id: 'kanan',    label: 'Kanan' },
  { id: 'atas',     label: 'Atas' },
  { id: 'tengah-v', label: 'Tengah V' },
  { id: 'bawah',    label: 'Bawah' },
];

function renderLaciBentuk(ui) {
  const isi = ui.bentukIsi || '#3b82f6';
  const garis = ui.bentukGaris || '#ffffff';
  return `<div class="ft-stiker-laci">
    <div class="ft-stiker-kepala">
      <strong class="ft-kurva-tip">${tr('Bentuk Vektor Kustom')}</strong>
      <button type="button" class="ft-chip" data-ft-lay-aksi="toggle-bentuk" title="${tr('Tutup')}">${ikon('tutup')}</button>
    </div>
    <div class="ft-strip-chip">
      <label class="ft-warna-pick-wrap" title="${tr('Warna isi')}">
        <input type="color" data-ft-bentuk-isi value="${esc(isi)}" aria-label="${tr('Warna isi')}">
      </label>
      <span class="ft-kurva-tip">${tr('Isi')}</span>
      <label class="ft-warna-pick-wrap" title="${tr('Warna garis')}">
        <input type="color" data-ft-bentuk-garis value="${esc(garis)}" aria-label="${tr('Warna garis')}">
      </label>
      <span class="ft-kurva-tip">${tr('Garis')}</span>
    </div>
    <div class="ft-strip-chip">
      ${BENTUK_VEKTOR.map(b => `<button type="button" class="ft-pill" data-ft-bentuk-pilih="${b.id}">+ ${tr(b.label)}</button>`).join('')}
    </div>
  </div>`;
}

function renderLaciQr(ui) {
  const teks = ui.qrTeks ?? 'https://hara.app';
  const depan = ui.qrDepan || '#111827';
  const latar = ui.qrLatar || '#ffffff';
  const bulat = !!ui.qrBulat;
  return `<div class="ft-stiker-laci">
    <div class="ft-stiker-kepala">
      <strong class="ft-kurva-tip">${tr('Generator QR Code Offline')}</strong>
      <button type="button" class="ft-chip" data-ft-lay-aksi="toggle-qr" title="${tr('Tutup')}">${ikon('tutup')}</button>
    </div>
    <div class="ft-teks-baris-input">
      <input type="text" class="ft-input-mini" data-ft-qr-teks value="${esc(teks)}" maxlength="100"
        placeholder="${esc(tr('Tautan URL, teks, atau kontak…'))}" aria-label="${tr('Isi QR Code')}">
      <button type="button" class="ft-btn-utama" data-ft-qr-tempel>${tr('Tempel QR')}</button>
    </div>
    <div class="ft-strip-chip">
      <label class="ft-warna-pick-wrap" title="${tr('Warna QR')}">
        <input type="color" data-ft-qr-depan value="${esc(depan)}" aria-label="${tr('Warna QR')}">
      </label>
      <span class="ft-kurva-tip">${tr('QR')}</span>
      <label class="ft-warna-pick-wrap" title="${tr('Warna latar QR')}">
        <input type="color" data-ft-qr-latar value="${esc(latar)}" aria-label="${tr('Warna latar QR')}">
      </label>
      <span class="ft-kurva-tip">${tr('Latar')}</span>
      <button type="button" class="ft-chip${bulat ? ' on' : ''}" data-ft-qr-bulat>${tr('Sudut Bulat')}</button>
    </div>
  </div>`;
}

function renderLaciStiker(ui) {
  const kat = ui.stikerGrup || 'kilau';
  const warnaH = ui.stikerWarna || '#ffffff';
  const daftar = kat === 'hamoji'
    ? daftarStikerHamoji(warnaH)
    : STIKER_BAWAAN.filter(s => s.grup === kat);

  return `<div class="ft-stiker-laci">
    <div class="ft-stiker-kepala">
      <div class="ft-param-strip">
        ${KATEGORI_STIKER.map(k => `<button type="button" class="ft-pill${kat === k.id ? ' on' : ''}" data-ft-stiker-grup="${k.id}">${tr(k.label)}</button>`).join('')}
      </div>
      <button type="button" class="ft-chip" data-ft-lay-aksi="toggle-stiker" title="${tr('Tutup')}">${ikon('tutup')}</button>
    </div>
    ${kat === 'hamoji' ? `<div class="ft-strip-chip">
      <span class="ft-kurva-tip">${tr('Warna Hamoji')}:</span>
      ${WARNA_STIKER_HAMOJI.map(w => `<button type="button" class="ft-warna-dot${warnaH === w ? ' on' : ''}" data-ft-stiker-warna="${w}" style="background:${w}" aria-label="${w}"></button>`).join('')}
    </div>` : ''}
    <div class="ft-stiker-grid${kat === 'hamoji' ? ' hamoji' : ''}">
      ${daftar.map(s => `<button type="button" class="ft-stiker-item" data-ft-stiker-pilih="${esc(s.id)}" title="${esc(tr(s.nama))}">
        <span class="ft-stiker-prev">${s.previewHtml || s.svg}</span>
        <span class="ft-stiker-lbl">${esc(tr(s.nama))}</span>
      </button>`).join('')}
    </div>
  </div>`;
}

/* ── F3.1 + F4.7 + F5.6 + F6.10 + F6.13 + F6.14: Multi-Layer, Double Exposure, Layer Masking, Bentuk, QR, & Alignment ── */
export function renderPanelLapisan(resep, ui) {
  const daftar = resep.lapisan || [];
  const aktif = daftar.find(x => x.id === ui.lapisanId) || daftar[daftar.length - 1] || null;
  const idxAktif = aktif ? daftar.findIndex(x => x.id === aktif.id) : -1;
  const wmHtml = renderKartuWatermark(resep, muatWatermarkTersimpan());
  const laciHtml = ui.stikerTerbuka
    ? renderLaciStiker(ui)
    : (ui.bentukTerbuka ? renderLaciBentuk(ui) : (ui.qrTerbuka ? renderLaciQr(ui) : ''));

  if (!aktif) {
    return `<div class="ft-panel-isi">
      <div class="ft-panel-tengah">
        <div class="ft-strip-chip" style="justify-content:center">
          <button type="button" class="ft-btn-utama" data-ft-lay-aksi="toggle-stiker">
            ${ikon('stiker')} ${tr('Stiker & Hamoji')}
          </button>
          <button type="button" class="ft-btn-sekunder" data-ft-lay-aksi="tambah">
            ${ikon('tambah')} ${tr('Tambah Gambar Overlay')}
          </button>
          <button type="button" class="ft-btn-sekunder" data-ft-lay-aksi="toggle-bentuk">
            ${ikon('kotak')} ${tr('Bentuk')}
          </button>
          <button type="button" class="ft-btn-sekunder" data-ft-lay-aksi="toggle-qr">
            ${tr('QR Code')}
          </button>
        </div>
        <small class="ft-kurva-tip">${tr('Tempel stiker SVG, Hamoji, bentuk vektor, QR Code offline, atau foto kedua untuk Double Exposure.')}</small>
      </div>
      ${laciHtml}
      ${wmHtml}
    </div>`;
  }

  const mJenis = aktif.maskerJenis || 'tanpa';
  const tampilMaskerBar = !!ui.lapisanMaskerBuka || mJenis !== 'tanpa';
  const mKuasMode = ui.lapisanKuasMode === 'pulih' ? 'pulih' : 'hapus';

  return `<div class="ft-panel-isi">
    <div class="ft-param-strip">
      <button type="button" class="ft-chip ft-chip-aksen${ui.stikerTerbuka ? ' on' : ''}" data-ft-lay-aksi="toggle-stiker">${ikon('stiker')} ${tr('Stiker')}</button>
      <button type="button" class="ft-chip ft-chip-aksen" data-ft-lay-aksi="tambah">${ikon('tambah')} ${tr('Overlay')}</button>
      <button type="button" class="ft-chip ft-chip-aksen${ui.bentukTerbuka ? ' on' : ''}" data-ft-lay-aksi="toggle-bentuk">${tr('Bentuk')}</button>
      <button type="button" class="ft-chip ft-chip-aksen${ui.qrTerbuka ? ' on' : ''}" data-ft-lay-aksi="toggle-qr">${tr('QR Code')}</button>
      ${daftar.map((l, i) => `<button type="button" class="ft-pill${l.id === aktif.id ? ' on' : ''}${!l.tampil ? ' ft-redup' : ''}" data-ft-lay-pilih="${esc(l.id)}">
        ${esc(l.nama.slice(0, 12) || (`L${i + 1}`))}
      </button>`).join('')}
    </div>
    ${laciHtml}

    <div class="ft-strip-chip">
      <button type="button" class="ft-chip${aktif.tampil ? ' on' : ''}" data-ft-lay-aksi="tampil" title="${tr('Tampilkan/Sembunyikan')}">
        ${ikon(aktif.tampil ? 'mata' : 'mataTutup')} ${tr(aktif.tampil ? 'Tampil' : 'Tersembunyi')}
      </button>
      <button type="button" class="ft-chip${aktif.kunci ? ' on' : ''}" data-ft-lay-aksi="kunci" title="${tr('Kunci posisi lapisan')}">
        ${ikon('kunci')} ${tr(aktif.kunci ? 'Terkunci' : 'Kunci')}
      </button>
      <button type="button" class="ft-chip${tampilMaskerBar ? ' on' : ''}" data-ft-lay-aksi="toggle-masker">${ikon('masker')} ${tr('Masker Lapisan')}</button>
      <button type="button" class="ft-chip ft-chip-aksen" data-ft-lay-aksi="double-exp">${tr('Double Exposure')}</button>
      <button type="button" class="ft-chip" data-ft-lay-aksi="naik"${idxAktif >= daftar.length - 1 ? ' disabled' : ''} title="${tr('Naikkan urutan')}">${ikon('atas')}</button>
      <button type="button" class="ft-chip" data-ft-lay-aksi="turun"${idxAktif <= 0 ? ' disabled' : ''} title="${tr('Turunkan urutan')}">${ikon('bawah')}</button>
      <button type="button" class="ft-chip" data-ft-lay-aksi="duplikat" title="${tr('Duplikat lapisan')}">${ikon('salin')}</button>
      <button type="button" class="ft-chip ft-chip-bahaya" data-ft-lay-aksi="hapus" title="${tr('Hapus lapisan')}">${ikon('hapus')}</button>
    </div>

    ${tampilMaskerBar ? `<div class="ft-stiker-laci">
      <div class="ft-strip-chip">
        ${LAYER_MASK_JENIS.map(mj => `<button type="button" class="ft-pill${mJenis === mj.id ? ' on' : ''}" data-ft-lay-mjenis="${mj.id}">${tr(mj.label)}</button>`).join('')}
        ${mJenis !== 'tanpa' ? `<button type="button" class="ft-chip${aktif.maskerBalik ? ' on' : ''}" data-ft-lay-aksi="mbalik">${ikon('balikMask')} ${tr('Balik Masker')}</button>` : ''}
        ${mJenis === 'kuas' ? `
          <button type="button" class="ft-chip${mKuasMode === 'hapus' ? ' on' : ''}" data-ft-lay-mkuas="hapus">${tr('Hapus')}</button>
          <button type="button" class="ft-chip${mKuasMode === 'pulih' ? ' on' : ''}" data-ft-lay-mkuas="pulih">${tr('Pulihkan')}</button>
          <button type="button" class="ft-chip" data-ft-lay-aksi="mreset">${ikon('reset')}</button>
        ` : ''}
      </div>
      ${mJenis !== 'tanpa' ? `<div class="${mJenis === 'kuas' ? 'ft-grid-slider-2' : ''}">
        <label class="ft-mini-sl">
          <span>${tr('Kelembutan')} <b data-ft-val-lmhalus>${aktif.maskerHalus ?? 55}%</b></span>
          <input class="ft-slider" type="range" data-ft-lay-msl="maskerHalus" min="5" max="100" step="1" value="${aktif.maskerHalus ?? 55}">
        </label>
        ${mJenis === 'kuas' ? `<label class="ft-mini-sl">
          <span>${tr('Ukuran kuas')} <b data-ft-val-lmuk>${aktif.maskerUkuran ?? 16}%</b></span>
          <input class="ft-slider" type="range" data-ft-lay-msl="maskerUkuran" min="4" max="40" step="1" value="${aktif.maskerUkuran ?? 16}">
        </label>` : ''}
      </div>` : ''}
      ${mJenis === 'kuas' ? `<small class="ft-kurva-tip">${tr('Usap langsung di atas lapisan pada foto untuk menghapus atau memulihkan sebagian lapisan.')}</small>` : ''}
    </div>` : ''}

    <div class="ft-strip-chip" role="group" aria-label="${tr('Mode campur lapisan')}">
      ${BLEND_MODES.map(b => `<button type="button" class="ft-chip${aktif.blend === b.id ? ' on' : ''}" data-ft-lay-blend="${b.id}">${b.label}</button>`).join('')}
    </div>

    <div class="ft-strip-chip" role="group" aria-label="${tr('Perataan 6-arah')}">
      <span class="ft-kurva-tip">${tr('Ratakan')}:</span>
      ${RATA_6_OPSI.map(r => `<button type="button" class="ft-chip" data-ft-lay-rata="${r.id}">${tr(r.label)}</button>`).join('')}
    </div>

    <div class="ft-grid-slider-3">
      <label class="ft-mini-sl">
        <span>${tr('Ukuran')} <b data-ft-val-lskala>${Math.round(aktif.skala * 100)}%</b></span>
        <input class="ft-slider" type="range" data-ft-lay-sl="skala" min="0.08" max="2.5" step="0.02" value="${aktif.skala}">
      </label>
      <label class="ft-mini-sl">
        <span>${tr('Putar')} <b data-ft-val-lrot>${aktif.rotasi}°</b></span>
        <input class="ft-slider" type="range" data-ft-lay-sl="rotasi" min="-180" max="180" step="1" value="${aktif.rotasi}">
      </label>
      <label class="ft-mini-sl">
        <span>${tr('Opasitas')} <b data-ft-val-lopas>${aktif.opasitas}%</b></span>
        <input class="ft-slider" type="range" data-ft-lay-sl="opasitas" min="0" max="100" step="1" value="${aktif.opasitas}">
      </label>
    </div>
    ${wmHtml}
  </div>`;
}

/* ── F3.2: Panel Selective Edit & Masking ── */
export function renderPanelMasker(resep, ui) {
  const daftar = resep.masker || [];
  const aktif = daftar.find(x => x.id === ui.maskerId) || daftar[daftar.length - 1] || null;
  const paramId = ui.maskerParam || 'exposure';

  if (!aktif) {
    return `<div class="ft-panel-isi ft-panel-tengah">
      <div class="ft-strip-chip" style="justify-content:center">
        <button type="button" class="ft-btn-utama" data-ft-msk-tambah="subjek">${ikon('efek')} ${tr('Subjek AI')}</button>
        <button type="button" class="ft-btn-sekunder" data-ft-msk-tambah="latar">${ikon('efek')} ${tr('Latar AI')}</button>
        <button type="button" class="ft-btn-sekunder" data-ft-msk-tambah="langit">${ikon('efek')} ${tr('Langit AI')}</button>
        <button type="button" class="ft-btn-sekunder" data-ft-msk-tambah="linear">${ikon('tambah')} ${tr('Gradien Linear')}</button>
        <button type="button" class="ft-btn-sekunder" data-ft-msk-tambah="radial">${ikon('tambah')} ${tr('Gradien Radial')}</button>
        <button type="button" class="ft-btn-sekunder" data-ft-msk-tambah="kuas">${ikon('tambah')} ${tr('Kuas Masker')}</button>
        <button type="button" class="ft-btn-sekunder" data-ft-msk-tambah="luminance">${ikon('tambah')} ${tr('Masker Kecerahan')}</button>
        <button type="button" class="ft-btn-sekunder" data-ft-msk-tambah="color">${ikon('tambah')} ${tr('Masker Warna')}</button>
      </div>
      <small class="ft-kurva-tip">${tr('Edit sebagian area foto saja (mis. gelapkan langit atau sorot wajah) dengan masker halus.')}</small>
    </div>`;
  }

  const pDef = MASKER_PARAM.find(p => p.id === paramId) || MASKER_PARAM[0];
  const valP = aktif[pDef.id] ?? 0;

  return `<div class="ft-panel-isi">
    <div class="ft-param-strip">
      <button type="button" class="ft-chip ft-chip-aksen" data-ft-msk-tambah="subjek">+ ${tr('Subjek AI')}</button>
      <button type="button" class="ft-chip ft-chip-aksen" data-ft-msk-tambah="latar">+ ${tr('Latar AI')}</button>
      <button type="button" class="ft-chip ft-chip-aksen" data-ft-msk-tambah="langit">+ ${tr('Langit AI')}</button>
      <button type="button" class="ft-chip ft-chip-aksen" data-ft-msk-tambah="linear">+ ${tr('Linear')}</button>
      <button type="button" class="ft-chip ft-chip-aksen" data-ft-msk-tambah="radial">+ ${tr('Radial')}</button>
      <button type="button" class="ft-chip ft-chip-aksen" data-ft-msk-tambah="kuas">+ ${tr('Kuas')}</button>
      <button type="button" class="ft-chip ft-chip-aksen" data-ft-msk-tambah="luminance">+ ${tr('Kecerahan')}</button>
      <button type="button" class="ft-chip ft-chip-aksen" data-ft-msk-tambah="color">+ ${tr('Warna')}</button>
      ${daftar.map((m, i) => `<button type="button" class="ft-pill${m.id === aktif.id ? ' on' : ''}${!m.tampil ? ' ft-redup' : ''}" data-ft-msk-pilih="${esc(m.id)}">
        ${esc(tr(m.nama))} ${i + 1}
      </button>`).join('')}
    </div>

    <div class="ft-strip-chip">
      <button type="button" class="ft-chip${ui.tampilOverlayMasker ? ' on' : ''}" data-ft-msk-aksi="overlay">${ikon('mata')} ${tr('Overlay Merah')}</button>
      <button type="button" class="ft-chip${aktif.balik ? ' on' : ''}" data-ft-msk-aksi="balik">${ikon('balikMask')} ${tr('Balik Masker')}</button>
      <button type="button" class="ft-chip${aktif.tampil ? ' on' : ''}" data-ft-msk-aksi="tampil">${ikon(aktif.tampil ? 'mata' : 'mataTutup')}</button>
      ${aktif.jenis === 'kuas' ? `<button type="button" class="ft-chip" data-ft-msk-aksi="bersih-kuas">${ikon('reset')} ${tr('Bersihkan sapuan')}</button>` : ''}
      ${aktif.jenis === 'luminance' ? `
        <button type="button" class="ft-chip" data-ft-msk-lpreset="bayangan">${tr('Bayangan')}</button>
        <button type="button" class="ft-chip" data-ft-msk-lpreset="tengah">${tr('Midtones')}</button>
        <button type="button" class="ft-chip" data-ft-msk-lpreset="sorot">${tr('Sorotan')}</button>
      ` : ''}
      ${aktif.jenis === 'color' ? `
        <button type="button" class="ft-chip${ui.maskerPipetWarna ? ' on' : ' ft-chip-aksen'}" data-ft-msk-aksi="pipet-warna">${ikon('pipet')} ${tr(ui.maskerPipetWarna ? 'Ketuk foto…' : 'Pilih di Foto')}</button>
        <label class="ft-warna-pick-wrap" title="${tr('Warna target masker')}">
          <input type="color" data-ft-msk-warna value="${esc(aktif.cTarget || '#3b82f6')}" aria-label="${tr('Warna target masker')}">
        </label>
      ` : ''}
      <button type="button" class="ft-chip ft-chip-bahaya" data-ft-msk-aksi="hapus">${ikon('hapus')}</button>
    </div>

    <div class="ft-param-strip">
      ${MASKER_PARAM.map(p => {
        const v = aktif[p.id] ?? 0;
        return `<button type="button" class="ft-pill${p.id === pDef.id ? ' on' : ''}${v !== 0 ? ' berubah' : ''}" data-ft-msk-param="${p.id}">${tr(p.label)}</button>`;
      }).join('')}
    </div>

    ${aktif.jenis === 'luminance' ? `<div class="ft-grid-slider-3">
      <label class="ft-mini-sl">
        <span>${tr(pDef.label)} <b data-ft-val-mparam>${valP > 0 ? '+' : ''}${valP}</b></span>
        <input class="ft-slider" type="range" data-ft-msk-sl="${pDef.id}" min="-100" max="100" step="1" value="${valP}">
      </label>
      <label class="ft-mini-sl">
        <span>${tr('Rentang Min')} <b data-ft-val-mlmin>${aktif.lMin ?? 60}%</b></span>
        <input class="ft-slider" type="range" data-ft-msk-sl="lMin" min="0" max="98" step="1" value="${aktif.lMin ?? 60}">
      </label>
      <label class="ft-mini-sl">
        <span>${tr('Rentang Maks')} <b data-ft-val-mlmax>${aktif.lMax ?? 100}%</b></span>
        <input class="ft-slider" type="range" data-ft-msk-sl="lMax" min="2" max="100" step="1" value="${aktif.lMax ?? 100}">
      </label>
    </div>` : (aktif.jenis === 'color' ? `<div class="ft-grid-slider-3">
      <label class="ft-mini-sl">
        <span>${tr(pDef.label)} <b data-ft-val-mparam>${valP > 0 ? '+' : ''}${valP}</b></span>
        <input class="ft-slider" type="range" data-ft-msk-sl="${pDef.id}" min="-100" max="100" step="1" value="${valP}">
      </label>
      <label class="ft-mini-sl">
        <span>${tr('Toleransi')} <b data-ft-val-mcren>${aktif.cRentang ?? 34}</b></span>
        <input class="ft-slider" type="range" data-ft-msk-sl="cRentang" min="5" max="100" step="1" value="${aktif.cRentang ?? 34}">
      </label>
      <label class="ft-mini-sl">
        <span>${tr('Halus Tepi')} <b data-ft-val-mchal>${aktif.cHalus ?? 18}</b></span>
        <input class="ft-slider" type="range" data-ft-msk-sl="cHalus" min="5" max="60" step="1" value="${aktif.cHalus ?? 18}">
      </label>
    </div>` : `<div class="ft-grid-slider-2">
      <label class="ft-mini-sl">
        <span>${tr(pDef.label)} <b data-ft-val-mparam>${valP > 0 ? '+' : ''}${valP}</b></span>
        <input class="ft-slider" type="range" data-ft-msk-sl="${pDef.id}" min="-100" max="100" step="1" value="${valP}">
      </label>
      ${aktif.jenis === 'kuas' ? `<label class="ft-mini-sl">
        <span>${tr('Ukuran kuas')} <b data-ft-val-muk>${aktif.ukuran}%</b></span>
        <input class="ft-slider" type="range" data-ft-msk-sl="ukuran" min="2" max="40" step="1" value="${aktif.ukuran}">
      </label>` : `<label class="ft-mini-sl">
        <span>${tr('Kelembutan tepi')} <b data-ft-val-mfth>${aktif.feather}%</b></span>
        <input class="ft-slider" type="range" data-ft-msk-sl="feather" min="0" max="100" step="1" value="${aktif.feather}">
      </label>`}
    </div>`)}
    <small class="ft-kurva-tip">${aktif.jenis === 'linear'
      ? tr('Seret di kanvas untuk menarik arah gradien linear.')
      : (aktif.jenis === 'radial'
        ? tr('Seret di kanvas untuk memindahkan pusat & jangkauan gradien radial.')
        : (aktif.jenis === 'luminance'
          ? tr('Pilih Bayangan/Midtones/Sorotan atau geser batas kecerahan untuk masking otomatis.')
          : (aktif.jenis === 'color'
            ? tr('Ketuk Pilih di Foto lalu sentuh warna langit/objek yang ingin diedit terpisah.')
            : tr('Sapu jari/kursor langsung di kanvas untuk mewarnai area masker.'))))}</small>
  </div>`;
}

/* ── F3.3, F6.8, F6.9, & AI Batch 2: Panel Retouch Pro, Liquify Warp, & Wajah AI ── */
export function renderPanelRetouch(resep, ui) {
  const sub = ui.retouchSub || 'retouch'; /* 'retouch' | 'liquify' | 'wajah-ai' */
  const jmlRt = (resep.retouch || []).length;
  const jmlLq = (resep.liquify || []).length;

  if (sub === 'wajah-ai') {
    const e = resep.efek || {};
    const adaMaskWajah = !!(e.aiKulitMask || e.aiWajahMask || e.aiRambutMask);
    const warnaRambutCepat = ['#4a2511', '#92400e', '#b91c1c', '#7c3aed', '#2563eb', '#e11d48', '#d4d4d8'];
    return `<div class="ft-panel-isi">
      <div class="ft-submode-bar">
        <button type="button" class="ft-pill" data-ft-rt-sub="retouch">${tr('Retouch Pro')}</button>
        <button type="button" class="ft-pill" data-ft-rt-sub="liquify">${tr('Liquify Warp')}</button>
        <button type="button" class="ft-pill on" data-ft-rt-sub="wajah-ai">${tr('Wajah AI')}</button>
        ${adaMaskWajah ? `<button type="button" class="ft-pill ft-pill-kanan" data-ft-ai-potret="reset">${tr('Reset AI')}</button>` : ''}
      </div>
      <div class="ft-strip-chip">
        <button type="button" class="ft-chip ft-chip-aksen${adaMaskWajah ? ' on' : ''}" data-ft-ai-potret="deteksi">${ikon('efek')} ${tr(adaMaskWajah ? 'Deteksi Ulang Wajah' : 'Deteksi Wajah AI')}</button>
        <button type="button" class="ft-chip" data-ft-ai-potret="sensor-mosaic">${tr('Sensor Mozaik Wajah')}</button>
        <button type="button" class="ft-chip" data-ft-ai-potret="sensor-blur">${tr('Blur Wajah')}</button>
        <button type="button" class="ft-chip" data-ft-ai-potret="auto-redeye">${tr('Auto Red-Eye')}</button>
      </div>
      ${adaMaskWajah ? `<div class="ft-grid-slider-3">
        <label class="ft-mini-sl">
          <span>${tr('Soft Skin AI')} <b data-ft-val-aiskin>${e.aiSoftSkin || 0}%</b></span>
          <input class="ft-slider" type="range" data-ft-efek-sl="aiSoftSkin" min="0" max="100" step="1" value="${e.aiSoftSkin || 0}">
        </label>
        <label class="ft-mini-sl">
          <span>${tr('Terangkan Wajah')} <b data-ft-val-aiterang>${(e.aiTerangWajah || 0) > 0 ? '+' : ''}${e.aiTerangWajah || 0}</b></span>
          <input class="ft-slider" type="range" data-ft-efek-sl="aiTerangWajah" min="-50" max="100" step="1" value="${e.aiTerangWajah || 0}">
        </label>
        <label class="ft-mini-sl">
          <span>${tr('Warna Rambut')} <b data-ft-val-airambut>${e.aiRambutKuat || 0}%</b></span>
          <input class="ft-slider" type="range" data-ft-efek-sl="aiRambutKuat" min="0" max="100" step="1" value="${e.aiRambutKuat || 0}">
        </label>
        <label class="ft-mini-sl">
          <span>${tr('Restorasi Wajah')} <b data-ft-val-airest>${e.aiRestorasiWajah || 0}%</b></span>
          <input class="ft-slider" type="range" data-ft-efek-sl="aiRestorasiWajah" min="0" max="100" step="1" value="${e.aiRestorasiWajah || 0}">
        </label>
      </div>
      <div class="ft-warna-baris">
        ${warnaRambutCepat.map(w => `<button type="button" class="ft-warna-dot${(e.aiRambutWarna || '').toLowerCase() === w ? ' on' : ''}" data-ft-ai-rambut-warna="${w}" style="--c:${w};background:${w}" aria-label="${w}"></button>`).join('')}
        <input type="color" class="ft-color-pick" data-ft-ai-rambut-pick value="${esc(e.aiRambutWarna || '#7c3aed')}" aria-label="${tr('Warna rambut AI')}">
      </div>` : `<small class="ft-kurva-tip">${tr('Ketuk Deteksi Wajah AI untuk Soft Skin khusus kulit (mata/bibir tetap tajam), Terangkan Wajah, ganti warna rambut, atau Sensor Wajah 1-ketuk.')}</small>`}
      <div class="ft-ai-blok">
        <div class="ft-strip-chip">
          <strong class="ft-kurva-tip" style="margin:0">${tr('Frequency Separation (Kulit & Pori)')}</strong>
          <button type="button" class="ft-chip${e.fsSeluruh ? ' on' : ''}" data-ft-fs-seluruh>${tr(e.fsSeluruh ? 'Seluruh Foto' : 'Area Kulit')}</button>
        </div>
        <div class="ft-grid-slider-2">
          <label class="ft-mini-sl">
            <span>${tr('Ratakan Warna Kulit')} <b data-ft-val-fsrata>${e.fsRatakan || 0}%</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="fsRatakan" min="0" max="100" step="1" value="${e.fsRatakan || 0}">
          </label>
          <label class="ft-mini-sl">
            <span>${tr('Tekstur Pori (HF)')} <b data-ft-val-fstek>${(e.fsTekstur || 0) > 0 ? '+' : ''}${e.fsTekstur || 0}%</b></span>
            <input class="ft-slider" type="range" data-ft-efek-sl="fsTekstur" min="-50" max="100" step="1" value="${e.fsTekstur || 0}">
          </label>
        </div>
      </div>
    </div>`;
  }

  if (sub === 'liquify') {
    const lqMode = ui.liquifyMode || 'push';
    const lqUk = ui.liquifyUkuran || 14;
    const lqKuat = ui.liquifyKuat ?? 55;
    const tipLq = {
      push:        'Geser jari/kursor di foto untuk mendorong bentuk secara halus.',
      bloat:       'Tekan atau sapu area foto untuk menggembungkan ukuran secara halus.',
      pinch:       'Tekan atau sapu area foto untuk merampingkan/mengecilkan bentuk.',
      reconstruct: 'Usap area yang pernah diubah untuk memulihkannya ke bentuk semula.',
    }[lqMode];
    return `<div class="ft-panel-isi">
      <div class="ft-submode-bar">
        <button type="button" class="ft-pill" data-ft-rt-sub="retouch">${tr('Retouch Pro')}</button>
        <button type="button" class="ft-pill on" data-ft-rt-sub="liquify">${tr('Liquify Warp')}</button>
        <button type="button" class="ft-pill" data-ft-rt-sub="wajah-ai">${tr('Wajah AI')}</button>
        <button type="button" class="ft-pill ft-pill-kanan" data-ft-lq-aksi="urungkan"${jmlLq ? '' : ' disabled'}>${ikon('undo')}</button>
        <button type="button" class="ft-pill" data-ft-lq-aksi="bersihkan"${jmlLq ? '' : ' disabled'}>${ikon('hapus')} (${jmlLq})</button>
      </div>
      <div class="ft-strip-chip">
        ${[
          { id: 'push',        label: 'Dorong' },
          { id: 'bloat',       label: 'Kembung' },
          { id: 'pinch',       label: 'Kecilkan' },
          { id: 'reconstruct', label: 'Pulihkan' },
        ].map(m => `<button type="button" class="ft-pill${lqMode === m.id ? ' on' : ''}" data-ft-lq-mode="${m.id}">${tr(m.label)}</button>`).join('')}
      </div>
      <div class="ft-grid-slider-2">
        <label class="ft-mini-sl">
          <span>${tr('Ukuran')} <b data-ft-val-lquk>${lqUk}%</b></span>
          <input class="ft-slider" type="range" data-ft-lq-sl="ukuran" min="3" max="45" step="1" value="${lqUk}">
        </label>
        <label class="ft-mini-sl">
          <span>${tr('Kekuatan')} <b data-ft-val-lqkuat>${lqKuat}%</b></span>
          <input class="ft-slider" type="range" data-ft-lq-sl="kuat" min="10" max="100" step="1" value="${lqKuat}">
        </label>
      </div>
      <small class="ft-kurva-tip">${tr(tipLq)}</small>
    </div>`;
  }

  const mode = ui.retouchMode || 'heal';
  const siapSumber = !!ui.retouchPilihSumber;
  const tipRt = {
    heal:   'Ketuk atau sapu noda kecil di foto — tekstur sekitar otomatis menyatu halus.',
    clone:  'Tetapkan titik sumber terlebih dulu, lalu sapu area yang ingin ditimpa.',
    dodge:  'Sapu area wajah/objek untuk menerangkan sorotan & membentuk dimensi.',
    burn:   'Sapu area bayangan untuk memperdalam kontras & drama lokal.',
    skin:   'Sapu area kulit untuk menghaluskan tekstur tanpa mengaburkan mata/bibir.',
    detail: 'Sapu mata, rambut, atau detail produk untuk menajamkan tekstur lokal.',
    redeye: 'Ketuk tepat di pupil mata merah akibat flash untuk menetralkannya 1-ketuk.',
    magic:  'Coret objek mengganggu (orang, tiang, kabel, watermark) — area otomatis diisi ulang, atau ketuk Proses AI LaMa untuk hasil HD.',
  }[mode] || '';
  const jmlMagic = (resep.retouch || []).filter(x => x.jenis === 'magic').length;

  return `<div class="ft-panel-isi">
    <div class="ft-submode-bar">
      <button type="button" class="ft-pill on" data-ft-rt-sub="retouch">${tr('Retouch Pro')}</button>
      <button type="button" class="ft-pill" data-ft-rt-sub="liquify">${tr('Liquify Warp')}</button>
      <button type="button" class="ft-pill" data-ft-rt-sub="wajah-ai">${tr('Wajah AI')}</button>
      <button type="button" class="ft-pill ft-pill-kanan" data-ft-rt-aksi="urungkan"${jmlRt ? '' : ' disabled'}>${ikon('undo')}</button>
      <button type="button" class="ft-pill" data-ft-rt-aksi="bersihkan"${jmlRt ? '' : ' disabled'}>${ikon('hapus')} (${jmlRt})</button>
    </div>
    <div class="ft-strip-chip">
      <button type="button" class="ft-pill${mode === 'magic' ? ' on' : ''}" data-ft-rt-mode="magic">${ikon('efek')} ${tr('Magic Eraser')}</button>
      <button type="button" class="ft-pill${mode === 'heal' ? ' on' : ''}" data-ft-rt-mode="heal">${ikon('retouch')} ${tr('Spot Heal')}</button>
      <button type="button" class="ft-pill${mode === 'clone' ? ' on' : ''}" data-ft-rt-mode="clone">${ikon('target')} ${tr('Clone Stamp')}</button>
      <button type="button" class="ft-pill${mode === 'dodge' ? ' on' : ''}" data-ft-rt-mode="dodge">${tr('Dodge')}</button>
      <button type="button" class="ft-pill${mode === 'burn' ? ' on' : ''}" data-ft-rt-mode="burn">${tr('Burn')}</button>
      <button type="button" class="ft-pill${mode === 'skin' ? ' on' : ''}" data-ft-rt-mode="skin">${tr('Soft Skin')}</button>
      <button type="button" class="ft-pill${mode === 'detail' ? ' on' : ''}" data-ft-rt-mode="detail">${tr('Detail')}</button>
      <button type="button" class="ft-pill${mode === 'redeye' ? ' on' : ''}" data-ft-rt-mode="redeye">${tr('Red-Eye')}</button>
      ${mode === 'magic' && jmlMagic > 0 ? `<button type="button" class="ft-chip ft-chip-aksen" data-ft-rt-aksi="magic-lama">${ikon('efek')} ${tr('Proses AI LaMa')}</button>` : ''}
      ${mode === 'clone' ? `<button type="button" class="ft-chip${siapSumber ? ' on' : ' ft-chip-aksen'}" data-ft-rt-aksi="pilih-sumber">
        ${ikon('target')} ${tr(siapSumber ? 'Ketuk foto utk sumber…' : 'Pilih Titik Sumber')}
      </button>` : ''}
    </div>

    <div class="ft-grid-slider-3">
      <label class="ft-mini-sl">
        <span>${tr('Ukuran')} <b data-ft-val-ruk>${ui.retouchUkuran || 7}%</b></span>
        <input class="ft-slider" type="range" data-ft-rt-sl="ukuran" min="2" max="25" step="1" value="${ui.retouchUkuran || 7}">
      </label>
      <label class="ft-mini-sl">
        <span>${tr('Kelembutan')} <b data-ft-val-rlem>${ui.retouchLembut ?? 65}%</b></span>
        <input class="ft-slider" type="range" data-ft-rt-sl="lembut" min="0" max="100" step="1" value="${ui.retouchLembut ?? 65}">
      </label>
      <label class="ft-mini-sl">
        <span>${tr('Opasitas')} <b data-ft-val-ropas>${ui.retouchOpasitas ?? 100}%</b></span>
        <input class="ft-slider" type="range" data-ft-rt-sl="opasitas" min="15" max="100" step="1" value="${ui.retouchOpasitas ?? 100}">
      </label>
    </div>
    <small class="ft-kurva-tip">${tr(tipRt)}</small>
  </div>`;
}
