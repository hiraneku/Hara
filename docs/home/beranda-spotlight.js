import { daftarkanPenanganKembali } from '../core/router.js?v=20261216024527';
import { samar } from './privat.js?v=20261216024527';
import { dikteSpotlight } from './dikte-spotlight.js?v=20261216024527';
import { TEMA_STUDIO } from './tema-studio.js?v=20261216024527';
import { PRESET_FOKUS_MENIT, ambilStatusFokus, aturPresetFokus, toggleMulaiFokus } from './beranda-bento.js?v=20261216024527';
import { perintahLokal } from './perintah-lokal.js?v=20261216024527';
import { daftarMedia, bukaTujuanMedia } from './tautan-media.js?v=20261216024527';
/* Bilah Spotlight & Tangkap Cepat Beranda ("Hara Command Bar"):
   - Kapsul kaca mengambang di Beranda dengan placeholder rotasi halus, pintasan Ctrl+K,
     dan tombol '+' Tangkap Cepat 1-ketuk.
   - Modal Command Palette 2 mode (100% offline):
     1. Cari & Perintah:
        • Kalkulator ekspresi matematika aman (tanpa eval) + Salin 1-ketuk
        • Smart Prefixes: `todo ...` (Tugas), `@ 14:00 ...` (Agenda), `note ...` (Catatan)
        • Pencarian lintas ekosistem Hara: Catatan, Agenda/Tugas, Lagu Lokal (langsung putar),
          Karya Studio Piksel (dengan preview piksel tajam), & seluruh Fitur Hara
        • Zero-state estetik: 4 Aksi Kilat, Riwayat Pencarian, & Catatan Terbaru
        • Navigasi keyboard penuh (↑/↓, Enter, Tab, Esc)
     2. Tangkap Cepat Multi-Format:
        • Catatan (Inbox Cerdas / langsung buka di Editor)
        • Tugas (checklist dengan tenggat cepat Hari ini / Besok / Jam → otomatis muncul di Agenda)
        • Agenda Kalender (Hari ini / Besok + jam opsional → langsung refresh Agenda Beranda) */

import { t as tr, bahasaSekarang } from '../core/i18n.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { go, cur } from '../core/router.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { state, save } from '../core/store.js?v=20261216024527';
import { daftarFitur } from '../core/menu-fitur.js?v=20261216024527';
import { openNote, newNote } from '../notes/model.js?v=20261216024527';
import { terlihat } from '../notes/kunci.js?v=20261216024527';
import { tangkapCepat } from '../notes/inbox-cerdas.js?v=20261216024527';
import { normalisasiAcara, timestampDariDinding } from '../notes/kalender-acara-murni.js?v=20261216024527';
import * as MusikSimpan from '../musik/simpan.js?v=20261216024527';
import { mainkanLagu, mainkanDaftar } from '../musik/aksi.js?v=20261216024527';
import { daftarProyek as daftarProyekPiksel } from '../pixel/simpan.js?v=20261216024527';
import { antreBukaProyekPiksel } from '../pixel/layar.js?v=20261216024527';
import { bukaAturBeranda } from './beranda-atur.js?v=20261216024527';
import { karakterAktif } from '../asisten/karakter.js?v=20261216024527';
import { bukaAsistenDenganPesan } from '../asisten/layar.js?v=20261216024527';
import { perluSkemaToolLlm } from '../asisten/router-otak.js?v=20261216024527';

const KUNCI_RIWAYAT = 'hara.beranda.spotlight.riwayat.v1';
const MAKS_RIWAYAT = 5;

const ICO = {
  mic:'<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  spark: '<path d="M12 3l1.7 5L19 9.8l-5.3 1.7L12 17l-1.7-5.5L5 9.8l5.3-1.8z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  note: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
  task: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M8 12l3 3 5-6"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  pixel: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  sliders: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.2"/><circle cx="15" cy="17" r="2.2"/>',
  calc: '<rect x="4" y="2" width="16" height="20" rx="3"/><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h4"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  play: '<path d="M7 5v14l12-7z"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
};
const ico = (nama, cls = '') =>
  `<svg class="bh-sp-ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[nama] || ICO.spark}</svg>`;

const PETUNJUK_ROTASI = [
  'Cari catatan, lagu, karya piksel…',
  'Ketik = 125*8 untuk hitung cepat…',
  'Ketik todo Beli kopi untuk tugas instan…',
  'Ketik @ 15:00 Olahraga untuk agenda…',
  'Ketuk + untuk tangkap pikiran cepat…',
];

const isoLokal = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const isoGeserHari = (hari = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + hari);
  return isoLokal(d);
};
const zonaLokal = () => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; }
};
const lokAktif = () => ({ id: 'id-ID', en: 'en-US', ja: 'ja-JP' }[bahasaSekarang()] || 'id-ID');

/* ═══════════════════════════════════════════════════════════════════════════
   1. KALKULATOR EKSPRESI MATEMATIKA AMAN (PURE RECURSIVE-DESCENT, TANPA EVAL)
   ═══════════════════════════════════════════════════════════════════════════ */

function formatAngka(n) {
  if (!Number.isFinite(n)) return '';
  const bulat = Math.abs(n - Math.round(n)) < 1e-10 ? Math.round(n) : Number(n.toFixed(6));
  try {
    return new Intl.NumberFormat(lokAktif(), { maximumFractionDigits: 6 }).format(bulat);
  } catch {
    return String(bulat);
  }
}

/**
 * Evaluasi ekspresi matematika secara aman tanpa eval/Function.
 * Mendukung `+`, `-`, `*`/`×`, `/`/`÷`, `^`, `%`, kurung `(...)`, dan prefix `=`.
 * Mengembalikan `{ nilai, teks, sumber }` atau `null` bila bukan ekspresi matematika.
 */
