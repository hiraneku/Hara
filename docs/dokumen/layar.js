/* ══ Antarmuka 4-Tab Document Scanner Hara ══
   Kontrak router.js: renderDokumen() wajib mengembalikan string HTML (<div class="dk-root" id="dk-root">...</div>). */

import { esc } from '../core/dom.js?v=20261216024527';
import { t as tr } from '../core/i18n.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { simpanBerkasPerangkat } from '../core/unduh-berkas.js?v=20261216024527';
import { state, save } from '../core/store.js?v=20261216024527';
import { makeNote, makeBlock } from '../notes/note-model.js?v=20261216024527';
import { apakahDompetTerkunci, tambahTransaksi } from '../dompet/simpan.js?v=20261216024527';
import { go } from '../core/router.js?v=20261216024527';

import { deteksiBatasDokumen, quadDefault, urutkanSudut } from './geometri.js?v=20261216024527';
import { DAFTAR_FILTER_DOKUMEN, hapusLatarTandaTangan, buatTeksWatermarkKtp } from './filter.js?v=20261216024527';
import { UKURAN_KERTAS_PT, TARGET_UKURAN_BYTE, tulisPdfDokumen, susunKtpA4Kanvas, eksporPdfTargetUkuran } from './pdf-dok.js?v=20261216024527';
import {
  muatStateDokumen, simpanPrefDokumen, ambilMediaHalaman,
  brankasDokumenAktif, brankasDokumenTerkunci,
  aktifkanBrankasDokumen, kunciBrankasDokumen, bukaBrankasDokumen, nonaktifkanBrankasDokumen,
  daftarFolderDokumen, tambahFolderDokumen, hapusFolderDokumen,
  buatDokumen, daftarDokumen, ambilDokumen, ubahDokumen, hapusDokumen,
  tambahHalamanDokumen, ubahHalamanDokumen, hapusHalamanDokumen,
  pindahUrutanHalaman, duplikatHalaman, gabungDokumen, pisahDokumen,
  daftarTandaTangan, simpanTandaTangan, hapusTandaTangan,
  usulkanNamaDokumen, analisisStrukUntukDompet, ambilRingkasanAmanDokumen,
} from './simpan.js?v=20261216024527';
import {
  muatGambarKeEl, konversiImgKeDataUrl, dataUrlKeJpegBytes,
  cekQrPadaKanvas, prosesHalamanPenuh, buatKontrolerKameraDokumen,
} from './scanner.js?v=20261216024527';

let kontrolerKamera = null;
let terpasang = false;
let sudahHidratasi = false;

const ui = {
  tab: 'scan',          /* scan | dokumen | arsip | ttd */
  modeScan: 'dokumen',  /* dokumen | ktp */
  kameraAktif: false,
  galatKamera: '',
  torch: false,
  autoShutter: false,
  deteksiLive: { sudut: quadDefault(), terdeteksi: false, keyakinan: 0 },
  kualitasLive: { status: 'cukup', pesan: '', tajam: 0, cerah: 128 },
  autoProgres: 0,

  /* Crop 4 sudut sementara sebelum masuk ke dokumen aktif */
  cropDraft: null,      /* { dataUrl, w, h, sudut, filter, fromHalId?, qrTerdeteksi? } */

  /* Dokumen & halaman aktif */
  dokAktifId: '',
  halAktifId: '',
  modeRedaksi: false,
  ocrProgres: -1,       /* -1 = diam, 0..100 = berjalan */
  ocrStatus: '',
  eksporOpsi: {
    kertas: 'a4',
    orientasi: 'auto',
    marginPt: 18,
    nomorHalaman: true,
    searchable: true,
    targetUkuran: 'asli',
  },

  /* Arsip */
  folderFilter: 'semua',
  cari: '',
  gabungId: '',
  formFolder: false,
  formMatikanBrankas: false,

  /* Cache ringan untuk render sinkron */
  docsCache: [],
  folderCache: [],
  ttdCache: [],
  thumbCache: new Map(),  /* halId -> thumbDataUrl */
  hasilCache: new Map(),  /* halId -> hasilDataUrl */
  wmTeksDraft: buatTeksWatermarkKtp('verifikasi'),
  prefCache: {
    kertas: 'a4', orientasi: 'auto', marginPt: 18, nomorHalaman: true,
    searchable: true, filterDefault: 'magic', autoShutter: false, targetUkuran: 'asli',
  },
};

/* ── Hidrasi sinkron-aman dari IndexedDB ── */
async function segarkanCache() {
  const st = await muatStateDokumen();
  ui.prefCache = { ...st.pref };
  ui.eksporOpsi = {
    kertas: st.pref.kertas || 'a4',
    orientasi: st.pref.orientasi || 'auto',
    marginPt: st.pref.marginPt ?? 18,
    nomorHalaman: st.pref.nomorHalaman !== false,
    searchable: st.pref.searchable !== false,
    targetUkuran: st.pref.targetUkuran || 'asli',
  };
  ui.autoShutter = Boolean(st.pref.autoShutter);
  ui.folderCache = await daftarFolderDokumen();
  ui.docsCache = await daftarDokumen({ folderId: ui.folderFilter, kueri: ui.cari });
  ui.ttdCache = await daftarTandaTangan();
  if (!ui.dokAktifId && ui.docsCache[0]) ui.dokAktifId = ui.docsCache[0].id;
  const dok = ui.docsCache.find(d => d.id === ui.dokAktifId);
  if (!dok && ui.docsCache[0]) { ui.dokAktifId = ui.docsCache[0].id; }
  const dokFix = ui.docsCache.find(d => d.id === ui.dokAktifId);
  if (dokFix?.halaman?.length) {
    if (!dokFix.halaman.some(h => h.id === ui.halAktifId)) ui.halAktifId = dokFix.halaman[0].id;
    for (const h of dokFix.halaman) {
      if (!ui.thumbCache.has(h.id) || !ui.hasilCache.has(h.id)) {
        const m = await ambilMediaHalaman(h.id);
        if (m?.thumbDataUrl) ui.thumbCache.set(h.id, m.thumbDataUrl);
        if (m?.hasilDataUrl) ui.hasilCache.set(h.id, m.hasilDataUrl);
      }
    }
  }
  for (const d of ui.docsCache) {
    const h0 = d.halaman?.[0];
    if (h0 && !ui.thumbCache.has(h0.id)) {
      const m = await ambilMediaHalaman(h0.id);
      if (m?.thumbDataUrl) ui.thumbCache.set(h0.id, m.thumbDataUrl);
    }
  }
  gambarUlang();
}

function pastikanHidratasi() {
  if (sudahHidratasi) return;
  sudahHidratasi = true;
  segarkanCache().catch(() => {});
}

function docAktif() {
  return ui.docsCache.find(d => d.id === ui.dokAktifId) || null;
}

function halAktif() {
  const d = docAktif();
  if (!d?.halaman?.length) return null;
  return d.halaman.find(h => h.id === ui.halAktifId) || d.halaman[0];
}

