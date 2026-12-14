/* Tool Registry Terpadu untuk Asisten Karakter Hara.
   - Satu pintu kontrol seluruh ekosistem Hara: Musik, Catatan, Kalender & Tugas,
     Studio Foto, Studio Piksel, Renamer, Sistem (Tema/Bahasa/Navigasi), Kalkulator, & Ringkasan.
   - Siap dipakai oleh Otak Instan 0 MB (Fase 1) maupun JSON Tool Calling `Qwen3.5 2B` (Fase 4).
   - Aksi destruktif (`destruktif: true`) WAJIB melewati konfirmasi 1-ketuk sebelum dijalankan. */

import { state, save } from '../core/store.js?v=20261214231653';
import { go } from '../core/router.js?v=20261214231653';
import { t as tr, setBahasa, bahasaSekarang, terjemahStatis } from '../core/i18n.js?v=20261214231653';
import { modeSekarang, toggle as toggleTema, terapkan as terapkanTema } from '../core/theme.js?v=20261214231653';
import { esc } from '../core/dom.js?v=20261214231653';
import { makeNote, makeBlock } from '../notes/note-model.js?v=20261214231653';
import { openNote, findNote, hapusNoteDariList } from '../notes/model.js?v=20261214231653';
import {
  normalisasiAcara, timestampDariDinding,
} from '../notes/kalender-acara-murni.js?v=20261214231653';
import { jadwalkan as jadwalkanPengingatKalender } from '../notes/kalender-pengingat.js?v=20261214231653';
import * as M from '../musik/mesin.js?v=20261214231653';
import * as S from '../musik/simpan.js?v=20261214231653';
import * as A from '../musik/aksi.js?v=20261214231653';
import * as T from '../musik/tidur.js?v=20261214231653';
import * as EQ from '../musik/eq.js?v=20261214231653';
import { PRESET_EQ, NAMA_PRESET_EQ } from '../musik/logika.js?v=20261214231653';
import {
  cariVaultLokal, catatanTerlihat, ringkasTeksCatatan, agendaPadaTanggal,
  daftarTugasTerbuka, kumpulkanLivingContext, isoDariDate, zonaLokal,
} from './rag-lokal.js?v=20261214231653';
import { cariWebPublik, bacaHalamanWeb } from './cari-web.js?v=20261214231653';

/* Evaluasi ekspresi aritmetika aman (recursive descent parser — 0% eval/Function). */
export function hitungEkspresiAman(ekspresi) {
  let s = String(ekspresi || '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/,/g, '.')
    .replace(/(\d+(?:\.\d+)?)%/g, '($1/100)')
    .replace(/\s+/g, '');
  if (!s || !/^[0-9+\-*/().^]+$/.test(s)) return null;
  if (s.length > 140) return null;

  let pos = 0;
  const peek = () => s[pos];
  const eat = ch => (s[pos] === ch ? (pos++, true) : false);

  function parseExpr() {
    let val = parseTerm();
    if (val === null) return null;
    while (peek() === '+' || peek() === '-') {
      const op = s[pos++];
      const rhs = parseTerm();
      if (rhs === null) return null;
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  }

  function parseTerm() {
    let val = parsePow();
    if (val === null) return null;
    while (peek() === '*' || peek() === '/') {
      const op = s[pos++];
      const rhs = parsePow();
      if (rhs === null) return null;
      if (op === '/' && rhs === 0) return null;
      val = op === '*' ? val * rhs : val / rhs;
    }
    return val;
  }

  function parsePow() {
    let val = parseUnary();
    if (val === null) return null;
    if (eat('^')) {
      const rhs = parsePow();
      if (rhs === null) return null;
      val = Math.pow(val, rhs);
    }
    return val;
  }

  function parseUnary() {
    if (eat('+')) return parseUnary();
    if (eat('-')) {
      const v = parseUnary();
      return v === null ? null : -v;
    }
    if (eat('(')) {
      const v = parseExpr();
      if (v === null || !eat(')')) return null;
      return v;
    }
    const awal = pos;
    let titik = false;
    while (pos < s.length && ((s[pos] >= '0' && s[pos] <= '9') || (s[pos] === '.' && !titik))) {
      if (s[pos] === '.') titik = true;
      pos++;
    }
    if (pos === awal) return null;
    const num = Number(s.slice(awal, pos));
    return Number.isFinite(num) ? num : null;
  }

  const hasil = parseExpr();
  if (hasil === null || pos !== s.length || !Number.isFinite(hasil)) return null;
  return Math.round(hasil * 1e10) / 1e10;
}

export function formatAngka(n) {
  if (!Number.isFinite(n)) return '0';
  return Number.isInteger(n)
    ? n.toLocaleString('id-ID')
    : n.toLocaleString('id-ID', { maximumFractionDigits: 6 });
}

function geserIsoHari(offset = 0, dasar = new Date()) {
  const d = new Date(dasar.getFullYear(), dasar.getMonth(), dasar.getDate() + offset);
  return isoDariDate(d);
}

const LAYAR_INFO = Object.freeze({
  home:          { nama: 'Beranda' },
  notes:         { nama: 'Catatan' },
  task:          { nama: 'Tugas & Kalender' },
  rem:           { nama: 'Pengingat' },
  search:        { nama: 'Cari Catatan' },
  tags:          { nama: 'Tag' },
  arsip:         { nama: 'Arsip' },
  trash:         { nama: 'Sampah' },
  musik:         { nama: 'Musik' },
  'musik-daftar':{ nama: 'Daftar Putar Musik' },
  'musik-eq':    { nama: 'Ekualiser Musik' },
  'musik-antrean': { nama: 'Antrean Musik' },
  foto:          { nama: 'Studio Foto' },
  pixel:         { nama: 'Studio Piksel' },
  renamer:       { nama: 'Ganti Nama Massal' },
  ujian:         { nama: 'Persiapan Ujian' },
  set:           { nama: 'Pengaturan' },
  asisten:       { nama: 'Asisten Hara' },
  'asisten-studio': { nama: 'Character Studio Pro' },
  'asisten-lab': { nama: 'Lab Latihan & Memori' },
  'asisten-mesin': { nama: 'Mesin AI Offline' },
});

const REGISTRY = new Map();

function daftar(def) {
  REGISTRY.set(def.id, def);
}

/* ── 1. MUSIK ───────────────────────────────────────────────────────────── */

daftar({
  id: 'musik_kontrol',
  nama: 'Kontrol Pemutar Musik',
  kategori: 'musik',
  deskripsi: 'Putar, jeda, lanjut ke lagu berikutnya, sebelumnya, atau ulang dari awal.',
  destruktif: false,
  params: { aksi: 'putar | jeda | toggle | berikutnya | sebelumnya | ulang' },
  async jalankan({ aksi = 'toggle' }) {
    const k = M.keadaan();
    if (aksi === 'jeda') {
      if (!k.bermain) return { ok: true, teks: tr('Musik memang sudah dalam keadaan terjeda.'), aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }] };
      M.jeda();
      return { ok: true, teks: tr('Musik sudah dijeda.'), aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }] };
    }
    if (aksi === 'putar') {
      if (k.id) await M.putar();
      else await A.lanjutkanAtauMulai();
      const kini = M.keadaan();
      const lagu = kini.id ? S.laguById(kini.id) : null;
      return {
        ok: true,
        teks: lagu
          ? tr('Memutar "{judul}".', { judul: lagu.nama })
          : tr('Pemutar musik diaktifkan.'),
        aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
      };
    }
    if (aksi === 'berikutnya') {
      await A.gantiLagu(1);
      const lagu = M.keadaan().id ? S.laguById(M.keadaan().id) : null;
      return {
        ok: true,
        teks: lagu ? tr('Lanjut ke lagu "{judul}".', { judul: lagu.nama }) : tr('Pindah ke lagu berikutnya.'),
        aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
      };
    }
    if (aksi === 'sebelumnya') {
      await A.gantiLagu(-1);
      const lagu = M.keadaan().id ? S.laguById(M.keadaan().id) : null;
      return {
        ok: true,
        teks: lagu ? tr('Kembali ke lagu "{judul}".', { judul: lagu.nama }) : tr('Pindah ke lagu sebelumnya.'),
        aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
      };
    }
    if (aksi === 'ulang') {
      M.seek(0);
      if (!k.bermain && k.id) await M.putar();
      return { ok: true, teks: tr('Lagu diulang dari awal.'), aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }] };
    }
    await A.togglePutarUtama();
    const bermain = M.keadaan().bermain;
    return {
      ok: true,
      teks: bermain ? tr('Musik diputar kembali.') : tr('Musik dijeda.'),
      aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
    };
  },
});

