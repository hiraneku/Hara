import { posisiAudio, simpanPosisi } from './posisi.js?v=20261216024527';
/* Layar Voice Recorder Hara: perekaman, waveform, pustaka, bookmark, catatan,
   trim non-destruktif, metadata, ekspor, dan handoff ke Audio Editor. */

import { esc } from '../core/dom.js?v=20261216024527';
import { t as tr, LOKALE } from '../core/i18n.js?v=20261216024527';
import { go } from '../core/router.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { simpanBerkasPerangkat } from '../core/unduh-berkas.js?v=20261216024527';
import { simpanBlob } from '../core/blobs.js?v=20261216024527';
import { state, save } from '../core/store.js?v=20261216024527';
import { makeNote, makeBlock, touch } from '../notes/note-model.js?v=20261216024527';
import { openNote } from '../notes/model.js?v=20261216024527';
import {
  buatPeaks,
  KECEPATAN_PUTAR,
  KUALITAS_REKAMAN,
  dukungPerekaman,
  ekstensiDariMime,
  estimasiUkuranAudio,
  formatDidukung,
  formatUkuran,
  formatWaktu,
  namaFileAman,
  normalisasiBookmarks,
  normalisasiMetadata,
  normalisasiPeaks,
} from './audio.js?v=20261216024527';
import {
  STATUS_REKAM,
  jedaRekam,
  lanjutRekam,
  mulaiRekam,
  hentikanRekam,
  statusPerekam,
  tambahBookmarkRekam,
} from './perekam.js?v=20261216024527';
import {
  FOLDER_REKAMAN_DEFAULT,
  ambilBlobRekaman,
  ambilInfoPenyimpanan,
  ambilMediaRekaman,
  ambilRekaman,
  ambilRingkasanRekaman,
  daftarRekaman,
  gantiNamaFolderRekaman,
  hapusFolderRekaman,
  hapusRekaman,
  mintaPenyimpananPersisten,
  muatStateRekaman,
  perbaruiRekaman,
  simpanMediaRekaman,
  simpanPrefRekaman,
  simpanRekamanDariBlob,
  tambahFolderRekaman,
} from './simpan.js?v=20261216024527';
import { prosesAudioKeWav, dekodeBlobAudio } from './proses.js?v=20261216024527';
import { detikDariPosisi, gambarWaveform } from './visual.js?v=20261216024527';

const ui = {
  siap: false,
  memuat: false,
  daftar: [],
  folder: FOLDER_REKAMAN_DEFAULT.map(f => ({ ...f })),
  pref: { format: 'webm-opus', kualitas: 'standar', folderId: 'umum', kecepatan: 1, durasiMaksMenit: 0 },
  kueri: '',
  filterFolder: 'semua',
  sort: 'terbaru',
  selected: null,
  media: null,
  tab: 'putar',
  audio: null,
  audioUrl: '',
  trimPreview: false,
  konfirmasi: null,
  kelolaFolder: false,
  hanyaFavorit: false,
  ringkasan: null,
  penyimpanan: null,
  perluFokus: false,
  fokusSebelum: null,
  memintaIzin: false,
  muatSeq: 0,
  cariTimer: null,
  renderSeq: 0,
};

const DURASI_MAKS_REKAMAN = [0, 15, 30, 60, 120, 240];

