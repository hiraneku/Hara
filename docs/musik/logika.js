/* Logika murni pemutar musik: batas tempo & nada, loop A-B, format waktu,
   puncak gelombang, pengaturan per lagu, dan pengaturan layar Musik.
   Tanpa DOM dan tanpa Web Audio supaya bisa diuji sangat cepat
   (tools/uji/musik-logika.mjs). */

export const TEMPO_MIN = 0.5;
export const TEMPO_MAX = 2;
export const TEMPO_RESET = 1;
export const PITCH_MIN = -12;
export const PITCH_MAX = 12;
export const PITCH_LANGKAH = 0.01;   /* nada presisi: dua desimal semitone */
export const LOOP_MIN_DETIK = 0.5;   /* rentang A-B terpendek yang masuk akal */
export const LOMPAT_DETIK = 10;      /* langkah tombol mundur/maju */

/* Preset tempo untuk latihan (chip di layar). */
export const PRESET_TEMPO = [0.5, 0.75, 1, 1.25, 1.5];

/* Tempo dibulatkan ke 1% supaya slider & label selalu cocok. */
export function klampTempo(x) {
  const n = Number(x);
  if (!Number.isFinite(n)) return TEMPO_RESET;
  const k = Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, n));
  return Math.round(k * 100) / 100;
}

/* Nada dibulatkan ke 0.01 semitone dan dijepit ke ±12. */
export function klampPitch(x) {
  const n = Number(x);
  if (!Number.isFinite(n)) return 0;
  const k = Math.min(PITCH_MAX, Math.max(PITCH_MIN, n));
  const b = Math.round(k * 100) / 100;
  return b === 0 ? 0 : b;   /* hindari -0 */
}

export function klampPosisi(detik, durasi) {
  const n = Number(detik);
  const d = Number.isFinite(durasi) && durasi > 0 ? durasi : 0;
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(d, n);
}

export const persenTempo = t => `${Math.round(klampTempo(t) * 100)}%`;

/* +3.47, -12.00, 0.00 — selalu dua desimal. */
export function labelPitch(s) {
  const k = klampPitch(s);
  if (k === 0) return '0.00';
  return `${k > 0 ? '+' : '-'}${Math.abs(k).toFixed(2)}`;
}

/* Nilai angka untuk kolom input nada (tanpa tanda plus). */
export const angkaPitch = s => klampPitch(s).toFixed(2);

/* m:ss, atau h:mm:ss untuk lagu panjang. Selalu dibulatkan ke bawah. */
export function formatWaktu(detik) {
  const n = Number.isFinite(detik) && detik > 0 ? Math.floor(detik) : 0;
  const h = Math.floor(n / 3600);
  const m = Math.floor((n % 3600) / 60);
  const s = n % 60;
  const dua = x => String(x).padStart(2, '0');
  return h > 0 ? `${h}:${dua(m)}:${dua(s)}` : `${m}:${dua(s)}`;
}