daftar({
  id: 'musik_cari_putar',
  nama: 'Cari & Putar Lagu / Daftar Putar',
  kategori: 'musik',
  deskripsi: 'Mencari lagu atau daftar putar di pustaka lokal Hara lalu memutarnya.',
  destruktif: false,
  params: { kueri: 'string', favorit: 'boolean' },
  async jalankan({ kueri = '', favorit = false }) {
    const semua = S.daftarLagu() || [];
    if (!semua.length) {
      return {
        ok: false,
        teks: tr('Pustaka musik Hara masih kosong. Impor atau pindai lagu dulu di layar Musik.'),
        aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
      };
    }
    if (favorit) {
      const fav = semua.filter(l => l.favorit);
      if (!fav.length) {
        return {
          ok: false,
          teks: tr('Belum ada lagu yang ditandai favorit di pustaka musikmu.'),
          aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
        };
      }
      const pilihan = fav[0];
      await A.mainkanLagu(pilihan.id, { putar: true });
      return {
        ok: true,
        teks: tr('Memutar lagu favorit "{judul}" ({jumlah} favorit tersedia).', { judul: pilihan.nama, jumlah: fav.length }),
        aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
      };
    }

    const hasil = cariVaultLokal(kueri, { batasCatatan: 0, batasAgenda: 0, batasTugas: 0, batasLagu: 5 });
    if (hasil.playlist.length && (!hasil.lagu.length || hasil.playlist[0].skor >= hasil.lagu[0].skor)) {
      const pl = hasil.playlist[0];
      await A.mainkanDaftar(pl.id, 0);
      return {
        ok: true,
        teks: tr('Memutar daftar putar "{nama}".', { nama: pl.nama }),
        aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
      };
    }
    if (!hasil.lagu.length) {
      return {
        ok: false,
        teks: tr('Tidak ada lagu atau daftar putar yang cocok dengan "{kueri}".', { kueri }),
        aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Lihat Pustaka Musik') }],
      };
    }
    const utama = hasil.lagu[0];
    await A.mainkanLagu(utama.id, { putar: true });
    const aksi = [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }];
    for (const lain of hasil.lagu.slice(1, 3)) {
      aksi.push({ jenis: 'putar-lagu', target: lain.id, label: `▶ ${lain.nama}` });
    }
    return {
      ok: true,
      teks: tr('Memutar "{judul}"{artis}.', {
        judul: utama.nama,
        artis: utama.artis ? ` — ${utama.artis}` : '',
      }),
      aksi,
    };
  },
});

