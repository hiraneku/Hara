/* Studio Foto Hara — Modal UI Fase 10: Cinema Scopes, Automation & Print Pro
   4 Tab:
   1. Aksesibilitas & Warna (Colorblindness Preview + WCAG 2.1 Contrast Checker)
   2. Makro & Aksi (Rekam/Simpan/Putar ulang rangkaian resep edit permanen)
   3. Contact Sheet & Pano (Proof Sheet EXIF + Panorama Stitcher 2–5 foto)
   4. AI Caption & Alt-Text (Palet Cerita + router-otak.js + fallback offline) */

import { esc } from '../core/dom.js?v=20261215134451';
import { t as tr } from '../core/i18n.js?v=20261215134451';
import { toast } from '../core/toast.js?v=20261215134451';
import { simpanBerkasPerangkat } from '../core/unduh-berkas.js?v=20261215134451';
import { ikon } from './ikon.js?v=20261215134451';
import { tutupDialogFoto } from './panel-ekspor.js?v=20261215134451';
import { daftarProyek, ambilBlobFoto } from './simpan.js?v=20261215134451';
import {
  simulasiButaWarnaData, evaluasiWcag,
  daftarMakro, simpanMakroDariResep, terapkanMakroKeResep, hapusMakro,
  renderContactSheetKeKanvas, jahitPanoramaRgba,
  bangunCaptionDanAltOffline, hasilkanCaptionAi,
} from './studio-pro-f10.js?v=20261215134451';

function muatImgFile(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); res(img); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Gagal muat')); };
    img.src = url;
  });
}

function bacaRgbaDariSumber(sumber, maksSisi = 240) {
  const sw = sumber.naturalWidth || sumber.width || 1;
  const sh = sumber.naturalHeight || sumber.height || 1;
  const sk = Math.min(1, maksSisi / Math.max(sw, sh));
  const w = Math.max(16, Math.round(sw * sk));
  const h = Math.max(16, Math.round(sh * sk));
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(sumber, 0, 0, w, h);
  return { w, h, data: ctx.getImageData(0, 0, w, h).data };
}

