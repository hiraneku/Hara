/* Mode Online Opsional — Web Search Tool untuk Qwen Lokal & Otak Instan (Fase 5.1):
   - Default MUTLAK: 'offline' (Offline Murni — tidak ada satu byte pun yang keluar).
   - Mode 'minta': hanya mencari web saat pengguna menekan tombol 🌐 Cari Web atau mengetik "cari web ...".
   - Mode 'otomatis': mendeteksi pertanyaan info terkini/publik dan mencari sumber web otomatis.
   - Catatan pribadi pengguna TIDAK pernah dikirim; hanya kata kunci pencarian publik yang keluar.
   - Di APK Android: memakai LocalLlmPlugin.webSearch / fetchWebPage (100% bebas CORS).
   - Di Browser/Web: fallback aman ke Wikipedia OpenSearch API (origin=*). */

import { bahasaSekarang } from '../core/i18n.js?v=20261215160235';
import { pluginNativeLlm } from './mesin-llm.js?v=20261215160235';

const KUNCI_WEB = 'hara.v5.asisten.web';

export const MODE_WEB = Object.freeze(['offline', 'minta', 'otomatis']);

export const DEFAULT_SETELAN_WEB = Object.freeze({
  modeWeb: 'offline', /* 'offline' | 'minta' | 'otomatis' */
  batasSumber: 4,
});

let cacheWeb = null;

export function normalisasiSetelanWeb(raw = {}) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const modeWeb = MODE_WEB.includes(s.modeWeb) ? s.modeWeb : 'offline';
  const batasSumber = Math.max(1, Math.min(6, Math.round(Number(s.batasSumber) || 4)));
  return { modeWeb, batasSumber };
}

export function ambilSetelanWeb() {
  if (!cacheWeb) {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KUNCI_WEB) : null;
      cacheWeb = normalisasiSetelanWeb(raw ? JSON.parse(raw) : {});
    } catch {
      cacheWeb = { ...DEFAULT_SETELAN_WEB };
    }
  }
  return { ...cacheWeb };
}

export function simpanSetelanWeb(patch = {}) {
  const baru = normalisasiSetelanWeb({ ...ambilSetelanWeb(), ...patch });
  cacheWeb = baru;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(KUNCI_WEB, JSON.stringify(baru));
    }
  } catch { /* abaikan */ }
  return { ...baru };
}

export function resetCacheWeb() {
  cacheWeb = null;
}

/* Sanitasi URL agar hanya mengizinkan http:// atau https:// publik (blokir javascript:, data:, file:, loopback, & IP privat). */
export function sanitasiUrlWeb(raw) {
  const s = String(raw || '').trim();
  if (!/^https?:\/\//i.test(s)) return '';
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
    const h = String(u.hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
    if (!h) return '';
    if (h === 'localhost' || h === '::1' || h === '0.0.0.0' || h.endsWith('.local') || h.endsWith('.localhost')) return '';
    if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) return '';
    if (/^(?:fc|fd|fe80)[0-9a-f:]*$/i.test(h) || /^::ffff:(?:127\.|10\.|192\.168\.|169\.254\.|0\.|7f)/i.test(h)) return '';
    if (/^\d+$/.test(h) || /^0x[0-9a-f]+$/i.test(h)) return '';
    const m172 = h.match(/^172\.(\d+)\./);
    if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) return '';
    return u.href;
  } catch {
    return '';
  }
}

function normalisasiHasilWeb(list = []) {
  const hasil = [];
  const sudah = new Set();
  for (const item of (Array.isArray(list) ? list : [])) {
    if (!item || typeof item !== 'object') continue;
    const url = sanitasiUrlWeb(item.url);
    const judul = String(item.title || item.judul || '').replace(/\s+/g, ' ').trim().slice(0, 140);
    if (!url || !judul || sudah.has(url)) continue;
    sudah.add(url);
    let domain = String(item.domain || '').trim();
    if (!domain) {
      try { domain = new URL(url).hostname.replace(/^www\./, ''); } catch { domain = ''; }
    }
    hasil.push({
      judul,
      url,
      cuplikan: String(item.snippet || item.cuplikan || '').replace(/\s+/g, ' ').trim().slice(0, 260),
      domain,
    });
  }
  return hasil;
}

