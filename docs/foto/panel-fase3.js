/* Renderer Panel Fase 3 Studio Foto:
   - F3.1: Sistem Multi-Layer & 8 Blend Modes (Gambar Overlay / Watermark PNG)
   - F3.2: Selective Edit & Masking (Gradien Linear, Radial, Kuas Masker + 7 Parameter Lokal)
   - F3.3: Retouch Lokal (Spot Healing otomatis & Clone Stamp dengan titik sumber) */

import { esc } from '../core/dom.js?v=20261212095459';
import { t as tr } from '../core/i18n.js?v=20261212095459';
import { BLEND_MODES, MASKER_PARAM } from './logika.js?v=20261212095459';
import { muatWatermarkTersimpan } from './simpan.js?v=20261212095459';
import { renderKartuWatermark } from './panel-fase4.js?v=20261212095459';
import { KATEGORI_STIKER, STIKER_BAWAAN, WARNA_STIKER_HAMOJI, daftarStikerHamoji } from './stiker.js?v=20261212095459';
import { ikon } from './ikon.js?v=20261212095459';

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

/* ── F3.1 + F4.7 + F5.6: Panel Multi-Layer, Stiker SVG & Hamoji, & Watermark 1-Ketuk ── */
export function renderPanelLapisan(resep, ui) {
  const daftar = resep.lapisan || [];
  const aktif = daftar.find(x => x.id === ui.lapisanId) || daftar[daftar.length - 1] || null;
  const idxAktif = aktif ? daftar.findIndex(x => x.id === aktif.id) : -1;
  const wmHtml = renderKartuWatermark(resep, muatWatermarkTersimpan());
  const laciHtml = ui.stikerTerbuka ? renderLaciStiker(ui) : '';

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
        </div>
        <small class="ft-kurva-tip">${tr('Tempel stiker vektor SVG, Hamoji Hara, watermark PNG, atau foto kedua dengan 8 Blend Modes.')}</small>
      </div>
      ${laciHtml}
      ${wmHtml}
    </div>`;
  }

  return `<div class="ft-panel-isi">
    <div class="ft-param-strip">
      <button type="button" class="ft-chip ft-chip-aksen${ui.stikerTerbuka ? ' on' : ''}" data-ft-lay-aksi="toggle-stiker">${ikon('stiker')} ${tr('Stiker')}</button>
      <button type="button" class="ft-chip ft-chip-aksen" data-ft-lay-aksi="tambah">${ikon('tambah')} ${tr('Overlay')}</button>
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
      <button type="button" class="ft-chip" data-ft-lay-aksi="naik"${idxAktif >= daftar.length - 1 ? ' disabled' : ''} title="${tr('Naikkan urutan')}">${ikon('atas')}</button>
      <button type="button" class="ft-chip" data-ft-lay-aksi="turun"${idxAktif <= 0 ? ' disabled' : ''} title="${tr('Turunkan urutan')}">${ikon('bawah')}</button>
      <button type="button" class="ft-chip" data-ft-lay-aksi="duplikat" title="${tr('Duplikat lapisan')}">${ikon('salin')}</button>
      <button type="button" class="ft-chip ft-chip-bahaya" data-ft-lay-aksi="hapus" title="${tr('Hapus lapisan')}">${ikon('hapus')}</button>
    </div>

    <div class="ft-strip-chip" role="group" aria-label="${tr('Mode campur lapisan')}">
      ${BLEND_MODES.map(b => `<button type="button" class="ft-chip${aktif.blend === b.id ? ' on' : ''}" data-ft-lay-blend="${b.id}">${b.label}</button>`).join('')}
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
        <button type="button" class="ft-btn-utama" data-ft-msk-tambah="linear">${ikon('tambah')} ${tr('Gradien Linear')}</button>
        <button type="button" class="ft-btn-sekunder" data-ft-msk-tambah="radial">${ikon('tambah')} ${tr('Gradien Radial')}</button>
        <button type="button" class="ft-btn-sekunder" data-ft-msk-tambah="kuas">${ikon('tambah')} ${tr('Kuas Masker')}</button>
      </div>
      <small class="ft-kurva-tip">${tr('Edit sebagian area foto saja (mis. gelapkan langit atau sorot wajah) dengan masker halus.')}</small>
    </div>`;
  }

  const pDef = MASKER_PARAM.find(p => p.id === paramId) || MASKER_PARAM[0];
  const valP = aktif[pDef.id] ?? 0;

  return `<div class="ft-panel-isi">
    <div class="ft-param-strip">
      <button type="button" class="ft-chip ft-chip-aksen" data-ft-msk-tambah="linear">+ ${tr('Linear')}</button>
      <button type="button" class="ft-chip ft-chip-aksen" data-ft-msk-tambah="radial">+ ${tr('Radial')}</button>
      <button type="button" class="ft-chip ft-chip-aksen" data-ft-msk-tambah="kuas">+ ${tr('Kuas')}</button>
      ${daftar.map((m, i) => `<button type="button" class="ft-pill${m.id === aktif.id ? ' on' : ''}${!m.tampil ? ' ft-redup' : ''}" data-ft-msk-pilih="${esc(m.id)}">
        ${esc(tr(m.nama))} ${i + 1}
      </button>`).join('')}
    </div>

    <div class="ft-strip-chip">
      <button type="button" class="ft-chip${ui.tampilOverlayMasker ? ' on' : ''}" data-ft-msk-aksi="overlay">${ikon('mata')} ${tr('Overlay Merah')}</button>
      <button type="button" class="ft-chip${aktif.balik ? ' on' : ''}" data-ft-msk-aksi="balik">${ikon('balikMask')} ${tr('Balik Masker')}</button>
      <button type="button" class="ft-chip${aktif.tampil ? ' on' : ''}" data-ft-msk-aksi="tampil">${ikon(aktif.tampil ? 'mata' : 'mataTutup')}</button>
      ${aktif.jenis === 'kuas' ? `<button type="button" class="ft-chip" data-ft-msk-aksi="bersih-kuas">${ikon('reset')} ${tr('Bersihkan sapuan')}</button>` : ''}
      <button type="button" class="ft-chip ft-chip-bahaya" data-ft-msk-aksi="hapus">${ikon('hapus')}</button>
    </div>

    <div class="ft-param-strip">
      ${MASKER_PARAM.map(p => {
        const v = aktif[p.id] ?? 0;
        return `<button type="button" class="ft-pill${p.id === pDef.id ? ' on' : ''}${v !== 0 ? ' berubah' : ''}" data-ft-msk-param="${p.id}">${tr(p.label)}</button>`;
      }).join('')}
    </div>

    <div class="ft-grid-slider-2">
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
    </div>
    <small class="ft-kurva-tip">${aktif.jenis === 'linear'
      ? tr('Seret di kanvas untuk menarik arah gradien linear.')
      : (aktif.jenis === 'radial'
        ? tr('Seret di kanvas untuk memindahkan pusat & jangkauan gradien radial.')
        : tr('Sapu jari/kursor langsung di kanvas untuk mewarnai area masker.'))}</small>
  </div>`;
}

/* ── F3.3: Panel Retouch Lokal (Spot Healing & Clone Stamp) ── */
export function renderPanelRetouch(resep, ui) {
  const mode = ui.retouchMode || 'heal';
  const jumlah = (resep.retouch || []).length;
  const siapSumber = !!ui.retouchPilihSumber;

  return `<div class="ft-panel-isi">
    <div class="ft-strip-chip">
      <button type="button" class="ft-pill${mode === 'heal' ? ' on' : ''}" data-ft-rt-mode="heal">${ikon('retouch')} ${tr('Spot Heal')}</button>
      <button type="button" class="ft-pill${mode === 'clone' ? ' on' : ''}" data-ft-rt-mode="clone">${ikon('target')} ${tr('Clone Stamp')}</button>
      ${mode === 'clone' ? `<button type="button" class="ft-chip${siapSumber ? ' on' : ' ft-chip-aksen'}" data-ft-rt-aksi="pilih-sumber">
        ${ikon('target')} ${tr(siapSumber ? 'Ketuk foto utk sumber…' : 'Pilih Titik Sumber')}
      </button>` : ''}
      <span class="ft-pemisah"></span>
      <button type="button" class="ft-chip" data-ft-rt-aksi="urungkan"${jumlah ? '' : ' disabled'}>${ikon('undo')} ${tr('Hapus terakhir')}</button>
      <button type="button" class="ft-chip ft-chip-bahaya" data-ft-rt-aksi="bersihkan"${jumlah ? '' : ' disabled'}>${ikon('hapus')} ${tr('Bersihkan')} (${jumlah})</button>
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
    <small class="ft-kurva-tip">${mode === 'heal'
      ? tr('Ketuk atau sapu noda kecil di foto — tekstur sekitar otomatis menyatu halus.')
      : tr('Tetapkan titik sumber terlebih dulu, lalu sapu area yang ingin ditimpa.')}</small>
  </div>`;
}