daftar({
  id: 'musik_atur_audio',
  nama: 'Atur Tempo & Nada Musik',
  kategori: 'musik',
  deskripsi: 'Mengubah tempo (50%–200%), pitch/nada (-12 sampai +12 semitone), atau mereset ke normal.',
  destruktif: false,
  params: { tempoPersen: 'number?', pitch: 'number?', reset: 'boolean?' },
  async jalankan({ tempoPersen = null, pitch = null, reset = false }) {
    const id = M.keadaan().id;
    if (reset) {
      M.setTempo(1);
      M.setPitch(0);
      if (id) S.simpanAtur(id, { ...S.aturLagu(id), tempo: 1, pitch: 0 });
      return {
        ok: true,
        teks: tr('Tempo dikembalikan ke 100% dan nada ke 0 semitone.'),
        aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
      };
    }
    const bagian = [];
    const patch = id ? { ...S.aturLagu(id) } : {};
    if (typeof tempoPersen === 'number' && Number.isFinite(tempoPersen)) {
      const persen = Math.max(50, Math.min(200, Math.round(tempoPersen)));
      const t = Math.round((persen / 100) * 100) / 100;
      M.setTempo(t);
      patch.tempo = t;
      bagian.push(tr('tempo {persen}%', { persen }));
    }
    if (typeof pitch === 'number' && Number.isFinite(pitch)) {
      const p = Math.max(-12, Math.min(12, Math.round(pitch)));
      M.setPitch(p);
      patch.pitch = p;
      const tanda = p > 0 ? `+${p}` : `${p}`;
      bagian.push(tr('nada {nada} semitone', { nada: tanda }));
    }
    if (id && bagian.length) S.simpanAtur(id, patch);
    return {
      ok: bagian.length > 0,
      teks: bagian.length
        ? tr('Audio musik diatur ke {detail}.', { detail: bagian.join(' & ') })
        : tr('Sebutkan nilai tempo (misal 115%) atau nada (misal +2).'),
      aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
    };
  },
});

daftar({
  id: 'musik_sleep_timer',
  nama: 'Sleep Timer Musik',
  kategori: 'musik',
  deskripsi: 'Menyalakan pengatur waktu tidur musik dalam menit tertentu, akhir lagu, atau membatalkannya.',
  destruktif: false,
  params: { menit: 'number?', akhirLagu: 'boolean?', batal: 'boolean?' },
  async jalankan({ menit = null, akhirLagu = false, batal = false }) {
    if (batal) {
      T.batalTidur();
      return { ok: true, teks: tr('Sleep timer musik dibatalkan.') };
    }
    if (akhirLagu) {
      T.mulaiTidur({ mode: 'lagu' });
      return { ok: true, teks: tr('Musik akan berhenti otomatis setelah lagu ini selesai.') };
    }
    const m = Math.max(1, Math.min(240, Math.round(Number(menit) || 30)));
    T.mulaiTidur({ mode: 'waktu', menit: m });
    return {
      ok: true,
      teks: tr('Sleep timer disetel {menit} menit. Musik akan memudar pelan sebelum berhenti.', { menit: m }),
      aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
    };
  },
});

daftar({
  id: 'musik_eq_preset',
  nama: 'Preset Ekualiser Musik',
  kategori: 'musik',
  deskripsi: 'Mengaktifkan preset ekualiser bawaan Hara (Datar, Bass, Vokal, Terang, Rock, Pop, Klub, Akustik).',
  destruktif: false,
  params: { preset: 'datar | bass | vokal | terang | rock | pop | klub | akustik' },
  async jalankan({ preset = 'datar' }) {
    const kunci = String(preset || '').toLowerCase();
    if (!PRESET_EQ[kunci]) {
      return {
        ok: false,
        teks: tr('Preset EQ yang tersedia: Datar, Bass, Vokal, Terang, Rock, Pop, Klub, Akustik.'),
      };
    }
    const baru = EQ.ubahEq({ aktif: true, bypass: false, gain: [...PRESET_EQ[kunci]] });
    M.setEq(baru);
    return {
      ok: true,
      teks: tr('Ekualiser diatur ke preset "{nama}".', { nama: tr(NAMA_PRESET_EQ[kunci]) }),
      aksi: [{ jenis: 'buka-layar', target: 'musik-eq', label: tr('Buka Ekualiser') }],
    };
  },
});

daftar({
  id: 'musik_antre',
  nama: 'Tambah Lagu ke Antrean',
  kategori: 'musik',
  deskripsi: 'Menambahkan lagu tertentu ke antrean putar berikutnya.',
  destruktif: false,
  params: { kueri: 'string' },
  async jalankan({ kueri = '' }) {
    const hasil = cariVaultLokal(kueri, { batasCatatan: 0, batasAgenda: 0, batasTugas: 0, batasLagu: 3 });
    if (!hasil.lagu.length) {
      return { ok: false, teks: tr('Lagu "{kueri}" tidak ditemukan di pustaka musik.', { kueri }) };
    }
    const lagu = hasil.lagu[0];
    A.putarBerikutnya(lagu.id);
    return {
      ok: true,
      teks: tr('"{judul}" ditambahkan untuk diputar berikutnya.', { judul: lagu.nama }),
      aksi: [{ jenis: 'buka-layar', target: 'musik-antrean', label: tr('Lihat Antrean') }],
    };
  },
});

/* ── 2. CATATAN ─────────────────────────────────────────────────────────── */