const idUnik = (p = 'vrx') => `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
const tgl = ts => {
  try { return new Date(ts).toLocaleDateString(LOKALE(), { day: 'numeric', month: 'short', year: 'numeric' }); }
  catch { return ''; }
};
const getRec = id => ui.daftar.find(r => r.id === id) || null;

function durasiTampil(detik) {
  return formatWaktu(detik || 0);
}

async function muatData({ rerender = true } = {}) {
  const seq = ++ui.muatSeq;
  const [st, ringkasan, penyimpanan, daftar] = await Promise.all([
    muatStateRekaman(),
    ambilRingkasanRekaman().catch(() => null),
    ambilInfoPenyimpanan().catch(() => null),
    daftarRekaman({
      folderId: ui.filterFolder,
      kueri: ui.kueri,
      urut: ui.sort,
      hanyaFavorit: ui.hanyaFavorit,
    }),
  ]);
  /* Jawaban pencarian lama tidak boleh menimpa kueri yang lebih baru. */
  if (seq !== ui.muatSeq) return ui.daftar;
  ui.folder = st.folder || [];
  ui.pref = { ...ui.pref, ...(st.pref || {}) };
  ui.ringkasan = ringkasan;
  ui.penyimpanan = penyimpanan;
  ui.daftar = daftar;
  const pilihan = ui.selected;
  if (pilihan) {
    const terbaru = await ambilRekaman(pilihan.id);
    if (seq === ui.muatSeq && ui.selected === pilihan) ui.selected = terbaru || null;
  }
  if (seq !== ui.muatSeq) return ui.daftar;
  ui.siap = true;
  ui.memuat = false;
  if (rerender && document.getElementById('vr-root')) renderUlang();
  return ui.daftar;
}

function pastikanData() {
  if (ui.siap || ui.memuat) return;
  ui.memuat = true;
  muatData().catch(() => { ui.memuat = false; ui.siap = true; if (document.getElementById('vr-root')) renderUlang(); });
}

function namaFolderTampil(f) {
  if (!f) return tr('Umum');
  const bawaan = FOLDER_REKAMAN_DEFAULT.find(d => d.id === f.id);
  return bawaan ? tr(bawaan.nama) : f.nama;
}

function opsiFolder(terpilih) {
  return ui.folder.map(f => `<option value="${esc(f.id)}" ${f.id === terpilih ? 'selected' : ''}>${esc(namaFolderTampil(f))}</option>`).join('');
}

function opsiFormat() {
  const dukungan = formatDidukung();
  return dukungan.map(f => `<option value="${esc(f.id)}" ${ui.pref.format === f.id ? 'selected' : ''} ${f.didukung ? '' : 'disabled'}>${esc(f.label)}${f.didukung ? '' : ` (${esc(tr('tidak didukung'))})`}</option>`).join('');
}

function opsiKualitas() {
  return Object.entries(KUALITAS_REKAMAN).map(([id, q]) => `<option value="${esc(id)}" ${ui.pref.kualitas === id ? 'selected' : ''}>${esc(tr(q.label))} · ${esc(tr(q.deskripsi))}</option>`).join('');
}

function perekamHtml() {
  const s = statusPerekam();
  const aktif = s.status !== STATUS_REKAM.IDLE;
  const jeda = s.status === STATUS_REKAM.JEDA;
  const menyimpan = s.status === STATUS_REKAM.MENYIMPAN;
  const statusTeks = menyimpan
    ? tr('Menyimpan…')
    : s.status === STATUS_REKAM.REKAM
      ? (s.terinterupsi ? tr('Mikrofon terinterupsi') : tr('Merekam'))
      : jeda
        ? tr('Jeda')
        : tr('Siap merekam');
  const didukung = dukungPerekaman();
  const kualitas = KUALITAS_REKAMAN[ui.pref.kualitas] || KUALITAS_REKAMAN.standar;
  const kontrolAktif = menyimpan
    ? `<p class="vr-note">${esc(tr('Menyimpan rekaman ke penyimpanan lokal…'))}</p>`
    : `<div class="vr-rec-controls">
      <button type="button" class="vr-btn vr-btn-sec" data-vr="${jeda ? 'lanjut' : 'jeda'}">${esc(jeda ? tr('Lanjutkan') : tr('Jeda'))}</button>
      <button type="button" class="vr-btn vr-btn-pri" data-vr="stop"><svg class="ico-sm"><use href="#i-check2"/></svg>${esc(tr('Selesai & simpan'))}</button>
      <button type="button" class="vr-btn vr-btn-danger" data-vr="batal-rekam">${esc(tr('Buang'))}</button>
    </div>`;
  return `<section class="vr-card vr-recorder ${aktif ? 'aktif' : ''} ${jeda ? 'jeda' : ''}" aria-label="${esc(tr('Perekam suara'))}">
    <div class="vr-rec-head">
      <div class="vr-rec-status"><span class="vr-rec-dot ${aktif && !jeda && !menyimpan ? 'on' : ''}" aria-hidden="true"></span><strong id="vr-rec-status-teks" aria-live="polite">${esc(statusTeks)}</strong></div>
      <div class="vr-timer mono" id="vr-timer" role="timer" aria-live="off" aria-label="${esc(tr('Durasi rekaman'))}">${formatWaktu(s.elapsed, { milidetik: true })}</div>
    </div>
    <canvas class="vr-live-wave" id="vr-live-wave" height="96" role="img" aria-label="${esc(tr('Visualisasi waveform perekaman'))}"></canvas>
    ${aktif ? `<div class="vr-level-row">
      <span class="vr-level-label">${esc(tr('Level mikrofon'))}</span>
      <div class="vr-level" id="vr-level" role="meter" aria-label="${esc(tr('Level mikrofon'))}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round((s.level || 0) * 100)}"><span id="vr-level-fill" style="width:${Math.round((s.level || 0) * 100)}%"></span><i id="vr-level-peak" style="left:${Math.round((s.puncak || 0) * 100)}%"></i></div>
      <span class="vr-level-size mono" id="vr-rec-size">${formatUkuran(s.ukuran)}</span>
    </div>
    <div class="vr-rec-meta">
      <span>${esc(s.mime || 'audio/webm')} · ${Math.round((s.bitrate || 0) / 1000)} kbps</span>
      ${s.durasiMaksMenit ? `<span>${esc(tr('Maks.'))} ${s.durasiMaksMenit} ${esc(tr('menit'))}</span>` : ''}
      ${s.wakeLock ? `<span class="vr-wake">${esc(tr('Layar tetap menyala'))}</span>` : ''}
    </div>
    ${s.terinterupsi ? `<div class="vr-warning" role="status">${esc(tr('Mikrofon sedang dipakai aplikasi lain. Periksa rekaman setelah selesai.'))}</div>` : ''}
    <div class="vr-rec-bookmark">
      <input type="text" class="vr-input" id="vr-bm-live-label" maxlength="160" placeholder="${esc(tr('Label penanda (opsional)'))}">
      <button type="button" class="vr-btn vr-btn-sec" data-vr="bookmark-live"><svg class="ico-sm"><use href="#i-bookmark"/></svg>${esc(tr('Tandai'))} <span class="vr-badge" id="vr-bm-count">${s.bookmarks.length}</span></button>
    </div>
    ${kontrolAktif}` : `<div class="vr-rec-setup">
      <label class="vr-field vr-field-wide"><span>${esc(tr('Judul rekaman'))}</span><input type="text" class="vr-input" id="vr-rec-title" maxlength="180" placeholder="${esc(tr('Otomatis dari tanggal & waktu'))}"></label>
      <label class="vr-field"><span>${esc(tr('Folder'))}</span><select class="vr-input" id="vr-rec-folder">${opsiFolder(ui.pref.folderId)}</select></label>
      <label class="vr-field"><span>${esc(tr('Format'))}</span><select class="vr-input" data-vr-pref="format">${opsiFormat()}</select></label>
      <label class="vr-field"><span>${esc(tr('Kualitas'))}</span><select class="vr-input" data-vr-pref="kualitas">${opsiKualitas()}</select></label>
      <label class="vr-field"><span>${esc(tr('Batas durasi'))}</span><select class="vr-input" data-vr-pref="durasiMaksMenit">${DURASI_MAKS_REKAMAN.map(n => `<option value="${n}" ${Number(ui.pref.durasiMaksMenit || 0) === n ? 'selected' : ''}>${n ? `${n} ${esc(tr('menit'))}` : esc(tr('Tanpa batas'))}</option>`).join('')}</select></label>
      <div class="vr-estimate" id="vr-est-size">${esc(tr('Perkiraan ukuran'))}: <strong>${formatUkuran(estimasiUkuranAudio(60, kualitas.bitrate))}</strong>/${esc(tr('menit'))}</div>
      <details class="vr-advanced">
        <summary>${esc(tr('Pengolahan input'))}</summary>
        <label class="vr-check"><input type="checkbox" data-vr-pref-check="echoCancellation" ${ui.pref.echoCancellation ? 'checked' : ''}> ${esc(tr('Peredam gema'))}</label>
        <label class="vr-check"><input type="checkbox" data-vr-pref-check="noiseSuppression" ${ui.pref.noiseSuppression ? 'checked' : ''}> ${esc(tr('Peredam bising perangkat'))}</label>
        <label class="vr-check"><input type="checkbox" data-vr-pref-check="autoGainControl" ${ui.pref.autoGainControl ? 'checked' : ''}> ${esc(tr('Penguatan otomatis'))}</label>
      </details>
      <button type="button" class="vr-btn-record" data-vr="mulai" ${didukung ? '' : 'disabled'} aria-label="${esc(tr('Mulai merekam'))}"><span class="vr-rec-circle"></span></button>
      <p class="vr-note">${didukung ? esc(tr('Audio diproses dan disimpan lokal. Rekaman disimpan otomatis saat aplikasi ditinggalkan.')) : esc(tr('Browser/WebView ini belum mendukung perekaman mikrofon.'))}</p>
    </div>`}
  </section>`;
}

function kartuHtml(r) {
  const f = ui.folder.find(x => x.id === r.folderId);
  const bm = r.bookmarks?.length || 0;
  const trimAktif = r.trim && (r.trim.mulai > 0.01 || (r.trim.akhir > 0 && r.trim.akhir < r.durasi - 0.05));
  return `<article class="vr-item" data-vr-item="${esc(r.id)}">
    <button type="button" class="vr-play-mini" data-vr="putar-kartu" data-id="${esc(r.id)}" aria-label="${esc(tr('Putar rekaman'))}"><svg class="ico-sm"><use href="#i-play"/></svg></button>
    <button type="button" class="vr-item-main" data-vr="buka" data-id="${esc(r.id)}">
      <span class="vr-item-title">${r.favorit ? '<svg class="ico-xs vr-star"><use href="#i-star"/></svg>' : ''}${esc(r.judul)}</span>
      <span class="vr-item-sub">${esc(namaFolderTampil(f))} · ${durasiTampil(r.durasi)} · ${formatUkuran(r.ukuran)} · ${esc(tgl(r.dibuat))}</span>
      <span class="vr-item-tags">
        ${bm ? `<span class="vr-chip"><svg class="ico-xs"><use href="#i-bookmark"/></svg>${bm} ${esc(tr('penanda'))}</span>` : ''}
        ${r.catatan ? `<span class="vr-chip"><svg class="ico-xs"><use href="#i-note"/></svg>${esc(tr('Catatan'))}</span>` : ''}
        ${r.noteId ? `<span class="vr-chip"><svg class="ico-xs"><use href="#i-link"/></svg>${esc(tr('Tertaut'))}</span>` : ''}
        ${trimAktif ? `<span class="vr-chip">${esc(tr('Trim'))}</span>` : ''}
        ${r.noiseReduced ? `<span class="vr-chip">NR</span>` : ''}
      </span>
    </button>
    <button type="button" class="vr-icon-btn" data-vr="buka" data-id="${esc(r.id)}" aria-label="${esc(tr('Buka detail'))}"><svg class="ico-sm"><use href="#i-more"/></svg></button>
  </article>`;
}

function daftarHtml() {
  if (!ui.siap) return `<div class="vr-empty">${esc(tr('Memuat rekaman…'))}</div>`;
  if (!ui.daftar.length) {
    const judul = ui.hanyaFavorit ? tr('Belum ada rekaman favorit') : tr('Belum ada rekaman');
    const isi = ui.hanyaFavorit ? tr('Tandai rekaman sebagai favorit agar mudah ditemukan di sini.') : tr('Mulai dari tombol rekam di atas. Semua audio tetap berada di perangkat ini.');
    return `<div class="vr-empty"><svg class="vr-empty-ico"><use href="#i-mic"/></svg><strong>${esc(judul)}</strong><p>${esc(isi)}</p></div>`;
  }
  return ui.daftar.map(kartuHtml).join('');
}

function pustakaHtml() {
  const ring = ui.ringkasan || { jumlah: ui.daftar.length, durasi: 0, ukuran: 0 };
  const simpan = ui.penyimpanan;
  const kuotaRendah = simpan?.quota > 0 && simpan.tersedia < Math.max(50 * 1024 * 1024, simpan.quota * 0.05);
  return `<section class="vr-library">
    <div class="vr-section-head">
      <div><h2>${esc(tr('Pustaka rekaman'))}</h2><p>${ring.jumlah} ${esc(tr('rekaman'))} · ${formatWaktu(ring.durasi)} · ${formatUkuran(ring.ukuran)}</p></div>
      <div class="vr-section-actions">
        <button type="button" class="vr-btn vr-btn-sec ${ui.hanyaFavorit ? 'aktif' : ''}" data-vr="toggle-favorit" aria-pressed="${ui.hanyaFavorit}"><svg class="ico-sm"><use href="#i-star"/></svg>${esc(tr('Favorit'))}</button>
        <button type="button" class="vr-btn vr-btn-sec vr-import-btn" data-vr="impor"><svg class="ico-sm"><use href="#i-plus"/></svg>${esc(tr('Impor audio'))}</button>
        <input type="file" id="vr-file" accept="audio/*,.webm,.ogg,.m4a,.mp3,.wav,.flac" hidden>
        <button type="button" class="vr-btn vr-btn-sec" data-vr="toggle-folder"><svg class="ico-sm"><use href="#i-folder"/></svg>${esc(tr('Folder'))}</button>
      </div>
    </div>
    ${simpan?.quota ? `<div class="vr-storage ${kuotaRendah ? 'rendah' : ''}">
      <span>${esc(tr('Penyimpanan aplikasi'))}: ${formatUkuran(simpan.usage)} / ${formatUkuran(simpan.quota)}</span>
      ${simpan.didukung && !simpan.persisted ? `<button type="button" class="vr-link-btn" data-vr="persist">${esc(tr('Aktifkan penyimpanan persisten'))}</button>` : ''}
    </div>` : ''}
    ${ui.penyimpanan && !ui.penyimpanan.idb ? `<div class="vr-warning" role="status">${esc(tr('IndexedDB tidak tersedia. Rekaman hanya tersimpan sementara selama sesi ini.'))}</div>` : ''}
    ${kuotaRendah ? `<div class="vr-warning" role="status">${esc(tr('Sisa penyimpanan menipis. Ekspor atau hapus rekaman lama agar perekaman berikutnya tidak gagal.'))}</div>` : ''}
    ${ui.kelolaFolder ? `<div class="vr-folder-panel">
      <div class="vr-row">
        <input type="text" class="vr-input" id="vr-folder-nama" maxlength="60" placeholder="${esc(tr('Nama folder baru'))}">
        <button type="button" class="vr-btn vr-btn-pri" data-vr="folder-tambah">${esc(tr('Tambah'))}</button>
      </div>
      <div class="vr-folder-list">${ui.folder.map(f => {
        const bawaan = FOLDER_REKAMAN_DEFAULT.some(d => d.id === f.id);
        return `<span class="vr-folder-row">
          ${bawaan ? `<span>${esc(namaFolderTampil(f))}</span><em>${esc(tr('bawaan'))}</em>` : `<input class="vr-input vr-folder-rename" id="vr-folder-rename-${esc(f.id)}" maxlength="60" value="${esc(f.nama)}" aria-label="${esc(tr('Nama folder'))}">
          <span class="vr-folder-actions"><button type="button" class="vr-link-btn" data-vr="folder-rename" data-id="${esc(f.id)}">${esc(tr('Simpan'))}</button><button type="button" class="vr-link-danger" data-vr="folder-hapus" data-id="${esc(f.id)}">${esc(tr('Hapus'))}</button></span>`}
        </span>`;
      }).join('')}</div>
    </div>` : ''}
    <div class="vr-filter">
      <input type="search" class="vr-input" data-vr-search value="${esc(ui.kueri)}" placeholder="${esc(tr('Cari judul, catatan, atau penanda…'))}" aria-label="${esc(tr('Cari rekaman'))}">
      <select class="vr-input" data-vr-filter-folder aria-label="${esc(tr('Filter folder'))}"><option value="semua">${esc(tr('Semua folder'))}</option>${opsiFolder(ui.filterFolder)}</select>
      <select class="vr-input" data-vr-sort aria-label="${esc(tr('Urutkan'))}">
        <option value="terbaru" ${ui.sort === 'terbaru' ? 'selected' : ''}>${esc(tr('Terbaru'))}</option>
        <option value="terlama" ${ui.sort === 'terlama' ? 'selected' : ''}>${esc(tr('Terlama'))}</option>
        <option value="durasi" ${ui.sort === 'durasi' ? 'selected' : ''}>${esc(tr('Durasi'))}</option>
        <option value="judul" ${ui.sort === 'judul' ? 'selected' : ''}>${esc(tr('Judul'))}</option>
      </select>
    </div>
    <div class="vr-list" id="vr-list">${daftarHtml()}</div>
  </section>`;
}

function formIdentitasHtml(r) {
  return `<div class="vr-form-grid">
    <label class="vr-field vr-field-wide"><span>${esc(tr('Judul'))}</span><input type="text" class="vr-input" id="vr-detail-judul" maxlength="180" value="${esc(r.judul)}"></label>
    <label class="vr-field"><span>${esc(tr('Folder'))}</span><select class="vr-input" id="vr-detail-folder">${opsiFolder(r.folderId)}</select></label>
    <div class="vr-actions vr-field-wide">
      <button type="button" class="vr-btn vr-btn-pri" data-vr="simpan-identitas">${esc(tr('Simpan'))}</button>
      <button type="button" class="vr-btn vr-btn-sec" data-vr="favorit" data-id="${esc(r.id)}" aria-pressed="${!!r.favorit}">${esc(r.favorit ? tr('Hapus favorit') : tr('Favorit'))}</button>
    </div>
  </div>`;
}

function tabPutarHtml(r) {
  const dur = r.durasi || 0;
  const t = ui.audio && Number.isFinite(ui.audio.currentTime) ? ui.audio.currentTime : 0;
  const speed = ui.pref.kecepatan || 1;
  const bms = normalisasiBookmarks(r.bookmarks, dur);
  return `<div class="vr-player">
    <canvas class="vr-wave" id="vr-wave" height="112" tabindex="0" role="slider" aria-label="${esc(tr('Posisi putar'))}" aria-valuemin="0" aria-valuemax="${Math.round(dur)}" aria-valuenow="${Math.round(t)}" aria-valuetext="${formatWaktu(t)} / ${formatWaktu(dur)}"></canvas>
    <div class="vr-time"><span id="vr-time-now" class="mono">${formatWaktu(t)}</span><span id="vr-time-total" class="mono">${formatWaktu(dur)}</span></div>
    <div class="vr-transport">
      <button type="button" class="vr-btn vr-btn-sec" data-vr="bm-prev" ${bms.length ? '' : 'disabled'} aria-label="${esc(tr('Penanda sebelumnya'))}">← ${esc(tr('Penanda'))}</button>
      <button type="button" class="vr-btn vr-btn-sec" data-vr="mundur" aria-label="${esc(tr('Mundur 10 detik'))}">−10 dtk</button>
      <button type="button" class="vr-btn vr-btn-play" id="vr-btn-play" data-vr="toggle-play" aria-label="${esc(tr('Putar'))}"><svg class="ico"><use href="#i-play"/></svg></button>
      <button type="button" class="vr-btn vr-btn-sec" data-vr="maju" aria-label="${esc(tr('Maju 10 detik'))}">+10 dtk</button>
      <button type="button" class="vr-btn vr-btn-sec" data-vr="bm-next" ${bms.length ? '' : 'disabled'} aria-label="${esc(tr('Penanda berikutnya'))}">${esc(tr('Penanda'))} →</button>
      <select class="vr-input vr-speed" id="vr-speed" aria-label="${esc(tr('Kecepatan putar'))}">${KECEPATAN_PUTAR.map(v => `<option value="${v}" ${Number(speed) === v ? 'selected' : ''}>${v}×</option>`).join('')}</select>
    </div>
    <div class="vr-add-bm">
      <input type="text" class="vr-input" id="vr-bm-label" maxlength="160" placeholder="${esc(tr('Label penanda di posisi ini'))}">
      <button type="button" class="vr-btn vr-btn-sec" data-vr="bookmark-tambah"><svg class="ico-sm"><use href="#i-bookmark"/></svg>${esc(tr('Tambah penanda'))}</button>
    </div>
    <div class="vr-bm-list">
      ${bms.length ? bms.map(b => `<div class="vr-bm-row" data-vr-bm-row="${esc(b.id)}">
        <button type="button" class="vr-bm-time mono" data-vr="seek-bm" data-t="${b.t}">${formatWaktu(b.t, { milidetik: true })}</button>
        <input type="text" class="vr-input" data-vr-bm-label="${esc(b.id)}" maxlength="160" value="${esc(b.label)}" placeholder="${esc(tr('Beri nama penanda…'))}">
        <button type="button" class="vr-icon-btn" data-vr="bm-hapus" data-id="${esc(b.id)}" aria-label="${esc(tr('Hapus penanda'))}"><svg class="ico-sm"><use href="#i-x"/></svg></button>
      </div>`).join('') : `<p class="vr-note">${esc(tr('Belum ada penanda. Tambahkan saat memutar atau ketika merekam.'))}</p>`}
    </div>
  </div>`;
}

function tabCatatanHtml(r) {
  return `<div class="vr-tab-body">
    <label class="vr-field"><span>${esc(tr('Catatan untuk rekaman ini'))}</span><textarea class="vr-input vr-textarea" id="vr-catatan" maxlength="20000" placeholder="${esc(tr('Tulis ringkasan, ide, atau tindak lanjut…'))}">${esc(r.catatan)}</textarea></label>
    <div class="vr-actions">
      <button type="button" class="vr-btn vr-btn-pri" data-vr="simpan-catatan">${esc(tr('Simpan catatan'))}</button>
      <button type="button" class="vr-btn vr-btn-sec" data-vr="ke-catatan"><svg class="ico-sm"><use href="#i-note"/></svg>${esc(r.noteId ? tr('Buka catatan tertaut') : tr('Buat catatan tertaut'))}</button>
    </div>
    <p class="vr-note">${esc(tr('Catatan tertaut menyimpan audio dan daftar penanda sebagai blok memo suara di modul Catatan. Perubahan berikutnya tidak menimpa catatan lama secara otomatis.'))}</p>
  </div>`;
}

function tabTrimHtml(r) {
  const trim = r.trim || { mulai: 0, akhir: r.durasi };
  return `<div class="vr-tab-body">
    <div class="vr-info-banner">${esc(tr('Trim bersifat non-destruktif. Menyimpan hasil trim membuat rekaman WAV baru; rekaman asli tetap utuh.'))}</div>
    <div class="vr-form-grid">
      <label class="vr-field"><span>${esc(tr('Mulai (detik)'))}</span><input type="number" min="0" max="${r.durasi}" step="0.1" class="vr-input mono" id="vr-trim-mulai" value="${Number(trim.mulai).toFixed(1)}"></label>
      <label class="vr-field"><span>${esc(tr('Akhir (detik)'))}</span><input type="number" min="0.1" max="${r.durasi}" step="0.1" class="vr-input mono" id="vr-trim-akhir" value="${Number(trim.akhir).toFixed(1)}"></label>
    </div>
    <div class="vr-actions">
      <button type="button" class="vr-btn vr-btn-sec" data-vr="trim-dari-putar" data-titik="mulai">${esc(tr('Mulai di posisi putar'))}</button>
      <button type="button" class="vr-btn vr-btn-sec" data-vr="trim-dari-putar" data-titik="akhir">${esc(tr('Akhir di posisi putar'))}</button>
      <button type="button" class="vr-btn vr-btn-sec" data-vr="trim-preview">${esc(ui.trimPreview ? tr('Hentikan pratinjau') : tr('Pratinjau trim'))}</button>
      <button type="button" class="vr-btn vr-btn-sec" data-vr="trim-reset">${esc(tr('Reset'))}</button>
      <button type="button" class="vr-btn vr-btn-pri" data-vr="trim-simpan">${esc(tr('Simpan hasil trim'))}</button>
    </div>
    <hr class="vr-separator">
    <h3>${esc(tr('Reduksi bising sederhana'))}</h3>
    <p class="vr-note">${esc(tr('High-pass 80 Hz + low-pass 12 kHz dan noise gate ringan. Ini filter DSP, bukan AI, dan hasilnya disimpan sebagai rekaman WAV baru.'))}</p>
    <button type="button" class="vr-btn vr-btn-sec" data-vr="noise-simpan">${esc(tr('Buat salinan bersih'))}</button>
    <hr class="vr-separator">
    <h3>${esc(tr('Ekspor'))}</h3>
    <div class="vr-actions">
      <button type="button" class="vr-btn vr-btn-sec" data-vr="ekspor-asli">${esc(tr('Unduh asli'))}</button>
      <button type="button" class="vr-btn vr-btn-sec" data-vr="ekspor-wav">${esc(tr('Ekspor WAV'))}</button>
      <button type="button" class="vr-btn vr-btn-sec" data-vr="ekspor-json">${esc(tr('Metadata JSON'))}</button>
      <button type="button" class="vr-btn vr-btn-sec" data-vr="bagikan"><svg class="ico-sm"><use href="#i-share"/></svg>${esc(tr('Bagikan'))}</button>
      <button type="button" class="vr-btn vr-btn-pri" data-vr="ke-editor"><svg class="ico-sm"><use href="#i-sliders"/></svg>${esc(tr('Kirim ke Audio Editor'))}</button>
    </div>
  </div>`;
}

function tabMetaHtml(r) {
  const m = normalisasiMetadata({ judul: r.judul, ...r.metadata });
  return `<div class="vr-tab-body">
    <div class="vr-form-grid">
      <label class="vr-field vr-field-wide"><span>${esc(tr('Judul metadata'))}</span><input type="text" class="vr-input" id="vr-meta-judul" maxlength="180" value="${esc(m.judul)}"></label>
      <label class="vr-field"><span>${esc(tr('Artis / pembicara'))}</span><input type="text" class="vr-input" id="vr-meta-artis" maxlength="180" value="${esc(m.artis)}"></label>
      <label class="vr-field"><span>${esc(tr('Album / koleksi'))}</span><input type="text" class="vr-input" id="vr-meta-album" maxlength="180" value="${esc(m.album)}"></label>
      <label class="vr-field"><span>${esc(tr('Genre'))}</span><input type="text" class="vr-input" id="vr-meta-genre" maxlength="80" value="${esc(m.genre)}"></label>
      <label class="vr-field"><span>${esc(tr('Tahun'))}</span><input type="text" class="vr-input" id="vr-meta-tahun" maxlength="12" value="${esc(m.tahun)}"></label>
      <label class="vr-field vr-field-wide"><span>${esc(tr('Komentar metadata'))}</span><textarea class="vr-input vr-textarea" id="vr-meta-komentar" maxlength="1000">${esc(m.komentar)}</textarea></label>
    </div>
    <div class="vr-actions"><button type="button" class="vr-btn vr-btn-pri" data-vr="simpan-meta">${esc(tr('Simpan metadata'))}</button></div>
    <dl class="vr-tech">
      <div><dt>${esc(tr('Format'))}</dt><dd>${esc(r.mime)} · ${esc(ekstensiDariMime(r.mime).toUpperCase())}</dd></div>
      <div><dt>${esc(tr('Kualitas'))}</dt><dd>${esc(tr(KUALITAS_REKAMAN[r.kualitas]?.label || r.kualitas))} · ${r.bitrate ? `${Math.round(r.bitrate / 1000)} kbps` : '—'}</dd></div>
      <div><dt>${esc(tr('Ukuran'))}</dt><dd>${formatUkuran(r.ukuran)}</dd></div>
      <div><dt>${esc(tr('Dibuat'))}</dt><dd>${esc(new Date(r.dibuat).toLocaleString(LOKALE()))}</dd></div>
      <div><dt>${esc(tr('Diubah'))}</dt><dd>${esc(new Date(r.diubah).toLocaleString(LOKALE()))}</dd></div>
      <div><dt>${esc(tr('Sumber'))}</dt><dd>${esc(r.sumber)}</dd></div>
    </dl>
  </div>`;
}

function modalDetailHtml() {
  const r = ui.selected;
  if (!r) return '';
  const tab = ui.tab;
  return `<div class="vr-modal-wrap" data-vr-modal>
    <button type="button" class="vr-backdrop" data-vr="tutup-detail" aria-label="${esc(tr('Tutup'))}"></button>
    <section class="vr-modal" role="dialog" aria-modal="true" aria-labelledby="vr-modal-title">
      <header class="vr-modal-head">
        <div class="vr-modal-title"><h2 id="vr-modal-title">${esc(r.judul)}</h2><p>${durasiTampil(r.durasi)} · ${formatUkuran(r.ukuran)} · ${esc(r.mime)}</p></div>
        <button type="button" class="vr-icon-btn" data-vr="tutup-detail" aria-label="${esc(tr('Tutup'))}"><svg class="ico"><use href="#i-x"/></svg></button>
      </header>
      <div class="vr-modal-body">
        <details class="vr-details" ${tab === 'meta' ? 'open' : ''}><summary>${esc(tr('Nama & folder'))}</summary>${formIdentitasHtml(r)}</details>
        <div class="vr-tabs" role="tablist" aria-label="${esc(tr('Bagian detail rekaman'))}">
          ${[['putar', tr('Putar')], ['catatan', tr('Catatan')], ['trim', tr('Trim & ekspor')], ['meta', tr('Metadata')]].map(([id, label]) => `<button type="button" class="vr-tab ${tab === id ? 'on' : ''}" id="vr-tab-${id}" data-vr="tab" data-tab="${id}" role="tab" aria-selected="${tab === id}" aria-controls="vr-panel-${id}" tabindex="${tab === id ? '0' : '-1'}">${esc(label)}</button>`).join('')}
        </div>
        <div role="tabpanel" id="vr-panel-${tab}" aria-labelledby="vr-tab-${tab}">${tab === 'putar' ? tabPutarHtml(r) : tab === 'catatan' ? tabCatatanHtml(r) : tab === 'trim' ? tabTrimHtml(r) : tabMetaHtml(r)}</div>
      </div>
      <footer class="vr-modal-foot"><button type="button" class="vr-link-danger" data-vr="hapus" data-id="${esc(r.id)}">${esc(tr('Hapus rekaman'))}</button></footer>
    </section>
  </div>`;
}

function modalKonfirmasiHtml() {
  const k = ui.konfirmasi;
  if (!k) return '';
  return `<div class="vr-modal-wrap vr-confirm-wrap">
    <button type="button" class="vr-backdrop" data-vr="konfirmasi-batal" aria-label="${esc(tr('Batal'))}"></button>
    <section class="vr-modal vr-confirm" role="alertdialog" aria-modal="true">
      <h2>${esc(k.judul)}</h2><p>${esc(k.teks)}</p>
      <div class="vr-actions"><button type="button" class="vr-btn vr-btn-sec" data-vr="konfirmasi-batal">${esc(tr('Batal'))}</button><button type="button" class="vr-btn vr-btn-danger" data-vr="konfirmasi-ya">${esc(k.label || tr('Hapus'))}</button></div>
    </section>
  </div>`;
}

function isiRoot() {
  return `<div class="vr-root">
    <header class="vr-hero">
      <div class="vr-hero-ico"><svg class="ico"><use href="#i-mic"/></svg></div>
      <div><h1>Voice Recorder</h1><p>${esc(tr('Rekam ide, tandai momen penting, lalu simpan sebagai catatan atau lanjutkan di Audio Editor.'))}</p></div>
      <span class="vr-privacy"><svg class="ico-sm"><use href="#i-lock"/></svg>${esc(tr('100% lokal'))}</span>
    </header>
    ${perekamHtml()}
    ${pustakaHtml()}
    ${modalDetailHtml()}
    ${modalKonfirmasiHtml()}
  </div>`;
}

export function renderRekaman() {
  pastikanData();
  return `<div id="vr-root">${ui.siap ? isiRoot() : `<div class="vr-root"><div class="vr-empty">${esc(tr('Memuat Voice Recorder…'))}</div></div>`}</div>`;
}

function jepretFokus(root) {
  const el = typeof document !== 'undefined' ? document.activeElement : null;
  if (!el || !root?.contains(el)) return null;
  let awal = null;
  let akhir = null;
  try { awal = el.selectionStart; akhir = el.selectionEnd; } catch { /* select/checkbox */ }
  if (!el.id && !el.dataset?.vr) return null;
  return {
    id: el.id || '',
    vr: el.dataset?.vr || '',
    vrId: el.dataset?.id || '',
    vrTab: el.dataset?.tab || '',
    awal,
    akhir,
  };
}

function cariFokus(root, data) {
  if (!root || !data) return null;
  if (data.id) {
    const el = document.getElementById(data.id);
    return el && root.contains(el) ? el : null;
  }
  if (!data.vr) return null;
  return Array.from(root.querySelectorAll('[data-vr]')).find(el =>
    el.dataset.vr === data.vr
    && (!data.vrId || el.dataset.id === data.vrId)
    && (!data.vrTab || el.dataset.tab === data.vrTab));
}

function pulihkanFokus(root, data) {
  const el = cariFokus(root, data);
  if (!el) return false;
  try {
    el.focus({ preventScroll: true });
    if (data.awal != null && typeof el.setSelectionRange === 'function') el.setSelectionRange(data.awal, data.akhir ?? data.awal);
  } catch { /* fokus tidak tersedia di WebView lama */ }
  return true;
}

function fokusSetelahRender(root) {
  if (!root) return;
  if (ui.konfirmasi) {
    root.querySelector('[data-vr="konfirmasi-ya"]')?.focus({ preventScroll: true });
    return;
  }
  if (ui.perluFokus === 'modal' && ui.selected) {
    root.querySelector('.vr-modal [data-vr="tutup-detail"]')?.focus({ preventScroll: true });
    ui.perluFokus = '';
    return;
  }
  if (ui.perluFokus === 'kembali') {
    const f = ui.fokusSebelum;
    const kandidat = f?.aksi ? Array.from(root.querySelectorAll('[data-vr]')).find(el => el.dataset.vr === f.aksi && (!f.id || el.dataset.id === f.id)) : null;
    kandidat?.focus({ preventScroll: true });
    ui.fokusSebelum = null;
    ui.perluFokus = '';
  }
}

function renderUlang() {
  const root = document.getElementById('vr-root');
  if (!root) return;
  const fokus = jepretFokus(root);
  ui.renderSeq++;
  root.innerHTML = ui.siap ? isiRoot() : `<div class="vr-root"><div class="vr-empty">${esc(tr('Memuat Voice Recorder…'))}</div></div>`;
  if (!pulihkanFokus(root, fokus)) fokusSetelahRender(root);
  const raf = globalThis.requestAnimationFrame?.bind(globalThis) || (fn => setTimeout(fn, 16));
  raf(() => gambarSemua());
}

function renderDaftarSaja() {
  const el = document.getElementById('vr-list');
  if (el) el.innerHTML = daftarHtml();
}

function gambarSemua() {
  const live = document.getElementById('vr-live-wave');
  if (live) {
    const s = statusPerekam();
    const peaks = s.peaks || [];
    gambarWaveform(live, peaks.length ? peaks : new Array(64).fill(0.06), {
      durasi: Math.max(1, s.elapsed || 1),
      progres: s.elapsed || 0,
      bookmarks: s.bookmarks || [],
    });
  }
  const wave = document.getElementById('vr-wave');
  if (wave && ui.selected) {
    const r = ui.selected;
    const t = ui.audio && Number.isFinite(ui.audio.currentTime) ? ui.audio.currentTime : 0;
    gambarWaveform(wave, ui.media?.peaks || [], {
      durasi: r.durasi || 1,
      progres: t,
      trim: r.trim,
      bookmarks: r.bookmarks,
    });
  }
  perbaruiChipRekam();
}

function perbaruiPemutarDom() {
  if (!ui.selected) return;
  const t = ui.audio && Number.isFinite(ui.audio.currentTime) ? ui.audio.currentTime : 0;
  const now = document.getElementById('vr-time-now');
  if (now) now.textContent = formatWaktu(t);
  const wave = document.getElementById('vr-wave');
  if (wave) {
    wave.setAttribute('aria-valuenow', String(Math.round(t)));
    wave.setAttribute('aria-valuetext', `${formatWaktu(t)} / ${formatWaktu(ui.selected.durasi)}`);
    gambarWaveform(wave, ui.media?.peaks || [], { durasi: ui.selected.durasi || 1, progres: t, trim: ui.selected.trim, bookmarks: ui.selected.bookmarks });
  }
  const btn = document.getElementById('vr-btn-play');
  if (btn && ui.audio) {
    const playing = !ui.audio.paused && !ui.audio.ended;
    btn.innerHTML = `<svg class="ico"><use href="#${playing ? 'i-pause' : 'i-play'}"/></svg>`;
    btn.setAttribute('aria-label', tr(playing ? 'Jeda' : 'Putar'));
  }
}

function pastikanAudio() {
  if (ui.audio || typeof Audio === 'undefined') return ui.audio;
  const a = new Audio();
  a.preload = 'metadata';
  a.addEventListener('timeupdate', () => {
    const r = ui.selected;
    if (r && ui.trimPreview && a.currentTime >= (r.trim?.akhir || r.durasi)) {
      a.pause();
      try { a.currentTime = Math.min(r.trim?.mulai || 0, r.durasi || 0); } catch { /* metadata belum siap */ }
    }
    perbaruiPemutarDom();
  });
  a.addEventListener('play', perbaruiPemutarDom);
  a.addEventListener('pause',()=>{
    if (a.idRekaman && a.currentSrc===a.src && a.currentTime>0 && !ui.trimPreview) simpanPosisi(a.idRekaman,a.ended?0:a.currentTime);
  });
  a.addEventListener('ended',()=>{ if (a.idRekaman) simpanPosisi(a.idRekaman,0); });
  a.addEventListener('pause', perbaruiPemutarDom);
  a.addEventListener('ended', () => { ui.trimPreview = false; perbaruiPemutarDom(); });
  ui.audio = a;
  return a;
}

function pasangMedia(rec, media) {
  const a = pastikanAudio();
  if (!a) return;
  if (ui.audioUrl) { try { URL.revokeObjectURL(ui.audioUrl); } catch { /* abaikan */ } }
  ui.audioUrl = '';
  if (media?.blob) {
    try { ui.audioUrl = URL.createObjectURL(media.blob); } catch { /* blob tidak valid */ }
  }
  a.idRekaman = rec.id;
  if (ui.audioUrl) a.src = ui.audioUrl;
  else a.removeAttribute('src');
  a.playbackRate = Number(ui.pref.kecepatan) || 1;
  try { a.preservesPitch = true; } catch { /* abaikan */ }
  try { a.load(); } catch { /* WebView tanpa load eksplisit */ }
  ui.media = media;
  ui.trimPreview = false;
}

let urutanDetail = 0;
export function bukaPintasanRekaman(id) {
  ui.selected = null;
  ui.media = null;
  ui.konfirmasi = null;
  go('rekaman');
  return bukaDetail(id,{lanjut:true});
}

async function bukaDetail(id, { putar = false, lanjut = false } = {}) {
  const urutan = ++urutanDetail;
  const rec = await ambilRekaman(id);
  if (urutan !== urutanDetail) return;
  if (!rec) { toast(tr('Rekaman tidak ditemukan')); await muatData(); return; }
  if (!ui.selected) {
    const el = typeof document !== 'undefined' ? document.activeElement : null;
    ui.fokusSebelum = el?.dataset?.vr ? { aksi: el.dataset.vr, id: el.dataset.id || '' } : null;
  }
  ui.perluFokus = 'modal';
  ui.selected = rec;
  ui.tab = 'putar';
  ui.media = null;
  renderUlang();
  const media = await ambilMediaRekaman(id);
  if (urutan !== urutanDetail || ui.selected?.id !== id) return;
  ui.media = media || { blob: null, peaks: [] };
  if (ui.audio) { try { ui.audio.pause(); } catch { /* abaikan */ } }
  pasangMedia(rec, ui.media);
  const posisi = lanjut && posisiAudio(id);
  if (posisi && posisi<rec.durasi && ui.audio) {
    try { ui.audio.currentTime = posisi; } catch { /* Format tanpa seek. */ }
  }
  renderUlang();
  if (!ui.media.peaks?.length && ui.media.blob) {
    dekodeBlobAudio(ui.media.blob).then(async decoded => {
      const peaks = decoded.channels.length ? normalisasiPeaks(buatPeaks(decoded.channels, 360), 360) : [];
      if (peaks.length && urutan === urutanDetail && ui.selected?.id === id) {
        await simpanMediaRekaman(id, media.blob, peaks);
        if (urutan === urutanDetail && ui.selected?.id === id) { ui.media.peaks = peaks; renderUlang(); }
      }
    }).catch(() => {});
  }
  if (putar && ui.audio) {
    try { await ui.audio.play(); } catch { /* autoplay ditolak; pengguna bisa tekan play */ }
  }
}

function lepasPemutar() {
  if (ui.audio) {
    try { ui.audio.pause(); } catch { /* abaikan */ }
    if (ui.audioUrl) {
      try { URL.revokeObjectURL(ui.audioUrl); } catch { /* abaikan */ }
      ui.audioUrl = '';
      try { ui.audio.removeAttribute('src'); ui.audio.load?.(); } catch { /* abaikan */ }
    }
  }
}

function tutupDetail() {
  urutanDetail++;
  lepasPemutar();
  ui.selected = null;
  ui.media = null;
  ui.trimPreview = false;
  ui.konfirmasi = null;
  ui.perluFokus = 'kembali';
  renderUlang();
}

async function togglePutar() {
  const a = pastikanAudio();
  if (!a || !ui.selected) return;
  if (!a.src && ui.media?.blob) pasangMedia(ui.selected, ui.media);
  if (a.paused || a.ended) {
    const mulai = ui.selected.trim?.mulai || 0;
    if (ui.trimPreview && a.currentTime < mulai) {
      try { a.currentTime = mulai; } catch { /* metadata belum siap */ }
    }
    try { await a.play(); } catch { toast(tr('Pemutaran tidak dapat dimulai')); }
  } else a.pause();
  perbaruiPemutarDom();
}

function seekKe(detik) {
  const a = pastikanAudio();
  if (!a || !ui.selected) return;
  const target = Math.max(0, Math.min(ui.selected.durasi || 0, Number(detik) || 0));
  try { a.currentTime = target; } catch { /* metadata audio belum siap */ }
  perbaruiPemutarDom();
}

function pesanGalatPerekaman(err) {
  const nama = String(err?.name || '');
  if (nama === 'NotAllowedError' || nama === 'SecurityError') {
    return tr('Izin mikrofon belum diberikan. Aktifkan mikrofon untuk Hara di pengaturan browser/Android lalu coba lagi.');
  }
  if (nama === 'NotFoundError' || nama === 'DevicesNotFoundError') {
    return tr('Mikrofon tidak ditemukan di perangkat ini.');
  }
  if (nama === 'NotReadableError' || nama === 'AbortError') {
    return tr('Mikrofon sedang dipakai aplikasi lain atau tidak dapat diakses.');
  }
  const detail = String(err?.message || '').trim();
  return `${tr('Perekam tidak dapat dimulai')}${detail ? `: ${detail.slice(0, 140)}` : ''}`;
}

async function mulaiDariUi() {
  if (ui.memintaIzin) return;
  if (!dukungPerekaman()) { toast(tr('Perekam suara tidak tersedia di browser ini')); return; }
  const judul = document.getElementById('vr-rec-title')?.value || '';
  const folderId = document.getElementById('vr-rec-folder')?.value || ui.pref.folderId;
  ui.memintaIzin = true;
  const tombol = document.querySelector('[data-vr="mulai"]');
  if (tombol) { tombol.disabled = true; tombol.setAttribute('aria-busy', 'true'); }
  try {
    const info = await ambilInfoPenyimpanan().catch(() => null);
    if (info?.quota && info.tersedia < 1024 * 1024) {
      toast(tr('Penyimpanan hampir penuh. Kosongkan ruang sebelum merekam.'));
      return;
    }
    const hasil = await mulaiRekam({
      judul,
      folderId,
      format: ui.pref.format,
      kualitas: ui.pref.kualitas,
      durasiMaksMenit: Number(ui.pref.durasiMaksMenit) || 0,
      echoCancellation: ui.pref.echoCancellation,
      noiseSuppression: ui.pref.noiseSuppression,
      autoGainControl: ui.pref.autoGainControl,
    });
    if (hasil?.fallback) toast(tr('Format pilihan tidak didukung; memakai codec yang tersedia'));
  } catch (e) {
    toast(pesanGalatPerekaman(e));
  } finally {
    ui.memintaIzin = false;
    if (document.getElementById('vr-root')) renderUlang();
  }
}

function bookmarkLive() {
  const inp = document.getElementById('vr-bm-live-label');
  const bm = tambahBookmarkRekam(inp?.value || '');
  if (bm) {
    if (inp) inp.value = '';
    toast(`${tr('Penanda ditambahkan')} · ${formatWaktu(bm.t, { milidetik: true })}`);
    const c = document.getElementById('vr-bm-count');
    if (c) c.textContent = String(statusPerekam().bookmarks.length);
  }
}

async function bookmarkTambah() {
  const r = ui.selected;
  if (!r) return;
  const t = ui.audio?.currentTime || 0;
  const label = document.getElementById('vr-bm-label')?.value || '';
  const bms = normalisasiBookmarks([...r.bookmarks, { id: idUnik('bm'), t, label }], r.durasi);
  ui.selected = await perbaruiRekaman(r.id, { bookmarks: bms });
  const inp = document.getElementById('vr-bm-label');
  if (inp) inp.value = '';
  toast(tr('Penanda ditambahkan'));
  await muatData({ rerender: false });
  renderUlang();
}

async function simpanIdentitas() {
  const r = ui.selected;
  if (!r) return;
  const judul = document.getElementById('vr-detail-judul')?.value?.trim() || r.judul;
  const folderId = document.getElementById('vr-detail-folder')?.value || r.folderId;
  ui.selected = await perbaruiRekaman(r.id, { judul, folderId, metadata: { ...r.metadata, judul } });
  await muatData({ rerender: false });
  toast(tr('Nama & folder disimpan'));
  renderUlang();
}

async function simpanCatatan() {
  const r = ui.selected;
  if (!r) return;
  const catatan = document.getElementById('vr-catatan')?.value || '';
  ui.selected = await perbaruiRekaman(r.id, { catatan });
  await muatData({ rerender: false });
  toast(tr('Catatan disimpan'));
  renderUlang();
}

async function simpanMetadata() {
  const r = ui.selected;
  if (!r) return;
  const metadata = normalisasiMetadata({
    judul: document.getElementById('vr-meta-judul')?.value || r.judul,
    artis: document.getElementById('vr-meta-artis')?.value || '',
    album: document.getElementById('vr-meta-album')?.value || '',
    genre: document.getElementById('vr-meta-genre')?.value || '',
    tahun: document.getElementById('vr-meta-tahun')?.value || '',
    komentar: document.getElementById('vr-meta-komentar')?.value || '',
  });
  ui.selected = await perbaruiRekaman(r.id, { metadata, judul: metadata.judul || r.judul });
  await muatData({ rerender: false });
  toast(tr('Metadata disimpan'));
  renderUlang();
}

async function simpanTitikTrim() {
  const r = ui.selected;
  if (!r) return null;
  const mulai = Number(document.getElementById('vr-trim-mulai')?.value || 0);
  const akhir = Number(document.getElementById('vr-trim-akhir')?.value || r.durasi);
  ui.selected = await perbaruiRekaman(r.id, { trim: { mulai, akhir } });
  return ui.selected;
}

async function prosesDanSimpan({ noise = false } = {}) {
  const r0 = ui.selected;
  if (!r0) return;
  const r = (await simpanTitikTrim()) || r0;
  const blob = await ambilBlobRekaman(r.id);
  if (!blob) { toast(tr('Berkas audio tidak ditemukan')); return; }
  toast(tr('Memproses audio…'));
  let hasil;
  try {
    hasil = await prosesAudioKeWav(blob, {
      mulai: r.trim.mulai,
      akhir: r.trim.akhir,
      noiseReduction: noise,
    });
  } catch {
    toast(tr('Audio tidak dapat diproses di perangkat ini'));
    return;
  }
  try {
    const judul = `${r.judul} · ${noise ? tr('Bersih') : tr('Trim')}`;
    const geser = r.trim.mulai;
    const bookmarks = normalisasiBookmarks(r.bookmarks, r.durasi)
      .filter(b => b.t >= r.trim.mulai && b.t <= r.trim.akhir)
      .map(b => ({ ...b, t: Math.max(0, b.t - geser) }));
    const baru = await simpanRekamanDariBlob({
      judul,
      folderId: r.folderId,
      durasi: hasil.durasi,
      mime: 'audio/wav',
      format: 'wav',
      kualitas: 'studio',
      bitrate: hasil.sampleRate * 16 * (hasil.channels.length || 1),
      sampleRate: hasil.sampleRate,
      channels: hasil.channels.length,
      catatan: r.catatan,
      bookmarks,
      metadata: { ...r.metadata, judul },
      trim: { mulai: 0, akhir: hasil.durasi },
      sumber: noise ? 'noise-reduction' : 'trim',
      noiseReduced: noise || r.noiseReduced,
    }, hasil.blob, hasil.peaks);
    await muatData({ rerender: false });
    toast(tr('Salinan audio berhasil dibuat'));
    await bukaDetail(baru.id);
  } catch {
    toast(tr('Audio gagal disimpan. Periksa sisa penyimpanan perangkat.'));
  }
}

function lompatPenanda(arah) {
  const r = ui.selected;
  if (!r) return;
  const bms = normalisasiBookmarks(r.bookmarks, r.durasi);
  if (!bms.length) return;
  const t = ui.audio?.currentTime || 0;
  let target = null;
  if (arah > 0) target = bms.find(b => b.t > t + 0.25) || bms[bms.length - 1];
  else target = bms.slice().reverse().find(b => b.t < t - 0.25) || bms[0];
  if (target) seekKe(target.t);
}

async function titikTrimDariPosisi(kunci) {
  const r = ui.selected;
  if (!r) return;
  const dur = r.durasi || 0;
  const t = Math.max(0, Math.min(dur, ui.audio?.currentTime || 0));
  const trim = { ...r.trim, [kunci]: t };
  if (kunci === 'mulai' && trim.akhir <= t) trim.akhir = dur;
  if (kunci === 'akhir' && trim.mulai >= t) trim.mulai = 0;
  ui.selected = await perbaruiRekaman(r.id, { trim });
  const el = document.getElementById(kunci === 'mulai' ? 'vr-trim-mulai' : 'vr-trim-akhir');
  if (el) el.value = t.toFixed(1);
  gambarSemua();
  toast(kunci === 'mulai' ? tr('Titik mulai diatur dari posisi putar') : tr('Titik akhir diatur dari posisi putar'));
}

async function bagikanAudio() {
  const r = ui.selected;
  if (!r) return;
  const blob = await ambilBlobRekaman(r.id);
  if (!blob) { toast(tr('Berkas audio tidak ditemukan')); return; }
  const nama = `${namaFileAman(r.judul)}.${ekstensiDariMime(r.mime)}`;
  try {
    if (typeof File !== 'undefined' && navigator.share && navigator.canShare) {
      const berkas = new File([blob], nama, { type: r.mime || blob.type || 'application/octet-stream' });
      if (navigator.canShare({ files: [berkas] })) {
        await navigator.share({ files: [berkas], title: r.judul, text: r.judul });
        return;
      }
    }
  } catch (e) {
    if (e?.name === 'AbortError') return;
  }
  await simpanBerkasPerangkat(nama, blob, r.mime);
  toast(tr('Berbagi langsung tidak tersedia; audio disimpan ke perangkat'));
}

function mimeDariNama(nama = '', fallback = '') {
  if (fallback) return fallback;
  const n = String(nama).toLowerCase();
  if (n.endsWith('.mp3')) return 'audio/mpeg';
  if (n.endsWith('.wav')) return 'audio/wav';
  if (n.endsWith('.ogg') || n.endsWith('.oga')) return 'audio/ogg';
  if (n.endsWith('.m4a') || n.endsWith('.mp4')) return 'audio/mp4';
  if (n.endsWith('.webm')) return 'audio/webm';
  if (n.endsWith('.flac')) return 'audio/flac';
  return 'application/octet-stream';
}

async function imporAudio(file) {
  if (!file) return;
  if (file.size > 250 * 1024 * 1024) {
    toast(tr('Berkas terlalu besar untuk diproses di perangkat ini (maks. 250 MB).'));
    return;
  }
  toast(tr('Membaca audio…'));
  let decoded;
  try {
    decoded = await dekodeBlobAudio(file);
  } catch {
    toast(tr('Berkas audio tidak dapat dibaca. Coba format WAV, MP3, M4A, atau Ogg.'));
    return;
  }
  try {
    const peaks = decoded.channels.length ? normalisasiPeaks(buatPeaks(decoded.channels, 360), 360) : [];
    const judul = String(file.name || tr('Audio impor')).replace(/\.[^.]+$/, '').slice(0, 180) || tr('Audio impor');
    const mime = mimeDariNama(file.name, file.type);
    const rec = await simpanRekamanDariBlob({
      judul,
      folderId: ui.pref.folderId || 'umum',
      durasi: decoded.durasi,
      mime,
      format: 'impor',
      sampleRate: decoded.sampleRate,
      channels: decoded.numberOfChannels,
      metadata: { judul },
      trim: { mulai: 0, akhir: decoded.durasi },
      sumber: 'impor',
    }, file, peaks);
    await muatData({ rerender: false });
    toast(tr('Audio berhasil diimpor'));
    await bukaDetail(rec.id);
  } catch {
    toast(tr('Audio gagal disimpan. Periksa sisa penyimpanan perangkat.'));
  }
}

async function eksporAsli() {
  const r = ui.selected;
  if (!r) return;
  const blob = await ambilBlobRekaman(r.id);
  if (!blob) { toast(tr('Berkas audio tidak ditemukan')); return; }
  await simpanBerkasPerangkat(`${namaFileAman(r.judul)}.${ekstensiDariMime(r.mime)}`, blob, r.mime);
  toast(tr('Audio disimpan ke perangkat'));
}

async function eksporWav() {
  const r = (await simpanTitikTrim()) || ui.selected;
  if (!r) return;
  const blob = await ambilBlobRekaman(r.id);
  if (!blob) return;
  toast(tr('Menyiapkan WAV…'));
  try {
    const hasil = await prosesAudioKeWav(blob, { mulai: r.trim.mulai, akhir: r.trim.akhir });
    await simpanBerkasPerangkat(`${namaFileAman(r.judul)}.wav`, hasil.blob, 'audio/wav');
    toast(tr('WAV disimpan ke perangkat'));
  } catch { toast(tr('WAV tidak dapat dibuat')); }
}

async function eksporJson() {
  const r = ui.selected;
  if (!r) return;
  const obj = { aplikasi: 'Hara Voice Recorder', versi: 1, diekspor: new Date().toISOString(), rekaman: r };
  await simpanBerkasPerangkat(`${namaFileAman(r.judul)}.json`, JSON.stringify(obj, null, 2), 'application/json');
  toast(tr('Metadata JSON disimpan'));
}

async function keAudioEditor() {
  const r = (await simpanTitikTrim()) || ui.selected;
  if (!r) return;
  const media = await ambilMediaRekaman(r.id);
  if (!media?.blob) { toast(tr('Berkas audio tidak ditemukan')); return; }
  try {
    const m = await import('../audio-editor/simpan.js?v=20261216024527');
    const handoff = await m.buatHandoffAudioEditor({ ...r }, media.blob, media.peaks || []);
    try { localStorage.setItem('hara.v1.audio-editor.aktif', handoff.id); } catch { /* privat */ }
    toast(tr('Dikirim ke Audio Editor'));
    go('audio-editor');
  } catch (e) {
    toast(tr('Audio Editor tidak dapat dibuka'));
  }
}

async function keCatatan() {
  const r = ui.selected;
  if (!r) return;
  if (r.noteId) {
    const n = Array.isArray(state.notes) ? state.notes.find(x => x.id === r.noteId && !x.deletedAt) : null;
    if (n) { openNote(n.id); return; }
  }
  const blob = await ambilBlobRekaman(r.id);
  if (!blob) { toast(tr('Berkas audio tidak ditemukan')); return; }
  toast(tr('Menyiapkan catatan…'));
  try {
    const blobId = `vr_note_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    await simpanBlob(blobId, blob);
    const n = makeNote({ title: r.judul });
    const isiCatatan = String(r.catatan || '').trim();
    const marks = normalisasiBookmarks(r.bookmarks, r.durasi).map(b => ({ t: b.t, teks: b.label }));
    n.blocks = [
      ...(isiCatatan ? [makeBlock({ type: 'p', content: esc(isiCatatan).replace(/\n/g, '<br>') })] : []),
      makeBlock({
        type: 'audio',
        content: '',
        meta: {
          blobId,
          duration: Math.round(r.durasi),
          title: r.judul,
          marks,
          transcript: [],
        },
      }),
      makeBlock({ type: 'p', content: '' }),
    ];
    touch(n);
    state.seq++;
    state.notes.unshift(n);
    save();
    ui.selected = await perbaruiRekaman(r.id, { noteId: n.id });
    await muatData({ rerender: false });
    toast(tr('Catatan tertaut dibuat'));
    openNote(n.id);
  } catch (e) {
    toast(tr('Catatan tidak dapat dibuat'));
  }
}

