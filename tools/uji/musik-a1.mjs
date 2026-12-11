/**
 * Uji otomatis Musik Bagian A1 (A1.1–A1.7):
 *  A1.1 De-click ramp pada peralihan efek DSP saat audio berjalan
 *  A1.2 Kurva equal-power crossfade (cos² + sin² = 1) & wall-clock guard
 *  A1.3 Cache parseLrc (ambilBarisLrc) & optimasi tick waktu tanpa forced reflow
 *  A1.4 Pratinjau posisi seek bar real-time saat menyeret sebelum audio dimuat
 *  A1.5 Persistensi antrean pengguna ke localStorage (hara.v1.musik.antrean)
 *  A1.6 Perlindungan metadata manual (metaKustom) saat rescan MediaStore
 *  A1.7 Pemuatan IR Convolution dengan retry cache-eviction & status/galat UI
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { JSDOM } from 'jsdom';

const root = resolve(process.cwd(), 'docs');
const dom = new JSDOM(readFileSync(resolve(root, 'index.html'), 'utf8'), { url: 'http://localhost/' });

globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.self = dom.window;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Element = dom.window.Element;
globalThis.Node = dom.window.Node;
globalThis.CustomEvent = dom.window.CustomEvent;
globalThis.Event = dom.window.Event;
globalThis.PointerEvent = dom.window.MouseEvent;

let lolos = 0;
let gagal = 0;
function cek(nama, kondisi, detail = '') {
  if (kondisi) {
    lolos++;
    console.log('  OK ', nama);
  } else {
    gagal++;
    console.error('  GAGAL', nama, detail);
  }
}

const appSrc = readFileSync(resolve(root, 'app.js'), 'utf8');
const qv = (appSrc.match(/\?v=\d+/) || [''])[0];
const imp = rel => import(`file://${resolve(root, rel)}${qv}`);

/* ════════ A1.1 ANTI-KLIK RAMP PADA PERALIHAN EFEK DSP ════════ */
console.log('— A1.1 Anti-klik / anti-pop ramp pada efek DSP —');
{
  const { buatRantaiEfek, DECLICK_DETIK } = await imp('musik/efek-dsp.js');
  const { efekAwal } = await imp('musik/efek-data.js');

  const logRamp = [];
  const makeNode = () => ({
    gain: {
      value: 1,
      setTargetAtTime() {},
      cancelScheduledValues(t) { logRamp.push(['cancel', t]); },
      setValueAtTime(v, t) { this.value = v; logRamp.push(['set', v, t]); },
      linearRampToValueAtTime(v, t) { this.value = v; logRamp.push(['ramp', v, t]); },
    },
    delayTime: { value: 0, setTargetAtTime() {} },
    frequency: { value: 1000, setTargetAtTime() {} },
    Q: { value: 0, setTargetAtTime() {} },
    pan: { value: 0, setTargetAtTime() {} },
    connect() {},
    disconnect() {},
  });
  const ctxMock = {
    state: 'running',
    currentTime: 2.0,
    createGain: makeNode,
    createDelay: makeNode,
    createBiquadFilter: makeNode,
    createChannelSplitter: makeNode,
    createChannelMerger: makeNode,
    createStereoPanner: makeNode,
  };
  const masuk = makeNode();
  const keluar = makeNode();
  const rantai = buatRantaiEfek(ctxMock, masuk, keluar);
  const awal = efekAwal();
  rantai.atur(awal); // sambung perdana (tanpa ramp)
  const rampSebelum = logRamp.length;
  const nyala = efekAwal();
  nyala.lebar.aktif = true;
  rantai.atur(nyala); // ubah efek saat audio running → harus memicu ramp turun
  await new Promise(r => setTimeout(r, Math.ceil(DECLICK_DETIK * 1000) + 35));
  const rampTurun = logRamp.some(x => x[0] === 'ramp' && x[1] < 0.01);
  const rampNaik = logRamp.some(x => x[0] === 'ramp' && x[1] === 1);
  cek('A1.1a sambung perdana sinkron tanpa delay ramp', rampSebelum === 0);
  cek('A1.1b peralihan efek saat running memicu ramp turun ke ~0 lalu naik ke 1', rampTurun && rampNaik);
  rantai.lepas();
}

