/* Manajer Model Offline & Klien Inferensi LLM (Fase 4):
   - Preset model resmi: Ringan (Gemma 3 1B), Direkomendasikan (Qwen3.5 2B Q4_K_M), Maksimal (Qwen3.5 4B).
   - Deteksi RAM perangkat & rekomendasi aman otomatis.
   - Jembatan Capacitor ke LocalLlmPlugin (Android llama.cpp ARM64 NEON) + unduh/resume/impor .gguf.
   - Kontrol parameter inferensi (Thinking Mode, Temperature, Top-P, Repetition Penalty, Max Tokens, Context Window 2K/4K/8K).
   - Slot opsional Ollama lokal / OpenAI-compatible dengan SSE streaming (nyaman di Browser/PC maupun LAN). */

import { t as tr } from '../core/i18n.js?v=20261214152934';
import { aturBatasKonteks, PRESET_KONTEKS } from './konteks.js?v=20261214152934';

const KUNCI_LLM = 'hara.v4.asisten.llm';

export const PRESET_MODEL_LLM = Object.freeze([
  {
    id: 'gemma3-1b',
    nama: 'Gemma 3 1B',
    tingkat: 'Ringan',
    kuantisasi: 'Q4_K_M',
    ukuranLabel: '~0,72 GB',
    ukuranBytes: 760 * 1024 * 1024,
    minRamGb: 4,
    estimasiTokPerDetik: '16–24 tok/s',
    fileName: 'gemma-3-1b-it-Q4_K_M.gguf',
    url: 'https://huggingface.co/bartowski/google_gemma-3-1b-it-GGUF/resolve/main/google_gemma-3-1b-it-Q4_K_M.gguf',
    dukungThinking: false,
    catatan: 'Sangat cepat dan hemat RAM untuk ponsel 4–6 GB.',
  },
  {
    id: 'qwen35-2b',
    nama: 'Qwen3.5 2B',
    tingkat: 'Direkomendasikan',
    kuantisasi: 'Q4_K_M',
    ukuranLabel: '~1,35 GB',
    ukuranBytes: 1410 * 1024 * 1024,
    minRamGb: 6,
    estimasiTokPerDetik: '8–13 tok/s',
    fileName: 'Qwen3.5-2B-Q4_K_M.gguf',
    url: 'https://huggingface.co/unsloth/Qwen3.5-2B-GGUF/resolve/main/Qwen3.5-2B-Q4_K_M.gguf',
    dukungThinking: true,
    catatan: 'Keseimbangan terbaik kecerdasan, bahasa Indonesia/Jepang/Inggris, & RAM 8 GB.',
  },
  {
    id: 'qwen35-4b',
    nama: 'Qwen3.5 4B',
    tingkat: 'Maksimal',
    kuantisasi: 'Q4_K_M',
    ukuranLabel: '~2,70 GB',
    ukuranBytes: 2820 * 1024 * 1024,
    minRamGb: 10,
    estimasiTokPerDetik: '4–7 tok/s',
    fileName: 'Qwen3.5-4B-Q4_K_M.gguf',
    url: 'https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/resolve/main/Qwen3.5-4B-Q4_K_M.gguf',
    dukungThinking: true,
    catatan: 'Penalaran paling dalam; disarankan untuk perangkat RAM 12 GB+.',
  },
]);

export const DEFAULT_SETELAN_LLM = Object.freeze({
  modeRouter: 'otomatis', /* 'otomatis' | 'instan' | 'llm' */
  modelAktifFile: '',
  thinkingMode: 'otomatis', /* 'mati' | 'otomatis' | 'aktif' */
  temperature: 0.7,
  topP: 0.9,
  repeatPenalty: 1.12,
  maxTokens: 512,
  nCtx: 4096,
  nThreads: 0, /* 0 = Otomatis (4 core kencang di HP Android big.LITTLE) */
  autoUnloadMenit: 5,
  /* Slot opsional Ollama lokal / OpenAI-compatible */
  endpointAktif: false,
  endpointUrl: 'http://127.0.0.1:11434/v1/chat/completions',
  endpointModel: 'qwen3.5:2b',
  endpointApiKey: '',
});