daftar({
  id: 'catatan_buat',
  nama: 'Buat Catatan Baru',
  kategori: 'catatan',
  deskripsi: 'Membuat catatan baru di Vault Catatan Hara dengan judul dan isi atau daftar poin.',
  destruktif: false,
  params: { judul: 'string', isi: 'string?', jenis: 'paragraph | todo?' },
  async jalankan({ judul = '', isi = '', jenis = 'paragraph' }) {
    const j = String(judul || '').trim() || tr('Catatan dari Asisten');
    const baris = String(isi || '')
      .split(/\n|;\s*/)
      .map(x => x.trim())
      .filter(Boolean);
    const blocks = baris.length
      ? baris.map(b => makeBlock({ type: jenis === 'todo' ? 'todo' : 'paragraph', content: esc(b) }))
      : [makeBlock({ type: 'paragraph', content: '' })];

    const n = makeNote({ title: j, blocks });
    state.notes.unshift(n);
    save();
    return {
      ok: true,
      noteId: n.id,
      teks: baris.length
        ? tr('Catatan "{judul}" berhasil dibuat dengan {jumlah} baris isi.', { judul: n.title, jumlah: baris.length })
        : tr('Catatan "{judul}" berhasil dibuat.', { judul: n.title }),
      aksi: [{ jenis: 'buka-catatan', target: n.id, label: tr('Buka "{judul}"', { judul: n.title }) }],
    };
  },
});

daftar({
  id: 'catatan_tambah_isi',
  nama: 'Tambahkan Isi ke Catatan',
  kategori: 'catatan',
  deskripsi: 'Menambahkan paragraf atau tugas baru ke dalam catatan yang sudah ada.',
  destruktif: false,
  params: { targetJudul: 'string', isi: 'string', jenis: 'paragraph | todo?' },
  async jalankan({ targetJudul = '', isi = '', jenis = 'paragraph' }) {
    const teksIsi = String(isi || '').trim();
    if (!teksIsi) return { ok: false, teks: tr('Isi yang ingin ditambahkan masih kosong.') };
    const hasil = cariVaultLokal(targetJudul, { batasCatatan: 3, batasAgenda: 0, batasTugas: 0, batasLagu: 0 });
    const cocok = hasil.catatan[0];
    if (!cocok) {
      return { ok: false, teks: tr('Catatan "{judul}" tidak ditemukan (atau sedang terkunci).', { judul: targetJudul }) };
    }
    const n = findNote(cocok.id);
    if (!n || !catatanTerlihat(n)) {
      return { ok: false, teks: tr('Catatan tidak dapat diakses saat ini.') };
    }
    if (!Array.isArray(n.blocks)) n.blocks = [];
    n.blocks.push(makeBlock({ type: jenis === 'todo' ? 'todo' : 'paragraph', content: esc(teksIsi) }));
    n.updated = Date.now();
    save();
    return {
      ok: true,
      teks: tr('Berhasil menambahkan "{isi}" ke catatan "{judul}".', { isi: teksIsi, judul: n.title || tr('Tanpa judul') }),
      aksi: [{ jenis: 'buka-catatan', target: n.id, label: tr('Buka "{judul}"', { judul: n.title || tr('Tanpa judul') }) }],
    };
  },
});

daftar({
  id: 'catatan_cari',
  nama: 'Cari Catatan',
  kategori: 'catatan',
  deskripsi: 'Mencari catatan di Vault Hara (menghormati catatan terkunci & sampah).',
  destruktif: false,
  params: { kueri: 'string' },
  async jalankan({ kueri = '' }) {
    const hasil = cariVaultLokal(kueri, { batasCatatan: 5, batasAgenda: 0, batasTugas: 0, batasLagu: 0 });
    if (!hasil.catatan.length) {
      return {
        ok: true,
        teks: tr('Belum ada catatan yang cocok dengan "{kueri}".', { kueri }),
        aksi: [{ jenis: 'buka-layar', target: 'notes', label: tr('Lihat Semua Catatan') }],
      };
    }
    const baris = hasil.catatan.map((c, i) =>
      `${i + 1}. **${c.judul}**${c.cuplikan ? `\n   ${c.cuplikan}` : ''}`
    ).join('\n');
    return {
      ok: true,
      teks: `${tr('Menemukan {jumlah} catatan yang cocok dengan "{kueri}":', { jumlah: hasil.catatan.length, kueri })}\n\n${baris}`,
      aksi: hasil.catatan.slice(0, 4).map(c => ({
        jenis: 'buka-catatan',
        target: c.id,
        label: c.judul,
      })),
    };
  },
});

daftar({
  id: 'catatan_ringkas',
  nama: 'Ringkas Catatan',
  kategori: 'catatan',
  deskripsi: 'Membuat ringkasan cepat dari catatan berdasarkan judul atau catatan terbaru.',
  destruktif: false,
  params: { kueri: 'string?' },
  async jalankan({ kueri = '' }) {
    let target = null;
    if (kueri && kueri.trim()) {
      const hasil = cariVaultLokal(kueri, { batasCatatan: 2, batasAgenda: 0, batasTugas: 0, batasLagu: 0 });
      if (hasil.catatan[0]) target = findNote(hasil.catatan[0].id);
    } else {
      const buka = state.openId ? findNote(state.openId) : null;
      if (buka && catatanTerlihat(buka)) target = buka;
      else target = (state.notes || []).find(n => catatanTerlihat(n) && !n.archived) || null;
    }
    if (!target || !catatanTerlihat(target)) {
      return { ok: false, teks: tr('Belum ada catatan yang bisa diringkas.') };
    }
    const ringkas = ringkasTeksCatatan(target, 3);
    const judul = target.title || tr('Tanpa judul');
    return {
      ok: true,
      teks: ringkas
        ? `${tr('Ringkasan "{judul}":', { judul })}\n\n${ringkas}`
        : tr('Catatan "{judul}" masih kosong sehingga belum bisa diringkas.', { judul }),
      aksi: [{ jenis: 'buka-catatan', target: target.id, label: tr('Buka "{judul}"', { judul }) }],
    };
  },
});

