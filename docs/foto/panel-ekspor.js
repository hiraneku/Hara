/* Dialog Ekspor Resolusi Penuh & Dialog Simpan Preset Kustom untuk Studio Foto. */

import { esc } from '../core/dom.js?v=20261212080826';
import { t as tr } from '../core/i18n.js?v=20261212080826';
import { toast } from '../core/toast.js?v=20261212080826';
import { simpanBerkasPerangkat } from '../core/unduh-berkas.js?v=20261212080826';
import { dimensiOutput, namaBerkasEkspor } from './logika.js?v=20261212080826';
import { eksporGambar } from './mesin.js?v=20261212080826';
import { simpanPresetKustom } from './preset.js?v=20261212080826';
import { ikon } from './ikon.js?v=20261212080826';

const UKURAN_OPSI = [
  { nilai: 0,    label: 'Asli' },
  { nilai: 2048, label: '2048 px' },
  { nilai: 1280, label: '1280 px' },
  { nilai: 800,  label: '800 px' },
];

const TARGET_KB_OPSI = [
  { nilai: 0,    label: 'Bebas' },
  { nilai: 100,  label: '≤ 100 KB' },
  { nilai: 200,  label: '≤ 200 KB' },
  { nilai: 500,  label: '≤ 500 KB' },
  { nilai: 1024, label: '≤ 1 MB' },
];

const FORMAT_OPSI = [
  { nilai: 'image/jpeg', label: 'JPEG', ket: 'Ukuran ringan' },
  { nilai: 'image/png',  label: 'PNG',  ket: 'Tanpa kompresi' },
  { nilai: 'image/webp', label: 'WebP', ket: 'Modern & hemat' },
];

