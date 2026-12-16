/* Uji otomatis Voice Recorder & Audio Editor Hara. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import 'fake-indexeddb/auto';

const dom = new JSDOM('<!doctype html><html><head></head><body><div id="root"></div></body></html>', {
  url: 'https://hiraneku.github.io/Hara/',
  pretendToBeVisual: true,
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.CustomEvent = dom.window.CustomEvent;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
if (!globalThis.crypto?.subtle) {
  const { webcrypto } = await import('node:crypto');
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
}

const layarSrc = fs.readFileSync('docs/rekaman/layar.js', 'utf8');
const verTag = (layarSrc.match(/\?v=(\d+)/) || [])[1] || '';
const qv = verTag ? `?v=${verTag}` : '';

const {
  KUALITAS_REKAMAN,
  bitrateKualitas,
  buatPeaks,
  dukungPerekaman,
  ekstensiDariMime,
  encodeWav,
  estimasiUkuranAudio,
  fadeChannels,
  formatWaktu,
  normalisasiBookmarks,
  normalisasiMetadata,
  normalisasiPeaks,
  normalisasiTrim,
  potongChannels,
  reduksiBisingChannels,
  namaFileAman,
  ukurLevelTimeDomain,
} = await import(`../../docs/rekaman/audio.js${qv}`);
const {
  resetCacheRekamanUntukUji,
  muatStateRekaman,
  tambahRekaman,
  ambilRekaman,
  perbaruiRekaman,
  daftarRekaman,
  simpanMediaRekaman,
  ambilMediaRekaman,
  hapusRekaman,
  tambahFolderRekaman,
  gantiNamaFolderRekaman,
  hapusFolderRekaman,
  simpanPrefRekaman,
  ambilRingkasanRekaman,
  ambilInfoPenyimpanan,
} = await import(`../../docs/rekaman/simpan.js${qv}`);
const { prosesDecodedKeWav } = await import(`../../docs/rekaman/proses.js${qv}`);
const { analisisIntent, EN, JA } = await Promise.all([
  import(`../../docs/asisten/otak-instan.js${qv}`),
  import(`../../docs/core/bahasa-en.js${qv}`),
  import(`../../docs/core/bahasa-ja.js${qv}`),
]).then(([o, en, ja]) => ({ analisisIntent: o.analisisIntent, EN: en.EN, JA: ja.JA }));

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus++;
  console.log(`  PASS: ${nama}`);
}
const tunggu = ms => new Promise(r => setTimeout(r, ms));

await uji('1. format, kualitas, waktu, nama berkas & normalisasi data', () => {
  assert.equal(bitrateKualitas('hemat'), 32000);
  assert.equal(bitrateKualitas('standar'), 64000);
  assert.equal(bitrateKualitas('tinggi'), 128000);
  assert.equal(bitrateKualitas('studio'), 192000);
  assert.ok(KUALITAS_REKAMAN.studio.bitrate > KUALITAS_REKAMAN.hemat.bitrate);
  assert.equal(formatWaktu(65.4), '01:05');
  assert.equal(formatWaktu(3661, { milidetik: true }), '1:01:01.0');
  assert.equal(ekstensiDariMime('audio/webm;codecs=opus'), 'webm');
  assert.equal(ekstensiDariMime('audio/mp4'), 'm4a');
  assert.equal(ekstensiDariMime('audio/wav'), 'wav');
  assert.equal(namaFileAman('a/b:c*?"<>|.webm'), 'a-b-c------.webm');
  assert.equal(namaFileAman('  '), 'rekaman-hara');

  const bm = normalisasiBookmarks([{ t: 12, label: 'Ide' }, { t: -2, label: 'Awal' }], 10);
  assert.deepEqual(bm.map(b => b.t), [0, 10]);
  const tr = normalisasiTrim({ mulai: 8, akhir: 20 }, 12);
  assert.deepEqual(tr, { mulai: 8, akhir: 12 });
  assert.deepEqual(normalisasiMetadata({ judul: '  Halo  ', artis: 'Aku' }), { judul: 'Halo', artis: 'Aku', album: '', genre: '', tahun: '', komentar: '' });
  assert.equal(estimasiUkuranAudio(60, 64000), 480000);
  assert.deepEqual(ukurLevelTimeDomain(new Uint8Array([128, 128, 128, 128])), { rms: 0, level: 0, puncak: 0 });
  const level = ukurLevelTimeDomain(new Uint8Array([128, 255, 128, 1]),);
  assert.ok(level.rms > 0.6 && level.level <= 1 && level.puncak > 0.99);
});

await uji('2. peaks, trim, gain/fade, reduksi bising & WAV PCM valid', () => {
  const sr = 8000;
  const ch0 = new Float32Array(sr);
  for (let i = 0; i < sr; i++) ch0[i] = Math.sin(2 * Math.PI * 440 * i / sr) * 0.5;
  const ch1 = new Float32Array(sr);
  for (let i = 0; i < sr; i++) ch1[i] = Math.cos(2 * Math.PI * 220 * i / sr) * 0.25;
  const peaks = buatPeaks([ch0, ch1], 80);
  assert.equal(peaks.length, 80);
  assert.ok(peaks.every(v => v >= 0 && v <= 1));
  assert.equal(normalisasiPeaks([0.2, 0.8, 0.4], 3).length, 8);

  const potong = potongChannels([ch0, ch1], sr, 0.25, 0.75);
  assert.equal(potong.length, 2);
  assert.equal(potong[0].length, sr / 2);
  const fade = fadeChannels([ch0], sr, 0.1, 0.1);
  assert.equal(fade[0][0], 0);
  const bersih = reduksiBisingChannels([ch0, ch1], sr);
  assert.equal(bersih.length, 2);
  assert.equal(bersih[0].length, sr);
  assert.ok(Number.isFinite(bersih[0][100]));

  const bytes = encodeWav(potong, sr);
  const dec = new TextDecoder();
  assert.equal(dec.decode(bytes.slice(0, 4)), 'RIFF');
  assert.equal(dec.decode(bytes.slice(8, 12)), 'WAVE');
  assert.equal(dec.decode(bytes.slice(36, 40)), 'data');
  assert.equal(bytes.length, 44 + (sr / 2) * 2 * 2);
  const view = new DataView(bytes.buffer);
  assert.equal(view.getUint16(22, true), 2);
  assert.equal(view.getUint32(24, true), sr);

  const hasil = prosesDecodedKeWav({ channels: [ch0, ch1], sampleRate: sr, durasi: 1 }, { mulai: 0.1, akhir: 0.6, noiseReduction: true, normalize: true, fadeIn: 0.05, fadeOut: 0.05 });
  assert.equal(hasil.channels.length, 2);
  assert.ok(Math.abs(hasil.durasi - 0.5) < 0.01);
  assert.equal(hasil.blob.type, 'audio/wav');
  assert.ok(hasil.peaks.length > 0);
});

await uji('3. storage CRUD, folder, pref, bookmark, media & ringkasan', async () => {
  resetCacheRekamanUntukUji();
  const st = await muatStateRekaman();
  assert.equal(st.rekaman.length, 0);
  assert.ok(st.folder.some(f => f.id === 'umum'));
  const rec = await tambahRekaman({ judul: 'Ide pagi', durasi: 12, mime: 'audio/webm', folderId: 'umum' });
  const blob = new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'audio/webm' });
  await simpanMediaRekaman(rec.id, blob, [0.1, 0.5, 0.3]);
  let loaded = await ambilRekaman(rec.id);
  assert.equal(loaded.ukuran, 4);
  assert.equal(loaded.waveform, true);
  assert.equal((await ambilMediaRekaman(rec.id)).blob.size, 4);

  const folder = await tambahFolderRekaman('Proyek Hara');
  assert.ok(folder.id);
  assert.equal((await gantiNamaFolderRekaman(folder.id, 'Proyek Audio')).nama, 'Proyek Audio');
  loaded = await perbaruiRekaman(rec.id, {
    judul: 'Ide pagi v2',
    folderId: folder.id,
    catatan: 'Tindak lanjut',
    bookmarks: [{ id: 'b1', t: 2.5, label: 'Penting' }],
    metadata: { artis: 'Hira' },
  });
  assert.equal(loaded.folderId, folder.id);
  assert.equal(loaded.bookmarks[0].label, 'Penting');
  assert.equal(loaded.metadata.artis, 'Hira');
  await simpanPrefRekaman({ kualitas: 'tinggi', kecepatan: 1.5 });
  assert.equal((await muatStateRekaman()).pref.kualitas, 'tinggi');
  assert.equal((await daftarRekaman({ kueri: 'tindak' })).length, 1);
  assert.equal((await daftarRekaman({ hanyaFavorit: true })).length, 0);
  await perbaruiRekaman(rec.id, { favorit: true });
  assert.equal((await daftarRekaman({ hanyaFavorit: true })).length, 1);
  const info = await ambilInfoPenyimpanan();
  assert.equal(info.jumlah, 1);
  assert.ok(info.ukuranRekaman >= 4);
  const ring = await ambilRingkasanRekaman();
  assert.equal(ring.jumlah, 1);
  assert.equal(ring.bookmark, 1);
  assert.equal(await hapusFolderRekaman(folder.id), true);
  assert.equal((await ambilRekaman(rec.id)).folderId, 'umum');
  assert.equal(await hapusRekaman(rec.id), true);
  assert.equal((await ambilRingkasanRekaman()).jumlah, 0);
});

await uji('4. handoff Audio Editor menyimpan blob, peaks & metadata tanpa mengubah sumber', async () => {
  const { buatHandoffAudioEditor, daftarProyekAudioEditor, muatProyekAudioEditor, simpanProyekAudioEditor, hapusProyekAudioEditor, resetAudioEditorUntukUji } = await import(`../../docs/audio-editor/simpan.js${qv}`);
  resetAudioEditorUntukUji();
  const source = { id: 'vr1', judul: 'Rapat', durasi: 4, mime: 'audio/webm', bookmarks: [{ t: 1, label: 'Keputusan' }], trim: { mulai: 0, akhir: 4 }, metadata: { artis: 'Tim' } };
  const blob = new Blob([new Uint8Array([9, 8, 7])], { type: 'audio/webm' });
  const p = await buatHandoffAudioEditor(source, blob, [0.2, 0.7]);
  assert.equal(p.sumber, 'voice-recorder');
  assert.equal(p.bookmarks[0].label, 'Keputusan');
  assert.equal((await daftarProyekAudioEditor()).length, 1);
  const loaded = await muatProyekAudioEditor(p.id);
  assert.equal(loaded.blob.size, 3);
  loaded.efek.gain = 1.5;
  await simpanProyekAudioEditor(loaded);
  assert.equal((await muatProyekAudioEditor(p.id)).efek.gain, 1.5);
  assert.equal(await hapusProyekAudioEditor(p.id), true);
  assert.equal((await daftarProyekAudioEditor()).length, 0);
});

/* ── Mock MediaRecorder + Web Audio untuk satu siklus rekam nyata ── */
class MockMediaRecorder {
  static isTypeSupported(m) { return String(m).includes('webm'); }
  constructor(stream, opts = {}) {
    this.stream = stream;
    this.mimeType = opts.mimeType || 'audio/webm';
    this.state = 'inactive';
    this.listeners = {};
  }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  dispatchEvent(e) { for (const fn of (this.listeners[e.type] || [])) fn(e); }
  start() { this.state = 'recording'; }
  pause() { this.state = 'paused'; }
  resume() { this.state = 'recording'; }
  stop() {
    this.state = 'inactive';
    this.ondataavailable?.({ data: new Blob(['audio-test'], { type: this.mimeType }) });
    setTimeout(() => this.dispatchEvent({ type: 'stop' }), 0);
  }
}
class MockAudioContext {
  constructor() { this.sampleRate = 48000; this.state = 'running'; }
  createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
  createAnalyser() { return { fftSize: 1024, smoothingTimeConstant: 0.5, connect() {}, disconnect() {}, getByteTimeDomainData(a) { a.fill(140); } }; }
  resume() { this.state = 'running'; return Promise.resolve(); }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
  close() { this.state = 'closed'; return Promise.resolve(); }
}
const stream = {
  getTracks: () => [{ stop() {}, addEventListener() {} }],
  getAudioTracks: () => [{ stop() {}, addEventListener() {} }],
};
globalThis.MediaRecorder = MockMediaRecorder;
window.MediaRecorder = MockMediaRecorder;
Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => stream }, configurable: true });
window.AudioContext = MockAudioContext;

