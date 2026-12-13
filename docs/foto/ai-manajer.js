/* Pusat Model AI Lokal On-Demand Hara (IndexedDB `hara-ai-models` + ONNX Runtime Web).
   Prinsip:
   - 0 MB bobot model di APK/OTA — model baru diunduh otomatis saat fitur AI pertama kali dipakai (tanpa pop-up konfirmasi).
   - Disimpan permanen di IndexedDB terpisah (`hara-ai-models`) agar aman saat pembaruan OTA & 100% offline setelah unduhan pertama.
   - Manajemen RAM Android: maksimal 1 sesi inferensi ONNX aktif; otomatis dilepas (`release`) saat berpindah model. */

import { t as tr } from '../core/i18n.js?v=20261213040410';

const DB_NAMA = 'hara-ai-models';
const DB_VERSI = 1;
const STORE_BERKAS = 'berkas';

/* Runtime ONNX Web CDN (diunduh on-demand sekali lalu di-cache lokal di IndexedDB) */
const ORT_VERSI = '1.20.1';
const ORT_JS_URLS = [
  `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSI}/dist/ort.wasm.min.mjs`,
  `https://unpkg.com/onnxruntime-web@${ORT_VERSI}/dist/ort.wasm.min.mjs`,
];
const ORT_WASM_PREFIX = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSI}/dist/`;

/**
 * Katalog terpadu seluruh mesin AI Lokal Bagian A (Studio Foto — Batch 1 s.d. Batch 4).
 * Setiap entri berisi metadata ukuran, batch, URL model ONNX quantized publik (beserta mirror),
 * serta spesifikasi dimensi input default.
 */
export const KATALOG_AI_MODEL = Object.freeze([
  {
    id: 'rmbg-1.4',
    batch: 1,
    siap: true,
    nama: 'AI Subjek & Hapus Latar (RMBG-1.4)',
    singkat: 'Subjek AI',
    deskripsi: 'Pisahkan subjek kompleks untuk Hapus/Ganti Latar, Portrait Bokeh, Auto Subject Mask, & Depth Text.',
    perkiraanMb: 44,
    inputSize: 1024,
    urls: [
      'https://huggingface.co/briaai/RMBG-1.4/resolve/main/onnx/model_quantized.onnx',
      'https://hf-mirror.com/briaai/RMBG-1.4/resolve/main/onnx/model_quantized.onnx',
    ],
  },
  {
    id: 'face-portrait',
    batch: 2,
    siap: true,
    nama: 'AI Wajah & Potret Multi-Bagian',
    singkat: 'Wajah AI',
    deskripsi: 'Auto Sensor Wajah, Soft Skin khusus kulit, Terangkan Wajah, Auto Red-Eye, & ganti warna rambut.',
    perkiraanMb: 12,
    inputSize: 512,
    urls: [
      'https://huggingface.co/onnx-community/face-parsing/resolve/main/onnx/model_quantized.onnx',
      'https://hf-mirror.com/onnx-community/face-parsing/resolve/main/onnx/model_quantized.onnx',
    ],
  },
  {
    id: 'smart-crop-obj',
    batch: 2,
    siap: true,
    nama: 'AI Deteksi Objek & Smart Crop',
    singkat: 'Objek AI',
    deskripsi: 'Kenali posisi subjek utama untuk Auto Smart Crop 1:1, 4:5, 9:16, 16:9 tanpa memotong objek.',
    perkiraanMb: 6,
    inputSize: 320,
    urls: [
      'https://huggingface.co/Xenova/yolov8n/resolve/main/onnx/model_quantized.onnx',
      'https://hf-mirror.com/Xenova/yolov8n/resolve/main/onnx/model_quantized.onnx',
    ],
  },
  {
    id: 'lama-eraser',
    batch: 3,
    siap: true,
    nama: 'AI Magic Eraser (LaMa Inpainting)',
    singkat: 'Magic Eraser',
    deskripsi: 'Hapus objek mengganggu (orang, tiang, kabel, watermark) dan isi ulang latar secara cerdas.',
    perkiraanMb: 38,
    inputSize: 512,
    urls: [
      'https://huggingface.co/Carve/LaMa-ONNX/resolve/main/lama_fp32.onnx',
      'https://hf-mirror.com/Carve/LaMa-ONNX/resolve/main/lama_fp32.onnx',
    ],
  },
  {
    id: 'lowlight-dce',
    batch: 3,
    siap: true,
    nama: 'AI Foto Malam (Zero-DCE)',
    singkat: 'Malam AI',
    deskripsi: 'Terangkan foto malam super gelap tanpa merusak warna atau menimbulkan noise kasar.',
    perkiraanMb: 2,
    inputSize: 512,
    urls: [
      'https://huggingface.co/onnx-community/Zero-DCE/resolve/main/onnx/model_quantized.onnx',
      'https://hf-mirror.com/onnx-community/Zero-DCE/resolve/main/onnx/model_quantized.onnx',
    ],
  },
  {
    id: 'upscaler-2x',
    batch: 3,
    siap: true,
    nama: 'AI Upscaler 2×–4× (Super-Resolution)',
    singkat: 'Upscaler AI',
    deskripsi: 'Perbesar dan pertajam foto buram, foto lawas, atau screenshot pecah hingga 2×–4×.',
    perkiraanMb: 12,
    inputSize: 256,
    urls: [
      'https://huggingface.co/Xenova/swin2SR-classical-sr-x2-64/resolve/main/onnx/model_quantized.onnx',
      'https://hf-mirror.com/Xenova/swin2SR-classical-sr-x2-64/resolve/main/onnx/model_quantized.onnx',
    ],
  },
  {
    id: 'face-restore',
    batch: 3,
    siap: true,
    nama: 'AI Restorasi Wajah (GFPGAN Mini)',
    singkat: 'Restorasi Wajah',
    deskripsi: 'Pulihkan ketajaman mata, tekstur kulit, dan detail wajah pada foto lama atau buram.',
    perkiraanMb: 36,
    inputSize: 512,
    urls: [
      'https://huggingface.co/facefusion/models-3.0.0/resolve/main/gfpgan_1.4.onnx',
      'https://hf-mirror.com/facefusion/models-3.0.0/resolve/main/gfpgan_1.4.onnx',
    ],
  },
  {
    id: 'depth-v2',
    batch: 4,
    siap: true,
    nama: 'AI Kedalaman 3D (Depth Anything V2)',
    singkat: 'Depth 3D',
    deskripsi: 'Lens Blur 3D realistis (atur titik fokus), Kabut 3D, & efek kedalaman pemandangan.',
    perkiraanMb: 25,
    inputSize: 518,
    urls: [
      'https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/main/onnx/model_quantized.onnx',
      'https://hf-mirror.com/onnx-community/depth-anything-v2-small/resolve/main/onnx/model_quantized.onnx',
    ],
  },
  {
    id: 'sky-seg',
    batch: 4,
    siap: true,
    nama: 'AI Select Sky & Ganti Langit',
    singkat: 'Langit AI',
    deskripsi: 'Deteksi langit otomatis di sela pohon/gedung untuk Masker Langit & Ganti Langit.',
    perkiraanMb: 12,
    inputSize: 384,
    urls: [
      'https://huggingface.co/onnx-community/sky-segmentation/resolve/main/onnx/model_quantized.onnx',
      'https://hf-mirror.com/onnx-community/sky-segmentation/resolve/main/onnx/model_quantized.onnx',
    ],
  },
  {
    id: 'colorize-bw',
    batch: 4,
    siap: true,
    nama: 'AI Pewarna Foto B&W (DDColor)',
    singkat: 'Warna B&W',
    deskripsi: 'Warnai ulang foto jadul hitam-putih menjadi berwarna alami 1-ketuk.',
    perkiraanMb: 28,
    inputSize: 512,
    urls: [
      'https://huggingface.co/onnx-community/ddcolor/resolve/main/onnx/model_quantized.onnx',
      'https://hf-mirror.com/onnx-community/ddcolor/resolve/main/onnx/model_quantized.onnx',
    ],
  },
  {
    id: 'anime-style',
    batch: 4,
    modul: 'foto',
    siap: true,
    nama: 'AI Gaya Ilustrasi (AnimeGANv2)',
    singkat: 'Gaya AI',
    deskripsi: 'Ubah foto menjadi ilustrasi Anime, Ghibli, Sketsa Tinta, atau Lukisan Cat Minyak.',
    perkiraanMb: 8,
    inputSize: 512,
    urls: [
      'https://huggingface.co/onnx-community/animegan-v2/resolve/main/onnx/model_quantized.onnx',
      'https://hf-mirror.com/onnx-community/animegan-v2/resolve/main/onnx/model_quantized.onnx',
    ],
  },
  /* ── Bagian B: Mesin AI Lintas Modul Hara (Catatan & Musik) ── */
  {
    id: 'whisper-tiny',
    batch: 5,
    modul: 'catatan',
    siap: true,
    nama: 'AI Transkripsi Suara (Whisper Tiny)',
    singkat: 'Suara -> Teks',
    deskripsi: 'Transkripsi rekaman memo suara di Catatan (ID/EN/JA) menjadi teks bertanda waktu 100% offline.',
    perkiraanMb: 42,
    inputSize: 80,
    urls: [
      'https://huggingface.co/onnx-community/whisper-tiny/resolve/main/onnx/encoder_model_quantized.onnx',
      'https://hf-mirror.com/onnx-community/whisper-tiny/resolve/main/onnx/encoder_model_quantized.onnx',
    ],
  },
  {
    id: 'semantic-minilm',
    batch: 5,
    modul: 'catatan',
    siap: true,
    nama: 'AI Pencarian Makna (MiniLM Multibahasa)',
    singkat: 'Cari Makna',
    deskripsi: 'Pencarian catatan berdasarkan makna kalimat & rekomendasi Catatan Terkait otomatis.',
    perkiraanMb: 23,
    inputSize: 384,
    urls: [
      'https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2/resolve/main/onnx/model_quantized.onnx',
      'https://hf-mirror.com/Xenova/paraphrase-multilingual-MiniLM-L12-v2/resolve/main/onnx/model_quantized.onnx',
    ],
  },
  {
    id: 'ocr-pro',
    batch: 5,
    modul: 'catatan',
    siap: true,
    nama: 'AI OCR Dokumen Pro (PP-OCR / TrOCR)',
    singkat: 'OCR Pro',
    deskripsi: 'Pelurusan otomatis, hapus bayangan struk/papan tulis, & pengenalan teks campuran ID/EN/JA.',
    perkiraanMb: 18,
    inputSize: 640,
    urls: [
      'https://huggingface.co/onnx-community/trocr-small-printed/resolve/main/onnx/encoder_model_quantized.onnx',
      'https://hf-mirror.com/onnx-community/trocr-small-printed/resolve/main/onnx/encoder_model_quantized.onnx',
    ],
  },
  {
    id: 'vocal-split',
    batch: 5,
    modul: 'musik',
    siap: true,
    nama: 'AI Pemisah Vokal & Instrumen (Demucs Mini)',
    singkat: 'Vokal/Karaoke',
    deskripsi: 'Pisahkan vokal & instrumen lagu di Pemutar Musik untuk mode Karaoke atau Acapella.',
    perkiraanMb: 38,
    inputSize: 44100,
    urls: [
      'https://huggingface.co/onnx-community/htdemucs-mini/resolve/main/onnx/model_quantized.onnx',
      'https://hf-mirror.com/onnx-community/htdemucs-mini/resolve/main/onnx/model_quantized.onnx',
    ],
  },
]);

/* Fallback memori jika IndexedDB tidak tersedia (mis. lingkungan uji Node / mode sangat ketat) */
const memStore = new Map();
let dbJanji = null;
const unduhanAktif = new Map();
let ortModuleCache = null;
let sesiAktif = { id: '', sesi: null };

export function cariInfoModel(id) {
  return KATALOG_AI_MODEL.find(m => m.id === id) || null;
}

export function formatUkuranByte(byte) {
  const n = Math.max(0, Number(byte) || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

/* ── IndexedDB `hara-ai-models` ── */

function bukaDb() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbJanji) return dbJanji;
  dbJanji = new Promise(resolve => {
    try {
      const req = indexedDB.open(DB_NAMA, DB_VERSI);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_BERKAS)) {
          db.createObjectStore(STORE_BERKAS, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbJanji;
}

export async function simpanBerkasModel(id, buffer, meta = {}) {
  const arr = buffer instanceof Uint8Array
    ? buffer
    : (buffer instanceof ArrayBuffer ? new Uint8Array(buffer) : new Uint8Array(0));
  const rekaman = {
    id: String(id),
    buffer: arr.buffer.slice(arr.byteOffset, arr.byteOffset + arr.byteLength),
    ukuranByte: arr.byteLength,
    diunduhPada: Date.now(),
    sumber: String(meta.sumber || 'unduh'),
    namaBerkas: String(meta.namaBerkas || ''),
  };
  const db = await bukaDb();
  if (!db) {
    memStore.set(rekaman.id, rekaman);
    return rekaman;
  }
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(STORE_BERKAS, 'readwrite');
      tx.objectStore(STORE_BERKAS).put(rekaman);
      tx.oncomplete = () => resolve(rekaman);
      tx.onerror = () => {
        memStore.set(rekaman.id, rekaman);
        resolve(rekaman);
      };
    } catch (e) {
      reject(e);
    }
  });
}

export async function ambilBerkasModel(id) {
  const key = String(id);
  const db = await bukaDb();
  if (!db) return memStore.get(key) || null;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(STORE_BERKAS, 'readonly');
      const req = tx.objectStore(STORE_BERKAS).get(key);
      req.onsuccess = () => resolve(req.result || memStore.get(key) || null);
      req.onerror = () => resolve(memStore.get(key) || null);
    } catch {
      resolve(memStore.get(key) || null);
    }
  });
}

export async function hapusBerkasModel(id) {
  const key = String(id);
  if (sesiAktif.id === key) await lepasSesiAktif();
  memStore.delete(key);
  const db = await bukaDb();
  if (!db) return true;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(STORE_BERKAS, 'readwrite');
      tx.objectStore(STORE_BERKAS).delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function hapusSemuaModel() {
  await lepasSesiAktif();
  memStore.clear();
  const db = await bukaDb();
  if (!db) return true;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(STORE_BERKAS, 'readwrite');
      tx.objectStore(STORE_BERKAS).clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function semuaMetaTersimpan() {
  const peta = new Map();
  for (const [k, v] of memStore.entries()) {
    peta.set(k, { ukuranByte: v.ukuranByte || 0, diunduhPada: v.diunduhPada || 0, sumber: v.sumber || 'unduh' });
  }
  const db = await bukaDb();
  if (!db) return peta;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(STORE_BERKAS, 'readonly');
      const req = tx.objectStore(STORE_BERKAS).openCursor();
      req.onsuccess = () => {
        const cur = req.result;
        if (cur) {
          const v = cur.value;
          peta.set(v.id, {
            ukuranByte: v.ukuranByte || (v.buffer ? v.buffer.byteLength : 0),
            diunduhPada: v.diunduhPada || 0,
            sumber: v.sumber || 'unduh',
          });
          cur.continue();
        } else {
          resolve(peta);
        }
      };
      req.onerror = () => resolve(peta);
    } catch {
      resolve(peta);
    }
  });
}

export async function daftarStatusModel() {
  const tersimpan = await semuaMetaTersimpan();
  let totalByte = 0;
  for (const v of tersimpan.values()) totalByte += v.ukuranByte || 0;

  const item = KATALOG_AI_MODEL.map(m => {
    const info = tersimpan.get(m.id);
    return {
      ...m,
      tersimpan: !!info,
      ukuranByte: info ? info.ukuranByte : 0,
      diunduhPada: info ? info.diunduhPada : 0,
      sumber: info ? info.sumber : '',
    };
  });

  const rtInfo = tersimpan.get('__ort_runtime__');
  return {
    item,
    totalByte,
    jumlahTersimpan: item.filter(x => x.tersimpan).length,
    runtimeTersimpan: !!rtInfo,
    runtimeByte: rtInfo ? rtInfo.ukuranByte : 0,
  };
}

/* ── Unduh Streaming dengan Progres Real-Time ── */

async function unduhBufferBerprogres(urls, onProgress, label = '') {
  if (typeof fetch !== 'function') throw new Error('Fetch tidak tersedia');
  let errTerakhir = null;

  for (const url of urls) {
    try {
      const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const total = Number(res.headers?.get?.('content-length') || 0);
      if (res.body && typeof res.body.getReader === 'function') {
        const reader = res.body.getReader();
        const potongan = [];
        let diterima = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value && value.byteLength) {
            potongan.push(value);
            diterima += value.byteLength;
            const persen = total > 0 ? Math.min(99, Math.round((diterima / total) * 100)) : 0;
            onProgress?.({ fase: 'unduh', persen, diterimaByte: diterima, totalByte: total, label });
          }
        }
        const gabung = new Uint8Array(diterima);
        let off = 0;
        for (const p of potongan) {
          gabung.set(p, off);
          off += p.byteLength;
        }
        if (gabung.byteLength < 1024) throw new Error('Berkas model tidak lengkap');
        onProgress?.({ fase: 'unduh', persen: 100, diterimaByte: diterima, totalByte: total || diterima, label });
        return gabung.buffer;
      }

      const buf = await res.arrayBuffer();
      if (!buf || buf.byteLength < 1024) throw new Error('Berkas model kosong');
      onProgress?.({ fase: 'unduh', persen: 100, diterimaByte: buf.byteLength, totalByte: buf.byteLength, label });
      return buf;
    } catch (e) {
      errTerakhir = e;
    }
  }
  throw errTerakhir || new Error('Gagal mengunduh berkas model');
}

/**
 * Memastikan berkas model tersedia di perangkat:
 * - Sudah ada di IndexedDB -> langsung kembali (0 jaringan, 100% offline).
 * - Belum ada -> langsung otomatis mengunduh tanpa pop-up konfirmasi, simpan permanen ke IndexedDB.
 */
export async function pastikanModelSiap(modelId, onProgress = null) {
  const info = cariInfoModel(modelId);
  if (!info) throw new Error(`Model AI tidak dikenal: ${modelId}`);

  const ada = await ambilBerkasModel(modelId);
  if (ada && ada.buffer && ada.buffer.byteLength >= 1024) {
    onProgress?.({ fase: 'cache', persen: 100, diterimaByte: ada.buffer.byteLength, totalByte: ada.buffer.byteLength, label: info.singkat });
    return ada.buffer;
  }

  if (unduhanAktif.has(modelId)) {
    return unduhanAktif.get(modelId);
  }

  const tugas = (async () => {
    try {
      const buf = await unduhBufferBerprogres(info.urls, onProgress, info.singkat);
      await simpanBerkasModel(modelId, buf, { sumber: 'unduh' });
      return buf;
    } finally {
      unduhanAktif.delete(modelId);
    }
  })();

  unduhanAktif.set(modelId, tugas);
  return tugas;
}

/**
 * Mengimpor file `.onnx` secara lokal dari penyimpanan perangkat pengguna ke IndexedDB.
 */
export async function imporBerkasOnnxLokal(modelId, file) {
  const info = cariInfoModel(modelId);
  if (!info || !file) return { ok: false, alasan: 'Berkas tidak valid' };
  const buf = await file.arrayBuffer();
  if (!buf || buf.byteLength < 1024) return { ok: false, alasan: 'Berkas model terlalu kecil' };
  await simpanBerkasModel(modelId, buf, { sumber: 'lokal', namaBerkas: file.name || '' });
  return { ok: true, ukuranByte: buf.byteLength };
}

/* ── ONNX Runtime Web On-Demand + Manajemen RAM 1-Sesi ── */

export async function muatRuntimeOrt(onProgress = null) {
  if (ortModuleCache) return ortModuleCache;
  if (typeof window !== 'undefined' && window.ort && window.ort.InferenceSession) {
    ortModuleCache = window.ort;
    return ortModuleCache;
  }

  let jsBuffer = null;
  const cached = await ambilBerkasModel('__ort_runtime__');
  if (cached && cached.buffer && cached.buffer.byteLength > 1024) {
    jsBuffer = cached.buffer;
  } else {
    jsBuffer = await unduhBufferBerprogres(ORT_JS_URLS, p => {
      onProgress?.({ ...p, label: tr('Mesin AI') });
    }, tr('Mesin AI'));
    await simpanBerkasModel('__ort_runtime__', jsBuffer, { sumber: 'unduh' });
  }

  const blob = new Blob([jsBuffer], { type: 'text/javascript' });
  const blobUrl = URL.createObjectURL(blob);
  try {
    const mod = await import(/* @vite-ignore */ blobUrl);
    const ort = mod.default || mod;
    if (ort && ort.env && ort.env.wasm) {
      ort.env.wasm.wasmPaths = ORT_WASM_PREFIX;
      ort.env.wasm.numThreads = 1; /* Aman tanpa COOP/COEP di GitHub Pages & Android WebView */
      ort.env.wasm.proxy = false;
    }
    ortModuleCache = ort;
    return ort;
  } finally {
    try { URL.revokeObjectURL(blobUrl); } catch { /* noop */ }
  }
}

export async function lepasSesiAktif() {
  if (sesiAktif.sesi) {
    try {
      if (typeof sesiAktif.sesi.release === 'function') await sesiAktif.sesi.release();
    } catch { /* noop */ }
  }
  sesiAktif = { id: '', sesi: null };
}

export async function ambilAtauBuatSesiOnnx(modelId, onProgress = null) {
  if (sesiAktif.id === modelId && sesiAktif.sesi) {
    return { ort: ortModuleCache, sesi: sesiAktif.sesi };
  }

  /* Pastikan runtime & bobot model terunduh (otomatis tanpa konfirmasi) */
  const ort = await muatRuntimeOrt(onProgress);
  const modelBuf = await pastikanModelSiap(modelId, onProgress);

  /* Bebaskan sesi model sebelumnya agar RAM HP tetap lega */
  await lepasSesiAktif();

  onProgress?.({ fase: 'muat', persen: 100, label: tr('Menyiapkan model AI...') });
  const providers = (typeof navigator !== 'undefined' && navigator.gpu)
    ? ['webgpu', 'wasm']
    : ['wasm'];

  let sesi = null;
  for (const ep of providers) {
    try {
      sesi = await ort.InferenceSession.create(new Uint8Array(modelBuf), {
        executionProviders: [ep],
        graphOptimizationLevel: 'all',
      });
      break;
    } catch {
      /* Jatuh balik ke WASM bila WebGPU tidak mendukung operator model */
    }
  }
  if (!sesi) throw new Error('Gagal membuat sesi inferensi ONNX');

  sesiAktif = { id: modelId, sesi };
  return { ort, sesi };
}

/* ── Overlay Progres Ringan (Tanpa Konfirmasi) ── */

export function buatOverlayProgresAi(judulAwal = '') {
  if (typeof document === 'undefined') {
    return { perbarui() {}, tutup() {} };
  }
  document.getElementById('ft-ai-prog')?.remove();
  const el = document.createElement('div');
  el.id = 'ft-ai-prog';
  el.className = 'ft-ai-prog';
  el.innerHTML = `
    <div class="ft-ai-prog-kartu">
      <div class="ft-ai-prog-baris">
        <span class="ft-ai-prog-judul">${judulAwal || tr('Memproses AI...')}</span>
        <span class="ft-ai-prog-persen"></span>
      </div>
      <div class="ft-ai-prog-rel"><div class="ft-ai-prog-isi" style="width:12%"></div></div>
      <div class="ft-ai-prog-sub"></div>
    </div>`;
  document.body.appendChild(el);

  const qJudul = el.querySelector('.ft-ai-prog-judul');
  const qPersen = el.querySelector('.ft-ai-prog-persen');
  const qIsi = el.querySelector('.ft-ai-prog-isi');
  const qSub = el.querySelector('.ft-ai-prog-sub');

  return {
    perbarui(info = {}) {
      if (!el.isConnected) return;
      const fase = info.fase || 'proses';
      const pct = Math.max(0, Math.min(100, Math.round(Number(info.persen) || 0)));
      if (fase === 'unduh') {
        qJudul.textContent = `${tr('Mengunduh model AI')} ${info.label ? `(${info.label})` : ''}`.trim();
        qPersen.textContent = pct > 0 ? `${pct}%` : '';
        qIsi.style.width = `${Math.max(8, pct)}%`;
        const det = info.totalByte > 0
          ? `${formatUkuranByte(info.diterimaByte)} / ${formatUkuranByte(info.totalByte)} · ${tr('Disimpan offline')}`
          : `${formatUkuranByte(info.diterimaByte || 0)} · ${tr('Disimpan offline')}`;
        qSub.textContent = det;
      } else if (fase === 'cache') {
        qJudul.textContent = `${tr('Memuat model offline')} ${info.label ? `(${info.label})` : ''}`.trim();
        qPersen.textContent = '100%';
        qIsi.style.width = '88%';
        qSub.textContent = tr('100% di perangkat · Tanpa internet');
      } else {
        qJudul.textContent = info.label || tr('Memproses AI...');
        qPersen.textContent = pct > 0 ? `${pct}%` : '';
        qIsi.style.width = `${Math.max(25, pct || 75)}%`;
        qSub.textContent = tr('Berjalan lokal di perangkat');
      }
    },
    tutup() {
      el.remove();
    },
  };
}

/* ── Dialog Pusat Model AI Lokal ── */

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export async function bukaDialogPusatAi({ onToast } = {}) {
  if (typeof document === 'undefined') return;
  document.getElementById('ft-modal')?.remove();

  const overlay = document.createElement('div');
  overlay.id = 'ft-modal';
  overlay.className = 'ft-modal-overlay';
  document.body.appendChild(overlay);

  const renderModal = async () => {
    const st = await daftarStatusModel();
    const labelModul = { foto: 'Studio Foto', catatan: 'Catatan', musik: 'Musik' };
    const kartuHtml = st.item.map(m => {
      const modNama = labelModul[m.modul || 'foto'] || 'Studio Foto';
      const lencana = m.tersimpan
        ? `<span class="ft-ai-badge ok">${tr('Offline')} · ${formatUkuranByte(m.ukuranByte)}</span>`
        : (m.siap
          ? `<span class="ft-ai-badge">${tr('Otomatis saat dipakai')} · ~${m.perkiraanMb} MB</span>`
          : `<span class="ft-ai-badge seg">${tr('Batch')} ${m.batch} · ~${m.perkiraanMb} MB</span>`);

      const aksiHtml = m.siap
        ? (m.tersimpan
          ? `<button type="button" class="ft-chip" data-ft-ai-hapus="${esc(m.id)}">${tr('Hapus')}</button>`
          : `<button type="button" class="ft-chip aktif" data-ft-ai-unduh="${esc(m.id)}">${tr('Unduh')}</button>
             <button type="button" class="ft-chip" data-ft-ai-impor="${esc(m.id)}">${tr('Impor .onnx')}</button>`)
        : `<span class="ft-petunjuk">${tr('Segera hadir')}</span>`;

      return `
        <div class="ft-ai-kartu">
          <div class="ft-ai-kartu-atas">
            <div>
              <div class="ft-ai-kartu-nama">${esc(tr(m.nama))} <small style="opacity:.65;font-weight:500">· ${esc(tr(modNama))}</small></div>
              <div class="ft-ai-kartu-desk">${esc(tr(m.deskripsi))}</div>
            </div>
            ${lencana}
          </div>
          <div class="ft-ai-kartu-aksi">${aksiHtml}</div>
        </div>`;
    }).join('');

    overlay.innerHTML = `
      <div class="ft-modal ft-modal-lebar" role="dialog" aria-modal="true">
        <div class="ft-modal-kepala">
          <h3>${tr('Pusat Model AI Lokal')}</h3>
          <button type="button" class="ft-modal-tutup" data-ft-ai-act="tutup" aria-label="${tr('Tutup')}">✕</button>
        </div>
        <div class="ft-modal-isi">
          <div class="ft-ai-ringkas">
            <div>
              <div class="ft-ai-ringkas-judul">${tr('Cache AI di Perangkat')}</div>
              <div class="ft-petunjuk">${tr('Model diunduh otomatis saat fitur dipakai dan tetap tersimpan offline meski aplikasi diperbarui.')}</div>
            </div>
            <div class="ft-ai-ringkas-nilai">${formatUkuranByte(st.totalByte)}</div>
          </div>
          <div class="ft-ai-daftar">${kartuHtml}</div>
          <input type="file" id="ft-ai-file-input" accept=".onnx,application/octet-stream" hidden>
        </div>
        <div class="ft-modal-kaki">
          ${st.totalByte > 0 ? `<button type="button" class="ft-btn" data-ft-ai-act="hapus-semua">${tr('Bersihkan Semua Cache AI')}</button>` : ''}
          <button type="button" class="ft-btn primer" data-ft-ai-act="tutup">${tr('Selesai')}</button>
        </div>
      </div>`;
  };

  await renderModal();

  let targetImporId = '';
  overlay.addEventListener('click', async e => {
    if (e.target === overlay || e.target.closest('[data-ft-ai-act="tutup"]')) {
      overlay.remove();
      return;
    }
    if (e.target.closest('[data-ft-ai-act="hapus-semua"]')) {
      await hapusSemuaModel();
      onToast?.(tr('Semua cache model AI dibersihkan'));
      await renderModal();
      return;
    }
    const btnHapus = e.target.closest('[data-ft-ai-hapus]');
    if (btnHapus) {
      await hapusBerkasModel(btnHapus.dataset.ftAiHapus);
      onToast?.(tr('Model AI dihapus dari perangkat'));
      await renderModal();
      return;
    }
    const btnUnduh = e.target.closest('[data-ft-ai-unduh]');
    if (btnUnduh) {
      const id = btnUnduh.dataset.ftAiUnduh;
      const prog = buatOverlayProgresAi(tr('Mengunduh model AI'));
      try {
        await pastikanModelSiap(id, p => prog.perbarui(p));
        onToast?.(tr('Model AI siap dipakai offline'));
      } catch {
        onToast?.(tr('Gagal mengunduh model — periksa koneksi internet'));
      } finally {
        prog.tutup();
        await renderModal();
      }
      return;
    }
    const btnImpor = e.target.closest('[data-ft-ai-impor]');
    if (btnImpor) {
      targetImporId = btnImpor.dataset.ftAiImpor;
      overlay.querySelector('#ft-ai-file-input')?.click();
    }
  });

  overlay.addEventListener('change', async e => {
    const inp = e.target.closest('#ft-ai-file-input');
    if (!inp || !inp.files?.[0] || !targetImporId) return;
    const res = await imporBerkasOnnxLokal(targetImporId, inp.files[0]);
    inp.value = '';
    if (res.ok) {
      onToast?.(`${tr('Model AI lokal tersimpan')} (${formatUkuranByte(res.ukuranByte)})`);
      await renderModal();
    } else {
      onToast?.(tr(res.alasan || 'Gagal mengimpor model'));
    }
  });
}
