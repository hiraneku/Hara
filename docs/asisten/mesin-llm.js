import { pantauProses } from '../core/proses.js?v=20261216024527';
/* Manajer Model Offline & Klien Inferensi LLM Universal (Fase 4 + API Universal):
   - Preset model offline resmi: Ringan (Gemma 3 1B), Direkomendasikan (Qwen3.5 2B Q4_K_M), Maksimal (Qwen3.5 4B).
   - Deteksi RAM perangkat & rekomendasi aman otomatis.
   - Jembatan Capacitor ke LocalLlmPlugin (Android llama.cpp ARM64 NEON) + unduh/resume/impor .gguf.
   - Kontrol parameter inferensi (Thinking Mode, Temperature, Top-P, Repetition Penalty, Max Tokens, Context Window 2K/4K/8K).
   - Klien Universal OpenAI-Compatible API (xAI Grok, Cerebras, NaraRouter, OpenRouter, xKiro, Groq, OpenAI,
     Google Gemini, DeepSeek, Ollama, LM Studio, & endpoint OpenAI-compatible kustom apa pun). */

import { t as tr } from '../core/i18n.js?v=20261216024527';
import { aturBatasKonteks, PRESET_KONTEKS } from './konteks.js?v=20261216024527';

const KUNCI_LLM = 'hara.v4.asisten.llm';
const KUNCI_PROFIL_API = 'hara.v4.asisten.apiProfil';
const MAKS_PROFIL_API = 20;

export const PRESET_PROVIDER_API = Object.freeze([
  {
    id: 'grok',
    nama: 'xAI Grok',
    url: 'https://api.x.ai/v1/chat/completions',
    model: 'grok-3-mini',
    contohModel: ['grok-3-mini', 'grok-3', 'grok-2-latest'],
    placeholderKey: 'xai-...',
    lokal: false,
  },
  {
    id: 'cerebras',
    nama: 'Cerebras',
    url: 'https://api.cerebras.ai/v1/chat/completions',
    model: 'llama-3.3-70b',
    contohModel: ['llama-3.3-70b', 'qwen-3-32b', 'llama3.1-8b'],
    placeholderKey: 'csk-...',
    lokal: false,
  },
  {
    id: 'nararouter',
    nama: 'NaraRouter',
    url: 'https://router.bynara.id/v1/chat/completions',
    model: 'auto/bynara',
    contohModel: ['auto/bynara', 'glm-5.3-flash', 'deepseek-v4.1-flash'],
    placeholderKey: 'sk-nry-...',
    lokal: false,
  },
  {
    id: 'openrouter',
    nama: 'OpenRouter',
    url: 'https://openrouter.ai/api/v1/chat/completions',
    model: 'openai/gpt-4o-mini',
    contohModel: ['openai/gpt-4o-mini', 'x-ai/grok-3-mini', 'anthropic/claude-3.5-sonnet'],
    placeholderKey: 'sk-or-...',
    lokal: false,
  },
  {
    /* 23.1: xKiro — gateway OpenAI-compatible (docs.xkiro.com). Base resmi
       https://api.xkiro.com/v1 + /chat/completions (tepat satu /v1;
       dobel/hilang → 404). Model SELALU berprefix vendor/ — nama polos
       ditolak 404. ID contoh terverifikasi dari katalog publik
       GET /v1/models (gratis=tanpa kartu; gpt-6-luna murah berbayar). */
    id: 'xkiro',
    nama: 'xKiro',
    url: 'https://api.xkiro.com/v1/chat/completions',
    model: 'qwen/qwen3.8-max:free',
    contohModel: ['qwen/qwen3.8-max:free', 'qwen/qwen3.8-omni-flash:free', 'qwen/qwen3.7-max:free', 'openai/gpt-6-luna'],
    placeholderKey: 'sk-xt-...',
    lokal: false,
  },
  {
    id: 'groq',
    nama: 'Groq',
    url: 'https://api.groq.com/openai/v1/chat/completions',
    model: 'llama-3.3-70b-versatile',
    contohModel: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'],
    placeholderKey: 'gsk_...',
    lokal: false,
  },
  {
    id: 'openai',
    nama: 'OpenAI',
    url: 'https://api.openai.com/v1/chat/completions',
    model: 'gpt-4o-mini',
    contohModel: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4o'],
    placeholderKey: 'sk-...',
    lokal: false,
  },
  {
    id: 'gemini',
    nama: 'Gemini',
    url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    model: 'gemini-2.5-flash',
    contohModel: ['gemini-2.5-flash', 'gemini-2.0-flash'],
    placeholderKey: 'AIza...',
    lokal: false,
  },
  {
    id: 'deepseek',
    nama: 'DeepSeek',
    url: 'https://api.deepseek.com/v1/chat/completions',
    model: 'deepseek-chat',
    contohModel: ['deepseek-chat', 'deepseek-reasoner'],
    placeholderKey: 'sk-...',
    lokal: false,
  },
  {
    id: 'ollama',
    nama: 'Ollama Lokal',
    url: 'http://127.0.0.1:11434/v1/chat/completions',
    model: 'qwen3.5:2b',
    contohModel: ['qwen3.5:2b', 'gemma3:4b', 'llama3.2:3b'],
    placeholderKey: 'Kosongkan untuk Ollama lokal',
    lokal: true,
  },
  {
    id: 'kustom',
    nama: 'Kustom API',
    url: '',
    model: '',
    contohModel: [],
    placeholderKey: 'API Key (opsional)',
    lokal: false,
  },
]);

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
  sumberLlm: 'otomatis',  /* 'otomatis' | 'native' | 'endpoint' */
  modelAktifFile: '',
  thinkingMode: 'otomatis', /* 'mati' | 'otomatis' | 'aktif' */
  temperature: 0.7,
  topP: 0.9,
  repeatPenalty: 1.12,
  maxTokens: 512,
  nCtx: 4096,
  nThreads: 0, /* 0 = Otomatis (4 core kencang di HP Android big.LITTLE) */
  autoUnloadMenit: 5,
  /* Mode Agen: 'agen' = Multi-step Agentic Loop + Native Function Calling; 'cepat' = 1-putaran cepat */
  modeAgen: 'agen',
  /* Slot Universal OpenAI-Compatible API (Grok, Cerebras, NaraRouter, OpenRouter, Ollama, dll.) */
  endpointAktif: false,
  endpointProvider: 'ollama',
  endpointUrl: 'http://127.0.0.1:11434/v1/chat/completions',
  endpointModel: 'qwen3.5:2b',
  endpointApiKey: '',
  endpointHeaders: '',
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

