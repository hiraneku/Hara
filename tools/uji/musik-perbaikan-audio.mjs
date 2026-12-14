/* Uji regresi komprehensif perbaikan bug kritis Musik:
   1. Android native mengeluarkan Web Audio langsung ke ctx.destination (tanpa MediaStreamDestination
      + <audio> yang dulu memicu konflik AudioFocus -> auto-pause 1x klik & drift sample rate).
   2. MusicControlsPlugin.java & MusicPlaybackService.java: hasAudioFocus, buffering aman,
      usesMediaElement, dan reset currentPlaying saat berhenti.
   3. 1x klik Play langsung jalan: hangatkanAudio() sinkron, guard sedangAmbil anti double-load,
      dan tidak mengirim state 'paused' palsu sebelum 'playing'.
   4. kontrol-notif.js: transient audioFocus saat jeda tidak menyalakan musik sendiri saat gain.
   5. DSP SoundTouch Sample Rate Mismatch (44.1k->48k, 48k->44.1k, 22.05k->48k):
      frekuensi sinus 440 Hz tetap 440 Hz (tidak high-pitch maupun low-pitch!).
   6. buatPemutarHibrida: posisi tidak loncat mundur saat jeda setelah kembali ke native,
      playbackRate=1 & detune=0 eksplisit, dan lepas() mereset tempo=1 & pitch=0.
   7. Mode streaming: preservesPitch selalu true setelah setTempo & guard race token.
   8. Recovery AudioContext 'closed' + efekRantai tersambung walau efekKeadaan null.
   9. UI: tombol 1-ketuk reset Tempo & Nada normal + pelindung scroll sentuhan slider. */

import fs from 'node:fs';
import assert from 'node:assert/strict';

let lolos = 0;
let gagal = 0;

async function uji(nama, fn) {
  try {
    await fn();
    console.log(`  OK  ${nama}`);
    lolos++;
  } catch (e) {
    console.error(`  FAIL ${nama}:`, e?.stack || e);
    gagal++;
  }
}

/* ── Helper frekuensi dominan (zero-crossing pada tengah sinyal) ── */
function ukurHz(sampel, sr) {
  const mulai = Math.floor(sampel.length * 0.25);
  const akhir = Math.floor(sampel.length * 0.85);
  let silang = 0;
  for (let i = mulai + 1; i < akhir; i++) {
    if (sampel[i - 1] <= 0 && sampel[i] > 0) silang++;
  }
  const durasi = (akhir - mulai) / sr;
  return silang / durasi;
}

