/* Ritme Harian — Logika Murni Batch 1 (0 DOM, 100% offline):
   - #1 Rutinitas Pagi/Siang/Malam, tipe kebiasaan cek/ukur/hindari, jadwal hari aktif, arsip
   - #2 Multi Check-in per hari (Pagi/Siang/Malam) & Kurva Ganda Mood/Energi (7/30/90 hr)
   - #3 Tag Kustom & Korelasi Tag -> Mood/Energi (Pattern Finder)
   - #4 Filter Heatmap per Kebiasaan (26/52 minggu) & Year in Pixels (12×31) */

export const SLOT_WAKTU = Object.freeze([
  { id: 'pagi',  label: 'Pagi' },
  { id: 'siang', label: 'Siang' },
  { id: 'malam', label: 'Malam' },
  { id: 'kapan', label: 'Kapan saja' },
]);

export const TIPE_HABIT = Object.freeze([
  { id: 'cek',     label: 'Centang' },
  { id: 'ukur',    label: 'Terukur' },
  { id: 'hindari', label: 'Hindari' },
]);

export const HARI_MINGGU_LIST = Object.freeze([
  { n: 1, label: 'Sen' },
  { n: 2, label: 'Sel' },
  { n: 3, label: 'Rab' },
  { n: 4, label: 'Kam' },
  { n: 5, label: 'Jum' },
  { n: 6, label: 'Sab' },
  { n: 7, label: 'Min' },
]);

const SLOT_SAH = new Set(['pagi', 'siang', 'malam', 'kapan']);
const SLOT_CHECKIN_SAH = new Set(['pagi', 'siang', 'malam']);
const TIPE_SAH = new Set(['cek', 'ukur', 'hindari']);

export function deteksiSlotSekarang(now = new Date()) {
  const jam = (now instanceof Date ? now : new Date(now)).getHours();
  if (jam >= 4 && jam < 11) return 'pagi';
  if (jam >= 11 && jam < 17) return 'siang';
  return 'malam';
}

export function hariKeIso(iso) {
  const [y, m, d] = String(iso || '').split('-').map(Number);
  if (!y || !m || !d) return 1;
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return wd === 0 ? 7 : wd; // 1=Sen .. 7=Min
}

export function habitDijadwalkanPada(habit, iso) {
  const list = Array.isArray(habit?.hariAktif) ? habit.hariAktif : [];
  if (!list.length) return true;
  return list.includes(hariKeIso(iso));
}

export function normalisasiProgresHabit(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [tgl, val] of Object.entries(raw)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) continue;
    const n = Math.max(0, Math.min(10000, Number(val) || 0));
    if (n > 0) out[tgl] = Math.round(n * 100) / 100;
  }
  return out;
}

export function normalisasiEkstraHabit(item) {
  const slot = SLOT_SAH.has(item?.slot) ? item.slot : 'kapan';
  const tipe = TIPE_SAH.has(item?.tipe) ? item.tipe : 'cek';
  const targetUkur = tipe === 'ukur' ? Math.max(1, Math.min(999, Math.round(Number(item?.targetUkur) || 1))) : 1;
  const satuan = tipe === 'ukur' ? String(item?.satuan || '').trim().slice(0, 16) : '';
  const hariAktif = Array.isArray(item?.hariAktif)
    ? [...new Set(item.hariAktif.map(Number).filter(n => n >= 1 && n <= 7))].sort((a, b) => a - b)
    : [];
  const progres = normalisasiProgresHabit(item?.progres);
  const arsip = item?.arsip === true;
  return { slot, tipe, targetUkur, satuan, hariAktif, progres, arsip };
}

export function normalisasiCheckins(list, fallbackMoodObj, petaMood) {
  const out = [];
  if (Array.isArray(list)) {
    for (const c of list.slice(-6)) {
      if (!c || typeof c !== 'object') continue;
      const mood = petaMood.has(c.mood) ? c.mood : 'biasa';
      const energi = Math.min(5, Math.max(1, Math.round(Number(c.energi) || petaMood.get(mood).skor)));
      const slot = SLOT_CHECKIN_SAH.has(c.slot) ? c.slot : 'malam';
      out.push({
        id: String(c.id || `ci-${slot}`).slice(0, 48),
        slot,
        mood,
        energi,
        catatan: String(c.catatan || '').trim().slice(0, 280),
        tags: [...new Set((Array.isArray(c.tags) ? c.tags : []).map(x => String(x || '').trim().slice(0, 24)).filter(Boolean))].slice(0, 8),
        waktu: Number.isFinite(c.waktu) ? c.waktu : Date.now(),
      });
    }
  }
  if (!out.length && fallbackMoodObj) {
    out.push({
      id: `ci-${fallbackMoodObj.slot || 'malam'}`,
      slot: SLOT_CHECKIN_SAH.has(fallbackMoodObj.slot) ? fallbackMoodObj.slot : deteksiSlotSekarang(fallbackMoodObj.waktu),
      mood: fallbackMoodObj.mood,
      energi: fallbackMoodObj.energi,
      catatan: fallbackMoodObj.catatan || '',
      tags: [...(fallbackMoodObj.tags || [])],
      waktu: fallbackMoodObj.waktu || Date.now(),
    });
  }
  return out;
}

