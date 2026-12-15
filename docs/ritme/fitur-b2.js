/* Ritme Harian — Logika Murni Batch 2 (0 DOM, 100% offline):
   - #6 Prompt Refleksi kontekstual & Jurnal Syukur 3 baris
   - #7 Deteksi Mode Lembut & Saran Target Adaptif (3–4 minggu)
   - #8 Pencarian/Filter Riwayat & On This Day (-7 / -30 / -365 hari)
   - #9 Ritual Pernapasan (Box 4-4-4-4 / 4-7-8)
   - #10 Milestones Lembut & Weekly Review (minggu ini vs lalu) */

export const PROMPT_REFLEKSI = Object.freeze({
  pagi: [
    'Satu niat kecil yang ingin kamu jaga hari ini?',
    'Apa hal sederhana yang membuat pagimu terasa ringan?',
  ],
  siang: [
    'Hal apa yang paling butuh perhatianmu sore ini?',
    'Sudahkah kamu memberi jeda singkat untuk dirimu?',
  ],
  malam: [
    'Satu hal kecil yang berjalan baik hari ini?',
    'Apa yang ingin kamu lepaskan sebelum beristirahat?',
  ],
  lelah: [
    'Apa yang bisa ditunda tanpa rasa bersalah hari ini?',
    'Hal paling lembut apa yang bisa kamu lakukan untuk dirimu sekarang?',
  ],
  cerah: [
    'Apa yang membuat hatimu terasa hangat hari ini?',
  ],
});

export const MODE_NAPAS = Object.freeze({
  box: {
    id: 'box',
    nama: 'Box Breathing (4-4-4-4)',
    fase: [
      { label: 'Tarik napas', detik: 4, skala: 1.28 },
      { label: 'Tahan', detik: 4, skala: 1.28 },
      { label: 'Embuskan', detik: 4, skala: 0.85 },
      { label: 'Jeda', detik: 4, skala: 0.85 },
    ],
  },
  relax: {
    id: 'relax',
    nama: 'Tenang 4-7-8',
    fase: [
      { label: 'Tarik napas', detik: 4, skala: 1.28 },
      { label: 'Tahan', detik: 7, skala: 1.28 },
      { label: 'Embuskan perlahan', detik: 8, skala: 0.85 },
    ],
  },
});

export function pilihPromptRefleksi(mood = '', slot = 'malam') {
  if (mood === 'lelah') return PROMPT_REFLEKSI.lelah[0];
  if (mood === 'cerah') return PROMPT_REFLEKSI.cerah[0];
  const list = PROMPT_REFLEKSI[slot] || PROMPT_REFLEKSI.malam;
  return list[0];
}

export function normalisasiSyukur(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.slice(0, 3).map(x => String(x || '').trim().slice(0, 140)).filter(Boolean);
}

/* ── #7 Mode Lembut & Target Adaptif ── */
export function deteksiModeLembut(data, hariIniISO, fnGeser) {
  let berat = 0;
  for (let i = 0; i < 4; i++) {
    const t = fnGeser(hariIniISO, -i);
    const e = data?.jurnalMood?.[t];
    if (e && (e.mood === 'lelah' || (e.energi || 3) <= 2)) berat++;
  }
  return { aktif: berat >= 3, jumlahHariBerat: berat };
}

export function saranAdaptifHabit(data, hariIniISO, fnGeser) {
  const saran = [];
  for (const h of (data?.habits || []).filter(x => !x.arsip)) {
    const set = new Set(h.riwayat || []);
    let hit21 = 0, hit28 = 0;
    for (let i = 0; i < 28; i++) {
      if (set.has(fnGeser(hariIniISO, -i))) {
        hit28++;
        if (i < 21) hit21++;
      }
    }
    const target = Math.min(7, Math.max(1, Number(h.targetMingguan) || 7));
    const expected21 = target * 3;
    const expected28 = target * 4;
    if (h.riwayat.length >= 3 && target > 2 && hit21 / expected21 < 0.3) {
      saran.push({ id: h.id, nama: h.nama, arah: 'turun', targetLama: target, targetBaru: Math.max(1, target - 1) });
    } else if (target < 7 && hit28 / expected28 >= 0.95) {
      saran.push({ id: h.id, nama: h.nama, arah: 'naik', targetLama: target, targetBaru: Math.min(7, target + 1) });
    }
  }
  return saran;
}