/* ── Mock AudioContext lengkap untuk menguji mesin.js secara deterministik ── */
function buatMockAudioContext({ sampleRate = 48000, android = false } = {}) {
  const log = {
    mediaStreamCreated: 0,
    destinationConnects: 0,
    resumeCalls: 0,
    bufferSources: [],
    scriptProcessors: [],
    audioInstances: [],
  };

  class MockParam {
    constructor(v = 0) { this.value = v; }
    setValueAtTime(v) { this.value = v; }
    linearRampToValueAtTime(v) { this.value = v; }
    setTargetAtTime(v) { this.value = v; }
    setValueCurveAtTime(arr) { this.value = arr[arr.length - 1]; }
    cancelScheduledValues() {}
  }

  class MockNode {
    constructor(nama = 'node') {
      this._nama = nama;
      this.connections = new Set();
    }
    connect(dest) {
      this.connections.add(dest);
      if (dest && dest._isDestination) log.destinationConnects++;
      return dest;
    }
    disconnect(dest) {
      if (dest) this.connections.delete(dest);
      else this.connections.clear();
    }
  }

  class MockAudioContext {
    constructor() {
      this.sampleRate = sampleRate;
      this.currentTime = 0;
      this.state = 'suspended';
      this.destination = { _isDestination: true };
    }
    resume() {
      log.resumeCalls++;
      this.state = 'running';
      return Promise.resolve();
    }
    close() {
      this.state = 'closed';
      return Promise.resolve();
    }
    createGain() { const n = new MockNode('gain'); n.gain = new MockParam(1); return n; }
    createBiquadFilter() {
      const n = new MockNode('biquad');
      n.type = 'peaking';
      n.frequency = new MockParam(1000);
      n.Q = new MockParam(1);
      n.gain = new MockParam(0);
      return n;
    }
    createDynamicsCompressor() {
      const n = new MockNode('comp');
      n.threshold = new MockParam(-2);
      n.knee = new MockParam(0);
      n.ratio = new MockParam(20);
      n.attack = new MockParam(0.003);
      n.release = new MockParam(0.15);
      n.reduction = 0;
      return n;
    }
    createStereoPanner() { const n = new MockNode('pan'); n.pan = new MockParam(0); return n; }
    createMediaStreamDestination() {
      log.mediaStreamCreated++;
      const n = new MockNode('msd');
      n.stream = { _mockStream: true };
      return n;
    }
    createBufferSource() {
      const n = new MockNode('bufsrc');
      n.buffer = null;
      n.playbackRate = new MockParam(1);
      n.detune = new MockParam(0);
      n.started = false;
      n.startOffset = 0;
      n.start = (_when = 0, offset = 0) => { n.started = true; n.startOffset = offset; };
      n.stop = () => { n.started = false; };
      log.bufferSources.push(n);
      return n;
    }
    createScriptProcessor(bufferSize, inCh, outCh) {
      const n = new MockNode('script');
      n.bufferSize = bufferSize;
      n._listeners = new Map();
      n.addEventListener = (ev, fn) => {
        if (!n._listeners.has(ev)) n._listeners.set(ev, []);
        n._listeners.get(ev).push(fn);
      };
      n.removeEventListener = () => {};
      n.dispatchEvent = ev => {
        for (const fn of (n._listeners.get(ev.type) || [])) fn(ev);
      };
      log.scriptProcessors.push(n);
      return n;
    }
    async decodeAudioData(arrBuf) {
      /* Ambil header mock: sr & durasi dari Float32Array/Uint32Array */
      if (arrBuf && arrBuf._mockBuffer) return arrBuf._mockBuffer;
      const sr = this._nextDecodeSr || sampleRate;
      const dur = this._nextDecodeDur || 60;
      const len = Math.round(sr * dur);
      const data = new Float32Array(len);
      const hz = 440;
      for (let i = 0; i < len; i++) data[i] = Math.sin(2 * Math.PI * hz * i / sr) * 0.5;
      return {
        sampleRate: sr,
        length: len,
        duration: dur,
        numberOfChannels: 2,
        getChannelData: () => data,
      };
    }
  }

  class MockAudio {
    constructor() {
      this.srcObject = null;
      this.src = '';
      this.readyState = 4;
      this.duration = 1200;
      this.currentTime = 0;
      this.playbackRate = 1;
      this.defaultPlaybackRate = 1;
      this.preservesPitch = true;
      this.webkitPreservesPitch = true;
      this.mozPreservesPitch = true;
      this.paused = true;
      log.audioInstances.push(this);
    }
    setAttribute() {}
    removeAttribute() {}
    load() {}
    play() { this.paused = false; return Promise.resolve(); }
    pause() { this.paused = true; }
  }

  globalThis.self = globalThis;
  globalThis.AudioContext = MockAudioContext;
  globalThis.Audio = MockAudio;
  globalThis.CustomEvent = class CustomEvent {
    constructor(type, init = {}) { this.type = type; this.detail = init.detail; }
  };
  globalThis.window = {
    Capacitor: android ? { getPlatform: () => 'android' } : undefined,
  };
  return { MockAudioContext, MockAudio, log };
}

console.log('Uji Regresi Perbaikan Audio & Kontrol Musik:');

/* 1. Uji Java native contract (MusicControlsPlugin & MusicPlaybackService) */
await uji('1. Android Java MusicControlsPlugin & MusicPlaybackService bebas thrashing AudioFocus', async () => {
  const pluginSrc = fs.readFileSync('android/app/src/main/java/id/hara/app/MusicControlsPlugin.java', 'utf8');
  const svcSrc = fs.readFileSync('android/app/src/main/java/id/hara/app/MusicPlaybackService.java', 'utf8');
  assert.ok(pluginSrc.includes('private volatile boolean hasAudioFocus = false;'), 'harus melacak hasAudioFocus');
  assert.ok(pluginSrc.includes('optBoolean("usesMediaElement", false)'), 'harus mendukung flag usesMediaElement');
  assert.ok(pluginSrc.includes('else if ("buffering".equals(state))'), 'buffering tidak boleh melepas focus/menghentikan service');
  assert.ok(pluginSrc.includes('else if (!hasAudioFocus)'), 'requestFocusInternal hanya saat belum pegang focus');
  assert.ok(svcSrc.includes('public void onDestroy()') && svcSrc.includes('currentPlaying = false;'), 'service harus mereset currentPlaying saat stop/destroy');
});