export function evaluasiEkspresi(raw) {
  let s = String(raw || '').trim();
  if (!s) return null;
  s = s.replace(/^(\d+(?:[,.]\d+)?)\s*%\s+dari\s+(\d+)$/i,'$2 * $1%');
  const pakaiSamaDengan = s.startsWith('=');
  if (pakaiSamaDengan) s = s.slice(1).trim();
  if (!s) return null;

  // Normalisasi simbol visual × ÷ − dan koma desimal (hanya jika tidak ambigu)
  s = s.replace(/[×xX]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-');
  // Ganti koma di antara digit (mis. 12,5 -> 12.5) jika tidak ada ribuan bertitik
  if (/^\s*[\d\s+\-*/^()%.,]+\s*$/.test(s)) {
    if (!/\d\.\d{3}/.test(s)) s = s.replace(/(\d),(\d)/g, '$1.$2');
  } else {
    return null;
  }

  // Harus mengandung minimal 1 operator (kecuali bila diawali `=`)
  if (!pakaiSamaDengan && !/[+\-*/^%]/.test(s)) return null;
  // Jangan anggap tanggal (2026-12-13) sebagai pengurangan bila tidak diawali '='
  if (!pakaiSamaDengan && /^\d{4}-\d{1,2}-\d{1,2}$/.test(s.trim())) return null;

  const tokens = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (/\d|\./.test(ch)) {
      let num = '';
      let titik = 0;
      while (i < s.length && (/\d/.test(s[i]) || s[i] === '.')) {
        if (s[i] === '.') titik++;
        if (titik > 1) return null;
        num += s[i++];
      }
      const val = Number(num);
      if (!Number.isFinite(val)) return null;
      tokens.push({ t: 'num', v: val });
      continue;
    }
    if ('+-*/^()%'.includes(ch)) {
      tokens.push({ t: 'op', v: ch });
      i++;
      continue;
    }
    return null;
  }
  if (!tokens.length) return null;

  let pos = 0;
  const peek = () => tokens[pos];
  const take = () => tokens[pos++];

  function parseAddSub() {
    let kiri = parseMulDiv();
    if (kiri === null) return null;
    while (peek()?.t === 'op' && (peek().v === '+' || peek().v === '-')) {
      const op = take().v;
      const kanan = parseMulDiv();
      if (kanan === null) return null;
      kiri = op === '+' ? kiri + kanan : kiri - kanan;
    }
    return kiri;
  }

  function parseMulDiv() {
    let kiri = parsePow();
    if (kiri === null) return null;
    while (peek()?.t === 'op' && (peek().v === '*' || peek().v === '/')) {
      const op = take().v;
      const kanan = parsePow();
      if (kanan === null) return null;
      if (op === '/' && kanan === 0) return null;
      kiri = op === '*' ? kiri * kanan : kiri / kanan;
    }
    return kiri;
  }

  function parsePow() {
    let dasar = parseUnary();
    if (dasar === null) return null;
    if (peek()?.t === 'op' && peek().v === '^') {
      take();
      const pangkat = parsePow();
      if (pangkat === null || Math.abs(pangkat) > 1000) return null;
      dasar = Math.pow(dasar, pangkat);
    }
    return dasar;
  }

  function parseUnary() {
    if (peek()?.t === 'op' && (peek().v === '+' || peek().v === '-')) {
      const op = take().v;
      const val = parseUnary();
      if (val === null) return null;
      return op === '-' ? -val : val;
    }
    return parsePostfix();
  }

  function parsePostfix() {
    let val = parsePrimary();
    if (val === null) return null;
    while (peek()?.t === 'op' && peek().v === '%') {
      take();
      val = val / 100;
    }
    return val;
  }

  function parsePrimary() {
    const tk = peek();
    if (!tk) return null;
    if (tk.t === 'num') { take(); return tk.v; }
    if (tk.t === 'op' && tk.v === '(') {
      take();
      const dalam = parseAddSub();
      if (dalam === null || peek()?.t !== 'op' || peek().v !== ')') return null;
      take();
      return dalam;
    }
    return null;
  }

  const hasil = parseAddSub();
  if (hasil === null || pos !== tokens.length || !Number.isFinite(hasil)) return null;
  const bulat = Math.abs(hasil - Math.round(hasil)) < 1e-10 ? Math.round(hasil) : Number(hasil.toFixed(6));
  return { nilai: bulat, teks: formatAngka(bulat), sumber: s };
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. PARSER PERINTAH CEPAT (SMART PREFIXES) & PENCARIAN LINTAS EKOSISTEM
   ═══════════════════════════════════════════════════════════════════════════ */

/**
 * Kenali prefix cerdas seperti:
 *   `todo Beli kopi` / `t: besok 09:00 Kirim berkas`
 *   `@ 14:30 Rapat desain` / `a: besok Liburan`
 *   `note Ide warna baru` / `n: Ringkasan rapat`
 */
export function uraiPerintahCepat(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;

  let jenis = null;
  let isi = '';
  const mTodo = s.match(/^(?:todo|tugas|t:)\s+(.+)$/i);
  const mAgenda = s.match(/^(?:@\s*|agenda\s+|a:\s*)(.+)$/i);
  const mNote = s.match(/^(?:note|catatan|n:)\s+(.+)$/i);

  if (mTodo) { jenis = 'todo'; isi = mTodo[1].trim(); }
  else if (mAgenda) { jenis = 'agenda'; isi = mAgenda[1].trim(); }
  else if (mNote) { jenis = 'catatan'; isi = mNote[1].trim(); }
  else return null;

  if (!isi) return null;

  let hariGeser = 0; // 0 = hari ini, 1 = besok
  let jam = '';

  if (jenis === 'todo' || jenis === 'agenda') {
    // Jangan turunkan waktu tidak valid menjadi agenda sepanjang hari.
    const waktu = isi.match(/\b\d{1,2}[:.]\d{1,2}\b/g) || [];
    if (waktu.length>1 || (waktu.length && !/^([01]?\d|2[0-3])[:.][0-5]\d$/.test(waktu[0]))) return null;
    if (/\b(?:jam|pukul)\s+\d/i.test(isi) || (isi.match(/\b(?:hari ini|besok|today|tomorrow)\b/gi)||[]).length>1) return null;
    if (/\b(besok|tomorrow|明日)\b/i.test(isi)) {
      hariGeser = 1;
      isi = isi.replace(/\b(besok|tomorrow|明日)\b/i, '').replace(/\s+/g, ' ').trim();
    } else if (/\b(hari ini|today|今日)\b/i.test(isi)) {
      hariGeser = 0;
      isi = isi.replace(/\b(hari ini|today|今日)\b/i, '').replace(/\s+/g, ' ').trim();
    }
    const mJam = isi.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/);
    if (mJam) {
      jam = `${String(Number(mJam[1])).padStart(2, '0')}:${mJam[2]}`;
      isi = isi.replace(mJam[0], '').replace(/\s+/g, ' ').trim();
    }
  }

  if (!isi) return null;
  return { jenis, isi, hariGeser, jam };
}

