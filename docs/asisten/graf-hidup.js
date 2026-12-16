/* Cross-Module Life Graph (#5 AI Maou Genius v4 — 100% lokal & patuh AES-GCM).
   Menghubungkan secara deterministik:
   - Deadline Kalender & tugas tertunda (pakai kejadianAcaraPadaTanggal resmi)
   - Anggaran & langganan dekat jatuh tempo di Dompet (keluar vs anggaranTotal resmi)
   - Tren mood & kebiasaan di Ritme Harian (jurnalMood resmi)
   - Catatan terbaru / proyek aktif (tidak termasuk catatan terkunci, arsip, & sampah) */

import { state } from '../core/store.js?v=20261216003849';
import { terlihat } from '../notes/kunci.js?v=20261216003849';
import { acaraPadaTanggal } from '../notes/kalender-acara-murni.js?v=20261216003849';
import { apakahDompetTerkunci, muatDompet } from '../dompet/simpan.js?v=20261216003849';
import { hitungRingkasanBulan, daftarLanggananMendatang, tanggalHariIniISO as isoDompet } from '../dompet/logika.js?v=20261216003849';
import { apakahRitmeTerkunci, muatRitme } from '../ritme/simpan.js?v=20261216003849';
import { hitungWawasanRitme, tanggalHariIniISO as isoRitme } from '../ritme/logika.js?v=20261216003849';

function isoHariIni(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function isoBesok(d = new Date()) {
  const b = new Date(d.getTime() + 86400000);
  return isoHariIni(b);
}

/**
 * Bangun snapshot Graf Hidup lintas modul yang aman & hemat token.
 * Tidak pernah membocorkan isi catatan/dompet/ritme yang sedang terkunci AES-GCM.
 */
export function bangunGrafHidup(sekarang = new Date()) {
  const hariIni = isoHariIni(sekarang);
  const besok = isoBesok(sekarang);
  const wawasan = [];
  const node = { catatanTerbaru: 0, agendaBesok: 0, dompetTerkunci: false, ritmeTerkunci: false };

  // 1. Catatan & agenda terbuka
  const catatanAman = (state.notes || []).filter(n => n && !n.deletedAt && !n.archived && !n.locked && (() => {
    try { return !!terlihat(n); } catch { return true; }
  })());
  node.catatanTerbaru = catatanAman.length;

  let acaraBesok = [];
  try {
    acaraBesok = (state.acaraKalender || []).filter(a => {
      if (!a) return false;
      if (a.tanggal === besok) return true; // dukungan defensif data lama/mock sederhana
      return acaraPadaTanggal(a, besok);
    });
  } catch {
    acaraBesok = [];
  }
  node.agendaBesok = acaraBesok.length;
  if (acaraBesok.length >= 2) {
    wawasan.push(`Besok (${besok}) ada ${acaraBesok.length} agenda di Kalender — pertimbangkan sisihkan blok fokus.`);
  }

  // 2. Dompet (hanya jika TIDAK terkunci AES-GCM)
  let dompetStres = false;
  try {
    if (apakahDompetTerkunci()) {
      node.dompetTerkunci = true;
    } else {
      const dm = muatDompet();
      if (dm && (dm.transaksi?.length || dm.langganan?.length)) {
        const isoD = isoDompet(sekarang);
        const rBulan = hitungRingkasanBulan(dm, isoD.slice(0, 7));
        const batasTotal = Number(dm.anggaranTotal) || 0;
        const keluarBulan = Number(rBulan?.keluar) || 0;
        if (batasTotal > 0 && keluarBulan > batasTotal) {
          dompetStres = true;
          wawasan.push('Pengeluaran bulan ini sudah melewati batas anggaran di Dompet — tahan belanja non-esensial dulu.');
        }
        const jatuh = daftarLanggananMendatang(dm.langganan || [], isoD, 3);
        if (jatuh.length) {
          const daftarNama = jatuh.slice(0, 2).map(x => x.nama).join(', ');
          wawasan.push(`${jatuh.length} langganan akan jatuh tempo <= 3 hari (${daftarNama}).`);
        }
      }
    }
  } catch { /* modul belum siap */ }

  // 3. Ritme Harian (hanya jika TIDAK terkunci AES-GCM)
  let moodRendah = false;
  try {
    if (apakahRitmeTerkunci()) {
      node.ritmeTerkunci = true;
    } else {
      const rm = muatRitme();
      if (rm && rm.jurnalMood && Object.keys(rm.jurnalMood).length) {
        const w = hitungWawasanRitme(rm, isoRitme(sekarang), 7);
        const skor = Number(w?.rataMood || 0);
        if (skor > 0 && skor <= 2.4) {
          moodRendah = true;
          wawasan.push(`Rata-rata mood 7 hari di Ritme cenderung rendah (${skor.toFixed(1)}/5).`);
        }
      }
    }
  } catch { /* modul belum siap */ }

  // 4. Korelasi silang tenang (Cross-module insight)
  if (moodRendah && acaraBesok.length >= 2) {
    wawasan.push('Sinyal silang: mood sedang turun sementara agenda besok padat — sarankan ritme ringan & istirahat cukup.');
  }
  if (moodRendah && dompetStres) {
    wawasan.push('Sinyal silang: tekanan anggaran bersamaan dengan mood rendah — prioritaskan 1 langkah kecil yang mudah dikendalikan.');
  }

  return {
    tanggal: hariIni,
    node,
    wawasan: wawasan.slice(0, 5),
  };
}

export function formatGrafHidupUntukPrompt(graf = null) {
  const g = graf || bangunGrafHidup();
  if (!g?.wawasan?.length) return '';
  return '[WAWASAN LINTAS MODUL]:\n' + g.wawasan.map(w => `- ${w}`).join('\n');
}