/* 512 KB, 12.4 MB, 1.3 GB. */
export function formatUkuran(bytes) {
  const b = Number(bytes);
  if (!Number.isFinite(b) || b <= 0) return '0 KB';
  if (b < 1024 * 1024) return `${Math.max(1, Math.round(b / 1024))} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)} MB`;
  return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/* Titik loop A-B. Kedua titik null = belum ada loop. Loop hanya berjalan
   bila kedua titik ada dan aktif. */
export const LOOP_KOSONG = Object.freeze({ a: null, b: null, aktif: false });

/* Pasang titik A atau B di posisi `pos`. Kalau pasangan jadi tidak valid
   (B tidak lebih dari A + LOOP_MIN_DETIK), titik yang LAIN dihapus, sehingga
   titik yang baru diketuk selalu menang. Pasangan lengkap otomatis aktif. */
export function tandaiLoop(loop, titik, pos, durasi) {
  const p = klampPosisi(pos, durasi);
  let a = loop?.a ?? null;
  let b = loop?.b ?? null;
  if (titik === 'a') a = p; else b = p;
  if (a !== null && b !== null && b - a < LOOP_MIN_DETIK) {
    if (titik === 'a') b = null; else a = null;
  }
  const lengkap = a !== null && b !== null;
  return { a, b, aktif: lengkap };
}

/* Mengembalikan loop yang sudah dibersihkan terhadap durasi lagu, atau
   LOOP_KOSONG bila tidak valid. */
export function sahkanLoop(loop, durasi) {
  const d = Number.isFinite(durasi) && durasi > 0 ? durasi : 0;
  const a = Number(loop?.a), b = Number(loop?.b);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return { ...LOOP_KOSONG };
  if (a < 0 || b > d || b - a < LOOP_MIN_DETIK) return { ...LOOP_KOSONG };
  return { a, b, aktif: loop.aktif === true };
}

/* Posisi lompatan: kembali ke A saat posisi mencapai B. null = tidak lompat. */
export function loopBerikutnya(posisi, loop) {
  if (!loop || !loop.aktif || loop.a === null || loop.b === null) return null;
  return posisi >= loop.b ? loop.a : null;
}

/* Pengaturan per lagu. Input dari penyimpanan dianggap tidak tepercaya. */
export function normalisasiAtur(raw, durasi, tempoAwal = TEMPO_RESET) {
  const r = raw && typeof raw === 'object' ? raw : {};
  return {
    tempo: klampTempo(r.tempo ?? tempoAwal),
    pitch: klampPitch(r.pitch ?? 0),
    loop: sahkanLoop(r.loop, durasi),
    posisi: klampPosisi(r.posisi ?? 0, durasi),
  };
}

export const ATUR_AWAL = Object.freeze({
  tempo: TEMPO_RESET, pitch: 0, loop: { ...LOOP_KOSONG }, posisi: 0,
});

/* Mode pemutaran (tombol di pemutar). Urutan = urutan saat tombol diklik.
   Acak: 'mati' adalah keadaan biasa (tanpa acak); sisanya siklus dari permintaan.
   Ulang: 'urut' (play in order) adalah keadaan biasa. */
export const MODE_ACAK = Object.freeze(['mati', 'acak', 'random', 'daftarAcak', 'pintar', 'acakUlang']);
export const MODE_ULANG = Object.freeze(['urut', 'satu', 'semua', 'antrean']);
export const TIDUR_MODE = Object.freeze(['waktu', 'lagu', 'daftar']);
export const TIDUR_PRESET = Object.freeze([5, 15, 30, 60]);
export const TIDUR_MENIT_MAKS = 480;
export const CROSSFADE_MIN = 1;
export const CROSSFADE_MAKS = 10;
export const CROSSFADE_AWAL = 3;

/* Berikutnya dalam siklus; nilai tak dikenal kembali ke awal siklus. */
export function berikutnyaDalam(urutan, nilai) {
  const i = urutan.indexOf(nilai);
  return urutan[(i + 1) % urutan.length];
}

/* Pengaturan layar Musik dan mode pemutar. Nilai tak dikenal kembali ke awal. */
export const FILTER_DURASI_PRESET = Object.freeze([0, 10, 30, 60]);

export const SET_AWAL = Object.freeze({
  lanjutkanPosisi: true,
  normalisasiKenyaringan: false,
  volumeApp: 100,
  balance: 0,
  audioMono: false,
  gapless: false,
  hematRam: true,
  tempoAwal: TEMPO_RESET,
  acak: 'mati',
  ulang: 'urut',
  tidurMode: 'waktu',
  tidurMenit: 30,
  tidurFadeDetik: 10,
  filterDurasiMin: 0,
  filterFolder: '',
  crossfade: Object.freeze({ aktif: false, detik: CROSSFADE_AWAL }),
});

const klampBulat = (x, min, maks, awal) => {
  const n = Number(x);
  if (!Number.isFinite(n)) return awal;
  return Math.round(Math.min(maks, Math.max(min, n)));
};

export function normalisasiSet(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const cf = r.crossfade && typeof r.crossfade === 'object' ? r.crossfade : {};
  return {
    lanjutkanPosisi: typeof r.lanjutkanPosisi === 'boolean'
      ? r.lanjutkanPosisi : SET_AWAL.lanjutkanPosisi,
    normalisasiKenyaringan: typeof r.normalisasiKenyaringan === 'boolean' ? r.normalisasiKenyaringan : SET_AWAL.normalisasiKenyaringan,
    volumeApp: klampBulat(r.volumeApp, 0, 100, SET_AWAL.volumeApp),
    balance: klampBulat(r.balance, -100, 100, SET_AWAL.balance),
    audioMono: typeof r.audioMono === 'boolean' ? r.audioMono : SET_AWAL.audioMono,
    gapless: typeof r.gapless === 'boolean' ? r.gapless : SET_AWAL.gapless,
    hematRam: typeof r.hematRam === 'boolean' ? r.hematRam : SET_AWAL.hematRam,
    tempoAwal: klampTempo(r.tempoAwal ?? SET_AWAL.tempoAwal),
    acak: MODE_ACAK.includes(r.acak) ? r.acak : SET_AWAL.acak,
    ulang: MODE_ULANG.includes(r.ulang) ? r.ulang : SET_AWAL.ulang,
    tidurMode: TIDUR_MODE.includes(r.tidurMode) ? r.tidurMode : SET_AWAL.tidurMode,
    tidurMenit: klampBulat(r.tidurMenit, 1, TIDUR_MENIT_MAKS, SET_AWAL.tidurMenit),
    tidurFadeDetik: klampBulat(r.tidurFadeDetik, 0, 30, SET_AWAL.tidurFadeDetik),
    filterDurasiMin: klampBulat(r.filterDurasiMin, 0, 600, SET_AWAL.filterDurasiMin),
    filterFolder: typeof r.filterFolder === 'string' ? r.filterFolder.trim().slice(0, 240) : SET_AWAL.filterFolder,
    crossfade: {
      aktif: typeof cf.aktif === 'boolean' ? cf.aktif : SET_AWAL.crossfade.aktif,
      detik: klampBulat(cf.detik, CROSSFADE_MIN, CROSSFADE_MAKS, SET_AWAL.crossfade.detik),
    },
  };
}

export function buatTeksMomenLagu(lagu, posisiDetik = 0) {
  const judul = String(lagu?.nama || 'Musik').trim() || 'Musik';
  const artis = String(lagu?.artis || '').trim();
  const cap = formatWaktu(Math.max(0, Number(posisiDetik) || 0));
  return artis ? `🎵 ${judul} — ${artis} (${cap})` : `🎵 ${judul} (${cap})`;
}

/* C6: Simpan banyak segmen Loop A–B bernama per lagu (maks. 20 segmen). */
export const SEGMEN_LOOP_MAKS = 20;

export function buatSegmenLoop({ id, nama, a, b, tempo = TEMPO_RESET, pitch = 0, durasi = 0 } = {}) {
  const na = Number(a), nb = Number(b);
  if (!Number.isFinite(na) || !Number.isFinite(nb) || nb - na < 0.5) return null;
  const maxD = Number(durasi) > 0 ? Number(durasi) : Math.max(nb, 1);
  const ka = klampPosisi(na, maxD);
  const kb = klampPosisi(nb, maxD);
  if (kb - ka < 0.5) return null;
  const label = String(nama || '').replace(/\s+/g, ' ').trim().slice(0, 60) || `${formatWaktu(ka)}–${formatWaktu(kb)}`;
  return {
    id: typeof id === 'string' && id ? id : 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    nama: label,
    a: Math.round(ka * 100) / 100,
    b: Math.round(kb * 100) / 100,
    tempo: klampTempo(tempo),
    pitch: klampPitch(pitch),
  };
}

export function normalisasiSegmenLoop(daftar, durasi = 0) {
  if (!Array.isArray(daftar)) return [];
  const out = [];
  const sudah = new Set();
  for (const raw of daftar) {
    const seg = buatSegmenLoop({ ...raw, durasi });
    if (!seg || sudah.has(seg.id)) continue;
    sudah.add(seg.id);
    out.push(seg);
    if (out.length >= SEGMEN_LOOP_MAKS) break;
  }
  return out;
}

/* C7: Speed Trainer bertahap pada Loop A–B (mis. 75% -> 100%, +5% tiap 2 putaran). */
export const SPEED_TRAINER_AWAL = Object.freeze({
  aktif: false,
  mulai: 0.75,
  target: 1.0,
  langkah: 0.05,
  setiapPutaran: 2,
  putaran: 0,
});

export function normalisasiSpeedTrainer(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const mulai = klampTempo(r.mulai ?? SPEED_TRAINER_AWAL.mulai);
  const target = Math.max(mulai, klampTempo(r.target ?? SPEED_TRAINER_AWAL.target));
  const langkahRaw = Number(r.langkah);
  const langkah = Number.isFinite(langkahRaw)
    ? Math.round(Math.max(0.01, Math.min(0.25, langkahRaw)) * 100) / 100
    : SPEED_TRAINER_AWAL.langkah;
  const setiapRaw = Number(r.setiapPutaran);
  const setiapPutaran = Number.isFinite(setiapRaw)
    ? Math.max(1, Math.min(10, Math.round(setiapRaw)))
    : SPEED_TRAINER_AWAL.setiapPutaran;
  const putaranRaw = Number(r.putaran);
  const putaran = Number.isFinite(putaranRaw) && putaranRaw >= 0 ? Math.floor(putaranRaw) : 0;
  return {
    aktif: typeof r.aktif === 'boolean' ? r.aktif : SPEED_TRAINER_AWAL.aktif,
    mulai,
    target,
    langkah,
    setiapPutaran,
    putaran,
  };
}

export function langkahSpeedTrainer(st, tempoSekarang) {
  const t = normalisasiSpeedTrainer(st);
  const curTempo = klampTempo(tempoSekarang);
  if (!t.aktif) return { trainer: t, tempoBaru: curTempo, naik: false, selesai: false };
  const putaran = t.putaran + 1;
  let tempoBaru = curTempo;
  let naik = false;
  if (putaran % t.setiapPutaran === 0 && curTempo < t.target - 0.0001) {
    tempoBaru = Math.min(t.target, Math.round((curTempo + t.langkah) * 100) / 100);
    tempoBaru = klampTempo(tempoBaru);
    naik = tempoBaru > curTempo + 0.0001;
  }
  const selesai = tempoBaru >= t.target - 0.0001;
  return {
    trainer: { ...t, putaran },
    tempoBaru,
    naik,
    selesai,
  };
}

/* C5: Offset sinkronisasi lirik LRC per lagu (-15..+15 detik, langkah 0,2s). */
export const LIRIK_OFFSET_MIN = -15;
export const LIRIK_OFFSET_MAKS = 15;
export function klampOffsetLirik(detik) {
  const n = Number(detik);
  if (!Number.isFinite(n)) return 0;
  const k = Math.max(LIRIK_OFFSET_MIN, Math.min(LIRIK_OFFSET_MAKS, n));
  const b = Math.round(k * 10) / 10;
  return b === 0 ? 0 : b;
}

/* C4: Kompresi puncak gelombang (Float32Array 0..1 -> base64 1 byte/bin) agar
   cache waveform 240 bin hanya ~320 byte per lagu dan bisa tampil instan 0 ms. */
export function kompresGelombang(arr) {
  if (!arr || !arr.length) return '';
  const n = Math.min(320, arr.length);
  let bin = '';
  for (let i = 0; i < n; i++) {
    const v = Math.max(0, Math.min(1, Number(arr[i]) || 0));
    bin += String.fromCharCode(Math.round(v * 255));
  }
  if (typeof btoa === 'function') return btoa(bin);
  if (typeof Buffer !== 'undefined') return Buffer.from(bin, 'binary').toString('base64');
  return '';
}

export function dekompresGelombang(b64) {
  if (typeof b64 !== 'string' || !b64) return null;
  try {
    const bin = typeof atob === 'function'
      ? atob(b64)
      : (typeof Buffer !== 'undefined' ? Buffer.from(b64, 'base64').toString('binary') : '');
    if (!bin) return null;
    const out = new Float32Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i) / 255;
    return out;
  } catch {
    return null;
  }
}

