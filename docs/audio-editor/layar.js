/* Layar Audio Editor ringan Hara — target ekspor Voice Recorder.
   Editor bersifat non-destruktif: trim, gain, fade, normalize, reduksi bising
   sederhana; hasil akhir diekspor sebagai WAV atau dikembalikan ke Voice Recorder. */

import { esc } from '../core/dom.js?v=20261216024527';
import { t as tr } from '../core/i18n.js?v=20261216024527';
import { go } from '../core/router.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { simpanBerkasPerangkat } from '../core/unduh-berkas.js?v=20261216024527';
import { formatWaktu, formatUkuran, namaFileAman, normalisasiPeaks } from '../rekaman/audio.js?v=20261216024527';
import { dekodeBlobAudio, prosesAudioKeWav } from '../rekaman/proses.js?v=20261216024527';
import { gambarWaveform, detikDariPosisi } from '../rekaman/visual.js?v=20261216024527';
import { simpanRekamanDariBlob } from '../rekaman/simpan.js?v=20261216024527';
import {
  daftarProyekAudioEditor,
  hapusProyekAudioEditor,
  imporBerkasAudioEditor,
  muatProyekAudioEditor,
  simpanProyekAudioEditor,
} from './simpan.js?v=20261216024527';

const ui = {
  siap: false,
  memuat: false,
  daftar: [],
  proyek: null,
  audio: null,
  urlAsli: '',
  urlHasil: '',
  blobHasil: null,
  peaksHasil: [],
  durasiHasil: 0,
  channelsHasil: 0,
  sampleRateHasil: 0,
  pakaiHasil: false,
  konfirmasiHapus: false,
};

const raf = fn => typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : setTimeout(fn, 0);

async function muatAwal() {
  if (ui.memuat) return;
  ui.memuat = true;
  try {
    ui.daftar = await daftarProyekAudioEditor();
    let idAktif = '';
    try { idAktif = localStorage.getItem('hara.v1.audio-editor.aktif') || ''; } catch { /* privat */ }
    const id = ui.proyek?.id || idAktif || ui.daftar[0]?.id || '';
    if (id) ui.proyek = await muatProyekAudioEditor(id);
    if (ui.proyek && !ui.proyek.peaks?.length && ui.proyek.blob) {
      try {
        const dec = await dekodeBlobAudio(ui.proyek.blob);
        if (!ui.proyek.durasi) ui.proyek.durasi = dec.durasi;
        const { buatPeaks } = await import('../rekaman/audio.js?v=20261216024527');
        ui.proyek.peaks = buatPeaks(dec.channels, 360);
        if (!ui.proyek.trim?.akhir) ui.proyek.trim = { mulai: 0, akhir: dec.durasi };
        await simpanProyekAudioEditor(ui.proyek);
        ui.daftar = await daftarProyekAudioEditor();
      } catch { /* format tak bisa didekode untuk waveform */ }
    }
  } finally {
    ui.siap = true;
    ui.memuat = false;
    if (document.getElementById('ae-root')) renderUlang();
  }
}

function pastikanAudio() {
  if (ui.audio || typeof Audio === 'undefined') return ui.audio;
  const a = new Audio();
  a.preload = 'metadata';
  a.addEventListener('timeupdate', perbaruiProgress);
  a.addEventListener('play', perbaruiProgress);
  a.addEventListener('pause', perbaruiProgress);
  a.addEventListener('ended', perbaruiProgress);
  ui.audio = a;
  return a;
}

function pilihUrlAudio() {
  const a = pastikanAudio();
  if (!a || !ui.proyek?.blob) return;
  if (ui.urlAsli && ui.urlAsli !== ui.proyek._urlAsli) {
    try { URL.revokeObjectURL(ui.urlAsli); } catch { /* abaikan */ }
  }
  ui.urlAsli = URL.createObjectURL(ui.proyek.blob);
  ui.proyek._urlAsli = ui.urlAsli;
  a.src = ui.pakaiHasil && ui.urlHasil ? ui.urlHasil : ui.urlAsli;
  a.load();
}

function durasiAktifAudio() {
  if (ui.pakaiHasil && ui.blobHasil) return ui.durasiHasil || ui.proyek?.durasi || 0;
  return ui.proyek?.durasi || ui.audio?.duration || 0;
}

