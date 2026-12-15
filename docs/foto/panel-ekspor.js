/* Dialog Ekspor Resolusi Penuh & Dialog Simpan Preset Kustom untuk Studio Foto. */

import { esc } from '../core/dom.js?v=20261215054346';
import { t as tr } from '../core/i18n.js?v=20261215054346';
import { toast } from '../core/toast.js?v=20261215054346';
import { simpanBerkasPerangkat } from '../core/unduh-berkas.js?v=20261215054346';
import { dimensiOutput, namaBerkasEkspor, resepAwal } from './logika.js?v=20261215054346';
import { eksporGambar, renderKeKanvas } from './mesin.js?v=20261215054346';
import {
  bangunTeksCubeLut, renderBeforeAfterKeKanvas, bukaDialogPdfMultiHalaman,
} from './produksi-pro.js?v=20261215054346';
import {
  muatPreferensiExif, simpanPreferensiExif, terapkanPrivasiExifJpegBlob,
} from './produksi-cetak.js?v=20261215054346';
import { simpanPresetKustom } from './preset.js?v=20261215054346';
import { ikon } from './ikon.js?v=20261215054346';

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

const EXIF_MODE_OPSI = [
  { nilai: 'bersih-semua',   label: 'Bersih Semua' },
  { nilai: 'hapus-gps-saja', label: 'Hapus GPS Saja' },
  { nilai: 'hak-cipta',      label: 'Hak Cipta' },
];

