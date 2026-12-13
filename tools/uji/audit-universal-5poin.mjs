/* Uji Regresi Universal 5 Poin (Studio Piksel, Musik WebM, Catatan Keyboard, & Galeri Kartu). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const baca = rel => readFileSync(resolve(ROOT, rel), 'utf8');
const muat = rel => import(pathToFileURL(resolve(ROOT, rel)).href);

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus++;
  console.log(`  ✓ ${nama}`);
}

console.log('=== Uji Regresi Universal 5 Poin ===');

await uji('1. Studio Piksel: preview & kanvas tajam (DPR-aware, imageSmoothingEnabled=false, image-rendering: pixelated)', async () => {
  const kv = baca('docs/pixel/kanvas-view.js');
  const css = baca('docs/styles/pixel.css');
  const simpan = baca('docs/pixel/simpan.js');

  assert.match(kv, /Math\.min\(3,\s*window\.devicePixelRatio/, 'DPR mendukung layar 3× HP modern');
  assert.match(kv, /mctx\.imageSmoothingEnabled\s*=\s*false/, 'Mini preview memakai nearest-neighbor tajam');
  assert.doesNotMatch(kv, /mctx\.imageSmoothingEnabled\s*=\s*downscale/, 'Tidak boleh menyalakan bilinear blur saat downscale pixel art');
  assert.match(css, /\.px-canvas\s*\{[\s\S]*?image-rendering:\s*pixelated/, '.px-canvas wajib pixelated');
  assert.match(css, /\.px-mini canvas\s*\{[\s\S]*?image-rendering:\s*pixelated/, '.px-mini canvas wajib pixelated');
  assert.match(simpan, /Math\.floor\(256\s*\/\s*Math\.max/, 'Thumbnail galeri diserialisasi hingga 256px agar tajam di layar HiDPI');
});

await uji('2a. Musik Android Native: AudioLibraryPlugin memindai Video WebM, Files, & Downloads + izin videoMedia + dedup', async () => {
  const java = baca('android/app/src/main/java/id/hara/app/AudioLibraryPlugin.java');
  assert.match(java, /alias = "videoMedia"/, 'Punya alias izin khusus videoMedia untuk user lama yang sudah punya izin audio');
  assert.match(java, /requestPermissionForAlias\("videoMedia"/, 'Meminta izin videoMedia bila audio sudah granted tetapi video belum');
  assert.match(java, /bacaWebmDariFiles\(/, 'Memindai MediaStore.Files & MediaStore.Downloads untuk .webm/.weba/.mka/.opus');
  assert.match(java, /MediaStore\.Files\.getContentUri/, 'Query MediaStore.Files untuk file unduhan WebM');
  assert.match(java, /MediaStore\.Downloads\.getContentUri/, 'Query MediaStore.Downloads (API 29+)');
  assert.match(java, /tandaiJikaBaru\(/, 'Deduplikasi lintas koleksi Audio/Video/Files/Downloads');
});

await uji('2b. Musik JS: perangkat.js meminta izin video saat audioGranted && !videoGranted (agar .webm muncul)', async () => {
  let reqCount = 0;
  let videoOk = false;
  globalThis.window = {
    Capacitor: {
      getPlatform: () => 'android',
      Plugins: {
        AudioLibrary: {
          async checkAccess() { return { granted: true, audioGranted: true, videoGranted: videoOk }; },
          async requestAccess() {
            reqCount++;
            videoOk = true;
            return { granted: true, audioGranted: true, videoGranted: true };
          },
          async listAudio() {
            return {
              granted: true,
              audioGranted: true,
              videoGranted: videoOk,
              songs: videoOk
                ? [{ id: 'video:9', uri: 'content://media/external/video/media/9', title: 'Lagu WebM', displayName: 'lagu.webm', duration: 0, size: 1200000, mimeType: 'video/webm' }]
                : [],
            };
          },
        },
      },
    },
  };
  try {
    const P = await muat('docs/musik/perangkat.js');
    const hasil = await P.pindaiAudioPerangkat();
    assert.equal(reqCount, 1, 'Harus memanggil requestAccess() untuk melengkapi izin video/WebM');
    assert.equal(hasil.videoGranted, true);
    assert.equal(hasil.songs.length, 1);
    assert.equal(hasil.songs[0].displayName, 'lagu.webm');
  } finally {
    delete globalThis.window;
  }
});

await uji('2c. Musik logika & UI: WebM berdurasi 0 tidak terbuang oleh filter durasi & input terima video/webm/.weba/.mka', async () => {
  const L = await muat('docs/musik/logika.js');
  assert.equal(L.kemungkinanAudio({ name: 'rekaman', type: 'video/webm' }), true);
  assert.equal(L.kemungkinanAudio({ name: 'musik.weba', type: '' }), true);
  assert.equal(L.kemungkinanAudio({ name: 'track.mka', type: '' }), true);

  const daftar = [
    { id: 'w1', sumber: 'perangkat', nama: 'Lagu WebM', namaBerkas: 'lagu.webm', tipe: 'video/webm', durasi: 0, ukuran: 800000, lokasi: 'Download/' },
    { id: 's1', sumber: 'perangkat', nama: 'Notif', namaBerkas: 'notif.mp3', tipe: 'audio/mpeg', durasi: 4, ukuran: 20000, lokasi: 'Notifications/' },
  ];
  const tersaring = L.saringLaguPerangkat(daftar, { filterDurasiMin: 30, filterFolder: '' });
  assert.deepEqual(tersaring.map(x => x.id), ['w1'], 'WebM dengan durasi=0 harus tetap tampil di katalog meski filterDurasiMin=30');

  const layar = baca('docs/musik/layar.js');
  const kontrol = baca('docs/musik/layar-kontrol.js');
  assert.match(layar, /data-mus-folder[^>]*video\/webm|video\/webm[^>]*data-mus-folder/, 'Input folder menerima video/webm');
  assert.match(kontrol, /data-mus="berkas-impor"/, 'Pengguna Android tetap punya tombol impor berkas manual untuk file di luar MediaStore');
});

await uji('3. Catatan: masuk ke catatan tidak otomatis membuka keyboard (inputmode=none, tak fokus); ketuk teks melepas kunci', async () => {
  const html = baca('docs/index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  const dom = new JSDOM(html, { url: 'https://hara.local/' });
  globalThis.window = dom.window;
  globalThis.self = dom.window;
  globalThis.document = dom.window.document;
  globalThis.HTMLElement = dom.window.HTMLElement;
  globalThis.Node = dom.window.Node;
  globalThis.Element = dom.window.Element;
  globalThis.Event = dom.window.Event;
  globalThis.CustomEvent = dom.window.CustomEvent;
  globalThis.MouseEvent = dom.window.MouseEvent;
  globalThis.KeyboardEvent = dom.window.KeyboardEvent;
  globalThis.localStorage = dom.window.localStorage;
  globalThis.sessionStorage = dom.window.sessionStorage;
  globalThis.requestAnimationFrame = cb => setTimeout(() => cb(Date.now()), 0);
  globalThis.cancelAnimationFrame = id => clearTimeout(id);
  globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });

  const { state } = await muat('docs/core/store.js');
  const { makeNote, makeBlock } = await muat('docs/notes/note-model.js');
  const { notesModule } = await muat('docs/notes/index.js');
  const { openNote } = await muat('docs/notes/model.js');
  notesModule.init();

  const n = makeNote({
    id: 'uji-kb-1',
    title: 'Catatan Uji Keyboard',
    blocks: [makeBlock({ type: 'paragraph', content: 'Isi paragraf pertama' })],
  });
  state.notes.unshift(n);
  openNote('uji-kb-1');
  await new Promise(r => setTimeout(r, 40));

  const doc = dom.window.document.querySelector('.ed-doc');
  const title = dom.window.document.querySelector('.ed-t');
  assert.ok(doc, '.ed-doc terpasang');
  assert.equal(doc.getAttribute('inputmode'), 'none', 'inputmode harus dikunci "none" saat baru masuk catatan');
  assert.notEqual(dom.window.document.activeElement, doc, '.ed-doc tidak boleh terfokus otomatis');
  assert.notEqual(dom.window.document.activeElement, title, 'Judul catatan tidak boleh terfokus otomatis');

  /* Ketukan nyata pada teks di .ed-doc melepas kunci agar keyboard terbuka saat mengetik */
  const ev = new dom.window.Event('pointerdown', { bubbles: true, cancelable: true });
  doc.firstElementChild.dispatchEvent(ev);
  assert.equal(doc.getAttribute('inputmode'), null, 'Ketukan pada teks melepas inputmode="none"');
});