function perbaruiProgress() {
  if (!ui.proyek) return;
  const dur = durasiAktifAudio();
  const t = ui.audio && Number.isFinite(ui.audio.currentTime) ? ui.audio.currentTime : 0;
  const now = document.getElementById('ae-time-now');
  if (now) now.textContent = formatWaktu(t);
  const total = document.getElementById('ae-time-total');
  if (total) total.textContent = formatWaktu(dur);
  const btn = document.getElementById('ae-play');
  if (btn && ui.audio) {
    const main = !ui.audio.paused && !ui.audio.ended;
    btn.innerHTML = `<svg class="ico"><use href="#${main ? 'i-pause' : 'i-play'}"/></svg>`;
    btn.setAttribute('aria-label', tr(main ? 'Jeda' : 'Putar'));
  }
  gambarWave();
}

function gambarWave() {
  const c = document.getElementById('ae-wave');
  if (!c || !ui.proyek) return;
  const dur = durasiAktifAudio() || 1;
  const t = ui.audio && Number.isFinite(ui.audio.currentTime) ? ui.audio.currentTime : 0;
  gambarWaveform(c, ui.pakaiHasil && ui.peaksHasil.length ? ui.peaksHasil : (ui.proyek.peaks || []), {
    durasi: dur,
    progres: t,
    trim: ui.pakaiHasil ? null : ui.proyek.trim,
    bookmarks: ui.proyek.bookmarks,
  });
}

function daftarHtml() {
  if (!ui.daftar.length) return `<p class="ae-muted">${esc(tr('Belum ada audio. Kirim dari Voice Recorder atau impor berkas.'))}</p>`;
  return ui.daftar.map(p => `<button type="button" class="ae-proj ${ui.proyek?.id === p.id ? 'on' : ''}" data-ae="buka" data-id="${esc(p.id)}">
    <span class="ae-proj-title">${esc(p.judul)}</span>
    <span class="ae-proj-sub">${formatWaktu(p.durasi)} · ${formatUkuran(p.ukuran)}</span>
  </button>`).join('');
}

function efekHtml(p) {
  const e = p.efek || {};
  return `<div class="ae-controls">
    <div class="vr-form-grid">
      <label class="vr-field"><span>${esc(tr('Mulai trim (detik)'))}</span><input type="number" class="vr-input mono" id="ae-trim-mulai" min="0" max="${p.durasi}" step="0.1" value="${Number(p.trim?.mulai || 0).toFixed(1)}"></label>
      <label class="vr-field"><span>${esc(tr('Akhir trim (detik)'))}</span><input type="number" class="vr-input mono" id="ae-trim-akhir" min="0.1" max="${p.durasi}" step="0.1" value="${Number(p.trim?.akhir || p.durasi).toFixed(1)}"></label>
      <label class="vr-field"><span>${esc(tr('Gain (penguatan)'))}</span><input type="range" id="ae-gain" min="0.25" max="4" step="0.05" value="${Number(e.gain || 1)}"><output id="ae-gain-out" class="mono">${Number(e.gain || 1).toFixed(2)}×</output></label>
      <label class="vr-field"><span>${esc(tr('Fade in / out (detik)'))}</span><span class="ae-inline"><input type="number" class="vr-input mono" id="ae-fade-in" min="0" max="30" step="0.1" value="${Number(e.fadeIn || 0)}"><input type="number" class="vr-input mono" id="ae-fade-out" min="0" max="30" step="0.1" value="${Number(e.fadeOut || 0)}"></span></label>
    </div>
    <div class="ae-check-row">
      <label class="vr-check"><input type="checkbox" id="ae-normalize" ${e.normalize ? 'checked' : ''}> ${esc(tr('Normalisasi puncak ke -0.4 dB'))}</label>
      <label class="vr-check"><input type="checkbox" id="ae-noise" ${e.noiseReduction ? 'checked' : ''}> ${esc(tr('Reduksi bising sederhana'))}</label>
    </div>
    <p class="vr-note">${esc(tr('Pratinjau efek dibuat sebagai WAV sementara. Audio asli tidak pernah ditimpa.'))}</p>
  </div>`;
}