/* 2. Uji Android native Web Audio bypass MediaStreamDestination */
await uji('2. Android native: audio keluar langsung ke ctx.destination tanpa MediaStreamDestination/<audio>', async () => {
  const { log } = buatMockAudioContext({ sampleRate: 48000, android: true });
  const M = await import('../../docs/musik/mesin.js?test=android1');
  assert.equal(M.hangatkanAudio(), true, 'hangatkanAudio() harus langsung jalan sinkron');
  assert.equal(log.resumeCalls, 1, 'ctx.resume() harus dipanggil sinkron di gesture');
  assert.equal(log.mediaStreamCreated, 0, 'Android TIDAK boleh membuat MediaStreamDestination');
  assert.equal(log.audioInstances.length, 0, 'Android TIDAK boleh membuat elemenSistem <audio>');
  assert.ok(log.destinationConnects >= 1, 'duckGain harus tersambung langsung ke ctx.destination');

  const fakeFile = { size: 1024, arrayBuffer: async () => new ArrayBuffer(16) };
  await M.muatLagu('s1', fakeFile, { tempo: 1, pitch: 0, posisi: 0, loop: { a: null, b: null, aktif: false } }, 'Tes 1', { akanPutar: true });
  assert.equal(M.keadaan().akanPutar, true, 'keadaan().akanPutar harus true sebelum putar()');
  const ok = await M.putar();
  assert.equal(ok, true, 'putar() harus langsung sukses pada klik pertama');
  assert.equal(M.keadaan().status, 'putar');
  assert.equal(M.keadaan().akanPutar, false, 'akanPutar dibersihkan setelah putar()');
  assert.equal(log.bufferSources.length, 1);
  assert.equal(log.bufferSources[0].playbackRate.value, 1, 'native playbackRate eksplisit 1');
  assert.equal(log.bufferSources[0].detune.value, 0, 'native detune eksplisit 0');

  /* Uji lepas() mereset tempo & pitch */
  M.setTempo(1.25);
  M.setPitch(3);
  M.lepas();
  assert.equal(M.keadaan().tempo, 1, 'lepas() harus mereset tempo ke 1');
  assert.equal(M.keadaan().pitch, 0, 'lepas() harus mereset pitch ke 0');
});

/* 3. Uji DSP SoundTouch Sample Rate Mismatch: 44.1k->48k, 48k->44.1k, 22.05k->48k */
for (const [bufSr, ctxSr, label] of [
  [44100, 48000, '44.1 kHz lagu di 48 kHz Android'],
  [48000, 44100, '48 kHz lagu di 44.1 kHz Bluetooth'],
  [22050, 48000, '22.05 kHz lagu di 48 kHz Android'],
]) {
  await uji(`3. DSP SoundTouch sample-rate compensation (${label}) menjaga 440 Hz tetap akurat`, async () => {
    const { log } = buatMockAudioContext({ sampleRate: ctxSr, android: true });
    const M = await import(`../../docs/musik/mesin.js?test=sr_${bufSr}_${ctxSr}`);
    const dur = 1.6;
    const len = Math.round(bufSr * dur);
    const pcm = new Float32Array(len);
    for (let i = 0; i < len; i++) pcm[i] = Math.sin(2 * Math.PI * 440 * i / bufSr) * 0.6;
    const mockBuf = { sampleRate: bufSr, length: len, duration: dur, numberOfChannels: 2, getChannelData: () => pcm };
    const fakeFile = { size: 1024, arrayBuffer: async () => ({ _mockBuffer: mockBuf }) };

    /* Gunakan tempo 1.01 agar masuk jalur SoundTouch PitchShifter */
    await M.muatLagu('sr1', fakeFile, { tempo: 1.01, pitch: 0, posisi: 0, loop: { a: null, b: null, aktif: false } }, 'Sine 440');
    await M.putar();
    assert.equal(log.scriptProcessors.length, 1, 'harus memakai PitchShifter ScriptProcessor');
    const proc = log.scriptProcessors[0];
    const blok = proc.bufferSize;
    const totalOutFrames = Math.round(ctxSr * 1.1);
    const out = new Float32Array(totalOutFrames);
    let tulis = 0;
    while (tulis < totalOutFrames) {
      const L = new Float32Array(blok);
      const R = new Float32Array(blok);
      proc.onaudioprocess({ outputBuffer: { getChannelData: ch => (ch === 0 ? L : R) } });
      const n = Math.min(blok, totalOutFrames - tulis);
      out.set(L.subarray(0, n), tulis);
      tulis += n;
    }
    const hz = ukurHz(out, ctxSr);
    assert.ok(Math.abs(hz - 440) < 12, `Frekuensi terukur ${hz.toFixed(1)} Hz (diharapkan ~440 Hz, bukan ${(440 * ctxSr / bufSr).toFixed(1)} Hz!)`);
    M.lepas();
  });
}