/* ════════ A1.2 EQUAL-POWER CROSSFADE ════════ */
console.log('— A1.2 Kurva equal-power crossfade —');
{
  const { kurvaCrossfade } = await imp('musik/logika.js');
  const outC = kurvaCrossfade('keluar', 1, 33);
  const inC = kurvaCrossfade('masuk', 1, 33);
  const midOut = outC[16];
  const midIn = inC[16];
  const dayaTengah = midOut * midOut + midIn * midIn;
  cek('A1.2a kurva keluar dimulai 1 & berakhir ~0, kurva masuk 0 → 1',
    Math.abs(outC[0] - 1) < 1e-5 && Math.abs(outC[32]) < 1e-5 &&
    Math.abs(inC[0]) < 1e-5 && Math.abs(inC[32] - 1) < 1e-5);
  cek('A1.2b titik tengah memenuhi equal-power (cos² + sin² ≈ 1, tanpa drop -6 dB)',
    Math.abs(dayaTengah - 1) < 1e-4 && midOut > 0.7 && midIn > 0.7, `daya=${dayaTengah}`);

  const mesinSrc = readFileSync(resolve(root, 'musik/mesin.js'), 'utf8');
  cek('A1.2c mesin.js memakai kurvaCrossfade + pengawal wall-clock periksaPudarSelesai',
    mesinSrc.includes('kurvaCrossfade') && mesinSrc.includes('periksaPudarSelesai'));
}

/* ════════ A1.3 & A1.4 CACHE LRC + SEEK PREVIEW REAL-TIME ════════ */
console.log('— A1.3 Cache parseLrc & A1.4 Pratinjau seek real-time —');
{
  const S = await imp('musik/simpan.js');
  const layar = await imp('musik/layar.js');
  const router = await imp('core/router.js');

  const lrc = '[00:05.00]Baris satu\n[00:12.50]Baris dua';
  const r1 = layar.ambilBarisLrc('song1', lrc);
  const r2 = layar.ambilBarisLrc('song1', lrc);
  const r3 = layar.ambilBarisLrc('song1', '[00:05.00]Berubah');
  cek('A1.3a ambilBarisLrc mengembalikan referensi cache yang sama bila id & isi identik',
    r1 === r2 && r1.length === 2);
  cek('A1.3b ambilBarisLrc memperbarui cache saat isi LRC berubah',
    r3 !== r1 && r3[0].teks === 'Berubah');

  S.sinkronkanLaguPerangkat([{
    id: '101', uri: 'content://media/external/audio/media/101',
    title: 'Lagu Uji', displayName: 'lagu-uji.mp3', duration: 200000, size: 1000,
    artist: 'Artis Asli', album: 'Album Asli',
  }]);
  router.registerViews({ musik: layar.musikView }, { musik: 'Musik' });
  layar.pasangLayar();
  router.go('musik');
  const gel = document.querySelector('[data-mus-gel]');
  gel.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 74, right: 200, bottom: 74 });
  gel.dispatchEvent(new dom.window.MouseEvent('pointerdown', { bubbles: true, clientX: 100 }));
  const posTeks = document.querySelector('[data-mus-out="posisi"]')?.textContent;
  const knobLeft = document.querySelector('[data-mus-knob2]')?.style.left;
  gel.dispatchEvent(new dom.window.MouseEvent('pointerup', { bubbles: true, clientX: 100 }));
  cek('A1.4 pratinjau seek bar langsung menggeser knob & label waktu ke 50% (1:40) meski belum ter-decode',
    posTeks === '1:40' && Math.abs(parseFloat(knobLeft) - 50) < 0.1, `pos=${posTeks}, knob=${knobLeft}`);
}