function editorHtml(p) {
  const dur = p.durasi || 0;
  return `<div class="ae-editor">
    <div class="ae-editor-head">
      <div><h2>${esc(p.judul)}</h2><p>${formatWaktu(dur)} · ${formatUkuran(p.ukuran)} · ${esc(p.mime)}${p.sumber === 'voice-recorder' ? ` · ${esc(tr('dari Voice Recorder'))}` : ''}</p></div>
      <button type="button" class="vr-btn vr-btn-sec" data-ae="ke-recorder">${esc(tr('Buka Voice Recorder'))}</button>
    </div>
    ${p.blob ? `<div class="vr-player">
      <canvas class="vr-wave" id="ae-wave" height="128" tabindex="0" role="slider" aria-label="${esc(tr('Posisi putar'))}" aria-valuemin="0" aria-valuemax="${Math.round(dur)}" aria-valuenow="0"></canvas>
      <div class="vr-time"><span id="ae-time-now" class="mono">00:00</span><span id="ae-time-total" class="mono">${formatWaktu(dur)}</span></div>
      <div class="vr-transport">
        <button type="button" class="vr-btn vr-btn-sec" data-ae="mundur">−10 dtk</button>
        <button type="button" class="vr-btn vr-btn-play" id="ae-play" data-ae="putar"><svg class="ico"><use href="#i-play"/></svg></button>
        <button type="button" class="vr-btn vr-btn-sec" data-ae="maju">+10 dtk</button>
        <select class="vr-input vr-speed" id="ae-speed" aria-label="${esc(tr('Kecepatan putar'))}">${[0.5, 0.75, 1, 1.25, 1.5, 2].map(v => `<option value="${v}" ${v === 1 ? 'selected' : ''}>${v}×</option>`).join('')}</select>
      </div>
    </div>` : ''}
    ${efekHtml(p)}
    <div class="vr-actions ae-actions">
      <button type="button" class="vr-btn vr-btn-sec" data-ae="pratinjau">${esc(tr('Pratinjau efek'))}</button>
      <button type="button" class="vr-btn vr-btn-sec" data-ae="asli" ${ui.pakaiHasil ? '' : 'disabled'}>${esc(tr('Dengar audio asli'))}</button>
      <button type="button" class="vr-btn vr-btn-sec" data-ae="simpan-proyek">${esc(tr('Simpan proyek'))}</button>
      <button type="button" class="vr-btn vr-btn-pri" data-ae="ke-recorder-salin">${esc(tr('Simpan ke Voice Recorder'))}</button>
      <button type="button" class="vr-btn vr-btn-pri" data-ae="unduh">${esc(tr('Unduh WAV'))}</button>
    </div>
    ${ui.pakaiHasil && ui.blobHasil ? `<p class="ae-status">${esc(tr('Sedang memutar hasil efek'))} · ${formatUkuran(ui.blobHasil.size)}</p>` : ''}
    <div class="ae-danger"><button type="button" class="vr-link-danger" data-ae="hapus-proyek">${esc(tr('Hapus proyek Audio Editor'))}</button></div>
  </div>`;
}

function isiRoot() {
  return `<div class="vr-root ae-root">
    <header class="vr-hero">
      <div class="vr-hero-ico"><svg class="ico"><use href="#i-sliders"/></svg></div>
      <div><h1>Audio Editor</h1><p>${esc(tr('Rapikan rekaman dengan trim, gain, fade, normalisasi, dan reduksi bising — 100% offline.'))}</p></div>
      <span class="vr-privacy"><svg class="ico-sm"><use href="#i-lock"/></svg>${esc(tr('Non-destruktif'))}</span>
    </header>
    <div class="ae-layout">
      <aside class="ae-sidebar">
        <div class="ae-side-head"><h2>${esc(tr('Proyek'))}</h2><label class="vr-btn vr-btn-sec ae-import">${esc(tr('Impor audio'))}<input type="file" id="ae-file" accept="audio/*,.webm,.ogg,.m4a,.mp3,.wav,.flac" hidden></label></div>
        <div class="ae-proj-list">${daftarHtml()}</div>
        <p class="vr-note">${esc(tr('Hasil olahan dibuat sebagai WAV baru dan tidak menimpa berkas asli.'))}</p>
      </aside>
      <main class="ae-main">${ui.proyek ? editorHtml(ui.proyek) : `<div class="vr-empty"><strong>${esc(tr('Belum ada proyek'))}</strong><p>${esc(tr('Kirim rekaman dari Voice Recorder atau impor berkas audio untuk mulai menyunting.'))}</p><button type="button" class="vr-btn vr-btn-pri" data-ae="ke-recorder">${esc(tr('Buka Voice Recorder'))}</button></div>`}</main>
    </div>
    ${ui.konfirmasiHapus ? `<div class="vr-modal-wrap"><button type="button" class="vr-backdrop" data-ae="batal-hapus" aria-label="${esc(tr('Batal'))}"></button><section class="vr-modal vr-confirm" role="alertdialog" aria-modal="true"><h2>${esc(tr('Hapus proyek ini?'))}</h2><p>${esc(tr('Hanya proyek Audio Editor yang dihapus; rekaman Voice Recorder asli tidak terpengaruh.'))}</p><div class="vr-actions"><button type="button" class="vr-btn vr-btn-sec" data-ae="batal-hapus">${esc(tr('Batal'))}</button><button type="button" class="vr-btn vr-btn-danger" data-ae="ya-hapus">${esc(tr('Hapus proyek'))}</button></div></section></div>` : ''}
  </div>`;
}

