/* Layar Voice Recorder Hara: perekaman, waveform, pustaka, bookmark, catatan,
   trim non-destruktif, metadata, ekspor, dan handoff ke Audio Editor. */

import { esc } from '../core/dom.js?v=20261216024527';
import { t as tr } from '../core/i18n.js?v=20261216024527';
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
  ambilMediaRekaman,
  ambilRekaman,
  daftarRekaman,
  gantiNamaFolderRekaman,
  hapusFolderRekaman,
  hapusRekaman,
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
  pref: { format: 'webm-opus', kualitas: 'standar', folderId: 'umum', kecepatan: 1 },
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
  renderSeq: 0,
};

const idUnik = (p = 'vrx') => `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
const tgl = ts => {
  try { return new Date(ts).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }); }
  catch { return ''; }
};
const getRec = id => ui.daftar.find(r => r.id === id) || null;

function durasiTampil(detik) {
  return formatWaktu(detik || 0);
}

async function muatData({ rerender = true } = {}) {
  const st = await muatStateRekaman();
  ui.folder = st.folder || [];
  ui.pref = { ...ui.pref, ...(st.pref || {}) };
  ui.daftar = await daftarRekaman({ folderId: ui.filterFolder, kueri: ui.kueri, urut: ui.sort });
  if (ui.selected) ui.selected = ui.daftar.find(r => r.id === ui.selected.id) || null;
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

function opsiFolder(terpilih) {
  return ui.folder.map(f => `<option value="${esc(f.id)}" ${f.id === terpilih ? 'selected' : ''}>${esc(f.nama)}</option>`).join('');
}

function opsiFormat() {
  const dukungan = formatDidukung();
  return dukungan.map(f => `<option value="${esc(f.id)}" ${ui.pref.format === f.id ? 'selected' : ''} ${f.didukung ? '' : 'disabled'}>${esc(f.label)}${f.didukung ? '' : ` (${esc(tr('tidak didukung'))})`}</option>`).join('');
}

function opsiKualitas() {
  return Object.entries(KUALITAS_REKAMAN).map(([id, q]) => `<option value="${esc(id)}" ${ui.pref.kualitas === id ? 'selected' : ''}>${esc(tr(q.label))} · ${esc(q.deskripsi)}</option>`).join('');
}

function perekamHtml() {
  const s = statusPerekam();
  const aktif = s.status !== STATUS_REKAM.IDLE;
  const jeda = s.status === STATUS_REKAM.JEDA;
  const menyimpan = s.status === STATUS_REKAM.MENYIMPAN;
  const statusTeks = s.status === STATUS_REKAM.REKAM ? tr('Merekam') : jeda ? tr('Jeda') : menyimpan ? tr('Menyimpan…') : tr('Siap merekam');
  const didukung = dukungPerekaman();
  const kontrolAktif = menyimpan
    ? `<p class="vr-note">${esc(tr('Menyimpan rekaman ke penyimpanan lokal…'))}</p>`
    : `<div class="vr-rec-controls">
      <button type="button" class="vr-btn vr-btn-sec" data-vr="${jeda ? 'lanjut' : 'jeda'}">${esc(jeda ? tr('Lanjutkan') : tr('Jeda'))}</button>
      <button type="button" class="vr-btn vr-btn-pri" data-vr="stop"><svg class="ico-sm"><use href="#i-check2"/></svg>${esc(tr('Selesai & simpan'))}</button>
      <button type="button" class="vr-btn vr-btn-danger" data-vr="batal-rekam">${esc(tr('Buang'))}</button>
    </div>`;
  return `<section class="vr-card vr-recorder ${aktif ? 'aktif' : ''} ${jeda ? 'jeda' : ''}" aria-label="${esc(tr('Perekam suara'))}">
    <div class="vr-rec-head">
      <div class="vr-rec-status"><span class="vr-rec-dot ${aktif && !jeda ? 'on' : ''}" aria-hidden="true"></span><strong>${esc(statusTeks)}</strong></div>
      <div class="vr-timer mono" id="vr-timer" aria-live="polite">${formatWaktu(s.elapsed, { milidetik: true })}</div>
    </div>
    <canvas class="vr-live-wave" id="vr-live-wave" height="96" role="img" aria-label="${esc(tr('Visualisasi waveform perekaman'))}"></canvas>
    ${aktif ? `<div class="vr-rec-bookmark">
      <input type="text" class="vr-input" id="vr-bm-live-label" maxlength="160" placeholder="${esc(tr('Label penanda (opsional)'))}">
      <button type="button" class="vr-btn vr-btn-sec" data-vr="bookmark-live"><svg class="ico-sm"><use href="#i-bookmark"/></svg>${esc(tr('Tandai'))} <span class="vr-badge" id="vr-bm-count">${s.bookmarks.length}</span></button>
    </div>
    ${kontrolAktif}` : `<div class="vr-rec-setup">
      <label class="vr-field vr-field-wide"><span>${esc(tr('Judul rekaman'))}</span><input type="text" class="vr-input" id="vr-rec-title" maxlength="180" placeholder="${esc(tr('Otomatis dari tanggal & waktu'))}"></label>
      <label class="vr-field"><span>${esc(tr('Folder'))}</span><select class="vr-input" id="vr-rec-folder">${opsiFolder(ui.pref.folderId)}</select></label>
      <label class="vr-field"><span>${esc(tr('Format'))}</span><select class="vr-input" data-vr-pref="format">${opsiFormat()}</select></label>
      <label class="vr-field"><span>${esc(tr('Kualitas'))}</span><select class="vr-input" data-vr-pref="kualitas">${opsiKualitas()}</select></label>
      <details class="vr-advanced">
        <summary>${esc(tr('Pengolahan input'))}</summary>
        <label class="vr-check"><input type="checkbox" data-vr-pref-check="echoCancellation" ${ui.pref.echoCancellation ? 'checked' : ''}> ${esc(tr('Peredam gema'))}</label>
        <label class="vr-check"><input type="checkbox" data-vr-pref-check="noiseSuppression" ${ui.pref.noiseSuppression ? 'checked' : ''}> ${esc(tr('Peredam bising perangkat'))}</label>
        <label class="vr-check"><input type="checkbox" data-vr-pref-check="autoGainControl" ${ui.pref.autoGainControl ? 'checked' : ''}> ${esc(tr('Penguatan otomatis'))}</label>
      </details>
      <button type="button" class="vr-btn-record" data-vr="mulai" ${didukung ? '' : 'disabled'} aria-label="${esc(tr('Mulai merekam'))}"><span class="vr-rec-circle"></span></button>
      <p class="vr-note">${didukung ? esc(tr('Audio diproses dan disimpan lokal. Rekaman dijeda/disimpan otomatis saat aplikasi ditinggalkan.')) : esc(tr('Browser/WebView ini belum mendukung perekaman mikrofon.'))}</p>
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
      <span class="vr-item-sub">${esc(f?.nama || tr('Umum'))} · ${durasiTampil(r.durasi)} · ${formatUkuran(r.ukuran)} · ${esc(tgl(r.dibuat))}</span>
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
    return `<div class="vr-empty"><svg class="vr-empty-ico"><use href="#i-mic"/></svg><strong>${esc(tr('Belum ada rekaman'))}</strong><p>${esc(tr('Mulai dari tombol rekam di atas. Semua audio tetap berada di perangkat ini.'))}</p></div>`;
  }
  return ui.daftar.map(kartuHtml).join('');
}

function pustakaHtml() {
  return `<section class="vr-library">
    <div class="vr-section-head">
      <div><h2>${esc(tr('Pustaka rekaman'))}</h2><p>${ui.daftar.length} ${esc(tr('rekaman'))}</p></div>
      <button type="button" class="vr-btn vr-btn-sec" data-vr="toggle-folder"><svg class="ico-sm"><use href="#i-folder"/></svg>${esc(tr('Folder'))}</button>
    </div>
    ${ui.kelolaFolder ? `<div class="vr-folder-panel">
      <div class="vr-row">
        <input type="text" class="vr-input" id="vr-folder-nama" maxlength="60" placeholder="${esc(tr('Nama folder baru'))}">
        <button type="button" class="vr-btn vr-btn-pri" data-vr="folder-tambah">${esc(tr('Tambah'))}</button>
      </div>
      <div class="vr-folder-list">${ui.folder.map(f => `<span class="vr-folder-row"><span>${esc(f.nama)}</span>${FOLDER_REKAMAN_DEFAULT.some(d => d.id === f.id) ? `<em>${esc(tr('bawaan'))}</em>` : `<button type="button" class="vr-link-danger" data-vr="folder-hapus" data-id="${esc(f.id)}">${esc(tr('Hapus'))}</button>`}</span>`).join('')}</div>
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
      <button type="button" class="vr-btn vr-btn-sec" data-vr="favorit" data-id="${esc(r.id)}">${esc(r.favorit ? tr('Hapus favorit') : tr('Favorit'))}</button>
    </div>
  </div>`;
}

function tabPutarHtml(r) {
  const dur = r.durasi || 0;
  const t = ui.audio && Number.isFinite(ui.audio.currentTime) ? ui.audio.currentTime : 0;
  const speed = ui.pref.kecepatan || 1;
  const bms = normalisasiBookmarks(r.bookmarks, dur);
  return `<div class="vr-player">
    <canvas class="vr-wave" id="vr-wave" height="112" tabindex="0" role="slider" aria-label="${esc(tr('Posisi putar'))}" aria-valuemin="0" aria-valuemax="${Math.round(dur)}" aria-valuenow="${Math.round(t)}"></canvas>
    <div class="vr-time"><span id="vr-time-now" class="mono">${formatWaktu(t)}</span><span id="vr-time-total" class="mono">${formatWaktu(dur)}</span></div>
    <div class="vr-transport">
      <button type="button" class="vr-btn vr-btn-sec" data-vr="mundur" aria-label="${esc(tr('Mundur 10 detik'))}">−10 dtk</button>
      <button type="button" class="vr-btn vr-btn-play" id="vr-btn-play" data-vr="toggle-play" aria-label="${esc(tr('Putar'))}"><svg class="ico"><use href="#i-play"/></svg></button>
      <button type="button" class="vr-btn vr-btn-sec" data-vr="maju" aria-label="${esc(tr('Maju 10 detik'))}">+10 dtk</button>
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
      <div><dt>${esc(tr('Kualitas'))}</dt><dd>${esc(r.kualitas)} · ${r.bitrate ? `${Math.round(r.bitrate / 1000)} kbps` : '—'}</dd></div>
      <div><dt>${esc(tr('Ukuran'))}</dt><dd>${formatUkuran(r.ukuran)}</dd></div>
      <div><dt>${esc(tr('Dibuat'))}</dt><dd>${esc(new Date(r.dibuat).toLocaleString('id-ID'))}</dd></div>
      <div><dt>${esc(tr('Diubah'))}</dt><dd>${esc(new Date(r.diubah).toLocaleString('id-ID'))}</dd></div>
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
    <section class="vr-modal" role="dialog" aria-modal="true" aria-label="${esc(r.judul)}">
      <header class="vr-modal-head">
        <div class="vr-modal-title"><h2>${esc(r.judul)}</h2><p>${durasiTampil(r.durasi)} · ${formatUkuran(r.ukuran)} · ${esc(r.mime)}</p></div>
        <button type="button" class="vr-icon-btn" data-vr="tutup-detail" aria-label="${esc(tr('Tutup'))}"><svg class="ico"><use href="#i-x"/></svg></button>
      </header>
      <div class="vr-modal-body">
        <details class="vr-details" ${tab === 'meta' ? 'open' : ''}><summary>${esc(tr('Nama & folder'))}</summary>${formIdentitasHtml(r)}</details>
        <div class="vr-tabs" role="tablist">
          ${[['putar', tr('Putar')], ['catatan', tr('Catatan')], ['trim', tr('Trim & ekspor')], ['meta', tr('Metadata')]].map(([id, label]) => `<button type="button" class="vr-tab ${tab === id ? 'on' : ''}" data-vr="tab" data-tab="${id}" role="tab" aria-selected="${tab === id}">${esc(label)}</button>`).join('')}
        </div>
        ${tab === 'putar' ? tabPutarHtml(r) : tab === 'catatan' ? tabCatatanHtml(r) : tab === 'trim' ? tabTrimHtml(r) : tabMetaHtml(r)}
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

function renderUlang() {
  const root = document.getElementById('vr-root');
  if (!root) return;
  ui.renderSeq++;
  root.innerHTML = ui.siap ? isiRoot() : `<div class="vr-root"><div class="vr-empty">${esc(tr('Memuat Voice Recorder…'))}</div></div>`;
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
      a.currentTime = Math.min(r.trim?.mulai || 0, r.durasi || 0);
    }
    perbaruiPemutarDom();
  });
  a.addEventListener('play', perbaruiPemutarDom);
  a.addEventListener('pause', perbaruiPemutarDom);
  a.addEventListener('ended', () => { ui.trimPreview = false; perbaruiPemutarDom(); });
  ui.audio = a;
  return a;
}

function pasangMedia(rec, media) {
  const a = pastikanAudio();
  if (!a) return;
  if (ui.audioUrl) { try { URL.revokeObjectURL(ui.audioUrl); } catch { /* abaikan */ } }
  ui.audioUrl = media?.blob ? URL.createObjectURL(media.blob) : '';
  a.src = ui.audioUrl;
  a.playbackRate = Number(ui.pref.kecepatan) || 1;
  try { a.preservesPitch = true; } catch { /* abaikan */ }
  a.load();
  ui.media = media;
  ui.trimPreview = false;
}

async function bukaDetail(id, { putar = false } = {}) {
  const rec = await ambilRekaman(id);
  if (!rec) { toast(tr('Rekaman tidak ditemukan')); return; }
  ui.selected = rec;
  ui.tab = 'putar';
  ui.media = null;
  renderUlang();
  const media = await ambilMediaRekaman(id);
  ui.media = media || { blob: null, peaks: [] };
  if (ui.audio) { try { ui.audio.pause(); } catch { /* abaikan */ } }
  pasangMedia(rec, ui.media);
  renderUlang();
  if (!ui.media.peaks?.length && ui.media.blob) {
    dekodeBlobAudio(ui.media.blob).then(async decoded => {
      const peaks = decoded.channels.length ? normalisasiPeaks(buatPeaks(decoded.channels, 360), 360) : [];
      if (peaks.length) {
        await simpanMediaRekaman(id, ui.media.blob, peaks);
        if (ui.selected?.id === id) { ui.media.peaks = peaks; renderUlang(); }
      }
    }).catch(() => {});
  }
  if (putar && ui.audio) {
    try { await ui.audio.play(); } catch { /* autoplay ditolak; pengguna bisa tekan play */ }
  }
}

function tutupDetail() {
  if (ui.audio) { try { ui.audio.pause(); } catch { /* abaikan */ } }
  ui.selected = null;
  ui.media = null;
  ui.trimPreview = false;
  ui.konfirmasi = null;
  renderUlang();
}

async function togglePutar() {
  const a = pastikanAudio();
  if (!a || !ui.selected) return;
  if (!a.src && ui.media?.blob) pasangMedia(ui.selected, ui.media);
  if (a.paused || a.ended) {
    const mulai = ui.selected.trim?.mulai || 0;
    if (ui.trimPreview && a.currentTime < mulai) a.currentTime = mulai;
    try { await a.play(); } catch { toast(tr('Pemutaran tidak dapat dimulai')); }
  } else a.pause();
  perbaruiPemutarDom();
}

function seekKe(detik) {
  const a = pastikanAudio();
  if (!a || !ui.selected) return;
  a.currentTime = Math.max(0, Math.min(ui.selected.durasi || 0, Number(detik) || 0));
  perbaruiPemutarDom();
}

async function mulaiDariUi() {
  if (!dukungPerekaman()) { toast(tr('Perekam suara tidak tersedia di browser ini')); return; }
  const judul = document.getElementById('vr-rec-title')?.value || '';
  const folderId = document.getElementById('vr-rec-folder')?.value || ui.pref.folderId;
  try {
    const hasil = await mulaiRekam({
      judul,
      folderId,
      format: ui.pref.format,
      kualitas: ui.pref.kualitas,
      echoCancellation: ui.pref.echoCancellation,
      noiseSuppression: ui.pref.noiseSuppression,
      autoGainControl: ui.pref.autoGainControl,
    });
    if (hasil?.fallback) toast(tr('Format pilihan tidak didukung; memakai codec yang tersedia'));
    renderUlang();
  } catch (e) {
    toast(tr('Izin mikrofon ditolak atau perekam tidak dapat dimulai'));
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
  try {
    const hasil = await prosesAudioKeWav(blob, {
      mulai: r.trim.mulai,
      akhir: r.trim.akhir,
      noiseReduction: noise,
    });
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
  } catch (e) {
    toast(tr('Audio tidak dapat diproses di perangkat ini'));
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
    const n = state.notes.find(x => x.id === r.noteId && !x.deletedAt);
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
  else if (aksi === 'bookmark-tambah') bookmarkTambah();
  else if (aksi === 'simpan-identitas') simpanIdentitas();
  else if (aksi === 'simpan-catatan') simpanCatatan();
  else if (aksi === 'simpan-meta') simpanMetadata();
  else if (aksi === 'favorit') perbaruiRekaman(id, { favorit: !getRec(id)?.favorit }).then(muatData);
  else if (aksi === 'trim-preview') {
    simpanTitikTrim().then(r => {
      if (!r || !ui.audio) return;
      ui.trimPreview = !ui.trimPreview;
      if (ui.trimPreview) { ui.audio.currentTime = r.trim.mulai; ui.audio.play().catch(() => {}); }
      else ui.audio.pause();
      renderUlang();
    });
  } else if (aksi === 'trim-reset') {
    if (ui.selected) perbaruiRekaman(ui.selected.id, { trim: { mulai: 0, akhir: ui.selected.durasi } }).then(r => { ui.selected = r; renderUlang(); });
  } else if (aksi === 'trim-simpan') prosesDanSimpan({ noise: false });
  else if (aksi === 'noise-simpan') prosesDanSimpan({ noise: true });
  else if (aksi === 'ekspor-asli') eksporAsli();
  else if (aksi === 'ekspor-wav') eksporWav();
  else if (aksi === 'ekspor-json') eksporJson();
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
  else if (aksi === 'folder-tambah') tambahFolderUi();
  else if (aksi === 'folder-hapus') {
    ui.konfirmasi = { aksi: 'hapus-folder', id, judul: tr('Hapus folder?'), teks: tr('Rekaman di folder ini dipindahkan ke Umum.'), label: tr('Hapus folder') };
    renderUlang();
  } else if (aksi === 'konfirmasi-batal') { ui.konfirmasi = null; renderUlang(); }
  else if (aksi === 'konfirmasi-ya') lakukanKonfirmasi();
}

function handleChange(e) {
  const t = e.target;
  if (t.matches('[data-vr-pref]')) {
    const k = t.dataset.vrPref;
    ui.pref[k] = t.value;
    simpanPrefRekaman({ [k]: t.value });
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
    muatData({ rerender: false }).then(renderDaftarSaja);
  }
}

function handleKey(e) {
  if (e.key === 'Escape' && ui.konfirmasi) { ui.konfirmasi = null; renderUlang(); return; }
  if (e.key === 'Escape' && ui.selected) { tutupDetail(); return; }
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
  document.addEventListener('pointerdown', e => {
    const wave = e.target.closest?.('#vr-wave');
    if (!wave || !ui.selected) return;
    const t = detikDariPosisi(wave, e.clientX, ui.selected.durasi);
    seekKe(t);
  });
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
    chip.innerHTML = `<span class="vr-rec-dot on"></span><span class="vr-chip-time mono"></span><button type="button" data-vr-chip="bookmark">${esc(tr('Tandai'))}</button><button type="button" data-vr-chip="stop">${esc(tr('Selesai'))}</button>`;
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
  if (ui.audio) { try { ui.audio.pause(); } catch { /* abaikan */ } }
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
    const timer = document.getElementById('vr-timer');
    if (timer) timer.textContent = formatWaktu(d.elapsed || 0, { milidetik: true });
    if (d.jenis === 'detak') { gambarSemua(); return; }
    if (d.jenis === 'mulai') { gambarSemua(); return; }
    if (d.jenis === 'selesai') {
      if (d.disimpan) toast(tr('Rekaman tersimpan'));
      muatData({ rerender: true });
      return;
    }
    if (d.jenis === 'galat') toast(tr('Perekaman bermasalah'));
    if (document.getElementById('vr-root')) renderUlang();
  });
  window.addEventListener('resize', gambarSemua);
}