/* Fine-tuning titik loop A atau B sebesar delta detik (mis. ±0,5 s) sambil
   memastikan A selalu < B minimal 0,5 detik dan tetap di dalam durasi lagu. */
export function geserLoop(loop, titik, delta, durasi) {
  const l = { ...LOOP_KOSONG, ...(loop || {}) };
  const curVal = titik === 'a' ? l.a : l.b;
  if (curVal === null || curVal === undefined || !(durasi > 0)) return l;
  const target = klampPosisi(Number(curVal) + Number(delta || 0), durasi);
  return tandaiLoop(l, titik, target, durasi);
}

/* Saring lagu perangkat berdasarkan durasi minimum (detik) dan filter folder
   (pisah koma; awalan "-" berarti kecualikan folder tersebut, mis. "-WhatsApp, -Notifications").
   Lagu yang diimpor manual (bukan sumber 'perangkat') tidak ikut disaring. */
export function saringLaguPerangkat(daftar, set = {}) {
  const arr = Array.isArray(daftar) ? daftar : [];
  const minDetik = Math.max(0, Number(set?.filterDurasiMin) || 0);
  const rawFolder = String(set?.filterFolder || '').trim();
  if (minDetik <= 0 && !rawFolder) return arr.slice();

  const token = rawFolder
    ? rawFolder.split(/[,\n;]+/).map(s => s.trim().toLowerCase()).filter(Boolean)
    : [];
  const kecualikan = token.filter(t => t.startsWith('-') && t.length > 1).map(t => t.slice(1).trim()).filter(Boolean);
  const sertakan = token.filter(t => !t.startsWith('-'));

  return arr.filter(x => {
    if (!x || x.sumber !== 'perangkat') return true;
    const dur = Number(x.durasi || 0);
    /* WebM/Opus dari MediaStore sering tidak memiliki tag durasi (durasi === 0);
       jangan singkirkan berkas yang durasinya belum terbaca bila merupakan WebM/Opus atau berukuran wajar. */
    const durasiTakTahu = dur <= 0 && (
      Number(x.ukuran || 0) >= 32768 ||
      /\.(webm|weba|mka|opus)$/i.test(String(x.namaBerkas || x.nama || '')) ||
      /webm|matroska|opus/i.test(String(x.tipe || ''))
    );
    if (minDetik > 0 && !durasiTakTahu && dur < minDetik) return false;
    if (kecualikan.length || sertakan.length) {
      const lok = String(x.lokasi || '').replace(/\\/g, '/').toLowerCase();
      if (kecualikan.some(k => lok.includes(k))) return false;
      if (sertakan.length && !sertakan.some(k => lok.includes(k))) return false;
    }
    return true;
  });
}