function formatBytes(b) {
  if (!b || b < 1024) return `${b || 0} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

export function tutupDialogFoto() {
  document.getElementById('ft-modal')?.remove();
}

export function bukaDialogEkspor({ sumberAsli, lebarAsli, tinggiAsli, nama, resep, modeCatatan, onTerapkanCatatan, onSimpanCatatanBaru }) {
  tutupDialogFoto();
  let format = 'image/jpeg';
  let kualitas = 92;
  let maksSisi = 0;
  let targetKb = 0;
  let sedangProses = false;

  const modal = document.createElement('div');
  modal.id = 'ft-modal';
  modal.className = 'ft-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', tr('Ekspor foto'));

  const renderIsi = () => {
    const dim = dimensiOutput(lebarAsli, tinggiAsli, resep, maksSisi);
    const pakaiKualitas = format !== 'image/png';
    const bisaShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
    modal.innerHTML = `<div class="ft-modal-kartu">
      <div class="ft-modal-kepala">
        <h3>${tr('Ekspor & Simpan')}</h3>
        <button type="button" class="ft-btn-ikon" data-ft-modal="tutup" aria-label="${tr('Tutup')}">${ikon('tutup')}</button>
      </div>
      <div class="ft-modal-badan">
        <div class="ft-ekspor-ringkas">
          <span>${esc(namaBerkasEkspor(nama, format))}</span>
          <strong data-ft-dim>${dim.w} × ${dim.h} px</strong>
        </div>

        <div class="ft-blok">
          <div class="ft-blok-judul">${tr('Format berkas')}</div>
          <div class="ft-opsi-grid">
            ${FORMAT_OPSI.map(f => `<button type="button" class="ft-opsi${format === f.nilai ? ' on' : ''}" data-ft-fmt="${f.nilai}">
              <b>${f.label}</b><small>${tr(f.ket)}</small>
            </button>`).join('')}
          </div>
        </div>

        ${pakaiKualitas ? `<div class="ft-blok">
          <div class="ft-blok-baris">
            <label for="ft-kualitas">${tr('Kualitas')}</label>
            <strong data-ft-kval>${kualitas}%</strong>
          </div>
          <input id="ft-kualitas" class="ft-slider" type="range" min="50" max="100" step="1" value="${kualitas}">
        </div>` : ''}

        <div class="ft-blok">
          <div class="ft-blok-judul">${tr('Resolusi output')}</div>
          <div class="ft-chip-baris">
            ${UKURAN_OPSI.map(u => `<button type="button" class="ft-chip${maksSisi === u.nilai ? ' on' : ''}" data-ft-sisi="${u.nilai}">${tr(u.label)}</button>`).join('')}
          </div>
        </div>

        <div class="ft-blok">
          <div class="ft-blok-judul">${tr('Target ukuran berkas (kompresi otomatis)')}</div>
          <div class="ft-chip-baris">
            ${TARGET_KB_OPSI.map(t => `<button type="button" class="ft-chip${targetKb === t.nilai ? ' on' : ''}" data-ft-targetkb="${t.nilai}">${tr(t.label)}</button>`).join('')}
          </div>
        </div>

        <p class="ft-catatan-kecil">${tr('Metadata lokasi & EXIF otomatis dibersihkan saat ekspor.')}</p>
      </div>
      <div class="ft-modal-kaki">
        ${modeCatatan ? `<button type="button" class="ft-btn-utama" data-ft-ekspor="catatan"${sedangProses ? ' disabled' : ''}>${ikon('centang')} ${tr('Terapkan ke Catatan')}</button>` : ''}
        <button type="button" class="${modeCatatan ? 'ft-btn-sekunder' : 'ft-btn-utama'}" data-ft-ekspor="unduh"${sedangProses ? ' disabled' : ''}>${ikon('ekspor')} ${tr('Unduh foto')}</button>
        ${bisaShare ? `<button type="button" class="ft-btn-sekunder" data-ft-ekspor="bagi"${sedangProses ? ' disabled' : ''}>${ikon('bagi')} ${tr('Bagikan')}</button>` : ''}
        ${!modeCatatan && typeof onSimpanCatatanBaru === 'function' ? `<button type="button" class="ft-btn-sekunder" data-ft-ekspor="catatan-baru"${sedangProses ? ' disabled' : ''}>${ikon('catatan')} ${tr('Masukkan ke Catatan')}</button>` : ''}
      </div>
    </div>`;
  };

  renderIsi();
  document.body.appendChild(modal);

  const jalankanEkspor = async tujuan => {
    if (sedangProses) return;
    sedangProses = true;
    renderIsi();
    try {
      const hasil = await eksporGambar(sumberAsli, resep, {
        format,
        kualitas: kualitas / 100,
        maksSisi,
        targetKb,
      });
      const namaFile = namaBerkasEkspor(nama, format);

      if (tujuan === 'catatan' && typeof onTerapkanCatatan === 'function') {
        await onTerapkanCatatan(hasil.blob, hasil);
        tutupDialogFoto();
        return;
      }

      if (tujuan === 'catatan-baru' && typeof onSimpanCatatanBaru === 'function') {
        await onSimpanCatatanBaru(hasil.blob, namaFile, hasil);
        tutupDialogFoto();
        return;
      }

      if (tujuan === 'bagi' && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        const file = typeof File === 'function' ? new File([hasil.blob], namaFile, { type: hasil.format }) : null;
        if (file && navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], title: namaFile });
          tutupDialogFoto();
          return;
        }
      }

      /* Unduh berkas (MediaStore Galeri di APK Android, <a download> di web) */
      await simpanBerkasPerangkat(namaFile, hasil.blob, hasil.format);
      toast(`${tr('Foto tersimpan')} (${hasil.lebar}×${hasil.tinggi} · ${formatBytes(hasil.blob.size)})`);
      tutupDialogFoto();
    } catch (e) {
      toast(tr('Gagal mengekspor foto'));
      sedangProses = false;
      renderIsi();
    }
  };

  modal.addEventListener('click', e => {
    if (e.target === modal || e.target.closest('[data-ft-modal="tutup"]')) {
      tutupDialogFoto();
      return;
    }
    const fmt = e.target.closest('[data-ft-fmt]');
    if (fmt) { format = fmt.dataset.ftFmt; renderIsi(); return; }
    const sisi = e.target.closest('[data-ft-sisi]');
    if (sisi) { maksSisi = Number(sisi.dataset.ftSisi) || 0; renderIsi(); return; }
    const tkb = e.target.closest('[data-ft-targetkb]');
    if (tkb) { targetKb = Number(tkb.dataset.ftTargetkb) || 0; renderIsi(); return; }
    const aks = e.target.closest('[data-ft-ekspor]');
    if (aks) jalankanEkspor(aks.dataset.ftEkspor);
  });

  modal.addEventListener('input', e => {
    if (e.target && e.target.id === 'ft-kualitas') {
      kualitas = Number(e.target.value) || 92;
      const el = modal.querySelector('[data-ft-kval]');
      if (el) el.textContent = `${kualitas}%`;
    }
  });
}

export function bukaDialogSimpanPreset(resep, onSelesai) {
  tutupDialogFoto();
  const modal = document.createElement('div');
  modal.id = 'ft-modal';
  modal.className = 'ft-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', tr('Simpan preset baru'));
  modal.innerHTML = `<div class="ft-modal-kartu ft-modal-kecil">
    <div class="ft-modal-kepala">
      <h3>${tr('Simpan preset kustom')}</h3>
      <button type="button" class="ft-btn-ikon" data-ft-modal="tutup" aria-label="${tr('Tutup')}">${ikon('tutup')}</button>
    </div>
    <form class="ft-modal-badan" data-ft-form-preset>
      <label class="ft-blok">
        <span class="ft-blok-judul">${tr('Nama preset')}</span>
        <input type="text" class="ft-input" name="nama" maxlength="32" required
          placeholder="${esc(tr('Mis. Senja Hangatku'))}" autocomplete="off">
      </label>
      <p class="ft-catatan-kecil">${tr('Menyimpan seluruh setelan cahaya, warna, dan detail saat ini sebagai preset.')}</p>
      <div class="ft-modal-kaki">
        <button type="button" class="ft-btn-sekunder" data-ft-modal="tutup">${tr('Batal')}</button>
        <button type="submit" class="ft-btn-utama">${ikon('centang')} ${tr('Simpan preset')}</button>
      </div>
    </form>
  </div>`;
  document.body.appendChild(modal);
  modal.querySelector('input[name="nama"]')?.focus();

  modal.addEventListener('click', e => {
    if (e.target === modal || e.target.closest('[data-ft-modal="tutup"]')) tutupDialogFoto();
  });

  modal.querySelector('[data-ft-form-preset]')?.addEventListener('submit', e => {
    e.preventDefault();
    const nama = new FormData(e.currentTarget).get('nama');
    const res = simpanPresetKustom(nama, resep);
    if (!res.ok) { toast(tr(res.alasan)); return; }
    toast(tr('Preset tersimpan'));
    tutupDialogFoto();
    if (typeof onSelesai === 'function') onSelesai(res.preset);
  });
}
