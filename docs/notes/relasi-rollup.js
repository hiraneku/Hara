/* C3.16 · Linked Properties & Rollup (100% Offline, Hormati Privasi Catatan Terkunci):
   - Mengenali properti relasi (`relasi`, `proyek`, `induk`, `related`, `parent`) berisi
     `[[Judul]]` atau daftar judul/alias dipisah koma.
   - Menghitung otomatis daftar catatan terkait/anak, Rollup Progres Tugas (% selesai
     dari catatan ini + seluruh catatan terkait), & Rollup Numerik (penjumlahan otomatis
     properti angka seperti biaya/anggaran/jam/nilai dari seluruh catatan terkait). */

import { terlihat } from './kunci.js?v=20261213142006';
import { parseAngkaPintar, formatHasilCalc } from './editor/blok-calc.js?v=20261213142006';

export const KUNCI_RELASI = Object.freeze(['relasi', 'proyek', 'induk', 'related', 'parent']);

function judulNorm(s) {
  return String(s || '').replace(/^\[\[|\]\]$/g, '').split('|')[0].split('#')[0].trim().toLowerCase();
}

function aliasDariNote(n) {
  const out = [];
  for (const p of (n?.props || [])) {
    const k = String(p?.k || '').trim().toLowerCase();
    if (k !== 'alias' && k !== 'aliases' && k !== 'nama lain') continue;
    for (const part of String(p.v || '').split(/[,;|]/)) {
      const v = part.trim().toLowerCase();
      if (v.length >= 2) out.push(v);
    }
  }
  return out;
}

/** Ekstrak daftar nama target relasi dari properti `relasi`/`proyek`/`induk` sebuah catatan. */
export function ekstrakTargetRelasi(note) {
  if (!note || !Array.isArray(note.props)) return [];
  const out = [];
  const lihat = new Set();
  for (const p of note.props) {
    if (!p || !p.k || !p.v) continue;
    const k = String(p.k).trim().toLowerCase();
    if (!KUNCI_RELASI.includes(k)) continue;
    for (const part of String(p.v).split(/[,;]/)) {
      const bersih = judulNorm(part);
      if (bersih && !lihat.has(bersih)) {
        lihat.add(bersih);
        out.push(bersih);
      }
    }
  }
  return out;
}

function hitungTodoNote(n) {
  let total = 0, selesai = 0;
  for (const b of (n?.blocks || [])) {
    if (b && b.type === 'todo') {
      total++;
      if (b.meta?.checked) selesai++;
    }
  }
  return { total, selesai };
}

/**
 * Hitung Relasi & Rollup untuk sebuah catatan terhadap seluruh vault.
 * Mengembalikan:
 * {
 *   terkait: [{ id, judul, arah, selesai, total }],
 *   tugas: { total, selesai, persen },
 *   numerik: [{ kunci, total, hitung, uang, tampilan }],
 *   punyaRelasi: boolean
 * }
 */
export function hitungRollupCatatan(note, semuaNotes) {
  const kosong = {
    terkait: [],
    tugas: { total: 0, selesai: 0, persen: 0 },
    numerik: [],
    punyaRelasi: false,
  };
  if (!note) return kosong;

  const terbuka = (Array.isArray(semuaNotes) ? semuaNotes : []).filter(x => x && !x.deletedAt && terlihat(x));

  /* Peta judul & alias -> catatan */
  const byIstilah = new Map();
  for (const x of terbuka) {
    const j = judulNorm(x.title);
    if (j && !byIstilah.has(j)) byIstilah.set(j, x);
    for (const al of aliasDariNote(x)) {
      if (!byIstilah.has(al)) byIstilah.set(al, x);
    }
  }

  const istilahSendiri = new Set([judulNorm(note.title), ...aliasDariNote(note)].filter(Boolean));
  const terkaitMap = new Map();

  /* 1. Relasi keluar: properti relasi/proyek/induk catatan ini menunjuk ke catatan lain */
  for (const targetNama of ekstrakTargetRelasi(note)) {
    const t = byIstilah.get(targetNama);
    if (t && t.id !== note.id && !terkaitMap.has(t.id)) {
      terkaitMap.set(t.id, { note: t, arah: 'keluar' });
    }
  }

  /* 2. Relasi masuk (anak): catatan lain yang properti relasi/proyek/induk-nya menunjuk ke catatan ini */
  if (istilahSendiri.size) {
    for (const x of terbuka) {
      if (x.id === note.id || terkaitMap.has(x.id)) continue;
      const targets = ekstrakTargetRelasi(x);
      if (targets.some(t => istilahSendiri.has(t))) {
        terkaitMap.set(x.id, { note: x, arah: 'anak' });
      }
    }
  }

  const terkaitList = [...terkaitMap.values()];
  if (!terkaitList.length) return kosong;

  /* Rollup Tugas: gabungan to-do catatan ini + semua catatan terkait */
  const sendiri = hitungTodoNote(note);
  let totalTugas = sendiri.total;
  let selesaiTugas = sendiri.selesai;

  const terkait = [];
  const aggNum = new Map();

  for (const { note: x, arah } of terkaitList) {
    const td = hitungTodoNote(x);
    totalTugas += td.total;
    selesaiTugas += td.selesai;
    terkait.push({
      id: x.id,
      judul: String(x.title || '').trim() || '(tanpa judul)',
      arah,
      total: td.total,
      selesai: td.selesai,
    });

    /* Rollup Properti Numerik dari catatan anak/terkait */
    for (const p of (x.props || [])) {
      if (!p || !p.k || !p.v) continue;
      const k = String(p.k).trim().toLowerCase();
      if (KUNCI_RELASI.includes(k) || k === 'tanggal' || k === 'tenggat' || k === 'alias') continue;
      const mentah = String(p.v).trim();
      const uang = /^(rp\.?|idr)\s*/i.test(mentah) || /\d+(rb|jt|ribu|juta)\b/i.test(mentah);
      const bersih = mentah.replace(/^(rp\.?|idr)\s*/i, '').trim();
      const v = parseAngkaPintar(bersih);
      if (!Number.isFinite(v)) continue;
      const cur = aggNum.get(k) || { kunci: k, total: 0, hitung: 0, uang: false };
      cur.total += v;
      cur.hitung++;
      if (uang) cur.uang = true;
      aggNum.set(k, cur);
    }
  }

  const persen = totalTugas > 0 ? Math.round((selesaiTugas / totalTugas) * 100) : 0;
  const numerik = [...aggNum.values()].map(a => ({
    ...a,
    tampilan: formatHasilCalc(a.total, { unit: a.uang ? 'Rp' : '', uang: a.uang }),
  }));

  return {
    terkait,
    tugas: { total: totalTugas, selesai: selesaiTugas, persen },
    numerik,
    punyaRelasi: true,
  };
}