/* ════════ A1.5 PERSISTENSI ANTREAN KE LOCALSTORAGE ════════ */
console.log('— A1.5 Persistensi antrean pengguna —');
{
  const S = await imp('musik/simpan.js');
  const A = await imp('musik/aksi.js');
  S.sinkronkanLaguPerangkat([
    { id: '201', uri: 'content://media/external/audio/media/201', title: 'Satu', duration: 60000 },
    { id: '202', uri: 'content://media/external/audio/media/202', title: 'Dua', duration: 60000 },
  ]);
  A.kosongkanAntrean();
  A.toggleAntrean('android-audio:201');
  A.toggleAntrean('android-audio:202');
  const tersimpan = JSON.parse(localStorage.getItem('hara.v1.musik.antrean') || '[]');
  cek('A1.5a antrean pengguna tersimpan otomatis di localStorage',
    tersimpan.length === 2 && tersimpan[0] === 'android-audio:201' && tersimpan[1] === 'android-audio:202');

  A.pindahAntrean(1, -1);
  const pulih = A.muatUlangAntreanTersimpan();
  cek('A1.5b urutan baru bertahan dan dipulihkan utuh oleh muatUlangAntreanTersimpan',
    pulih[0] === 'android-audio:202' && pulih[1] === 'android-audio:201');
  A.kosongkanAntrean();
}

/* ════════ A1.6 PERLINDUNGAN METADATA MANUAL SAAT RESCAN MEDIASTORE ════════ */
console.log('— A1.6 Perlindungan metadata manual saat rescan MediaStore —');
{
  const S = await imp('musik/simpan.js');
  S.sinkronkanLaguPerangkat([{
    id: '301', uri: 'content://media/external/audio/media/301',
    title: 'Judul Lama', artist: 'Artis Lama', album: 'Album Lama', duration: 120000,
  }]);
  S.perbaruiLagu('android-audio:301', {
    nama: 'Judul Edit Manual', artis: 'Artis Manual', album: 'Album Manual', metaKustom: true,
  });
  /* Rescan MediaStore membawa metadata lama dari berkas */
  S.sinkronkanLaguPerangkat([{
    id: '301', uri: 'content://media/external/audio/media/301',
    title: 'Judul Lama', artist: 'Artis Lama', album: 'Album Lama', duration: 120000,
  }]);
  const l = S.laguById('android-audio:301');
  cek('A1.6 metadata manual (nama, artis, album) tetap dipertahankan setelah rescan MediaStore',
    l.nama === 'Judul Edit Manual' && l.artis === 'Artis Manual' && l.album === 'Album Manual' && l.metaKustom === true);
}

/* ════════ A1.7 KETANGGUHAN PEMUATAN IR & RETRY CACHE EVICTION ════════ */
console.log('— A1.7 Ketangguhan pemuatan IR Convolution & retry —');
{
  const { muatIr, statusIr, resetCacheIr } = await imp('musik/efek-dsp.js');
  const fetchAsli = globalThis.fetch;
  let percobaan = 0;
  globalThis.fetch = async () => {
    percobaan++;
    if (percobaan <= 3) return { ok: false, status: 500 }; // gagal semua 3 kandidat URL pada panggilan pertama
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(16) };
  };
  const ctxFake = {
    decodeAudioData: async () => ({
      numberOfChannels: 1,
      getChannelData: () => new Float32Array([0.5, 0.5]),
    }),
  };
  let gagalPertama = false;
  try { await muatIr(ctxFake, 'aula'); } catch { gagalPertama = true; }
  const stGagal = statusIr();
  /* Panggilan kedua harus bisa retry karena cache gagal sudah dihapus! */
  const hasilKedua = await muatIr(ctxFake, 'aula');
  const stSiap = statusIr();
  globalThis.fetch = fetchAsli;
  resetCacheIr(ctxFake);

  cek('A1.7a kegagalan fetch IR melaporkan status gagal dan membersihkan cache agar bisa retry',
    gagalPertama && stGagal.status === 'gagal');
  cek('A1.7b retry muatIr berhasil memuat buffer & menormalisasi skala energi + status siap',
    hasilKedua && hasilKedua.skala > 0 && stSiap.status === 'siap');
}

console.log(`\nRingkasan Musik Bagian A1: ${lolos} lolos, ${gagal} gagal`);
if (gagal > 0) process.exit(1);
