/* Proactive Quiet Companion (#13 AI Maou Genius v4 — 0 polling berat, maks 1 bisikan tenang/hari).
   Hanya dievaluasi saat diminta (mis. saat layar Beranda / Asisten dibuka).
   Sepenuhnya menghormati kunci AES-GCM & dapat dimatikan kapan saja lewat localStorage. */

import { bangunGrafHidup } from './graf-hidup.js?v=20261215160235';

const KUNCI_PROAKTIF = 'hara.v4.asisten.proaktif';

export function ambilPrefProaktif() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KUNCI_PROAKTIF) : null;
    const obj = raw ? JSON.parse(raw) : {};
    return {
      aktif: obj.aktif !== false,
      tanggalTerakhir: String(obj.tanggalTerakhir || ''),
    };
  } catch {
    return { aktif: true, tanggalTerakhir: '' };
  }
}

export function aturPrefProaktif(aktif) {
  const baru = { ...ambilPrefProaktif(), aktif: !!aktif };
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KUNCI_PROAKTIF, JSON.stringify(baru));
  } catch { /* abaikan */ }
  return baru;
}

export function ambilBisikanTenang(sekarang = new Date(), { paksa = false } = {}) {
  const pref = ambilPrefProaktif();
  if (!pref.aktif) return null;
  const iso = `${sekarang.getFullYear()}-${String(sekarang.getMonth() + 1).padStart(2, '0')}-${String(sekarang.getDate()).padStart(2, '0')}`;
  if (!paksa && pref.tanggalTerakhir === iso) return null;

  const graf = bangunGrafHidup(sekarang);
  if (!graf.wawasan.length) return null;

  const teks = graf.wawasan[graf.wawasan.length - 1];
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(KUNCI_PROAKTIF, JSON.stringify({ ...pref, tanggalTerakhir: iso }));
    }
  } catch { /* abaikan */ }

  return {
    tanggal: iso,
    teks,
    sumber: 'graf-hidup',
    semua: graf.wawasan,
  };
}