export function normalisasiTagKustom(list, bawaan = []) {
  const dasar = new Set(bawaan.map(t => t.toLowerCase()));
  const out = [];
  const sudah = new Set();
  for (const r of Array.isArray(list) ? list : []) {
    const bersih = String(r || '').trim().slice(0, 24);
    const key = bersih.toLowerCase();
    if (!bersih || dasar.has(key) || sudah.has(key)) continue;
    sudah.add(key);
    out.push(bersih);
    if (out.length >= 24) break;
  }
  return out;
}

/* ── #2 Kurva Ganda Mood & Energi (7 / 30 / 90 hari) ── */
export function seriKurvaMoodEnergi(data, hariIniISO, jumlahHari, fnGeser, fnInfoMood) {
  const n = jumlahHari === 90 ? 90 : (jumlahHari === 30 ? 30 : 7);
  const hasil = [];
  for (let i = n - 1; i >= 0; i--) {
    const tanggal = fnGeser(hariIniISO, -i);
    const e = data?.jurnalMood?.[tanggal] || null;
    hasil.push({
      tanggal,
      label: tanggal.slice(5),
      moodSkor: e ? fnInfoMood(e.mood).skor : null,
      energi: e ? (e.energi || fnInfoMood(e.mood).skor) : null,
      moodId: e?.mood || null,
      jumlahCheckin: e?.checkins?.length || (e ? 1 : 0),
    });
  }
  return hasil;
}

/* ── #3 Pattern Finder: Korelasi Tag -> Mood & Energi ── */
export function hitungKorelasiTag(data, fnInfoMood, hariIniISO, fnGeser, rentangHari = 90) {
  const entriList = [];
  for (let i = 0; i < rentangHari; i++) {
    const t = fnGeser(hariIniISO, -i);
    const e = data?.jurnalMood?.[t];
    if (e) entriList.push(e);
  }
  if (entriList.length < 3) return [];
  const semuaTag = new Set();
  for (const e of entriList) {
    for (const tg of e.tags || []) semuaTag.add(tg);
  }
  const hasil = [];
  const avg = (arr, fn) => arr.reduce((a, x) => a + fn(x), 0) / arr.length;
  for (const tag of semuaTag) {
    const dengan = entriList.filter(e => (e.tags || []).includes(tag));
    const tanpa = entriList.filter(e => !(e.tags || []).includes(tag));
    if (dengan.length < 2 || tanpa.length < 1) continue;
    const dMood = Math.round((avg(dengan, e => fnInfoMood(e.mood).skor) - avg(tanpa, e => fnInfoMood(e.mood).skor)) * 10) / 10;
    const dEnergi = Math.round((avg(dengan, e => e.energi || 3) - avg(tanpa, e => e.energi || 3)) * 10) / 10;
    hasil.push({
      tag,
      jumlah: dengan.length,
      deltaMood: dMood,
      deltaEnergi: dEnergi,
      dampakSkor: Math.round((dMood + dEnergi) * 5) / 10,
    });
  }
  return hasil.sort((a, b) => Math.abs(b.dampakSkor) - Math.abs(a.dampakSkor));
}

/* ── #4 Year in Pixels (12 bulan × 31 hari) ── */
export function bangunYearInPixels(data, tahun) {
  const y = Math.floor(Number(tahun)) || new Date().getFullYear();
  const bulan = [];
  for (let m = 1; m <= 12; m++) {
    const maksHari = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const sel = [];
    for (let d = 1; d <= 31; d++) {
      if (d > maksHari) { sel.push({ ada: false, tanggal: '' }); continue; }
      const tanggal = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const e = data?.jurnalMood?.[tanggal] || null;
      const istirahat = (data?.hariIstirahat || []).includes(tanggal);
      sel.push({ ada: true, tanggal, hari: d, mood: e?.mood || null, energi: e?.energi || 0, istirahat });
    }
    bulan.push({ bulan: m, sel });
  }
  return { tahun: y, bulan };
}