/* Puncak gelombang untuk waveform: nilai absolut maksimum per bin, dinormalkan
   ke 0..1. Hanya memakai satu kanal (cukup untuk visual). */
/* Penguatan lokal yang konservatif: sasaran RMS 0.18, boost maks 3x, dan ceiling puncak 0.90. */
export function gainNormalisasi(rms, puncak) {
  const r = Number(rms), p = Number(puncak);
  if (!Number.isFinite(r) || r <= 0) return 1;
  const batasku = Number.isFinite(p) && p > 0 ? 0.9 / p : 3;
  return Math.max(0.25, Math.min(3, 0.18 / r, batasku));
}

export function puncakGelombang(data, jumlah = 240) {
  const n = Math.max(1, Math.floor(jumlah));
  const out = new Float32Array(n);
  const len = data ? data.length : 0;
  if (!len) return out;
  const langkah = len / n;
  let maks = 0;
  for (let i = 0; i < n; i++) {
    const awal = Math.floor(i * langkah);
    const akhir = Math.min(len, Math.max(awal + 1, Math.floor((i + 1) * langkah)));
    let m = 0;
    for (let j = awal; j < akhir; j++) {
      const v = data[j] < 0 ? -data[j] : data[j];
      if (v > m) m = v;
    }
    out[i] = m;
    if (m > maks) maks = m;
  }
  if (maks > 0) for (let i = 0; i < n; i++) out[i] = out[i] / maks;
  return out;
}

