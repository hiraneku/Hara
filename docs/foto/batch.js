/* F3.4: Batch Edit (Edit Massal Multi-Foto 100% offline).
   Memungkinkan menerapkan resep studio saat ini atau preset pilihan ke 2–20 foto sekaligus,
   lalu mengekspor/mengunduh semuanya secara berurutan atau menyimpannya ke Galeri Proyek. */

import { esc } from '../core/dom.js?v=20261212052314';
import { t as tr } from '../core/i18n.js?v=20261212052314';
import { toast } from '../core/toast.js?v=20261212052314';
import { resepAwal, normalisasiResep, namaBerkasEkspor } from './logika.js?v=20261212052314';
import { semuaPreset } from './preset.js?v=20261212052314';
import { muatGambarDariBlob, eksporGambar, buatThumbDataUrl, buatSumberPreview } from './mesin.js?v=20261212052314';
import * as P from './simpan.js?v=20261212052314';
import { ikon } from './ikon.js?v=20261212052314';

const MAKS_BATCH = 20;

export function bukaDialogBatch({ resepAktif = null, onSelesaiProyek = null } = {}) {
  document.getElementById('ft-modal')?.remove();

  const daftarPreset = semuaPreset();
  const wmDefault = P.muatWatermarkTersimpan();
  const berkas = []; /* File[] */
  let sumberMode = resepAktif ? 'resep-kini' : 'preset';
  let presetId = daftarPreset[1]?.id || 'asli';
  let pakaiWatermark = !!wmDefault;
  let format = 'image/jpeg';
  let kualitas = 90;
  let maksSisi = 2048;
  let sedangProses = false;
  let progresTeks = '';
  let progresPct = 0;

  const modal = document.createElement('div');
  modal.id = 'ft-modal';
  modal.className = 'ft-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', tr('Batch Edit'));

  const tutup = () => {
    if (sedangProses) return;
    modal.remove();
  };

  const bangunResepTarget = () => {
    const dasar = (sumberMode === 'resep-kini' && resepAktif)
      ? {
          ...resepAktif,
          crop: { x: 0, y: 0, w: 1, h: 1, rasio: 'bebas' },
          rotasi: 0,
          lurus: 0,
          balikH: false,
          balikV: false,
          perspektifH: 0,
          perspektifV: 0,
          retouch: [],
        }
      : { ...resepAwal(), presetId, presetIntensitas: 100 };
    if (pakaiWatermark && wmDefault) {
      dasar.watermark = { ...wmDefault, aktif: true };
    }
    return normalisasiResep(dasar);
  };

  const renderIsi = () => {
    const siap = berkas.length >= 1 && !sedangProses;
    modal.innerHTML = `<div class="ft-modal-kartu ft-modal-kolase">
      <div class="ft-modal-kepala">
        <h3>${ikon('batch')} ${tr('Batch Edit')} <small>(${berkas.length}/${MAKS_BATCH})</small></h3>
        <button type="button" class="ft-btn-ikon" data-ft-bt="tutup" aria-label="${tr('Tutup')}"${sedangProses ? ' disabled' : ''}>${ikon('tutup')}</button>
      </div>
      <div class="ft-modal-badan">
        <input type="file" id="ft-batch-file" accept="image/*" multiple hidden>

        <div class="ft-blok">
          <div class="ft-blok-baris">
            <span class="ft-blok-judul">${tr('Daftar foto')}</span>
            <button type="button" class="ft-chip ft-chip-aksen" data-ft-bt="tambah"${sedangProses || berkas.length >= MAKS_BATCH ? ' disabled' : ''}>${ikon('tambah')} ${tr('Pilih Foto')}</button>
          </div>
          ${berkas.length ? `<div class="ft-batch-list">
            ${berkas.map((f, i) => `<div class="ft-batch-item">
              <span>${esc(f.name || `Foto ${i + 1}`)}</span>
              <button type="button" class="ft-chip ft-chip-bahaya" data-ft-bt-hapus="${i}"${sedangProses ? ' disabled' : ''} aria-label="${tr('Hapus')}">${ikon('tutup')}</button>
            </div>`).join('')}
          </div>` : `<p class="ft-catatan-kecil">${tr('Pilih 1–20 foto untuk diedit sekaligus dengan resep atau preset yang sama.')}</p>`}
        </div>

        <div class="ft-blok">
          <span class="ft-blok-judul">${tr('Setelan yang diterapkan')}</span>
          <div class="ft-chip-baris">
            ${resepAktif ? `<button type="button" class="ft-pill${sumberMode === 'resep-kini' ? ' on' : ''}" data-ft-bt-mode="resep-kini">${tr('Resep foto saat ini')}</button>` : ''}
            <button type="button" class="ft-pill${sumberMode === 'preset' ? ' on' : ''}" data-ft-bt-mode="preset">${tr('Pilih preset')}</button>
          </div>
          ${sumberMode === 'preset' ? `<select class="ft-input" data-ft-bt-preset aria-label="${tr('Pilih preset')}">
            ${daftarPreset.map(p => `<option value="${esc(p.id)}"${p.id === presetId ? ' selected' : ''}>${esc(p.kustom ? p.nama : tr(p.nama))}</option>`).join('')}
          </select>` : ''}
          ${wmDefault ? `<label class="ft-batch-wm">
            <input type="checkbox" data-ft-bt-wm ${pakaiWatermark ? 'checked' : ''} ${sedangProses ? 'disabled' : ''}>
            <span>${tr('Sertakan Watermark tersimpan')}: <b>${esc(wmDefault.teks)}</b></span>
          </label>` : ''}
        </div>

        <div class="ft-blok">
          <span class="ft-blok-judul">${tr('Format & Resolusi')}</span>
          <div class="ft-chip-baris">
            ${[
              { id: 'image/jpeg', label: 'JPEG' },
              { id: 'image/webp', label: 'WebP' },
              { id: 'image/png',  label: 'PNG' },
            ].map(f => `<button type="button" class="ft-chip${format === f.id ? ' on' : ''}" data-ft-bt-fmt="${f.id}">${f.label}</button>`).join('')}
            <span class="ft-pemisah"></span>
            ${[
              { v: 0,    label: tr('Asli') },
              { v: 2048, label: '2048px' },
              { v: 1440, label: '1440px' },
            ].map(r => `<button type="button" class="ft-chip${maksSisi === r.v ? ' on' : ''}" data-ft-bt-res="${r.v}">${r.label}</button>`).join('')}
          </div>
          ${format !== 'image/png' ? `<label class="ft-mini-sl" style="margin-top:4px">
            <span>${tr('Kualitas')} <b data-ft-bt-vk>${kualitas}%</b></span>
            <input class="ft-slider" type="range" data-ft-bt-kual min="60" max="100" step="2" value="${kualitas}">
          </label>` : ''}
        </div>

        ${sedangProses ? `<div class="ft-batch-prog">
          <div class="ft-batch-prog-bar"><span style="width:${progresPct}%"></span></div>
          <small>${esc(progresTeks)}</small>
        </div>` : ''}
      </div>
      <div class="ft-modal-kaki">
        <button type="button" class="ft-btn-sekunder" data-ft-bt="proyek"${siap ? '' : ' disabled'}>${ikon('proyek')} ${tr('Simpan ke Proyek')}</button>
        <button type="button" class="ft-btn-utama" data-ft-bt="unduh"${siap ? '' : ' disabled'}>${ikon('ekspor')} ${tr('Proses & Unduh')}</button>
      </div>
    </div>`;
  };

  renderIsi();
  document.body.appendChild(modal);

  modal.addEventListener('click', async e => {
    if (e.target === modal || e.target.closest('[data-ft-bt="tutup"]')) { tutup(); return; }
    if (e.target.closest('[data-ft-bt="tambah"]')) { modal.querySelector('#ft-batch-file')?.click(); return; }

    const hp = e.target.closest('[data-ft-bt-hapus]');
    if (hp && !sedangProses) {
      berkas.splice(Number(hp.dataset.ftBtHapus), 1);
      renderIsi();
      return;
    }

    const md = e.target.closest('[data-ft-bt-mode]');
    if (md && !sedangProses) { sumberMode = md.dataset.ftBtMode; renderIsi(); return; }

    const fm = e.target.closest('[data-ft-bt-fmt]');
    if (fm && !sedangProses) { format = fm.dataset.ftBtFmt; renderIsi(); return; }

    const rs = e.target.closest('[data-ft-bt-res]');
    if (rs && !sedangProses) { maksSisi = Number(rs.dataset.ftBtRes) || 0; renderIsi(); return; }

    /* Simpan semua foto sebagai proyek non-destruktif dengan resep terpilih */
    if (e.target.closest('[data-ft-bt="proyek"]') && berkas.length && !sedangProses) {
      sedangProses = true;
      const resepTarget = bangunResepTarget();
      let sukses = 0;
      for (let i = 0; i < berkas.length; i++) {
        progresPct = Math.round(((i + 1) / berkas.length) * 100);
        progresTeks = `${tr('Menyimpan')} ${i + 1}/${berkas.length}…`;
        renderIsi();
        try {
          const loaded = await muatGambarDariBlob(berkas[i]);
          const thumbSrc = buatSumberPreview(loaded.preview, 220);
          const thumb = buatThumbDataUrl(thumbSrc, resepTarget, 220, 0.72);
          await P.buatProyek({
            nama: berkas[i].name || `Batch ${i + 1}`,
            blob: berkas[i],
            lebar: loaded.lebar,
            tinggi: loaded.tinggi,
            resep: resepTarget,
            thumb,
          });
          try { URL.revokeObjectURL(loaded.url); } catch {}
          sukses++;
        } catch { /* lanjutkan berkas berikutnya */ }
      }
      sedangProses = false;
      toast(`${sukses} ${tr('proyek dibuat')}`);
      modal.remove();
      if (typeof onSelesaiProyek === 'function') onSelesaiProyek();
      return;
    }

    /* Proses dan unduh satu per satu */
    if (e.target.closest('[data-ft-bt="unduh"]') && berkas.length && !sedangProses) {
      sedangProses = true;
      const resepTarget = bangunResepTarget();
      let sukses = 0;
      for (let i = 0; i < berkas.length; i++) {
        progresPct = Math.round(((i + 1) / berkas.length) * 100);
        progresTeks = `${tr('Memproses')} ${i + 1}/${berkas.length}…`;
        renderIsi();
        try {
          const loaded = await muatGambarDariBlob(berkas[i]);
          const out = await eksporGambar(loaded.asli, resepTarget, {
            format,
            kualitas: kualitas / 100,
            maksSisi,
          });
          try { URL.revokeObjectURL(loaded.url); } catch {}
          const url = URL.createObjectURL(out.blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = namaBerkasEkspor(berkas[i].name || `foto-${i + 1}`, format);
          a.style.display = 'none';
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => { try { URL.revokeObjectURL(url); } catch {} }, 1500);
          sukses++;
        } catch { /* lanjutkan berkas berikutnya */ }
      }
      sedangProses = false;
      toast(`${sukses} ${tr('foto berhasil diekspor')}`);
      modal.remove();
    }
  });

  modal.addEventListener('change', e => {
    if (e.target && e.target.id === 'ft-batch-file') {
      const files = [...(e.target.files || [])].filter(f => f.type.startsWith('image/'));
      e.target.value = '';
      for (const f of files) {
        if (berkas.length >= MAKS_BATCH) break;
        berkas.push(f);
      }
      renderIsi();
      return;
    }
    if (e.target?.matches?.('[data-ft-bt-preset]')) {
      presetId = e.target.value;
    } else if (e.target?.matches?.('[data-ft-bt-wm]')) {
      pakaiWatermark = !!e.target.checked;
    }
  });

  modal.addEventListener('input', e => {
    if (e.target?.matches?.('[data-ft-bt-kual]')) {
      kualitas = Number(e.target.value) || 90;
      const el = modal.querySelector('[data-ft-bt-vk]');
      if (el) el.textContent = `${kualitas}%`;
    }
  });
}