async function hapusTerpilih(id) {
  const r = await ambilRekaman(id);
  await hapusRekaman(id);
  if (ui.selected?.id === id) {
    if (ui.audio) { try { ui.audio.pause(); } catch { /* abaikan */ } }
    ui.selected = null;
    ui.media = null;
  }
  ui.konfirmasi = null;
  await muatData({ rerender: false });
  toast(tr('Rekaman dihapus'));
  renderUlang();
  return r;
}

async function tambahFolderUi() {
  const nama = document.getElementById('vr-folder-nama')?.value || '';
  const f = await tambahFolderRekaman(nama);
  if (f) {
    ui.filterFolder = f.id;
    await muatData({ rerender: false });
    toast(tr('Folder ditambahkan'));
    renderUlang();
  } else toast(tr('Nama folder belum diisi'));
}

async function gantiNamaFolderUi(id) {
  const nama = document.getElementById(`vr-folder-rename-${id}`)?.value || '';
  const f = await gantiNamaFolderRekaman(id, nama);
  if (!f) { toast(tr('Nama folder belum diisi')); return; }
  await muatData({ rerender: false });
  toast(tr('Nama folder disimpan'));
  renderUlang();
}

async function mintaPersistenUi() {
  const hasil = await mintaPenyimpananPersisten();
  if (hasil === null) toast(tr('Penyimpanan persisten tidak didukung browser ini'));
  else toast(hasil ? tr('Penyimpanan persisten diaktifkan') : tr('Penyimpanan persisten belum diizinkan'));
  await muatData({ rerender: false });
  renderUlang();
}

