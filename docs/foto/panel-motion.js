/* Studio Foto Hara — Modal UI Fase 8: Motion & 3D Depth Lab
   3 Tab:
   1. 3D Parallax (Orbit, Ayun, Napas, Dolly Zoom, Focus Rack + Deteksi Depth AI + GIF/WebM)
   2. Cinemagraph (Atmosfer Hujan/Salju/Kunang/Bokeh/Asap + Masking Belakang Subjek AI + GIF/WebM)
   3. Slideshow (Ken Burns 2–8 foto dari proyek/perangkat + Crossfade/Geser/Zoom + GIF/WebM) */

import { esc } from '../core/dom.js?v=20261215142330';
import { t as tr } from '../core/i18n.js?v=20261215142330';
import { toast } from '../core/toast.js?v=20261215142330';
import { simpanBerkasPerangkat } from '../core/unduh-berkas.js?v=20261215142330';
import { ikon } from './ikon.js?v=20261215142330';
import { tutupDialogFoto } from './panel-ekspor.js?v=20261215142330';
import { daftarProyek, ambilBlobFoto } from './simpan.js?v=20261215142330';
import { deteksiDepth3d } from './ai-kreatif.js?v=20261215142330';
import { deteksiSubjekCerdas } from './ai-subjek.js?v=20261215142330';
import {
  MODE_PARALLAX, ATMOSFER_PRESET, TRANSISI_SLIDE,
  siapkanPetaDepth01, siapkanMaskSubjek01,
  prosesParallax3dRgba, terapkanAtmosferRgba,
  renderFrameSlideshow, encodeGifDariFrames,
  dukungRekamWebm, rekamWebmDariKanvas,
} from './motion-lab.js?v=20261215142330';

function muatGambarDariFile(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); res(img); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Gagal memuat gambar')); };
    img.src = url;
  });
}

function skalaKanvasSumber(sumber, maksSisi = 340) {
  const sw = sumber.naturalWidth || sumber.width || 1;
  const sh = sumber.naturalHeight || sumber.height || 1;
  const sk = Math.min(1, maksSisi / Math.max(sw, sh));
  const w = Math.max(32, Math.round(sw * sk));
  const h = Math.max(32, Math.round(sh * sk));
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(sumber, 0, 0, w, h);
  return { cv, ctx, w, h, data: ctx.getImageData(0, 0, w, h).data };
}

/**
 * Buka dialog Motion & 3D Depth Lab.
 * Jika `sumberCanvas` null (dibuka dari Beranda), langsung membuka tab Slideshow
 * dan menyediakan tombol pilih foto untuk 3D Parallax / Cinemagraph.
 */