/* Judul dari nama berkas: buang ekstensi, ganti _ dan - jadi spasi. */
export function namaDariBerkas(nama) {
  const dasar = String(nama || '').replace(/\.[^./\\]+$/, '');
  const rapi = dasar.replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return rapi || 'Tanpa judul';
}

const EKSTENSI_AUDIO = ['mp3', 'm4a', 'aac', 'wav', 'ogg', 'oga', 'opus', 'flac', 'webm', 'weba', 'mka', 'mp4', 'aif', 'aiff', 'caf', '3gp'];

/* Tebakan awal apakah berkas audio (termasuk wadah WebM/Matroska). Keputusan akhir ada di decodeAudioData. */
export function kemungkinanAudio({ name = '', type = '' } = {}) {
  const tipe = String(type || '').toLowerCase();
  if (tipe.startsWith('audio/') || tipe === 'video/webm' || tipe === 'audio/webm' || tipe === 'audio/x-matroska') return true;
  const m = /\.([^./\\]+)$/.exec(String(name));
  return !!m && EKSTENSI_AUDIO.includes(m[1].toLowerCase());
}

/* Lagu yang terakhir diputar (atau terakhir diimpor bila belum pernah). */
export function laguTerakhir(daftar) {
  if (!Array.isArray(daftar) || daftar.length === 0) return null;
  return daftar.reduce((best, x) =>
    (x.terakhirMain || x.ditambahkan || 0) >= (best.terakhirMain || best.ditambahkan || 0) ? x : best);
}