export function bukaDialogStudioProF10({
  sumberCanvas = null,
  resep = null,
  nama = 'hara-foto',
  onTerapkanResep = null,
  onBukaBlob = null,
  onToast = toast,
} = {}) {
  tutupDialogFoto();
  const modal = document.createElement('div');
  modal.id = 'ft-modal';
  modal.className = 'ft-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', tr('Studio Pro Lab'));

  let tab = sumberCanvas ? 'akses' : 'cetak';
  let cbMode = 'normal';
  let wcagTeks = '#ffffff';
  let wcagLatar = '#1e293b';
  let namaMakro = '';
  let daftarFotoCetak = [];
  let panoOverlap = 14;
  let csKolom = 3;
  let csTema = 'gelap';
  let captionData = sumberCanvas
    ? (() => {
        const s = bacaRgbaDariSumber(sumberCanvas, 160);
        return bangunCaptionDanAltOffline(s.data, s.w, s.h, nama);
      })()
    : null;
  let sedangAi = false;

  const renderPratinjauCb = () => {
    const cv = modal.querySelector('#ft-f10-cb-cv');
    if (!cv || !sumberCanvas) return;
    const s = bacaRgbaDariSumber(sumberCanvas, 260);
    cv.width = s.w; cv.height = s.h;
    const ctx = cv.getContext('2d');
    const out = simulasiButaWarnaData(s.data, cbMode);
    ctx.putImageData(new ImageData(out, s.w, s.h), 0, 0);
  };

  const render = () => {
    const wcag = evaluasiWcag(wcagTeks, wcagLatar);
    const listMakro = daftarMakro();
    const punyaProyek = daftarProyek().length > 0;

    modal.innerHTML = `<div class="ft-modal-kartu ft-motion-kartu">
      <div class="ft-modal-kepala">
        <h3>${ikon('inspektor')} ${tr('Studio Pro Lab')}</h3>
        <button type="button" class="ft-btn-ikon" data-f10-tutup aria-label="${tr('Tutup')}">${ikon('tutup')}</button>
      </div>
      <div class="ft-modal-badan ft-motion-badan">
        <div class="ft-strip-chip ft-motion-tabs" role="tablist">
          <button type="button" class="ft-chip${tab === 'akses' ? ' on' : ''}" data-f10-tab="akses">${tr('Buta Warna & WCAG')}</button>
          <button type="button" class="ft-chip${tab === 'makro' ? ' on' : ''}" data-f10-tab="makro">${tr('Makro / Aksi')}</button>
          <button type="button" class="ft-chip${tab === 'cetak' ? ' on' : ''}" data-f10-tab="cetak">${tr('Contact Sheet & Pano')}</button>
          <button type="button" class="ft-chip${tab === 'caption' ? ' on' : ''}" data-f10-tab="caption">${tr('AI Caption')}</button>
        </div>

        ${tab === 'akses' ? `
          ${sumberCanvas ? `<div class="ft-motion-stage" style="min-height:150px">
            <canvas id="ft-f10-cb-cv" class="ft-motion-canvas" width="260" height="160"></canvas>
          </div>` : `<p class="ft-catatan-kecil">${tr('Buka foto untuk melihat simulasi buta warna langsung.')}</p>`}
          <div class="ft-strip-chip">
            ${[
              { id: 'normal', label: 'Normal' },
              { id: 'protanopia', label: 'Protanopia' },
              { id: 'deuteranopia', label: 'Deuteranopia' },
              { id: 'tritanopia', label: 'Tritanopia' },
            ].map(m => `<button type="button" class="ft-chip${cbMode === m.id ? ' on' : ''}" data-f10-cb="${m.id}">${tr(m.label)}</button>`).join('')}
          </div>
          <div class="ft-ai-blok">
            <div class="ft-motion-grid">
              <label class="ft-motion-field"><span>${tr('Warna Teks')}</span><input type="color" data-f10-wcag="teks" value="${esc(wcagTeks)}"></label>
              <label class="ft-motion-field"><span>${tr('Warna Latar')}</span><input type="color" data-f10-wcag="latar" value="${esc(wcagLatar)}"></label>
            </div>
            <div style="margin-top:8px;padding:8px 12px;border-radius:10px;background:${esc(wcagLatar)};color:${esc(wcagTeks)};display:flex;justify-content:space-between;align-items:center">
              <strong>Aa — ${tr('Rasio Kontras')} ${wcag.rasio}:1</strong>
              <span class="ft-ai-badge${wcag.aaNormal ? ' ok' : ''}">${esc(wcag.label)}</span>
            </div>
          </div>
        ` : ''}

        ${tab === 'makro' ? `
          <div class="ft-motion-aksi-baris">
            <input type="text" class="ft-cari-input" data-f10-makro-nama value="${esc(namaMakro)}" placeholder="${esc(tr('Nama makro (mis. Hangat Editorial)'))}" style="flex:1">
            <button type="button" class="ft-btn-utama" data-f10-simpan-makro${resep ? '' : ' disabled'}>${ikon('tambah')} ${tr('Rekam Makro')}</button>
          </div>
          <div class="ft-motion-slides" style="max-height:220px">
            ${listMakro.length ? listMakro.map(m => `<div class="ft-motion-slide-item">
              <div style="flex:1;min-width:0">
                <strong>${esc(m.nama)}</strong>
                <div style="font-size:10.5px;opacity:.7">${esc((m.langkah || []).join(' → '))}</div>
              </div>
              <button type="button" class="ft-chip" data-f10-putar-makro="${esc(m.id)}"${resep ? '' : ' disabled'}>${tr('Terapkan')}</button>
              <button type="button" class="ft-btn-ikon" data-f10-hapus-makro="${esc(m.id)}" aria-label="${tr('Hapus')}">${ikon('tutup')}</button>
            </div>`).join('') : `<p class="ft-catatan-kecil">${tr('Belum ada makro tersimpan. Edit foto lalu klik Rekam Makro.')}</p>`}
          </div>
        ` : ''}

        ${tab === 'cetak' ? `
          <input type="file" id="ft-f10-files" accept="image/*" multiple hidden>
          <div class="ft-motion-aksi-baris">
            <button type="button" class="ft-btn-sekunder" data-f10-pilih-files>${ikon('tambah')} ${tr('Pilih Foto')} (${daftarFotoCetak.length})</button>
            ${punyaProyek ? `<button type="button" class="ft-chip" data-f10-muat-proyek>${ikon('proyek')} ${tr('Ambil dari Proyek')}</button>` : ''}
            ${daftarFotoCetak.length ? `<button type="button" class="ft-chip" data-f10-bersih-files>${tr('Bersihkan')}</button>` : ''}
          </div>
          <div class="ft-motion-grid">
            <label class="ft-motion-field"><span>${tr('Kolom Proof Sheet')} <b>${csKolom}</b></span><input type="range" min="2" max="5" value="${csKolom}" data-f10-rng="csKolom"></label>
            <label class="ft-motion-field"><span>${tr('Overlap Panorama')} <b>${panoOverlap}%</b></span><input type="range" min="0" max="30" value="${panoOverlap}" data-f10-rng="panoOverlap"></label>
          </div>
          <div class="ft-motion-aksi-baris">
            <button type="button" class="ft-chip${csTema === 'gelap' ? ' on' : ''}" data-f10-cs-tema="gelap">${tr('Tema Gelap')}</button>
            <button type="button" class="ft-chip${csTema === 'terang' ? ' on' : ''}" data-f10-cs-tema="terang">${tr('Tema Terang')}</button>
            <button type="button" class="ft-btn-utama" data-f10-buat-cs${daftarFotoCetak.length >= 2 ? '' : ' disabled'}>${tr('Ekspor Contact Sheet')}</button>
            <button type="button" class="ft-btn-sekunder" data-f10-buat-pano${daftarFotoCetak.length >= 2 ? '' : ' disabled'}>${tr('Jahit Panorama')}</button>
          </div>
        ` : ''}

        ${tab === 'caption' ? `
          ${captionData ? `
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
              ${captionData.palet.map(hex => `<span style="display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:999px;background:rgba(255,255,255,.06);font-size:11px"><i style="width:12px;height:12px;border-radius:50%;background:${hex};display:inline-block"></i>${hex}</span>`).join('')}
            </div>
            <label class="ft-motion-field">
              <span>${tr('Caption Cerita')} <small>(${esc(captionData.sumber)})</small></span>
              <textarea rows="3" class="ft-cari-input" id="ft-f10-cap-txt">${esc(captionData.caption)}</textarea>
            </label>
            <label class="ft-motion-field">
              <span>${tr('Alt-Text Aksesibilitas')}</span>
              <textarea rows="2" class="ft-cari-input" id="ft-f10-alt-txt">${esc(captionData.altText)}</textarea>
            </label>
            <div class="ft-motion-aksi-baris">
              <button type="button" class="ft-btn-utama" data-f10-gen-ai${sedangAi ? ' disabled' : ''}>${ikon('auto')} ${tr(sedangAi ? 'Memproses...' : 'Perhalus dengan AI Hara')}</button>
              <button type="button" class="ft-chip" data-f10-salin="cap">${tr('Salin Caption')}</button>
              <button type="button" class="ft-chip" data-f10-salin="alt">${tr('Salin Alt-Text')}</button>
            </div>
          ` : `<p class="ft-catatan-kecil">${tr('Buka foto terlebih dahulu untuk membuat caption, alt-text, dan palet cerita.')}</p>`}
        ` : ''}
      </div>
      <div class="ft-modal-kaki">
        <button type="button" class="ft-btn-sekunder" data-f10-tutup>${tr('Tutup')}</button>
      </div>
    </div>`;

    if (tab === 'akses') renderPratinjauCb();
  };

  render();
  document.body.appendChild(modal);

  modal.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset?.f10Wcag === 'teks') { wcagTeks = el.value; render(); return; }
    if (el.dataset?.f10Wcag === 'latar') { wcagLatar = el.value; render(); return; }
    if (el.matches?.('[data-f10-makro-nama]')) { namaMakro = el.value; return; }
    if (el.dataset?.f10Rng === 'csKolom') {
      csKolom = Number(el.value) || 3;
      const b = el.parentElement?.querySelector('b'); if (b) b.textContent = String(csKolom);
      return;
    }
    if (el.dataset?.f10Rng === 'panoOverlap') {
      panoOverlap = Number(el.value) || 0;
      const b = el.parentElement?.querySelector('b'); if (b) b.textContent = `${panoOverlap}%`;
    }
  });

  modal.addEventListener('change', async e => {
    if (e.target.id === 'ft-f10-files' && e.target.files?.length) {
      for (const f of Array.from(e.target.files).slice(0, 18)) {
        try {
          const img = await muatImgFile(f);
          daftarFotoCetak.push({ img, nama: f.name });
        } catch { /* lewati */ }
      }
      render();
    }
  });

  modal.addEventListener('click', async e => {
    if (e.target === modal || e.target.closest('[data-f10-tutup]')) { tutupDialogFoto(); return; }
    const tb = e.target.closest('[data-f10-tab]');
    if (tb) { tab = tb.dataset.f10Tab; render(); return; }
    const cb = e.target.closest('[data-f10-cb]');
    if (cb) { cbMode = cb.dataset.f10Cb; render(); return; }
    const tm = e.target.closest('[data-f10-cs-tema]');
    if (tm) { csTema = tm.dataset.f10CsTema; render(); return; }
    if (e.target.closest('[data-f10-pilih-files]')) { modal.querySelector('#ft-f10-files')?.click(); return; }
    if (e.target.closest('[data-f10-bersih-files]')) { daftarFotoCetak = []; render(); return; }

    if (e.target.closest('[data-f10-simpan-makro]') && resep) {
      const m = simpanMakroDariResep(namaMakro || `Makro #${daftarMakro().length + 1}`, resep);
      namaMakro = '';
      onToast(`${tr('Makro tersimpan')}: ${m.nama}`);
      render();
      return;
    }
    const pm = e.target.closest('[data-f10-putar-makro]');
    if (pm && resep) {
      const target = daftarMakro().find(x => x.id === pm.dataset.f10PutarMakro);
      if (target) {
        onTerapkanResep?.(terapkanMakroKeResep(resep, target));
        onToast(`${tr('Makro diterapkan')}: ${target.nama}`);
        tutupDialogFoto();
      }
      return;
    }
    const hm = e.target.closest('[data-f10-hapus-makro]');
    if (hm) { hapusMakro(hm.dataset.f10HapusMakro); render(); return; }

    if (e.target.closest('[data-f10-muat-proyek]')) {
      const semua = daftarProyek().slice(0, 12);
      for (const p of semua) {
        try {
          const blob = await ambilBlobFoto(p.id);
          if (!blob) continue;
          const url = URL.createObjectURL(blob);
          const img = await new Promise((res, rej) => {
            const el = new Image();
            el.onload = () => { URL.revokeObjectURL(url); res(el); };
            el.onerror = () => { URL.revokeObjectURL(url); rej(new Error('e')); };
            el.src = url;
          });
          daftarFotoCetak.push({ img, nama: p.nama, meta: `${p.lebar}×${p.tinggi}` });
        } catch { /* lewati */ }
      }
      render();
      return;
    }

    if (e.target.closest('[data-f10-buat-cs]') && daftarFotoCetak.length >= 2) {
      const cv = document.createElement('canvas');
      renderContactSheetKeKanvas(daftarFotoCetak, cv, { kolom: csKolom, tema: csTema });
      const blob = await new Promise(res => cv.toBlob(res, 'image/png'));
      if (blob) {
        await simpanBerkasPerangkat(`hara-contact-sheet-${Date.now().toString(36)}.png`, blob, 'image/png');
        onToast(tr('Contact Sheet tersimpan!'));
      }
      return;
    }

    if (e.target.closest('[data-f10-buat-pano]') && daftarFotoCetak.length >= 2) {
      const pilih = daftarFotoCetak.slice(0, 5);
      const tH = Math.min(480, Math.min(...pilih.map(x => x.img.naturalHeight || x.img.height || 360)));
      const frames = pilih.map(x => {
        const iw = x.img.naturalWidth || x.img.width || 1;
        const ih = x.img.naturalHeight || x.img.height || 1;
        const dw = Math.max(40, Math.round((iw / ih) * tH));
        const cv = document.createElement('canvas');
        cv.width = dw; cv.height = tH;
        const ctx = cv.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(x.img, 0, 0, dw, tH);
        return { w: dw, h: tH, data: ctx.getImageData(0, 0, dw, tH).data };
      });
      const res = jahitPanoramaRgba(frames, { overlapPct: panoOverlap, samakanEksposur: true });
      const outCv = document.createElement('canvas');
      outCv.width = res.w; outCv.height = res.h;
      outCv.getContext('2d').putImageData(new ImageData(res.data, res.w, res.h), 0, 0);
      const blob = await new Promise(r => outCv.toBlob(r, 'image/jpeg', 0.92));
      if (blob) {
        if (onBukaBlob) {
          tutupDialogFoto();
          await onBukaBlob(blob, 'hara-panorama.jpg');
        } else {
          await simpanBerkasPerangkat(`hara-panorama-${Date.now().toString(36)}.jpg`, blob, 'image/jpeg');
        }
        onToast(tr('Panorama berhasil dijahit!'));
      }
      return;
    }

    if (e.target.closest('[data-f10-gen-ai]') && sumberCanvas && !sedangAi) {
      sedangAi = true; render();
      const s = bacaRgbaDariSumber(sumberCanvas, 160);
      captionData = await hasilkanCaptionAi(s.data, s.w, s.h, nama);
      sedangAi = false; render();
      return;
    }

    const salinBtn = e.target.closest('[data-f10-salin]');
    if (salinBtn && captionData) {
      const id = salinBtn.dataset.f10Salin === 'alt' ? '#ft-f10-alt-txt' : '#ft-f10-cap-txt';
      const val = modal.querySelector(id)?.value || '';
      try { await navigator.clipboard?.writeText(val); } catch {}
      onToast(tr('Teks disalin'));
    }
  });
}