export function renderAudioEditor() {
  if (!ui.siap && !ui.memuat) muatAwal();
  return `<div id="ae-root">${ui.siap ? isiRoot() : `<div class="vr-root"><div class="vr-empty">${esc(tr('Memuat Audio Editor…'))}</div></div>`}</div>`;
}

function renderUlang() {
  const root = document.getElementById('ae-root');
  if (!root) return;
  root.innerHTML = ui.siap ? isiRoot() : `<div class="vr-root"><div class="vr-empty">${esc(tr('Memuat Audio Editor…'))}</div></div>`;
  raf(() => {
    if (ui.proyek && !ui.audio?.src) pilihUrlAudio();
    perbaruiProgress();
  });
}

function bacaEfek() {
  const p = ui.proyek;
  if (!p) return null;
  /* Perubahan parameter membuat hasil pratinjau sebelumnya usang. */
  ui.pakaiHasil = false;
  ui.blobHasil = null;
  ui.peaksHasil = [];
  ui.durasiHasil = 0;
  ui.channelsHasil = 0;
  ui.sampleRateHasil = 0;
  p.trim = {
    mulai: Math.max(0, Number(document.getElementById('ae-trim-mulai')?.value || 0)),
    akhir: Math.max(0.1, Number(document.getElementById('ae-trim-akhir')?.value || p.durasi)),
  };
  p.efek = {
    gain: Math.max(0.25, Math.min(4, Number(document.getElementById('ae-gain')?.value || 1))),
    fadeIn: Math.max(0, Number(document.getElementById('ae-fade-in')?.value || 0)),
    fadeOut: Math.max(0, Number(document.getElementById('ae-fade-out')?.value || 0)),
    normalize: !!document.getElementById('ae-normalize')?.checked,
    noiseReduction: !!document.getElementById('ae-noise')?.checked,
  };
  return p;
}

async function buatHasil() {
  const p = bacaEfek();
  if (!p?.blob) throw new Error('Audio kosong');
  toast(tr('Memproses audio…'));
  const hasil = await prosesAudioKeWav(p.blob, {
    mulai: p.trim.mulai,
    akhir: p.trim.akhir,
    gain: p.efek.gain,
    fadeIn: p.efek.fadeIn,
    fadeOut: p.efek.fadeOut,
    normalize: p.efek.normalize,
    noiseReduction: p.efek.noiseReduction,
  });
  ui.blobHasil = hasil.blob;
  ui.peaksHasil = hasil.peaks;
  ui.durasiHasil = hasil.durasi || 0;
  ui.channelsHasil = hasil.channels?.length || 0;
  ui.sampleRateHasil = hasil.sampleRate || 0;
  if (ui.urlHasil) { try { URL.revokeObjectURL(ui.urlHasil); } catch { /* abaikan */ } }
  ui.urlHasil = URL.createObjectURL(hasil.blob);
  ui.pakaiHasil = true;
  await simpanProyekAudioEditor(p);
  return hasil;
}

async function pratinjau() {
  const a = pastikanAudio();
  if (!a || !ui.proyek) return;
  try {
    await buatHasil();
    a.src = ui.urlHasil;
    a.load();
    a.currentTime = 0;
    await a.play();
    renderUlang();
  } catch {
    toast(tr('Audio tidak dapat diproses di perangkat ini'));
  }
}

async function hasilEfekUntukEkspor() {
  const p = ui.proyek;
  if (!p?.blob) throw new Error('Audio kosong');
  if (ui.pakaiHasil && ui.blobHasil) {
    return {
      blob: ui.blobHasil,
      peaks: ui.peaksHasil,
      durasi: ui.durasiHasil || (p.trim.akhir - p.trim.mulai),
      sampleRate: ui.sampleRateHasil,
      channels: new Array(Math.max(1, ui.channelsHasil)).fill(null),
    };
  }
  return buatHasil();
}