/* Warna cadangan per lagu (dipakai bila tidak ada sampul), dari hash id.
   Mengembalikan sudut hue 0..359. */
export function hueDariId(id) {
  let h = 0;
  const s = String(id || '');
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % 360;
}

/* ── Ekualiser: 10 pita (standar oktaf), gain ±20 dB (resolusi 0.01), Q global,
   preamp, grafik respons, dan preset buatan sendiri ── */
export const EQ_FREKUENSI = Object.freeze([31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]);
export const EQ_MIN = -20;
export const EQ_MAX = 20;
export const EQ_LANGKAH = 0.01;   /* langkah input; nilai bebas di antaranya */
export const EQ_Q_MIN = 0.3;
export const EQ_Q_MAX = 4;
export const EQ_Q_AWAL = 1;
export const EQ_KUSTOM_MAKS = 10;
export const EQ_NAMA_MAKS = 24;

const datar = Object.freeze(Array(10).fill(0));
export const PRESET_EQ = Object.freeze({
  datar,
  bass: Object.freeze([6, 5, 4, 2, 1, 0, 0, 0, 0, 0]),
  vokal: Object.freeze([-2, -2, -1, 0, 2, 3, 3, 2, 1, 0]),
  terang: Object.freeze([0, 0, 0, 0, 0, 1, 2, 3, 4, 5]),
  rock: Object.freeze([4, 3, 1, -1, -2, -1, 1, 3, 4, 4]),
  pop: Object.freeze([-1, 1, 3, 4, 3, 0, -1, -1, 1, 2]),
  klub: Object.freeze([5, 4, 1, 0, -1, -1, 0, 1, 3, 4]),
  akustik: Object.freeze([2, 2, 2, 1, 0, 0, 1, 2, 3, 3]),
});
export const NAMA_PRESET_EQ = Object.freeze({
  datar: 'Datar', bass: 'Bass', vokal: 'Vokal', terang: 'Terang',
  rock: 'Rock', pop: 'Pop', klub: 'Klub', akustik: 'Akustik',
});

