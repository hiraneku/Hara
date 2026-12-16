/* Mode Suara Lokal — Input Suara (Dikte / Push-to-Talk) & Text-to-Speech per Karakter (Fase 5.3):
   - TTS lokal: memakai LocalLlmPlugin.speakText (android.speech.tts.TextToSpeech) di APK Android,
     dengan fallback Web Speech Synthesis API di browser/PC — 0 MB & 100% lokal!
   - Kecepatan (rate: 0.6–1.6) & Nada (pitch: 0.6–1.5) dapat disimpan per karakter.
   - Input suara: memakai SpeechRecognition / webkitSpeechRecognition mengikuti bahasa aktif ID/EN/JA. */

import { bahasaSekarang } from '../core/i18n.js?v=20261216003849';
import { pluginNativeLlm } from './mesin-llm.js?v=20261216003849';
import { stripBarisEkspresi } from './persona-runtime.js?v=20261216003849';

const KUNCI_SUARA = 'hara.v5.asisten.suara';

export const DEFAULT_SUARA_KARAKTER = Object.freeze({
  autoBacakan: false,
  rate: 1.0,
  pitch: 1.0,
});

let cacheSuara = null;
let rekamanAktif = null;
let sedangMerekam = false;
let pesanSedangDibaca = '';

function clamp(v, min, max, def) {
  const n = Number(v);
  if (!Number.isFinite(n)) return def;
  return Math.max(min, Math.min(max, Math.round(n * 100) / 100));
}

function muatStore() {
  if (!cacheSuara) {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KUNCI_SUARA) : null;
      const parsed = raw ? JSON.parse(raw) : {};
      cacheSuara = parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      cacheSuara = {};
    }
  }
  return cacheSuara;
}

function simpanStore() {
  try {
    if (typeof localStorage !== 'undefined' && cacheSuara) {
      localStorage.setItem(KUNCI_SUARA, JSON.stringify(cacheSuara));
    }
  } catch { /* abaikan */ }
}

export function resetCacheSuara() {
  cacheSuara = null;
  sedangMerekam = false;
  pesanSedangDibaca = '';
}

export function ambilSetelanSuara(karakterId = 'hara') {
  const st = muatStore();
  const s = st[karakterId || 'hara'] || {};
  return {
    autoBacakan: !!s.autoBacakan,
    rate: clamp(s.rate, 0.6, 1.6, DEFAULT_SUARA_KARAKTER.rate),
    pitch: clamp(s.pitch, 0.6, 1.5, DEFAULT_SUARA_KARAKTER.pitch),
  };
}

export function simpanSetelanSuara(karakterId = 'hara', patch = {}) {
  const st = muatStore();
  const id = String(karakterId || 'hara');
  const lama = ambilSetelanSuara(id);
  const baru = {
    autoBacakan: typeof patch.autoBacakan === 'boolean' ? patch.autoBacakan : lama.autoBacakan,
    rate: patch.rate !== undefined ? clamp(patch.rate, 0.6, 1.6, lama.rate) : lama.rate,
    pitch: patch.pitch !== undefined ? clamp(patch.pitch, 0.6, 1.5, lama.pitch) : lama.pitch,
  };
  st[id] = baru;
  simpanStore();
  return { ...baru };
}