daftar({
  id: 'catatan_hapus',
  nama: 'Hapus Catatan (ke Sampah)',
  kategori: 'catatan',
  deskripsi: 'Memindahkan sebuah catatan ke Sampah. Aksi destruktif — wajib konfirmasi pengguna.',
  destruktif: true,
  params: { kueri: 'string', noteId: 'string?' },
  ringkasKonfirmasi({ kueri = '', noteId = '' }) {
    const n = noteId ? findNote(noteId) : null;
    if (n && catatanTerlihat(n)) {
      return tr('Pindahkan catatan "{judul}" ke Sampah?', { judul: n.title || tr('Tanpa judul') });
    }
    const hasil = cariVaultLokal(kueri, { batasCatatan: 1, batasAgenda: 0, batasTugas: 0, batasLagu: 0 });
    const target = hasil.catatan[0];
    return target
      ? tr('Pindahkan catatan "{judul}" ke Sampah?', { judul: target.judul })
      : tr('Pindahkan catatan yang cocok dengan "{kueri}" ke Sampah?', { kueri });
  },
  async jalankan({ kueri = '', noteId = '' }) {
    let target = noteId ? findNote(noteId) : null;
    if (!target && kueri) {
      const hasil = cariVaultLokal(kueri, { batasCatatan: 1, batasAgenda: 0, batasTugas: 0, batasLagu: 0 });
      if (hasil.catatan[0]) target = findNote(hasil.catatan[0].id);
    }
    if (!target || !catatanTerlihat(target)) {
      return { ok: false, teks: tr('Catatan yang ingin dihapus tidak ditemukan.') };
    }
    const judul = target.title || tr('Tanpa judul');
    hapusNoteDariList(target.id);
    return {
      ok: true,
      teks: tr('Catatan "{judul}" dipindahkan ke Sampah. Kamu masih bisa memulihkannya dari layar Sampah.', { judul }),
      aksi: [{ jenis: 'buka-layar', target: 'trash', label: tr('Buka Sampah') }],
    };
  },
});

/* ── 3. KALENDER & TUGAS ────────────────────────────────────────────────── */

daftar({
  id: 'kalender_tambah_agenda',
  nama: 'Tambah Agenda Kalender',
  kategori: 'kalender',
  deskripsi: 'Menambahkan agenda baru ke Kalender Hara pada tanggal dan jam tertentu.',
  destruktif: false,
  params: { judul: 'string', tanggalIso: 'YYYY-MM-DD', jam: 'HH:MM?', durasiMenit: 'number?' },
  async jalankan({ judul = '', tanggalIso = '', jam = '', durasiMenit = 60 }) {
    const j = String(judul || '').trim();
    if (!j) return { ok: false, teks: tr('Sebutkan nama agenda yang ingin dijadwalkan.') };
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(tanggalIso) ? tanggalIso : geserIsoHari(0);
    const zona = zonaLokal();
    let acara = null;
    if (jam && /^\d{2}:\d{2}$/.test(jam)) {
      const mulai = timestampDariDinding(iso, jam, zona);
      const durasi = Math.max(15, Math.min(720, Number(durasiMenit) || 60));
      const selesai = mulai !== null ? mulai + durasi * 60 * 1000 : null;
      if (mulai !== null && selesai !== null) {
        acara = normalisasiAcara({
          judul: j, sepanjangHari: false, mulai, selesai, zonaWaktu: zona, kategori: 'personal',
        });
      }
    }
    if (!acara) {
      acara = normalisasiAcara({
        judul: j, sepanjangHari: true, tanggalMulai: iso, tanggalAkhir: iso, zonaWaktu: zona, kategori: 'personal',
      });
    }
    if (!acara) return { ok: false, teks: tr('Gagal menyusun data agenda.') };
    if (!Array.isArray(state.acaraKalender)) state.acaraKalender = [];
    state.acaraKalender.push(acara);
    save();
    try { jadwalkanPengingatKalender(); } catch { /* aman di lingkungan test */ }
    return {
      ok: true,
      acaraId: acara.id,
      teks: jam
        ? tr('Agenda "{judul}" dijadwalkan pada {tanggal} pukul {jam}.', { judul: j, tanggal: iso, jam })
        : tr('Agenda "{judul}" dijadwalkan pada {tanggal} (sepanjang hari).', { judul: j, tanggal: iso }),
      aksi: [{ jenis: 'buka-layar', target: 'task', label: tr('Buka Kalender & Tugas') }],
    };
  },
});

daftar({
  id: 'kalender_lihat_jadwal',
  nama: 'Lihat Jadwal Kalender & Tugas',
  kategori: 'kalender',
  deskripsi: 'Menampilkan agenda kalender dan tugas terbuka untuk hari ini, besok, atau 7 hari ke depan.',
  destruktif: false,
  params: { rentang: 'hari_ini | besok | minggu' },
  async jalankan({ rentang = 'hari_ini' }, ctx) {
    const kini = ctx?.sekarang instanceof Date ? ctx.sekarang : new Date();
    const bagian = [];
    if (rentang === 'minggu') {
      let total = 0;
      for (let i = 0; i < 7; i++) {
        const iso = geserIsoHari(i, kini);
        const list = agendaPadaTanggal(iso);
        if (list.length) {
          total += list.length;
          bagian.push(`**${iso}**\n` + list.map(a => `• ${a.judul} (${a.waktuLabel})`).join('\n'));
        }
      }
      if (!total) bagian.push(tr('Tidak ada agenda kalender selama 7 hari ke depan.'));
    } else {
      const iso = geserIsoHari(rentang === 'besok' ? 1 : 0, kini);
      const list = agendaPadaTanggal(iso);
      const judulRentang = rentang === 'besok' ? tr('Jadwal besok ({tanggal}):', { tanggal: iso }) : tr('Jadwal hari ini ({tanggal}):', { tanggal: iso });
      if (list.length) {
        bagian.push(`${judulRentang}\n` + list.map(a => `• **${a.judul}** — ${a.waktuLabel}${a.lokasi ? ` · ${a.lokasi}` : ''}`).join('\n'));
      } else {
        bagian.push(rentang === 'besok'
          ? tr('Belum ada agenda kalender untuk besok ({tanggal}).', { tanggal: iso })
          : tr('Belum ada agenda kalender untuk hari ini ({tanggal}).', { tanggal: iso }));
      }
    }

    const tugas = daftarTugasTerbuka({ termasukSelesai: false });
    if (tugas.length) {
      bagian.push(`\n${tr('Tugas terbuka ({jumlah}):', { jumlah: tugas.length })}\n` +
        tugas.slice(0, 5).map(t => `• [ ] ${t.teks} _(${t.noteJudul})_`).join('\n'));
    }

    return {
      ok: true,
      teks: bagian.join('\n'),
      aksi: [{ jenis: 'buka-layar', target: 'task', label: tr('Buka Kalender & Tugas') }],
    };
  },
});