/* Gain pita / preamp: dibulatkan ke 0.01 dB dan dijepit ke ±20. */
export function klampEq(x) {
  const n = Number(x);
  if (!Number.isFinite(n)) return 0;
  const b = Math.round(Math.min(EQ_MAX, Math.max(EQ_MIN, n)) * 100) / 100;
  return b === 0 ? 0 : b;
}

/* Lebar pita Q: 0.3–4, dibulatkan 0.1. */
export function klampQ(x) {
  const n = Number(x);
  if (!Number.isFinite(n)) return EQ_Q_AWAL;
  return Math.round(Math.min(EQ_Q_MAX, Math.max(EQ_Q_MIN, n)) * 10) / 10;
}

export const EQ_AWAL = Object.freeze({ aktif: true, preamp: 0, autoPreamp: false, bypass: false, q: EQ_Q_AWAL, gain: datar, kustom: Object.freeze([]) });

/* Preamp otomatis anti-clipping: meredam sebesar puncak boost positif tertinggi. */
export function hitungPreampOtomatis(gain) {
  const arr = Array.isArray(gain) ? gain : [];
  let maks = 0;
  for (const v of arr) {
    const n = Number(v);
    if (Number.isFinite(n) && n > maks) maks = n;
  }
  return maks > 0 ? klampEq(-maks) : 0;
}

export function namaPresetValid(s) {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, EQ_NAMA_MAKS);
  return t || null;
}

function normalisasiGain(g) {
  return EQ_FREKUENSI.map((_, i) => klampEq(Array.isArray(g) ? g[i] ?? 0 : 0));
}

export function normalisasiKustom(raw) {
  if (!Array.isArray(raw)) return [];
  const hasil = [];
  for (const x of raw) {
    const nama = x && namaPresetValid(x.nama);
    if (!nama || hasil.some(h => h.nama === nama)) continue;
    hasil.push({ nama, gain: normalisasiGain(x.gain) });
    if (hasil.length >= EQ_KUSTOM_MAKS) break;
  }
  return hasil;
}

export function normalisasiEq(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const gain = normalisasiGain(r.gain);
  const autoPreamp = typeof r.autoPreamp === 'boolean' ? r.autoPreamp : EQ_AWAL.autoPreamp;
  const bypass = typeof r.bypass === 'boolean' ? r.bypass : EQ_AWAL.bypass;
  return {
    aktif: typeof r.aktif === 'boolean' ? r.aktif : EQ_AWAL.aktif,
    autoPreamp,
    bypass,
    preamp: autoPreamp ? hitungPreampOtomatis(gain) : klampEq(r.preamp),
    q: klampQ(r.q),
    gain,
    kustom: normalisasiKustom(r.kustom),
  };
}

/* Data EQ versi lama (5 pita, sebelum 20261024 v2): pindahkan ke pita terdekat. */
export function migrasiEqLama(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.gain)) return null;
  const lama = [60, 230, 910, 3600, 14000];
  const gain = Array(10).fill(0);
  lama.forEach((hz, i) => {
    const j = EQ_FREKUENSI.reduce((best, f, k) => (Math.abs(Math.log(f / hz)) < Math.abs(Math.log(EQ_FREKUENSI[best] / hz)) ? k : best), 0);
    gain[j] = klampEq(raw.gain[i]);
  });
  return normalisasiEq({ aktif: raw.aktif, gain });
}

export const labelFrekuensi = hz => (hz >= 1000 ? `${hz / 1000} kHz` : `${hz} Hz`);

/* Respons satu filter peaking (rumus RBJ, sama dengan BiquadFilter Web Audio),
   dalam dB pada frekuensi f. */