await uji('5. mesin perekam: mulai, pause/resume, bookmark, stop & simpan', async () => {
  assert.equal(dukungPerekaman(), true);
  const { mulaiRekam, statusPerekam, jedaRekam, lanjutRekam, tambahBookmarkRekam, hentikanRekam } = await import(`../../docs/rekaman/perekam.js${qv}`);
  resetCacheRekamanUntukUji();
  await mulaiRekam({ judul: 'Tes rekaman', folderId: 'umum', format: 'webm-opus', kualitas: 'standar' });
  assert.equal(statusPerekam().status, 'rekam');
  await tunggu(80);
  assert.ok(statusPerekam().elapsed >= 0.05);
  assert.equal(jedaRekam(), true);
  const beku = statusPerekam().elapsed;
  await tunggu(40);
  assert.ok(Math.abs(statusPerekam().elapsed - beku) < 0.03);
  assert.equal(await lanjutRekam(), true);
  const bm = tambahBookmarkRekam('Poin A');
  assert.ok(bm && bm.t >= 0);
  const rec = await hentikanRekam(true);
  assert.ok(rec && rec.id);
  assert.equal(rec.judul, 'Tes rekaman');
  assert.equal(rec.bookmarks.length, 1);
  assert.equal(rec.mime, 'audio/webm;codecs=opus');
  assert.equal(rec.sampleRate, 48000);
  assert.equal(statusPerekam().status, 'idle');
  assert.ok((await ambilMediaRekaman(rec.id)).blob.size > 0);

  const sebelumBuang = (await ambilRingkasanRekaman()).jumlah;
  await mulaiRekam({ judul: 'Dibuang', durasiMaksMenit: 15 });
  assert.equal(statusPerekam().durasiMaksMenit, 15);
  assert.equal(statusPerekam().bitrate, 64000);
  assert.equal(await hentikanRekam(false), null);
  assert.equal(statusPerekam().status, 'idle');
  assert.equal((await ambilRingkasanRekaman()).jumlah, sebelumBuang);
});