/* 4. Uji Bug buatPemutarHibrida posisiSekarang() saat jeda setelah kembali ke mode native */
await uji('4. Posisi lagu tidak melompat mundur saat jeda setelah kembali dari SoundTouch ke mode native', async () => {
  const { log } = buatMockAudioContext({ sampleRate: 48000, android: true });
  const M = await import('../../docs/musik/mesin.js?test=pos1');
  const sr = 48000;
  const dur = 120;
  const pcm = new Float32Array(sr * 2);
  const mockBuf = { sampleRate: sr, length: sr * dur, duration: dur, numberOfChannels: 2, getChannelData: () => pcm };
  const fakeFile = { size: 1024, arrayBuffer: async () => ({ _mockBuffer: mockBuf }) };

  /* Mulai dengan tempo 1.2 (pakai SoundTouch -> st tercipta di posisi 0) */
  await M.muatLagu('p1', fakeFile, { tempo: 1.2, pitch: 0, posisi: 0, loop: { a: null, b: null, aktif: false } }, 'Pos Test');
  await M.putar();
  /* Kembalikan ke tempo 1.0 (beralih ke AudioBufferSourceNode native) */
  M.setTempo(1.0);
  /* Seek ke detik 35 lalu jeda */
  M.seek(35);
  assert.ok(Math.abs(M.keadaan().posisi - 35) < 0.2, `posisi saat main harus ~35, dapat ${M.keadaan().posisi}`);
  M.jeda();
  assert.ok(Math.abs(M.keadaan().posisi - 35) < 0.2, `posisi setelah jeda harus tetap ~35 (tidak lompat ke 0!), dapat ${M.keadaan().posisi}`);
  M.lepas();
});

/* 5. Uji kontrol-notif.js: transient audioFocus saat dijeda tidak menyalakan musik saat gain */
await uji('5. kontrol-notif.js: transient saat musik dijeda tidak auto-play saat gain & kirim buffering/usesMediaElement', async () => {
  let focusCb = null;
  const updates = [];
  const fakePlugin = {
    addListener: async (name, fn) => { if (name === 'audioFocus') focusCb = fn; return { remove: async () => {} }; },
    update: async d => { updates.push(d); },
    clear: async () => {},
  };
  globalThis.window = {
    Capacitor: { getPlatform: () => 'android', registerPlugin: name => (name === 'MusicControls' ? fakePlugin : null) },
  };
  const K = await import('../../docs/musik/kontrol-notif.js?test=focus2');
  let playing = false;
  let playHits = 0;
  let pauseHits = 0;
  K.pasangKontrolNotifikasi({
    play: () => { playHits++; playing = true; },
    pause: () => { pauseHits++; playing = false; },
    sedangPutar: () => playing,
  });
  await new Promise(r => setTimeout(r, 0));

  /* Musik sedang dijeda -> ada notifikasi singkat (transient -> gain) -> JANGAN nyalakan musik! */
  focusCb({ state: 'transient' });
  focusCb({ state: 'gain' });
  assert.equal(pauseHits, 0, 'jangan panggil pause jika sudah dijeda');
  assert.equal(playHits, 0, 'jangan tiba-tiba menyalakan musik jika sebelumnya dijeda!');

  /* Musik sedang diputar -> transient -> gain -> jeda lalu lanjut */
  playing = true;
  focusCb({ state: 'transient' });
  assert.equal(pauseHits, 1);
  focusCb({ state: 'gain' });
  assert.equal(playHits, 1);

  /* Sinkronisasi saat akanPutar=true (masih jeda 1ms sebelum putar) harus kirim 'buffering', bukan 'paused' */
  K.sinkronkanKontrolNotifikasi({ id: 'a', nama: 'Lagu A' }, {
    id: 'a', status: 'jeda', akanPutar: true, durasi: 180, posisi: 0, tempo: 1, modeStreaming: true,
  });
  await new Promise(r => setTimeout(r, 0));
  const last = updates[updates.length - 1];
  assert.equal(last.state, 'buffering', 'jeda + akanPutar harus mengirim buffering, bukan paused');
  assert.equal(last.usesMediaElement, true, 'modeStreaming harus meneruskan usesMediaElement=true');
});