/* Deteksi apakah kalimat pengguna secara eksplisit meminta pencarian web atau info terkini. */
export function deteksiKueriWeb(teks = '', { paksaWeb = false, modeWeb = ambilSetelanWeb().modeWeb } = {}) {
  const asli = String(teks || '').trim();
  if (!asli) return { perluWeb: false, eksplisit: false, kueri: '' };

  const mEksplisit = asli.match(/^(?:cari(?:\s+di)?\s+(?:web|internet|google|online)|search(?:\s+the)?\s+(?:web|online|internet)|ウェブ(?:で)?検索|ネット(?:で)?検索)\s*:?\s*(.+)$/i);
  if (mEksplisit) {
    return { perluWeb: true, eksplisit: true, kueri: mEksplisit[1].trim() };
  }

  if (paksaWeb) {
    return { perluWeb: true, eksplisit: true, kueri: asli };
  }

  if (modeWeb === 'otomatis') {
    const polaTerkini = /\b(?:berita|terbaru|terkini|sekarang\s+di|harga\s+saham|kurs|cuaca\s+di|siapa\s+presiden|rilis\s+terbaru|latest\s+news|current\s+price|weather\s+in|who\s+is\s+the\s+current|最新ニュース|現在の)\b/i;
    if (polaTerkini.test(asli)) {
      return { perluWeb: true, eksplisit: false, kueri: asli };
    }
  }

  return { perluWeb: false, eksplisit: false, kueri: asli };
}

/* Jalankan pencarian web publik (menghormati saklar privasi modeWeb!). */
export async function cariWebPublik(kueri, { batas = null, abaikanMode = false } = {}) {
  const st = ambilSetelanWeb();
  if (!abaikanMode && st.modeWeb === 'offline') {
    return {
      ok: false,
      diblokirOffline: true,
      sumber: [],
      pesan: 'Mode Online masih dimatikan (Offline Murni). Aktifkan Online Search di Karakter & Privasi bila kamu mengizinkan pencarian web.',
    };
  }

  const q = String(kueri || '').trim().slice(0, 180);
  if (!q) return { ok: false, sumber: [], pesan: 'Kata kunci pencarian web kosong.' };
  const limit = Math.max(1, Math.min(6, Number(batas) || st.batasSumber));

  /* Jalur 1: Native Android (bebas CORS via LocalLlmPlugin.webSearch) */
  const native = pluginNativeLlm() || (typeof window !== 'undefined' ? window.Capacitor?.Plugins?.LocalLlm : null);
  if (native && typeof native.webSearch === 'function') {
    try {
      const res = await native.webSearch({ query: q, limit });
      const sumber = normalisasiHasilWeb(res?.results || []).slice(0, limit);
      return { ok: true, kueri: q, sumber, jalur: 'android-native' };
    } catch (e) {
      return { ok: false, kueri: q, sumber: [], pesan: String(e?.message || e || 'Pencarian web native gagal.') };
    }
  }

  /* Jalur 2: Browser/Web fallback ke Wikipedia OpenSearch API (CORS-friendly origin=*) */
  try {
    const lang = bahasaSekarang();
    const wikiHost = lang === 'ja' ? 'ja.wikipedia.org' : (lang === 'en' ? 'en.wikipedia.org' : 'id.wikipedia.org');
    const apiUrl = `https://${wikiHost}/w/api.php?action=opensearch&format=json&origin=*&limit=${limit}&search=${encodeURIComponent(q)}`;
    const resp = await fetch(apiUrl);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    const titles = Array.isArray(data?.[1]) ? data[1] : [];
    const descs = Array.isArray(data?.[2]) ? data[2] : [];
    const urls = Array.isArray(data?.[3]) ? data[3] : [];
    const mentah = titles.map((t, i) => ({
      title: t,
      snippet: descs[i] || '',
      url: urls[i] || '',
      domain: wikiHost,
    }));
    const sumber = normalisasiHasilWeb(mentah).slice(0, limit);
    return { ok: true, kueri: q, sumber, jalur: 'web-wikipedia' };
  } catch (e) {
    return { ok: false, kueri: q, sumber: [], pesan: String(e?.message || e || 'Tidak dapat terhubung ke internet.') };
  }
}