const kupasHtml = h => String(h || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

function teksCatatan(n) {
  const parts = [];
  if (Array.isArray(n.blocks)) {
    for (const b of n.blocks) {
      if (b?.content) parts.push(kupasHtml(b.content));
      if (b?.meta?.title) parts.push(String(b.meta.title));
    }
  }
  return parts.join(' · ').trim();
}

const bentukCari = nilai => String(nilai ?? '').normalize('NFKC').toLowerCase().replace(/\s+/gu,' ').trim();
function siapkanKueri(raw) {
  const frasa = bentukCari(raw);
  const kata = [...new Set(frasa.split(' '))];
  return {frasa,kata};
}
function skorCocok({frasa,kata}, utama, tambahan = '') {
  const u = bentukCari(utama);
  if (u===frasa) return 100;
  if (u.startsWith(frasa)) return 85;
  if (u.includes(frasa)) return 65;
  const t = bentukCari(tambahan);
  const frasaSub = t.includes(frasa);
  if (kata.length<2 || kata.length>12) return frasaSub ? 35 : 0;
  let judul = 0;
  for (const token of kata) {
    if (u.includes(token)) judul++;
    else if (!t.includes(token)) return 0;
  }
  if (judul===kata.length) return 55;
  if (judul) return 36 + Math.round(15*judul/kata.length);
  return frasaSub ? 35 : 25;
}

function bolehCari(n,cek = terlihat) {
  return !!n?.id && !n.locked && !n.deletedAt && !n.archived && !n.trashed && !n.trashedAt && cek(n);
}

/**
 * Kenali perintah alami atau prefix AI (`ai ...`, `/ai ...`, `? ...`, `tanya ...`) untuk Spotlight Ambient AI.
 */
export function deteksiPerintahAiSpotlight(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  const mPref = s.match(/^(?:\/?ai|tanya|\?)\s+(.+)$/i);
  if (mPref && mPref[1].trim()) {
    return { perintah: mPref[1].trim(), eksplisit: true };
  }
  const kata = s.split(/\s+/).filter(Boolean);
  if (kata.length >= 3 && perluSkemaToolLlm(s)) {
    return { perintah: s, eksplisit: false };
  }
  return null;
}

/**
 * Pencarian lintas seluruh data lokal Hara (pure, mudah diuji unit).
 */
const modulMedia = {playlist:'u-music',rekaman:'u-rekaman',foto:'u-foto',zine:'u-zine'};

export function cariLintasHara(query, sumber = {}) {
  const qRaw = String(query || '').trim();
  const lokal = perintahLokal(qRaw);
  const q = siapkanKueri(['cari','playlist'].includes(lokal?.jenis)?lokal.isi:qRaw);
  const hasil = {
    kalkulator: evaluasiEkspresi(qRaw),
    lokal,
    perintah: ['agenda','todo','catatan'].includes(lokal?.jenis) ? lokal : uraiPerintahCepat(qRaw),
    perintahAi: deteksiPerintahAiSpotlight(qRaw),
    tugas: [],
    media: {},
    catatan: [],
    agenda: [],
    musik: [],
    piksel: [],
    fitur: [],
  };
  if (!q.frasa) return hasil;

  // 1. Catatan aktif (menghormati kunci privasi)
  const tersedia = new Set();
  for (const n of (sumber.notes || [])) {
    if (!bolehCari(n,sumber.cekTerlihat)) continue;
    tersedia.add(n.id);
    const judul = n.title || tr('Tanpa judul');
    for (const b of Array.isArray(n.blocks) ? n.blocks : []) {
      if (b?.type!=='todo' || b.meta?.checked) continue;
      const teks = kupasHtml(b.content);
      const skor = teks && skorCocok(q,teks);
      if (skor) hasil.tugas.push({id:n.id, nama:teks, sub:judul, skor});
    }
    const isi = teksCatatan(n);
    const tags = Array.isArray(n.tags) ? n.tags.map(t => `#${t}`).join(' ') : '';
    const skor = skorCocok(q, judul, `${tags} ${isi}`);
    if (skor > 0) {
      hasil.catatan.push({
        id: n.id, judul, cuplikan: isi.slice(0, 88),
        tags: Array.isArray(n.tags) ? n.tags.slice(0,3) : [], skor, diubah: n.updatedAt || n.updated || 0,
      });
    }
  }
  hasil.catatan.sort((a, b) => b.skor - a.skor || b.diubah - a.diubah);
  hasil.catatan = hasil.catatan.slice(0, 5);

  hasil.tugas.sort((a,b)=>b.skor-a.skor);
  hasil.tugas = hasil.tugas.slice(0,5);
  for (const jenis of Object.keys(modulMedia)) {
    const list = [];
    for (const item of sumber.media?.[jenis] || []) {
      if (!item?.id || !item.nama) continue;
      const skor = skorCocok(q,item.nama);
      if (skor) list.push({id:item.id,nama:item.nama,skor});
    }
    hasil.media[jenis] = list.sort((a,b)=>b.skor-a.skor).slice(0,4);
  }

  // 2. Agenda Kalender mandiri
  for (const a of (sumber.acara || [])) {
    if (!a?.judul || (a.catatanId && !tersedia.has(a.catatanId))) continue;
    const skor = skorCocok(q, a.judul, `${a.kategori || ''} ${a.tanggalMulai || ''}`);
    if (skor > 0) {
      hasil.agenda.push({
        id: a.id, judul: a.judul,
        tgl: a.sepanjangHari ? a.tanggalMulai : isoLokal(new Date(a.mulai)),
        catatanId: a.catatanId || '', skor,
      });
    }
  }
  hasil.agenda.sort((a, b) => b.skor - a.skor);
  hasil.agenda = hasil.agenda.slice(0, 4);

  // 3. Pustaka Lagu Lokal
  for (const l of (sumber.lagu || [])) {
    if (!l || !l.id) continue;
    const judul = l.judul || l.nama || '';
    const sub = [l.artis, l.album].filter(Boolean).join(' · ');
    const skor = skorCocok(q, judul, sub);
    if (skor > 0) {
      hasil.musik.push({ id: l.id, judul, sub, skor });
    }
  }
  hasil.musik.sort((a, b) => b.skor - a.skor);
  hasil.musik = hasil.musik.slice(0, 4);

  // 4. Karya Studio Piksel
  for (const p of (sumber.proyekPiksel || [])) {
    if (!p || !p.id) continue;
    const skor = skorCocok(q, p.nama, `${p.lebar}x${p.tinggi}`);
    if (skor > 0) {
      hasil.piksel.push({
        id: p.id, nama: p.nama, dimensi: `${p.lebar}×${p.tinggi}`,
        preview: p.preview || '', skor,
      });
    }
  }
  hasil.piksel.sort((a, b) => b.skor - a.skor);
  hasil.piksel = hasil.piksel.slice(0, 4);

  // 5. Fitur & Layar Hara
  for (const f of (sumber.fitur || [])) {
    if (!f || !f.label) continue;
    const skor = skorCocok(q, f.label, `${f.hint || ''} ${f.grup || ''}`);
    if (skor > 0) hasil.fitur.push({ ...f, skor });
  }
  hasil.fitur.sort((a, b) => b.skor - a.skor);
  hasil.fitur = hasil.fitur.slice(0, 5);

  return hasil;
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. RIWAYAT PENCARIAN & AKSI TANGKAP CEPAT
   ═══════════════════════════════════════════════════════════════════════════ */

function bacaRiwayat() {
  if (samar('riwayat','catatan','agenda','nominal')) return [];
  try {
    const arr = JSON.parse(localStorage.getItem(KUNCI_RIWAYAT) || '[]');
    return Array.isArray(arr) ? arr.filter(x => typeof x === 'string' && x.trim()).slice(0, MAKS_RIWAYAT) : [];
  } catch { return []; }
}

function simpanRiwayat(q) {
  if (samar('riwayat','catatan','agenda','nominal')) return;
  const s = String(q || '').trim();
  if (s.length < 2) return;
  try {
    const baru = [s, ...bacaRiwayat().filter(x => x.toLowerCase() !== s.toLowerCase())].slice(0, MAKS_RIWAYAT);
    localStorage.setItem(KUNCI_RIWAYAT, JSON.stringify(baru));
  } catch { /* abaikan kuota */ }
}

function hapusRiwayat() {
  try { localStorage.removeItem(KUNCI_RIWAYAT); } catch { /* abaikan */ }
}

function simpanAgendaCepat({ judul, hariGeser = 0, jam = '' }) {
  const teks = String(judul || '').trim();
  if (!teks) return null;
  const iso = isoGeserHari(hariGeser);
  const zona = zonaLokal();
  let acara = null;
  if (jam && /^\d{2}:\d{2}$/.test(jam)) {
    const mulai = timestampDariDinding(iso, jam, zona);
    const selesai = mulai !== null ? mulai + 60 * 60 * 1000 : null;
    if (mulai !== null && selesai !== null) {
      acara = normalisasiAcara({ judul: teks, sepanjangHari: false, mulai, selesai, zonaWaktu: zona, kategori: 'personal' });
    }
  }
  if (jam && !acara) return null;
  if (!acara) {
    acara = normalisasiAcara({ judul: teks, sepanjangHari: true, tanggalMulai: iso, tanggalAkhir: iso, zonaWaktu: zona, kategori: 'personal' });
  }
  if (!acara) return null;
  if (!Array.isArray(state.acaraKalender)) state.acaraKalender = [];
  state.acaraKalender.push(acara);
  save();
  return acara;
}

function simpanTugasCepat({ teks, tenggat = 'tanpa', jam = '' }) {
  const baris = String(teks || '').split('\n').map(x => x.trim()).filter(Boolean);
  if (!baris.length) return null;
  let awalan = '';
  if (tenggat === 'hari') awalan = isoGeserHari(0);
  else if (tenggat === 'besok') awalan = isoGeserHari(1);
  if (awalan && jam && /^\d{2}:\d{2}$/.test(jam)) awalan += ` ${jam}`;

  const isiAkhir = awalan ? baris.map(b => `${awalan} ${b}`).join('\n') : baris.join('\n');
  return tangkapCepat({ teks: isiAkhir, judul: baris[0].slice(0, 56), jenis: 'todo' });
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. RENDER PILL BERANDA & ROTASI HINT HALUS
   ═══════════════════════════════════════════════════════════════════════════ */

let hintIdx = 0;
let timerHint = null;
let transisiHint = null;

export function spotlightPillHtml(tema) {
  if (tema?.kartu?.spotlight === false) return '';
  const namaAi = karakterAktif()?.nama || 'Hara';
  return `<div class="bh-spot-wrap" id="bh-spot-wrap">
    <div class="bh-spot-pill" role="group" aria-label="${esc(tr('Spotlight & Tangkap Cepat'))}">
      <button type="button" class="bh-spot-trigger" data-bh-sp="buka-cari" aria-label="${esc(tr('Cari cepat di Hara'))}">
        <span class="bh-spot-orb" aria-hidden="true">${ico('search')}</span>
        <span class="bh-spot-hint" id="bh-spot-hint">${esc(tr(PETUNJUK_ROTASI[hintIdx]))}</span>
        <kbd class="bh-spot-kbd" aria-hidden="true">Ctrl K</kbd>
      </button>
      <button type="button" class="bh-spot-ai" data-bh-sp="buka-ai" title="${esc(tr('Tanya {nama}', { nama: namaAi }))}" aria-label="${esc(tr('Tanya {nama}', { nama: namaAi }))}">
        ${ico('spark')}
        <span>${esc(tr('Tanya {nama}', { nama: namaAi }))}</span>
      </button>
      <button type="button" class="bh-spot-add" data-bh-sp="buka-tangkap" title="${esc(tr('Tangkap Cepat'))}" aria-label="${esc(tr('Tangkap Cepat'))}">
        ${ico('plus')}
      </button>
    </div>
  </div>`;
}

export function mulaiRotasiHintSpotlight() {
  hentikanRotasiHintSpotlight();
  if (typeof window === 'undefined') return;
  timerHint = setInterval(() => {
    if (cur !== 'home') return;
    const el = document.getElementById('bh-spot-hint');
    if (!el || el.closest('[hidden]')) return;
    el.classList.add('out');
    transisiHint = setTimeout(() => {
      transisiHint = null;
      hintIdx = (hintIdx + 1) % PETUNJUK_ROTASI.length;
      const target = document.getElementById('bh-spot-hint');
      if (target) {
        target.textContent = tr(PETUNJUK_ROTASI[hintIdx]);
        target.classList.remove('out');
      }
    }, 220);
  }, 5200);
  timerHint?.unref?.();
}

export function hentikanRotasiHintSpotlight() {
  if (transisiHint !== null) {
    clearTimeout(transisiHint);
    transisiHint = null;
    document.getElementById('bh-spot-hint')?.classList.remove('out');
  }
  if (timerHint) { clearInterval(timerHint); timerHint = null; }
}

/* ═══════════════════════════════════════════════════════════════════════════
   5. MODAL COMMAND PALETTE ("HARA SPOTLIGHT PRO")
   ═══════════════════════════════════════════════════════════════════════════ */

let overlayEl = null;
let modeAktif = 'cari'; // 'cari' | 'tangkap' | 'ai'
let queryAktif = '';
let fokusIdx = 0;
let daftarAksiDom = [];
let cachePiksel = [];
let fiturDaftar = [];
let onSelesaiCb = null;

// State form Tangkap Cepat
const stCap = {
  jenis: 'catatan', // 'catatan' | 'todo' | 'agenda'
  teks: '',
  tenggat: 'hari',  // 'tanpa' | 'hari' | 'besok'
  jam: '',
  bukaEditor: false,
};

function sorotTeks(teks, q) {
  // Sorot sebelum escape agar entitas seperti &amp; tidak terbelah.
  const kata = [...new Set(q.trim().split(/\s+/u))].filter(k=>k.length>=2 && k.length<=128)
    .slice(0,12).sort((a,b)=>b.length-a.length);
  if (!kata.length) return esc(teks);
  const pola = kata.map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|');
  return String(teks).split(new RegExp(`(${pola})`,'giu')).map((x,i)=>
    i%2 ? `<mark class="bh-sp-mark">${esc(x)}</mark>` : esc(x)).join('');
}

export function spotlightTerbuka() {
  return !!overlayEl;
}

export function tutupSpotlight() {
  if (overlayEl) {
    overlayEl.stopDikte?.();
    overlayEl.lepasKembali?.();
    overlayEl.lepasViewport?.();
    const pemicu = overlayEl.pemicu;
    overlayEl.remove();
    if (pemicu?.isConnected) pemicu.focus?.({preventScroll:true});
    overlayEl = null;
  }
  queryAktif = '';
  daftarAksiDom = [];
  cachePiksel = [];
}

function kumpulkanFitur() {
  const list = daftarFitur();
  list.push({
    id: '__atur-beranda',
    label: tr('Atur Beranda'),
    hint: tr('Wallpaper, latar kaca, warna aksen & bilah'),
    grup: tr('Beranda'),
    jalan: () => bukaAturBeranda({ tab: 'atas' }),
  });
  return list;
}

function ambilCatatanTerbaru() {
  return (state.notes || [])
    .filter(n => bolehCari(n))
    .slice()
    .sort((a, b) => (b.updated || 0) - (a.updated || 0))
    .slice(0, 3);
}

function jalankanAksiItem(aksi) {
  if (!aksi) return;
  if (queryAktif.trim().length >= 2 && aksi.simpanRiwayat !== false &&
      !perintahLokal(queryAktif) && !deteksiPerintahAiSpotlight(queryAktif)) {
    simpanRiwayat(queryAktif.trim());
  }
  aksi.jalan();
}

function waktuForm(ms) {
  const d = new Date(ms);
  return `${isoLokal(d)}T${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
}

function periksaPengingat(bg,l) {
  if (bg.pengingat && !window.confirm(tr('Ganti draf pengingat?'))) return;
  bg.pengingat = {judul:l.isi,waktu:waktuForm(Math.ceil(l.waktu/60000)*60000)};
  modeAktif = 'tangkap';
  renderModalIsi(true);
}

function panelPengingat({judul,waktu}) {
  return `<div class="bh-sp-cap sp-ingat">
    <label>${esc(tr('Judul pengingat'))}<input class="bh-sp-ta" id="bh-sp-judul" maxlength="160" required value="${esc(judul)}"></label>
    <label>${esc(tr('Tanggal dan jam lokal'))}<input class="bh-sp-ta" id="bh-sp-waktu" type="datetime-local" required value="${esc(waktu)}"></label>
    <small>${esc(tr('Disimpan sebagai tugas bertenggat di Pengingat.'))}</small>
    <div class="bh-sp-cap-foot"><button type="button" class="bh-sp-qchip" data-sp-kembali>${esc(tr('Kembali ke Buat'))}</button>
      <button type="button" class="bh-sp-save" data-sp-simpan>${esc(tr('Simpan'))}</button></div></div>`;
}

function simpanPengingat() {
  const judul = overlayEl.querySelector('#bh-sp-judul');
  const waktu = overlayEl.querySelector('#bh-sp-waktu');
  const isi = judul.value.trim();
  if (!isi) { toast(tr('Tulis sesuatu terlebih dahulu')); judul.focus(); return; }
  const ms = new Date(waktu.value).getTime();
  if (!(ms>Date.now()) || waktuForm(ms)!==waktu.value) {
    toast(tr('Pilih waktu yang akan datang')); waktu.focus(); return;
  }
  const teks = `${waktu.value.replace('T',' ')} ${isi}`;
  if (!tangkapCepat({teks,judul:isi,jenis:'todo'})) return;
  tutupSpotlight();
  onSelesaiCb?.();
  toast(tr('Pengingat disimpan'));
}

function periksaDraf(pr) {
  if (stCap.teks.trim() && stCap.teks!==pr.isi && !window.confirm(tr('Ganti draf di Buat?'))) return;
  if (overlayEl.pengingat && !window.confirm(tr('Ganti draf pengingat?'))) return;
  overlayEl.pengingat = null;
  Object.assign(stCap,{jenis:pr.jenis,teks:pr.isi,tenggat:pr.hariGeser===1?'besok':'hari',jam:pr.jam || '',bukaEditor:false});
  modeAktif = 'tangkap';
  renderModalIsi(true);
}

function renderHasilCari() {
  daftarAksiDom = [];
  const q = queryAktif.trim();

  // Zero-state saat input kosong
  if (!q) {
    const riwayat = bacaRiwayat();
    const terbaru = samar('catatan','riwayat','agenda') ? [] : ambilCatatanTerbaru();
    const aksiKilat = [
      { label: tr('Catatan Baru'), ico: 'note', jalan: () => { tutupSpotlight(); newNote(); } },
      { label: tr('Tugas Cepat'), ico: 'task', jalan: () => { modeAktif = 'tangkap'; stCap.jenis = 'todo'; renderModalIsi(true); } },
      { label: tr('Studio Piksel'), ico: 'pixel', jalan: () => { tutupSpotlight(); go('pixel'); } },
      { label: tr('Atur Beranda'), ico: 'sliders', jalan: () => { tutupSpotlight(); bukaAturBeranda({ tab: 'aksen' }); } },
    ];

    let html = `<div class="bh-sp-sec">
      <div class="bh-sp-sec-h"><span>${esc(tr('Aksi kilat'))}</span></div>
      <div class="bh-sp-quick">
        ${aksiKilat.map(a => {
          const idx = daftarAksiDom.length;
          daftarAksiDom.push({ jalan: a.jalan, simpanRiwayat: false });
          return `<button type="button" class="bh-sp-qchip${idx === fokusIdx ? ' on' : ''}" data-sp-idx="${idx}">
            ${ico(a.ico)}<span>${esc(a.label)}</span>
          </button>`;
        }).join('')}
      </div>
    </div>`;

    if (riwayat.length) {
      html += `<div class="bh-sp-sec">
        <div class="bh-sp-sec-h">
          <span>${esc(tr('Pencarian terakhir'))}</span>
          <button type="button" class="bh-sp-clr" data-sp-clr-riwayat>${esc(tr('Bersihkan'))}</button>
        </div>
        <div class="bh-sp-hist">
          ${riwayat.map(r => `<button type="button" class="bh-sp-hchip" data-sp-isi="${esc(r)}">${ico('clock')}<span>${esc(r)}</span></button>`).join('')}
        </div>
      </div>`;
    }

    if (terbaru.length) {
      html += `<div class="bh-sp-sec">
        <div class="bh-sp-sec-h"><span>${esc(tr('Lanjutkan catatan'))}</span></div>
        <div class="bh-sp-list">
          ${terbaru.map(n => {
            const idx = daftarAksiDom.length;
            const cup = teksCatatan(n).slice(0, 72);
            daftarAksiDom.push({ simpanRiwayat: false, jalan: () => { tutupSpotlight(); openNote(n.id); } });
            return `<button type="button" class="bh-sp-row${idx === fokusIdx ? ' on' : ''}" data-sp-idx="${idx}">
              <span class="bh-sp-ricon">${ico('note')}</span>
              <span class="bh-sp-rtxt"><b>${esc(n.title || tr('Tanpa judul'))}</b>${cup ? `<small>${esc(cup)}</small>` : ''}</span>
              <span class="bh-sp-rarr">${ico('arrow')}</span>
            </button>`;
          }).join('')}
        </div>
      </div>`;
    }

    html += `<div class="bh-sp-tips">
      <span><code>= 150*12%</code> ${esc(tr('Hitung'))}</span>
      <span><code>todo …</code> ${esc(tr('Tugas'))}</span>
      <span><code>@ 14:00 …</code> ${esc(tr('Agenda'))}</span>
    </div>`;
    return html;
  }

  // Muat metadata hanya setelah ada kueri, sekali per modal.
  const bg = overlayEl;
  if (!bg.media) {
    bg.media = {};
    Promise.allSettled(Object.keys(modulMedia).map(async jenis=>{
      const list = await daftarMedia(jenis);
      if (bg===overlayEl) bg.media[jenis] = list;
    })).then(()=>{
      if (bg===overlayEl && modeAktif==='cari' && queryAktif.trim()) segarkanDaftarCariSaja(true);
    });
  }
  const hasil = cariLintasHara(q, {
    notes: state.notes || [],
    cekTerlihat: terlihat,
    acara: state.acaraKalender || [],
    lagu: MusikSimpan.daftarLagu?.() || [],
    proyekPiksel: cachePiksel,
    media: bg.media,
    fitur: fiturDaftar,
  });

  let html = '';

  // 1. Kartu Kalkulator Instan
  if (hasil.kalkulator) {
    const k = hasil.kalkulator;
    const idx = daftarAksiDom.length;
    daftarAksiDom.push({
      simpanRiwayat: false,
      jalan: () => {
        navigator.clipboard?.writeText?.(String(k.nilai)).catch(() => {});
        toast(`${tr('Hasil disalin')}: ${k.teks}`);
        tutupSpotlight();
      },
    });
    html += `<div class="bh-sp-sec">
      <button type="button" class="bh-sp-calc${idx === fokusIdx ? ' on' : ''}" data-sp-idx="${idx}">
        <span class="bh-sp-calc-l">
          <span class="bh-sp-calc-tag">${ico('calc')} ${esc(tr('Kalkulator Instan'))}</span>
          <span class="bh-sp-calc-src">${esc(k.sumber)}</span>
        </span>
        <span class="bh-sp-calc-r">
          <strong>${esc(k.teks)}</strong>
          <small>${ico('copy')} ${esc(tr('Salin'))}</small>
        </span>
      </button>
    </div>`;
  }

  const l = hasil.lokal;
  if (l && ['transaksi','pengingat','fokus','tema'].includes(l.jenis)) {
    const judul = l.jenis==='transaksi' ? (l.arah==='masuk'?tr('Pemasukan'):tr('Pengeluaran'))
      : l.jenis==='pengingat'?tr('Pengingat'):l.jenis==='tema'?tr('Tema'):tr('Fokus');
    const nilai = l.jenis==='transaksi' ? `Rp${l.nilai.toLocaleString('id-ID')}`
      : l.jenis==='pengingat'?new Date(Math.ceil(l.waktu/60000)*60000).toLocaleString(lokAktif(),{dateStyle:'short',timeStyle:'short'})
      : l.jenis==='fokus'?`${l.menit} min`:l.isi;
    const transaksi = l.jenis==='transaksi';
    const tema = l.jenis==='tema' && TEMA_STUDIO.find(x=>[x.id,x.nama].some(n=>bentukCari(n)===bentukCari(l.isi)));
    const fokus = l.jenis==='fokus' && PRESET_FOKUS_MENIT.includes(l.menit);
    const aktif = transaksi || l.jenis==='pengingat' || tema || fokus;
    const detail = aktif ? l.isi : l.jenis==='tema'?tr('Tema tidak ditemukan'):tr('Pilih 15, 25 atau 45 menit');
    const idx = daftarAksiDom.length;
    if (aktif) daftarAksiDom.push({simpanRiwayat:false,jalan:async()=>{
      if (tema) {
        tutupSpotlight();
        return bukaAturBeranda({presetStudio:tema});
      }
      if (fokus) {
        const sesi = ambilStatusFokus();
        if (sesi.berjalan || sesi.mode!=='fokus' || sesi.sisaMs<sesi.totalMs) return toast(tr('Selesaikan sesi sebelumnya terlebih dahulu.'));
        if (!window.confirm(tr('Mulai fokus {n} menit?',{n:l.menit}))) return;
        aturPresetFokus(l.menit);
        toggleMulaiFokus();
        tutupSpotlight();
        return;
      }
      if (!transaksi) return periksaPengingat(bg,l);
      const dompet = await import('../dompet/layar.js?v=20261216024527').catch(()=>null);
      if (overlayEl!==bg || modeAktif!=='cari' || queryAktif.trim()!==q) return;
      tutupSpotlight();
      if (dompet) dompet.periksaTransaksiSpotlight(l);
      else go('dompet');
    }});
    const tag = aktif?'button':'div';
    html += `<div class="bh-sp-sec"><${tag} class="bh-sp-cmd${aktif && idx===fokusIdx?' on':''}" ${aktif?`type="button" data-sp-idx="${idx}" data-sp-periksa="${l.jenis}"`:''}>
      <span class="bh-sp-ricon">${ico(transaksi?'calc':'clock')}</span>
      <span class="bh-sp-rtxt"><b>${esc(judul)} · ${esc(nilai)}</b><small>${esc(tema?'':detail || '')}</small></span>
      <span class="bh-sp-pill-go">${esc(transaksi?tr('Periksa di Dompet'):aktif?tr('Periksa'):tr('Pratinjau'))}</span></${tag}></div>`;
  }

  // 2. Aksi Smart Prefix (`todo ...`, `@ ...`, `note ...`)
  if (hasil.perintah) {
    const pr = hasil.perintah;
    const idx = daftarAksiDom.length;
    const labelJenis = pr.jenis === 'todo' ? tr('Tambah Tugas Instan')
      : pr.jenis === 'agenda' ? tr('Tambah Agenda Instan')
      : tr('Simpan Catatan Instan');
    const subParts = [pr.hariGeser === 1 ? tr('Besok') : (pr.jenis !== 'catatan' ? tr('Hari ini') : tr('Inbox'))];
    if (pr.jam) subParts.push(pr.jam);

    daftarAksiDom.push({
      simpanRiwayat: false,
      jalan: () => periksaDraf(pr),
    });

    html += `<div class="bh-sp-sec">
      <button type="button" class="bh-sp-cmd${idx === fokusIdx ? ' on' : ''}" data-sp-idx="${idx}">
        <span class="bh-sp-ricon acc">${ico(pr.jenis === 'todo' ? 'task' : pr.jenis === 'agenda' ? 'cal' : 'note')}</span>
        <span class="bh-sp-rtxt">
          <b>${esc(labelJenis)}: "${esc(pr.isi)}"</b>
          <small>${esc(subParts.join(' · '))}</small>
        </span>
        <span class="bh-sp-pill-go">${esc(tr('Periksa'))}</span>
      </button>
    </div>`;
  }

  // 2b. Perintah Alami Agen AI (Ambient AI Spotlight)
  if (hasil.perintahAi && !l) {
    const pAi = hasil.perintahAi.perintah;
    const namaAi = karakterAktif()?.nama || 'Hara';
    const idx = daftarAksiDom.length;
    daftarAksiDom.push({
      simpanRiwayat:false,
      jalan: () => {
        const id = karakterAktif().id;
        const lama = bg.drafAi.get(id);
        if (lama?.trim() && lama!==pAi && !window.confirm(tr('Ganti draf pertanyaan saat ini?'))) return;
        bg.drafAi.set(id,pAi);
        modeAktif = 'ai';
        renderModalIsi(true);
      },
    });
    html += `<div class="bh-sp-sec">
      <button type="button" class="bh-sp-cmd${idx === fokusIdx ? ' on' : ''}" data-sp-idx="${idx}">
        <span class="bh-sp-ricon acc">${ico('spark')}</span>
        <span class="bh-sp-rtxt">
          <b>${esc(tr('Periksa pertanyaan untuk {nama}', { nama: namaAi }))}</b>
          <small>"${esc(pAi)}"</small>
        </span>
        <span class="bh-sp-pill-go">AI</span>
      </button>
    </div>`;
  }

  function kelompok(jenis,label,ikon,items) {
    if (!items?.length) return '';
    const fitur = fiturDaftar.find(f=>f.id===modulMedia[jenis]);
    if (jenis!=='tugas' && !fitur) return '';
    const putar = jenis==='playlist' && l?.jenis==='playlist';
    const baris = items.map(item=>{
      const idx = daftarAksiDom.length;
      daftarAksiDom.push({simpanRiwayat:false,jalan:()=>{
        if (jenis==='tugas') {
          const n = state.notes.find(x=>x.id===item.id);
          if (!bolehCari(n)) return segarkanDaftarCariSaja();
          tutupSpotlight();
          return openNote(item.id);
        }
        tutupSpotlight();
        if (putar) return mainkanDaftar(item.id,0);
        return bukaTujuanMedia(fitur,()=>cur==='home' && !overlayEl,item.id);
      }});
      return `<button type="button" class="bh-sp-row${idx===fokusIdx?' on':''}" data-sp-idx="${idx}">
        <span class="bh-sp-ricon">${ico(ikon)}</span><span class="bh-sp-rtxt"><b>${sorotTeks(item.nama,q)}</b>
        ${putar?`<small>${esc(tr('Putar'))}</small>`:item.sub?`<small>${esc(item.sub)}</small>`:''}</span><span class="bh-sp-rarr">${ico('arrow')}</span></button>`;
    });
    return `<div class="bh-sp-sec" data-sp-group="${jenis}"><div class="bh-sp-sec-h"><span>${esc(label)}</span><em>${items.length}</em></div><div class="bh-sp-list">${baris.join('')}</div></div>`;
  }
  if (l?.jenis==='playlist') html += kelompok('playlist',tr('Daftar putar'),'music',hasil.media.playlist);
  html += kelompok('tugas',tr('Tugas terbuka'),'task',hasil.tugas);
  // 3. Catatan
  if (hasil.catatan.length) {
    html += `<div class="bh-sp-sec">
      <div class="bh-sp-sec-h"><span>${esc(tr('Catatan'))}</span><em>${hasil.catatan.length}</em></div>
      <div class="bh-sp-list">
        ${hasil.catatan.map(n => {
          const idx = daftarAksiDom.length;
          daftarAksiDom.push({ jalan: () => { tutupSpotlight(); openNote(n.id); } });
          return `<button type="button" class="bh-sp-row${idx === fokusIdx ? ' on' : ''}" data-sp-idx="${idx}">
            <span class="bh-sp-ricon">${ico('note')}</span>
            <span class="bh-sp-rtxt">
              <b>${sorotTeks(n.judul, q)}</b>
              <small>${sorotTeks(n.cuplikan || n.tags.map(t => `#${t}`).join(' '), q)}</small>
            </span>
            <span class="bh-sp-rarr">${ico('arrow')}</span>
          </button>`;
        }).join('')}
      </div>
    </div>`;
  }

  // 4. Agenda
  if (hasil.agenda.length) {
    html += `<div class="bh-sp-sec">
      <div class="bh-sp-sec-h"><span>${esc(tr('Agenda'))}</span><em>${hasil.agenda.length}</em></div>
      <div class="bh-sp-list">
        ${hasil.agenda.map(a => {
          const idx = daftarAksiDom.length;
          daftarAksiDom.push({ jalan: () => { tutupSpotlight(); if (a.catatanId) openNote(a.catatanId); else go('task'); } });
          return `<button type="button" class="bh-sp-row${idx === fokusIdx ? ' on' : ''}" data-sp-idx="${idx}">
            <span class="bh-sp-ricon">${ico('cal')}</span>
            <span class="bh-sp-rtxt">
              <b>${sorotTeks(a.judul, q)}</b>
              <small>${esc(a.tgl)}</small>
            </span>
            <span class="bh-sp-rarr">${ico('arrow')}</span>
          </button>`;
        }).join('')}
      </div>
    </div>`;
  }

  // 5. Lagu Lokal (ketuk langsung putar!)
  if (hasil.musik.length) {
    html += `<div class="bh-sp-sec">
      <div class="bh-sp-sec-h"><span>${esc(tr('Musik'))}</span><em>${hasil.musik.length}</em></div>
      <div class="bh-sp-list">
        ${hasil.musik.map(l => {
          const idx = daftarAksiDom.length;
          daftarAksiDom.push({
            jalan: () => {
              tutupSpotlight();
              mainkanLagu(l.id, { putar: true }).then(() => onSelesaiCb?.()).catch(() => {});
              toast(`${tr('Memutar')}: ${l.judul}`);
            },
          });
          return `<button type="button" class="bh-sp-row${idx === fokusIdx ? ' on' : ''}" data-sp-idx="${idx}">
            <span class="bh-sp-ricon">${ico('music')}</span>
            <span class="bh-sp-rtxt">
              <b>${sorotTeks(l.judul, q)}</b>
              ${l.sub ? `<small>${sorotTeks(l.sub, q)}</small>` : ''}
            </span>
            <span class="bh-sp-play">${ico('play')}</span>
          </button>`;
        }).join('')}
      </div>
    </div>`;
  }

  // 6. Karya Studio Piksel
  if (hasil.piksel.length) {
    html += `<div class="bh-sp-sec">
      <div class="bh-sp-sec-h"><span>${esc(tr('Studio Piksel'))}</span><em>${hasil.piksel.length}</em></div>
      <div class="bh-sp-list">
        ${hasil.piksel.map(p => {
          const idx = daftarAksiDom.length;
          daftarAksiDom.push({ jalan: () => { tutupSpotlight(); antreBukaProyekPiksel(p.id); go('pixel'); } });
          return `<button type="button" class="bh-sp-row${idx === fokusIdx ? ' on' : ''}" data-sp-idx="${idx}">
            <span class="bh-sp-thumb">${p.preview ? `<img src="${p.preview}" alt="">` : ico('pixel')}</span>
            <span class="bh-sp-rtxt">
              <b>${sorotTeks(p.nama, q)}</b>
              <small>${esc(p.dimensi)} px</small>
            </span>
            <span class="bh-sp-rarr">${ico('arrow')}</span>
          </button>`;
        }).join('')}
      </div>
    </div>`;
  }

  if (l?.jenis!=='playlist') html += kelompok('playlist',tr('Daftar putar'),'music',hasil.media.playlist);
  html += kelompok('rekaman',tr('Rekaman'),'music',hasil.media.rekaman);
  html += kelompok('foto',tr('Proyek foto'),'pixel',hasil.media.foto);
  html += kelompok('zine',tr('Proyek Zine'),'note',hasil.media.zine);

  // 7. Fitur Hara
  if (hasil.fitur.length) {
    html += `<div class="bh-sp-sec">
      <div class="bh-sp-sec-h"><span>${esc(tr('Fitur'))}</span><em>${hasil.fitur.length}</em></div>
      <div class="bh-sp-list">
        ${hasil.fitur.map(f => {
          const idx = daftarAksiDom.length;
          daftarAksiDom.push({ jalan: () => { tutupSpotlight(); if (typeof f.jalan === 'function') f.jalan(); } });
          return `<button type="button" class="bh-sp-row${idx === fokusIdx ? ' on' : ''}" data-sp-idx="${idx}">
            <span class="bh-sp-ricon">${ico('grid')}</span>
            <span class="bh-sp-rtxt">
              <b>${sorotTeks(f.label, q)}</b>
              ${f.hint || f.grup ? `<small>${esc([f.grup, f.hint].filter(Boolean).join(' · '))}</small>` : ''}
            </span>
            <span class="bh-sp-rarr">${ico('arrow')}</span>
          </button>`;
        }).join('')}
      </div>
    </div>`;
  }

  // Fallback selalu berguna: langsung tangkap query sebagai Catatan atau Tugas!
  if (!hasil.perintah && !hasil.kalkulator) {
    const idxCat = daftarAksiDom.length;
    daftarAksiDom.push({simpanRiwayat:false,jalan:()=>periksaDraf({jenis:'catatan',isi:q})});
    const idxTodo = daftarAksiDom.length;
    daftarAksiDom.push({simpanRiwayat:false,jalan:()=>periksaDraf({jenis:'todo',isi:q})});
    html += `<div class="bh-sp-sec bh-sp-fall">
      <div class="bh-sp-sec-h"><span>${esc(tr('Buat cepat'))}</span></div>
      <div class="bh-sp-quick bh-sp-quick-2">
        <button type="button" class="bh-sp-qchip${idxCat === fokusIdx ? ' on' : ''}" data-sp-idx="${idxCat}">
          ${ico('note')}<span>${esc(tr('Simpan jadi Catatan'))}</span>
        </button>
        <button type="button" class="bh-sp-qchip${idxTodo === fokusIdx ? ' on' : ''}" data-sp-idx="${idxTodo}">
          ${ico('task')}<span>${esc(tr('Jadikan Tugas Hari Ini'))}</span>
        </button>
      </div>
    </div>`;
  }

  return html;
}

function renderFormTangkap() {
  if (overlayEl.pengingat) return panelPengingat(overlayEl.pengingat);
  const j = stCap.jenis;
  const placeholder = j === 'todo'
    ? tr('Tulis satu atau beberapa tugas (tiap baris jadi checklist)…')
    : j === 'agenda'
      ? tr('Nama agenda atau kegiatan, mis. Kumpul komunitas…')
      : tr('Tuangkan pikiran, ide, atau tautan cepat di sini…');

  return `<div class="bh-sp-cap">
    <div class="bh-sp-kinds" role="tablist" aria-label="${esc(tr('Jenis tangkapan'))}">
      <button type="button" class="bh-sp-kind${j === 'catatan' ? ' on' : ''}" data-sp-kind="catatan">${ico('note')}<span>${esc(tr('Catatan'))}</span></button>
      <button type="button" class="bh-sp-kind${j === 'todo' ? ' on' : ''}" data-sp-kind="todo">${ico('task')}<span>${esc(tr('Tugas'))}</span></button>
      <button type="button" class="bh-sp-kind${j === 'agenda' ? ' on' : ''}" data-sp-kind="agenda">${ico('cal')}<span>${esc(tr('Agenda'))}</span></button>
    </div>

    <textarea id="bh-sp-cap-in" class="bh-sp-ta" rows="${j === 'agenda' ? 2 : 4}" placeholder="${esc(placeholder)}">${esc(stCap.teks)}</textarea>

    ${j === 'todo' ? `
      <div class="bh-sp-meta-row">
        <div class="bh-sp-seg">
          ${[['tanpa', 'Tanpa tenggat'], ['hari', 'Hari ini'], ['besok', 'Besok']].map(([v, l]) =>
            `<button type="button" class="bh-sp-segb${stCap.tenggat === v ? ' on' : ''}" data-sp-tg="${v}">${esc(tr(l))}</button>`
          ).join('')}
        </div>
        ${stCap.tenggat !== 'tanpa' ? `<input type="time" id="bh-sp-jam" class="bh-sp-time" value="${esc(stCap.jam)}" aria-label="${esc(tr('Jam opsional'))}">` : ''}
      </div>
    ` : ''}

    ${j === 'agenda' ? `
      <div class="bh-sp-meta-row">
        <div class="bh-sp-seg">
          ${[['hari', 'Hari ini'], ['besok', 'Besok']].map(([v, l]) =>
            `<button type="button" class="bh-sp-segb${(stCap.tenggat === 'besok' ? 'besok' : 'hari') === v ? ' on' : ''}" data-sp-tg="${v}">${esc(tr(l))}</button>`
          ).join('')}
        </div>
        <input type="time" id="bh-sp-jam" class="bh-sp-time" value="${esc(stCap.jam)}" aria-label="${esc(tr('Jam mulai'))}">
      </div>
    ` : ''}

    ${j === 'catatan' ? `
      <label class="bh-sp-chk">
        <input type="checkbox" id="bh-sp-open-ed" ${stCap.bukaEditor ? 'checked' : ''}>
        <span>${esc(tr('Langsung buka di Editor setelah disimpan'))}</span>
      </label>
    ` : ''}

    <div class="bh-sp-cap-foot">
      <span class="bh-sp-cap-hint">${esc(j === 'catatan' ? tr('Tersimpan rapi ke Inbox Cerdas') : tr('Langsung muncul di kartu Agenda Beranda'))}</span>
      <button type="button" class="bh-sp-save" data-sp-simpan>${ico('bolt')}<span>${esc(tr('Simpan'))}</span></button>
    </div>
  </div>`;
}

function submitTangkapCepat() {
  if (overlayEl?.pengingat) return simpanPengingat();
  const inp = document.getElementById('bh-sp-cap-in');
  const teks = (inp ? inp.value : stCap.teks).trim();
  if (!teks) { toast(tr('Tulis sesuatu terlebih dahulu')); inp?.focus(); return; }

  if (stCap.jenis === 'catatan') {
    const n = tangkapCepat({ teks, jenis: 'catatan' });
    stCap.teks = '';
    onSelesaiCb?.();
    tutupSpotlight();
    if (stCap.bukaEditor && n) openNote(n.id);
    else toast(tr('Catatan cepat disimpan ke Inbox'));
  } else if (stCap.jenis === 'todo') {
    simpanTugasCepat({ teks, tenggat: stCap.tenggat, jam: stCap.jam });
    stCap.teks = '';
    onSelesaiCb?.();
    tutupSpotlight();
    toast(tr('Tugas ditambahkan ke Agenda'));
  } else {
    const hariGeser = stCap.tenggat === 'besok' ? 1 : 0;
    if (!simpanAgendaCepat({ judul: teks.split('\n')[0], hariGeser, jam: stCap.jam })) {
      toast(tr('Waktu tidak valid'));
      return;
    }
    stCap.teks = '';
    onSelesaiCb?.();
    tutupSpotlight();
    toast(tr('Agenda ditambahkan ke Kalender'));
  }
}

function panelAi() {
  const kar = karakterAktif();
  const draf = overlayEl.drafAi.get(kar.id) || '';
  return `<div class="bh-sp-body sp-tanya">
    <label for="bh-sp-ai-in">${ico('spark')}<span>${esc(tr('Tanya {nama}',{nama:kar.nama}))}</span></label>
    <textarea class="bh-sp-ta" id="bh-sp-ai-in" data-pemilik="${esc(kar.id)}" rows="4" autocomplete="off" placeholder="${esc(tr('Tulis pertanyaan…'))}">${esc(draf)}</textarea>
    <small>${esc(tr('Jawaban akan terbuka di Asisten sesuai pengaturan AI-mu.'))}</small>
    <button type="button" data-sp-kirim ${draf.trim()?'':'disabled'}>${esc(tr('Kirim ke obrolan'))}${ico('arrow')}</button>
  </div>`;
}

function kirimAi() {
  const input = overlayEl?.querySelector('#bh-sp-ai-in');
  const teks = input?.value.trim();
  if (!teks || modeAktif!=='ai') return;
  const karakterId = input.dataset.pemilik;
  if (karakterAktif().id!==karakterId) return renderModalIsi(true);
  tutupSpotlight();
  bukaAsistenDenganPesan(teks,{karakterId});
}

function renderModalIsi(fokusInput = false) {
  if (!overlayEl) return;
  if (fokusIdx >= daftarAksiDom.length) fokusIdx = 0;

  overlayEl.stopDikte?.();
  const box = overlayEl.querySelector('.bh-sp-box');
  if (!box) return;

  box.innerHTML = `
    <div class="bh-sp-head">
      <div class="bh-sp-tabs" role="group" aria-label="${esc(tr('Pilihan Spotlight'))}">
        ${[['cari','search',tr('Cari')],['tangkap','plus',tr('Buat')],['ai','spark',tr('Tanya AI')]].map(([id,ikon,label])=>`
          <button type="button" class="bh-sp-tab${modeAktif===id?' on':''}" data-sp-mode="${id}" aria-pressed="${modeAktif===id}">${ico(ikon)}<span>${esc(label)}</span></button>`).join('')}
      </div>
      <button type="button" class="bh-sp-x" data-sp-mic aria-label="${esc(tr('Dikte'))}" aria-pressed="false">${ico('mic')}</button>
      <button type="button" class="bh-sp-x" data-sp-tutup data-tutup aria-label="${esc(tr('Tutup'))}">${ico('x')}</button>
    </div>

    ${modeAktif === 'cari' ? `
      <div class="bh-sp-inbar">
        <span class="bh-sp-in-ico">${ico('spark')}</span>
        <input id="bh-sp-in" type="search" autocomplete="off" spellcheck="false" enterkeyhint="search"
          placeholder="${esc(tr('Cari di Hara…'))}"
          value="${esc(queryAktif)}" aria-label="${esc(tr('Cari di Hara'))}">
        ${queryAktif ? `<button type="button" class="bh-sp-in-clr" data-sp-clr-in aria-label="${esc(tr('Hapus teks'))}">${ico('x')}</button>` : ''}
      </div>
      <div class="bh-sp-body" id="bh-sp-body">${renderHasilCari()}</div>
    ` : modeAktif==='ai' ? panelAi() : `<div class="bh-sp-body">${renderFormTangkap()}</div>`}
  `;

  if (fokusInput) {
    requestAnimationFrame(() => {
      if (!box.isConnected) return;
      const target = document.getElementById(modeAktif === 'cari' ? 'bh-sp-in' : modeAktif==='ai' ? 'bh-sp-ai-in' : overlayEl.pengingat ? 'bh-sp-judul' : 'bh-sp-cap-in');
      if (target) {
        target.focus();
        if (target.setSelectionRange) {
          const len = target.value.length;
          target.setSelectionRange(len, len);
        }
      }
    });
  }
}

function segarkanDaftarCariSaja(asinkron = false) {
  if (!asinkron) fokusIdx = 0;
  const body = document.getElementById('bh-sp-body');
  if (body) {
    const posisi = asinkron ? body.scrollTop : 0;
    const aktif = asinkron && body.contains(document.activeElement);
    const lama = asinkron && (aktif || fokusIdx>0) && body.querySelector(aktif?':focus':'.on[data-sp-idx]');
    const label = lama?.textContent;
    body.innerHTML = renderHasilCari();
    body.scrollTop = posisi;
    if (label) {
      const target = [...body.querySelectorAll('[data-sp-idx]')].find(x=>x.textContent===label);
      if (target) {
        fokusIdx = Number(target.dataset.spIdx);
        perbaruiSorotanFokus();
        if (aktif) target.focus({preventScroll:true});
      }
    }
  }
  const inbar = overlayEl?.querySelector('.bh-sp-inbar');
  if (inbar) {
    const adaClr = inbar.querySelector('[data-sp-clr-in]');
    if (queryAktif && !adaClr) {
      inbar.insertAdjacentHTML('beforeend', `<button type="button" class="bh-sp-in-clr" data-sp-clr-in aria-label="${esc(tr('Hapus teks'))}">${ico('x')}</button>`);
    } else if (!queryAktif && adaClr) {
      adaClr.remove();
    }
  }
}

function perbaruiSorotanFokus() {
  if (!overlayEl) return;
  overlayEl.querySelectorAll('[data-sp-idx]').forEach(el => {
    const aktif = Number(el.dataset.spIdx) === fokusIdx;
    el.classList.toggle('on', aktif);
    if (aktif) el.scrollIntoView?.({ block: 'nearest' });
  });
}

export function bukaSpotlight({ mode = 'cari', jenisAwal = null, onBerandaBerubah = null } = {}) {
  if (document.querySelector('#bh-root[data-privat]')) return;
  tutupSpotlight();
  if (mode==='tangkap' && ['agenda','catatan'].includes(jenisAwal)) {
    if (stCap.teks.trim() && stCap.jenis!==jenisAwal) {
      toast(tr('Selesaikan draf sebelumnya terlebih dahulu.'));
    } else if (!stCap.teks.trim()) {
      Object.assign(stCap,{jenis:jenisAwal,jam:'',tenggat:'hari'});
    }
  }
  modeAktif = ['tangkap','ai'].includes(mode) ? mode : 'cari';
  queryAktif = '';
  fokusIdx = 0;
  onSelesaiCb = onBerandaBerubah;
  fiturDaftar = kumpulkanFitur();

  const bg = document.createElement('div');
  bg.id = 'bh-sp-bg';
  bg.className = 'bh-sp-bg';
  bg.setAttribute('role', 'dialog');
  bg.setAttribute('aria-modal', 'true');
  bg.setAttribute('aria-label', tr('Spotlight & Tangkap Cepat'));
  bg.innerHTML = '<div class="bh-sp-box"></div>';

  // Teruskan variabel aksen dari root Beranda agar modal otomatis serasi warna!
  const rootBh = document.getElementById('bh-root');
  if (rootBh) {
    const cs = rootBh.style;
    if (cs.getPropertyValue('--bh-aksen')) bg.style.setProperty('--bh-aksen', cs.getPropertyValue('--bh-aksen'));
    if (cs.getPropertyValue('--bh-aksen-rgb')) bg.style.setProperty('--bh-aksen-rgb', cs.getPropertyValue('--bh-aksen-rgb'));
  }

  bg.drafAi = new Map();
  bg.pemicu = document.activeElement;
  const viewport = window.visualViewport;
  if (viewport) {
    const ukur = () => {
      bg.style.top = `${viewport.offsetTop}px`;
      bg.style.height = `${viewport.height}px`;
    };
    ukur();
    viewport.addEventListener('resize',ukur);
    viewport.addEventListener('scroll',ukur);
    bg.lepasViewport = () => {
      viewport.removeEventListener('resize',ukur);
      viewport.removeEventListener('scroll',ukur);
    };
  }
  bg.classList.toggle('sp-hemat',!!rootBh?.classList.contains('bh-gerak-hemat'));
  overlayEl = bg;
  bg.lepasKembali = daftarkanPenanganKembali(()=>{ tutupSpotlight(); return true; });
  document.body.appendChild(bg);
  renderModalIsi(true);

  // Muat daftar proyek Studio Piksel secara asinkron tanpa menunda pembukaan modal
  daftarProyekPiksel().then(list => {
    if (overlayEl !== bg) return;
    cachePiksel = Array.isArray(list) ? list : [];
    if (overlayEl && modeAktif === 'cari' && queryAktif.trim()) segarkanDaftarCariSaja(true);
  }).catch(() => { if (overlayEl === bg) cachePiksel = []; });

  bg.addEventListener('click', e => {
    if (e.target === bg || e.target.closest('[data-sp-tutup]')) { tutupSpotlight(); return; }

    if (e.target.closest('[data-sp-mic]')) return dikteSpotlight(bg,lokAktif());
    bg.stopDikte?.();
    if (e.target.closest('[data-sp-kirim]')) return kirimAi();
    const modeBtn = e.target.closest('[data-sp-mode]');
    if (modeBtn) {
      modeAktif = modeBtn.dataset.spMode;
      fokusIdx = 0;
      renderModalIsi(true);
      return;
    }

    if (e.target.closest('[data-sp-clr-in]')) {
      queryAktif = '';
      const inp = document.getElementById('bh-sp-in');
      if (inp) { inp.value = ''; inp.focus(); }
      segarkanDaftarCariSaja();
      return;
    }

    if (e.target.closest('[data-sp-clr-riwayat]')) {
      hapusRiwayat();
      segarkanDaftarCariSaja();
      return;
    }

    const histBtn = e.target.closest('[data-sp-isi]');
    if (histBtn) {
      queryAktif = histBtn.dataset.spIsi;
      const inp = document.getElementById('bh-sp-in');
      if (inp) { inp.value = queryAktif; inp.focus(); }
      segarkanDaftarCariSaja();
      return;
    }

    const idxBtn = e.target.closest('[data-sp-idx]');
    if (idxBtn) {
      const idx = Number(idxBtn.dataset.spIdx);
      jalankanAksiItem(daftarAksiDom[idx]);
      return;
    }

    const kindBtn = e.target.closest('[data-sp-kind]');
    if (kindBtn) {
      const ta = document.getElementById('bh-sp-cap-in');
      if (ta) stCap.teks = ta.value;
      stCap.jenis = kindBtn.dataset.spKind;
      renderModalIsi(true);
      return;
    }

    const tgBtn = e.target.closest('[data-sp-tg]');
    if (tgBtn) {
      const ta = document.getElementById('bh-sp-cap-in');
      if (ta) stCap.teks = ta.value;
      stCap.tenggat = tgBtn.dataset.spTg;
      renderModalIsi(false);
      return;
    }

    if (e.target.closest('[data-sp-kembali]')) {
      bg.pengingat = null;
      renderModalIsi(true);
      return;
    }
    if (e.target.closest('[data-sp-simpan]')) {
      submitTangkapCepat();
    }
  });

  bg.addEventListener('input', e => {
    bg.stopDikte?.();
    if (e.target.id==='bh-sp-judul') bg.pengingat.judul = e.target.value;
    else if (e.target.id==='bh-sp-waktu') bg.pengingat.waktu = e.target.value;
    else if (e.target.id==='bh-sp-ai-in') {
      bg.drafAi.set(e.target.dataset.pemilik,e.target.value);
      bg.querySelector('[data-sp-kirim]').disabled = !e.target.value.trim();
    } else if (e.target.id === 'bh-sp-in') {
      queryAktif = e.target.value;
      segarkanDaftarCariSaja();
    } else if (e.target.id === 'bh-sp-cap-in') {
      stCap.teks = e.target.value;
    } else if (e.target.id === 'bh-sp-jam') {
      stCap.jam = e.target.value;
    }
  });

  bg.addEventListener('change', e => {
    if (e.target.id === 'bh-sp-open-ed') stCap.bukaEditor = !!e.target.checked;
  });

  bg.addEventListener('keydown', e => {
    if (e.isComposing || e.keyCode===229) return;
    if (e.key === 'Escape') { e.preventDefault(); tutupSpotlight(); return; }
    if (e.key === 'Tab') {
      const urut = [...bg.querySelectorAll('button,input,textarea,select,a[href]')]
        .filter(el=>!el.disabled && el.tabIndex>=0 && el.getClientRects().length);
      const pertama = urut[0], terakhir = urut.at(-1);
      if (pertama && e.target === (e.shiftKey ? pertama : terakhir)) {
        e.preventDefault();
        (e.shiftKey ? terakhir : pertama).focus();
      }
      return;
    }
    if (modeAktif === 'cari' && e.target.id==='bh-sp-in') {
      if (e.key === 'ArrowDown' && daftarAksiDom.length) {
        e.preventDefault();
        fokusIdx = (fokusIdx + 1) % daftarAksiDom.length;
        perbaruiSorotanFokus();
      } else if (e.key === 'ArrowUp' && daftarAksiDom.length) {
        e.preventDefault();
        fokusIdx = (fokusIdx - 1 + daftarAksiDom.length) % daftarAksiDom.length;
        perbaruiSorotanFokus();
      } else if (e.key === 'Enter' && daftarAksiDom[fokusIdx]) {
        e.preventDefault();
        jalankanAksiItem(daftarAksiDom[fokusIdx]);
      }
    } else if (modeAktif==='ai' && e.target.id==='bh-sp-ai-in' && (e.ctrlKey || e.metaKey) && e.key==='Enter') {
      e.preventDefault();
      kirimAi();
    } else if (modeAktif === 'tangkap' && (e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      submitTangkapCepat();
    }
  });
}

let globalTerpasang = false;
export function pasangSpotlightBeranda({ onBerandaBerubah = null } = {}) {
  if (globalTerpasang) return;
  globalTerpasang = true;

  document.addEventListener('click', e => {
    const btn = e.target.closest?.('[data-bh-sp]');
    if (!btn) return;
    const cmd = btn.dataset.bhSp;
    if (cmd === 'buka-cari') bukaSpotlight({ mode: 'cari', onBerandaBerubah });
    else if (cmd === 'buka-ai') bukaSpotlight({mode:'ai',onBerandaBerubah});
    else if (cmd === 'buka-tangkap') bukaSpotlight({ mode: 'tangkap', onBerandaBerubah });
  });

  document.addEventListener('keydown', e => {
    if (cur !== 'home' || document.querySelector('#bh-root[data-privat],#bh-atur-bg,.ka-kabar[open]')) return;
    const tag = (e.target?.tagName || '').toUpperCase();
    const sedangKetik = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (spotlightTerbuka()) tutupSpotlight();
      else bukaSpotlight({ mode: 'cari', onBerandaBerubah });
      return;
    }
    if (!sedangKetik && !spotlightTerbuka() && e.key === '/') {
      e.preventDefault();
      bukaSpotlight({ mode: 'cari', onBerandaBerubah });
    }
  });
}