function lakukanKonfirmasi() {
  const k = ui.konfirmasi;
  if (!k) return;
  if (k.aksi === 'hapus') { hapusTerpilih(k.id); return; }
  if (k.aksi === 'batal-rekam') {
    ui.konfirmasi = null;
    hentikanRekam(false).then(() => { toast(tr('Rekaman dibuang')); renderUlang(); });
    return;
  }
  if (k.aksi === 'hapus-folder') {
    hapusFolderRekaman(k.id).then(() => { ui.konfirmasi = null; muatData(); toast(tr('Folder dihapus')); });
    return;
  }
  ui.konfirmasi = null;
  renderUlang();
}

function handleClick(e) {
  const b = e.target.closest('[data-vr]');
  if (!b) return;
  const aksi = b.dataset.vr;
  const id = b.dataset.id;
  if (aksi === 'mulai') mulaiDariUi();
  else if (aksi === 'jeda') { jedaRekam(); renderUlang(); }
  else if (aksi === 'lanjut') { lanjutRekam().then(renderUlang); }
  else if (aksi === 'stop') { hentikanRekam(true); }
  else if (aksi === 'batal-rekam') {
    ui.konfirmasi = { aksi: 'batal-rekam', judul: tr('Buang rekaman ini?'), teks: tr('Audio yang sedang direkam akan dihapus dan tidak dapat dikembalikan.'), label: tr('Buang rekaman') };
    renderUlang();
  } else if (aksi === 'bookmark-live') bookmarkLive();
  else if (aksi === 'buka') bukaDetail(id);
  else if (aksi === 'putar-kartu') bukaDetail(id, { putar: true });
  else if (aksi === 'tutup-detail') tutupDetail();
  else if (aksi === 'tab') { ui.tab = b.dataset.tab; renderUlang(); }
  else if (aksi === 'toggle-play') togglePutar();
  else if (aksi === 'mundur') seekKe((ui.audio?.currentTime || 0) - 10);
  else if (aksi === 'maju') seekKe((ui.audio?.currentTime || 0) + 10);
  else if (aksi === 'seek-bm') seekKe(Number(b.dataset.t));
  else if (aksi === 'bm-prev') lompatPenanda(-1);
  else if (aksi === 'bm-next') lompatPenanda(1);
  else if (aksi === 'bookmark-tambah') bookmarkTambah();
  else if (aksi === 'simpan-identitas') simpanIdentitas();
  else if (aksi === 'simpan-catatan') simpanCatatan();
  else if (aksi === 'simpan-meta') simpanMetadata();
  else if (aksi === 'favorit') {
    const sumber = ui.selected?.id === id ? ui.selected : getRec(id);
    perbaruiRekaman(id, { favorit: !sumber?.favorit }).then(muatData);
  }
  else if (aksi === 'trim-preview') {
    simpanTitikTrim().then(r => {
      if (!r || !ui.audio) return;
      ui.trimPreview = !ui.trimPreview;
      if (ui.trimPreview) {
        try { ui.audio.currentTime = r.trim.mulai; } catch { /* metadata belum siap */ }
        ui.audio.play().catch(() => {});
      } else ui.audio.pause();
      renderUlang();
    });
  } else if (aksi === 'trim-reset') {
    if (ui.selected) perbaruiRekaman(ui.selected.id, { trim: { mulai: 0, akhir: ui.selected.durasi } }).then(r => { ui.selected = r; renderUlang(); });
  } else if (aksi === 'trim-dari-putar') titikTrimDariPosisi(b.dataset.titik);
  else if (aksi === 'trim-simpan') prosesDanSimpan({ noise: false });
  else if (aksi === 'noise-simpan') prosesDanSimpan({ noise: true });
  else if (aksi === 'ekspor-asli') eksporAsli();
  else if (aksi === 'ekspor-wav') eksporWav();
  else if (aksi === 'ekspor-json') eksporJson();
  else if (aksi === 'bagikan') bagikanAudio();
  else if (aksi === 'ke-editor') keAudioEditor();
  else if (aksi === 'ke-catatan') keCatatan();
  else if (aksi === 'hapus') {
    const r = getRec(id);
    ui.konfirmasi = { aksi: 'hapus', id, judul: tr('Hapus rekaman?'), teks: tr('Audio dan catatan penanda di dalamnya akan dihapus permanen. Catatan Hara yang sudah dibuat tetap ada.'), label: tr('Hapus permanen') };
    renderUlang();
  } else if (aksi === 'bm-hapus') {
    const r = ui.selected;
    if (!r) return;
    const bms = r.bookmarks.filter(x => x.id !== id);
    perbaruiRekaman(r.id, { bookmarks: bms }).then(rec => { ui.selected = rec; muatData({ rerender: false }).then(renderUlang); });
  } else if (aksi === 'toggle-folder') { ui.kelolaFolder = !ui.kelolaFolder; renderUlang(); }
  else if (aksi === 'toggle-favorit') {
    ui.hanyaFavorit = !ui.hanyaFavorit;
    muatData({ rerender: false }).then(renderUlang);
  } else if (aksi === 'persist') mintaPersistenUi();
  else if (aksi === 'impor') document.getElementById('vr-file')?.click();
  else if (aksi === 'folder-tambah') tambahFolderUi();
  else if (aksi === 'folder-rename') gantiNamaFolderUi(id);
  else if (aksi === 'folder-hapus') {
    ui.konfirmasi = { aksi: 'hapus-folder', id, judul: tr('Hapus folder?'), teks: tr('Rekaman di folder ini dipindahkan ke Umum.'), label: tr('Hapus folder') };
    renderUlang();
  } else if (aksi === 'konfirmasi-batal') { ui.konfirmasi = null; renderUlang(); }
  else if (aksi === 'konfirmasi-ya') lakukanKonfirmasi();
}