await uji('4. Studio Piksel Galeri Kartu: bebas overflow (flex + overflow:hidden + object-fit:contain) & struktur kartu rapi', async () => {
  const css = baca('docs/styles/pixel.css');
  const layar = baca('docs/pixel/layar.js');

  const mThumb = css.match(/\.px-card-thumb\s*\{([^}]+)\}/);
  assert.ok(mThumb, '.px-card-thumb ditemukan');
  assert.match(mThumb[1], /display:\s*flex/, '.px-card-thumb memakai flex bukan grid tak-terklip');
  assert.match(mThumb[1], /overflow:\s*hidden/, '.px-card-thumb mengklip konten dengan overflow: hidden');

  const mImg = css.match(/\.px-card-thumb img\s*\{([^}]+)\}/);
  assert.ok(mImg, '.px-card-thumb img ditemukan');
  assert.match(mImg[1], /max-width:\s*100%/);
  assert.match(mImg[1], /max-height:\s*100%/);
  assert.match(mImg[1], /object-fit:\s*contain/);

  assert.match(layar, /class="px-card-frame"/, 'Thumbnail dibungkus .px-card-frame terisolasi');
  assert.match(layar, /class="px-card-dim"/, 'Badge dimensi rapi tampil di sudut kartu');

  const mPix = css.match(/\.px-pix-stage\s*\{([^}]+)\}/);
  assert.ok(mPix && /display:\s*flex/.test(mPix[1]) && /overflow:\s*hidden/.test(mPix[1]), '.px-pix-stage juga bebas overflow grid');
});

console.log(`\nSemua ${lulus}/6 uji regresi Universal 5 Poin LULUS!`);
process.exit(0);