function formatBytes(n) {
  const b = Number(n) || 0;
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

/* ── Render SVG polygon overlay kamera ── */
function svgQuadOverlay(sudut, ok) {
  const pts = (sudut || quadDefault()).map(p => `${(p.x * 100).toFixed(2)},${(p.y * 100).toFixed(2)}`).join(' ');
  const warna = ok ? '#86efac' : '#f3f4f6';
  const isi = ok ? 'rgba(134,239,172,0.16)' : 'rgba(255,255,255,0.06)';
  return `<svg class="dk-cam-overlay" viewBox="0 0 100 100" preserveAspectRatio="none">
    <polygon points="${pts}" fill="${isi}" stroke="${warna}" stroke-width="0.9" stroke-linejoin="round" ${ok ? '' : 'stroke-dasharray="2.5 2"'} />
  </svg>`;
}

/* ── TAB 1: SCAN & CROP 4 SUDUT (DENGAN LOUPE) ── */
function renderTabScan() {
  if (ui.cropDraft) {
    return `
      <div class="dk-card">
        <div class="dk-between">
          <div>
            <strong>${esc(tr('Sesuaikan 4 Sudut Dokumen'))}</strong>
            <div class="dk-sub">${esc(tr('Seret titik sudut ke tepi kertas — kaca pembesar muncul otomatis di atas jari.'))}</div>
          </div>
          <div class="dk-row">
            <button class="dk-btn sm" data-dk="crop-auto">${esc(tr('Deteksi Ulang'))}</button>
            <button class="dk-btn sm" data-dk="crop-penuh">${esc(tr('Penuh'))}</button>
            <button class="dk-btn sm" data-dk="crop-batal">${esc(tr('Batal'))}</button>
          </div>
        </div>
        <div class="dk-crop-stage" id="dk-crop-stage">
          <canvas class="dk-crop-main" id="dk-crop-canvas"></canvas>
          <canvas class="dk-loupe" id="dk-loupe-canvas" width="112" height="112"></canvas>
        </div>
        <div class="dk-row">
          ${DAFTAR_FILTER_DOKUMEN.map(f => `<button class="dk-chip ${ui.cropDraft.filter === f.id ? 'on' : ''}" data-dk-crop-filter="${f.id}">${esc(tr(f.label))}</button>`).join('')}
        </div>
        ${ui.cropDraft.qrTerdeteksi ? `<div class="dk-alert ok">
          ${esc(tr('QR Code terdeteksi di dalam dokumen'))}: <span class="mono">${esc(ui.cropDraft.qrTerdeteksi.slice(0, 60))}</span>
          <button class="dk-btn sm" data-dk="buka-qr-toolkit" style="margin-left:8px">${esc(tr('Buka di QR Toolkit'))}</button>
        </div>` : ''}
        <div class="dk-row">
          <button class="dk-btn pri" data-dk="crop-simpan">${esc(tr('Potong & Luruskan'))}</button>
          <span class="dk-sub">${ui.modeScan === 'ktp' ? esc(tr('Mode KTP: akan disimpan sebagai pasangan depan & belakang.')) : ''}</span>
        </div>
      </div>
    `;
  }

  const dok = docAktif();
  const statusK = ui.kualitasLive;
  const hudCls = statusK.status === 'blur' || statusK.status === 'gelap' ? 'warn' : (ui.deteksiLive.terdeteksi ? 'ok' : '');
  const hudLabel = ui.deteksiLive.terdeteksi
    ? (statusK.pesan ? tr(statusK.pesan) : tr('Dokumen terdeteksi'))
    : (statusK.pesan ? tr(statusK.pesan) : tr('Arahkan kamera ke dokumen'));

  return `
    <div class="dk-grid2">
      <section class="dk-card">
        <div class="dk-between">
          <div class="dk-row">
            <button class="dk-chip ${ui.modeScan === 'dokumen' ? 'on' : ''}" data-dk-mode="dokumen">${esc(tr('Dokumen / Multi-Halaman'))}</button>
            <button class="dk-chip ${ui.modeScan === 'ktp' ? 'on' : ''}" data-dk-mode="ktp">${esc(tr('Mode KTP (2-in-1 A4)'))}</button>
          </div>
          <label class="dk-row" style="font-size:12px;color:var(--muted);cursor:pointer">
            <input type="checkbox" id="dk-auto-shutter" ${ui.autoShutter ? 'checked' : ''}>
            ${esc(tr('Auto-Shutter'))}
          </label>
        </div>

        <div class="dk-cam-box">
          ${ui.kameraAktif
            ? `<video id="dk-video" autoplay playsinline muted></video>
               ${svgQuadOverlay(ui.deteksiLive.sudut, ui.deteksiLive.terdeteksi)}
               <div class="dk-cam-hud">
                 <span class="dk-hud-pill ${hudCls}" id="dk-hud-msg">${esc(hudLabel)}</span>
                 ${ui.autoShutter && ui.autoProgres > 0 ? `<span class="dk-hud-pill ok mono">${Math.round(ui.autoProgres * 100)}%</span>` : ''}
               </div>
               <div class="dk-shutter-bar">
                 <button class="dk-btn sm" data-dk="cam-torch">${ui.torch ? esc(tr('Flash On')) : esc(tr('Flash'))}</button>
                 <button class="dk-shutter ${ui.deteksiLive.terdeteksi ? 'ready' : ''}" data-dk="cam-jepret" aria-label="${esc(tr('Ambil gambar'))}"></button>
                 <button class="dk-btn sm" data-dk="cam-balik">${esc(tr('Balik'))}</button>
               </div>`
            : `<div class="dk-empty" style="color:#d1d5db">
                 <p style="margin:0 0 12px">${esc(tr('Nyalakan kamera untuk deteksi tepi real-time, atau gunakan Kamera Sistem agar dapat resolusi foto penuh untuk OCR kecil.'))}</p>
                 <div class="dk-row" style="justify-content:center">
                   <button class="dk-btn pri" data-dk="cam-mulai">${esc(tr('Mulai Kamera'))}</button>
                 </div>
               </div>`}
        </div>

        ${ui.galatKamera ? `<div class="dk-alert warn">${esc(ui.galatKamera)}</div>` : ''}

        <div class="dk-row">
          ${ui.kameraAktif ? `<button class="dk-btn danger" data-dk="cam-henti">${esc(tr('Hentikan Kamera'))}</button>` : ''}
          <label class="dk-btn" style="cursor:pointer">
            ${esc(tr('Kamera Sistem (HD)'))}
            <input type="file" id="dk-input-cam-hd" accept="image/*" capture="environment" style="display:none">
          </label>
          <label class="dk-btn" style="cursor:pointer">
            ${esc(tr('Impor Galeri'))}
            <input type="file" id="dk-input-galeri" accept="image/*" multiple style="display:none">
          </label>
        </div>
      </section>

      <section class="dk-card">
        <strong>${esc(tr('Sesi Pemindaian Aktif'))}</strong>
        ${dok
          ? `<div class="dk-between">
               <div>
                 <div style="font-weight:600">${esc(dok.judul)}</div>
                 <div class="dk-sub">${dok.halaman.length} ${esc(tr('halaman'))}${dok.sensitif ? ` · 🔒 ${esc(tr('Terenkripsi'))}` : ''}</div>
               </div>
               <button class="dk-btn sm pri" data-dk-tab="dokumen">${esc(tr('Buka Editor'))}</button>
             </div>
             <div class="dk-pages">
               ${dok.halaman.map((h, i) => `
                 <div class="dk-pg-thumb ${h.id === ui.halAktifId ? 'on' : ''}" data-dk-pilih-hal="${esc(h.id)}">
                   ${ui.thumbCache.get(h.id) ? `<img src="${ui.thumbCache.get(h.id)}" alt="Hal ${i + 1}">` : `<div style="width:80px;height:104px;background:var(--surface);border-radius:6px"></div>`}
                   <span>${i + 1}${h.kosong ? ' ⚠' : ''}</span>
                 </div>`).join('')}
             </div>`
          : `<div class="dk-empty">${esc(tr('Belum ada halaman dipindai. Ambil foto atau impor dari galeri untuk mulai.'))}</div>`}
        <hr style="border:0;border-top:1px solid var(--border);margin:2px 0">
        <div class="dk-row">
          <button class="dk-btn sm" data-dk="dok-baru">${esc(tr('+ Dokumen Baru'))}</button>
          <button class="dk-btn sm" data-dk-tab="arsip">${esc(tr('Lihat Semua Arsip'))}</button>
        </div>
      </section>
    </div>
  `;
}

/* ── TAB 2: EDITOR DOKUMEN, MULTI-HALAMAN, FILTER, TTD, WATERMARK, REDAKSI, OCR & EKSPOR ── */
function renderTabDokumen() {
  const dok = docAktif();
  if (!dok) {
    return `<div class="dk-card dk-empty">
      <p>${esc(tr('Pilih dokumen dari Arsip atau mulai scan dokumen baru.'))}</p>
      <div class="dk-row" style="justify-content:center">
        <button class="dk-btn pri" data-dk-tab="scan">${esc(tr('Mulai Scan'))}</button>
        <button class="dk-btn" data-dk-tab="arsip">${esc(tr('Buka Arsip'))}</button>
      </div>
    </div>`;
  }
  const h = halAktif();
  const halIdx = h ? dok.halaman.findIndex(x => x.id === h.id) : -1;
  const hasilUrl = h ? (ui.hasilCache.get(h.id) || ui.thumbCache.get(h.id) || '') : '';
  const folderOpsi = ui.folderCache.map(f => `<option value="${esc(f.id)}" ${f.id === dok.folderId ? 'selected' : ''}>${f.sensitif ? '🔒 ' : ''}${esc(f.nama)}</option>`).join('');

  return `
    <div class="dk-card">
      <div class="dk-form-2">
        <div class="dk-field">
          <label>${esc(tr('Nama Dokumen'))}</label>
          <input class="dk-in" id="dk-judul-aktif" value="${esc(dok.judul)}" placeholder="${esc(tr('Judul dokumen'))}">
        </div>
        <div class="dk-field">
          <label>${esc(tr('Folder'))}</label>
          <select class="dk-sel" id="dk-folder-aktif">${folderOpsi}</select>
        </div>
      </div>

      <div class="dk-pages">
        ${dok.halaman.map((pg, i) => `
          <div class="dk-pg-thumb ${pg.id === h?.id ? 'on' : ''}" data-dk-pilih-hal="${esc(pg.id)}">
            ${ui.thumbCache.get(pg.id) ? `<img src="${ui.thumbCache.get(pg.id)}" alt="Hal ${i + 1}">` : `<div style="width:80px;height:104px;background:var(--surface);border-radius:6px"></div>`}
            <span>#${i + 1}${pg.kosong ? ' ⚠' : ''}${pg.ocrTeks ? ' · T' : ''}</span>
          </div>`).join('')}
        <button class="dk-pg-thumb" data-dk-tab="scan" style="justify-content:center;color:var(--accent)">
          <span style="font-size:22px">+</span>
          <span>${esc(tr('Tambah'))}</span>
        </button>
      </div>
    </div>

    ${h ? `<div class="dk-grid2">
      <section class="dk-card">
        <div class="dk-between">
          <strong>${esc(tr('Halaman'))} ${halIdx + 1} / ${dok.halaman.length}</strong>
          <div class="dk-row">
            <button class="dk-btn sm" data-dk="hal-kiri" ${halIdx <= 0 ? 'disabled' : ''}>←</button>
            <button class="dk-btn sm" data-dk="hal-kanan" ${halIdx >= dok.halaman.length - 1 ? 'disabled' : ''}>→</button>
            <button class="dk-btn sm" data-dk="hal-putar">↻ 90°</button>
            <button class="dk-btn sm" data-dk="hal-duplikat">${esc(tr('Duplikat'))}</button>
            <button class="dk-btn sm" data-dk="hal-recrop">${esc(tr('Sudut'))}</button>
            <button class="dk-btn sm danger" data-dk="hal-hapus">${esc(tr('Hapus'))}</button>
          </div>
        </div>

        ${h.kosong ? `<div class="dk-alert warn">${esc(tr('Halaman ini terdeteksi hampir kosong — periksa sebelum ekspor PDF.'))}</div>` : ''}

        <div class="dk-preview-wrap ${ui.modeRedaksi ? 'redaksi-on' : ''}" id="dk-preview-wrap">
          ${hasilUrl
            ? (ui.modeRedaksi
              ? `<canvas id="dk-redaksi-canvas"></canvas>`
              : `<img src="${hasilUrl}" alt="${esc(dok.judul)}">`)
            : `<div class="dk-empty">${esc(tr('Pratinjau belum tersedia.'))}</div>`}
        </div>

        <div class="dk-row">
          ${DAFTAR_FILTER_DOKUMEN.map(f => `<button class="dk-chip ${h.filter === f.id ? 'on' : ''}" data-dk-filter="${f.id}">${esc(tr(f.label))}</button>`).join('')}
        </div>

        <div class="dk-row">
          <button class="dk-btn sm ${ui.modeRedaksi ? 'pri' : ''}" data-dk="toggle-redaksi">${ui.modeRedaksi ? esc(tr('Selesai Sensor')) : esc(tr('Sensor / Redaksi'))}</button>
          ${h.redaksi?.length ? `<button class="dk-btn sm" data-dk="hapus-redaksi">${esc(tr('Hapus Sensor ({n})', { n: h.redaksi.length }))}</button>` : ''}
          ${h.qrTerdeteksi ? `<button class="dk-btn sm" data-dk="buka-qr-halaman">${esc(tr('Buka QR di Halaman'))}</button>` : ''}
        </div>
        ${ui.modeRedaksi ? `<div class="dk-alert">${esc(tr('Seret kotak di atas gambar untuk menutup NIK/rekening secara permanen (burn-in ke piksel saat ekspor).'))}</div>` : ''}
      </section>

      <section class="dk-card">
        <strong>${esc(tr('Tanda Tangan & Watermark'))}</strong>
        <div class="dk-form-2">
          <div class="dk-field">
            <label>${esc(tr('Tempel Tanda Tangan'))}</label>
            <select class="dk-sel" id="dk-pilih-ttd">
              <option value="">— ${esc(tr('Tanpa Tanda Tangan'))} —</option>
              ${ui.ttdCache.map(t => `<option value="${esc(t.id)}" ${h.ttdId === t.id ? 'selected' : ''}>${esc(t.nama)}</option>`).join('')}
            </select>
          </div>
          <div class="dk-field">
            <label>${esc(tr('Posisi Tanda Tangan'))}</label>
            <div class="dk-row">
              <button class="dk-btn sm" data-dk-ttd-pos="0.26,0.84">${esc(tr('Kiri'))}</button>
              <button class="dk-btn sm" data-dk-ttd-pos="0.5,0.84">${esc(tr('Tengah'))}</button>
              <button class="dk-btn sm" data-dk-ttd-pos="0.74,0.84">${esc(tr('Kanan'))}</button>
            </div>
          </div>
        </div>

        <div class="dk-field">
          <label>${esc(tr('Watermark Keamanan'))}</label>
          <div class="dk-row" style="flex-wrap:nowrap">
            <input class="dk-in" id="dk-wm-teks" value="${esc(h.wm?.teks || ui.wmTeksDraft)}" placeholder="${esc(tr('Mis. Untuk verifikasi bank — 2026-12-16'))}">
            <button class="dk-btn sm ${h.wm?.aktif ? 'pri' : ''}" data-dk="wm-terapkan">${h.wm?.aktif ? esc(tr('Perbarui')) : esc(tr('Pasang'))}</button>
            ${h.wm?.aktif ? `<button class="dk-btn sm" data-dk="wm-hapus">✕</button>` : ''}
          </div>
          <div class="dk-row">
            <button class="dk-chip" data-dk="wm-preset-ktp">${esc(tr('Preset Verifikasi KTP'))}</button>
            <button class="dk-chip" data-dk="wm-preset-rahasia">${esc(tr('Preset Rahasia'))}</button>
          </div>
        </div>

        <hr style="border:0;border-top:1px solid var(--border);margin:2px 0">
        <div class="dk-between">
          <strong>${esc(tr('OCR Offline (Teks → Catatan)'))}</strong>
          <div class="dk-row">
            <button class="dk-btn sm pri" data-dk="ocr-halaman" ${ui.ocrProgres >= 0 ? 'disabled' : ''}>${esc(tr('Baca Halaman Ini'))}</button>
            <button class="dk-btn sm" data-dk="ocr-semua" ${ui.ocrProgres >= 0 ? 'disabled' : ''}>${esc(tr('OCR Semua'))}</button>
          </div>
        </div>
        ${ui.ocrProgres >= 0 ? `<div>
          <div class="dk-prog"><div class="dk-prog-fill" style="width:${ui.ocrProgres}%"></div></div>
          <div class="dk-sub">${esc(ui.ocrStatus)} (${ui.ocrProgres}%)</div>
        </div>` : ''}
        <textarea class="dk-ta" id="dk-ocr-teks" placeholder="${esc(tr('Teks hasil OCR akan muncul di sini — bisa diedit & disalin.'))}">${esc(h.ocrTeks || '')}</textarea>
        <div class="dk-row">
          <button class="dk-btn sm" data-dk="ocr-salin">${esc(tr('Salin Teks'))}</button>
          <button class="dk-btn sm" data-dk="ocr-namai">${esc(tr('Nama Otomatis'))}</button>
          <button class="dk-btn sm" data-dk="kirim-notes">${esc(tr('Simpan ke Notes'))}</button>
          <button class="dk-btn sm" data-dk="kirim-dompet">${esc(tr('Kirim Struk ke Dompet'))}</button>
          <button class="dk-btn sm" data-dk="tanya-maou">${esc(tr('Tanya Maou'))}</button>
        </div>
      </section>
    </div>` : ''}

    <section class="dk-card">
      <strong>${esc(tr('Ekspor PDF / Gambar'))}</strong>
      <div class="dk-form-2">
        <div class="dk-field"><label>${esc(tr('Ukuran Kertas'))}</label>
          <select class="dk-sel" id="dk-exp-kertas">
            ${Object.entries(UKURAN_KERTAS_PT).map(([id, v]) => `<option value="${id}" ${ui.eksporOpsi.kertas === id ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}
          </select>
        </div>
        <div class="dk-field"><label>${esc(tr('Target Ukuran File'))}</label>
          <select class="dk-sel" id="dk-exp-target">
            <option value="asli" ${ui.eksporOpsi.targetUkuran === 'asli' ? 'selected' : ''}>${esc(tr('Kualitas Terbaik (Asli)'))}</option>
            <option value="200kb" ${ui.eksporOpsi.targetUkuran === '200kb' ? 'selected' : ''}>≤ 200 KB</option>
            <option value="500kb" ${ui.eksporOpsi.targetUkuran === '500kb' ? 'selected' : ''}>≤ 500 KB</option>
            <option value="1mb" ${ui.eksporOpsi.targetUkuran === '1mb' ? 'selected' : ''}>≤ 1 MB</option>
            <option value="2mb" ${ui.eksporOpsi.targetUkuran === '2mb' ? 'selected' : ''}>≤ 2 MB</option>
          </select>
        </div>
      </div>
      <div class="dk-row">
        <label style="font-size:12.5px;display:flex;align-items:center;gap:6px"><input type="checkbox" id="dk-exp-search" ${ui.eksporOpsi.searchable ? 'checked' : ''}> ${esc(tr('Searchable PDF (lapis teks OCR)'))}</label>
        <label style="font-size:12.5px;display:flex;align-items:center;gap:6px"><input type="checkbox" id="dk-exp-nomor" ${ui.eksporOpsi.nomorHalaman ? 'checked' : ''}> ${esc(tr('Nomor halaman'))}</label>
      </div>
      <div class="dk-row">
        <button class="dk-btn pri" data-dk="ekspor-pdf">${esc(tr('Ekspor PDF'))}</button>
        ${dok.halaman.length >= 2 ? `<button class="dk-btn" data-dk="ekspor-ktp-a4">${esc(tr('KTP 2-in-1 (1 Lembar A4)'))}</button>` : ''}
        <button class="dk-btn" data-dk="ekspor-jpg">${esc(tr('Unduh Halaman JPG'))}</button>
        ${dok.halaman.length >= 2 && halIdx > 0 ? `<button class="dk-btn" data-dk="pisah-dok">${esc(tr('Pisah Mulai Hal {n}', { n: halIdx + 1 }))}</button>` : ''}
      </div>
    </section>
  `;
}

/* ── TAB 3: ARSIP & FOLDER ── */
function renderTabArsip() {
  const terkunci = brankasDokumenTerkunci();
  return `
    <div class="dk-card">
      <div class="dk-between">
        <input class="dk-in" id="dk-cari" value="${esc(ui.cari)}" placeholder="${esc(tr('Cari judul atau teks OCR dokumen...'))}" style="max-width:360px">
        <div class="dk-row">
          <button class="dk-btn sm pri" data-dk="dok-baru">${esc(tr('+ Dokumen'))}</button>
          <button class="dk-btn sm" data-dk="folder-toggle">${esc(tr('+ Folder'))}</button>
        </div>
      </div>

      ${ui.formFolder ? `<div class="dk-row" style="background:var(--sunken);padding:10px;border-radius:10px;border:1px solid var(--border)">
        <input class="dk-in" id="dk-folder-nama-baru" placeholder="${esc(tr('Nama folder baru'))}" style="max-width:240px">
        <label style="font-size:12px;display:flex;align-items:center;gap:5px"><input type="checkbox" id="dk-folder-sensitif-baru"> 🔒 ${esc(tr('Sensitif (AES-GCM)'))}</label>
        <button class="dk-btn sm pri" data-dk="folder-simpan">${esc(tr('Simpan'))}</button>
        <button class="dk-btn sm" data-dk="folder-toggle">${esc(tr('Batal'))}</button>
      </div>` : ''}

      <div class="dk-row">
        <button class="dk-chip ${ui.folderFilter === 'semua' ? 'on' : ''}" data-dk-fld="semua">${esc(tr('Semua'))}</button>
        ${ui.folderCache.map(f => `<button class="dk-chip ${ui.folderFilter === f.id ? 'on' : ''}" data-dk-fld="${esc(f.id)}">${f.sensitif ? '🔒 ' : ''}${esc(f.nama)}</button>`).join('')}
      </div>

      ${terkunci ? `<div class="dk-alert warn">${esc(tr('Brankas AES-GCM terkunci — dokumen sensitif (KTP/Ijazah) disembunyikan. Buka di tab Tanda Tangan & Brankas.'))}</div>` : ''}
    </div>

    ${ui.docsCache.length >= 2 ? `<div class="dk-card">
      <div class="dk-row">
        <span style="font-size:12.5px;color:var(--muted)">${esc(tr('Gabung dokumen lain ke dokumen aktif:'))}</span>
        <select class="dk-sel" id="dk-gabung-sel" style="max-width:260px">
          <option value="">— ${esc(tr('Pilih dokumen'))} —</option>
          ${ui.docsCache.filter(d => d.id !== ui.dokAktifId).map(d => `<option value="${esc(d.id)}">${esc(d.judul)} (${d.halaman.length})</option>`).join('')}
        </select>
        <button class="dk-btn sm" data-dk="gabung-dok">${esc(tr('Gabungkan'))}</button>
      </div>
    </div>` : ''}

    ${ui.docsCache.length
      ? `<div class="dk-archive-grid">
          ${ui.docsCache.map(d => {
            const h0 = d.halaman?.[0];
            const url = h0 ? ui.thumbCache.get(h0.id) : '';
            const fld = ui.folderCache.find(f => f.id === d.folderId);
            return `<article class="dk-doc-card">
              <div class="dk-doc-cover" data-dk-buka-dok="${esc(d.id)}">
                ${url ? `<img src="${url}" alt="${esc(d.judul)}">` : `<span class="dk-sub">${esc(tr('Kosong'))}</span>`}
              </div>
              <div class="dk-doc-body">
                <div class="dk-doc-name" title="${esc(d.judul)}">${esc(d.judul)}</div>
                <div class="dk-row" style="gap:4px">
                  <span class="dk-badge">${d.halaman.length} ${esc(tr('hal'))}</span>
                  ${fld ? `<span class="dk-badge ${fld.sensitif ? 'lock' : ''}">${fld.sensitif ? '🔒 ' : ''}${esc(fld.nama)}</span>` : ''}
                </div>
                <div class="dk-row">
                  <button class="dk-btn sm pri" data-dk-buka-dok="${esc(d.id)}">${esc(tr('Buka'))}</button>
                  <button class="dk-btn sm danger" data-dk-hapus-dok="${esc(d.id)}">${esc(tr('Hapus'))}</button>
                </div>
              </div>
            </article>`;
          }).join('')}
        </div>`
      : `<div class="dk-card dk-empty">${esc(tr('Belum ada dokumen yang tersimpan di folder ini.'))}</div>`}
  `;
}

/* ── TAB 4: TANDA TANGAN & BRANKAS AES-GCM 256-BIT ── */
function renderTabTtd() {
  const aktif = brankasDokumenAktif();
  const terkunci = brankasDokumenTerkunci();
  return `
    <div class="dk-grid2">
      <section class="dk-card">
        <strong>${esc(tr('Buat Tanda Tangan Baru'))}</strong>
        <p class="dk-sub">${esc(tr('Gambar langsung di kanvas putih atau unggah foto tanda tangan di kertas (latar putih dihapus otomatis menjadi transparan).'))}</p>
        <input class="dk-in" id="dk-ttd-nama" placeholder="${esc(tr('Nama tanda tangan (mis. TTD Utama)'))}" value="">
        <canvas class="dk-sig-pad" id="dk-sig-pad" width="520" height="170"></canvas>
        <div class="dk-row">
          <button class="dk-btn pri sm" data-dk="ttd-simpan" ${terkunci ? 'disabled' : ''}>${esc(tr('Simpan Tanda Tangan'))}</button>
          <button class="dk-btn sm" data-dk="ttd-bersih">${esc(tr('Bersihkan'))}</button>
          <label class="dk-btn sm" style="cursor:pointer">
            ${esc(tr('Foto Kertas → Transparan'))}
            <input type="file" id="dk-input-ttd" accept="image/*" style="display:none">
          </label>
        </div>

        <hr style="border:0;border-top:1px solid var(--border);margin:4px 0">
        <strong>${esc(tr('Library Tanda Tangan'))} (${terkunci ? '🔒' : ui.ttdCache.length})</strong>
        ${terkunci
          ? `<div class="dk-alert warn">${esc(tr('Terkunci oleh brankas AES-GCM.'))}</div>`
          : (ui.ttdCache.length
            ? `<div class="dk-sig-grid">
                ${ui.ttdCache.map(t => `<div class="dk-sig-item">
                  <img src="${t.dataUrl}" alt="${esc(t.nama)}">
                  <div style="font-size:12px;font-weight:500">${esc(t.nama)}</div>
                  <button class="dk-btn sm danger" data-dk-hapus-ttd="${esc(t.id)}">${esc(tr('Hapus'))}</button>
                </div>`).join('')}
              </div>`
            : `<div class="dk-sub">${esc(tr('Belum ada tanda tangan tersimpan.'))}</div>`)}
      </section>

      <section class="dk-card">
        <strong>${esc(tr('Brankas Dokumen Sensitif (AES-GCM 256-bit)'))}</strong>
        <p class="dk-sub">${esc(tr('Melindungi folder sensitif (KTP, Ijazah, Kontrak) dan library tanda tangan. Saat terkunci, data sensitif dihapus dari memori & disembunyikan dari Asisten Maou.'))}</p>
        ${!aktif
          ? `<div class="dk-row">
               <input class="dk-in" type="password" id="dk-sandi-baru" placeholder="${esc(tr('Buat frasa sandi (min. 6 karakter)'))}">
               <button class="dk-btn pri" data-dk="brankas-aktifkan">${esc(tr('Aktifkan Brankas'))}</button>
             </div>`
          : (terkunci
            ? `<div class="dk-alert warn">${esc(tr('Brankas sedang TERKUNCI.'))}</div>
               <div class="dk-row">
                 <input class="dk-in" type="password" id="dk-sandi-buka" placeholder="${esc(tr('Masukkan frasa sandi'))}">
                 <button class="dk-btn pri" data-dk="brankas-buka">${esc(tr('Buka'))}</button>
               </div>`
            : `<div class="dk-alert ok">${esc(tr('Brankas TERBUKA — folder sensitif & tanda tangan dapat diakses.'))}</div>
               <div class="dk-row">
                 <button class="dk-btn" data-dk="brankas-kunci">${esc(tr('Kunci Sekarang'))}</button>
                 <button class="dk-btn danger" data-dk="brankas-matikan-toggle">${esc(tr('Matikan Brankas'))}</button>
               </div>
               ${ui.formMatikanBrankas ? `<div class="dk-row">
                 <input class="dk-in" type="password" id="dk-sandi-matikan" placeholder="${esc(tr('Konfirmasi frasa sandi'))}">
                 <button class="dk-btn danger sm" data-dk="brankas-matikan-ok">${esc(tr('Konfirmasi'))}</button>
               </div>` : ''}`)}

        <hr style="border:0;border-top:1px solid var(--border);margin:4px 0">
        <strong>${esc(tr('Filter Bawaan Pemindai'))}</strong>
        <select class="dk-sel" id="dk-pref-filter">
          ${DAFTAR_FILTER_DOKUMEN.map(f => `<option value="${f.id}" ${ui.prefCache.filterDefault === f.id ? 'selected' : ''}>${esc(tr(f.label))}</option>`).join('')}
        </select>
      </section>
    </div>
  `;
}

function bangunIsiDokumen() {
  const tabs = [
    ['scan', tr('Scan')],
    ['dokumen', tr('Dokumen')],
    ['arsip', tr('Arsip')],
    ['ttd', tr('TTD & Brankas')],
  ];
  return `
    <div class="dk-wrap">
      <header class="dk-head">
        <div>
          <h1 class="dk-title">${esc(tr('Document Scanner'))}</h1>
          <p class="dk-sub">${esc(tr('Pindai, luruskan perspektif, OCR offline & ekspor PDF rapi langsung di perangkat.'))}</p>
        </div>
        <div class="dk-row">
          <span class="dk-badge mono">${brankasDokumenTerkunci() ? '🔒 ' + esc(tr('Terkunci')) : `${ui.docsCache.length} ${esc(tr('Dokumen'))}`}</span>
        </div>
      </header>

      <nav class="dk-tabs" role="tablist">
        ${tabs.map(([id, lb]) => `<button class="dk-tab ${ui.tab === id ? 'on' : ''}" role="tab" aria-selected="${ui.tab === id}" data-dk-tab="${id}">${esc(lb)}</button>`).join('')}
      </nav>

      ${ui.tab === 'scan' ? renderTabScan() : (ui.tab === 'dokumen' ? renderTabDokumen() : (ui.tab === 'arsip' ? renderTabArsip() : renderTabTtd()))}
    </div>
  `;
}

function gambarUlang() {
  const root = document.getElementById('dk-root');
  if (!root) return;
  root.innerHTML = bangunIsiDokumen();

  if (ui.tab === 'scan' && ui.kameraAktif && !ui.cropDraft && kontrolerKamera?.sedangAktif()) {
    const vid = root.querySelector('#dk-video');
    if (vid) kontrolerKamera.pasangVideo(vid);
  }
  if (ui.tab === 'scan' && ui.cropDraft) {
    setTimeout(pasangKanvasCrop, 0);
  }
  if (ui.tab === 'dokumen' && ui.modeRedaksi) {
    setTimeout(pasangKanvasRedaksi, 0);
  }
  if (ui.tab === 'ttd') {
    setTimeout(pasangPadTtd, 0);
  }
}

/* ── Kanvas Crop 4 Sudut Interaktif + Loupe / Kaca Pembesar ── */
async function pasangKanvasCrop() {
  const canvas = document.getElementById('dk-crop-canvas');
  const loupe = document.getElementById('dk-loupe-canvas');
  const stage = document.getElementById('dk-crop-stage');
  if (!canvas || !ui.cropDraft) return;
  const img = await muatGambarKeEl(ui.cropDraft.dataUrl);
  const stageW = Math.max(260, stage?.clientWidth || 520);
  const sk = Math.min(stageW / img.width, 480 / img.height);
  canvas.width = Math.max(180, Math.round(img.width * sk));
  canvas.height = Math.max(180, Math.round(img.height * sk));
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  let dragIdx = -1;

  const gambar = (pointerPt = null) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const pts = ui.cropDraft.sudut.map(p => ({ x: p.x * canvas.width, y: p.y * canvas.height }));
    ctx.save();
    ctx.strokeStyle = '#86efac';
    ctx.lineWidth = 2.5;
    ctx.fillStyle = 'rgba(134, 239, 172, 0.16)';
    ctx.beginPath();
    pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    pts.forEach((p, i) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, dragIdx === i ? 14 : 11, 0, Math.PI * 2);
      ctx.fillStyle = dragIdx === i ? '#86efac' : '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.stroke();
    });
    ctx.restore();

    if (loupe && pointerPt && dragIdx >= 0) {
      const lctx = loupe.getContext('2d');
      const zoom = 2.4;
      const sx = pointerPt.x * img.width;
      const sy = pointerPt.y * img.height;
      const half = loupe.width / (2 * zoom);
      lctx.clearRect(0, 0, loupe.width, loupe.height);
      lctx.save();
      lctx.beginPath();
      lctx.arc(loupe.width / 2, loupe.height / 2, loupe.width / 2, 0, Math.PI * 2);
      lctx.clip();
      lctx.fillStyle = '#000';
      lctx.fillRect(0, 0, loupe.width, loupe.height);
      lctx.drawImage(img, sx - half, sy - half, half * 2, half * 2, 0, 0, loupe.width, loupe.height);
      lctx.strokeStyle = '#86efac';
      lctx.lineWidth = 1.5;
      lctx.beginPath();
      lctx.moveTo(loupe.width / 2 - 12, loupe.height / 2);
      lctx.lineTo(loupe.width / 2 + 12, loupe.height / 2);
      lctx.moveTo(loupe.width / 2, loupe.height / 2 - 12);
      lctx.lineTo(loupe.width / 2, loupe.height / 2 + 12);
      lctx.stroke();
      lctx.restore();

      const cRect = canvas.getBoundingClientRect();
      const sRect = stage.getBoundingClientRect();
      const px = cRect.left - sRect.left + pointerPt.x * cRect.width;
      const py = cRect.top - sRect.top + pointerPt.y * cRect.height;
      loupe.style.left = `${Math.max(8, Math.min(sRect.width - 120, px - 56))}px`;
      loupe.style.top = `${Math.max(8, py - 134)}px`;
      loupe.classList.add('on');
    } else if (loupe) {
      loupe.classList.remove('on');
    }
  };

  const posPointer = ev => {
    const r = canvas.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)),
      y: Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height)),
    };
  };

  canvas.onpointerdown = ev => {
    const p = posPointer(ev);
    let best = -1, bestD = 0.085;
    ui.cropDraft.sudut.forEach((s, i) => {
      const d = Math.hypot(s.x - p.x, s.y - p.y);
      if (d < bestD) { bestD = d; best = i; }
    });
    if (best >= 0) {
      dragIdx = best;
      canvas.setPointerCapture?.(ev.pointerId);
      gambar(p);
    }
  };
  canvas.onpointermove = ev => {
    if (dragIdx < 0) return;
    const p = posPointer(ev);
    ui.cropDraft.sudut[dragIdx] = p;
    gambar(p);
  };
  canvas.onpointerup = () => {
    if (dragIdx >= 0) ui.cropDraft.sudut = urutkanSudut(ui.cropDraft.sudut);
    dragIdx = -1;
    gambar(null);
  };
  canvas.onpointercancel = canvas.onpointerup;
  gambar(null);
}

/* ── Kanvas Redaksi Burn-In (Tutup Area Sensitif) ── */
async function pasangKanvasRedaksi() {
  const canvas = document.getElementById('dk-redaksi-canvas');
  const h = halAktif();
  const d = docAktif();
  if (!canvas || !h || !d) return;
  const url = ui.hasilCache.get(h.id) || ui.thumbCache.get(h.id);
  if (!url) return;
  const img = await muatGambarKeEl(url);
  const sk = Math.min(1, 560 / Math.max(img.width, img.height));
  canvas.width = Math.round(img.width * sk);
  canvas.height = Math.round(img.height * sk);
  const ctx = canvas.getContext('2d');
  let start = null;
  let aktifKotak = null;

  const draw = () => {
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    if (aktifKotak) {
      ctx.fillStyle = 'rgba(17,17,17,0.75)';
      ctx.fillRect(aktifKotak.x * canvas.width, aktifKotak.y * canvas.height, aktifKotak.w * canvas.width, aktifKotak.h * canvas.height);
    }
  };
  draw();
  const pt = ev => {
    const r = canvas.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height)) };
  };
  canvas.onpointerdown = ev => { start = pt(ev); canvas.setPointerCapture?.(ev.pointerId); };
  canvas.onpointermove = ev => {
    if (!start) return;
    const p = pt(ev);
    aktifKotak = { x: Math.min(start.x, p.x), y: Math.min(start.y, p.y), w: Math.abs(p.x - start.x), h: Math.abs(p.y - start.y) };
    draw();
  };
  canvas.onpointerup = async () => {
    if (aktifKotak && aktifKotak.w > 0.02 && aktifKotak.h > 0.015) {
      h.redaksi = [...(h.redaksi || []), aktifKotak];
      await renderUlangHalaman(d, h);
      toast(tr('Area disensor permanen!'));
    }
    start = null; aktifKotak = null;
    gambarUlang();
  };
}

/* ── Pad Tanda Tangan ── */
let padTtdState = { adaGoresan: false };
function pasangPadTtd() {
  const pad = document.getElementById('dk-sig-pad');
  if (!pad) return;
  const ctx = pad.getContext('2d');
  if (!ctx) return;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#0f172a';
  padTtdState.adaGoresan = false;
  let menggambar = false;
  const pos = ev => {
    const r = pad.getBoundingClientRect();
    return { x: ((ev.clientX - r.left) / r.width) * pad.width, y: ((ev.clientY - r.top) / r.height) * pad.height };
  };
  pad.onpointerdown = ev => {
    menggambar = true;
    padTtdState.adaGoresan = true;
    const p = pos(ev);
    ctx.beginPath(); ctx.moveTo(p.x, p.y);
    pad.setPointerCapture?.(ev.pointerId);
  };
  pad.onpointermove = ev => {
    if (!menggambar) return;
    const p = pos(ev);
    ctx.lineTo(p.x, p.y); ctx.stroke();
  };
  pad.onpointerup = () => { menggambar = false; };
  pad.onpointercancel = pad.onpointerup;
}

/* ── Render ulang satu halaman dari foto asli tersimpan ── */
async function renderUlangHalaman(d, h) {
  const media = await ambilMediaHalaman(h.id);
  if (!media?.asliDataUrl) return;
  const ttd = ui.ttdCache.find(t => t.id === h.ttdId);
  const res = await prosesHalamanPenuh(media.asliDataUrl, h, { ttdDataUrl: ttd?.dataUrl || '' });
  await ubahHalamanDokumen(d.id, h.id, { w: res.w, h: res.h, kosong: res.kosong }, {
    asliDataUrl: media.asliDataUrl,
    hasilDataUrl: res.hasilDataUrl,
    thumbDataUrl: res.thumbDataUrl,
  });
  ui.hasilCache.set(h.id, res.hasilDataUrl);
  ui.thumbCache.set(h.id, res.thumbDataUrl);
}

/* ── Terima foto baru & buka editor crop 4 sudut ── */
async function terimaGambarBaru(sumber, deteksiSudut = null) {
  try {
    const img = await muatGambarKeEl(sumber);
    const { dataUrl, w, h, canvas } = konversiImgKeDataUrl(img, 1920, 0.9);
    let sudut = deteksiSudut;
    if (!sudut) {
      const sk = Math.min(1, 240 / Math.max(w, h));
      const tmp = document.createElement('canvas');
      tmp.width = Math.max(24, Math.round(w * sk));
      tmp.height = Math.max(24, Math.round(h * sk));
      tmp.getContext('2d').drawImage(canvas, 0, 0, tmp.width, tmp.height);
      const id = tmp.getContext('2d').getImageData(0, 0, tmp.width, tmp.height);
      sudut = deteksiBatasDokumen(id.data, tmp.width, tmp.height).sudut;
    }
    const qrTerdeteksi = await cekQrPadaKanvas(canvas);
    hentikanKameraDokumen();
    ui.cropDraft = {
      dataUrl, w, h,
      sudut: urutkanSudut(sudut),
      filter: ui.prefCache.filterDefault || 'magic',
      qrTerdeteksi,
    };
    ui.tab = 'scan';
    gambarUlang();
  } catch (e) {
    toast(e?.message || tr('Gagal membaca berkas gambar.'));
  }
}

/* ── Jalankan OCR Offline (re-use Tesseract bundled Hara!) ── */
async function jalankanOcrHalaman(d, h) {
  const media = await ambilMediaHalaman(h.id);
  const url = media?.hasilDataUrl || media?.asliDataUrl;
  if (!url) throw new Error('Gambar halaman tidak ditemukan.');
  ui.ocrProgres = 5;
  ui.ocrStatus = tr('Memuat mesin OCR offline...');
  gambarUlang();
  const [{ kenali, kanvasOcr }, { rapikanHasilOcrPro }, { teksDariItem }] = await Promise.all([
    import('../notes/ocr/mesin.js?v=20261216024527'),
    import('../notes/ocr/praolah-pro.js?v=20261216024527'),
    import('../notes/ocr/ocr-teks.js?v=20261216024527'),
  ]);
  const img = await muatGambarKeEl(url);
  const k = kanvasOcr(img, img.naturalWidth || img.width, img.naturalHeight || img.height, { pro: true });
  ui.ocrStatus = tr('Membaca teks...');
  gambarUlang();
  const items = await kenali(k, p => {
    ui.ocrProgres = Math.max(10, Math.min(98, Math.round(p * 100)));
    const bar = document.querySelector('.dk-prog-fill');
    if (bar) bar.style.width = `${ui.ocrProgres}%`;
  });
  const teksMentah = teksDariItem(items);
  const teksRapi = rapikanHasilOcrPro(teksMentah).trim();
  await ubahHalamanDokumen(d.id, h.id, { ocrTeks: teksRapi, ocrItems: items });
  return teksRapi;
}

/* ── Ekspor PDF (standar atau target ukuran) ── */
async function eksporDokumenPdf(d) {
  if (!d?.halaman?.length) return toast(tr('Belum ada halaman untuk diekspor.'));
  toast(tr('Menyusun PDF...'));
  const opsi = { ...ui.eksporOpsi, judul: d.judul };
  const res = await eksporPdfTargetUkuran(async (skala, kualitas) => {
    const out = [];
    for (const h of d.halaman) {
      const media = await ambilMediaHalaman(h.id);
      if (!media?.asliDataUrl) continue;
      const ttd = ui.ttdCache.find(t => t.id === h.ttdId);
      const rendered = await prosesHalamanPenuh(media.asliDataUrl, h, {
        skalaEkspor: skala,
        kualitasJpeg: kualitas,
        ttdDataUrl: ttd?.dataUrl || '',
      });
      out.push({
        pxW: rendered.w,
        pxH: rendered.h,
        jpeg: await dataUrlKeJpegBytes(rendered.hasilDataUrl),
        ocrItems: h.ocrItems || [],
      });
    }
    return out;
  }, opsi);
  const namaAman = `${(d.judul || 'dokumen').replace(/[^\w-]+/g, '_').slice(0, 48)}.pdf`;
  await simpanBerkasPerangkat(namaAman, res.bytes, 'application/pdf');
  const infoTeks = res.totalKataTeks ? ` · Searchable (${res.totalKataTeks})` : '';
  toast(`${tr('PDF diunduh')} (${formatBytes(res.ukuran)}${infoTeks})`);
}

async function eksporKtp2In1(d) {
  if ((d?.halaman?.length || 0) < 2) return toast(tr('Pindai sisi depan dan belakang KTP terlebih dahulu.'));
  const m1 = await ambilMediaHalaman(d.halaman[0].id);
  const m2 = await ambilMediaHalaman(d.halaman[1].id);
  const img1 = await muatGambarKeEl(m1.hasilDataUrl);
  const img2 = await muatGambarKeEl(m2.hasilDataUrl);
  const cA4 = susunKtpA4Kanvas(img1, img2);
  const jpeg = await dataUrlKeJpegBytes(cA4.toDataURL('image/jpeg', 0.88));
  const pdf = tulisPdfDokumen([{ pxW: cA4.width, pxH: cA4.height, jpeg }], { kertas: 'a4', marginPt: 0, judul: d.judul, nomorHalaman: false, searchable: false });
  await simpanBerkasPerangkat(`${(d.judul || 'ktp').replace(/[^\w-]+/g, '_')}-a4.pdf`, pdf.bytes, 'application/pdf');
  toast(`${tr('PDF KTP 2-in-1 diunduh')} (${formatBytes(pdf.ukuran)})`);
}

async function jalankanKamera() {
  ui.galatKamera = '';
  const vid = document.getElementById('dk-video');
  if (!vid) return;
  kontrolerKamera = buatKontrolerKameraDokumen({
    videoEl: vid,
    autoShutter: ui.autoShutter,
    onDeteksi: ({ deteksi, kualitas, stabilitas }) => {
      ui.deteksiLive = deteksi;
      ui.kualitasLive = kualitas;
      ui.autoProgres = stabilitas?.progres || 0;
      const hud = document.getElementById('dk-hud-msg');
      if (hud) {
        hud.textContent = deteksi.terdeteksi
          ? (kualitas.pesan ? tr(kualitas.pesan) : tr('Dokumen terdeteksi'))
          : (kualitas.pesan ? tr(kualitas.pesan) : tr('Arahkan kamera ke dokumen'));
        hud.className = `dk-hud-pill ${kualitas.status === 'blur' || kualitas.status === 'gelap' ? 'warn' : (deteksi.terdeteksi ? 'ok' : '')}`;
      }
      const poly = document.querySelector('#dk-root .dk-cam-overlay polygon');
      if (poly) {
        poly.setAttribute('points', deteksi.sudut.map(p => `${(p.x * 100).toFixed(2)},${(p.y * 100).toFixed(2)}`).join(' '));
        poly.setAttribute('stroke', deteksi.terdeteksi ? '#86efac' : '#f3f4f6');
      }
    },
    onAutoJepret: deteksi => {
      const snap = kontrolerKamera?.jepretFrame();
      if (snap) terimaGambarBaru(snap.dataUrl, deteksi.sudut);
    },
  });
  try {
    await kontrolerKamera.mulai();
    ui.kameraAktif = true;
    gambarUlang();
  } catch (e) {
    ui.galatKamera = e?.message || tr('Izin kamera ditolak atau kamera tidak tersedia.');
    ui.kameraAktif = false;
    gambarUlang();
  }
}

export function hentikanKameraDokumen() {
  kontrolerKamera?.hentikan?.();
  ui.kameraAktif = false;
  ui.torch = false;
}

export function bukaDokumenLangsung({ tab = 'scan', id } = {}) {
  if (id) { ui.dokAktifId = id; ui.halAktifId = ''; ui.folderFilter = 'semua'; ui.cari = ''; }
  ui.tab = tab;
  segarkanCache().catch(() => gambarUlang());
}

/* Kontrak router.js Hara: wajib mengembalikan string HTML! */
export function renderDokumen() {
  pastikanHidratasi();
  return `<div class="dk-root" id="dk-root">${bangunIsiDokumen()}</div>`;
}

export function tanganiKembaliDokumen() {
  if (ui.cropDraft) { ui.cropDraft = null; gambarUlang(); return true; }
  if (ui.modeRedaksi) { ui.modeRedaksi = false; gambarUlang(); return true; }
  if (kontrolerKamera?.sedangAktif()) { hentikanKameraDokumen(); gambarUlang(); return true; }
  return false;
}

export function ambilKonteksDokumen() {
  return {
    layar: 'dokumen',
    tab: ui.tab,
    ...ambilRingkasanAmanDokumen(),
  };
}

export function pasangEventDokumen() {
  if (terpasang) return;
  terpasang = true;

  document.addEventListener('click', async e => {
    const root = document.getElementById('dk-root');
    if (!root || !root.contains(e.target)) return;
    const t = e.target;

    const btnTab = t.closest('[data-dk-tab]');
    if (btnTab) {
      ui.tab = btnTab.dataset.dkTab;
      if (ui.tab !== 'scan') hentikanKameraDokumen();
      gambarUlang();
      return;
    }

    const btnMode = t.closest('[data-dk-mode]');
    if (btnMode) { ui.modeScan = btnMode.dataset.dkMode; gambarUlang(); return; }

    const btnCF = t.closest('[data-dk-crop-filter]');
    if (btnCF && ui.cropDraft) { ui.cropDraft.filter = btnCF.dataset.dkCropFilter; gambarUlang(); return; }

    const btnPilihHal = t.closest('[data-dk-pilih-hal]');
    if (btnPilihHal) {
      ui.halAktifId = btnPilihHal.dataset.dkPilihHal;
      ui.modeRedaksi = false;
      const dok = docAktif();
      const h = dok?.halaman.find(x => x.id === ui.halAktifId);
      if (h && !ui.hasilCache.has(h.id)) {
        const m = await ambilMediaHalaman(h.id);
        if (m?.hasilDataUrl) ui.hasilCache.set(h.id, m.hasilDataUrl);
        if (m?.thumbDataUrl) ui.thumbCache.set(h.id, m.thumbDataUrl);
      }
      gambarUlang();
      return;
    }

    const btnFilter = t.closest('[data-dk-filter]');
    if (btnFilter) {
      const d = docAktif(), h = halAktif();
      if (!d || !h) return;
      h.filter = btnFilter.dataset.dkFilter;
      toast(tr('Menerapkan filter...'));
      await renderUlangHalaman(d, h);
      gambarUlang();
      return;
    }

    const btnTtdPos = t.closest('[data-dk-ttd-pos]');
    if (btnTtdPos) {
      const d = docAktif(), h = halAktif();
      if (!d || !h) return;
      const [px, py] = btnTtdPos.dataset.dkTtdPos.split(',').map(Number);
      h.ttdPos = { ...(h.ttdPos || {}), x: px, y: py };
      await renderUlangHalaman(d, h);
      gambarUlang();
      return;
    }

    const btnFld = t.closest('[data-dk-fld]');
    if (btnFld) { ui.folderFilter = btnFld.dataset.dkFld; await segarkanCache(); return; }

    const btnBukaDok = t.closest('[data-dk-buka-dok]');
    if (btnBukaDok) {
      ui.dokAktifId = btnBukaDok.dataset.dkBukaDok;
      ui.halAktifId = '';
      ui.tab = 'dokumen';
      await segarkanCache();
      return;
    }

    const btnHapusDok = t.closest('[data-dk-hapus-dok]');
    if (btnHapusDok) {
      await hapusDokumen(btnHapusDok.dataset.dkHapusDok);
      if (ui.dokAktifId === btnHapusDok.dataset.dkHapusDok) { ui.dokAktifId = ''; ui.halAktifId = ''; }
      toast(tr('Dokumen dihapus'));
      await segarkanCache();
      return;
    }

    const btnHapusTtd = t.closest('[data-dk-hapus-ttd]');
    if (btnHapusTtd) {
      await hapusTandaTangan(btnHapusTtd.dataset.dkHapusTtd);
      toast(tr('Tanda tangan dihapus'));
      await segarkanCache();
      return;
    }

    const actBtn = t.closest('[data-dk]');
    if (!actBtn) return;
    const act = actBtn.dataset.dk;
    const d = docAktif();
    const h = halAktif();

    try {
      switch (act) {
        case 'cam-mulai':
          ui.kameraAktif = true;
          gambarUlang();
          await jalankanKamera();
          break;
        case 'cam-henti':
          hentikanKameraDokumen();
          gambarUlang();
          break;
        case 'cam-torch':
          ui.torch = await kontrolerKamera?.toggleTorch?.();
          gambarUlang();
          break;
        case 'cam-balik':
          await kontrolerKamera?.balikKamera?.();
          break;
        case 'cam-jepret': {
          const snap = kontrolerKamera?.jepretFrame();
          if (snap) await terimaGambarBaru(snap.dataUrl, ui.deteksiLive.terdeteksi ? ui.deteksiLive.sudut : null);
          break;
        }
        case 'crop-auto': {
          const img = await muatGambarKeEl(ui.cropDraft.dataUrl);
          const c = document.createElement('canvas');
          const sk = Math.min(1, 240 / Math.max(img.width, img.height));
          c.width = Math.max(24, Math.round(img.width * sk));
          c.height = Math.max(24, Math.round(img.height * sk));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          const det = deteksiBatasDokumen(c.getContext('2d').getImageData(0, 0, c.width, c.height).data, c.width, c.height);
          ui.cropDraft.sudut = det.sudut;
          toast(det.terdeteksi ? tr('Tepi dokumen terdeteksi.') : tr('Tepi belum jelas — sesuaikan manual.'));
          gambarUlang();
          break;
        }
        case 'crop-penuh':
          ui.cropDraft.sudut = quadDefault(0);
          gambarUlang();
          break;
        case 'crop-batal':
          ui.cropDraft = null;
          gambarUlang();
          break;
        case 'buka-qr-toolkit':
        case 'buka-qr-halaman':
          go('qr');
          break;
        case 'crop-simpan': {
          toast(tr('Meluruskan & mempercantik dokumen...'));
          let dokTarget = d;
          if (!dokTarget) {
            dokTarget = await buatDokumen({
              judul: ui.modeScan === 'ktp' ? `KTP ${new Date().toISOString().slice(0, 10)}` : '',
              folderId: ui.modeScan === 'ktp' && !brankasDokumenTerkunci() ? 'identitas' : 'umum',
              mode: ui.modeScan,
            });
            ui.dokAktifId = dokTarget.id;
          }
          const res = await prosesHalamanPenuh(ui.cropDraft.dataUrl, {
            sudut: ui.cropDraft.sudut,
            filter: ui.cropDraft.filter,
          });
          if (ui.cropDraft.fromHalId) {
            const old = dokTarget.halaman.find(x => x.id === ui.cropDraft.fromHalId);
            if (old) {
              await ubahHalamanDokumen(dokTarget.id, old.id, {
                sudut: ui.cropDraft.sudut, filter: ui.cropDraft.filter, w: res.w, h: res.h, kosong: res.kosong,
              }, { asliDataUrl: ui.cropDraft.dataUrl, hasilDataUrl: res.hasilDataUrl, thumbDataUrl: res.thumbDataUrl });
              ui.hasilCache.set(old.id, res.hasilDataUrl);
              ui.thumbCache.set(old.id, res.thumbDataUrl);
            }
          } else {
            const pg = await tambahHalamanDokumen(dokTarget.id, {
              w: res.w, h: res.h, filter: ui.cropDraft.filter, sudut: ui.cropDraft.sudut,
              kosong: res.kosong, qrTerdeteksi: ui.cropDraft.qrTerdeteksi || '',
            }, { asliDataUrl: ui.cropDraft.dataUrl, hasilDataUrl: res.hasilDataUrl, thumbDataUrl: res.thumbDataUrl });
            ui.halAktifId = pg.id;
            ui.hasilCache.set(pg.id, res.hasilDataUrl);
            ui.thumbCache.set(pg.id, res.thumbDataUrl);
          }
          ui.cropDraft = null;
          ui.tab = 'dokumen';
          toast(tr('Halaman tersimpan!'));
          await segarkanCache();
          break;
        }
        case 'dok-baru': {
          const nd = await buatDokumen({ folderId: ui.folderFilter !== 'semua' ? ui.folderFilter : 'umum' });
          ui.dokAktifId = nd.id; ui.halAktifId = ''; ui.tab = 'scan';
          await segarkanCache();
          break;
        }
        case 'hal-kiri':
          if (d && h) {
            const idx = d.halaman.findIndex(x => x.id === h.id);
            await pindahUrutanHalaman(d.id, idx, idx - 1);
            await segarkanCache();
          }
          break;
        case 'hal-kanan':
          if (d && h) {
            const idx = d.halaman.findIndex(x => x.id === h.id);
            await pindahUrutanHalaman(d.id, idx, idx + 1);
            await segarkanCache();
          }
          break;
        case 'hal-putar':
          if (d && h) {
            h.rotasi = ((h.rotasi || 0) + 90) % 360;
            await renderUlangHalaman(d, h);
            gambarUlang();
          }
          break;
        case 'hal-duplikat':
          if (d && h) {
            const sal = await duplikatHalaman(d.id, h.id);
            if (sal) ui.halAktifId = sal.id;
            await segarkanCache();
          }
          break;
        case 'hal-recrop':
          if (d && h) {
            const m = await ambilMediaHalaman(h.id);
            if (m?.asliDataUrl) {
              ui.cropDraft = { dataUrl: m.asliDataUrl, sudut: h.sudut || quadDefault(), filter: h.filter || 'magic', fromHalId: h.id };
              ui.tab = 'scan';
              gambarUlang();
            }
          }
          break;
        case 'hal-hapus':
          if (d && h) {
            await hapusHalamanDokumen(d.id, h.id);
            ui.hasilCache.delete(h.id);
            ui.thumbCache.delete(h.id);
            ui.halAktifId = '';
            await segarkanCache();
          }
          break;
        case 'toggle-redaksi':
          ui.modeRedaksi = !ui.modeRedaksi;
          gambarUlang();
          break;
        case 'hapus-redaksi':
          if (d && h) { h.redaksi = []; await renderUlangHalaman(d, h); gambarUlang(); }
          break;
        case 'wm-preset-ktp':
          ui.wmTeksDraft = buatTeksWatermarkKtp('verifikasi');
          { const el = document.getElementById('dk-wm-teks'); if (el) el.value = ui.wmTeksDraft; }
          break;
        case 'wm-preset-rahasia':
          ui.wmTeksDraft = 'RAHASIA — SALINAN TERBATAS';
          { const el = document.getElementById('dk-wm-teks'); if (el) el.value = ui.wmTeksDraft; }
          break;
        case 'wm-terapkan':
          if (d && h) {
            const teks = document.getElementById('dk-wm-teks')?.value || ui.wmTeksDraft;
            ui.wmTeksDraft = teks;
            h.wm = { aktif: true, teks, opasitas: 0.22, sudut: -30, ulang: true, warna: '#1f2937' };
            await renderUlangHalaman(d, h);
            toast(tr('Watermark dipasang'));
            gambarUlang();
          }
          break;
        case 'wm-hapus':
          if (d && h) { h.wm = null; await renderUlangHalaman(d, h); gambarUlang(); }
          break;
        case 'ocr-halaman':
          if (d && h) {
            try {
              const tx = await jalankanOcrHalaman(d, h);
              ui.ocrProgres = -1;
              toast(tx ? tr('OCR selesai!') : tr('Tidak ada teks terbaca.'));
            } catch (err) {
              ui.ocrProgres = -1;
              toast(err?.message || tr('Gagal menjalankan OCR offline.'));
            }
            gambarUlang();
          }
          break;
        case 'ocr-semua':
          if (d) {
            try {
              for (let i = 0; i < d.halaman.length; i++) {
                ui.ocrStatus = `${tr('Halaman')} ${i + 1}/${d.halaman.length}`;
                await jalankanOcrHalaman(d, d.halaman[i]);
              }
              ui.ocrProgres = -1;
              toast(tr('OCR seluruh halaman selesai!'));
            } catch (err) {
              ui.ocrProgres = -1;
              toast(err?.message || tr('Gagal menjalankan OCR offline.'));
            }
            gambarUlang();
          }
          break;
        case 'ocr-salin':
          if (h?.ocrTeks) {
            await navigator.clipboard?.writeText(h.ocrTeks);
            toast(tr('Teks OCR disalin'));
          }
          break;
        case 'ocr-namai':
          if (d && h?.ocrTeks) {
            await ubahDokumen(d.id, { judul: usulkanNamaDokumen(h.ocrTeks) });
            toast(tr('Nama dokumen diperbarui dari OCR'));
            await segarkanCache();
          }
          break;
        case 'kirim-notes':
          if (d) {
            const gabungan = d.halaman.map((x, i) => x.ocrTeks ? `### ${tr('Halaman')} ${i + 1}\n${x.ocrTeks}` : '').filter(Boolean).join('\n\n');
            const note = makeNote({ title: d.judul });
            note.blocks = [makeBlock('p', gabungan || `${tr('Dokumen hasil scan')} (${d.halaman.length} ${tr('halaman')})`)];
            state.notes.unshift(note);
            save();
            toast(tr('Tersimpan ke Catatan!'));
          }
          break;
        case 'kirim-dompet':
          if (d && h) {
            if (apakahDompetTerkunci()) { toast(tr('Buka kunci Dompet terlebih dahulu.')); break; }
            const struk = analisisStrukUntukDompet(h.ocrTeks || d.judul);
            if (!struk.nominal) { toast(tr('Jalankan OCR struk dulu agar nominal terbaca.')); break; }
            await tambahTransaksi({
              jenis: 'keluar',
              nominal: struk.nominal,
              tanggal: struk.tanggal,
              kategori: 'belanja',
              catatan: struk.catatan,
            });
            toast(`${tr('Struk dikirim ke Dompet')}: Rp${struk.nominal.toLocaleString('id-ID')}`);
          }
          break;
        case 'tanya-maou':
          if (d) {
            const teksKirim = (h?.ocrTeks || d.judul).slice(0, 600);
            window.dispatchEvent(new CustomEvent('hara:aksi-cepat', {
              detail: { aksi: 'asisten-cepat', teks: `Tolong rapikan & ringkas teks dokumen "${d.judul}":\n${teksKirim}` },
            }));
          }
          break;
        case 'ekspor-pdf':
          await eksporDokumenPdf(d);
          break;
        case 'ekspor-ktp-a4':
          await eksporKtp2In1(d);
          break;
        case 'ekspor-jpg':
          if (d && h) {
            const m = await ambilMediaHalaman(h.id);
            if (m?.hasilDataUrl) {
              const bytes = await dataUrlKeJpegBytes(m.hasilDataUrl);
              await simpanBerkasPerangkat(`${(d.judul || 'hal').replace(/[^\w-]+/g, '_')}-${Date.now()}.jpg`, bytes, 'image/jpeg');
              toast(tr('JPG diunduh'));
            }
          }
          break;
        case 'pisah-dok':
          if (d && h) {
            const idx = d.halaman.findIndex(x => x.id === h.id);
            if (idx > 0) {
              await pisahDokumen(d.id, idx);
              toast(tr('Dokumen berhasil dipisah!'));
              await segarkanCache();
            }
          }
          break;
        case 'folder-toggle':
          ui.formFolder = !ui.formFolder;
          gambarUlang();
          break;
        case 'folder-simpan': {
          const nama = document.getElementById('dk-folder-nama-baru')?.value || '';
          const sens = Boolean(document.getElementById('dk-folder-sensitif-baru')?.checked);
          if (!nama.trim()) { toast(tr('Nama folder wajib diisi.')); break; }
          await tambahFolderDokumen(nama.trim(), sens);
          ui.formFolder = false;
          toast(tr('Folder dibuat'));
          await segarkanCache();
          break;
        }
        case 'gabung-dok': {
          const sel = document.getElementById('dk-gabung-sel')?.value;
          if (d && sel) {
            await gabungDokumen(d.id, sel);
            toast(tr('Dokumen digabungkan!'));
            await segarkanCache();
          }
          break;
        }
        case 'ttd-bersih': {
          const pad = document.getElementById('dk-sig-pad');
          if (pad) { pad.getContext('2d').clearRect(0, 0, pad.width, pad.height); padTtdState.adaGoresan = false; }
          break;
        }
        case 'ttd-simpan': {
          const pad = document.getElementById('dk-sig-pad');
          if (!pad || !padTtdState.adaGoresan) { toast(tr('Gambar tanda tangan terlebih dahulu.')); break; }
          const nama = document.getElementById('dk-ttd-nama')?.value || `TTD ${ui.ttdCache.length + 1}`;
          await simpanTandaTangan({ nama, dataUrl: pad.toDataURL('image/png') });
          toast(tr('Tanda tangan tersimpan!'));
          await segarkanCache();
          break;
        }
        case 'brankas-aktifkan':
          await aktifkanBrankasDokumen(document.getElementById('dk-sandi-baru')?.value || '');
          toast(tr('Brankas AES-GCM aktif!'));
          await segarkanCache();
          break;
        case 'brankas-buka':
          await bukaBrankasDokumen(document.getElementById('dk-sandi-buka')?.value || '');
          toast(tr('Brankas terbuka!'));
          await segarkanCache();
          break;
        case 'brankas-kunci':
          kunciBrankasDokumen();
          ui.hasilCache.clear();
          ui.thumbCache.clear();
          ui.formMatikanBrankas = false;
          toast(tr('Brankas terkunci & memori dibersihkan.'));
          await segarkanCache();
          break;
        case 'brankas-matikan-toggle':
          ui.formMatikanBrankas = !ui.formMatikanBrankas;
          gambarUlang();
          break;
        case 'brankas-matikan-ok':
          await nonaktifkanBrankasDokumen(document.getElementById('dk-sandi-matikan')?.value || '');
          ui.formMatikanBrankas = false;
          toast(tr('Brankas dimatikan.'));
          await segarkanCache();
          break;
      }
    } catch (err) {
      toast(err?.message || tr('Operasi gagal.'));
    }
  });

  document.addEventListener('change', async e => {
    const root = document.getElementById('dk-root');
    if (!root || !root.contains(e.target)) return;
    const t = e.target;

    if (t.id === 'dk-auto-shutter') {
      ui.autoShutter = t.checked;
      kontrolerKamera?.setAutoShutter(ui.autoShutter);
      await simpanPrefDokumen({ autoShutter: ui.autoShutter });
      return;
    }
    if (t.id === 'dk-input-cam-hd' && t.files?.[0]) {
      await terimaGambarBaru(t.files[0]);
      t.value = '';
      return;
    }
    if (t.id === 'dk-input-galeri' && t.files?.length) {
      if (t.files.length === 1) {
        await terimaGambarBaru(t.files[0]);
      } else {
        /* Impor multi-foto langsung auto-crop berurutan */
        let dokTarget = docAktif() || await buatDokumen({ folderId: 'umum' });
        ui.dokAktifId = dokTarget.id;
        toast(tr('Memproses {n} foto...', { n: t.files.length }));
        for (const f of t.files) {
          const img = await muatGambarKeEl(f);
          const { dataUrl, w, h, canvas } = konversiImgKeDataUrl(img, 1800, 0.88);
          const sk = Math.min(1, 240 / Math.max(w, h));
          const tmp = document.createElement('canvas');
          tmp.width = Math.max(24, Math.round(w * sk));
          tmp.height = Math.max(24, Math.round(h * sk));
          tmp.getContext('2d').drawImage(canvas, 0, 0, tmp.width, tmp.height);
          const det = deteksiBatasDokumen(tmp.getContext('2d').getImageData(0, 0, tmp.width, tmp.height).data, tmp.width, tmp.height);
          const res = await prosesHalamanPenuh(dataUrl, { sudut: det.terdeteksi ? det.sudut : quadDefault(0.02), filter: ui.prefCache.filterDefault || 'magic' });
          const pg = await tambahHalamanDokumen(dokTarget.id, { w: res.w, h: res.h, filter: ui.prefCache.filterDefault || 'magic', sudut: det.sudut, kosong: res.kosong }, { asliDataUrl: dataUrl, hasilDataUrl: res.hasilDataUrl, thumbDataUrl: res.thumbDataUrl });
          ui.hasilCache.set(pg.id, res.hasilDataUrl);
          ui.thumbCache.set(pg.id, res.thumbDataUrl);
          ui.halAktifId = pg.id;
        }
        ui.tab = 'dokumen';
        await segarkanCache();
      }
      t.value = '';
      return;
    }
    if (t.id === 'dk-input-ttd' && t.files?.[0]) {
      try {
        const img = await muatGambarKeEl(t.files[0]);
        const { canvas } = konversiImgKeDataUrl(img, 600, 0.92);
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const id = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const trans = hapusLatarTandaTangan(id.data, canvas.width, canvas.height);
        ctx.putImageData(new ImageData(trans, canvas.width, canvas.height), 0, 0);
        const nama = document.getElementById('dk-ttd-nama')?.value || `Foto TTD ${ui.ttdCache.length + 1}`;
        await simpanTandaTangan({ nama, dataUrl: canvas.toDataURL('image/png') });
        toast(tr('Foto tanda tangan berhasil dibersihkan & disimpan!'));
        await segarkanCache();
      } catch (err) { toast(err?.message || tr('Gagal memproses foto tanda tangan.')); }
      t.value = '';
      return;
    }
    if (t.id === 'dk-judul-aktif') {
      const d = docAktif();
      if (d) { await ubahDokumen(d.id, { judul: t.value }); toast(tr('Nama diperbarui')); }
      return;
    }
    if (t.id === 'dk-folder-aktif') {
      const d = docAktif();
      if (d) { try { await ubahDokumen(d.id, { folderId: t.value }); await segarkanCache(); } catch (err) { toast(err.message); } }
      return;
    }
    if (t.id === 'dk-pilih-ttd') {
      const d = docAktif(), h = halAktif();
      if (d && h) { h.ttdId = t.value; await renderUlangHalaman(d, h); gambarUlang(); }
      return;
    }
    if (t.id === 'dk-exp-kertas') { ui.eksporOpsi.kertas = t.value; await simpanPrefDokumen({ kertas: t.value }); return; }
    if (t.id === 'dk-exp-target') { ui.eksporOpsi.targetUkuran = t.value; await simpanPrefDokumen({ targetUkuran: t.value }); return; }
    if (t.id === 'dk-exp-search') { ui.eksporOpsi.searchable = t.checked; await simpanPrefDokumen({ searchable: t.checked }); return; }
    if (t.id === 'dk-exp-nomor') { ui.eksporOpsi.nomorHalaman = t.checked; await simpanPrefDokumen({ nomorHalaman: t.checked }); return; }
    if (t.id === 'dk-pref-filter') { ui.prefCache.filterDefault = t.value; await simpanPrefDokumen({ filterDefault: t.value }); toast(tr('Filter bawaan disimpan')); }
  });

  document.addEventListener('input', async e => {
    const root = document.getElementById('dk-root');
    if (!root || !root.contains(e.target)) return;
    const t = e.target;
    if (t.id === 'dk-cari') {
      const pos = t.selectionStart;
      ui.cari = t.value;
      await segarkanCache();
      const baru = document.getElementById('dk-cari');
      if (baru) { baru.focus(); try { baru.setSelectionRange(pos, pos); } catch { /* ok */ } }
      return;
    }
    if (t.id === 'dk-ocr-teks') {
      const d = docAktif(), h = halAktif();
      if (d && h) { h.ocrTeks = t.value; await ubahHalamanDokumen(d.id, h.id, { ocrTeks: t.value }); }
    }
  });
}
