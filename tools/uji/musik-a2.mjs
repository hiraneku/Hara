/* Uji Bagian A2 — Native Android MediaStyle, Artwork, True Audio Ducking, & Filter MediaStore.
   Jalankan: node tools/uji/musik-a2.mjs */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const akar = process.cwd();
const simpanSrc = fs.readFileSync(path.join(akar, 'docs/musik/simpan.js'), 'utf8');
const verMatch = simpanSrc.match(/\?v=\d+/);
const verQuery = verMatch ? verMatch[0] : '';
const muat = rel => import(pathToFileURL(path.join(akar, rel)).href + verQuery);

/* Mock ringan lingkungan DOM/localStorage/WebAudio */
const storage = new Map();
globalThis.localStorage = {
  getItem: k => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => { storage.set(k, String(v)); },
  removeItem: k => { storage.delete(k); },
  clear: () => storage.clear(),
};
if (!globalThis.self) globalThis.self = globalThis;
globalThis.document = {
  addEventListener() {},
  removeEventListener() {},
  querySelector: () => null,
  querySelectorAll: () => [],
  documentElement: { setAttribute() {}, getAttribute: () => null },
};
globalThis.MediaMetadata = class MediaMetadata {
  constructor(init) { Object.assign(this, init); }
};
const navMock = {
  mediaSession: { metadata: null, playbackState: 'none', setActionHandler() {}, setPositionState() {} },
};
Object.defineProperty(globalThis, 'navigator', { value: navMock, configurable: true, writable: true });

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus++;
  console.log('  OK:', nama);
}

console.log('Uji Musik Bagian A2 (Native MediaStyle, Artwork, True Ducking, Filter Perangkat)');

await uji('A2.1 MusicPlaybackService memakai Notification.MediaStyle & aksi Prev/Toggle/Next', () => {
  const src = fs.readFileSync(path.join(akar, 'android/app/src/main/java/id/hara/app/MusicPlaybackService.java'), 'utf8');
  assert.match(src, /new Notification\.MediaStyle\(\)/);
  assert.match(src, /setMediaSession\(sessionToken\)/);
  assert.match(src, /setShowActionsInCompactView\(0,\s*1,\s*2\)/);
  assert.match(src, /ACTION_PREV/);
  assert.match(src, /ACTION_TOGGLE/);
  assert.match(src, /ACTION_NEXT/);
  assert.match(src, /setLargeIcon\(currentArtwork\)/);
  assert.match(src, /MusicControlsPlugin\.dispatchServiceAction/);
});

await uji('A2.1–A2.3 MusicControlsPlugin dukung dispatchServiceAction, ALBUM_ART, & setWillPauseWhenDucked(false)', () => {
  const src = fs.readFileSync(path.join(akar, 'android/app/src/main/java/id/hara/app/MusicControlsPlugin.java'), 'utf8');
  assert.match(src, /dispatchServiceAction\(String action\)/);
  assert.match(src, /setWillPauseWhenDucked\(false\)/);
  assert.match(src, /METADATA_KEY_ALBUM_ART/);
  assert.match(src, /decodeArtworkDataUrl/);
  assert.match(src, /MusicPlaybackService\.setMediaContext/);
});

await uji('A2.4 AudioLibraryPlugin menyertakan albumArtUri dari MediaStore', () => {
  const src = fs.readFileSync(path.join(akar, 'android/app/src/main/java/id/hara/app/AudioLibraryPlugin.java'), 'utf8');
  assert.match(src, /albumArtUri/);
  assert.match(src, /content:\/\/media\/external\/audio\/albumart/);
});

await uji('A2.2 mesin.aturInfoSistem menyalurkan artis, album, dan artwork ke navigator.mediaSession', async () => {
  const M = await muat('docs/musik/mesin.js');
  M.aturInfoSistem({ artis: 'Yorushika', album: 'Elma', artwork: 'data:image/jpeg;base64,AAAA' });
  assert.equal(globalThis.navigator.mediaSession.metadata.artist, 'Yorushika');
  assert.equal(globalThis.navigator.mediaSession.metadata.album, 'Elma');
  assert.deepEqual(globalThis.navigator.mediaSession.metadata.artwork, [{ src: 'data:image/jpeg;base64,AAAA' }]);
});

await uji('A2.3 mesin.aturDucking mengubah status sedangDucking & me-ramp duckGain saat aktif', async () => {
  const M = await muat('docs/musik/mesin.js');
  assert.equal(M.sedangDucking(), false);
  assert.equal(M.aturDucking(true, 0.25), true);
  assert.equal(M.sedangDucking(), true);
  assert.equal(M.aturDucking(false), false);
  assert.equal(M.sedangDucking(), false);
});