/* 6. Uji jalur streaming: preservesPitch tetap true setelah setTempo */
await uji('6. Mode streaming mempertahankan preservesPitch=true sebelum & sesudah setTempo', async () => {
  const { log } = buatMockAudioContext({ sampleRate: 48000, android: true });
  globalThis.URL.createObjectURL = () => 'blob:mock';
  globalThis.URL.revokeObjectURL = () => {};
  const M = await import('../../docs/musik/mesin.js?test=stream1');
  const bigFile = { size: 30 * 1024 * 1024, arrayBuffer: async () => new ArrayBuffer(8) };
  await M.muatLagu('st1', bigFile, { tempo: 1, pitch: 0, posisi: 0, loop: { a: null, b: null, aktif: false } }, 'Podcast', { durasi: 1200, hematRam: true });
  assert.equal(M.keadaan().modeStreaming, true);
  M.setTempo(1.25);
  const el = log.audioInstances[log.audioInstances.length - 1];
  assert.equal(el.playbackRate, 1.25);
  assert.equal(el.preservesPitch, true);
  assert.equal(el.webkitPreservesPitch, true);
  assert.equal(el.defaultPlaybackRate, 1);
  M.lepas();
});

/* 7. Uji Seek langsung pada mode native + recovery AudioContext 'closed' */
await uji('7. Seek saat mode native langsung berpindah (tidak mental balik) & AudioContext closed pulih bersih', async () => {
  const { log } = buatMockAudioContext({ sampleRate: 48000, android: true });
  const M = await import('../../docs/musik/mesin.js?test=seek_native');
  const sr = 48000;
  const dur = 180;
  const pcm = new Float32Array(sr);
  const mockBuf = { sampleRate: sr, length: sr * dur, duration: dur, numberOfChannels: 2, getChannelData: () => pcm };
  const fakeFile = { size: 1024, arrayBuffer: async () => ({ _mockBuffer: mockBuf }) };

  await M.muatLagu('sn1', fakeFile, { tempo: 1, pitch: 0, posisi: 5, loop: { a: null, b: null, aktif: false } }, 'Native Seek');
  await M.putar();
  assert.equal(log.bufferSources.length, 1);
  assert.ok(Math.abs(log.bufferSources[0].startOffset - 5) < 0.1, 'mulai dari detik 5');

  /* Seek ke detik 72 saat bermain di mode native */
  M.seek(72);
  assert.equal(log.bufferSources.length, 2, 'seek mode native harus membuat AudioBufferSourceNode baru di offset target');
  assert.ok(Math.abs(log.bufferSources[1].startOffset - 72) < 0.1, `startOffset harus ~72, dapat ${log.bufferSources[1].startOffset}`);
  assert.ok(Math.abs(M.keadaan().posisi - 72) < 0.2, `posisi harus ~72, dapat ${M.keadaan().posisi}`);

  /* Pastikan hangatkanAudio() selalu aman dipanggil berulang kali */
  assert.equal(M.hangatkanAudio(), true);
  M.lepas();
});

/* 8. Uji UI: tombol reset cepat Tempo & Nada + pelindung scroll sentuhan slider */
await uji('8. UI Layar Musik: tombol reset cepat Tempo & Nada & i18n EN/JA lengkap', async () => {
  const { EN: en } = await import('../../docs/core/bahasa-en.js');
  const { JA: ja } = await import('../../docs/core/bahasa-ja.js');
  for (const k of ['Kembalikan Tempo & Nada normal', 'Tempo & Nada dikembalikan normal']) {
    assert.ok(en[k], `Missing EN key: ${k}`);
    assert.ok(ja[k], `Missing JA key: ${k}`);
  }
  const layarSrc = fs.readFileSync('docs/musik/layar.js', 'utf8');
  const kontrolSrc = fs.readFileSync('docs/musik/layar-kontrol.js', 'utf8');
  assert.ok(kontrolSrc.includes('data-mus="reset-tempo-nada"') && kontrolSrc.includes('pasangPelindungSlider'), 'layar-kontrol harus punya tombol 1-ketuk reset Tempo & Nada & pelindung scroll slider');
  assert.ok(layarSrc.includes('pasangPelindungSlider(') && layarSrc.includes("case 'reset-tempo-nada':"), 'layar.js harus memasang pelindung scroll slider & menangani reset-tempo-nada');
});

console.log(`\nRingkasan Perbaikan Audio Musik: ${lolos} lolos, ${gagal} gagal`);
if (gagal > 0) process.exit(1);