let cacheSetelan = null;
let abortAktif = null;
let modelTermuatRuntime = '';
let nativeListenerTerpasang = false;
const pendengarProgress = new Set();

function clampNum(v, min, max, def) {
  const n = Number(v);
  if (!Number.isFinite(n)) return def;
  return Math.max(min, Math.min(max, n));
}

export function normalisasiSetelanLlm(raw = {}) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const modeRouter = ['otomatis', 'instan', 'llm'].includes(s.modeRouter) ? s.modeRouter : DEFAULT_SETELAN_LLM.modeRouter;
  const thinkingMode = ['mati', 'otomatis', 'aktif'].includes(s.thinkingMode) ? s.thinkingMode : DEFAULT_SETELAN_LLM.thinkingMode;
  const nCtx = PRESET_KONTEKS.includes(Number(s.nCtx)) ? Number(s.nCtx) : DEFAULT_SETELAN_LLM.nCtx;
  return {
    modeRouter,
    modelAktifFile: String(s.modelAktifFile || '').trim().slice(0, 180),
    thinkingMode,
    temperature: Math.round(clampNum(s.temperature, 0.0, 1.5, DEFAULT_SETELAN_LLM.temperature) * 100) / 100,
    topP: Math.round(clampNum(s.topP, 0.1, 1.0, DEFAULT_SETELAN_LLM.topP) * 100) / 100,
    repeatPenalty: Math.round(clampNum(s.repeatPenalty, 1.0, 1.6, DEFAULT_SETELAN_LLM.repeatPenalty) * 100) / 100,
    maxTokens: Math.round(clampNum(s.maxTokens, 64, 2048, DEFAULT_SETELAN_LLM.maxTokens)),
    nCtx,
    nThreads: [0, 2, 4, 6].includes(Number(s.nThreads)) ? Number(s.nThreads) : 0,
    autoUnloadMenit: Math.round(clampNum(s.autoUnloadMenit, 0, 60, DEFAULT_SETELAN_LLM.autoUnloadMenit)),
    endpointAktif: !!s.endpointAktif,
    endpointUrl: String(s.endpointUrl || DEFAULT_SETELAN_LLM.endpointUrl).trim().slice(0, 300),
    endpointModel: String(s.endpointModel || DEFAULT_SETELAN_LLM.endpointModel).trim().slice(0, 120),
    endpointApiKey: String(s.endpointApiKey || '').trim().slice(0, 200),
  };
}

export function ambilSetelanLlm() {
  if (!cacheSetelan) {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KUNCI_LLM) : null;
      cacheSetelan = normalisasiSetelanLlm(raw ? JSON.parse(raw) : {});
    } catch {
      cacheSetelan = { ...DEFAULT_SETELAN_LLM };
    }
  }
  return { ...cacheSetelan };
}

export function simpanSetelanLlm(patch = {}) {
  const baru = normalisasiSetelanLlm({ ...ambilSetelanLlm(), ...patch });
  cacheSetelan = baru;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(KUNCI_LLM, JSON.stringify(baru));
    }
  } catch { /* abaikan */ }
  /* Sinkronkan otomatis ke Context Budget Manager (Fase 3.6) */
  aturBatasKonteks(baru.nCtx);
  return { ...baru };
}

export function resetCacheLlm() {
  cacheSetelan = null;
  modelTermuatRuntime = '';
  abortAktif = null;
}

/* ── JEMBATAN PLUGIN NATIVE CAPACITOR ───────────────────────────────────── */

export function pluginNativeLlm() {
  if (typeof window === 'undefined') return null;
  const p = window.Capacitor?.Plugins?.LocalLlm;
  return p && typeof p.getDeviceInfo === 'function' ? p : null;
}