/* ── #8 Pencarian/Filter Riwayat & On This Day ── */
export function saringRiwayatRitme(data, filter = {}) {
  const q = String(filter.cari || '').trim().toLowerCase();
  const mood = filter.mood && filter.mood !== 'semua' ? filter.mood : '';
  const tag = filter.tag && filter.tag !== 'semua' ? filter.tag : '';
  const minEn = Number(filter.minEnergi) || 0;
  return Object.keys(data?.jurnalMood || {})
    .sort()
    .reverse()
    .filter(k => {
      const e = data.jurnalMood[k];
      if (!e) return false;
      if (mood && e.mood !== mood) return false;
      if (minEn > 0 && (e.energi || 0) < minEn) return false;
      if (tag && !(e.tags || []).includes(tag)) return false;
      if (q) {
        const hay = `${e.catatan || ''} ${(e.syukur || []).join(' ')} ${(e.tags || []).join(' ')} ${k}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
}

export function ambilOnThisDay(data, hariIniISO, fnGeser) {
  const hasil = [];
  for (const [delta, label] of [[-7, '7 hari lalu'], [-30, '30 hari lalu'], [-365, '1 tahun lalu']]) {
    const t = fnGeser(hariIniISO, delta);
    if (data?.jurnalMood?.[t]) hasil.push({ label, tanggal: t, entri: data.jurnalMood[t] });
  }
  return hasil;
}

/* ── #10 Milestones Lembut & Weekly Review ── */
export function hitungMilestonesRitme(data) {
  const entriList = Object.values(data?.jurnalMood || {});
  const totalCheckIn = entriList.length;
  const totalSyukur = entriList.filter(e => Array.isArray(e.syukur) && e.syukur.length > 0).length;
  const totalSelesaiHabit = (data?.habits || []).reduce((acc, h) => acc + (h.riwayat?.length || 0), 0);
  const daftar = [
    { id: 'ci-1', label: 'Sapaan Pertama', capai: totalCheckIn >= 1, target: '1 check-in' },
    { id: 'ci-7', label: '7 Hari Menyapa Diri', capai: totalCheckIn >= 7, target: '7 check-in' },
    { id: 'ci-30', label: '30 Hari Refleksi', capai: totalCheckIn >= 30, target: '30 check-in' },
    { id: 'syukur-3', label: '3 Hari Syukur', capai: totalSyukur >= 3, target: '3 jurnal syukur' },
    { id: 'hab-25', label: '25 Langkah Kecil', capai: totalSelesaiHabit >= 25, target: '25 centang' },
  ];
  return daftar;
}

export function hitungWeeklyReview(data, hariIniISO, fnGeser, fnInfoMood) {
  const restSet = new Set(data?.hariIstirahat || []);
  const hitungBlok = offsetAwal => {
    let jmlMood = 0, totMood = 0, totEnergi = 0, rest = 0, habitHit = 0;
    for (let i = 0; i < 7; i++) {
      const t = fnGeser(hariIniISO, -(offsetAwal + i));
      if (restSet.has(t)) rest++;
      const e = data?.jurnalMood?.[t];
      if (e) { jmlMood++; totMood += fnInfoMood(e.mood).skor; totEnergi += (e.energi || 3); }
      for (const h of (data?.habits || []).filter(x => !x.arsip)) {
        if ((h.riwayat || []).includes(t)) habitHit++;
      }
    }
    return {
      jmlMood,
      rataMood: jmlMood ? Math.round((totMood / jmlMood) * 10) / 10 : 0,
      rataEnergi: jmlMood ? Math.round((totEnergi / jmlMood) * 10) / 10 : 0,
      rest,
      habitHit,
    };
  };
  const ini = hitungBlok(0);
  const lalu = hitungBlok(7);
  return {
    ini,
    lalu,
    deltaMood: (ini.jmlMood && lalu.jmlMood) ? Math.round((ini.rataMood - lalu.rataMood) * 10) / 10 : null,
    deltaEnergi: (ini.jmlMood && lalu.jmlMood) ? Math.round((ini.rataEnergi - lalu.rataEnergi) * 10) / 10 : null,
    deltaHabit: ini.habitHit - lalu.habitHit,
  };
}