function formatBytes(b) {
  if (!b || b < 1024) return `${b || 0} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

export function tutupDialogFoto() {
  document.getElementById('ft-modal')?.remove();
}

export function bukaDialogEkspor({ sumberAsli, lebarAsli, tinggiAsli, nama, resep, exifAsli, modeCatatan, onTerapkanCatatan, onSimpanCatatanBaru }) {
  tutupDialogFoto();
  let format = 'image/jpeg';
  let kualitas = 92;
  let maksSisi = 0;
  let targetKb = 0;
  let sedangProses = false;
  const prefExif = muatPreferensiExif();
  let modeExif = prefExif.mode || 'bersih-semua';
  let exifArtist = prefExif.artist || exifAsli?.artist || '';
  let exifCopyright = prefExif.copyright || exifAsli?.copyright || '';
  let exifDeskripsi = prefExif.deskripsi || exifAsli?.deskripsi || '';

  const modal = document.createElement('div');
  modal.id = 'ft-modal';
  modal.className = 'ft-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', tr('Ekspor foto'));

  const renderIsi = () => {
    const dim = dimensiOutput(lebarAsli, tinggiAsli, resep, maksSisi);
    const pakaiKualitas = format !== 'image/png';
    const dukungExif = format === 'image/jpeg';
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

        ${dukungExif ? `<div class="ft-blok">
          <div class="ft-blok-judul">${tr('Privasi EXIF & Hak Cipta (JPEG)')}</div>
          <div class="ft-chip-baris">
            ${EXIF_MODE_OPSI.map(o => `<button type="button" class="ft-chip${modeExif === o.nilai ? ' on' : ''}" data-ft-exif-mode="${o.nilai}">${tr(o.label)}</button>`).join('')}
          </div>
          ${modeExif === 'hak-cipta' ? `<div style="display:grid;gap:6px;margin-top:8px">
            <input type="text" class="ft-input" id="ft-exif-artist" maxlength="80" placeholder="${tr('Nama fotografer (Artist)')}" value="${esc(exifArtist)}">
            <input type="text" class="ft-input" id="ft-exif-copy" maxlength="100" placeholder="${tr('Hak cipta (Copyright © 2026 ...)')}" value="${esc(exifCopyright)}">
            <input type="text" class="ft-input" id="ft-exif-desc" maxlength="140" placeholder="${tr('Deskripsi / judul foto (opsional)')}" value="${esc(exifDeskripsi)}">
          </div>` : ''}
          ${modeExif === 'hapus-gps-saja' ? `<p class="ft-catatan-kecil" style="margin-top:6px">${tr('Menjaga info kamera, lensa, tanggal & ISO sambil menghapus koordinat GPS 100%.')}</p>` : ''}
        </div>` : ''}

        <div class="ft-blok">
          <div class="ft-blok-judul">${tr('Ekspor Pro (Offline)')}</div>
          <div class="ft-chip-baris">
            <button type="button" class="ft-chip ft-chip-aksen" data-ft-ekspor-pro="before-after"${sedangProses ? ' disabled' : ''}>${tr('Before / After')}</button>
            <button type="button" class="ft-chip ft-chip-aksen" data-ft-ekspor-pro="cube"${sedangProses ? ' disabled' : ''}>${tr('Ekspor .CUBE LUT')}</button>
            <button type="button" class="ft-chip ft-chip-aksen" data-ft-ekspor-pro="pdf"${sedangProses ? ' disabled' : ''}>${tr('PDF Multi-Halaman')}</button>
          </div>
        </div>

        <div class="ft-blok">
          <div class="ft-blok-judul">${tr('Pasang ke Beranda')}</div>
          <div class="ft-chip-baris">
            <button type="button" class="ft-chip" data-ft-ekspor="beranda-atas"${sedangProses ? ' disabled' : ''}>${tr('Beranda Atas')}</button>
            <button type="button" class="ft-chip" data-ft-ekspor="beranda-latar"${sedangProses ? ' disabled' : ''}>${tr('Beranda Latar')}</button>
            <button type="button" class="ft-chip" data-ft-ekspor="beranda-bawah"${sedangProses ? ' disabled' : ''}>${tr('Beranda Bawah')}</button>
          </div>
        </div>

        <p class="ft-catatan-kecil">${dukungExif && modeExif !== 'bersih-semua'
          ? tr('Koordinat GPS tetap dibersihkan otomatis demi privasi Anda.')
          : tr('Metadata lokasi & EXIF otomatis dibersihkan saat ekspor.')}</p>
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
      simpanPreferensiExif({
        mode: modeExif,
        artist: exifArtist,
        copyright: exifCopyright,
        deskripsi: exifDeskripsi,
      });
      const hasil = await eksporGambar(sumberAsli, resep, {
        format,
        kualitas: kualitas / 100,
        maksSisi,
        targetKb,
      });
      if (hasil.format === 'image/jpeg' && modeExif !== 'bersih-semua') {
        hasil.blob = await terapkanPrivasiExifJpegBlob(hasil.blob, {
          mode: modeExif,
          exifAsli,
          artist: exifArtist,
          copyright: exifCopyright,
          deskripsi: exifDeskripsi,
        });
      }
      const namaFile = namaBerkasEkspor(nama, format);

      if (tujuan === 'beranda-atas' || tujuan === 'beranda-latar' || tujuan === 'beranda-bawah') {
        const slot = tujuan === 'beranda-atas' ? 'atas' : tujuan === 'beranda-latar' ? 'latar' : 'bawah';
        const { pasangMediaKeBeranda } = await import('../home/beranda-tema.js?v=20261215054346');
        await pasangMediaKeBeranda(slot, hasil.blob, { pixelArt: false });
        toast(slot === 'atas'
          ? tr('Foto dipasang ke Beranda Atas')
          : slot === 'latar'
            ? tr('Foto dipasang ke Latar Beranda')
            : tr('Foto dipasang ke Beranda Bawah'));
        tutupDialogFoto();
        return;
      }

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
    const em = e.target.closest('[data-ft-exif-mode]');
    if (em) {
      modeExif = em.dataset.ftExifMode || 'bersih-semua';
      simpanPreferensiExif({ mode: modeExif, artist: exifArtist, copyright: exifCopyright, deskripsi: exifDeskripsi });
      renderIsi();
      return;
    }
    const aks = e.target.closest('[data-ft-ekspor]');
    if (aks) { jalankanEkspor(aks.dataset.ftEkspor); return; }
    const pro = e.target.closest('[data-ft-ekspor-pro]');
    if (pro && !sedangProses) {
      const jenis = pro.dataset.ftEksporPro;
      const dasar = String(nama || 'hara-foto').replace(/\.[^.]+$/, '');
      if (jenis === 'cube') {
        const teks = bangunTeksCubeLut(resep, { ukuran: 17, judul: dasar });
        const blob = new Blob([teks], { type: 'text/plain;charset=utf-8' });
        simpanBerkasPerangkat(`${dasar}-lut.cube`, blob, 'text/plain').then(() => {
          toast(tr('3D LUT .CUBE berhasil diekspor'));
        });
      } else if (jenis === 'before-after') {
        sedangProses = true;
        renderIsi();
        try {
          const cSbl = document.createElement('canvas');
          const cSsd = document.createElement('canvas');
          const resepPolos = {
            ...resepAwal(),
            rotasi: resep.rotasi, balikH: resep.balikH, balikV: resep.balikV,
            lurus: resep.lurus, crop: resep.crop,
            perspektifH: resep.perspektifH, perspektifV: resep.perspektifV,
            keystone: resep.keystone,
          };
          renderKeKanvas(sumberAsli, resepPolos, cSbl, { maksSisi: maksSisi || 1600 });
          renderKeKanvas(sumberAsli, resep, cSsd, { maksSisi: maksSisi || 1600 });
          const gab = renderBeforeAfterKeKanvas(cSbl, cSsd, {
            mode: 'berdampingan',
            labelSebelum: tr('Sebelum'),
            labelSesudah: tr('Sesudah'),
          });
          gab.toBlob(async blob => {
            sedangProses = false;
            if (blob) {
              await simpanBerkasPerangkat(`${dasar}-before-after.jpg`, blob, 'image/jpeg');
              toast(tr('Gambar Before/After disimpan'));
              tutupDialogFoto();
            } else {
              renderIsi();
            }
          }, 'image/jpeg', 0.92);
        } catch {
          sedangProses = false;
          toast(tr('Gagal mengekspor foto'));
          renderIsi();
        }
      } else if (jenis === 'pdf') {
        const cHal = document.createElement('canvas');
        renderKeKanvas(sumberAsli, resep, cHal, { maksSisi: 1800 });
        tutupDialogFoto();
        bukaDialogPdfMultiHalaman({ kanvasAwal: cHal, namaAwal: dasar });
      }
    }
  });

  modal.addEventListener('input', e => {
    if (!e.target) return;
    if (e.target.id === 'ft-kualitas') {
      kualitas = Number(e.target.value) || 92;
      const el = modal.querySelector('[data-ft-kval]');
      if (el) el.textContent = `${kualitas}%`;
    } else if (e.target.id === 'ft-exif-artist') {
      exifArtist = e.target.value;
    } else if (e.target.id === 'ft-exif-copy') {
      exifCopyright = e.target.value;
    } else if (e.target.id === 'ft-exif-desc') {
      exifDeskripsi = e.target.value;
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