export function rekomendasiModelUntukRam(ramGb) {
  const n = Number(ramGb) || 0;
  if (n >= 10.5) return 'qwen35-4b';
  if (n >= 6.0) return 'qwen35-2b';
  return 'gemma3-1b';
}

export function validasiHeaderGguf(bytes) {
  if (!bytes) return false;
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return u8.length >= 4
    && u8[0] === 0x47 /* G */
    && u8[1] === 0x47 /* G */
    && u8[2] === 0x55 /* U */
    && u8[3] === 0x46; /* F */
}

export async function deteksiPerangkatLlm() {
  const native = pluginNativeLlm();
  if (native) {
    try {
      const info = await native.getDeviceInfo();
      modelTermuatRuntime = info.loadedModelFile || '';
      return {
        platform: 'android',
        nativeTersedia: !!info.nativeAvailable,
        nativeEngineVersion: Number(info.nativeEngineVersion) || 1,
        nativeArchFlags: String(info.nativeArchFlags || ''),
        abi: info.abi || 'arm64-v8a',
        cpuCores: Number(info.cpuCores) || 4,
        totalRamGb: Number(info.totalRamGb) || 0,
        availRamBytes: Number(info.availRamBytes) || 0,
        freeStorageBytes: Number(info.freeStorageBytes) || 0,
        lowMemory: !!info.lowMemory,
        rekomendasiId: info.recommendedModelId || rekomendasiModelUntukRam(info.totalRamGb),
        modelTermuat: info.loadedModelFile || '',
        termuat: !!info.loaded,
      };
    } catch { /* jatuh ke estimasi web */ }
  }
  const ramGb = Number(typeof navigator !== 'undefined' && navigator.deviceMemory) || 8;
  const cpuCores = Number(typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 4;
  return {
    platform: 'web',
    nativeTersedia: false,
    abi: 'web',
    cpuCores,
    totalRamGb: ramGb,
    availRamBytes: 0,
    freeStorageBytes: 0,
    lowMemory: false,
    rekomendasiId: rekomendasiModelUntukRam(ramGb),
    modelTermuat: '',
    termuat: false,
  };
}

export async function daftarModelTerpasang() {
  const native = pluginNativeLlm();
  if (!native) return [];
  try {
    const res = await native.listInstalledModels();
    const arr = Array.isArray(res?.models) ? res.models : [];
    const loadedItem = arr.find(m => m.loaded);
    if (loadedItem) modelTermuatRuntime = loadedItem.fileName;
    return arr;
  } catch {
    return [];
  }
}

export function langgananProgressUnduhan(fn) {
  if (typeof fn !== 'function') return () => {};
  pendengarProgress.add(fn);
  const native = pluginNativeLlm();
  if (native && !nativeListenerTerpasang && typeof native.addListener === 'function') {
    nativeListenerTerpasang = true;
    native.addListener('llmDownloadProgress', ev => {
      for (const cb of pendengarProgress) {
        try { cb(ev); } catch { /* abaikan */ }
      }
    });
    native.addListener('llmModelUnloaded', () => {
      modelTermuatRuntime = '';
    });
  }
  return () => pendengarProgress.delete(fn);
}

export async function unduhPresetModel(presetId, urlKustom = '') {
  const native = pluginNativeLlm();
  if (!native) {
    return { ok: false, pesan: 'Unduhan GGUF native hanya tersedia di aplikasi APK Android. Di browser/PC gunakan slot Ollama / OpenAI-Compatible.' };
  }
  const preset = PRESET_MODEL_LLM.find(p => p.id === presetId);
  if (!preset) return { ok: false, pesan: 'Preset model tidak ditemukan.' };
  try {
    const res = await native.downloadModel({
      id: preset.id,
      url: urlKustom || preset.url,
      fileName: preset.fileName,
    });
    return { ok: !res?.paused, paused: !!res?.paused, fileName: preset.fileName, sizeBytes: res?.sizeBytes || 0 };
  } catch (e) {
    return { ok: false, pesan: String(e?.message || e || 'Gagal mengunduh model.') };
  }
}

export async function jedaUnduhModel() {
  const native = pluginNativeLlm();
  if (!native) return { ok: false };
  try {
    await native.cancelDownload();
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function imporBerkasGguf() {
  const native = pluginNativeLlm();
  if (!native) {
    return { ok: false, pesan: 'Impor berkas .gguf native hanya tersedia di aplikasi APK Android.' };
  }
  try {
    const res = await native.importLocalGguf();
    return { ok: true, fileName: res.fileName, sizeBytes: res.sizeBytes || 0 };
  } catch (e) {
    return { ok: false, pesan: String(e?.message || e || 'Impor dibatalkan.') };
  }
}

export async function hapusModelLokal(fileName) {
  const native = pluginNativeLlm();
  if (!native) return { ok: false };
  try {
    const res = await native.deleteModel({ fileName });
    if (fileName === modelTermuatRuntime) modelTermuatRuntime = '';
    const st = ambilSetelanLlm();
    if (st.modelAktifFile === fileName) simpanSetelanLlm({ modelAktifFile: '' });
    return { ok: !!res?.ok };
  } catch (e) {
    return { ok: false, pesan: String(e?.message || e) };
  }
}

export async function muatModelLokal(fileName) {
  const native = pluginNativeLlm();
  if (!native) {
    return { ok: false, pesan: 'Mesin native llama.cpp hanya tersedia di APK Android.' };
  }
  const st = ambilSetelanLlm();
  try {
    const payload = {
      fileName,
      nCtx: st.nCtx,
      autoUnloadMinutes: st.autoUnloadMenit,
    };
    if (st.nThreads > 0) payload.nThreads = st.nThreads;
    const res = await native.loadModel(payload);
    modelTermuatRuntime = fileName;
    simpanSetelanLlm({ modelAktifFile: fileName });
    return { ok: !!res?.ok, fileName };
  } catch (e) {
    return { ok: false, pesan: String(e?.message || e || 'Gagal memuat model.') };
  }
}

export async function lepasModelLokal() {
  const native = pluginNativeLlm();
  modelTermuatRuntime = '';
  if (!native) return { ok: true };
  try {
    await native.unloadModel();
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

/* Cek ringkas status mesin aktif untuk label topbar Chat AI & Hybrid Router. */
export function statusMesinLlm() {
  const st = ambilSetelanLlm();
  if (st.modeRouter === 'instan') {
    return { siapLlm: false, jenis: 'instan', label: tr('Offline Instan · 0 MB') };
  }
  const native = pluginNativeLlm();
  if (native && (modelTermuatRuntime || st.modelAktifFile)) {
    const namaFile = modelTermuatRuntime || st.modelAktifFile;
    const preset = PRESET_MODEL_LLM.find(p => p.fileName === namaFile);
    return {
      siapLlm: true,
      jenis: 'native',
      termuat: !!modelTermuatRuntime,
      fileName: namaFile,
      label: `${preset ? preset.nama : namaFile.replace(/\.gguf$/i, '')} · ${tr('Lokal')}`,
    };
  }
  if (st.endpointAktif && st.endpointUrl && st.endpointModel) {
    return {
      siapLlm: true,
      jenis: 'endpoint',
      label: `${st.endpointModel} · ${tr('API Lokal')}`,
    };
  }
  return { siapLlm: false, jenis: 'instan', label: tr('Offline Instan · 0 MB') };
}

/* Deteksi apakah pesan pengguna benar-benar butuh penalaran panjang (<think>) saat mode 'otomatis'.
   Sapaan & obrolan biasa (mis. "Halo", "Lagi apa?") otomatis non-thinking agar langsung menjawab cepat! */
export function perluThinkingOtomatis(teks = '') {
  const s = String(teks || '').trim();
  if (!s) return false;
  if (s.length >= 160) return true;
  return /\b(?:analisis|analisa|bandingkan|buktikan|rancang|arsitektur|algoritma|coding|kode|debug|strategi|rencanakan|persamaan|turunan|integral|probabilitas|logika|mengapa|kenapa\s+bisa|jelaskan\s+(?:secara\s+)?(?:detail|mendalam|langkah)|step[\s-]by[\s-]step|analyze|compare|prove|algorithm|explain\s+why|optimize|refactor)\b|なぜ|分析|比較|証明|アルゴリズム|設計|コード|詳しく説明/i.test(s);
}

/* Tentukan apakah thinking harus dimatikan pada panggilan ini. */
export function tentukanDisableThinking(pesan = [], thinkingMode = 'otomatis') {
  if (thinkingMode === 'mati') return true;
  if (thinkingMode === 'aktif') return false;
  /* Mode 'otomatis': cek pesan user terakhir */
  for (let i = pesan.length - 1; i >= 0; i--) {
    if (pesan[i]?.role === 'user') {
      return !perluThinkingOtomatis(pesan[i].content);
    }
  }
  return true;
}

/* Sisipkan direktif Thinking Mode Qwen3.5 secara bersih pada pesan terakhir bila perlu. */
export function siapkanPesanDenganThinking(pesan = [], thinkingMode = 'otomatis') {
  const salinan = pesan.map(m => ({ role: m.role, content: String(m.content || '') }));
  if (!salinan.length) return salinan;
  const matikan = tentukanDisableThinking(salinan, thinkingMode);
  if (matikan) {
    for (let i = salinan.length - 1; i >= 0; i--) {
      if (salinan[i].role === 'user') {
        if (!salinan[i].content.includes('/no_think')) {
          salinan[i].content = `${salinan[i].content}\n/no_think`;
        }
        break;
      }
    }
  } else if (thinkingMode === 'aktif') {
    for (let i = salinan.length - 1; i >= 0; i--) {
      if (salinan[i].role === 'user') {
        if (!salinan[i].content.includes('/think')) {
          salinan[i].content = `${salinan[i].content}\n/think`;
        }
        break;
      }
    }
  }
  return salinan;
}

/* Pisahkan blok <think>...</think> dari jawaban akhir agar tampilan chat selalu jernih. */
export function pisahThinking(teks = '') {
  const s = String(teks || '');
  const m = s.match(/<think>([\s\S]*?)<\/think>/i);
  if (m) {
    const pemikiran = m[1].trim();
    const jawaban = s.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
    return { pemikiran, jawaban, sedangBerpikir: false };
  }
  /* Saat streaming di tengah tag <think> yang belum tertutup */
  const buka = s.search(/<think>/i);
  if (buka >= 0) {
    return {
      pemikiran: s.slice(buka + 7).trim(),
      jawaban: s.slice(0, buka).trim(),
      sedangBerpikir: true,
    };
  }
  return { pemikiran: '', jawaban: s.trim(), sedangBerpikir: false };
}

/* Jalankan inferensi LLM streaming melalui Native Android (llama.cpp) atau Ollama/OpenAI-Compatible. */
export async function jalankanInferensiLlm({
  pesan = [],
  onToken = null,
  onStatus = null,
  setelan: opsiSetelan = null,
} = {}) {
  const st = opsiSetelan ? normalisasiSetelanLlm(opsiSetelan) : ambilSetelanLlm();
  const status = statusMesinLlm();
  if (!status.siapLlm) {
    return { ok: false, dibatalkan: false, pesan: 'Tidak ada mesin LLM yang aktif.' };
  }

  const disableThinking = tentukanDisableThinking(pesan, st.thinkingMode);
  const pesanBersih = pesan.map(m => ({ role: m.role, content: String(m.content || '') }));
  const pesanSiapEndpoint = siapkanPesanDenganThinking(pesanBersih, st.thinkingMode);

  /* Jalur 1: Native Android llama.cpp
     Kirim pesan bersih (tanpa menodai pesan user dengan /no_think) agar KV-Cache Prefix Reuse
     tetap 100% utuh antar giliran; LocalLlmPlugin mengontrol thinking langsung via <think>\n\n</think>\n. */
  if (status.jenis === 'native') {
    const native = pluginNativeLlm();
    if (!native) return { ok: false, pesan: 'Plugin native tidak tersedia.' };
    if (!modelTermuatRuntime && status.fileName) {
      if (typeof onStatus === 'function') onStatus('memuat');
      const m = await muatModelLokal(status.fileName);
      if (!m.ok) return { ok: false, pesan: m.pesan || 'Gagal memuat model GGUF.' };
    }
    const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    let listenerHandle = null;
    let dibatalkan = false;
    abortAktif = {
      batal: () => {
        dibatalkan = true;
        try { native.stopGeneration(); } catch { /* abaikan */ }
      },
    };
    const panggilNative = () => native.generate({
      requestId,
      messages: pesanBersih,
      maxTokens: st.maxTokens,
      temperature: st.temperature,
      topP: st.topP,
      repeatPenalty: st.repeatPenalty,
      disableThinking,
    });
    try {
      if (typeof onStatus === 'function') onStatus('memproses');
      if (typeof native.addListener === 'function' && typeof onToken === 'function') {
        listenerHandle = await native.addListener('llmToken', ev => {
          if (ev && ev.requestId === requestId && !ev.done && ev.token) {
            onToken(ev.token);
          }
        });
      }
      let res;
      try {
        res = await panggilNative();
      } catch (errAwal) {
        /* Auto-reload 1× jika model baru di-unload Android karena idle/low-RAM */
        const msgErr = String(errAwal?.message || errAwal || '');
        if (!dibatalkan && status.fileName && /belum ada model|not loaded|dimuat/i.test(msgErr)) {
          modelTermuatRuntime = '';
          if (typeof onStatus === 'function') onStatus('memuat');
          const mu = await muatModelLokal(status.fileName);
          if (!mu.ok) throw errAwal;
          if (typeof onStatus === 'function') onStatus('memproses');
          res = await panggilNative();
        } else {
          throw errAwal;
        }
      }
      return {
        ok: !!res?.ok,
        dibatalkan,
        teks: String(res?.text || ''),
        tokensPerSec: Number(res?.tokensPerSec) || 0,
        cacheReusedTokens: Number(res?.cacheReusedTokens) || 0,
        mesin: status.label,
      };
    } catch (e) {
      return { ok: false, dibatalkan, pesan: String(e?.message || e) };
    } finally {
      abortAktif = null;
      if (listenerHandle && typeof listenerHandle.remove === 'function') {
        try { await listenerHandle.remove(); } catch { /* abaikan */ }
      }
    }
  }

  /* Jalur 2: Ollama lokal / OpenAI-Compatible (mendukung SSE Streaming & JSON non-stream) */
  const ctrl = new AbortController();
  let dibatalkan = false;
  abortAktif = {
    batal: () => {
      dibatalkan = true;
      ctrl.abort();
    },
  };

  try {
    const headers = { 'Content-Type': 'application/json' };
    if (st.endpointApiKey) headers.Authorization = `Bearer ${st.endpointApiKey}`;
    const body = JSON.stringify({
      model: st.endpointModel,
      messages: pesanSiapEndpoint,
      temperature: st.temperature,
      top_p: st.topP,
      max_tokens: st.maxTokens,
      repeat_penalty: st.repeatPenalty,
      stream: true,
    });

    const resp = await fetch(st.endpointUrl, {
      method: 'POST',
      headers,
      body,
      signal: ctrl.signal,
    });
    if (!resp.ok) {
      return { ok: false, dibatalkan, pesan: `Endpoint LLM menolak permintaan (HTTP ${resp.status}).` };
    }

    const ct = (resp.headers?.get?.('content-type') || '').toLowerCase();
    if (ct.includes('application/json') && !ct.includes('text/event-stream')) {
      const json = await resp.json();
      const teks = json?.choices?.[0]?.message?.content || json?.message?.content || '';
      if (teks && typeof onToken === 'function') onToken(teks);
      return { ok: true, dibatalkan, teks, mesin: status.label };
    }

    const reader = resp.body?.getReader?.();
    if (!reader) {
      const mentah = await resp.text();
      if (mentah && typeof onToken === 'function') onToken(mentah);
      return { ok: true, dibatalkan, teks: mentah, mesin: status.label };
    }

    const dec = new TextDecoder('utf-8');
    let penuh = '';
    let sisaBaris = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      sisaBaris += dec.decode(value, { stream: true });
      const barisList = sisaBaris.split(/\r?\n/);
      sisaBaris = barisList.pop() || '';
      for (const baris of barisList) {
        const tr = baris.trim();
        if (!tr || !tr.startsWith('data:')) continue;
        const payload = tr.slice(5).trim();
        if (payload === '[DONE]') continue;
        try {
          const obj = JSON.parse(payload);
          const delta = obj?.choices?.[0]?.delta?.content
            ?? obj?.choices?.[0]?.text
            ?? obj?.message?.content
            ?? '';
          if (delta) {
            penuh += delta;
            if (typeof onToken === 'function') onToken(delta);
          }
        } catch { /* abaikan baris SSE non-JSON */ }
      }
    }

    return { ok: true, dibatalkan, teks: penuh, mesin: status.label };
  } catch (e) {
    if (dibatalkan || e?.name === 'AbortError') {
      return { ok: false, dibatalkan: true, teks: '', pesan: 'Generasi dihentikan.' };
    }
    return { ok: false, dibatalkan: false, pesan: String(e?.message || e || 'Gagal menghubungi endpoint LLM.') };
  } finally {
    abortAktif = null;
  }
}

export function hentikanInferensiLlm() {
  if (abortAktif && typeof abortAktif.batal === 'function') {
    abortAktif.batal();
    return true;
  }
  const native = pluginNativeLlm();
  if (native && typeof native.stopGeneration === 'function') {
    try { native.stopGeneration(); } catch { /* abaikan */ }
    return true;
  }
  return false;
}

export function bersihkanKvCacheLokal() {
  const native = pluginNativeLlm();
  if (native && typeof native.clearKvCache === 'function') {
    try { native.clearKvCache(); } catch { /* abaikan */ }
    return true;
  }
  return false;
}

export async function ujiKoneksiEndpoint(opsi = null) {
  const st = opsi ? normalisasiSetelanLlm({ ...ambilSetelanLlm(), ...opsi }) : ambilSetelanLlm();
  if (!st.endpointUrl) return { ok: false, pesan: 'URL endpoint belum diisi.' };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (st.endpointApiKey) headers.Authorization = `Bearer ${st.endpointApiKey}`;
    const resp = await fetch(st.endpointUrl, {
      method: 'POST',
      headers,
      signal: ctrl.signal,
      body: JSON.stringify({
        model: st.endpointModel,
        messages: [{ role: 'user', content: 'Balas dengan satu kata: OK' }],
        max_tokens: 12,
        temperature: 0,
        stream: false,
      }),
    });
    if (!resp.ok) return { ok: false, pesan: `HTTP ${resp.status}` };
    const data = await resp.json().catch(() => null);
    const balasan = data?.choices?.[0]?.message?.content || data?.message?.content || 'OK';
    return { ok: true, balasan: String(balasan).trim().slice(0, 60) };
  } catch (e) {
    return { ok: false, pesan: e?.name === 'AbortError' ? 'Koneksi melewati batas waktu (timeout).' : String(e?.message || e) };
  } finally {
    clearTimeout(timer);
  }
}