await uji('6. render kontrak router, pustaka, detail, tab trim & tanpa dialog native', async () => {
  const { renderRekaman, pasangEventRekaman, tanganiKembaliRekaman } = await import(`../../docs/rekaman/layar.js${qv}`);
  pasangEventRekaman();
  const html = renderRekaman();
  assert.equal(typeof html, 'string');
  assert.match(html, /^<div id="vr-root">/);
  document.getElementById('root').innerHTML = html;
  await tunggu(40);
  assert.ok(document.getElementById('vr-root'));
  assert.match(document.getElementById('vr-root').textContent, /Voice Recorder/);
  assert.match(document.getElementById('vr-root').textContent, /Tes rekaman/);
  assert.ok(document.querySelector('[data-vr="mulai"]'));
  assert.ok(document.querySelector('[data-vr="toggle-favorit"]'));
  assert.ok(document.querySelector('#vr-file'));
  assert.ok(document.querySelector('[data-vr-pref="durasiMaksMenit"]'));
  assert.match(document.getElementById('vr-root').textContent, /Perkiraan ukuran/);
  assert.doesNotMatch(layarSrc, /\b(?:window\.)?(?:prompt|confirm|alert)\s*\(/);
  assert.doesNotMatch(layarSrc, /\beval\s*\(|new\s+Function\s*\(/);

  const btn = document.querySelector('[data-vr="buka"]');
  btn.click();
  await tunggu(60);
  assert.ok(document.querySelector('.vr-modal'));
  assert.equal(document.querySelector('.vr-modal').getAttribute('aria-modal'), 'true');
  assert.ok(document.querySelector('[data-vr="bm-prev"]'));
  document.querySelector('[data-vr="tab"][data-tab="trim"]').click();
  await tunggu(10);
  assert.match(document.querySelector('.vr-modal').textContent, /non-destruktif/);
  assert.ok(document.querySelector('[data-vr="bagikan"]'));
  assert.ok(document.querySelector('[data-vr="trim-dari-putar"]'));
  assert.equal(tanganiKembaliRekaman(), true);
  await tunggu(10);
  assert.equal(document.querySelector('.vr-modal'), null);
});

await uji('6b. Pintasan rekaman: batalkan pemuatan dan abaikan pilihan lama', async () => {
  const { bukaPintasanRekaman, hentikanPemutarRekaman, tanganiKembaliRekaman } = await import(`../../docs/rekaman/layar.js${qv}`);
  const a = await tambahRekaman({judul:'Rekaman pertama'});
  const b = await tambahRekaman({judul:'Rekaman terakhir'});
  const batal = bukaPintasanRekaman(a.id);
  hentikanPemutarRekaman();
  await batal;
  assert.equal(document.querySelector('.vr-modal'), null);
  await Promise.all([bukaPintasanRekaman(a.id), bukaPintasanRekaman(b.id)]);
  assert.equal(document.querySelector('#vr-modal-title').textContent, b.judul);
  tanganiKembaliRekaman();
  await hapusRekaman(a.id);
  await hapusRekaman(b.id);
  await bukaPintasanRekaman(b.id);
  assert.equal(document.querySelector('.vr-modal'),null);
});

await uji('7. Audio Editor render, proyek handoff, dan cepat-buka asisten', async () => {
  const { buatHandoffAudioEditor } = await import(`../../docs/audio-editor/simpan.js${qv}`);
  const p = await buatHandoffAudioEditor({ id: 'x', judul: 'Audio uji', durasi: 2, bookmarks: [] }, new Blob(['abc'], { type: 'audio/webm' }), [0.3, 0.6]);
  localStorage.setItem('hara.v1.audio-editor.aktif', p.id);
  const { renderAudioEditor, pasangEventAudioEditor } = await import(`../../docs/audio-editor/layar.js${qv}`);
  pasangEventAudioEditor();
  const html = renderAudioEditor();
  assert.equal(typeof html, 'string');
  assert.match(html, /^<div id="ae-root">/);
  document.getElementById('root').innerHTML = html;
  await tunggu(60);
  assert.match(document.getElementById('ae-root').textContent, /Audio Editor/);
  assert.match(document.getElementById('ae-root').textContent, /Audio uji/);

  assert.equal(analisisIntent('buka voice recorder').tool, 'navigasi_buka');
  assert.equal(analisisIntent('buka voice recorder').args.layar, 'rekaman');
  assert.equal(analisisIntent('buka audio editor').args.layar, 'audio-editor');
});

await uji('8. integrasi app, Android, i18n EN/JA simetris & tanpa akses jaringan', () => {
  const manifest = fs.readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
  assert.match(manifest, /android\.permission\.RECORD_AUDIO/);
  assert.match(manifest, /android\.permission\.MODIFY_AUDIO_SETTINGS/);
  assert.match(manifest, /RekamanTileService/);
  assert.match(manifest, /ic_tile_rekaman/);
  assert.equal(fs.existsSync('android/app/src/main/java/id/hara/app/RekamanTileService.java'), true);
  assert.equal(fs.existsSync('android/app/src/main/res/drawable/ic_tile_rekaman.xml'), true);
  const shortcuts = fs.readFileSync('android/app/src/main/res/xml/shortcuts.xml', 'utf8');
  assert.equal((shortcuts.match(/<shortcut\b/g) || []).length, 5);

  const app = fs.readFileSync('docs/app.js', 'utf8');
  assert.match(app, /rekamanModule/);
  assert.match(app, /audioEditorModule/);
  assert.match(app, /go-rekaman/);
  assert.match(app, /aksi === 'rekaman'/);
  const router = fs.readFileSync('docs/core/router.js', 'utf8');
  assert.match(router, /'rekaman', 'audio-editor'/);
  const html = fs.readFileSync('docs/index.html', 'utf8');
  assert.match(html, /styles\/rekaman\.css/);
  assert.match(html, /id="i-sliders"/);
  const tools = fs.readFileSync('docs/asisten/tools.js', 'utf8');
  assert.match(tools, /rekaman_ringkas/);
  assert.match(tools, /'audio-editor':/);

  const enKeys = Object.keys(EN);
  const jaKeys = Object.keys(JA);
  assert.equal(enKeys.length, jaKeys.length);
  assert.deepEqual(enKeys.filter(k => !(k in JA)), []);
  assert.deepEqual(jaKeys.filter(k => !(k in EN)), []);
  for (const k of ['Voice Recorder', 'Audio Editor', 'Rekam ide, tandai momen penting, lalu simpan sebagai catatan atau lanjutkan di Audio Editor.']) {
    assert.ok(k in EN, `EN missing ${k}`);
    assert.ok(k in JA, `JA missing ${k}`);
  }

  for (const f of ['docs/rekaman/audio.js', 'docs/rekaman/perekam.js', 'docs/rekaman/simpan.js', 'docs/rekaman/proses.js', 'docs/rekaman/layar.js', 'docs/audio-editor/simpan.js', 'docs/audio-editor/layar.js']) {
    const src = fs.readFileSync(f, 'utf8');
    assert.doesNotMatch(src, /\bfetch\s*\(|XMLHttpRequest|sendBeacon/, `${f} tidak boleh memakai jaringan`);
    assert.doesNotMatch(src, /\beval\s*\(|new\s+Function\s*\(/);
  }
});

console.log(`\n✓ Voice Recorder & Audio Editor: ${lulus} uji LULUS.`);
