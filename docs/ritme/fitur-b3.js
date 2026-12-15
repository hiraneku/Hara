/* Ritme Harian — Logika Murni Batch 3 (0 DOM, 100% offline):
   - #11 Korelasi Lintas Modul Hara (Dompet opt-in/terkunci-aman, Tugas Catatan, Fokus)
   - #12 Ringkasan Widget Beranda Bento (+ quick measurable habit +1)
   - #13 Markdown Weekly Summary & uraiCheckInCepat (Asisten ritme_catat)
   - #14 Impor CSV Ritme (aman dari formula injection) */

import { normalisasiSyukur } from './fitur-b2.js?v=20261215143431';

function tanggalIsoDariMs(ms) {
  if (!Number.isFinite(ms)) return '';
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/* ── #11 Korelasi Lintas Modul (100% lokal) ── */
export function hitungKorelasiLintasModul(dataRitme, ctx = {}) {
  const { dompetTerkunci = false, dompetData = null, notes = [], hariIniISO, fnGeser, fnInfoMood } = ctx;
  const hasil = { dompetTerkunci, dompetBedaMood: null, tugasTinggiEnergi: null, tugasRendahEnergi: null, fokusBedaMood: null };
  if (!dataRitme?.jurnalMood || !hariIniISO || !fnGeser || !fnInfoMood) return hasil;

  // Hitung pengeluaran harian Dompet bila tidak terkunci
  const belanjaPerTgl = new Map();
  const mataUangDp = dompetData?.mataUang || 'IDR';
  const ambangBelanja = mataUangDp === 'IDR' ? 50000 : (mataUangDp === 'JPY' ? 500 : (mataUangDp === 'MYR' ? 30 : 10));
  if (!dompetTerkunci && dompetData?.transaksi) {
    for (const tx of dompetData.transaksi) {
      if (tx.tipe !== 'keluar' || !tx.tanggal) continue;
      belanjaPerTgl.set(tx.tanggal, (belanjaPerTgl.get(tx.tanggal) || 0) + (Number(tx.nominal) || 0));
    }
  }

  // Hitung tugas selesai per tanggal dari blok todo Catatan Hara
  const tugasPerTgl = new Map();
  for (const n of (notes || [])) {
    if (!n || n.deletedAt || n.archived) continue;
    for (const b of (n.blocks || [])) {
      if (b?.type === 'todo' && b.meta?.checked && b.meta?.done) {
        const tg = tanggalIsoDariMs(b.meta.done);
        if (tg) tugasPerTgl.set(tg, (tugasPerTgl.get(tg) || 0) + 1);
      }
    }
  }

  const moodBelanjaTinggi = [], moodBelanjaRendah = [];
  const tugasE45 = [], tugasE12 = [];
  const moodFokus = [], moodNoFokus = [];

  for (let i = 0; i < 30; i++) {
    const t = fnGeser(hariIniISO, -i);
    const e = dataRitme.jurnalMood[t];
    if (!e) continue;
    const skorMood = fnInfoMood(e.mood).skor;
    const en = Number(e.energi) || 3;

    if (!dompetTerkunci && dompetData) {
      const sp = belanjaPerTgl.get(t) || 0;
      if (sp >= ambangBelanja) moodBelanjaTinggi.push(skorMood);
      else moodBelanjaRendah.push(skorMood);
    }
    const tgCnt = tugasPerTgl.get(t) || 0;
    if (en >= 4) tugasE45.push(tgCnt);
    else if (en <= 2) tugasE12.push(tgCnt);

    if ((e.fokusMenit || 0) >= 25) moodFokus.push(skorMood);
    else moodNoFokus.push(skorMood);
  }

  const rata = arr => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
  const mBT = rata(moodBelanjaTinggi), mBR = rata(moodBelanjaRendah);
  if (mBT !== null && mBR !== null) hasil.dompetBedaMood = Math.round((mBT - mBR) * 10) / 10;

  const tH = rata(tugasE45), tL = rata(tugasE12);
  if (tH !== null && tL !== null) {
    hasil.tugasTinggiEnergi = Math.round(tH * 10) / 10;
    hasil.tugasRendahEnergi = Math.round(tL * 10) / 10;
  }

  const mF = rata(moodFokus), mNF = rata(moodNoFokus);
  if (mF !== null && mNF !== null) hasil.fokusBedaMood = Math.round((mF - mNF) * 10) / 10;

  return hasil;
}

/* ── #12 Ringkasan Bento Beranda ── */
export function ringkasRitmeUntukBeranda(data, terkunci, hariIniISO, fnDijadwalkan) {
  if (terkunci) return { ada: true, terkunci: true, selesai: 0, total: 0, istirahat: false, habitUkurCepat: null };
  if (!data) return { ada: false, terkunci: false };
  const aktif = (data.habits || []).filter(h => !h.arsip && (!fnDijadwalkan || fnDijadwalkan(h, hariIniISO)));
  const selesai = aktif.filter(h => (h.riwayat || []).includes(hariIniISO)).length;
  const istirahat = (data.hariIstirahat || []).includes(hariIniISO);
  const ukur = aktif.find(h => h.tipe === 'ukur');
  return {
    ada: aktif.length > 0 || Object.keys(data.jurnalMood || {}).length > 0,
    terkunci: false,
    selesai,
    total: aktif.length,
    istirahat,
    habitUkurCepat: ukur ? {
      id: ukur.id,
      nama: ukur.nama,
      progres: Number(ukur.progres?.[hariIniISO]) || 0,
      target: Number(ukur.targetUkur) || 1,
      satuan: ukur.satuan || '×',
    } : null,
  };
}

/* ── #13 Markdown Weekly Summary & uraiCheckInCepat ── */
export function eksporRingkasanMingguanMd(data, hariIniISO, fnGeser, fnInfoMood) {
  const restSet = new Set(data?.hariIstirahat || []);
  const baris = [`# Ringkasan Ritme Mingguan (${fnGeser(hariIniISO, -6)} – ${hariIniISO})`, ''];
  let jml = 0, totM = 0, totE = 0, hit = 0;
  for (let i = 6; i >= 0; i--) {
    const t = fnGeser(hariIniISO, -i);
    const e = data?.jurnalMood?.[t];
    const hCount = (data?.habits || []).filter(h => !h.arsip && (h.riwayat || []).includes(t)).length;
    hit += hCount;
    const tagRest = restSet.has(t) ? ' *(Istirahat)*' : '';
    if (e) {
      jml++;
      const m = fnInfoMood(e.mood);
      totM += m.skor;
      totE += Number(e.energi) || 3;
      baris.push(`- **${t}** · ${m.nama} (Energi ${e.energi}/5) · ${hCount} kebiasaan${tagRest}${e.catatan ? ` — ${e.catatan}` : ''}`);
      if (Array.isArray(e.syukur) && e.syukur.length) baris.push(`  - Syukur: ${e.syukur.join(' · ')}`);
    } else if (hCount > 0 || restSet.has(t)) {
      baris.push(`- **${t}** · ${hCount} kebiasaan${tagRest}`);
    }
  }
  baris.push('');
  baris.push(`**Rata-rata:** Mood ${jml ? (totM / jml).toFixed(1) : '—'}/5 · Energi ${jml ? (totE / jml).toFixed(1) : '—'}/5 · Total centang kebiasaan: ${hit}`);
  return baris.join('\n');
}

const PETA_KATA_MOOD = [
  { id: 'cerah', rx: /\b(cerah|senang|bahagia|hebat|mantap|happy|great|bright)\b/i },
  { id: 'tenang', rx: /\b(tenang|damai|santai|calm|peaceful|chill)\b/i },
  { id: 'fokus', rx: /\b(fokus|produktif|semangat|focus|productive)\b/i },
  { id: 'lelah', rx: /\b(lelah|capek|pusing|sedih|berat|tired|exhausted|stressed)\b/i },
  { id: 'biasa', rx: /\b(biasa|lumayan|netral|ok|okay|neutral)\b/i },
];

export function uraiCheckInCepat(teks, moodList = PETA_KATA_MOOD) {
  const s = String(teks || '').trim();
  if (!s) return null;
  let mood = 'biasa';
  for (const m of moodList) {
    if (m.rx.test(s)) { mood = m.id; break; }
  }
  const mEn = s.match(/\b(?:energi|energy)?\s*([1-5])\s*(?:\/\s*5)?\b/i);
  const energi = mEn ? Number(mEn[1]) : (mood === 'cerah' ? 5 : mood === 'fokus' ? 4 : mood === 'lelah' ? 2 : 3);
  const catatan = s.replace(/\s+/g, ' ').slice(0, 280);
  return { mood, energi, catatan };
}

/* ── #14 Impor CSV Ritme ── */
function pecahBarisCsv(baris) {
  const sel = [];
  let cur = '', kutip = false;
  for (let i = 0; i < baris.length; i++) {
    const ch = baris[i];
    if (ch === '"') {
      if (kutip && baris[i + 1] === '"') { cur += '"'; i++; }
      else kutip = !kutip;
    } else if (ch === ',' && !kutip) { sel.push(cur); cur = ''; }
    else cur += ch;
  }
  sel.push(cur);
  return sel;
}

const lepasFormula = s => String(s || '').replace(/^'(?=[=+\-@\t\r])/, '');

export function imporRitmeDariCsv(teksCsv) {
  const lines = String(teksCsv || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return [];
  const hasil = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = pecahBarisCsv(lines[i]);
    const tgl = lepasFormula(cols[0]).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) continue;
    const mood = lepasFormula(cols[1]).trim().toLowerCase() || 'biasa';
    const energi = Math.max(1, Math.min(5, Math.round(Number(cols[2]) || 3)));
    const tags = lepasFormula(cols[3]).split(/[;|]/).map(x => x.trim()).filter(Boolean).slice(0, 6);
    const fokusMenit = Math.max(0, Math.round(Number(cols[4]) || 0));
    const catatan = lepasFormula(cols[5]).trim().slice(0, 280);
    const syukur = normalisasiSyukur((cols[6] || '').split('|'));
    hasil.push({ tanggal: tgl, mood, energi, tags, fokusMenit, catatan, ...(syukur.length ? { syukur } : {}) });
  }
  return hasil;
}