export function responPeaking(f, f0, dB, Q, fs = 48000) {
  const A = Math.pow(10, dB / 40);
  const w0 = 2 * Math.PI * f0 / fs;
  const alpha = Math.sin(w0) / (2 * Q);
  const cos0 = Math.cos(w0);
  const b = [1 + alpha * A, -2 * cos0, 1 - alpha * A];
  const a = [1 + alpha / A, -2 * cos0, 1 - alpha / A];
  const w = 2 * Math.PI * f / fs;
  const num = poliKompleks(b, w);
  const den = poliKompleks(a, w);
  return 10 * Math.log10((num.re ** 2 + num.im ** 2) / (den.re ** 2 + den.im ** 2));
}

/* b0 + b1·e^(−jw) + b2·e^(−2jw) */
function poliKompleks([b0, b1, b2], w) {
  return {
    re: b0 + b1 * Math.cos(w) + b2 * Math.cos(2 * w),
    im: -(b1 * Math.sin(w) + b2 * Math.sin(2 * w)),
  };
}

/* Kurva respons seluruh ekualiser: titik [hz, dB] berskala log dari 20 Hz ke 20 kHz.
   Preamp ikut dihitung sebagai offset; bila nonaktif, kurva datar. */
export function kurvaEq(eq, titik = 160) {
  const e = normalisasiEq(eq);
  const hasil = [];
  for (let i = 0; i < titik; i++) {
    const hz = 20 * Math.pow(1000, i / (titik - 1));
    let db = 0;
    if (e.aktif) {
      db = e.preamp;
      EQ_FREKUENSI.forEach((f0, k) => {
        if (e.gain[k] !== 0) db += responPeaking(hz, f0, e.gain[k], e.q);
      });
    }
    hasil.push([hz, db]);
  }
  return hasil;
}

/* ── Daftar putar (tahap 2) ── */

/* Pindah satu item ke atas (-1) atau ke bawah (+1). Tidak berubah bila di tepi. */
export function pindahItem(daftar, i, arah) {
  const j = i + arah;
  const b = daftar.slice();
  if (i < 0 || i >= b.length || j < 0 || j >= b.length) return b;
  [b[i], b[j]] = [b[j], b[i]];
  return b;
}

/* Tambah id tanpa duplikat, di akhir. */
export function tambahUnik(daftar, id) {
  return daftar.includes(id) ? daftar.slice() : [...daftar, id];
}

/* Nama daftar: rapikan spasi, batasi panjang. null bila kosong. */
export function namaDaftarValid(s) {
  const t = String(s || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  return t || null;
}

/* Kurva equal-power crossfade (cos/sin) agar total daya audio (cos² + sin² = 1)
   tetap rata di tengah transisi tanpa drop volume. */
export function kurvaCrossfade(arah, skala = 1, langkah = 32) {
  const n = Math.max(2, Math.round(Number(langkah) || 32));
  const s = Math.max(0, Number(skala) || 0);
  const kurva = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    kurva[i] = arah === 'keluar'
      ? s * Math.cos(t * Math.PI * 0.5)
      : s * Math.sin(t * Math.PI * 0.5);
  }
  return kurva;
}

/* Bersihkan data daftar putar dari penyimpanan. */
export function normalisasiDaftarPutar(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(x => x && typeof x.id === 'string' && namaDaftarValid(x.nama))
    .map(x => ({
      id: x.id,
      nama: namaDaftarValid(x.nama),
      lagu: Array.isArray(x.lagu) ? x.lagu.filter(v => typeof v === 'string').reduce(tambahUnik, []) : [],
    }));
}

export const PENANDA_MAKS = 50;

/* C12: Ambang jalur hemat RAM (streaming fallback via <audio>) untuk berkas
   audio panjang (>15 menit) atau berukuran besar (>=24 MB, mis. podcast / FLAC). */
export const STREAM_DURASI_MIN_DETIK = 900;
export const STREAM_UKURAN_MIN_BYTE = 24 * 1024 * 1024;

export function harusPakaiStreaming({ durasi = 0, ukuran = 0, paksa = false, matikan = false } = {}) {
  if (matikan) return false;
  if (paksa) return true;
  return Number(durasi) >= STREAM_DURASI_MIN_DETIK || Number(ukuran) >= STREAM_UKURAN_MIN_BYTE;
}
