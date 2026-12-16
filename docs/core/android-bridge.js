/* Jembatan Native Android & Ekspor PDF Bersih (Gelombang 4):
   1. Menerima teks/tautan dari Android Share Sheet (ACTION_SEND) via:
      - CustomEvent 'hara:android-share'
      - window.__haraAndroidShareQueue (antrean saat cold start)
      - window.HaraNative.consumePendingShare() (Android JavascriptInterface)
      - URL query ?share_text=...&share_title=... (PWA Web Share Target / uji)
   2. Ekspor PDF Native via Android PrintManager (window.HaraNative.printNotePdf)
      dengan fallback window.print() yang menerapkan judul & kelas cetak bersih. */

import { state, save } from './store.js?v=20261216024527';
import { go } from './router.js?v=20261216024527';
import { toast } from './toast.js?v=20261216024527';
import { esc } from './dom.js?v=20261216024527';
import { t as tr } from './i18n.js?v=20261216024527';
import { makeNote } from '../notes/note-model.js?v=20261216024527';
export { dukungSimpanBerkasAndroid, simpanBerkasPerangkat } from './unduh-berkas.js?v=20261216024527';

let _terpasang = false;

/** Normalisasi payload share dari Android Intent, objek JS, atau JSON string. */
export function parseSharePayload(raw) {
  let obj = raw;
  if (typeof raw === 'string') {
    const s = raw.trim();
    if (!s) return null;
    try { obj = JSON.parse(s); } catch { obj = { title: '', text: s }; }
  }
  if (!obj || typeof obj !== 'object') return null;
  const title = String(obj.title || obj.subject || '').trim().slice(0, 180);
  const text = String(obj.text || obj.url || '').trim().slice(0, 50000);
  if (!title && !text) return null;
  return { title, text };
}

/** Buat catatan baru dari teks/tautan yang dibagikan ke Hara lalu buka di editor. */
export function buatCatatanDariShare(raw) {
  const data = parseSharePayload(raw);
  if (!data) return null;

  const baris = data.text
    ? data.text.split(/\r?\n/).map(b => b.trim()).filter(Boolean)
    : [];
  let judul = data.title;
  if (!judul && baris.length) {
    judul = baris[0].length <= 80 ? baris[0] : baris[0].slice(0, 77) + '…';
  }
  const urlRegex = /^https?:\/\/\S+$/i;
  const blocks = baris.length
    ? baris.map(b => {
        if (urlRegex.test(b)) {
          return {
            type: 'bookmark',
            content: '',
            meta: { url: b, title: data.title || b, desc: '' },
          };
        }
        return { type: 'paragraph', content: esc(b) };
      })
    : [{ type: 'paragraph', content: '' }];

  const n = makeNote({
    title: judul || tr('Dari Berbagi'),
    blocks,
  });
  state.seq++;
  state.notes.unshift(n);
  state.openId = n.id;
  save();
  try { go('editor'); } catch { /* headless / router belum dipasang */ }
  toast(tr('Disimpan dari berbagi ke catatan baru'));
  return n;
}

/** Cek apakah runtime menyediakan bridge cetak PDF native Android. */
export function dukungPdfNativeAndroid() {
  return !!(typeof window !== 'undefined' && window.HaraNative && typeof window.HaraNative.printNotePdf === 'function');
}

/**
 * Fase D: Sinkronisasi ringkas data Beranda ke Android Home Screen Widgets.
 * Mengembalikan payload yang dikirim (aman dipanggil juga di web/headless).
 */