async function simpanKeRecorder() {
  const p = ui.proyek;
  if (!p?.blob) return;
  try {
    const hasil = await hasilEfekUntukEkspor();
    const judul = `${p.judul} · ${tr('Edit')}`;
    const geser = p.trim?.mulai || 0;
    const bookmarks = (p.bookmarks || [])
      .filter(b => b.t >= (p.trim?.mulai || 0) && b.t <= (p.trim?.akhir || p.durasi))
      .map(b => ({ ...b, t: Math.max(0, b.t - geser) }));
    await simpanRekamanDariBlob({
      judul,
      folderId: p.folderId || 'umum',
      durasi: hasil.durasi,
      mime: 'audio/wav',
      format: 'wav',
      kualitas: 'studio',
      sampleRate: hasil.sampleRate || 0,
      channels: hasil.channels?.length || 2,
      catatan: p.catatan || '',
      bookmarks,
      metadata: { ...p.metadata, judul },
      trim: { mulai: 0, akhir: hasil.durasi },
      sumber: 'audio-editor',
    }, hasil.blob, hasil.peaks || []);
    toast(tr('Disimpan ke Voice Recorder'));
  } catch {
    toast(tr('Hasil audio tidak dapat disimpan'));
  }
}

async function unduhWav() {
  const p = ui.proyek;
  if (!p?.blob) return;
  try {
    const hasil = await hasilEfekUntukEkspor();
    await simpanBerkasPerangkat(`${namaFileAman(p.judul)}.wav`, hasil.blob, 'audio/wav');
    toast(tr('WAV disimpan ke perangkat'));
  } catch {
    toast(tr('WAV tidak dapat dibuat'));
  }
}

async function impor(file) {
  if (!file) return;
  try {
    const p = await imporBerkasAudioEditor(file);
    ui.proyek = p;
    ui.daftar = await daftarProyekAudioEditor();
    ui.pakaiHasil = false;
    ui.blobHasil = null;
    ui.peaksHasil = [];
    ui.durasiHasil = 0;
    ui.channelsHasil = 0;
    ui.sampleRateHasil = 0;
    if (ui.audio) { try { ui.audio.pause(); } catch { /* abaikan */ } ui.audio.removeAttribute('src'); ui.audio.load(); }
    renderUlang();
    await muatAwal();
  } catch { toast(tr('Berkas audio tidak dapat dibuka')); }
}

function handleClick(e) {
  const b = e.target.closest('[data-ae]');
  if (!b) return;
  const aksi = b.dataset.ae;
  if (aksi === 'buka') {
    muatProyekAudioEditor(b.dataset.id).then(p => {
      ui.proyek = p;
      ui.pakaiHasil = false;
      ui.blobHasil = null;
      ui.peaksHasil = [];
      ui.durasiHasil = 0;
      ui.channelsHasil = 0;
      ui.sampleRateHasil = 0;
      if (ui.audio) { ui.audio.pause(); ui.audio.removeAttribute('src'); ui.audio.load(); }
      renderUlang();
    });
  } else if (aksi === 'putar') {
    if (!ui.audio) return;
    if (ui.audio.paused || ui.audio.ended) {
      if (!ui.audio.src) pilihUrlAudio();
      ui.audio.play().catch(() => toast(tr('Pemutaran tidak dapat dimulai')));
    } else ui.audio.pause();
    perbaruiProgress();
  } else if (aksi === 'mundur') {
    if (ui.audio) { ui.audio.currentTime = Math.max(0, ui.audio.currentTime - 10); perbaruiProgress(); }
  } else if (aksi === 'maju') {
    if (ui.audio) { ui.audio.currentTime = Math.min(ui.proyek?.durasi || 0, ui.audio.currentTime + 10); perbaruiProgress(); }
  } else if (aksi === 'pratinjau') pratinjau();
  else if (aksi === 'asli') {
    ui.pakaiHasil = false;
    if (ui.audio) { ui.audio.src = ui.urlAsli; ui.audio.load(); ui.audio.play().catch(() => {}); }
    renderUlang();
  } else if (aksi === 'simpan-proyek') {
    const p = bacaEfek();
    if (p) simpanProyekAudioEditor(p).then(() => toast(tr('Proyek disimpan')));
  } else if (aksi === 'ke-recorder-salin') simpanKeRecorder(false);
  else if (aksi === 'unduh') simpanKeRecorder(true);
  else if (aksi === 'ke-recorder') { go('rekaman'); }
  else if (aksi === 'hapus-proyek') { ui.konfirmasiHapus = true; renderUlang(); }
  else if (aksi === 'batal-hapus') { ui.konfirmasiHapus = false; renderUlang(); }
  else if (aksi === 'ya-hapus') {
    const id = ui.proyek?.id;
    if (id) hapusProyekAudioEditor(id).then(async () => {
      ui.proyek = null;
      ui.konfirmasiHapus = false;
      ui.daftar = await daftarProyekAudioEditor();
      if (ui.audio) { ui.audio.pause(); ui.audio.removeAttribute('src'); ui.audio.load(); }
      try { localStorage.removeItem('hara.v1.audio-editor.aktif'); } catch { /* privat */ }
      toast(tr('Proyek Audio Editor dihapus'));
      renderUlang();
    });
  }
}