/** Normalisasi URL endpoint agar user bisa menempelkan Base URL (/v1) maupun full URL (/chat/completions). */
export function normalisasiUrlEndpoint(rawUrl = '') {
  const s = String(rawUrl || '').trim();
  if (!s) return '';
  /* Jika user lupa protokol pada host lokal/domain */
  const denganSkema = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  const tanpaSlashAkhir = denganSkema.replace(/\/+$/, '');
  if (/\/chat\/completions(?:\?.*)?$/i.test(tanpaSlashAkhir)) return tanpaSlashAkhir;
  if (/\/completions(?:\?.*)?$/i.test(tanpaSlashAkhir)) return tanpaSlashAkhir;
  if (/\/v\d+(?:beta\d*)?(?:\/openai)?$/i.test(tanpaSlashAkhir)) {
    return `${tanpaSlashAkhir}/chat/completions`;
  }
  try {
    const u = new URL(tanpaSlashAkhir);
    if (!u.pathname || u.pathname === '/') {
      return `${tanpaSlashAkhir}/v1/chat/completions`;
    }
    if (/\/api\/v\d+$/i.test(u.pathname) || /\/openai$/i.test(u.pathname)) {
      return `${tanpaSlashAkhir}/chat/completions`;
    }
  } catch { /* biarkan URL apa adanya */ }
  return tanpaSlashAkhir;
}

/** Turunkan URL /models dari endpoint chat completions atau base URL. */
export function urlModelsDariEndpoint(rawUrl = '') {
  const norm = normalisasiUrlEndpoint(rawUrl);
  if (!norm) return '';
  if (/\/chat\/completions(\?.*)?$/i.test(norm)) {
    return norm.replace(/\/chat\/completions(\?.*)?$/i, '/models');
  }
  return `${norm.replace(/\/+$/, '')}/models`;
}

/** Deteksi apakah URL menunjuk ke mesin lokal (Ollama / llama.cpp / LM Studio di LAN). */
export function adalahEndpointLokal(rawUrl = '') {
  const s = String(rawUrl || '').trim().toLowerCase();
  if (!s) return false;
  return /^https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)(?::\d+)?(?:\/|$)/i.test(s)
    || /:(?:11434|1234|8080)\b/.test(s);
}

/** Hanya model Qwen3 / Qwen3.5 yang mengenali direktif inline `/no_think` & `/think`. */
export function modelDukungTagQwenThink(namaModel = '') {
  return /\bqwen[-_.]?3(?:\.\d+)?\b/i.test(String(namaModel || ''));
}

/** Model/router yang mendukung field `enable_thinking: false` saat Thinking Mode dimatikan. */
export function modelDukungEnableThinking(url = '', namaModel = '') {
  const m = String(namaModel || '').toLowerCase();
  const u = String(url || '').toLowerCase();
  return /\b(?:glm|qwen|deepseek)\b/.test(m) || u.includes('router.bynara.') || u.includes('openrouter.ai');
}