daftar({
  id: 'tugas_tambah',
  nama: 'Tambah Tugas (To-Do)',
  kategori: 'kalender',
  deskripsi: 'Menambahkan item tugas baru (dengan tenggat opsional) ke catatan tugas Hara.',
  destruktif: false,
  params: { teks: 'string', tanggalIso: 'YYYY-MM-DD?', jam: 'HH:MM?' },
  async jalankan({ teks = '', tanggalIso = '', jam = '' }) {
    const isi = String(teks || '').trim();
    if (!isi) return { ok: false, teks: tr('Sebutkan isi tugas yang ingin ditambahkan.') };
    let awalan = '';
    if (tanggalIso && /^\d{4}-\d{2}-\d{2}$/.test(tanggalIso)) {
      awalan = tanggalIso + (jam && /^\d{2}:\d{2}$/.test(jam) ? ` ${jam}` : '');
    }
    const baris = awalan ? `${awalan} ${isi}` : isi;
    /* Cari catatan "Daftar Tugas" yang ada agar tugas tidak tercecer. */
    let target = (state.notes || []).find(n => catatanTerlihat(n) && !n.archived && /^(daftar tugas|to-?do|tasks?)$/i.test((n.title || '').trim()));
    if (!target) {
      target = makeNote({
        title: tr('Daftar Tugas'),
        blocks: [makeBlock({ type: 'todo', content: esc(baris) })],
      });
      state.notes.unshift(target);
    } else {
      if (!Array.isArray(target.blocks)) target.blocks = [];
      target.blocks.push(makeBlock({ type: 'todo', content: esc(baris) }));
      target.updated = Date.now();
    }
    save();
    return {
      ok: true,
      teks: awalan
        ? tr('Tugas "{isi}" ditambahkan dengan tenggat {tenggat}.', { isi, tenggat: awalan })
        : tr('Tugas "{isi}" berhasil ditambahkan ke "{judul}".', { isi, judul: target.title }),
      aksi: [
        { jenis: 'buka-layar', target: 'task', label: tr('Lihat Tugas') },
        { jenis: 'buka-catatan', target: target.id, label: target.title },
      ],
    };
  },
});

daftar({
  id: 'tugas_selesai',
  nama: 'Tandai Tugas Selesai',
  kategori: 'kalender',
  deskripsi: 'Menandai item to-do yang cocok sebagai selesai.',
  destruktif: false,
  params: { kueri: 'string' },
  async jalankan({ kueri = '' }) {
    const hasil = cariVaultLokal(kueri, { batasCatatan: 0, batasAgenda: 0, batasTugas: 5, batasLagu: 0 });
    const terbuka = hasil.tugas.find(x => !x.selesai);
    if (!terbuka) {
      return { ok: false, teks: tr('Tidak menemukan tugas terbuka yang cocok dengan "{kueri}".', { kueri }) };
    }
    const n = findNote(terbuka.noteId);
    const blok = n?.blocks?.find(b => b.id === terbuka.blockId);
    if (!blok) return { ok: false, teks: tr('Tugas tidak ditemukan di catatan.') };
    blok.meta = { ...(blok.meta || {}), checked: true, done: Date.now() };
    n.updated = Date.now();
    save();
    return {
      ok: true,
      teks: tr('Mantap! Tugas "{isi}" sudah ditandai selesai.', { isi: terbuka.teks }),
      aksi: [{ jenis: 'buka-catatan', target: n.id, label: terbuka.noteJudul }],
    };
  },
});

/* ── 4. NAVIGASI, SISTEM, KALKULATOR, & RINGKASAN ───────────────────────── */

daftar({
  id: 'navigasi_buka',
  nama: 'Buka Layar Hara',
  kategori: 'sistem',
  deskripsi: 'Membuka fitur atau layar mana saja di dalam Hara (Beranda, Catatan, Musik, Studio Foto, Studio Piksel, Renamer, Pengaturan, dll).',
  destruktif: false,
  params: { layar: 'string' },
  async jalankan({ layar = 'home' }) {
    const info = LAYAR_INFO[layar];
    if (!info) {
      return { ok: false, teks: tr('Layar "{layar}" tidak dikenal.', { layar }) };
    }
    try { go(layar); } catch { /* aman bila router belum siap di tes unit */ }
    return {
      ok: true,
      layar,
      teks: tr('Membuka layar {nama}.', { nama: tr(info.nama) }),
      aksi: [{ jenis: 'buka-layar', target: layar, label: tr('Buka {nama}', { nama: tr(info.nama) }) }],
    };
  },
});