function handleChange(e) {
  const t = e.target;
  if (t.id === 'ae-file') { impor(t.files?.[0]); return; }
  if (t.id === 'ae-speed' && ui.audio) { ui.audio.playbackRate = Number(t.value) || 1; return; }
  if (t.id === 'ae-gain') {
    const out = document.getElementById('ae-gain-out');
    if (out) out.textContent = `${Number(t.value).toFixed(2)}×`;
    return;
  }
  if (t.id && t.id.startsWith('ae-')) { bacaEfek(); gambarWave(); }
}

function handleKey(e) {
  if (e.key === 'Escape' && ui.konfirmasiHapus) { ui.konfirmasiHapus = false; renderUlang(); return; }
  if (e.target?.id === 'ae-wave' && ui.proyek && ['ArrowLeft', 'ArrowRight', 'Home', 'End', ' '].includes(e.key)) {
    e.preventDefault();
    const t = ui.audio?.currentTime || 0;
    if (e.key === 'ArrowLeft' && ui.audio) ui.audio.currentTime = Math.max(0, t - 5);
    else if (e.key === 'ArrowRight' && ui.audio) ui.audio.currentTime = Math.min(ui.proyek.durasi, t + 5);
    else if (e.key === 'Home' && ui.audio) ui.audio.currentTime = 0;
    else if (e.key === 'End' && ui.audio) ui.audio.currentTime = ui.proyek.durasi;
    else if (e.key === ' ') document.getElementById('ae-play')?.click();
    perbaruiProgress();
  }
}

let terpasang = false;
export function pasangEventAudioEditor() {
  if (terpasang || typeof document === 'undefined') return;
  terpasang = true;
  document.addEventListener('click', handleClick);
  document.addEventListener('change', handleChange);
  document.addEventListener('input', e => {
    if (e.target?.id === 'ae-gain') handleChange(e);
    else if (e.target?.id?.startsWith('ae-trim')) { bacaEfek(); gambarWave(); }
  });
  document.addEventListener('keydown', handleKey);
  document.addEventListener('pointerdown', e => {
    const wave = e.target.closest?.('#ae-wave');
    if (!wave || !ui.proyek || !ui.audio) return;
    ui.audio.currentTime = detikDariPosisi(wave, e.clientX, ui.proyek.durasi);
    perbaruiProgress();
  });
  window.addEventListener('resize', gambarWave);
  window.addEventListener('hara:buka-audio-editor', () => { ui.siap = false; ui.memuat = false; ui.proyek = null; muatAwal(); });
}

export function hentikanPemutarAudioEditor() {
  if (ui.audio) { try { ui.audio.pause(); } catch { /* abaikan */ } }
}

export function tanganiKembaliAudioEditor() {
  if (ui.konfirmasiHapus) { ui.konfirmasiHapus = false; renderUlang(); return true; }
  return false;
}

export function ambilKonteksAudioEditor() {
  return {
    modul: 'audio-editor',
    namaModul: 'Audio Editor',
    terkunci: false,
    state: { jumlahProyek: ui.daftar.length, proyekAktif: ui.proyek?.judul || '' },
    selection: ui.proyek ? { jenis: 'proyek-audio', id: ui.proyek.id, judul: ui.proyek.judul } : null,
    chips: [{ id: 'ae-ekspor', label: 'Rapikan audio', prompt: 'Buka Audio Editor' }],
  };
}