/* ── PROFIL KONEKSI API CLOUD TERSIMPAN (SAVE & LOAD 1-KETUK) ───────────── */

export function daftarProfilKoneksi() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KUNCI_PROFIL_API) : null;
    const arr = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(arr)) return [];
    return arr
      .filter(p => p && typeof p === 'object' && p.url && p.model)
      .slice(0, MAKS_PROFIL_API);
  } catch {
    return [];
  }
}

function tulisProfilKoneksi(arr) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(KUNCI_PROFIL_API, JSON.stringify(arr.slice(0, MAKS_PROFIL_API)));
    }
  } catch {}
}

export function simpanProfilKoneksi(opsi = {}) {
  const st = ambilSetelanLlm();
  const url = normalisasiUrlEndpoint(opsi.url ?? st.endpointUrl);
  const model = String(opsi.model ?? st.endpointModel ?? '').trim().slice(0, 160);
  if (!url || !model) return null;
  const provider = String(opsi.provider ?? st.endpointProvider ?? 'kustom').trim();
  const apiKey = String(opsi.apiKey ?? st.endpointApiKey ?? '').trim().slice(0, 320);
  const headers = String(opsi.headers ?? st.endpointHeaders ?? '').trim().slice(0, 800);
  const provLabel = deteksiLabelProvider(url, provider);
  const nama = String(opsi.nama || '').trim().slice(0, 64) || `${provLabel} · ${model}`;

  const semua = daftarProfilKoneksi();
  /* Jika sudah ada profil dengan URL + model yang sama (atau id sama), perbarui agar tidak duplikat */
  const idx = semua.findIndex(p => (opsi.id && p.id === opsi.id) || (p.url === url && p.model === model));
  const entri = {
    id: idx >= 0 ? semua[idx].id : `api_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    nama,
    provider,
    url,
    model,
    apiKey,
    headers,
    diubah: Date.now(),
  };
  if (idx >= 0) semua.splice(idx, 1);
  semua.unshift(entri);
  tulisProfilKoneksi(semua);
  return entri;
}

export function muatProfilKoneksi(id) {
  const target = daftarProfilKoneksi().find(p => p.id === id);
  if (!target) return null;
  simpanSetelanLlm({
    endpointAktif: true,
    sumberLlm: 'endpoint',
    endpointProvider: target.provider || 'kustom',
    endpointUrl: target.url,
    endpointModel: target.model,
    endpointApiKey: target.apiKey || '',
    endpointHeaders: target.headers || '',
  });
  return target;
}

export function hapusProfilKoneksi(id) {
  const sisa = daftarProfilKoneksi().filter(p => p.id !== id);
  tulisProfilKoneksi(sisa);
  return sisa;
}

/** Parse JSON header kustom opsional secara aman (untuk proxy/router khusus). */
export function uraiHeadersKustom(raw = '') {
  const s = String(raw || '').trim();
  if (!s) return {};
  try {
    const obj = JSON.parse(s);
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
    const hasil = {};
    for (const [k, v] of Object.entries(obj)) {
      const key = String(k || '').trim();
      if (!key || !/^[A-Za-z0-9-]+$/.test(key)) continue;
      if (/^(?:host|content-length|origin|cookie)$/i.test(key)) continue;
      hasil[key] = String(v ?? '').slice(0, 400);
    }
    return hasil;
  } catch {
    return {};
  }
}

/**
 * Normalisasi array `messages` agar 100% kompatibel dengan semua API OpenAI-compatible
 * (Grok xAI, Cerebras, NaraRouter, OpenRouter, Gemini, DeepSeek, Groq, Anthropic proxy, dll.):
 * - Menggabungkan seluruh pesan `role: 'system'` (termasuk Persona Anchor & Author's Note
 *   yang disisipkan di tengah riwayat) ke satu blok `system` utama di indeks 0 agar provider
 *   yang melarang `system` di tengah tidak mengembalikan HTTP 400.
 * - Tetap mempertahankan instruksi Author's Note / Persona Anchor secara eksplisit!
 */
export function siapkanPesanKompatibelApi(pesan = []) {
  const sysBagian = [];
  const dialog = [];
  for (const m of (pesan || [])) {
    if (!m || !m.role) continue;
    const isi = String(m.content || '').trim();
    if (!isi) continue;
    if (m.role === 'system') {
      sysBagian.push(isi);
    } else {
      const role = m.role === 'assistant' ? 'assistant' : 'user';
      dialog.push({ role, content: isi });
    }
  }
  const hasil = [];
  if (sysBagian.length) {
    hasil.push({ role: 'system', content: sysBagian.join('\n\n') });
  }
  for (const d of dialog) hasil.push(d);
  return hasil;
}

/** Deteksi nama provider rapi untuk badge status topbar Chat AI. */
export function deteksiLabelProvider(url = '', providerId = '') {
  const u = String(url || '').toLowerCase();
  if (u.includes('api.x.ai')) return 'xAI Grok';
  if (u.includes('cerebras.ai')) return 'Cerebras';
  if (u.includes('router.bynara.') || u.includes('nararouter')) return 'NaraRouter';
  if (u.includes('openrouter.ai')) return 'OpenRouter';
  if (u.includes('api.xkiro.com')) return 'xKiro';
  if (u.includes('api.groq.com')) return 'Groq';
  if (u.includes('api.openai.com')) return 'OpenAI';
  if (u.includes('generativelanguage.googleapis.com')) return 'Gemini';
  if (u.includes('api.deepseek.com')) return 'DeepSeek';
  if (adalahEndpointLokal(u)) return tr('API Lokal');
  const preset = PRESET_PROVIDER_API.find(p => p.id === providerId && p.id !== 'kustom');
  if (preset && preset.url && u.includes(new URL(preset.url).hostname)) return preset.nama;
  try {
    const host = new URL(normalisasiUrlEndpoint(u)).hostname.replace(/^api\./, '');
    return host || 'API';
  } catch {
    return 'API';
  }
}

/** Ekstrak pesan galat jelas dari respon HTTP error JSON/teks. */
export async function ekstrakPesanGalatHttp(resp) {
  const kode = resp?.status || 0;
  try {
    const txt = await resp.text();
    if (txt) {
      try {
        const j = JSON.parse(txt);
        const detail = j?.error?.message || j?.message || j?.detail || (typeof j?.error === 'string' ? j.error : '');
        if (detail) return `HTTP ${kode}: ${String(detail).slice(0, 220)}`;
      } catch {
        const bersih = txt.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        if (bersih) return `HTTP ${kode}: ${bersih.slice(0, 180)}`;
      }
    }
  } catch { /* abaikan */ }
  return `HTTP ${kode}`;
}

export function normalisasiSetelanLlm(raw = {}) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const modeRouter = ['otomatis', 'instan', 'llm'].includes(s.modeRouter) ? s.modeRouter : DEFAULT_SETELAN_LLM.modeRouter;
  const sumberLlm = ['otomatis', 'native', 'endpoint'].includes(s.sumberLlm) ? s.sumberLlm : DEFAULT_SETELAN_LLM.sumberLlm;
  const thinkingMode = ['mati', 'otomatis', 'aktif'].includes(s.thinkingMode) ? s.thinkingMode : DEFAULT_SETELAN_LLM.thinkingMode;
  const modeAgen = ['agen', 'cepat'].includes(s.modeAgen) ? s.modeAgen : DEFAULT_SETELAN_LLM.modeAgen;
  const nCtx = PRESET_KONTEKS.includes(Number(s.nCtx)) ? Number(s.nCtx) : DEFAULT_SETELAN_LLM.nCtx;
  const validProviders = new Set(PRESET_PROVIDER_API.map(p => p.id));
  const endpointProvider = validProviders.has(s.endpointProvider) ? s.endpointProvider : 'kustom';
  return {
    modeRouter,
    sumberLlm,
    modeAgen,
    modelAktifFile: String(s.modelAktifFile || '').trim().slice(0, 180),
    thinkingMode,
    temperature: Math.round(clampNum(s.temperature, 0.0, 1.5, DEFAULT_SETELAN_LLM.temperature) * 100) / 100,
    topP: Math.round(clampNum(s.topP, 0.1, 1.0, DEFAULT_SETELAN_LLM.topP) * 100) / 100,
    repeatPenalty: Math.round(clampNum(s.repeatPenalty, 1.0, 1.6, DEFAULT_SETELAN_LLM.repeatPenalty) * 100) / 100,
    maxTokens: Math.round(clampNum(s.maxTokens, 64, 4096, DEFAULT_SETELAN_LLM.maxTokens)),
    nCtx,
    nThreads: [0, 2, 4, 6].includes(Number(s.nThreads)) ? Number(s.nThreads) : 0,
    autoUnloadMenit: Math.round(clampNum(s.autoUnloadMenit, 0, 60, DEFAULT_SETELAN_LLM.autoUnloadMenit)),
    endpointAktif: !!s.endpointAktif,
    endpointProvider,
    endpointUrl: String(s.endpointUrl ?? DEFAULT_SETELAN_LLM.endpointUrl).trim().slice(0, 360),
    endpointModel: String(s.endpointModel ?? DEFAULT_SETELAN_LLM.endpointModel).trim().slice(0, 160),
    endpointApiKey: String(s.endpointApiKey || '').trim().slice(0, 320),
    endpointHeaders: String(s.endpointHeaders || '').trim().slice(0, 800),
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
    const res = await pantauProses('unduhan',async progres=>{
      const lepas = langgananProgressUnduhan(ev=>{
        if (ev.id===preset.id) progres(ev.downloadedBytes,ev.totalBytes);
      });
      try {
        return await native.downloadModel({id:preset.id,url:urlKustom || preset.url,fileName:preset.fileName});
      } finally { lepas(); }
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

/* Cek ringkas status mesin aktif untuk label topbar Chat AI & Hybrid Router.
   Menghormati pilihan sumberLlm ('otomatis' | 'native' | 'endpoint') agar API Key (Grok,
   Cerebras, NaraRouter, dll.) tidak pernah tertimpa model GGUF lokal secara paksa. */
export function statusMesinLlm() {
  const st = ambilSetelanLlm();
  if (st.modeRouter === 'instan') {
    return { siapLlm: false, jenis: 'instan', label: tr('Offline Instan · 0 MB') };
  }
  const native = pluginNativeLlm();
  const punyaNative = Boolean(native && (modelTermuatRuntime || st.modelAktifFile));
  const punyaEndpoint = Boolean(st.endpointAktif && normalisasiUrlEndpoint(st.endpointUrl) && st.endpointModel);

  const infoNative = () => {
    const namaFile = modelTermuatRuntime || st.modelAktifFile;
    const preset = PRESET_MODEL_LLM.find(p => p.fileName === namaFile);
    return {
      siapLlm: true,
      jenis: 'native',
      termuat: !!modelTermuatRuntime,
      fileName: namaFile,
      label: `${preset ? preset.nama : namaFile.replace(/\.gguf$/i, '')} · ${tr('Lokal')}`,
    };
  };

  const infoEndpoint = () => {
    const prov = deteksiLabelProvider(st.endpointUrl, st.endpointProvider);
    return {
      siapLlm: true,
      jenis: 'endpoint',
      lokal: adalahEndpointLokal(st.endpointUrl),
      provider: prov,
      label: `${st.endpointModel} · ${prov}`,
    };
  };

  if (st.sumberLlm === 'endpoint') {
    if (punyaEndpoint) return infoEndpoint();
    return { siapLlm: false, jenis: 'instan', label: tr('Offline Instan · 0 MB') };
  }
  if (st.sumberLlm === 'native') {
    if (punyaNative) return infoNative();
    return { siapLlm: false, jenis: 'instan', label: tr('Offline Instan · 0 MB') };
  }

  /* Mode 'otomatis': jika endpoint API aktif dan GGUF tidak sedang termuat di RAM, utamakan endpoint;
     jika GGUF termuat di RAM dan sumberLlm 'otomatis', pakai native kecuali endpoint secara eksplisit dipilih. */
  if (punyaNative && (modelTermuatRuntime || !punyaEndpoint)) {
    return infoNative();
  }
  if (punyaEndpoint) {
    return infoEndpoint();
  }
  if (punyaNative) {
    return infoNative();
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

/* Parse array tool_calls OpenAI (JSON penuh maupun hasil rakitan delta SSE). */
function normalisasiToolCallsApi(rawList = []) {
  if (!Array.isArray(rawList) || !rawList.length) return [];
  const out = [];
  for (const tc of rawList) {
    const nama = String(tc?.function?.name || tc?.name || '').trim();
    if (!nama) continue;
    let args = {};
    const rawArgs = tc?.function?.arguments ?? tc?.arguments ?? '{}';
    if (typeof rawArgs === 'string') {
      try {
        const parsed = JSON.parse(rawArgs || '{}');
        if (parsed && typeof parsed === 'object') args = parsed;
      } catch { /* biarkan {} bila JSON terpotong */ }
    } else if (rawArgs && typeof rawArgs === 'object') {
      args = rawArgs;
    }
    out.push({
      id: String(tc?.id || `tc_${out.length + 1}`),
      tool: nama,
      args,
    });
  }
  return out;
}

/* Validasi ketat Data URL gambar untuk Multimodal Cloud Vision (hanya data:image base64 lokal). */
export function validasiDataUrlGambar(url = '') {
  const s = String(url || '').trim();
  if (!/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(s)) return '';
  if (s.length > 8 * 1024 * 1024) return '';
  return s;
}

/* Lampirkan gambar Data URL ke pesan user terakhir dalam format OpenAI Vision (`image_url`). */
export function lampirkanGambarKePesanVision(pesan = [], gambarUrls = []) {
  const valid = (Array.isArray(gambarUrls) ? gambarUrls : [gambarUrls])
    .map(validasiDataUrlGambar)
    .filter(Boolean)
    .slice(0, 3);
  if (!valid.length || !Array.isArray(pesan) || !pesan.length) {
    return { pesan, adaGambar: false };
  }
  const salin = pesan.map(m => ({ ...m }));
  let idxUser = -1;
  for (let i = salin.length - 1; i >= 0; i--) {
    if (salin[i].role === 'user') { idxUser = i; break; }
  }
  if (idxUser < 0) return { pesan: salin, adaGambar: false };
  const teksAsli = String(salin[idxUser].content || '');
  salin[idxUser] = {
    role: 'user',
    content: [
      { type: 'text', text: teksAsli || 'Analisa gambar ini.' },
      ...valid.map(url => ({ type: 'image_url', image_url: { url } })),
    ],
  };
  return { pesan: salin, adaGambar: true };
}

/* Jalankan inferensi LLM streaming melalui Native Android (llama.cpp) atau Ollama/OpenAI-Compatible. */
export async function jalankanInferensiLlm({
  pesan = [],
  onToken = null,
  onStatus = null,
  setelan: opsiSetelan = null,
  tools = null,
  gambarUrls = null,
} = {}) {
  const st = opsiSetelan ? normalisasiSetelanLlm(opsiSetelan) : ambilSetelanLlm();
  const status = statusMesinLlm();
  if (!status.siapLlm) {
    return { ok: false, dibatalkan: false, pesan: 'Tidak ada mesin LLM yang aktif.' };
  }

  const disableThinking = tentukanDisableThinking(pesan, st.thinkingMode);
  const saringPaksaThinking = st.thinkingMode === 'mati';
  const pesanBersih = pesan.map(m => ({ role: m.role, content: String(m.content || '') }));
  /* Untuk API OpenAI-Compatible: gabungkan system prompt di indeks 0 agar 100% diterima Grok,
     Cerebras, NaraRouter, OpenRouter, Gemini, DeepSeek, Groq, OpenAI, dll.
     Hanya sisipkan tag /no_think atau /think bila model adalah Qwen3/Qwen3.5! */
  const pesanApiKompat = siapkanPesanKompatibelApi(pesanBersih);
  const pesanTeksEndpoint = modelDukungTagQwenThink(st.endpointModel)
    ? siapkanPesanDenganThinking(pesanApiKompat, st.thinkingMode)
    : pesanApiKompat;
  const { pesan: pesanSiapEndpoint, adaGambar: adaGambarVision } = gambarUrls
    ? lampirkanGambarKePesanVision(pesanTeksEndpoint, gambarUrls)
    : { pesan: pesanTeksEndpoint, adaGambar: false };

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

  /* Jalur 2: Universal OpenAI-Compatible API (xAI Grok, Cerebras, NaraRouter, OpenRouter,
     Groq, OpenAI, Gemini, DeepSeek, Ollama, LM Studio, & endpoint kustom apa pun) */
  const ctrl = new AbortController();
  let dibatalkan = false;
  abortAktif = {
    batal: () => {
      dibatalkan = true;
      ctrl.abort();
    },
  };

  try {
    const urlTarget = normalisasiUrlEndpoint(st.endpointUrl);
    const lokal = adalahEndpointLokal(urlTarget);
    const headers = {
      'Content-Type': 'application/json',
      ...uraiHeadersKustom(st.endpointHeaders),
    };
    if (st.endpointApiKey) headers.Authorization = `Bearer ${st.endpointApiKey}`;
    /* OpenRouter merekomendasikan X-Title opsional untuk identifikasi aplikasi */
    if (urlTarget.includes('openrouter.ai') && !headers['X-Title']) {
      headers['X-Title'] = 'Hara';
    }

    const payloadObj = {
      model: st.endpointModel,
      messages: pesanSiapEndpoint,
      temperature: st.temperature,
      top_p: st.topP,
      max_tokens: st.maxTokens,
      stream: true,
    };
    /* Hanya kirim repeat_penalty ke Ollama/llama.cpp lokal — cloud API standar (Grok,
       Cerebras, OpenAI, Gemini, NaraRouter) bisa menolak HTTP 400 jika ada field non-standar */
    if (lokal) {
      payloadObj.repeat_penalty = st.repeatPenalty;
    }
    /* Jika user mematikan Thinking Mode, minta router/model GLM/Qwen/DeepSeek menonaktifkan thinking */
    const cobaNonThink = disableThinking && !lokal && modelDukungEnableThinking(urlTarget, st.endpointModel);
    if (cobaNonThink) {
      payloadObj.enable_thinking = false;
    }
    /* Native OpenAI Function Calling saat skema tools diberikan */
    const kirimTools = Array.isArray(tools) && tools.length > 0;
    if (kirimTools) {
      payloadObj.tools = tools;
      payloadObj.tool_choice = 'auto';
    }

    let resp = await fetch(urlTarget, {
      method: 'POST',
      headers,
      body: JSON.stringify(payloadObj),
      signal: ctrl.signal,
    });
    /* Auto-retry bersih tanpa enable_thinking jika provider tertentu menolak field tambahan (HTTP 400/422) */
    if (!resp.ok && payloadObj.enable_thinking !== undefined && (resp.status === 400 || resp.status === 422)) {
      delete payloadObj.enable_thinking;
      resp = await fetch(urlTarget, {
        method: 'POST',
        headers,
        body: JSON.stringify(payloadObj),
        signal: ctrl.signal,
      });
    }
    /* Auto-retry bersih tanpa native tools jika provider/model tidak mendukung function calling (fallback ke <tool_call>) */
    if (!resp.ok && payloadObj.tools && (resp.status === 400 || resp.status === 422)) {
      delete payloadObj.tools;
      delete payloadObj.tool_choice;
      resp = await fetch(urlTarget, {
        method: 'POST',
        headers,
        body: JSON.stringify(payloadObj),
        signal: ctrl.signal,
      });
    }
    /* Auto-retry fallback Vision -> teks biasa bila model cloud belum mendukung multimodal image_url */
    if (!resp.ok && adaGambarVision && (resp.status === 400 || resp.status === 422)) {
      payloadObj.messages = pesanTeksEndpoint;
      resp = await fetch(urlTarget, {
        method: 'POST',
        headers,
        body: JSON.stringify(payloadObj),
        signal: ctrl.signal,
      });
    }
    if (!resp.ok) {
      const detail = await ekstrakPesanGalatHttp(resp);
      return { ok: false, dibatalkan, pesan: `Endpoint LLM menolak permintaan (${detail}).` };
    }

    const ct = (resp.headers?.get?.('content-type') || '').toLowerCase();
    if (ct.includes('application/json') && !ct.includes('text/event-stream')) {
      const json = await resp.json();
      const msg = json?.choices?.[0]?.message || json?.message || {};
      const reason = msg?.reasoning_content || msg?.reasoning || '';
      const kont = msg?.content || '';
      const toolCalls = normalisasiToolCallsApi(msg?.tool_calls || []);
      let teks = kont;
      if (!saringPaksaThinking && reason && !kont.includes('<think>')) {
        teks = `<think>${reason}</think>\n${kont}`;
      } else if (saringPaksaThinking) {
        /* Hormati Thinking Mode = Mati: buang blok <think> dari model yang tetap memancarkannya */
        const tanpaThink = String(kont).replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
        teks = tanpaThink || kont || (toolCalls.length ? '' : reason);
      }
      if (teks && typeof onToken === 'function') onToken(teks);
      return { ok: true, dibatalkan, teks, toolCalls, mesin: status.label };
    }

    const reader = resp.body?.getReader?.();
    if (!reader) {
      const mentah = await resp.text();
      if (mentah && typeof onToken === 'function') onToken(mentah);
      return { ok: true, dibatalkan, teks: mentah, toolCalls: [], mesin: status.label };
    }

    const dec = new TextDecoder('utf-8');
    let penuh = '';
    let cadanganReason = '';
    let sisaBaris = '';
    let dalamReasoning = false;
    const rakitTools = new Map();

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      sisaBaris += dec.decode(value, { stream: true });
      const barisList = sisaBaris.split(/\r?\n/);
      sisaBaris = barisList.pop() || '';
      for (const baris of barisList) {
        const line = baris.trim();
        if (!line || !line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (payload === '[DONE]') continue;
        try {
          const obj = JSON.parse(payload);
          const choice = obj?.choices?.[0];
          const deltaReason = choice?.delta?.reasoning_content ?? choice?.delta?.reasoning ?? '';
          const delta = choice?.delta?.content
            ?? choice?.text
            ?? obj?.message?.content
            ?? '';
          const deltaToolCalls = choice?.delta?.tool_calls;

          if (Array.isArray(deltaToolCalls)) {
            for (const dtc of deltaToolCalls) {
              const idx = Number.isInteger(dtc?.index) ? dtc.index : rakitTools.size;
              const cur = rakitTools.get(idx) || { id: '', function: { name: '', arguments: '' } };
              if (dtc?.id) cur.id = dtc.id;
              if (dtc?.function?.name) cur.function.name += dtc.function.name;
              if (dtc?.function?.arguments) cur.function.arguments += dtc.function.arguments;
              rakitTools.set(idx, cur);
            }
          }

          if (deltaReason) {
            if (saringPaksaThinking) {
              /* Simpan senyap sebagai cadangan hanya jika model tidak menghasilkan content */
              cadanganReason += deltaReason;
            } else {
              const chunk = dalamReasoning ? deltaReason : `<think>${deltaReason}`;
              dalamReasoning = true;
              penuh += chunk;
              if (typeof onToken === 'function') onToken(chunk);
            }
          }
          if (delta) {
            const chunk = dalamReasoning ? `</think>\n${delta}` : delta;
            dalamReasoning = false;
            penuh += chunk;
            if (typeof onToken === 'function') onToken(chunk);
          }
        } catch { /* abaikan baris SSE non-JSON */ }
      }
    }
    if (dalamReasoning) {
      penuh += '</think>';
      if (typeof onToken === 'function') onToken('</think>');
    }
    const toolCalls = normalisasiToolCallsApi([...rakitTools.entries()].sort((a, b) => a[0] - b[0]).map(e => e[1]));
    if (saringPaksaThinking) {
      const bersih = penuh.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
      penuh = bersih || penuh.trim() || (toolCalls.length ? '' : cadanganReason.trim());
    }

    return { ok: true, dibatalkan, teks: penuh, toolCalls, mesin: status.label };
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
  const urlTarget = normalisasiUrlEndpoint(st.endpointUrl);
  if (!urlTarget) return { ok: false, pesan: 'URL endpoint belum diisi.' };
  if (!st.endpointModel) return { ok: false, pesan: 'Nama model belum diisi.' };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const headers = {
      'Content-Type': 'application/json',
      ...uraiHeadersKustom(st.endpointHeaders),
    };
    if (st.endpointApiKey) headers.Authorization = `Bearer ${st.endpointApiKey}`;
    if (urlTarget.includes('openrouter.ai') && !headers['X-Title']) headers['X-Title'] = 'Hara';
    /* Probe dibuat seminimal mungkin: beberapa router/model free menolak
       temperature: 0 atau stream eksplisit dengan HTTP 400 generik padahal
       chat biasa (tanpa parameter itu) berjalan normal di model yang sama.
       Yang diuji di sini hanya URL + model + kunci yang bisa melayani. */
    const testBody = {
      model: st.endpointModel,
      messages: [{ role: 'user', content: 'Balas dengan satu kata: OK' }],
      max_tokens: 64,
    };
    const cobaNonThink = !adalahEndpointLokal(urlTarget) && modelDukungEnableThinking(urlTarget, st.endpointModel);
    if (cobaNonThink) testBody.enable_thinking = false;
    let resp = await fetch(urlTarget, {
      method: 'POST',
      headers,
      signal: ctrl.signal,
      body: JSON.stringify(testBody),
    });
    if (!resp.ok && cobaNonThink && (resp.status === 400 || resp.status === 422)) {
      delete testBody.enable_thinking;
      resp = await fetch(urlTarget, {
        method: 'POST',
        headers,
        signal: ctrl.signal,
        body: JSON.stringify(testBody),
      });
    }
    if (!resp.ok) {
      return { ok: false, pesan: await ekstrakPesanGalatHttp(resp) };
    }
    const data = await resp.json().catch(() => null);
    const msg = data?.choices?.[0]?.message || data?.message || {};
    const balasan = msg?.content || msg?.reasoning_content || 'OK';
    return { ok: true, balasan: String(balasan).trim().slice(0, 80), url: urlTarget };
  } catch (e) {
    return { ok: false, pesan: e?.name === 'AbortError' ? 'Koneksi melewati batas waktu (timeout).' : String(e?.message || e) };
  } finally {
    clearTimeout(timer);
  }
}

/** Ambil daftar model langsung dari GET .../v1/models (berfungsi untuk Grok, Cerebras, NaraRouter, OpenRouter, Groq, OpenAI, Ollama, dll.). */
export async function ambilDaftarModelEndpoint(opsi = null) {
  const st = opsi ? normalisasiSetelanLlm({ ...ambilSetelanLlm(), ...opsi }) : ambilSetelanLlm();
  const urlModels = urlModelsDariEndpoint(st.endpointUrl);
  if (!urlModels) return { ok: false, models: [], pesan: 'URL endpoint belum diisi.' };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const headers = { ...uraiHeadersKustom(st.endpointHeaders) };
    if (st.endpointApiKey) headers.Authorization = `Bearer ${st.endpointApiKey}`;
    const resp = await fetch(urlModels, { method: 'GET', headers, signal: ctrl.signal });
    if (!resp.ok) {
      return { ok: false, models: [], pesan: await ekstrakPesanGalatHttp(resp) };
    }
    const data = await resp.json().catch(() => null);
    const mentah = Array.isArray(data?.data) ? data.data : (Array.isArray(data?.models) ? data.models : []);
    const models = mentah
      .map(m => (typeof m === 'string' ? m : (m?.id || m?.name || '')))
      .map(s => String(s || '').trim())
      .filter(Boolean)
      .slice(0, 200);
    return { ok: true, models, pesan: models.length ? '' : 'Daftar model kosong.' };
  } catch (e) {
    return {
      ok: false,
      models: [],
      pesan: e?.name === 'AbortError' ? 'Waktu tunggu habis saat mengambil model.' : String(e?.message || e),
    };
  } finally {
    clearTimeout(timer);
  }
}
