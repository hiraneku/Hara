/* Kalender terbuka .ics (RFC 5545) — K8.

   Ekspor: setiap to-do yang belum selesai dan punya tenggat menjadi VEVENT.
   - tanpa jam  → acara seharian (VALUE=DATE);
   - dengan jam → acara 1 jam, waktu lokal mengambang (tanpa zona);
   - berulang   → RRULE (harian / mingguan / bulanan).
   Impor: membaca VEVENT, lalu tiap acara jadi satu to-do di catatan baru
   dengan tanggal dalam bentuk yyyy-mm-dd (dikenali mekanik tenggat Hara).
   Aturan berulang pada impor tidak diterjemahkan; hanya kejadian pertama.

   Murni: tidak menyentuh state. Penyimpanan ada di tugas.js. */

import { tenggatTodo } from './pengingat.js?v=20261215143431';
import { normalisasiAcara, timestampDariDinding } from './kalender-acara-murni.js?v=20261215143431';

const pad = n => String(n).padStart(2, '0');
const tglIso = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
const jamIso = d => `${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
const utcStamp = ms => {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
};

/* Escape nilai teks sesuai RFC 5545 §3.3.11. */
export const escIcs = s => String(s)
  .replace(/\\/g, '\\\\')
  .replace(/;/g, '\\;')
  .replace(/,/g, '\\,')
  .replace(/\r?\n/g, '\\n');

/* Pembukaan lipatan: baris > 75 karakter dipotong dan dilanjutkan dengan spasi. */
export const lipatBaris = baris => {
  if (baris.length <= 75) return baris;
  const potong = [];
  let sisa = baris;
  potong.push(sisa.slice(0, 75)); sisa = sisa.slice(75);
  while (sisa.length) { potong.push(' ' + sisa.slice(0, 74)); sisa = sisa.slice(74); }
  return potong.join('\r\n');
};

const RRULE_HARI = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const aturanKeRrule = a => {
  if (!a) return null;
  if (a.jenis === 'harian') return 'FREQ=DAILY';
  if (a.jenis === 'mingguan') return `FREQ=WEEKLY;BYDAY=${RRULE_HARI[a.hari]}`;
  if (a.jenis === 'bulanan') return `FREQ=MONTHLY;BYMONTHDAY=${a.tgl}`;
  return null;
};

/* Prioritas Hara (! / !! / !!!) → PRIORITY iCalendar (1 = tertinggi). */
const PRIORITAS_ICS = { 3: 1, 2: 5, 1: 9 };

/* Membangun seluruh berkas .ics dari daftar catatan. Mengembalikan string. */
export function bangunIcs(notes, sekarang = Date.now()) {
  const stamp = utcStamp(sekarang);
  const baris = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hara//Tugas//ID', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  (notes || []).forEach(n => {
    if (n.archived || n.deletedAt) return;
    tenggatTodo(n).forEach(x => {
      const mulai = new Date(x.waktu);
      const [jam, menit] = x.jam ? x.jam.split(':').map(Number) : [null, null];
      if (jam !== null) mulai.setHours(jam, menit, 0, 0);
      const ringkas = (x.sisa || polosTeks(x.blok.content) || 'To-do').trim();
      const rrule = aturanKeRrule(x.aturan);
      baris.push('BEGIN:VEVENT');
      baris.push(`UID:hara-${n.id}-${x.bid}@hara.local`);
      baris.push(`DTSTAMP:${stamp}`);
      if (jam === null) {
        const akhir = new Date(x.waktu); akhir.setDate(akhir.getDate() + 1);
        baris.push(`DTSTART;VALUE=DATE:${tglIso(mulai)}`);
        baris.push(`DTEND;VALUE=DATE:${tglIso(akhir)}`);
      } else {
        const akhir = new Date(mulai.getTime() + 3600000);
        baris.push(`DTSTART:${tglIso(mulai)}T${jamIso(mulai)}`);
        baris.push(`DTEND:${tglIso(akhir)}T${jamIso(akhir)}`);
      }
      if (rrule) baris.push(`RRULE:${rrule}`);
      baris.push(lipatBaris(`SUMMARY:${escIcs(ringkas)}`));
      baris.push(lipatBaris(`DESCRIPTION:${escIcs('Dari catatan: ' + (n.title || 'Tanpa judul'))}`));
      if (x.prioritas) baris.push(`PRIORITY:${PRIORITAS_ICS[x.prioritas]}`);
      baris.push('END:VEVENT');
    });
  });
  baris.push('END:VCALENDAR');
  return baris.join('\r\n') + '\r\n';
}

const polosTeks = html => String(html || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

/* Membaca .ics → daftar acara { judul, tgl (Date lokal awal hari), jam|null }.
   Toleran: acara tanpa DTSTART dilewati; pelipatan baris dibuka. */
export function uraiIcs(teks) {
  const sorot = String(teks || '').replace(/\r?\n[ \t]/g, '');
  const acara = [];
  let ev = null;
  for (const raw of sorot.split(/\r?\n/)) {
    const l = raw.trim();
    if (l === 'BEGIN:VEVENT') { ev = {}; continue; }
    if (l === 'END:VEVENT') { if (ev && ev.tgl) acara.push(ev); ev = null; continue; }
    if (!ev) continue;
    const titik = l.indexOf(':');
    if (titik < 0) continue;
    const nama = l.slice(0, titik).split(';')[0].toUpperCase();
    const nilai = l.slice(titik + 1);
    if (nama === 'SUMMARY') ev.judul = nilai.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();
    else if (nama === 'DTSTART') {
      const m = nilai.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?)?/);
      if (m) {
        ev.tgl = new Date(+m[1], +m[2] - 1, +m[3]).getTime();
        ev.jam = m[4] ? `${m[4]}:${m[5]}` : null;
      }
    }
  }
  return acara.map(a => ({ judul: a.judul || 'Acara', tgl: a.tgl, jam: a.jam || null }));
}

/* Satu baris to-do Hara dari acara impor, dengan tanggal yang dikenali. */
export const barisTodoDariAcara = a => {
  const d = new Date(a.tgl);
  const tgl = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const judul = String(a.judul).replace(/\s+/g, ' ').trim();
  return a.jam ? `${tgl} jam ${a.jam} ${judul}` : `${tgl} ${judul}`;
};

/* ═══════════════════════════════════════════════════════════════════════════
   KALENDER TAHAP 6 — IMPOR .ICS CERDAS (RRULE, TZID, PRATINJAU, ANTI-DUPLIKAT)
   & EKSPOR SELEKTIF PER LAPISAN / KATEGORI / RENTANG TANGGAL
   ═══════════════════════════════════════════════════════════════════════════ */

const unescIcs = s => String(s || '')
  .replace(/\\n/gi, '\n')
  .replace(/\\([,;\\])/g, '$1')
  .trim();

const HARI_RRULE_KE_NUM = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };

function geserIsoHari(iso, delta) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

function uraiWaktuIcs(paramsRaw, nilaiRaw, zonaBawaan = 'UTC') {
  const nilai = String(nilaiRaw || '').trim();
  const params = String(paramsRaw || '');
  const mTz = params.match(/(?:^|;)TZID=([^;]+)/i);
  const tzid = mTz ? mTz[1].replace(/^"|"$/g, '').trim() : '';
  const isDateOnly = /VALUE=DATE\b/i.test(params) || /^\d{8}$/.test(nilai);

  if (isDateOnly) {
    const m = nilai.match(/^(\d{4})(\d{2})(\d{2})/);
    if (!m) return null;
    return { sepanjangHari: true, iso: `${m[1]}-${m[2]}-${m[3]}`, zona: tzid || zonaBawaan };
  }

  const m = nilai.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/i);
  if (!m) return null;
  const iso = `${m[1]}-${m[2]}-${m[3]}`;
  const jam = `${m[4]}:${m[5]}`;
  const isUtc = !!m[7];
  if (isUtc) {
    const ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
    return { sepanjangHari: false, ms, iso, jam, zona: zonaBawaan || 'UTC' };
  }
  const zona = tzid || zonaBawaan || 'UTC';
  const ms = timestampDariDinding(iso, jam, zona)
    ?? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)).getTime();
  return { sepanjangHari: false, ms, iso, jam, zona };
}

function uraiRruleIcs(raw, exdates = []) {
  if (!raw) return { pengulangan: null, peringatan: null };
  const bagian = {};
  for (const seg of String(raw).split(';')) {
    const eq = seg.indexOf('=');
    if (eq > 0) bagian[seg.slice(0, eq).trim().toUpperCase()] = seg.slice(eq + 1).trim().toUpperCase();
  }
  const freqMap = { DAILY: 'harian', WEEKLY: 'mingguan', MONTHLY: 'bulanan' };
  const frekuensi = freqMap[bagian.FREQ];
  if (!frekuensi) {
    return { pengulangan: null, peringatan: `Aturan pengulangan ${bagian.FREQ || 'tidak dikenal'} belum didukung` };
  }
  const interval = Math.min(30, Math.max(1, parseInt(bagian.INTERVAL || '1', 10) || 1));
  const hari = bagian.BYDAY
    ? bagian.BYDAY.split(',').map(s => HARI_RRULE_KE_NUM[s.replace(/^[+-]?\d+/, '')]).filter(n => n !== undefined)
    : [];
  let sampai = null;
  if (bagian.UNTIL) {
    const mu = bagian.UNTIL.match(/^(\d{4})(\d{2})(\d{2})/);
    if (mu) sampai = `${mu[1]}-${mu[2]}-${mu[3]}`;
  }
  return {
    pengulangan: { frekuensi, interval, hari, sampai, kecuali: exdates, perubahan: [] },
    peringatan: null,
  };
}

function prioritasDariIcs(raw) {
  const n = parseInt(String(raw || ''), 10);
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (n <= 3) return 3;
  if (n <= 6) return 2;
  return 1;
}

/**
 * Pengurai .ics penuh untuk Tahap 6:
 * mendukung acara sepanjang hari (termasuk multi-hari), TZID & UTC, RRULE, EXDATE,
 * UID, CATEGORIES (tag), PRIORITY, dan melaporkan entri tak didukung secara eksplisit.
 */
export function uraiIcsLanjut(teks, { zonaBawaan = 'UTC', kategori = 'other', sumberIcs = 'impor' } = {}) {
  const sorot = String(teks || '').replace(/\r?\n[ \t]/g, '');
  const acara = [];
  const takDidukung = [];
  let namaKalender = '';
  let ev = null;

  for (const raw of sorot.split(/\r?\n/)) {
    const l = raw.trim();
    if (!l) continue;
    if (!ev && /^X-WR-CALNAME:/i.test(l)) {
      namaKalender = unescIcs(l.slice(l.indexOf(':') + 1)).slice(0, 80);
      continue;
    }
    if (l === 'BEGIN:VEVENT') { ev = { exdates: [], tag: [] }; continue; }
    if (l === 'END:VEVENT') {
      if (ev) {
        if (!ev.dtstart) {
          takDidukung.push({ judul: ev.judul || '(Tanpa judul)', alasan: 'Tidak memiliki waktu mulai (DTSTART)' });
        } else {
          const { pengulangan, peringatan } = uraiRruleIcs(ev.rrule, ev.exdates);
          const judul = (ev.judul || 'Acara').slice(0, 240);
          const pri = prioritasDariIcs(ev.priority);
          const dasar = {
            judul,
            kategori,
            sumberIcs,
            icsUid: ev.uid || '',
            tag: ev.tag,
            ...(pri ? { prioritas: pri, penting: pri === 3 } : {}),
            zonaWaktu: ev.dtstart.zona || zonaBawaan,
            ...(pengulangan ? { pengulangan } : {}),
          };
          let norm = null;
          if (ev.dtstart.sepanjangHari) {
            const mulaiIso = ev.dtstart.iso;
            // DTEND VALUE=DATE di RFC 5545 bersifat eksklusif (kurangi 1 hari untuk tanggal akhir inklusif)
            let akhirIso = mulaiIso;
            if (ev.dtend?.sepanjangHari && ev.dtend.iso > mulaiIso) {
              akhirIso = geserIsoHari(ev.dtend.iso, -1);
            }
            norm = normalisasiAcara({ ...dasar, sepanjangHari: true, tanggalMulai: mulaiIso, tanggalAkhir: akhirIso });
          } else {
            const mulaiMs = ev.dtstart.ms;
            const selesaiMs = (ev.dtend && !ev.dtend.sepanjangHari && ev.dtend.ms > mulaiMs)
              ? ev.dtend.ms
              : mulaiMs + 3600000;
            norm = normalisasiAcara({ ...dasar, sepanjangHari: false, mulai: mulaiMs, selesai: selesaiMs });
          }
          if (norm) {
            acara.push({ acara: norm, peringatan });
          } else {
            takDidukung.push({ judul, alasan: 'Format tanggal atau rentang waktu tidak valid' });
          }
        }
      }
      ev = null;
      continue;
    }
    if (!ev) continue;
    const titik = l.indexOf(':');
    if (titik < 0) continue;
    const kepala = l.slice(0, titik);
    const semi = kepala.indexOf(';');
    const nama = (semi < 0 ? kepala : kepala.slice(0, semi)).toUpperCase();
    const params = semi < 0 ? '' : kepala.slice(semi + 1);
    const nilai = l.slice(titik + 1);

    if (nama === 'UID') ev.uid = nilai.trim().slice(0, 180);
    else if (nama === 'SUMMARY') ev.judul = unescIcs(nilai);
    else if (nama === 'DTSTART') ev.dtstart = uraiWaktuIcs(params, nilai, zonaBawaan);
    else if (nama === 'DTEND') ev.dtend = uraiWaktuIcs(params, nilai, zonaBawaan);
    else if (nama === 'RRULE') ev.rrule = nilai.trim();
    else if (nama === 'PRIORITY') ev.priority = nilai.trim();
    else if (nama === 'CATEGORIES') {
      for (const c of nilai.split(',')) {
        const t = unescIcs(c).replace(/^#/, '').slice(0, 32);
        if (t && !ev.tag.includes(t)) ev.tag.push(t);
      }
    } else if (nama === 'EXDATE') {
      for (const p of nilai.split(',')) {
        const m = p.trim().match(/^(\d{4})(\d{2})(\d{2})/);
        if (m) ev.exdates.push(`${m[1]}-${m[2]}-${m[3]}`);
      }
    }
  }

  return { acara, takDidukung, namaKalender };
}

function sidikAcara(a) {
  const j = String(a.judul || '').trim().toLowerCase();
  const w = a.sepanjangHari ? `D:${a.tanggalMulai}:${a.tanggalAkhir}` : `T:${a.mulai}:${a.selesai}`;
  return `${j}|${w}`;
}

/**
 * Buat pratinjau impor .ics sebelum mengubah state:
 * memisahkan entri baru, kemungkinan duplikat (berdasar UID atau judul+waktu), & tak didukung.
 */
export function analisisPratinjauIcs(hasilUrai, daftarAda = []) {
  const byUid = new Map();
  const bySidik = new Map();
  for (const a of (daftarAda || [])) {
    if (!a) continue;
    if (a.icsUid) byUid.set(a.icsUid, a);
    bySidik.set(sidikAcara(a), a);
  }
  const baru = [];
  const duplikat = [];
  const peringatan = [];
  const uidTerlihat = new Set();
  const sidikTerlihat = new Set();

  for (const item of (hasilUrai?.acara || [])) {
    const a = item.acara;
    if (item.peringatan) peringatan.push({ judul: a.judul, pesan: item.peringatan });
    const cocokAda = (a.icsUid && byUid.get(a.icsUid)) || bySidik.get(sidikAcara(a));
    const dupInternal = (a.icsUid && uidTerlihat.has(a.icsUid)) || sidikTerlihat.has(sidikAcara(a));
    if (cocokAda || dupInternal) {
      duplikat.push({ masuk: a, ada: cocokAda || null });
    } else {
      baru.push(a);
      if (a.icsUid) uidTerlihat.add(a.icsUid);
      sidikTerlihat.add(sidikAcara(a));
    }
  }

  return {
    namaKalender: hasilUrai?.namaKalender || '',
    totalTerbaca: (hasilUrai?.acara || []).length,
    baru,
    duplikat,
    takDidukung: hasilUrai?.takDidukung || [],
    peringatan,
  };
}

/**
 * Terapkan hasil pratinjau impor secara murni & idempoten.
 * modeDuplikat: 'lewati' (default aman) | 'perbarui' (hanya atas persetujuan eksplisit).
 */
export function terapkanImporIcs(pratinjau, daftarAda = [], { modeDuplikat = 'lewati', kategori = null, sumberIcs = null } = {}) {
  const hasil = [...(daftarAda || [])];
  let ditambah = 0;
  let diperbarui = 0;
  let dilewati = 0;

  const sesuaikan = a => normalisasiAcara({
    ...a,
    ...(kategori ? { kategori } : {}),
    ...(sumberIcs ? { sumberIcs } : {}),
  });

  for (const a of (pratinjau?.baru || [])) {
    const norm = sesuaikan(a);
    if (norm) { hasil.push(norm); ditambah++; }
  }

  for (const dup of (pratinjau?.duplikat || [])) {
    if (modeDuplikat === 'perbarui' && dup.ada) {
      const idx = hasil.findIndex(x => x && x.id === dup.ada.id);
      if (idx >= 0) {
        const norm = sesuaikan({ ...dup.masuk, id: dup.ada.id, dibuat: dup.ada.dibuat, diubah: Date.now() });
        if (norm) { hasil[idx] = norm; diperbarui++; continue; }
      }
    }
    dilewati++;
  }

  return { daftarBaru: hasil, ditambah, diperbarui, dilewati };
}

function rruleDariPengulangan(p) {
  if (!p) return null;
  const fm = { harian: 'DAILY', mingguan: 'WEEKLY', bulanan: 'MONTHLY' }[p.frekuensi];
  if (!fm) return null;
  const parts = [`FREQ=${fm}`];
  if (p.interval > 1) parts.push(`INTERVAL=${p.interval}`);
  if (p.frekuensi === 'mingguan' && Array.isArray(p.hari) && p.hari.length) {
    parts.push(`BYDAY=${p.hari.map(h => RRULE_HARI[h]).filter(Boolean).join(',')}`);
  }
  if (p.sampai) parts.push(`UNTIL=${p.sampai.replace(/-/g, '')}T235959Z`);
  return parts.join(';');
}

/**
 * Ekspor .ics selektif berdasarkan lapisan (tenggat, acara mandiri, acara impor),
 * kategori, & rentang tanggal opsional (dariIso..sampaiIso inklusif).
 */
export function bangunIcsSelektif({
  notes = [],
  events = [],
  sertakanTenggat = true,
  sertakanAcara = true,
  sertakanImpor = true,
  kategoriDipilih = 'semua',
  dariIso = '',
  sampaiIso = '',
  namaKalender = 'Hara Kalender',
  sekarang = Date.now(),
} = {}) {
  const stamp = utcStamp(sekarang);
  const baris = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Hara//Kalender//ID',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    lipatBaris(`X-WR-CALNAME:${escIcs(namaKalender)}`),
  ];
  const dalamRentang = iso => (!dariIso || iso >= dariIso) && (!sampaiIso || iso <= sampaiIso);
  let jumlahEntri = 0;

  if (sertakanTenggat) {
    for (const n of (notes || [])) {
      if (!n || n.archived || n.deletedAt) continue;
      for (const x of tenggatTodo(n)) {
        const d = new Date(x.waktu);
        const iso = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        if (!dalamRentang(iso)) continue;
        const [jam, menit] = x.jam ? x.jam.split(':').map(Number) : [null, null];
        if (jam !== null) d.setHours(jam, menit, 0, 0);
        const ringkas = (x.sisa || polosTeks(x.blok.content) || 'To-do').trim();
        const rrule = aturanKeRrule(x.aturan);
        baris.push('BEGIN:VEVENT');
        baris.push(`UID:hara-${n.id}-${x.bid}@hara.local`);
        baris.push(`DTSTAMP:${stamp}`);
        if (jam === null) {
          const akhir = new Date(x.waktu); akhir.setDate(akhir.getDate() + 1);
          baris.push(`DTSTART;VALUE=DATE:${tglIso(d)}`);
          baris.push(`DTEND;VALUE=DATE:${tglIso(akhir)}`);
        } else {
          const akhir = new Date(d.getTime() + 3600000);
          baris.push(`DTSTART:${tglIso(d)}T${jamIso(d)}`);
          baris.push(`DTEND:${tglIso(akhir)}T${jamIso(akhir)}`);
        }
        if (rrule) baris.push(`RRULE:${rrule}`);
        baris.push(lipatBaris(`SUMMARY:${escIcs(ringkas)}`));
        baris.push(lipatBaris(`DESCRIPTION:${escIcs('Dari catatan: ' + (n.title || 'Tanpa judul'))}`));
        if (x.prioritas) baris.push(`PRIORITY:${PRIORITAS_ICS[x.prioritas]}`);
        baris.push('END:VEVENT');
        jumlahEntri++;
      }
    }
  }

  for (const a of (events || [])) {
    if (!a) continue;
    const isImpor = !!a.sumberIcs;
    if (isImpor && !sertakanImpor) continue;
    if (!isImpor && !sertakanAcara) continue;
    if (kategoriDipilih && kategoriDipilih !== 'semua' && a.kategori !== kategoriDipilih) continue;

    const isoMulai = a.sepanjangHari
      ? a.tanggalMulai
      : `${new Date(a.mulai).getFullYear()}-${pad(new Date(a.mulai).getMonth() + 1)}-${pad(new Date(a.mulai).getDate())}`;
    if (!dalamRentang(isoMulai)) continue;

    baris.push('BEGIN:VEVENT');
    baris.push(`UID:${a.icsUid || `hara-ev-${a.id}@hara.local`}`);
    baris.push(`DTSTAMP:${stamp}`);
    if (a.sepanjangHari) {
      const akhirEksklusif = geserIsoHari(a.tanggalAkhir || a.tanggalMulai, 1).replace(/-/g, '');
      baris.push(`DTSTART;VALUE=DATE:${a.tanggalMulai.replace(/-/g, '')}`);
      baris.push(`DTEND;VALUE=DATE:${akhirEksklusif}`);
    } else {
      baris.push(`DTSTART:${utcStamp(a.mulai)}`);
      baris.push(`DTEND:${utcStamp(a.selesai)}`);
    }
    const rrule = rruleDariPengulangan(a.pengulangan);
    if (rrule) baris.push(`RRULE:${rrule}`);
    if (a.pengulangan?.kecuali?.length) {
      baris.push(`EXDATE;VALUE=DATE:${a.pengulangan.kecuali.map(x => x.replace(/-/g, '')).join(',')}`);
    }
    baris.push(lipatBaris(`SUMMARY:${escIcs(a.judul)}`));
    const cats = [a.kategori, ...(a.tag || [])].filter(Boolean);
    if (cats.length) baris.push(lipatBaris(`CATEGORIES:${cats.map(escIcs).join(',')}`));
    const pri = a.prioritas || (a.penting ? 3 : 0);
    if (pri) baris.push(`PRIORITY:${PRIORITAS_ICS[pri]}`);
    baris.push('END:VEVENT');
    jumlahEntri++;
  }

  baris.push('END:VCALENDAR');
  return { teks: baris.join('\r\n') + '\r\n', jumlahEntri };
}