function handleChange(e) {
  const t = e.target;
  if (t.id === 'vr-file') {
    const file = t.files?.[0];
    t.value = '';
    if (file) imporAudio(file);
    return;
  }
  if (t.matches('[data-vr-pref]')) {
    const k = t.dataset.vrPref;
    ui.pref[k] = k === 'durasiMaksMenit' ? Number(t.value) || 0 : t.value;
    simpanPrefRekaman({ [k]: ui.pref[k] });
    if (k === 'kualitas') {
      const q = KUALITAS_REKAMAN[ui.pref.kualitas] || KUALITAS_REKAMAN.standar;
      const est = document.getElementById('vr-est-size');
      if (est) est.innerHTML = `${esc(tr('Perkiraan ukuran'))}: <strong>${formatUkuran(estimasiUkuranAudio(60, q.bitrate))}</strong>/${esc(tr('menit'))}`;
    }
    return;
  }
  if (t.matches('[data-vr-pref-check]')) {
    const k = t.dataset.vrPrefCheck;
    ui.pref[k] = !!t.checked;
    simpanPrefRekaman({ [k]: !!t.checked });
    return;
  }
  if (t.matches('[data-vr-filter-folder]')) {
    ui.filterFolder = t.value;
    muatData({ rerender: false }).then(renderUlang);
    return;
  }
  if (t.matches('[data-vr-sort]')) {
    ui.sort = t.value;
    muatData({ rerender: false }).then(renderUlang);
    return;
  }
  if (t.id === 'vr-speed') {
    ui.pref.kecepatan = Number(t.value) || 1;
    if (ui.audio) ui.audio.playbackRate = ui.pref.kecepatan;
    simpanPrefRekaman({ kecepatan: ui.pref.kecepatan });
    return;
  }
  if (t.id === 'vr-trim-mulai' || t.id === 'vr-trim-akhir') {
    simpanTitikTrim().then(() => gambarSemua());
    return;
  }
  if (t.matches('[data-vr-bm-label]') && ui.selected) {
    const bmId = t.dataset.vrBmLabel;
    const bms = ui.selected.bookmarks.map(b => b.id === bmId ? { ...b, label: t.value } : b);
    perbaruiRekaman(ui.selected.id, { bookmarks: bms }).then(r => { ui.selected = r; });
  }
}