daftar({
  id: 'sistem_tema',
  nama: 'Ubah Tema Terang / Gelap',
  kategori: 'sistem',
  deskripsi: 'Mengubah tema aplikasi Hara ke mode gelap, mode terang, atau menukarnya.',
  destruktif: false,
  params: { mode: 'dark | light | toggle' },
  async jalankan({ mode = 'toggle' }) {
    let akhir = modeSekarang();
    if (mode === 'toggle') {
      akhir = toggleTema();
    } else if (mode === 'dark' || mode === 'light') {
      if (modeSekarang() !== mode) akhir = toggleTema();
      else terapkanTema();
    }
    return {
      ok: true,
      mode: akhir,
      teks: akhir === 'dark' ? tr('Tema Hara diubah ke mode gelap.') : tr('Tema Hara diubah ke mode terang.'),
    };
  },
});

daftar({
  id: 'sistem_bahasa',
  nama: 'Ubah Bahasa Antarmuka',
  kategori: 'sistem',
  deskripsi: 'Mengganti bahasa antarmuka Hara ke Indonesia (id), Inggris (en), atau Jepang (ja).',
  destruktif: false,
  params: { bahasa: 'id | en | ja' },
  async jalankan({ bahasa = 'id' }) {
    const kode = ['id', 'en', 'ja'].includes(bahasa) ? bahasa : 'id';
    await setBahasa(kode);
    try { terjemahStatis(document); } catch { /* lingkungan non-DOM */ }
    const label = kode === 'id' ? 'Bahasa Indonesia' : (kode === 'en' ? 'English' : '日本語');
    return {
      ok: true,
      bahasa: bahasaSekarang(),
      teks: tr('Bahasa antarmuka diubah ke {bahasa}.', { bahasa: label }),
      segarLayar: true,
    };
  },
});

daftar({
  id: 'kalkulator',
  nama: 'Kalkulator Presisi',
  kategori: 'utilitas',
  deskripsi: 'Menghitung operasi matematika secara presisi dan offline.',
  destruktif: false,
  params: { ekspresi: 'string' },
  async jalankan({ ekspresi = '' }) {
    const hasil = hitungEkspresiAman(ekspresi);
    if (hasil === null) {
      return { ok: false, teks: tr('Ekspresi matematika "{ekspresi}" belum bisa dihitung.', { ekspresi }) };
    }
    return {
      ok: true,
      hasil,
      teks: `\`${ekspresi}\` = **${formatAngka(hasil)}**`,
    };
  },
});

daftar({
  id: 'hara_ringkasan',
  nama: 'Ringkasan Harian & Statistik Hara',
  kategori: 'konteks',
  deskripsi: 'Menyajikan ringkasan agenda hari ini, tugas terbuka, musik yang diputar, dan statistik lokal.',
  destruktif: false,
  params: {},
  async jalankan(_args, ctx) {
    const lc = ctx?.livingContext || kumpulkanLivingContext();
    const baris = [
      `**${tr('Ringkasan Hari Ini')}** (${lc.waktuIso} · ${lc.jamLabel})`,
    ];
    if (lc.agendaHariIni.length) {
      baris.push(`\n• **${tr('Agenda hari ini')} (${lc.agendaHariIni.length}):** ` +
        lc.agendaHariIni.slice(0, 3).map(a => `${a.judul} (${a.waktuLabel})`).join(', '));
    } else {
      baris.push(`\n• **${tr('Agenda hari ini')}:** ${tr('kosong, waktumu cukup leluasa.')}`);
    }
    baris.push(`• **${tr('Tugas terbuka')}:** ${lc.tugasAktif.length}` +
      (lc.tugasAktif.length ? ` — ${lc.tugasAktif.slice(0, 2).map(x => x.teks).join('; ')}` : ''));
    if (lc.musikAktif) {
      baris.push(`• **${tr('Musik')}:** ${lc.musikAktif.bermain ? '▶' : '⏸'} ${lc.musikAktif.judul}`);
    }
    if (lc.moodHariIni) {
      baris.push(`• **${tr('Mood hari ini')}:** ${lc.moodHariIni}`);
    }
    baris.push(`• **${tr('Pustaka lokal')}:** ${lc.statistik.catatan} ${tr('catatan')} · ${lc.statistik.agendaTotal} ${tr('agenda')} · ${lc.statistik.lagu} ${tr('lagu')}`);
    return {
      ok: true,
      teks: baris.join('\n'),
      aksi: [
        { jenis: 'buka-layar', target: 'task', label: tr('Buka Kalender & Tugas') },
        { jenis: 'buka-layar', target: 'notes', label: tr('Buka Catatan') },
      ],
    };
  },
});

/* ── 7. MODE ONLINE OPSIONAL (WEB SEARCH PUBLIK — OFF BY DEFAULT) ───────── */

daftar({
  id: 'web_search',
  nama: 'Pencarian Web Publik',
  kategori: 'web',
  deskripsi: 'Cari info terbaru di web publik (hanya aktif jika pengguna menyalakan Mode Online Opsional).',
  destruktif: false,
  params: { kueri: 'kata kunci pencarian publik', batas: '1..6 (opsional)' },
  async jalankan({ kueri = '', batas = 4 } = {}) {
    const res = await cariWebPublik(kueri, { batas });
    if (!res.ok) {
      return {
        ok: false,
        teks: res.diblokirOffline
          ? tr('Mode Online sedang dimatikan (Offline Murni). Nyalakan Online Search di Karakter & Privasi bila kamu mengizinkan pencarian web.')
          : (res.pesan || tr('Pencarian web belum berhasil.')),
        aksi: res.diblokirOffline ? [{ jenis: 'aktifkan-web', target: 'minta', label: tr('Aktifkan Cari Web') }] : [],
      };
    }
    if (!res.sumber.length) {
      return { ok: true, teks: tr('Tidak ditemukan hasil web publik untuk "{kueri}".', { kueri }), sumberWeb: [], aksi: [] };
    }
    const baris = [tr('Hasil pencarian web untuk **"{kueri}"**:', { kueri })];
    res.sumber.forEach((s, i) => {
      baris.push(`${i + 1}. **${s.judul}** _(${s.domain})_${s.cuplikan ? ` — ${s.cuplikan}` : ''}`);
    });
    return {
      ok: true,
      teks: baris.join('\n'),
      sumberWeb: res.sumber,
      aksi: [],
    };
  },
});