export function bukaDialogMotionLab({
  sumberCanvas = null,
  resep = null,
  nama = 'hara-motion',
  tabAwal = '',
  onToast = toast,
} = {}) {
  tutupDialogFoto();
  const modal = document.createElement('div');
  modal.id = 'ft-modal';
  modal.className = 'ft-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', tr('Motion & 3D Depth Lab'));

  let sumberAktif = sumberCanvas || null;
  let aiDepthMask = resep?.efek?.aiDepthMask || '';
  let aiSubjekMask = resep?.efek?.aiSubjekMask || '';
  let tab = tabAwal || (sumberAktif ? 'parallax' : 'slideshow');
  let modeParallax = 'orbit';
  let kuatParallax = 58;
  let kabutKuat = 14;
  let atmosfer = 'kunang';
  let intensitasAtmosfer = 70;
  let kepadatanAtmosfer = 55;
  let diBelakangSubjek = Boolean(aiSubjekMask);
  let parallaxPadaCinema = 28;
  let transisi = 'crossfade';
  let kenBurns = true;
  let fps = 14;
  let jumlahFrame = 24;
  let sedangPutar = true;
  let sedangEkspor = false;
  let rafId = 0;
  let tMulai = performance.now();

  /* Slides awal (pre-seed dari kanvas editor bila tersedia) */
  const slides = [];
  if (sumberAktif) slides.push({ img: sumberAktif, judul: String(nama || '').slice(0, 32) });

  /* Cache buffer resolusi pratinjau agar 60fps mulus */
  let cacheSumber = null;
  let cacheDepth01 = null;
  let cacheSubjek01 = null;

  const siapkanCache = () => {
    if (!sumberAktif) { cacheSumber = null; cacheDepth01 = null; cacheSubjek01 = null; return; }
    cacheSumber = skalaKanvasSumber(sumberAktif, 260);
    cacheDepth01 = siapkanPetaDepth01(cacheSumber.cv, cacheSumber.w, cacheSumber.h, aiDepthMask, aiSubjekMask);
    cacheSubjek01 = aiSubjekMask ? siapkanMaskSubjek01(cacheSumber.w, cacheSumber.h, aiSubjekMask) : null;
  };
  siapkanCache();

  const renderFramePadaFase = (canvasOut, fase01) => {
    const ctx = canvasOut.getContext('2d');
    if (!ctx) return;
    if (tab === 'slideshow') {
      const targetW = 320, targetH = 320;
      if (canvasOut.width !== targetW || canvasOut.height !== targetH) {
        canvasOut.width = targetW; canvasOut.height = targetH;
      }
      if (!slides.length) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, targetW, targetH);
        return;
      }
      renderFrameSlideshow(ctx, slides, targetW, targetH, fase01, { transisi, kenBurns });
      return;
    }

    if (!cacheSumber) {
      if (canvasOut.width !== 280 || canvasOut.height !== 200) {
        canvasOut.width = 280; canvasOut.height = 200;
      }
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvasOut.width, canvasOut.height);
      return;
    }

    const { w, h, data } = cacheSumber;
    if (canvasOut.width !== w || canvasOut.height !== h) {
      canvasOut.width = w; canvasOut.height = h;
    }

    let hasilRgba;
    if (tab === 'parallax') {
      hasilRgba = prosesParallax3dRgba(data, cacheDepth01, w, h, {
        mode: modeParallax,
        fase01,
        kuat: kuatParallax,
        kabutKuat,
      });
    } else {
      const dasar = parallaxPadaCinema > 0
        ? prosesParallax3dRgba(data, cacheDepth01, w, h, { mode: 'napas', fase01, kuat: parallaxPadaCinema })
        : data;
      hasilRgba = terapkanAtmosferRgba(dasar, w, h, {
        preset: atmosfer,
        fase01,
        intensitas: intensitasAtmosfer,
        kepadatan: kepadatanAtmosfer,
        diBelakangSubjek,
      }, cacheSubjek01);
    }
    const imgData = new ImageData(hasilRgba, w, h);
    ctx.putImageData(imgData, 0, 0);
  };

  const renderUi = () => {
    const bisaWebm = dukungRekamWebm();
    const punyaProyek = daftarProyek().slice(0, 6);
    const bolehEkspor = tab === 'slideshow' ? slides.length >= 2 : Boolean(sumberAktif);

    modal.innerHTML = `<div class="ft-modal-kartu ft-motion-kartu">
      <div class="ft-modal-kepala">
        <h3>${ikon('gerak')} ${tr('Motion & 3D Depth Lab')}</h3>
        <button type="button" class="ft-btn-ikon" data-ml-tutup aria-label="${tr('Tutup')}">${ikon('tutup')}</button>
      </div>
      <div class="ft-modal-badan ft-motion-badan">
        <div class="ft-strip-chip ft-motion-tabs" role="tablist">
          <button type="button" class="ft-chip${tab === 'parallax' ? ' on' : ''}" role="tab" aria-selected="${tab === 'parallax'}" data-ml-tab="parallax">${tr('3D Parallax')}</button>
          <button type="button" class="ft-chip${tab === 'cinemagraph' ? ' on' : ''}" role="tab" aria-selected="${tab === 'cinemagraph'}" data-ml-tab="cinemagraph">${tr('Cinemagraph')}</button>
          <button type="button" class="ft-chip${tab === 'slideshow' ? ' on' : ''}" role="tab" aria-selected="${tab === 'slideshow'}" data-ml-tab="slideshow">${tr('Slideshow')}</button>
        </div>

        <div class="ft-motion-stage">
          <canvas id="ft-ml-canvas" class="ft-motion-canvas" width="260" height="200"></canvas>
          <button type="button" class="ft-motion-play" data-ml-play title="${tr(sedangPutar ? 'Jeda' : 'Putar')}">${tr(sedangPutar ? 'Jeda' : 'Putar')}</button>
          ${(!sumberAktif && tab !== 'slideshow') ? `<div class="ft-motion-kosong">
            <button type="button" class="ft-btn-utama" data-ml-pilih-sumber>${ikon('buka')} ${tr('Pilih Foto')}</button>
          </div>` : ''}
        </div>

        <input type="file" id="ft-ml-file-sumber" accept="image/*" hidden>
        <input type="file" id="ft-ml-file-slide" accept="image/*" multiple hidden>

        ${tab === 'parallax' ? `
          <div class="ft-strip-chip ft-motion-chips">
            ${MODE_PARALLAX.map(m => `<button type="button" class="ft-chip${modeParallax === m.id ? ' on' : ''}" data-ml-mode="${m.id}">${tr(m.label)}</button>`).join('')}
          </div>
          <div class="ft-motion-grid">
            <label class="ft-motion-field"><span>${tr('Intensitas 3D')} <b>${kuatParallax}%</b></span><input type="range" min="10" max="100" value="${kuatParallax}" data-ml-rng="kuatParallax"></label>
            <label class="ft-motion-field"><span>${tr('Kabut Depth')} <b>${kabutKuat}%</b></span><input type="range" min="0" max="100" value="${kabutKuat}" data-ml-rng="kabutKuat"></label>
            <label class="ft-motion-field"><span>${tr('Jumlah Frame')} <b>${jumlahFrame}</b></span><input type="range" min="12" max="40" value="${jumlahFrame}" data-ml-rng="jumlahFrame"></label>
            <label class="ft-motion-field"><span>${tr('Kecepatan FPS')} <b>${fps}</b></span><input type="range" min="8" max="24" value="${fps}" data-ml-rng="fps"></label>
          </div>
          <div class="ft-motion-aksi-baris">
            <button type="button" class="ft-chip" data-ml-pilih-sumber>${ikon('buka')} ${tr('Ganti Foto')}</button>
            <button type="button" class="ft-chip" data-ml-deteksi-depth${sumberAktif ? '' : ' disabled'}>${ikon('auto')} ${tr('Deteksi Ulang Depth AI')}</button>
          </div>
        ` : ''}

        ${tab === 'cinemagraph' ? `
          <div class="ft-strip-chip ft-motion-chips">
            ${ATMOSFER_PRESET.map(p => `<button type="button" class="ft-chip${atmosfer === p.id ? ' on' : ''}" data-ml-atm="${p.id}">${tr(p.label)}</button>`).join('')}
          </div>
          <div class="ft-motion-grid">
            <label class="ft-motion-field"><span>${tr('Intensitas Atmosfer')} <b>${intensitasAtmosfer}%</b></span><input type="range" min="10" max="100" value="${intensitasAtmosfer}" data-ml-rng="intensitasAtmosfer"></label>
            <label class="ft-motion-field"><span>${tr('Kepadatan Partikel')} <b>${kepadatanAtmosfer}%</b></span><input type="range" min="15" max="100" value="${kepadatanAtmosfer}" data-ml-rng="kepadatanAtmosfer"></label>
            <label class="ft-motion-field"><span>${tr('Gerak Napas 3D')} <b>${parallaxPadaCinema}%</b></span><input type="range" min="0" max="70" value="${parallaxPadaCinema}" data-ml-rng="parallaxPadaCinema"></label>
            <label class="ft-motion-field"><span>${tr('Jumlah Frame')} <b>${jumlahFrame}</b></span><input type="range" min="12" max="40" value="${jumlahFrame}" data-ml-rng="jumlahFrame"></label>
          </div>
          <div class="ft-motion-aksi-baris">
            <button type="button" class="ft-chip${diBelakangSubjek ? ' on' : ''}" data-ml-toggle-belakang${sumberAktif ? '' : ' disabled'}>${ikon('masker')} ${tr('Di Belakang Subjek AI')}</button>
            <button type="button" class="ft-chip" data-ml-pilih-sumber>${ikon('buka')} ${tr('Ganti Foto')}</button>
          </div>
        ` : ''}

        ${tab === 'slideshow' ? `
          <div class="ft-strip-chip ft-motion-chips">
            ${TRANSISI_SLIDE.map(trItem => `<button type="button" class="ft-chip${transisi === trItem.id ? ' on' : ''}" data-ml-trans="${trItem.id}">${tr(trItem.label)}</button>`).join('')}
            <button type="button" class="ft-chip${kenBurns ? ' on' : ''}" data-ml-toggle-kb>${tr('Ken Burns')}</button>
          </div>
          <div class="ft-motion-aksi-baris">
            <button type="button" class="ft-btn-sekunder" data-ml-tambah-slide>${ikon('tambah')} ${tr('Tambah Foto')} (${slides.length}/8)</button>
            ${punyaProyek.length ? `<button type="button" class="ft-chip" data-ml-muat-proyek>${ikon('proyek')} ${tr('Ambil dari Proyek')}</button>` : ''}
          </div>
          ${slides.length ? `<div class="ft-motion-slides">
            ${slides.map((s, i) => `<div class="ft-motion-slide-item">
              <span>#${i + 1}</span>
              <input type="text" class="ft-motion-slide-input" data-ml-slide-judul="${i}" value="${esc(s.judul || '')}" placeholder="${esc(tr('Caption opsional'))}">
              <button type="button" class="ft-btn-ikon" data-ml-slide-hapus="${i}" aria-label="${tr('Hapus')}">${ikon('tutup')}</button>
            </div>`).join('')}
          </div>` : `<p class="ft-catatan-kecil" style="margin:6px 0 0">${tr('Tambahkan 2–8 foto untuk membuat video/GIF slideshow Ken Burns otomatis.')}</p>`}
        ` : ''}
      </div>
      <div class="ft-modal-kaki ft-motion-kaki">
        <button type="button" class="ft-btn-sekunder" data-ml-tutup>${tr('Tutup')}</button>
        ${bisaWebm ? `<button type="button" class="ft-btn-sekunder" data-ml-ekspor="webm"${(bolehEkspor && !sedangEkspor) ? '' : ' disabled'}>${tr('Ekspor WebM')}</button>` : ''}
        <button type="button" class="ft-btn-utama" data-ml-ekspor="gif"${(bolehEkspor && !sedangEkspor) ? '' : ' disabled'}>${ikon('ekspor')} ${tr(sedangEkspor ? 'Memproses...' : 'Ekspor GIF Loop')}</button>
      </div>
    </div>`;

    const cv = modal.querySelector('#ft-ml-canvas');
    if (cv) renderFramePadaFase(cv, 0);
  };

  const bersihkanRaf = () => {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  };

  const tutup = () => {
    bersihkanRaf();
    tutupDialogFoto();
  };

  const jalankanLoop = () => {
    bersihkanRaf();
    const tick = now => {
      if (!modal.isConnected) { bersihkanRaf(); return; }
      const cv = modal.querySelector('#ft-ml-canvas');
      if (cv && sedangPutar && !sedangEkspor) {
        const durasiMs = tab === 'slideshow'
          ? Math.max(2500, slides.length * 2200)
          : Math.max(900, Math.round((jumlahFrame / Math.max(1, fps)) * 1000));
        const fase01 = ((now - tMulai) % durasiMs) / durasiMs;
        renderFramePadaFase(cv, fase01);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  };

  const eksporAnimasi = async jenis => {
    if (sedangEkspor) return;
    if (tab === 'slideshow' && slides.length < 2) { onToast(tr('Pilih minimal 2 foto')); return; }
    if (tab !== 'slideshow' && !sumberAktif) { onToast(tr('Pilih foto terlebih dahulu')); return; }
    sedangEkspor = true;
    renderUi();
    onToast(tr(jenis === 'webm' ? 'Merekam video WebM...' : 'Menyusun GIF animasi...'));
    try {
      const dasar = String(nama || 'hara-motion').replace(/\.[^.]+$/, '').slice(0, 48) || 'hara-motion';
      const totalFr = tab === 'slideshow' ? Math.max(24, slides.length * 10) : jumlahFrame;
      const cvEkspor = document.createElement('canvas');
      if (tab === 'slideshow') {
        cvEkspor.width = 360; cvEkspor.height = 360;
      } else {
        const expSrc = skalaKanvasSumber(sumberAktif, 300);
        cvEkspor.width = expSrc.w; cvEkspor.height = expSrc.h;
      }

      if (jenis === 'webm') {
        const blob = await rekamWebmDariKanvas(cvEkspor, f => renderFramePadaFase(cvEkspor, f), {
          jumlahFrame: Math.max(28, totalFr * 2),
          fps: Math.max(16, fps),
        });
        await simpanBerkasPerangkat(`${dasar}-${tab}.webm`, blob, 'video/webm');
        onToast(tr('Video WebM tersimpan!'));
      } else {
        const frames = [];
        const ctxExp = cvEkspor.getContext('2d', { willReadFrequently: true });
        for (let i = 0; i < totalFr; i++) {
          renderFramePadaFase(cvEkspor, i / totalFr);
          const id = ctxExp.getImageData(0, 0, cvEkspor.width, cvEkspor.height);
          frames.push({ w: cvEkspor.width, h: cvEkspor.height, data: id.data });
        }
        const gifBytes = encodeGifDariFrames(frames, { fps: tab === 'slideshow' ? 10 : fps, loop: 0, dither: true });
        const blob = new Blob([gifBytes], { type: 'image/gif' });
        await simpanBerkasPerangkat(`${dasar}-${tab}.gif`, blob, 'image/gif');
        onToast(tr('GIF animasi tersimpan!'));
      }
    } catch (err) {
      onToast(tr(err?.message || 'Gagal mengekspor animasi'));
    } finally {
      sedangEkspor = false;
      if (modal.isConnected) renderUi();
    }
  };

  renderUi();
  document.body.appendChild(modal);
  jalankanLoop();

  modal.addEventListener('input', e => {
    const rng = e.target.closest?.('[data-ml-rng]');
    if (rng) {
      const k = rng.dataset.mlRng;
      const v = Number(rng.value) || 0;
      if (k === 'kuatParallax') kuatParallax = v;
      else if (k === 'kabutKuat') kabutKuat = v;
      else if (k === 'jumlahFrame') jumlahFrame = v;
      else if (k === 'fps') fps = v;
      else if (k === 'intensitasAtmosfer') intensitasAtmosfer = v;
      else if (k === 'kepadatanAtmosfer') kepadatanAtmosfer = v;
      else if (k === 'parallaxPadaCinema') parallaxPadaCinema = v;
      const lbl = rng.parentElement?.querySelector('b');
      if (lbl) lbl.textContent = (k === 'jumlahFrame' || k === 'fps') ? String(v) : `${v}%`;
      return;
    }
    const sj = e.target.closest?.('[data-ml-slide-judul]');
    if (sj) {
      const idx = Number(sj.dataset.mlSlideJudul);
      if (slides[idx]) slides[idx].judul = sj.value;
    }
  });

  modal.addEventListener('change', async e => {
    if (e.target.id === 'ft-ml-file-sumber' && e.target.files?.[0]) {
      try {
        sumberAktif = await muatGambarDariFile(e.target.files[0]);
        aiDepthMask = '';
        aiSubjekMask = '';
        diBelakangSubjek = false;
        siapkanCache();
        renderUi();
      } catch { onToast(tr('Gagal memuat gambar')); }
      return;
    }
    if (e.target.id === 'ft-ml-file-slide' && e.target.files?.length) {
      const sisa = Math.max(0, 8 - slides.length);
      for (const f of Array.from(e.target.files).slice(0, sisa)) {
        try {
          const img = await muatGambarDariFile(f);
          slides.push({ img, judul: String(f.name || '').replace(/\.[^.]+$/, '').slice(0, 28) });
        } catch { /* lewati berkas rusak */ }
      }
      renderUi();
    }
  });

  modal.addEventListener('click', async e => {
    if (e.target === modal || e.target.closest('[data-ml-tutup]')) { tutup(); return; }
    const tabBtn = e.target.closest('[data-ml-tab]');
    if (tabBtn) { tab = tabBtn.dataset.mlTab; renderUi(); return; }
    if (e.target.closest('[data-ml-play]')) { sedangPutar = !sedangPutar; renderUi(); return; }
    const modeBtn = e.target.closest('[data-ml-mode]');
    if (modeBtn) { modeParallax = modeBtn.dataset.mlMode; renderUi(); return; }
    const atmBtn = e.target.closest('[data-ml-atm]');
    if (atmBtn) { atmosfer = atmBtn.dataset.mlAtm; renderUi(); return; }
    const trBtn = e.target.closest('[data-ml-trans]');
    if (trBtn) { transisi = trBtn.dataset.mlTrans; renderUi(); return; }
    if (e.target.closest('[data-ml-toggle-kb]')) { kenBurns = !kenBurns; renderUi(); return; }
    if (e.target.closest('[data-ml-pilih-sumber]')) { modal.querySelector('#ft-ml-file-sumber')?.click(); return; }
    if (e.target.closest('[data-ml-tambah-slide]')) { modal.querySelector('#ft-ml-file-slide')?.click(); return; }

    const hps = e.target.closest('[data-ml-slide-hapus]');
    if (hps) {
      slides.splice(Number(hps.dataset.mlSlideHapus), 1);
      renderUi();
      return;
    }

    if (e.target.closest('[data-ml-deteksi-depth]') && sumberAktif) {
      onToast(tr('Menghitung peta kedalaman 3D...'));
      try {
        const hasil = await deteksiDepth3d(sumberAktif, { aiSubjekMask });
        if (hasil?.maskKompak) {
          aiDepthMask = hasil.maskKompak;
          siapkanCache();
          onToast(tr('Peta kedalaman 3D diperbarui'));
        }
      } catch { onToast(tr('Gagal mendeteksi depth')); }
      return;
    }

    if (e.target.closest('[data-ml-toggle-belakang]') && sumberAktif) {
      if (!diBelakangSubjek && !aiSubjekMask) {
        onToast(tr('Mendeteksi subjek AI...'));
        try {
          const hasil = await deteksiSubjekCerdas(sumberAktif);
          if (hasil?.maskKompak) {
            aiSubjekMask = hasil.maskKompak;
            siapkanCache();
          }
        } catch { /* fallback */ }
      }
      diBelakangSubjek = !diBelakangSubjek && Boolean(aiSubjekMask);
      renderUi();
      return;
    }

    if (e.target.closest('[data-ml-muat-proyek]')) {
      const semua = daftarProyek().slice(0, Math.max(0, 8 - slides.length));
      let ditambah = 0;
      for (const p of semua) {
        try {
          const blob = await ambilBlobFoto(p.id);
          if (!blob) continue;
          const url = URL.createObjectURL(blob);
          const img = await new Promise((res, rej) => {
            const el = new Image();
            el.onload = () => { URL.revokeObjectURL(url); res(el); };
            el.onerror = () => { URL.revokeObjectURL(url); rej(new Error('err')); };
            el.src = url;
          });
          slides.push({ img, judul: String(p.nama || '').slice(0, 28) });
          ditambah++;
        } catch { /* lewati */ }
      }
      onToast(ditambah ? `${ditambah} ${tr('proyek ditambahkan')}` : tr('Tidak ada foto proyek'));
      renderUi();
      return;
    }

    const expBtn = e.target.closest('[data-ml-ekspor]');
    if (expBtn) { await eksporAnimasi(expBtn.dataset.mlEkspor); }
  });

  return { tutup };
}