/* Bersihkan markdown & simbol agar ucapan TTS terdengar alami (baris ekspresi v3 ikut di-strip). */
export function bersihkanTeksUntukTts(teks = '') {
  return stripBarisEkspresi(String(teks || ''))
    .replace(/<tool_call>[\s\S]*?<\/tool_call>/gi, ' ')
    .replace(/<think>[\s\S]*?<\/think>/gi, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\[([^\]]+)\]\((?:https?:\/\/|#)[^)]*\)/gi, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^#{1,3}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^\s*(?:[-•*]|\d+[.)])\s+/gm, '')
    .replace(/^(?:---|\*\*\*|___)\s*$/gm, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*\*([^*]+)\*\*\*/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/==([^=]+)==/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/✧?\^~\^|\^\.\^|\^\^|~\^|>•<|>~<|>\/\/\/<|°~°|°-°|°•°|°\^°|•~•\?|•~•|•-•|•_•|˘◡˘|˘~˘|˙~˙|¬~¬|~_~|-~-|~•~|✧/g, ' ')
    .replace(/…|\.{2,}/g, ', ')
    /* Hapus narasi miring `*...*` tanpa memotong ekspresi matematika seperti `2 * 3 * 4` */
    .replace(/(^|[\s(\[])\*([^\s*][^*\n]*?[^\s*]|[^\s*])\*(?=$|[\s.,!?;:)\]])/g, '$1 ')
    .replace(/(^|[\s(\[])_([^_\n]+?)_(?=$|[\s.,!?;:)\]])/g, '$1$2')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[•▪►▶✦★☆📌⚡]/g, ' ')
    .replace(/,\s*,+/g, ', ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1500);
}

function kodeBahasaBcp47() {
  const b = bahasaSekarang();
  if (b === 'en') return 'en-US';
  if (b === 'ja') return 'ja-JP';
  return 'id-ID';
}

export function idPesanDibaca() {
  return pesanSedangDibaca;
}

function pluginSuaraNative() {
  return pluginNativeLlm() || (typeof window !== 'undefined' ? window.Capacitor?.Plugins?.LocalLlm : null);
}

export async function hentikanBicara() {
  pesanSedangDibaca = '';
  const native = pluginSuaraNative();
  if (native && typeof native.stopSpeaking === 'function') {
    try { await native.stopSpeaking(); } catch { /* abaikan */ }
  }
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    try { window.speechSynthesis.cancel(); } catch { /* abaikan */ }
  }
}

export async function bacakanTeks(teks, { karakterId = 'hara', msgId = '', onSelesai = null } = {}) {
  const bersih = bersihkanTeksUntukTts(teks);
  if (!bersih) return { ok: false, pesan: 'Tidak ada teks untuk dibacakan.' };
  const setelan = ambilSetelanSuara(karakterId);
  const lang = kodeBahasaBcp47();

  await hentikanBicara();
  pesanSedangDibaca = msgId || 'aktif';

  /* Jalur 1: Native Android TextToSpeech */
  const native = pluginSuaraNative();
  if (native && typeof native.speakText === 'function') {
    try {
      const res = await native.speakText({
        text: bersih,
        lang,
        rate: setelan.rate,
        pitch: setelan.pitch,
      });
      return { ok: !!res?.ok, jalur: 'android-native' };
    } catch (e) {
      pesanSedangDibaca = '';
      return { ok: false, pesan: String(e?.message || e) };
    }
  }

  /* Jalur 2: Web Speech Synthesis */
  if (typeof window !== 'undefined' && window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function') {
    try {
      const u = new window.SpeechSynthesisUtterance(bersih);
      u.lang = lang;
      u.rate = setelan.rate;
      u.pitch = setelan.pitch;
      u.onend = () => {
        pesanSedangDibaca = '';
        if (typeof onSelesai === 'function') onSelesai();
      };
      u.onerror = () => {
        pesanSedangDibaca = '';
        if (typeof onSelesai === 'function') onSelesai();
      };
      window.speechSynthesis.speak(u);
      return { ok: true, jalur: 'web-speech' };
    } catch (e) {
      pesanSedangDibaca = '';
      return { ok: false, pesan: String(e?.message || e) };
    }
  }

  pesanSedangDibaca = '';
  return { ok: false, pesan: 'Text-to-Speech tidak didukung di perangkat ini.' };
}

/* ── INPUT SUARA (DIKTE / PUSH-TO-TALK) ─────────────────────────────────── */

export function dukunganDikteSuara() {
  if (typeof window === 'undefined') return false;
  return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function sedangDikteSuara() {
  return sedangMerekam;
}

export function hentikanDikteSuara() {
  sedangMerekam = false;
  if (rekamanAktif) {
    try { rekamanAktif.stop(); } catch { /* abaikan */ }
    rekamanAktif = null;
  }
}

export function mulaiDikteSuara({ onHasil = null, onSelesai = null, onGalat = null } = {}) {
  if (!dukunganDikteSuara()) {
    return { ok: false, pesan: 'Input suara tidak didukung oleh WebView/browser ini.' };
  }
  if (sedangMerekam) {
    hentikanDikteSuara();
    return { ok: true, dihentikan: true };
  }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const rec = new SR();
  rec.lang = kodeBahasaBcp47();
  rec.interimResults = true;
  rec.continuous = false;

  rekamanAktif = rec;
  sedangMerekam = true;

  rec.onresult = ev => {
    let finalTeks = '';
    let sementara = '';
    for (let i = 0; i < ev.results.length; i++) {
      const r = ev.results[i];
      if (r.isFinal) finalTeks += r[0].transcript;
      else sementara += r[0].transcript;
    }
    const gabung = (finalTeks || sementara).trim();
    if (gabung && typeof onHasil === 'function') {
      onHasil(gabung, !!finalTeks);
    }
  };

  rec.onerror = ev => {
    sedangMerekam = false;
    rekamanAktif = null;
    if (typeof onGalat === 'function') onGalat(ev?.error || 'error');
  };

  rec.onend = () => {
    sedangMerekam = false;
    rekamanAktif = null;
    if (typeof onSelesai === 'function') onSelesai();
  };

  try {
    rec.start();
    return { ok: true };
  } catch (e) {
    sedangMerekam = false;
    rekamanAktif = null;
    return { ok: false, pesan: String(e?.message || e) };
  }
}