function handleInput(e) {
  const t = e.target;
  if (t.matches('[data-vr-search]')) {
    ui.kueri = t.value;
    if (ui.cariTimer) clearTimeout(ui.cariTimer);
    /* Debounce agar pengetikan tidak memicu baca IndexedDB per huruf. */
    ui.cariTimer = setTimeout(() => {
      ui.cariTimer = null;
      muatData({ rerender: false }).then(renderDaftarSaja);
    }, 140);
  }
}

function jebakFokusModal(e) {
  const panel = document.querySelector('.vr-confirm-wrap') || document.querySelector('[data-vr-modal]');
  if (!panel) return false;
  const semua = Array.from(panel.querySelectorAll('button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
    .filter(el => el.getAttribute('aria-hidden') !== 'true');
  if (!semua.length) return false;
  const pertama = semua[0];
  const terakhir = semua[semua.length - 1];
  const aktif = document.activeElement;
  if (!panel.contains(aktif)) { e.preventDefault(); pertama.focus(); return true; }
  if (e.shiftKey && aktif === pertama) { e.preventDefault(); terakhir.focus(); return true; }
  if (!e.shiftKey && aktif === terakhir) { e.preventDefault(); pertama.focus(); return true; }
  return false;
}

function tanganiPanahTab(e) {
  const tab = e.target?.closest?.('[role="tab"]');
  if (!tab || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return false;
  const tabs = Array.from(document.querySelectorAll('.vr-tabs [role="tab"]'));
  if (!tabs.length) return false;
  e.preventDefault();
  const i = tabs.indexOf(tab);
  const berikut = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
  tabs[berikut]?.click();
  document.getElementById(`vr-tab-${tabs[berikut]?.dataset.tab}`)?.focus();
  return true;
}

function handleKey(e) {
  if (e.key === 'Escape' && ui.konfirmasi) { ui.konfirmasi = null; renderUlang(); return; }
  if (e.key === 'Escape' && ui.selected) { tutupDetail(); return; }
  if (e.key === 'Tab' && (ui.selected || ui.konfirmasi)) { jebakFokusModal(e); return; }
  if (tanganiPanahTab(e)) return;
  if (e.target?.id === 'vr-wave' && ui.selected && ['ArrowLeft', 'ArrowRight', 'Home', 'End', ' '].includes(e.key)) {
    e.preventDefault();
    const t = ui.audio?.currentTime || 0;
    if (e.key === 'ArrowLeft') seekKe(t - 5);
    else if (e.key === 'ArrowRight') seekKe(t + 5);
    else if (e.key === 'Home') seekKe(0);
    else if (e.key === 'End') seekKe(ui.selected.durasi);
    else togglePutar();
  }
}

function pasangKanvasKlik() {
  let scrubbing = false;
  let pointerId = null;
  const dariPointer = e => {
    const wave = document.getElementById('vr-wave');
    if (!wave || !ui.selected) return;
    seekKe(detikDariPosisi(wave, e.clientX, ui.selected.durasi));
  };
  document.addEventListener('pointerdown', e => {
    const wave = e.target.closest?.('#vr-wave');
    if (!wave || !ui.selected) return;
    scrubbing = true;
    pointerId = e.pointerId;
    try { wave.setPointerCapture?.(e.pointerId); } catch { /* pointer lama */ }
    dariPointer(e);
  });
  document.addEventListener('pointermove', e => {
    if (!scrubbing || e.pointerId !== pointerId) return;
    if (e.pointerType === 'mouse' && e.buttons === 0) { scrubbing = false; return; }
    dariPointer(e);
  });
  const berhenti = e => {
    if (e.pointerId !== pointerId) return;
    scrubbing = false;
    pointerId = null;
  };
  document.addEventListener('pointerup', berhenti);
  document.addEventListener('pointercancel', berhenti);
}

function perbaruiStatusRekamDom(d = {}) {
  const timer = document.getElementById('vr-timer');
  if (timer) timer.textContent = formatWaktu(d.elapsed || 0, { milidetik: true });
  const level = Math.max(0, Math.min(1, Number(d.level) || 0));
  const puncak = Math.max(0, Math.min(1, Number(d.puncak) || 0));
  const isi = document.getElementById('vr-level-fill');
  if (isi) isi.style.width = `${Math.round(level * 100)}%`;
  const garis = document.getElementById('vr-level-peak');
  if (garis) garis.style.left = `${Math.round(puncak * 100)}%`;
  const meter = document.getElementById('vr-level');
  if (meter) meter.setAttribute('aria-valuenow', String(Math.round(level * 100)));
  const ukuran = document.getElementById('vr-rec-size');
  if (ukuran) ukuran.textContent = formatUkuran(d.ukuran || 0);
}

function perbaruiChipRekam() {
  if (typeof document === 'undefined') return;
  let chip = document.getElementById('vr-rec-chip');
  const s = statusPerekam();
  const aktif = s.status !== STATUS_REKAM.IDLE;
  const root = document.getElementById('vr-root');
  if (!aktif || root) { if (chip) chip.hidden = true; return; }
  if (!chip) {
    chip = document.createElement('div');
    chip.id = 'vr-rec-chip';
    chip.className = 'vr-rec-chip';
    chip.setAttribute('role', 'group');
    chip.setAttribute('aria-label', tr('Perekaman aktif'));
    chip.innerHTML = `<span class="vr-rec-dot on" aria-hidden="true"></span><span class="vr-chip-time mono" role="status" aria-live="polite"></span><button type="button" data-vr-chip="bookmark">${esc(tr('Tandai'))}</button><button type="button" data-vr-chip="stop">${esc(tr('Selesai'))}</button>`;
    chip.addEventListener('click', e => {
      const b = e.target.closest('[data-vr-chip]');
      if (!b) return;
      if (b.dataset.vrChip === 'bookmark') { tambahBookmarkRekam(); toast(tr('Penanda ditambahkan')); }
      else if (b.dataset.vrChip === 'stop') hentikanRekam(true);
    });
    document.body.appendChild(chip);
  }
  chip.hidden = false;
  const waktu = chip.querySelector('.vr-chip-time');
  if (waktu) waktu.textContent = formatWaktu(s.elapsed, { milidetik: true });
}

export function tampilkanChipRekaman() {
  perbaruiChipRekam();
}

export function hentikanPemutarRekaman() {
  urutanDetail++;
  lepasPemutar();
  ui.trimPreview = false;
}

export function tanganiKembaliRekaman() {
  if (ui.konfirmasi) { ui.konfirmasi = null; renderUlang(); return true; }
  if (ui.selected) { tutupDetail(); return true; }
  return false;
}

export function ambilKonteksRekaman() {
  const s = statusPerekam();
  return {
    modul: 'rekaman',
    namaModul: 'Voice Recorder',
    terkunci: false,
    state: {
      status: s.status,
      jumlah: ui.daftar.length,
      durasiTotal: Math.round(ui.daftar.reduce((a, r) => a + (r.durasi || 0), 0)),
    },
    selection: ui.selected ? { jenis: 'rekaman', id: ui.selected.id, judul: ui.selected.judul, ekstra: { durasi: ui.selected.durasi, jumlahPenanda: ui.selected.bookmarks.length } } : null,
    chips: [
      { id: 'vr-ringkas', label: 'Ringkas pustaka suara', prompt: 'Ringkas pustaka Voice Recorder-ku' },
      { id: 'vr-catat', label: 'Rekam ide baru', prompt: 'Buka Voice Recorder' },
    ],
  };
}

let terpasang = false;
export function pasangEventRekaman() {
  if (terpasang || typeof document === 'undefined') return;
  terpasang = true;
  document.addEventListener('click', handleClick);
  document.addEventListener('change', handleChange);
  document.addEventListener('input', handleInput);
  document.addEventListener('keydown', handleKey);
  pasangKanvasKlik();
  window.addEventListener('hara:perekam-update', e => {
    const d = e.detail || {};
    /* Chip global berada di luar #vr-root, jadi wajib disegarkan untuk setiap
       peristiwa — terutama 'selesai' saat pengguna sedang di layar lain. */
    perbaruiChipRekam();
    perbaruiStatusRekamDom(d);
    if (d.jenis === 'detak') { gambarSemua(); return; }
    if (d.jenis === 'bookmark') {
      const c = document.getElementById('vr-bm-count');
      if (c) c.textContent = String(d.bookmarks?.length || 0);
      return;
    }
    if (d.jenis === 'peringatan-batas') {
      toast(tr('Sisa waktu perekaman kurang dari 1 menit'));
      return;
    }
    if (d.jenis === 'selesai') {
      if (d.disimpan) {
        if (d.alasan === 'batas') toast(tr('Batas durasi tercapai. Rekaman disimpan otomatis.'));
        else if (d.alasan === 'latar') toast(tr('Rekaman disimpan otomatis saat aplikasi ditinggalkan.'));
        else if (d.alasan === 'galat') toast(tr('Perekaman sempat bermasalah; bagian yang terekam tetap disimpan.'));
        else if (d.alasan === 'track-berakhir') toast(tr('Mikrofon berhenti; bagian yang terekam tetap disimpan.'));
        else toast(tr('Rekaman tersimpan'));
      } else if (d.alasan !== 'buang') toast(d.galat || tr('Tidak ada audio yang berhasil disimpan'));
      muatData({ rerender: true });
      return;
    }
    if (d.jenis === 'galat') {
      toast(d.pesan ? `${tr('Perekaman bermasalah')}: ${String(d.pesan).slice(0, 120)}` : tr('Perekaman bermasalah'));
    }
    if (document.getElementById('vr-root')) renderUlang();
  });
  window.addEventListener('resize', gambarSemua);
}