/* Baca cuplikan isi halaman web publik (hanya jika Mode Online diizinkan). */
export async function bacaHalamanWeb(url, { maksKarakter = 3000 } = {}) {
  const st = ambilSetelanWeb();
  if (st.modeWeb === 'offline') {
    return { ok: false, diblokirOffline: true, teks: '', pesan: 'Mode Offline Murni aktif.' };
  }
  const aman = sanitasiUrlWeb(url);
  if (!aman) return { ok: false, teks: '', pesan: 'URL tidak valid.' };

  const native = pluginNativeLlm() || (typeof window !== 'undefined' ? window.Capacitor?.Plugins?.LocalLlm : null);
  if (native && typeof native.fetchWebPage === 'function') {
    try {
      const res = await native.fetchWebPage({ url: aman, maxChars: maksKarakter });
      return { ok: !!res?.ok, url: aman, teks: String(res?.text || '') };
    } catch (e) {
      return { ok: false, url: aman, teks: '', pesan: String(e?.message || e) };
    }
  }
  return { ok: false, url: aman, teks: '', pesan: 'Pembacaan halaman penuh membutuhkan jembatan native APK Android.' };
}

/* Dekomposisi 1 pertanyaan majemuk menjadi 1–3 kueri tajam (ID + EN jika perlu) (#9) */
export function dekomposisiKueriWeb(kueri = '') {
  const q = String(kueri || '').replace(/\s+/g, ' ').trim();
  if (!q) return [];
  const bagian = q
    .split(/\s+(?:dan\s+juga|serta|versus|vs\.?|dibanding|compared?\s+to|\band\b)\s+/i)
    .map(x => x.replace(/^[?.,!\s]+|[?.,!\s]+$/g, '').trim())
    .filter(x => x.length >= 4);
  const hasil = [q];
  if (bagian.length >= 2) {
    for (const b of bagian.slice(0, 2)) {
      if (b.toLowerCase() !== q.toLowerCase()) hasil.push(b);
    }
  }
  return [...new Set(hasil)].slice(0, 3);
}

/* Riset web multi-kueri dengan deduplikasi URL & batas jumlah sumber (#9) */
export async function cariWebMultiKueri(kueri = '', opsi = {}) {
  const daftarKueri = dekomposisiKueriWeb(kueri);
  if (!daftarKueri.length) return { ok: false, kueri, sumber: [], subKueri: [] };
  const dilihat = new Set();
  const sumber = [];
  let jalur = '';
  let okAda = false;
  for (const sub of daftarKueri) {
    const r = await cariWebPublik(sub, { ...opsi, batas: Math.max(2, Number(opsi.batas) || 3) });
    if (r?.ok) okAda = true;
    if (r?.jalur && !jalur) jalur = r.jalur;
    for (const item of r?.sumber || []) {
      const k = String(item.url || item.judul || '').toLowerCase();
      if (!k || dilihat.has(k)) continue;
      dilihat.add(k);
      sumber.push(item);
      if (sumber.length >= (Number(opsi.batasTotal) || 6)) break;
    }
    if (sumber.length >= (Number(opsi.batasTotal) || 6)) break;
  }
  return { ok: okAda, kueri, subKueri: daftarKueri, sumber, jalur };
}

/* Format ringkas hasil pencarian web untuk disuntikkan ke prompt Qwen3.5 lokal. */
export function formatKonteksWebUntukLlm(kueri, sumber = []) {
  if (!sumber.length) return '';
  const baris = [
    `Hasil pencarian web publik untuk "${kueri}" (jawablah dengan gaya karaktermu dan rujuk nomor sumber bila relevan):`,
  ];
  sumber.forEach((s, i) => {
    baris.push(`[${i + 1}] ${s.judul} (${s.domain})${s.cuplikan ? ` — ${s.cuplikan}` : ''}`);
  });
  return baris.join('\n');
}