daftar({
  id: 'baca_halaman',
  nama: 'Baca Ringkas Halaman Web',
  kategori: 'web',
  deskripsi: 'Membaca cuplikan teks dari satu tautan web publik (hanya saat Mode Online aktif).',
  destruktif: false,
  params: { url: 'URL https:// publik' },
  async jalankan({ url = '' } = {}) {
    const res = await bacaHalamanWeb(url, { maksKarakter: 2200 });
    if (!res.ok) {
      return { ok: false, teks: res.pesan || tr('Gagal membaca halaman web.'), aksi: [] };
    }
    return {
      ok: true,
      teks: `${tr('Cuplikan halaman')} (${res.url}):\n${res.teks.slice(0, 900)}`,
      sumberWeb: [{ judul: res.url, url: res.url, domain: new URL(res.url).hostname, cuplikan: res.teks.slice(0, 180) }],
      aksi: [],
    };
  },
});

/* ── API PUBLIK TOOL REGISTRY ───────────────────────────────────────────── */

/* Tool bertipe observasi/baca: hasil teksnya dikembalikan ke Agentic Loop agar AI dapat
   membaca data asli Hara lalu memutuskan langkah berikutnya atau menyusun jawaban final. */
const TOOL_OBSERVASI = new Set([
  'catatan_cari',
  'catatan_ringkas',
  'catatan_baca',
  'kalender_lihat',
  'kalender_cari_slot',
  'ringkasan_hari',
  'web_search',
  'baca_halaman',
  'kalkulator',
  'sistem_kesehatan_penyimpanan',
  'musik_wrapped',
  'renamer_pratinjau',
]);

export function adalahToolObservasi(id) {
  return TOOL_OBSERVASI.has(String(id || ''));
}

export function daftarSkemaTools() {
  return [...REGISTRY.values()].map(t => ({
    id: t.id,
    nama: t.nama,
    kategori: t.kategori,
    deskripsi: t.deskripsi,
    destruktif: !!t.destruktif,
    observasi: TOOL_OBSERVASI.has(t.id),
    params: t.params,
  }));
}

/* Konversi parameter ringkas Hara ('string', 'number?', 'gelap|terang') ke JSON Schema OpenAI Function Calling. */
function konversiParamKeJsonSchema(rawSpec = '') {
  const spec = String(rawSpec || 'string').trim();
  const opsional = spec.endsWith('?') || /opsional/i.test(spec);
  const bersih = spec.replace(/\?$/, '').trim();
  if (/^number$/i.test(bersih) || /^menit/i.test(bersih) || /^durasi/i.test(bersih)) {
    return { schema: { type: 'number', description: bersih }, opsional };
  }
  if (/^boolean$/i.test(bersih)) {
    return { schema: { type: 'boolean', description: bersih }, opsional };
  }
  if (bersih.includes('|') && !bersih.includes(' ')) {
    const enumList = bersih.split('|').map(x => x.trim()).filter(Boolean);
    return { schema: { type: 'string', enum: enumList }, opsional };
  }
  return { schema: { type: 'string', description: bersih || 'string' }, opsional };
}

/* Daftar tool dalam format Native OpenAI Function Calling (`tools` payload). */
export function daftarToolsOpenAi({ izinkanWeb = false } = {}) {
  const out = [];
  for (const t of REGISTRY.values()) {
    if (!izinkanWeb && t.kategori === 'web') continue;
    const properties = {};
    const required = [];
    const params = t.params && typeof t.params === 'object' ? t.params : {};
    for (const [k, v] of Object.entries(params)) {
      const { schema, opsional } = konversiParamKeJsonSchema(v);
      properties[k] = schema;
      if (!opsional) required.push(k);
    }
    out.push({
      type: 'function',
      function: {
        name: t.id,
        description: `${t.deskripsi}${t.destruktif ? ' (Destruktif: butuh konfirmasi 1-ketuk pengguna)' : ''}`,
        parameters: {
          type: 'object',
          properties,
          ...(required.length ? { required } : {}),
        },
      },
    });
  }
  return out;
}

export function ambilTool(id) {
  return REGISTRY.get(id) || null;
}

export async function jalankanTool(id, args = {}, opsi = {}) {
  const tool = REGISTRY.get(id);
  if (!tool) {
    return { ok: false, teks: tr('Perintah "{id}" tidak tersedia.', { id }) };
  }
  const wajibKonfirmasi = !!tool.destruktif && opsi.konfirmasiDestruktif !== false && !opsi.sudahKonfirmasi;
  if (wajibKonfirmasi) {
    const ringkasan = typeof tool.ringkasKonfirmasi === 'function'
      ? tool.ringkasKonfirmasi(args)
      : tr('Konfirmasi jalankan aksi "{nama}"?', { nama: tool.nama });
    return {
      ok: true,
      butuhKonfirmasi: true,
      konfirmasi: {
        tool: tool.id,
        args: { ...args },
        ringkasan,
        status: 'menunggu',
      },
      teks: ringkasan,
      aksi: [],
    };
  }
  try {
    return await tool.jalankan(args, opsi.ctx || {});
  } catch (e) {
    return {
      ok: false,
      teks: tr('Terjadi kendala saat menjalankan {nama}: {galat}', {
        nama: tool.nama,
        galat: e?.message || 'error',
      }),
    };
  }
}