await uji('A2.2 & A2.3 kontrol-notif memisahkan duck vs transient & menghindari kirim artwork berulang', async () => {
  const listeners = new Map();
  const updates = [];
  globalThis.window = {
    Capacitor: {
      getPlatform: () => 'android',
      Plugins: {
        MusicControls: {
          addListener: (name, cb) => { listeners.set(name, cb); return Promise.resolve({}); },
          update: payload => { updates.push(payload); return Promise.resolve(); },
          clear: () => Promise.resolve(),
        },
      },
    },
  };
  const KN = await muat('docs/musik/kontrol-notif.js');
  const log = [];
  KN.pasangKontrolNotifikasi({
    play: () => log.push('play'),
    pause: () => log.push('pause'),
    duck: on => log.push(on ? 'duck:on' : 'duck:off'),
  });

  // 1) Ducking tidak memanggil pause, dan pulih dengan duck:off saat gain
  listeners.get('audioFocus')({ state: 'duck' });
  listeners.get('audioFocus')({ state: 'gain' });
  assert.deepEqual(log, ['duck:on', 'duck:off']);

  // 2) Transient tetap pause lalu play saat gain
  log.length = 0;
  listeners.get('audioFocus')({ state: 'transient' });
  listeners.get('audioFocus')({ state: 'gain' });
  assert.deepEqual(log, ['pause', 'play']);

  // 3) Loss menghentikan duck & mem-pause
  log.length = 0;
  listeners.get('audioFocus')({ state: 'duck' });
  listeners.get('audioFocus')({ state: 'loss' });
  assert.deepEqual(log, ['duck:on', 'duck:off', 'pause']);

  // 4) Artwork hanya dikirim saat pertama / berubah, bukan setiap tick waktu
  const lagu = { id: 'l1', nama: 'Sora', artis: 'A', album: 'B', durasi: 180 };
  const k = { id: 'l1', status: 'putar', durasi: 180, posisi: 5, tempo: 1 };
  KN.sinkronkanKontrolNotifikasi(lagu, k, { artwork: 'data:image/png;base64,XYZ' });
  KN.sinkronkanKontrolNotifikasi(lagu, { ...k, posisi: 10 }, { artwork: 'data:image/png;base64,XYZ' });
  KN.sinkronkanKontrolNotifikasi(lagu, { ...k, posisi: 12 }, { artwork: 'data:image/png;base64,NEWDATA' });
  assert.equal(updates.length, 3);
  assert.equal(updates[0].artwork, 'data:image/png;base64,XYZ');
  assert.equal('artwork' in updates[1], false);
  assert.equal(updates[2].artwork, 'data:image/png;base64,NEWDATA');
  delete globalThis.window;
});

await uji('A2.4 normalisasiSet & saringLaguPerangkat mendukung durasi min dan include/exclude folder', async () => {
  const L = await muat('docs/musik/logika.js');
  const set = L.normalisasiSet({ filterDurasiMin: 30, filterFolder: ' -WhatsApp , Music ' });
  assert.equal(set.filterDurasiMin, 30);
  assert.equal(set.filterFolder, '-WhatsApp , Music');

  const contoh = [
    { id: '1', sumber: 'lokal', durasi: 5, lokasi: '' }, // impor manual: tidak pernah tersaring
    { id: '2', sumber: 'perangkat', durasi: 8, lokasi: 'Music/Short' }, // < 30 dtk: tersaring
    { id: '3', sumber: 'perangkat', durasi: 180, lokasi: 'Music/Anime' }, // cocok
    { id: '4', sumber: 'perangkat', durasi: 120, lokasi: 'Music/WhatsApp Audio' }, // dikecualikan -WhatsApp
    { id: '5', sumber: 'perangkat', durasi: 210, lokasi: 'Download/Podcast' }, // tidak cocok include Music
  ];

  // Tanpa filter -> semua tampil
  assert.equal(L.saringLaguPerangkat(contoh, L.SET_AWAL).length, 5);

  // Filter durasi >= 30 & include Music & exclude WhatsApp -> lokal(1) + Music/Anime(3)
  const hasil = L.saringLaguPerangkat(contoh, set);
  assert.deepEqual(hasil.map(x => x.id), ['1', '3']);

  // Hanya exclude -WhatsApp tanpa include -> semua kecuali 4 (dan 2 bila durasi min 30)
  const hasilExclude = L.saringLaguPerangkat(contoh, { filterDurasiMin: 0, filterFolder: '-WhatsApp' });
  assert.deepEqual(hasilExclude.map(x => x.id), ['1', '2', '3', '5']);
});

await uji('A2.4 simpan.daftarLagu menerapkan filter perangkat secara non-destruktif', async () => {
  storage.clear();
  const S = await muat('docs/musik/simpan.js');
  const Set = await muat('docs/musik/set.js');
  S.sinkronkanLaguPerangkat([
    { id: 'audio:1', title: 'VN', duration: 4000, location: 'WhatsApp/Voice Notes/', uri: 'content://1' },
    { id: 'audio:2', title: 'Symphony', duration: 240000, location: 'Music/Classical/', uri: 'content://2' },
    { id: 'audio:3', title: 'Ringtone', duration: 12000, location: 'Notifications/', uri: 'content://3' },
  ]);
  assert.equal(S.daftarLagu().length, 3);
  assert.deepEqual(S.semuaFolderPerangkat(), ['Music/Classical', 'Notifications', 'WhatsApp/Voice Notes']);

  Set.ubahSet({ filterDurasiMin: 30, filterFolder: '-WhatsApp, -Notifications' });
  assert.deepEqual(S.daftarLagu().map(x => x.nama), ['Symphony']);
  // Data mentah tetap utuh bila filter dimatikan kembali
  assert.equal(S.daftarLagu({ termasukTersaring: true }).length, 3);
  Set.ubahSet({ filterDurasiMin: 0, filterFolder: '' });
  assert.equal(S.daftarLagu().length, 3);
});

await uji('A2.4 pengaturanView merender kartu Filter pustaka perangkat', async () => {
  const P = await muat('docs/musik/pengaturan.js');
  const html = P.pengaturanView();
  assert.match(html, /Filter pustaka perangkat/);
  assert.match(html, /data-set="filter-durasi"/);
  assert.match(html, /data-set-input="filter-folder"/);
});

console.log(`\nSemua ${lulus} uji Musik Bagian A2 lulus.`);