export function sinkronWidgetAndroid(snapshot = {}) {
  const payload = {
    fokusBadge: String(snapshot.fokusBadge || '0/3').slice(0, 16),
    fokus: Array.isArray(snapshot.fokus)
      ? snapshot.fokus.slice(0, 3).map(it => it ? ({
          teks: String(it.teks || '').trim().slice(0, 72),
          selesai: !!it.selesai,
        }) : null)
      : [],
    agendaTeks: String(snapshot.agendaTeks || '').trim().slice(0, 96) || tr('Jadwal lengang hari ini'),
    sahabatNama: String(snapshot.sahabatNama || 'Hara').trim().slice(0, 32),
    ringkasFase: String(snapshot.ringkasFase || tr('Ringkasan')).trim().slice(0, 28),
    sahabatSapa: String(snapshot.sahabatSapa || '').trim().slice(0, 140),
    updatedAt: Date.now(),
  };
  try {
    if (typeof window !== 'undefined' && window.HaraNative && typeof window.HaraNative.syncHomeWidgets === 'function') {
      window.HaraNative.syncHomeWidgets(JSON.stringify(payload));
    }
  } catch {}
  return payload;
}

/** Ekspor / cetak catatan saat ini ke PDF (Android PrintManager native atau browser window.print). */
export function eksporPdfNative(judul = '') {
  const nama = String(judul || '').trim() || tr('Catatan Hara');
  if (dukungPdfNativeAndroid()) {
    try {
      const ok = window.HaraNative.printNotePdf(nama);
      if (ok !== false) return { metode: 'android-native', judul: nama };
    } catch { /* lanjut ke fallback window.print */ }
  }
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return { metode: 'tidak-tersedia', judul: nama };
  }
  const judulLama = document.title;
  document.title = nama;
  document.body.classList.add('printing-note');
  try {
    if (typeof window.print === 'function') window.print();
  } catch { /* abaikan di lingkungan tanpa print */ }
  setTimeout(() => {
    document.title = judulLama;
    document.body.classList.remove('printing-note');
  }, 150);
  return { metode: 'web-print', judul: nama };
}

/** Pasang pendengar Android Share Sheet (sekali saat startup catatan). */
export function pasangBridgeAndroid() {
  if (_terpasang || typeof window === 'undefined') return;
  _terpasang = true;

  const prosesSatu = d => {
    const p = parseSharePayload(d);
    if (p) {
      /* Saluran terpisah untuk Papan Klip. Modul papan-klip memutuskan apakah
         pengguna mengaktifkan penyimpanan share; modul catatan tetap menerima
         perilaku lama tanpa perubahan. */
      try {
        window.__haraClipboardShareQueue = window.__haraClipboardShareQueue || [];
        if (!window.__haraClipboardShareAktif) {
          window.__haraClipboardShareQueue.push(p);
          if (window.__haraClipboardShareQueue.length > 30) window.__haraClipboardShareQueue.splice(0, window.__haraClipboardShareQueue.length - 30);
        }
        window.dispatchEvent(new CustomEvent('hara:clipboard-share', { detail: p }));
      } catch { /* antrean clipboard tidak boleh menggagalkan catatan */ }
      buatCatatanDariShare(p);
    }
  };

  window.addEventListener('hara:android-share', e => {
    if (e && e.detail) prosesSatu(e.detail);
  });

  /* Kuras antrean yang mungkin sudah masuk sebelum JS selesai booting */
  if (Array.isArray(window.__haraAndroidShareQueue) && window.__haraAndroidShareQueue.length) {
    const antrean = window.__haraAndroidShareQueue.splice(0);
    antrean.forEach(prosesSatu);
  }

  /* Tarik pending share dari Android MainActivity bila ada */
  if (window.HaraNative && typeof window.HaraNative.consumePendingShare === 'function') {
    try {
      const raw = window.HaraNative.consumePendingShare();
      if (raw) prosesSatu(raw);
    } catch { /* abaikan */ }
  }

  /* Fallback PWA Web Share Target via query URL (?share_text=...&share_title=...) */
  try {
    const u = new URL(window.location.href);
    const st = u.searchParams.get('share_text') || u.searchParams.get('share_url') || '';
    const sj = u.searchParams.get('share_title') || '';
    if (st || sj) {
      prosesSatu({ title: sj, text: st });
      u.searchParams.delete('share_text');
      u.searchParams.delete('share_url');
      u.searchParams.delete('share_title');
      if (window.history && typeof window.history.replaceState === 'function') {
        window.history.replaceState(null, '', u.pathname + u.search + u.hash);
      }
    }
  } catch { /* abaikan */ }
}
