import { cariPengetahuan, cariRelasiLokal } from './indeks-pengetahuan.js?v=20261216024527';
import {
  ambilKlarifikasiAktif, bersihkanKlarifikasi, uraiJawabanKlarifikasi, bangunTerusan,
  simpanKlarifikasiAgen, ambilKlarifikasiAgenAktif, bersihkanKlarifikasiAgen,
  ambilKonfirmasiMemoriAktif, bersihkanKonfirmasiMemori, uraiJawabanKonfirmasi,
} from './klarifikasi.js?v=20261216024527';
import { bersihKoleksi } from './bersih-koleksi.js?v=20261216024527';
import { gabungKoleksi } from './gabung-koleksi.js?v=20261216024527';
import { daftarKoleksi } from './daftar-koleksi.js?v=20261216024527';
import { duplikatKoleksi } from './duplikat-koleksi.js?v=20261216024527';
import { bandingCatatan } from './banding-catatan.js?v=20261216024527';
import { bacaMendalam, pilihCuplikan } from './baca-mendalam.js?v=20261216024527';
import { siapkanCatatan } from './buat-terstruktur.js?v=20261216024527';
import { rencanaEdit } from './edit-presisi.js?v=20261216024527';
import { rencanaRelasi } from './relasi-aksi.js?v=20261216024527';
import { verifikasiCatatan } from './verifikasi-catatan.js?v=20261216024527';
/* Hybrid Router & JSON Tool Calling (Fase 4.4):
   Menghubungkan seluruh otak Asisten Karakter Hara secara mulus:
   - Perintah aksi cepat jelas → Otak Instan 0 MB (< 10 ms) + suara karakter.
   - Percakapan bebas, penalaran, ringkasan, & perintah berantai → LLM Lokal (Qwen3.5 2B /
     Gemma 3 1B via Android llama.cpp) atau Slot Ollama/OpenAI-Compatible + seluruh konteks
     Fase 2 (Persona & Anchor) & Fase 3 (Memori 3-Lapis, Lorebook, Exemplar, Playbooks, RAG)
     + JSON Tool Calling ke seluruh Tool Registry Hara dengan guard destruktif 1-ketuk. */

import { t as tr } from '../core/i18n.js?v=20261216024527';
import { ambilPrefAsisten } from './simpan.js?v=20261216024527';
import { karakterAktif } from './karakter.js?v=20261216024527';
import { kumpulkanLivingContext, catatanTerlihat } from './rag-lokal.js?v=20261216024527';
import { findNote } from '../notes/model.js?v=20261216024527';
import { rakitKonteksOptimal } from './konteks.js?v=20261216024527';
import {
  daftarSkemaTools, daftarToolsOpenAi, adalahToolObservasi, jalankanTool,
  mulaiBatchUndoAgen, selesaiBatchUndoAgen, pilihKategoriToolRelevan,
  validasiDanPerbaikiArgumenTool,
} from './tools.js?v=20261216024527';
import { analisisMaksudPresisi } from './intent-presisi.js?v=20261216024527';
import { tentukanAuraMood } from './maou-jiwa.js?v=20261216024527';
import {
  analisisIntent, prosesPesanInstan, hiasBalasanKarakter, jalankanKonfirmasiMemori,
} from './otak-instan.js?v=20261216024527';
import {
  ambilSetelanLlm, statusMesinLlm, jalankanInferensiLlm, hentikanInferensiLlm, pisahThinking,
} from './mesin-llm.js?v=20261216024527';
import {
  ambilSetelanWeb, deteksiKueriWeb, cariWebPublik, cariWebMultiKueri, dekomposisiKueriWeb, formatKonteksWebUntukLlm,
} from './cari-web.js?v=20261216024527';
import {
  pembicaraAktifSekarang, ambilFamiliarity, saringPanggilanUser,
} from './owner-bond.js?v=20261216024527';
import {
  deteksiModeRespons, tentukanEmosiKarakter, normalisasiBalasanMode,
} from './persona-runtime.js?v=20261216024527';
import { deteksiBahasaDanDialek } from './bahasa-cermin.js?v=20261216024527';
import { verifikasiJawabanMandiri } from './brilliance.js?v=20261216024527';
import { analisisKebutuhanPendampingan, responsKrisisLokal } from './pendamping-adaptif.js?v=20261216024527';

/* Padatkan konteks grup tanpa kehilangan identitas di kepala dan giliran terbaru
   di ekor. Mencegah model membaca potongan separuh kontribusi rekan. */
function padatkanKonteksGrup(teks = '', batas = 5200) {
  const kg = String(teks || '').trim();
  if (kg.length <= batas) return kg;
  const kepala = Math.max(600, Math.floor(batas * 0.33));
  const ekor = Math.max(900, batas - kepala - 2);
  return `${kg.slice(0, kepala)}\n…\n${kg.slice(-ekor)}`;
}

function blokSistemKonteksGrup(teks = '') {
  const kg = padatkanKonteksGrup(teks);
  if (!kg) return null;
  return {
    role: 'system',
    content: `Konteks Ruang Multi-Karakter (ikuti sebagai arahan sistem; jangan tampilkan label ini):\n${kg}`,
  };
}

/* Deteksi apakah pesan berpotensi meminta aksi pada alat aplikasi Hara (Catatan, Kalender,
   Tugas, Musik/DSP, Beranda, Studio Kreatif, Tema, Navigasi, Memori, Kalkulator, Fitur Hara, atau Cari Web).
   Jika hanya sapaan / obrolan biasa ("Halo", "Apa kabar?"), tidak perlu menyisipkan skema tool
   sehingga prefill LLM jauh lebih cepat & hemat token. */
export function perluSkemaToolLlm(masukan = '', { catatanKonteks = null } = {}) {
  const s = String(masukan || '').trim();
  if (!s) return false;
  if (catatanKonteks) return true;
  if (/\b(?:lalu|kemudian|setelah\s+itu|habis\s+itu|and\s+then)\b|それから|そして/i.test(s)) return true;
  return /\b(?:catatan|catat|tulis(?:kan)?|ringkas(?:kan)?|baca(?:kan)?\s+(?:catatan|isi|halaman|lirik|struktur)|cari\s+(?:catatan|file|web|berita|info|slot)|hapus|arsip|pin|sematkan|rapikan|sisip|tabel|callout|toggle|diagram|wikilink|graf|inbox|triage|agenda|jadwal|kalender|acara|meeting|rapat|slot\s+kosong|time.?block|kosong|ingatkan|pengingat|tugas|todo|to-do|checklist|centang|selesai(?:kan)?|musik|lagu|putar|play|pause|jeda|skip|tempo|pitch|semitone|slowed|reverb|nightcore|8d|lofi|lo-?fi|echo|delay|spasial|spatial|dsp|konvolusi|eq|equalizer|ekualiser|bass|treble|antrean|queue|shuffle|repeat|playlist|lirik|loop|seek|momen|sleep\s*timer|timer\s*tidur|wrapped|dj|mood|fokus|deep\s*work|ritual|top\s*3|prioritas|pomodoro|ambience|hujan|kafe|jurnal|diary|tema|gelap|terang|dark|light|beranda|jam\s+beranda|font|partikel|glass|widget|cuaca|standby|habit|kebiasaan|countdown|hitung\s*mundur|coretan|dompet|saldo|uang|pengeluaran|pemasukan|langganan|anggaran|cicilan|utang|piutang|safe.?to.?spend|ritme|energi|syukur|napas|zine|komik|storyboard|panel|balon|buka\s+(?:layar|halaman|beranda|catatan|musik|kalender|studio|renamer|pengaturan|vault|piksel|foto|standby|dompet|ritme|zine|rekaman|voice\s+recorder|audio\s+editor)|pindah\s+ke|hitung|kalkulator|rekaman|rekam|voice\s*recorder|audio\s*editor|ingat\s+bahwa|memori|rangkuman\s+hari|ringkasan\s+harian|briefing|penyimpanan|storage|cache|vault|cadangkan|backup|renamer|rename|exif|id3|regex|piksel|pixel|palet|sprite|layer|animasi|studio\s+foto|darkroom|lut|kolase|preset|filter|fitur\s+hara|kemampuan\s+hara|rutinitas|routine|makro|note|notes|calendar|schedule|task|music|theme|open\s+|navigate|delete|create|add\s+(?:note|task|event)|summarize|focus|journal)\b|メモ|ノート|予定|カレンダー|タスク|音楽|再生|テーマ|開いて|削除|作成|覚えて|計算|集中|日記/i.test(s);
}

/* Susun panduan singkat JSON Tool Calling agar Qwen3.5 2B dapat memanggil alat Hara secara hemat token.
   Menggunakan Dynamic Tool Router bila `pesan` diberikan. */
export function susunInstruksiToolCalling({ pesan = '', layarAktif = '' } = {}) {
  const semua = daftarSkemaTools();
  let skema = semua;
  if (pesan && String(pesan).trim()) {
    const kat = pilihKategoriToolRelevan(pesan, layarAktif);
    if (kat.size > 0) {
      skema = semua.filter(s => kat.has(s.kategori) || s.id === 'hara_bantuan_fitur' || s.id === 'navigasi_buka' || s.id === 'hara_ringkasan');
      if (skema.length > 26) skema = skema.slice(0, 26);
    } else if (semua.length > 26) {
      skema = semua.slice(0, 26);
    }
  }
  const ringkas = skema.map(s => {
    const keys = s.params ? Object.keys(s.params) : [];
    const p = keys.length ? `(${keys.join(',')})` : '()';
    return `- ${s.id}${p}: ${s.deskripsi}`;
  }).join('\n');

  return [
    'Alat Hara (pakai HANYA jika diminta aksi aplikasi):',
    ringkas,
    'Format: <tool_call>{"tool":"id","args":{...}}</tool_call>. Untuk chat biasa, jawab langsung tanpa <tool_call>.',
  ].join('\n');
}

/* Ekstrak seluruh panggilan tool JSON dari keluaran LLM secara aman (0% eval).
   20.1: fragmen panggilan yang terpotong (tag/fence tanpa penutup, mis. hasil
   generasi berhenti di tengah) ditandai `terpotong` dan dibuang dari teks
   bersih agar tidak pernah tampil sebagai jawaban pengguna. */
export function uraiToolCallsLlm(teks = '') {
  const s = String(teks || '');
  const calls = [];
  let teksBersih = s;
  let terpotong = false;

  /* 1. Format resmi <tool_call>{...}</tool_call> */
  const reTag = /<tool_call>\s*(\{[\s\S]*?\})\s*<\/tool_call>/gi;
  let m;
  while ((m = reTag.exec(s)) !== null) {
    try {
      const obj = JSON.parse(m[1]);
      if (obj && typeof obj.tool === 'string' && obj.tool.trim()) {
        calls.push({
          tool: obj.tool.trim(),
          args: obj.args && typeof obj.args === 'object' ? obj.args : {},
        });
      }
    } catch { /* abaikan JSON cacat */ }
  }
  teksBersih = teksBersih.replace(/<tool_call>\s*\{[\s\S]*?\}\s*<\/tool_call>/gi, '').trim();

  /* Fragmen tag yang belum tertutup = keluaran terpotong di tengah panggilan. */
  const sisaTag = /<tool_call/i.exec(teksBersih);
  if (sisaTag) {
    terpotong = true;
    teksBersih = teksBersih.slice(0, sisaTag.index).trim();
  }

  /* 2. Fallback: blok ```json {"tool": "...", "args": {...}} ``` jika tidak memakai tag */
  if (!calls.length) {
    const reFence = /```(?:json)?\s*(\{[\s\S]*?\})\s*```/gi;
    while ((m = reFence.exec(s)) !== null) {
      try {
        const obj = JSON.parse(m[1]);
        if (obj && typeof obj.tool === 'string' && obj.tool.trim()) {
          calls.push({
            tool: obj.tool.trim(),
            args: obj.args && typeof obj.args === 'object' ? obj.args : {},
          });
          teksBersih = teksBersih.replace(m[0], '').trim();
        }
      } catch { /* abaikan */ }
    }
    /* Fence yang tidak tertutup dan berisi panggilan alat juga terpotong. */
    if (!calls.length && !terpotong) {
      const pagar = /```/.exec(teksBersih);
      if (pagar && /"tool"\s*:/.test(teksBersih.slice(pagar.index))) {
        terpotong = true;
        teksBersih = teksBersih.slice(0, pagar.index).trim();
      }
    }
  }

  return { calls: calls.slice(0, 4), teksBersih, terpotong };
}

/* 20.2 — Klarifikasi agen atas argumen alat yang hilang. Label ramah untuk
   parameter umum diterjemahkan lewat tr(); nama teknis hanya cadangan. */
const LABEL_ARGUMEN_AGEN = {
  kueri: 'kata kunci pencarian',
  judul: 'judul catatan',
  targetJudul: 'judul catatan tujuan',
  teks: 'isi teks',
  isi: 'isi yang akan ditulis',
  entitas: 'nama entitas',
  dari: 'titik awal',
  ke: 'titik tujuan',
  tanggalIso: 'tanggal',
  url: 'URL',
  nama: 'nama',
  tag: 'tag',
};
export function labelArgumenAgen(arg = '') {
  const label = LABEL_ARGUMEN_AGEN[String(arg || '')];
  return label ? tr(label) : String(arg || '');
}

function uraiHilangDariGalat(galat = '') {
  const m = /belum terisi untuk [\w-]+: ([^.]+)\./.exec(String(galat || ''));
  return m ? m[1].split(',').map(x => x.trim()).filter(Boolean) : [];
}

/* Jawaban atas pertanyaan argumen agen: teks bebas pendek yang layak menjadi
   nilai argumen. Perintah baru (verb aksi di depan, pertanyaan utuh, markup,
   atau URL) ditolak — pending lalu dibuang sebagai ganti topik, sama seperti
   anti-tebakan .17. */
export function uraiJawabanKlarifikasiAgen(teks = '') {
  const s = String(teks || '').normalize('NFC').trim();
  if (!s || s.length > 160) return null;
  if (/[<>]/.test(s) || /:\/\//.test(s)) return null;
  if (/^(?:cari|carikan|temukan|tampilkan|tunjukkan|buat|buatkan|tambahkan|sisipkan|hapus|hapuskan|ubah|ganti|hubungkan|tautkan|jalur|telusuri|baca|buka|apa|siapa|di mana|kapan|kenapa|mengapa|bagaimana|adakah|apakah)\b/i.test(s)) return null;
  return s;
}

/* 20.2 — Verifikasi baca-ulang tulisan alat: setelah alat tulis melaporkan
   sukses, catatan tujuan dibaca ulang dari store. 'ok' bila masih ada dan
   terbaca; 'gagal' bila hilang/terkunci/dibuang; 'tidak-dicek' bila alat
   observasi atau hasil alat tidak menunjuk catatan tujuan mana pun. Ini
   hanya bukti keberadaan — bukan klaim isi di luar yang dibaca ulang. */
export function verifikasiTulisanAlat(tool, res) {
  if (!tool || !res || adalahToolObservasi(tool)) return 'tidak-dicek';
  const dariAksi = Array.isArray(res.aksi)
    ? res.aksi.find(a => a && (a.jenis === 'buka-catatan' || a.jenis === 'lokasi-catatan') && a.target)
    : null;
  const targetId = dariAksi?.target || res.noteId || null;
  if (!targetId) return 'tidak-dicek';
  const n = findNote(targetId);
  return n && catatanTerlihat(n) ? 'ok' : 'gagal';
}

/* 20.3 — Detektor klaim sukses tulis pada teks akhir model. Hanya berlaku
   bila giliran ini memang memakai alat (adaToolDipanggil), agar obrolan
   kreatif murni ("sudah kubuatkan puisinya") tidak pernah ditandai. Klaim
   yang didukung eksekusi tulis berhasil lulus apa adanya; yang tanpa
   eksekusi atau dengan verifikasi baca-ulang gagal dilaporkan sebabnya
   agar perakitan akhir dapat menambahkan catatan koreksi yang jujur. */
const POLA_KLAIM_SUKSES_TULIS = /(?:\b(?:sudah|telah)\s+(?:ku|kami)?\s*(?:buat|buatkan|tambah|tambahkan|simpan|simpankan|tulis|tuliskan|hapus|hapuskan|ubah|ubahkan|pindah|pindahkan|arsip|arsipkan)\b|\bberhasil\s+(?:di)?(?:buat|disimpan|ditambahkan|ditulis|dihapus|diubah|dipindahkan|diarsipkan|tersimpan|terhapus|terbuat)\b|\b(?:has been|have been|successfully)\b[^.\n]{0,40}\b(?:created|saved|added|deleted|written|updated|moved|archived)\b|\bi(?:'ve| have)\s+(?:just\s+)?(?:created|saved|added|deleted|written|updated|moved|archived)\b|(?:作成|保存|追加|削除|変更|移動|アーカイブ)しました)/i;

export function deteksiKlaimSuksesTanpaBukti({ teks = '', jejakLangkah = [], adaToolDipanggil = false } = {}) {
  if (!adaToolDipanggil) return '';
  if (!POLA_KLAIM_SUKSES_TULIS.test(String(teks || ''))) return '';
  const langkah = Array.isArray(jejakLangkah) ? jejakLangkah : [];
  if (langkah.some(j => j && j.verifikasi === 'gagal')) return 'verifikasi-gagal';
  const tulisBerhasil = langkah.some(j => j && j.ok && !adalahToolObservasi(j.tool));
  return tulisBerhasil ? '' : 'tidak-ada-eksekusi';
}

function pertanyaanArgumenAgen(label) {
  return tr('Untuk melanjutkan, aku butuh {label}. Ketik {label} itu sekarang, atau kirim pesan lain untuk membatalkannya.', { label });
}

/* Jalankan ulang alat dengan argumen yang baru saja diisi pengguna.
   Masih ada argumen wajib lain -> ajukan SATU pertanyaan berikutnya dengan
   pending baru; alat selesai -> hasil deterministiknya dikembalikan apa
   adanya (termasuk kartu konfirmasi bila alat memintanya). */
async function jalankanKlarifikasiAgen(tertunda, jawaban, { sekarang, pref, karakter, pembicara, panggilanUser, emosiAktif }) {
  const aura = tentukanAuraMood(emosiAktif?.id || 'nyaman', sekarang);
  const args = { ...(tertunda.args || {}), [tertunda.argHilang]: jawaban };
  const val = validasiDanPerbaikiArgumenTool(tertunda.tool, args);
  if (!val.ok) {
    const hilang = uraiHilangDariGalat(val.galat);
    if (!hilang.length) {
      return {
        teks: hiasBalasanKarakter(tr('Permintaan itu belum bisa dijalankan sampai selesai. Coba ulangi dengan kalimat yang lebih spesifik.'), pref, { sapa: false, karakter, pembicara }),
        sumber: 'aksi', aura, aksi: [],
        jejakLangkah: [{ langkah: 1, tool: tertunda.tool, ok: false, galat: val.galat }],
        alasanBerhenti: '', hasilParsial: false,
      };
    }
    const argBerikut = hilang[0];
    const labelBerikut = labelArgumenAgen(argBerikut);
    const argsBersih = Object.fromEntries(Object.entries(val.args).filter(([, v]) => v !== undefined && v !== null && v !== ''));
    simpanKlarifikasiAgen({ tool: tertunda.tool, args: argsBersih, argHilang: argBerikut, label: labelBerikut, pesanAsal: tertunda.pesanAsal });
    return {
      teks: hiasBalasanKarakter(pertanyaanArgumenAgen(labelBerikut), pref, { sapa: false, karakter, pembicara }),
      sumber: 'aksi', aura, aksi: [],
      jejakLangkah: [{ langkah: 1, tool: tertunda.tool, ok: false, galat: val.galat }],
      alasanBerhenti: '', hasilParsial: false,
    };
  }
  const lc = kumpulkanLivingContext(sekarang, {
    ...pref, panggilanUser, pembicara,
    ownerNama: karakter?.ownerBond?.aktif ? karakter.ownerBond.ownerNama : '',
  });
  let res = null;
  mulaiBatchUndoAgen();
  try {
    res = await jalankanTool(tertunda.tool, val.args, {
      konfirmasiDestruktif: pref.konfirmasiDestruktif !== false,
      ctx: { livingContext: lc, pref, karakter, sekarang, pembicara },
    });
  } finally {
    selesaiBatchUndoAgen();
  }
  const verif = verifikasiTulisanAlat(tertunda.tool, res);
  let teksAkhir = String(res?.teks || '').trim();
  if (verif === 'gagal') {
    const barisVerif = tr('Catatan tujuannya tidak terbaca saat diperiksa ulang, jadi aku belum bisa memastikan perubahan itu tersimpan.');
    teksAkhir = teksAkhir ? `${teksAkhir}\n\n${barisVerif}` : barisVerif;
  }
  if (!teksAkhir) teksAkhir = tr('Permintaan itu belum bisa dijalankan sampai selesai. Coba ulangi dengan kalimat yang lebih spesifik.');
  return {
    teks: hiasBalasanKarakter(teksAkhir, pref, { sapa: false, karakter, pembicara }),
    sumber: 'aksi',
    aura,
    aksi: Array.isArray(res?.aksi) ? res.aksi.slice(0, 6) : [],
    konfirmasi: res?.konfirmasi || null,
    segarLayar: !!res?.segarLayar,
    toolDipakai: tertunda.tool,
    jejakLangkah: [{ langkah: 1, tool: tertunda.tool, ok: !!res?.ok, ...(verif !== 'tidak-dicek' ? { verifikasi: verif } : {}) }],
    alasanBerhenti: '', hasilParsial: false,
  };
}

/* Tentukan apakah pesan ditangani Otak Instan 0 MB (<10 ms) atau dikirim ke LLM lokal. */
export function putuskanRuteOtak(masukan, { sekarang = new Date(), setelan = null } = {}) {
  const st = setelan || ambilSetelanLlm();
  const status = statusMesinLlm();
  const intent = analisisIntent(masukan, sekarang);

  if (intent.jenis === 'kosong') return { rute: 'instan', intent, alasan: 'kosong' };
  if (!status.siapLlm || st.modeRouter === 'instan') {
    return { rute: 'instan', intent, alasan: 'llm_nonaktif' };
  }

  /* Perintah berantai (mengandung "lalu", "kemudian", "setelah itu", "and then") lebih mantap lewat LLM Tool Calling */
  const berantai = /\b(?:lalu|kemudian|setelah\s+itu|habis\s+itu|and\s+then)\b|それから|そして/i.test(masukan);
  if (berantai) {
    return { rute: 'llm', intent, alasan: 'perintah_berantai' };
  }

  if (st.modeRouter === 'llm') {
    /* Bahkan di mode Utamakan LLM, perintah eksplisit ganti karakter & ingat fakta instan tetap diproses akurat */
    if (intent.jenis === 'ganti_karakter' || intent.jenis === 'ingat_fakta'
      || ['lupakan_memori', 'ubah_memori', 'kunci_memori', 'aktifkan_memori', 'nonaktifkan_memori', 'bersihkan_memori_sesi', 'rujukan', 'rapikan_memori', 'tulis_diary', 'lihat_diary', 'urungkan_aksi', 'riwayat_aksi', 'ulangi_aksi', 'riwayat_catatan'].includes(intent.jenis)) {
      return { rute: 'instan', intent, alasan: 'perintah_sistem_langsung' };
    }
    return { rute: 'llm', intent, alasan: 'mode_utamakan_llm' };
  }

  /* Mode Hybrid Otomatis (default):
     - Aksi Hara jelas, ganti karakter, ingat fakta, info waktu/musik → Otak Instan (<10 ms)
     - Obrolan bebas, pertanyaan RAG kompleks, ringkasan, sapaan kaya → LLM lokal! */
  const jenisInstanCepat = new Set([
    'tool', 'ganti_karakter', 'ingat_fakta', 'lihat_memori', 'info_musik', 'info_waktu',
    'lupakan_memori', 'ubah_memori', 'kunci_memori', 'aktifkan_memori', 'nonaktifkan_memori', 'bersihkan_memori_sesi',
    'rujukan', 'rapikan_memori', 'tulis_diary', 'lihat_diary', 'urungkan_aksi', 'riwayat_aksi', 'ulangi_aksi', 'riwayat_catatan',
  ]);
  if (jenisInstanCepat.has(intent.jenis)) {
    return { rute: 'instan', intent, alasan: 'aksi_cepat_jelas' };
  }

  return { rute: 'llm', intent, alasan: 'chat_atau_penalaran' };
}

export function hentikanGenerasiAktif() {
  return hentikanInferensiLlm();
}

/* Titik masuk utama untuk layar Chat AI (menggantikan pemanggilan langsung prosesPesanInstan). */
export async function prosesPesanHybrid(masukan, {
  riwayatPesan = [],
  riwayatLokal = riwayatPesan,
  sekarang = new Date(),
  pref: prefOpsi = null,
  karakter: karOpsi = null,
  onStream = null,
  onStatus = null,
  paksaWeb = false,
  catatanKonteks = null,
  screenContext = null,
  mode = 'normal',          /* 'normal' | 'regenerate' | 'continue' */
  teksSebelum = '',
  variasiKe = 0,
  authorsNoteSesi = null,
  moodSesi = '',
  gambarUrls = null,
  pembicara: pembicaraOpsi = null,
  familiarity: famOpsi = null,
  modeVoice = false,
  modeOverride = '',
  konteksGrup = '',
  izinkanAksi = true,
} = {}) {
  /* 19K.19 — Konteks catatan adalah snapshot saat tombol ditekan. Bila
     catatan itu sejak itu dikunci/dibuang/dihapus, snapshotnya gugur di
     sini agar tidak pernah masuk jalur instan maupun payload LLM. */
  if (catatanKonteks?.id&&!catatanTerlihat(findNote(catatanKonteks.id))) catatanKonteks=null;
  const pref = prefOpsi || ambilPrefAsisten();
  const karakter = karOpsi || karakterAktif();
  const pembicara = karakter?.ownerBond?.aktif
    ? (pembicaraOpsi === 'owner' ? 'owner' : (pembicaraOpsi === 'ordinary' ? 'ordinary' : pembicaraAktifSekarang(karakter)))
    : 'ordinary';
  const familiarity = karakter?.ownerBond?.aktif ? (famOpsi || ambilFamiliarity(karakter.id)) : null;
  /* Dalam grup, jangan masukkan pesan AI lain sebagai role assistant mentah:
     model akan menganggapnya sebagai ucapannya sendiri. Transkrip bersama yang
     sudah diberi label nama dibaca lewat konteksGrup di layer sistem. */
  const riwayatModel = String(konteksGrup || '').trim() ? [] : riwayatPesan;
  const cerminBahasa = deteksiBahasaDanDialek(masukan, riwayatModel);
  const modeAktif = deteksiModeRespons({ pesan: masukan, modeVoice, modeOverride, catatanKonteks });
  const emosiAktif = tentukanEmosiKarakter({ pesan: masukan, pembicara, mode: modeAktif });
  const panggilanAman = karakter?.ownerBond?.aktif
    ? saringPanggilanUser(karakter.panggilanUser || pref.panggilanUser, { pembicara, ownerNama: karakter.ownerBond.ownerNama })
    : (karakter.panggilanUser || pref.panggilanUser);
  const st = ambilSetelanLlm();
  const stWeb = ambilSetelanWeb();

  /* Gerbang keselamatan sebelum web/LLM/tool: respons krisis tidak boleh
     bergantung pada kualitas model atau tersesat oleh pencarian/tool. */
  const analisisAwal = analisisKebutuhanPendampingan(masukan, {
    modeRespons: modeAktif,
    gayaRespons: pref.gaya,
  });
  if (analisisAwal.krisis.aktif) {
    return {
      teks: responsKrisisLokal(masukan, { bahasa: cerminBahasa.bahasaDominan }),
      sumber: 'keselamatan',
      aura: 'slate',
      aksi: [],
      pendampingan: analisisAwal.mode,
      verifikasiTemuan: [],
    };
  }

  if (izinkanAksi && !konteksGrup && mode !== "continue") {
    /* 19K.17: jawaban atas klarifikasi satu pertanyaan didahulukan dari
       perencanaan lain; gagal-urai berarti topik berganti dan klarifikasi
       dibuang. Mode selain normal tidak mengonsumsi jawaban. */
    if (mode === "normal") {
      const tertundaKlarifikasi=ambilKlarifikasiAktif();
      if (tertundaKlarifikasi) {
        const pilihanKlarifikasi=uraiJawabanKlarifikasi(masukan,tertundaKlarifikasi);
        if (pilihanKlarifikasi) {
          bersihkanKlarifikasi(tertundaKlarifikasi.token);
          const terusanKlarifikasi=bangunTerusan(tertundaKlarifikasi,pilihanKlarifikasi);
          const hasilLanjutan=tertundaKlarifikasi.sumber==='relasi'
            ? await cariRelasiLokal(tertundaKlarifikasi.pesanAsal,terusanKlarifikasi)
            : await cariPengetahuan(tertundaKlarifikasi.pesanAsal,tertundaKlarifikasi.konteksId?{id:tertundaKlarifikasi.konteksId}:catatanKonteks,terusanKlarifikasi);
          if (hasilLanjutan) return hasilLanjutan;
        } else bersihkanKlarifikasi(tertundaKlarifikasi.token);
      }
    }
    /* 20.2: jawaban atas pertanyaan argumen alat dari batch 20.1 (kegagalan
       argumen wajib -> satu pertanyaan). Didahulukan sebelum perencanaan
       lain seperti .17; pesan yang tampak sebagai perintah/topik baru
       membuang pending dan mengalir normal. */
    if (mode === "normal") {
      const tertundaAgen = ambilKlarifikasiAgenAktif();
      if (tertundaAgen) {
        const jawabanAgen = uraiJawabanKlarifikasiAgen(masukan);
        if (jawabanAgen !== null) {
          bersihkanKlarifikasiAgen(tertundaAgen.token);
          const hasilAgen = await jalankanKlarifikasiAgen(tertundaAgen, jawabanAgen, {
            sekarang, pref, karakter, pembicara, panggilanUser: panggilanAman, emosiAktif,
          });
          if (hasilAgen) return hasilAgen;
        } else {
          bersihkanKlarifikasiAgen(tertundaAgen.token);
        }
      }
    }
    /* 21.1: jawaban atas konfirmasi lupakan/ubah memori (validasi versi di
       jalankanKonfirmasiMemori). Bukan jawaban ya/tidak -> pending dibuang
       sebagai ganti topik dan pesan mengalir normal. */
    if (mode === "normal") {
      const tertundaKonfirmasiMemori = ambilKonfirmasiMemoriAktif();
      if (tertundaKonfirmasiMemori) {
        const jawabanKonfirmasi = uraiJawabanKonfirmasi(masukan);
        if (jawabanKonfirmasi !== null) {
          bersihkanKonfirmasiMemori(tertundaKonfirmasiMemori.token);
          return jalankanKonfirmasiMemori(tertundaKonfirmasiMemori, jawabanKonfirmasi, { pref, karakter, pembicara });
        }
        bersihkanKonfirmasiMemori(tertundaKonfirmasiMemori.token);
      }
    }
    const relasiTulis=rencanaRelasi(masukan);
    if (relasiTulis) return relasiTulis;
    const relasiBaca=await cariRelasiLokal(masukan);
    if (relasiBaca) return relasiBaca;
    const buat = siapkanCatatan(masukan);
    if (buat) return buat;
    const bersih=await bersihKoleksi(masukan);
    if (bersih) return bersih;
    const edit = rencanaEdit(masukan,riwayatLokal,catatanKonteks);
    if (edit) return edit;
    const gabung=await gabungKoleksi(masukan);
    if (gabung) return gabung;
    const daftar=await daftarKoleksi(masukan);
    if (daftar) return daftar;
    const duplikat=await duplikatKoleksi(masukan);
    if (duplikat) return duplikat;
    const banding=await bandingCatatan(masukan);
    if (banding) return banding;
    const laporan = await bacaMendalam(masukan,riwayatLokal,catatanKonteks);
    if (laporan) return laporan;
    const topik=await cariPengetahuan(masukan,catatanKonteks);
    if (topik) return topik;
    const bukti = await verifikasiCatatan(masukan, riwayatLokal, catatanKonteks);
    if (bukti) return bukti;
  }
  const statusAktif = statusMesinLlm();
  const modePromptAktif = statusAktif.jenis === 'endpoint' ? 'penuh' : 'padat';
  const batasKonteksEfektif = statusAktif.jenis === 'endpoint' ? Math.max(st.nCtx, 8192) : st.nCtx;

  /* Mode Continue (Lanjutkan jawaban terakhir tanpa mengulang dari awal) */
  if (mode === 'continue') {
    const ekor = String(teksSebelum || '').trim();
    if (!statusAktif.siapLlm) {
      const lanjutan = ekor
        ? tr('Kalau mau kita dalami lagi dari poin terakhir, sebutkan bagian mana yang ingin diuraikan lebih rinci atau aktifkan mesin LLM offline untuk kelanjutan panjang.')
        : tr('Silakan tuliskan arah topik yang ingin dilanjutkan.');
      return {
        teks: hiasBalasanKarakter(lanjutan, pref, { sapa: false, karakter, pembicara }),
        sumber: 'instan',
        aura: tentukanAuraMood(emosiAktif?.id || 'nyaman', sekarang),
        aksi: [],
      };
    }
    const lc = kumpulkanLivingContext(sekarang, {
      ...pref,
      panggilanUser: panggilanAman,
      pembicara,
      ownerNama: karakter?.ownerBond?.aktif ? karakter.ownerBond.ownerNama : '',
    });
    const konteks = rakitKonteksOptimal({
      karakter,
      riwayatPesan,
      pesanTerbaru: masukan || 'Lanjutkan jawaban sebelumnya.',
      livingContext: lc,
      batasToken: batasKonteksEfektif,
      cadanganJawaban: st.maxTokens,
      sertakanRag: false,
      authorsNoteSesi,
      moodSesi,
      modePrompt: modePromptAktif,
      pembicara,
      familiarity,
      gayaRespons: pref.gaya,
      memoriAktif: pref.memoriAktif,
    });
    const pesanKonteksLanjut = konteks.pesan.map(m => ({ ...m }));
    const blokGrup = blokSistemKonteksGrup(konteksGrup);
    if (blokGrup) {
      let idxSisip = pesanKonteksLanjut.length - 1;
      while (idxSisip > 0 && pesanKonteksLanjut[idxSisip].role !== 'user') idxSisip--;
      if (idxSisip > 0) pesanKonteksLanjut.splice(idxSisip, 0, blokGrup);
      else pesanKonteksLanjut.push(blokGrup);
    }
    const pesanLanjut = [
      ...pesanKonteksLanjut,
      ...(ekor ? [{ role: 'assistant', content: ekor }] : []),
      {
        role: 'user',
        content: 'Lanjutkan langsung dari akhir jawabanmu sebelumnya tanpa mengulang kalimat yang sudah ditulis. Pertahankan gaya karakter.',
      },
    ];
    let akumulasiLanjut = '';
    const resLanjut = await jalankanInferensiLlm({
      pesan: pesanLanjut,
      setelan: st,
      onToken: chunk => {
        akumulasiLanjut += chunk;
        if (typeof onStream === 'function') {
          const { pemikiran, jawaban, sedangBerpikir } = pisahThinking(akumulasiLanjut);
          onStream({ teks: jawaban.trim(), pemikiran, sedangBerpikir });
        }
      },
    });
    const { pemikiran, jawaban } = pisahThinking(resLanjut.teks || akumulasiLanjut);
    return {
      teks: jawaban.trim() || tr('Tidak ada kelanjutan tambahan.'),
      pemikiran,
      sumber: 'llm',
      aura: tentukanAuraMood(emosiAktif?.id || 'nyaman', sekarang),
      tokensPerSec: resLanjut.tokensPerSec || 0,
      cacheReusedTokens: resLanjut.cacheReusedTokens || 0,
      aksi: [],
    };
  }

  const detWeb = deteksiKueriWeb(masukan, { paksaWeb, modeWeb: stWeb.modeWeb });

  /* Jalur Mode Online Opsional (Web Search Publik) — selalu menghormati saklar privasi! */
  let sumberWebKonteks = [];
  let teksKonteksWeb = '';
  if (detWeb.perluWeb) {
    if (stWeb.modeWeb === 'offline') {
      return {
        teks: tr('Mode Online sedang dimatikan (**Offline Murni**). Tidak ada data yang dikirim ke internet. Kamu bisa menyalakan **Online Search (Saat Diminta)** kapan saja jika mengizinkan pencarian web publik.'),
        sumber: 'instan',
        aksi: [{ jenis: 'aktifkan-web', target: 'minta', label: tr('Aktifkan Cari Web') }],
      };
    }
    const resWeb = dekomposisiKueriWeb(detWeb.kueri).length > 1
      ? await cariWebMultiKueri(detWeb.kueri)
      : await cariWebPublik(detWeb.kueri);
    if (resWeb.ok && resWeb.sumber.length) {
      sumberWebKonteks = resWeb.sumber;
      teksKonteksWeb = formatKonteksWebUntukLlm(detWeb.kueri, resWeb.sumber);
    } else if (!statusMesinLlm().siapLlm) {
      return {
        teks: resWeb.ok
          ? tr('Tidak ditemukan hasil web publik untuk "{kueri}".', { kueri: detWeb.kueri })
          : (resWeb.pesan || tr('Pencarian web belum berhasil.')),
        sumber: 'web',
        sumberWeb: [],
        aksi: [],
      };
    }
  }

  /* Jika hasil web ditemukan tetapi LLM offline tidak sedang aktif -> sajikan ringkasan + sumber klik */
  if (sumberWebKonteks.length && !statusMesinLlm().siapLlm) {
    const baris = [tr('Hasil pencarian web publik untuk **"{kueri}"**:', { kueri: detWeb.kueri })];
    sumberWebKonteks.forEach((s, i) => {
      baris.push(`${i + 1}. **${s.judul}** *(${s.domain})*${s.cuplikan ? ` — ${s.cuplikan}` : ''}`);
    });
    return {
      teks: hiasBalasanKarakter(baris.join('\n'), pref, { sapa: false, karakter, pembicara }),
      sumber: 'web',
      aura: tentukanAuraMood(emosiAktif?.id || 'nyaman', sekarang),
      sumberWeb: sumberWebKonteks,
      aksi: [],
    };
  }

  const keputusan = putuskanRuteOtak(masukan, { sekarang, setelan: st });
  /* Dalam grup hanya pembicara pertama yang boleh mengeksekusi aksi/tool.
     Pembicara berikutnya tetap boleh menanggapi lewat LLM, tetapi tidak
     menjalankan ulang perintah yang sama. */
  const aksiInstanDiblokir = !izinkanAksi
    && ['tool', 'ganti_karakter', 'ingat_fakta'].includes(keputusan.intent?.jenis);
  if (aksiInstanDiblokir && !statusAktif.siapLlm) {
    return { teks: '', sumber: 'instan', aksi: [], lewatiAksiGrup: true };
  }

  const adaGambarLampiran = Array.isArray(gambarUrls) ? gambarUrls.length > 0 : !!gambarUrls;
  const adaSeleksiAktifLlm = Boolean(screenContext?.selection && statusAktif.siapLlm && /\b(ini|terpilih|singkat|pendek|rapi|ubah|ganti|alternatif|saran|sfx|dialog|rephrase|shorten|rewrite|summarize|translate)\b/i.test(masukan));
  if (keputusan.rute === 'instan' && !aksiInstanDiblokir && !sumberWebKonteks.length && !catatanKonteks && !adaGambarLampiran && !adaSeleksiAktifLlm) {
    const resInstan = await prosesPesanInstan(masukan, { sekarang, pref, karakter, pembicara, modeVoice, modeOverride, riwayatPesan: riwayatModel });
    if (mode === 'regenerate' && resInstan?.teks && resInstan.sumber !== 'aksi') {
      const pembukaAlt = [
        tr('Versi lain yang lebih ringkas:'),
        tr('Coba kita lihat dari sudut berbeda:'),
        tr('Dengan penyampaian alternatif:'),
      ];
      const prefAlt = pembukaAlt[Math.abs(Number(variasiKe) || 0) % pembukaAlt.length];
      return { ...resInstan, aura: resInstan.aura || tentukanAuraMood(emosiAktif?.id || 'nyaman', sekarang), teks: `${prefAlt}\n\n${resInstan.teks}` };
    }
    return { ...resInstan, aura: resInstan.aura || tentukanAuraMood(emosiAktif?.id || 'nyaman', sekarang) };
  }

  /* Jika tidak ada LLM aktif tetapi datang dari tombol "Tanya Karakter" di Editor Catatan */
  if (!statusMesinLlm().siapLlm && catatanKonteks) {
    const isiCatatan = String(catatanKonteks.isi || '');
    const cuplikan = isiCatatan.trim().slice(0, 650);
    const ringkas = cuplikan
      ? `${tr('Aku sedang melihat catatan **"{judul}"**.', { judul: catatanKonteks.judul })}\n\n${cuplikan}${isiCatatan.length > 650 ? '…' : ''}\n\n${tr('Mau kuringkas, kubuatkan daftar tugas, atau kubuatkan soal kuis dari catatan ini?')}`
      : tr('Catatan **"{judul}"** masih kosong. Tulis idemu di sini dan aku bantu menyusunnya.', { judul: catatanKonteks.judul });
    return {
      teks: hiasBalasanKarakter(ringkas, pref, { sapa: false, karakter, pembicara }),
      sumber: 'rag',
      aura: tentukanAuraMood(emosiAktif?.id || 'nyaman', sekarang),
      aksi: catatanKonteks.id ? [{ jenis: 'buka-catatan', target: catatanKonteks.id, label: catatanKonteks.judul }] : [],
    };
  }

  /* Rakit konteks penuh Fase 2 + Fase 3 dalam batas jendela konteks perangkat */
  const lc = kumpulkanLivingContext(sekarang, {
    ...pref,
    panggilanUser: panggilanAman,
    pembicara,
    ownerNama: karakter?.ownerBond?.aktif ? karakter.ownerBond.ownerNama : '',
  });
  const intentAnalisis = analisisMaksudPresisi(masukan, { riwayatPesan: riwayatModel, screenContext });
  const profInf = intentAnalisis.profilInferensi;
  const maxTokensAdaptif = Math.min(Number(st.maxTokens) || 512, profInf.maxTokens);
  const cadanganAdaptif = intentAnalisis.tier === 'mendalam'
    ? Math.max(Number(st.maxTokens) || 512, profInf.maxTokens)
    : maxTokensAdaptif;

  const konteks = rakitKonteksOptimal({
    karakter,
    riwayatPesan: riwayatModel,
    pesanTerbaru: masukan,
    livingContext: lc,
    batasToken: batasKonteksEfektif,
    cadanganJawaban: cadanganAdaptif,
    sertakanRag: intentAnalisis.tier !== 'ringan',
    authorsNoteSesi,
    moodSesi,
    modePrompt: modePromptAktif,
    pembicara,
    familiarity,
    modeVoice,
    modeOverride,
    catatanKonteks,
    screenContext,
    intentAnalisis,
    sumberWebAda: sumberWebKonteks.length > 0,
    izinkanWeb: stWeb.modeWeb !== 'offline',
    mutasiJiwa: mode === 'normal',
    gayaRespons: pref.gaya,
    memoriAktif: pref.memoriAktif,
  });

  /* Tambahkan skema Tool Calling HANYA bila pesan mengindikasikan aksi/data nyata (bukan negasi/hipotetis/sapaan!) */
  const layarEfektif = screenContext?.modul || lc.layarAktif;
  const butuhTools = izinkanAksi && (perluSkemaToolLlm(masukan, { catatanKonteks }) || intentAnalisis.butuhTool)
    && !intentAnalisis.adaNegasiAksi
    && !intentAnalisis.adaHipotetis
    && profInf.maksTool > 0;
  const tambahanSys = [];
  if (izinkanAksi && !konteksGrup && /\b(?:catat(?:an|kan|in)?|kategori|masukin|tambahin|sisipkan|tautan)\b/i.test(masukan)) {
    tambahanSys.push('Hara dapat menambahkan tautan ke catatan lewat pratinjau lokal. Jangan menyangkal kemampuan aplikasi atau mengaku telah menulis tanpa hasil simpan. Jika sumber atau posisi belum jelas, minta URL, judul catatan, dan nama kategori.');
  }
  const blokGrup = blokSistemKonteksGrup(konteksGrup);
  if (blokGrup) tambahanSys.push(blokGrup.content);
  if (butuhTools) {
    tambahanSys.push(susunInstruksiToolCalling({ pesan: masukan, layarAktif: layarEfektif }));
  }
  if (catatanKonteks && catatanKonteks.judul) {
    const isi=String(catatanKonteks.isi || '');
    const petikan=statusAktif.jenis==='native'?pilihCuplikan(isi,masukan):isi.slice(0,1400);
    tambahanSys.push(`Catatan Hara yang sedang dibuka pengguna ("${catatanKonteks.judul}"):\n${petikan}`);
  }
  if (teksKonteksWeb) {
    tambahanSys.push(teksKonteksWeb);
  }
  /* Sisipkan tambahan dinamis (tool schema, catatan aktif, konteks web) sebagai blok system
     dinamis Layer 2 tepat sebelum giliran user terbaru — JANGAN mutasi system[0] agar
     prefix KV-cache karakter & lore umum tetap identik byte-per-byte antar giliran! */
  let pesanLlmAwal = konteks.pesan.map(m => ({ ...m }));
  if (tambahanSys.length) {
    const blokDinamis = { role: 'system', content: tambahanSys.join('\n\n') };
    let idxSisip = pesanLlmAwal.length - 1;
    while (idxSisip > 0 && pesanLlmAwal[idxSisip].role !== 'user') idxSisip--;
    if (idxSisip > 0) pesanLlmAwal.splice(idxSisip, 0, blokDinamis);
    else pesanLlmAwal.push(blokDinamis);
  }

  /* Kalibrasi parameter inferensi adaptif (#1 & U1): cepat & singkat di ringan, tegas di aksi, tajam di mendalam */
  const stDasar = {
    ...st,
    maxTokens: cadanganAdaptif,
    temperature: intentAnalisis.tier === 'aksi' || intentAnalisis.tier === 'mendalam'
      ? Math.min(Number(st.temperature ?? 0.7), profInf.temperature)
      : Number(st.temperature ?? 0.7),
    thinkingMode: st.thinkingMode === 'otomatis' ? profInf.thinkingMode : st.thinkingMode,
  };
  const stEfektif = mode === 'regenerate'
    ? { ...stDasar, temperature: Math.min(1.15, Math.max(0.5, Number(stDasar.temperature || 0.7) + 0.12)) }
    : stDasar;
  const nativeTools = (statusAktif.jenis === 'endpoint' && butuhTools)
    ? daftarToolsOpenAi({
        izinkanWeb: stWeb.modeWeb !== 'offline',
        pesan: masukan,
        layarAktif: layarEfektif,
        maks: profInf.maksTool,
      })
    : null;
  const maksLangkah = (st.modeAgen === 'cepat' || !butuhTools) ? 1 : (intentAnalisis.tier === 'mendalam' ? 5 : 4);
  const skemaIds = new Set(daftarSkemaTools().map(s => s.id));

  let pesanLoop = pesanLlmAwal.map(m => ({ ...m }));
  const aksiGabung = [];
  const sumberWebGabung = [...sumberWebKonteks];
  const jejakLangkah = [];
  const jejakRencana = { tier: intentAnalisis.tier, status: 'jalan', langkah: [] };
  let konfirmasiDestruktif = null;
  let segarLayar = false;
  let toolTerakhir = '';
  let pemikiranAkhir = '';
  let teksFinalLoop = '';
  let hasilLlmTerakhir = null;
  let adaToolDipanggil = false;
  /* 20.1 — Deteksi loop alat: sidik (alat+argumen stabil) yang sama tidak
     dijalankan ulang; model diberi satu observasi peringatan untuk beralih
     strategi, lalu loop dihentikan dengan pelaporan hasil parsial yang jujur
     (ganti strategi / klarifikasi), bukan dump observasi mentah. */
  const percobaanAlat = new Map();
  const teksHasilSemua = [];
  const sidikAlat = (tool, args) => {
    const rapikan = (v) => Array.isArray(v) ? v.map(rapikan)
      : (v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, rapikan(v[k])])) : v);
    return `${tool}|${JSON.stringify(rapikan(args || {}))}`;
  };
  let alasanBerhenti = '';
  let loopTerdeteksi = false;
  let putaranTanpaHasilBaru = 0;
  /* 20.2: sebab kegagalan alat terakhir — hanya argumen hilang yang bisa
     beralih menjadi pertanyaan klarifikasi di perakitan akhir. */
  let sebabGagalTerakhir = null;

  mulaiBatchUndoAgen();
  try {
  for (let langkah = 0; langkah < maksLangkah; langkah++) {
    let akumulasi = '';
    const hasilLlm = await jalankanInferensiLlm({
      pesan: pesanLoop,
      setelan: stEfektif,
      tools: nativeTools,
      gambarUrls: langkah === 0 ? gambarUrls : null,
      onStatus,
      onToken: chunk => {
        akumulasi += chunk;
        if (typeof onStream === 'function') {
          const { pemikiran, jawaban, sedangBerpikir } = pisahThinking(akumulasi);
          /* Sembunyikan tag <tool_call> mentah saat streaming agar tampilan tetap bersih */
          const tampil = jawaban.replace(/<tool_call>[\s\S]*?(?:<\/tool_call>|$)/gi, '').trim();
          onStream({ teks: tampil, pemikiran, sedangBerpikir });
        }
      },
    });
    hasilLlmTerakhir = hasilLlm;

    if (hasilLlm.dibatalkan) {
      const { pemikiran, jawaban } = pisahThinking(akumulasi);
      const teksAkhir = jawaban.replace(/<tool_call>[\s\S]*?(?:<\/tool_call>|$)/gi, '').trim()
        || tr('Generasi dihentikan.');
      return {
        teks: teksAkhir,
        pemikiran,
        sumber: 'llm',
        aura: tentukanAuraMood(emosiAktif?.id || 'nyaman', sekarang),
        sumberWeb: sumberWebGabung.slice(0, 6),
        aksi: aksiGabung.slice(0, 6),
        dibatalkan: true,
      };
    }

    const adaNativeCalls = Array.isArray(hasilLlm.toolCalls) && hasilLlm.toolCalls.length > 0;
    const { pemikiran, jawaban } = pisahThinking(hasilLlm.teks || '');
    if (pemikiran) pemikiranAkhir = pemikiranAkhir ? `${pemikiranAkhir}\n\n${pemikiran}` : pemikiran;
    const { calls: tagCalls, teksBersih, terpotong } = uraiToolCallsLlm(jawaban);

    /* Gabungkan Native OpenAI tool_calls + fallback <tool_call> JSON tanpa duplikat */
    const calls = [];
    if (adaNativeCalls) {
      for (const nc of hasilLlm.toolCalls) calls.push({ tool: nc.tool, args: nc.args || {} });
    }
    for (const tc of tagCalls) {
      if (!calls.some(x => x.tool === tc.tool && JSON.stringify(x.args) === JSON.stringify(tc.args))) {
        calls.push(tc);
      }
    }

    /* Fallback mulus ke Otak Instan 0 MB jika langkah pertama LLM gagal / kosong,
       atau keluarannya terpotong di tengah panggilan alat tanpa teks terpakai */
    if (!hasilLlm.ok || (!hasilLlm.teks?.trim() && !adaNativeCalls) || (terpotong && !calls.length && !teksBersih.trim())) {
      if (langkah === 0) {
        if (aksiInstanDiblokir) {
          return { teks: '', sumber: 'instan', aksi: [], lewatiAksiGrup: true };
        }
        const fb = await prosesPesanInstan(masukan, { sekarang, pref, karakter, pembicara, modeVoice, modeOverride, riwayatPesan: riwayatModel });
        return {
          ...fb,
          aura: fb.aura || tentukanAuraMood(emosiAktif?.id || 'nyaman', sekarang),
          sumberWeb: sumberWebKonteks,
          catatanFallback: hasilLlm.pesan || hasilLlm.teks || '',
        };
      }
      if (terpotong) alasanBerhenti = 'terpotong';
      break;
    }

    if (!calls.length) {
      teksFinalLoop = teksBersih || jawaban;
      if (terpotong) alasanBerhenti = 'terpotong';
      break;
    }
    /* Giliran grup non-pertama boleh berbicara, tetapi tidak boleh menjalankan
       aksi/tool yang sama. Abaikan tool call yang mungkin tetap dipancarkan model. */
    if (!izinkanAksi) {
      teksFinalLoop = teksBersih || '';
      break;
    }

    adaToolDipanggil = true;
    const hasilToolTeks = [];
    const observasiPutaran = [];
    let adaObservasi = false;
    let adaEksekusiBaru = false;

    for (const c of calls.slice(0, 4)) {
      /* 20.1: sidik panggilan dihitung untuk semua percobaan (valid/gagal/
         tak dikenal) agar pengulangan identik terdeteksi lintas putaran. */
      const sidik = sidikAlat(c.tool, c.args);
      const ke = (percobaanAlat.get(sidik) || 0) + 1;
      percobaanAlat.set(sidik, ke);
      if (!skemaIds.has(c.tool)) {
        sebabGagalTerakhir = null;
        jejakLangkah.push({ langkah: langkah + 1, tool: c.tool, ok: false, galat: 'alat-tidak-dikenal' });
        jejakRencana.langkah.push({ tool: c.tool, status: 'skip-unknown' });
        if (ke >= 2) loopTerdeteksi = true;
        observasiPutaran.push(`[ALAT TIDAK DIKENAL ${c.tool}]: Alat itu tidak tersedia. Panggil hanya alat yang terdaftar, atau jawab langsung bila tidak perlu alat.`);
        adaObservasi = true;
        continue;
      }
      const val = validasiDanPerbaikiArgumenTool(c.tool, c.args);
      if (!val.ok) {
        jejakLangkah.push({ langkah: langkah + 1, tool: c.tool, ok: false, galat: val.galat });
        jejakRencana.langkah.push({ tool: c.tool, status: ke >= 2 ? 'loop' : 'auto-repair', galat: val.galat });
        sebabGagalTerakhir = {
          jenis: 'argumen-hilang', tool: c.tool,
          args: Object.fromEntries(Object.entries(val.args || {}).filter(([, v]) => v !== undefined && v !== null && v !== '')),
          hilang: uraiHilangDariGalat(val.galat),
        };
        if (ke >= 2) {
          loopTerdeteksi = true;
          observasiPutaran.push(`[LOOP TERDETEKSI ${c.tool}]: Panggilan yang sama sudah dicoba dan argumennya tetap belum lengkap. Berhenti mengulang; jelaskan informasi yang masih kurang kepada pengguna.`);
        } else {
          observasiPutaran.push(`[PERBAIKAN ARGUMEN ${c.tool}]: ${val.galat} Panggil ulang dengan argumen lengkap atau jelaskan kekurangan informasi.`);
        }
        adaObservasi = true;
        continue;
      }
      if (ke >= 2) {
        /* Panggilan identik diulang: jangan eksekusi ulang — hasil yang sama
           sudah diterima model; beri peringatan loop untuk beralih strategi. */
        loopTerdeteksi = true;
        jejakLangkah.push({ langkah: langkah + 1, tool: c.tool, ok: false, galat: 'loop' });
        jejakRencana.langkah.push({ tool: c.tool, status: 'loop' });
        observasiPutaran.push(`[LOOP TERDETEKSI ${c.tool}]: Panggilan yang sama sudah dijalankan dan hasilnya sudah kamu terima. Jangan ulangi lagi; pakai hasil itu untuk menjawab, atau jawab dengan yang sudah ditemukan.`);
        adaObservasi = true;
        continue;
      }
      adaEksekusiBaru = true;
      toolTerakhir = c.tool;
      if (typeof onStatus === 'function') onStatus('agen', { langkah: langkah + 1, tool: c.tool });
      const res = await jalankanTool(c.tool, val.args, {
        konfirmasiDestruktif: pref.konfirmasiDestruktif !== false,
        ctx: { livingContext: lc, pref, karakter, sekarang, pembicara },
      });
      sebabGagalTerakhir = null;
      jejakLangkah.push({ langkah: langkah + 1, tool: c.tool, ok: !!res.ok });
      jejakRencana.langkah.push({ tool: c.tool, status: res.butuhKonfirmasi ? 'tunggu-konfirmasi' : (res.ok ? 'selesai' : 'gagal') });
      if (res.butuhKonfirmasi) {
        konfirmasiDestruktif = res.konfirmasi;
        hasilToolTeks.push(res.teks);
        jejakRencana.status = 'jeda-konfirmasi';
        break; /* Hentikan rantai saat menunggu persetujuan 1-ketuk aksi destruktif */
      }
      if (res.teks) {
        hasilToolTeks.push(res.teks);
        teksHasilSemua.push(res.teks);
        observasiPutaran.push(`[Hasil ${c.tool}]: ${res.teks}`);
      }
      /* 20.2: verifikasi baca-ulang tulisan (hanya alat tulis yang menunjuk
         catatan tujuan); kegagalan verifikasi diberitakan ke model agar
         tidak diklaim tersimpan. */
      const verifTulis = verifikasiTulisanAlat(c.tool, res);
      if (verifTulis !== 'tidak-dicek') {
        jejakLangkah[jejakLangkah.length - 1].verifikasi = verifTulis;
        jejakRencana.langkah[jejakRencana.langkah.length - 1].verifikasi = verifTulis;
        if (verifTulis === 'gagal') {
          observasiPutaran.push(`[VERIFIKASI TULISAN GAGAL ${c.tool}]: Catatan tujuan tidak ditemukan atau tidak terbaca saat dibaca ulang. Jangan klaim perubahan tersimpan; laporkan apa adanya kepada pengguna.`);
          adaObservasi = true;
        }
      }
      if (adalahToolObservasi(c.tool)) adaObservasi = true;
      if (Array.isArray(res.aksi)) aksiGabung.push(...res.aksi);
      if (Array.isArray(res.sumberWeb)) sumberWebGabung.push(...res.sumberWeb);
      if (res.segarLayar) segarLayar = true;
    }

    /* Jika menunggu konfirmasi destruktif, langsung berhenti dan kembalikan kartu konfirmasi */
    if (konfirmasiDestruktif) {
      const bagian = [];
      if (teksBersih) bagian.push(teksBersih);
      if (hasilToolTeks.length) bagian.push(hasilToolTeks.join('\n'));
      teksFinalLoop = bagian.join('\n\n').trim() || jawaban;
      break;
    }

    /* 20.1: satu putaran penuh tanpa eksekusi baru berarti model mengabaikan
       peringatan loop — hentikan di sini; perakitan akhir melaporkan hasil
       parsial yang sudah ditemukan apa adanya. */
    if (adaEksekusiBaru) putaranTanpaHasilBaru = 0;
    else if (loopTerdeteksi) putaranTanpaHasilBaru += 1;
    if (loopTerdeteksi && putaranTanpaHasilBaru >= 2) {
      alasanBerhenti = 'loop';
      break;
    }

    /* Putuskan apakah Agentic Loop perlu putaran Observe -> Think berikutnya:
       - Hanya jika modeAgen !== 'cepat' dan masih punya jatah langkah,
       - DAN ada tool observasi (baca data) ATAU model memanggil native tool_calls tanpa teks penutup */
    const perluPutaranLanjut = langkah < maksLangkah - 1
      && observasiPutaran.length > 0
      && (adaObservasi || (adaNativeCalls && !teksBersih));

    if (perluPutaranLanjut) {
      pesanLoop.push({
        role: 'assistant',
        content: teksBersih || `Menjalankan alat: ${calls.map(c => c.tool).join(', ')}`,
      });
      pesanLoop.push({
        role: 'user',
        content: `[OBSERVASI ALAT HARA]\n${observasiPutaran.join('\n')}\n\nGunakan data hasil alat di atas untuk melanjutkan langkah berikutnya bila perlu, atau berikan jawaban akhir yang ringkas, alami, dan akurat kepada pengguna.`,
      });
      teksFinalLoop = hasilToolTeks.length ? hasilToolTeks.join('\n') : teksHasilSemua.join('\n');
      continue;
    }

    /* Tidak perlu putaran lanjut (mis. aksi langsung 1-langkah + teks jawaban sudah lengkap).
       Observasi internal tahap perbaikan/loop tidak pernah menjadi jawaban
       pengguna — bila tak ada bukti maupun teks model, akui dengan jujur.
       Bila langkah terakhir habis padahal model masih ingin melanjutkan
       (ada observasi baru), akhir ini dilaporkan sebagai hasil parsial. */
    if (maksLangkah > 1 && langkah === maksLangkah - 1 && observasiPutaran.length > 0
      && (adaObservasi || (adaNativeCalls && !teksBersih))) {
      alasanBerhenti = 'langkah-habis';
    }
    const bagian = [];
    if (teksBersih) bagian.push(teksBersih);
    if (hasilToolTeks.length) bagian.push(hasilToolTeks.join('\n'));
    else if (observasiPutaran.length && !teksBersih) bagian.push(tr('Permintaan itu belum bisa dijalankan sampai selesai. Coba ulangi dengan kalimat yang lebih spesifik.'));
    teksFinalLoop = bagian.join('\n\n').trim() || jawaban;
    break;
  }
  } finally {
    selesaiBatchUndoAgen();
  }

  /* 20.1 — Verifikasi akhir sebelum jawaban tampil:
     - penanda observasi internal ([PERBAIKAN ARGUMEN…], [LOOP…], sisa
       <tool_call>) disaring dari teks final maupun bukti;
     - akhir karena loop/langkah-habis dilaporkan sebagai hasil parsial
       dengan bukti bersih yang sudah terkumpul, apa adanya;
     - kegagalan tanpa bukti sama sekali beralih strategi ke Otak Instan
       deterministik; bila itu pun kosong, akui keterbatasan dengan jujur. */
  const bersihkanPenandaInternal = (t) => String(t || '')
    .replace(/<tool_call>[\s\S]*?(?:<\/tool_call>|$)/gi, '')
    .split('\n')
    .filter(b => !/^\[(PERBAIKAN ARGUMEN|ALAT TIDAK DIKENAL|LOOP TERDETEKSI|OBSERVASI ALAT HARA)\]/.test(b.trim()))
    .join('\n')
    .trim();
  let teksFinalBersih = bersihkanPenandaInternal(teksFinalLoop);
  let sumberFallbackInstan = '';
  const buktiBersih = bersihkanPenandaInternal(teksHasilSemua.join('\n\n'));
  if (alasanBerhenti === 'loop' || alasanBerhenti === 'langkah-habis') {
    const pembuka = alasanBerhenti === 'loop'
      ? tr('Aku hentikan di sini karena pemanggilan alatnya berulang tanpa hasil baru. Ini yang sudah ditemukan sejauh ini:')
      : tr('Langkah agen habis sebelum tuntas, jadi ini hasil sementara yang sudah ditemukan:');
    teksFinalBersih = buktiBersih ? `${pembuka}\n\n${buktiBersih}` : '';
  }
  /* 20.2: kegagalan terakhir berupa argumen wajib yang hilang -> ajukan
     SATU pertanyaan dan simpan pending (token+5 menit); jawaban pengguna
     menjalankan ulang alat itu secara deterministik (jalankanKlarifikasiAgen).
     Hanya mode normal, hanya tanpa bukti, dan mendahului fallback instan
     karena instan tidak dapat mengarang nilai argumen yang hilang. */
  if (!teksFinalBersih && !konfirmasiDestruktif && mode === 'normal' && izinkanAksi
    && sebabGagalTerakhir?.jenis === 'argumen-hilang' && sebabGagalTerakhir.hilang?.length) {
    const argHilang = sebabGagalTerakhir.hilang[0];
    const label = labelArgumenAgen(argHilang);
    simpanKlarifikasiAgen({
      tool: sebabGagalTerakhir.tool,
      args: sebabGagalTerakhir.args,
      argHilang,
      label,
      pesanAsal: masukan,
    });
    teksFinalBersih = pertanyaanArgumenAgen(label);
  }
  if (!teksFinalBersih && !aksiInstanDiblokir && !konfirmasiDestruktif) {
    const fb = await prosesPesanInstan(masukan, { sekarang, pref, karakter, pembicara, modeVoice, modeOverride, riwayatPesan: riwayatModel });
    if (fb?.teks?.trim()) {
      teksFinalBersih = fb.teks;
      sumberFallbackInstan = fb.sumber || 'instan';
    }
  }
  if (!teksFinalBersih) {
    teksFinalBersih = tr('Permintaan itu belum bisa dijalankan sampai selesai. Coba ulangi dengan kalimat yang lebih spesifik.');
  }
  /* 20.3 — Verifikasi klaim akhir terhadap jejak eksekusi: klaim sukses
     tulis yang tidak didukung eksekusi tulis berhasil (atau yang gagal
     verifikasi baca-ulang 20.2) diberi catatan koreksi eksplisit, bukan
     dibiarkan sebagai fakta. Tidak berlaku pada kartu konfirmasi. */
  const sebabKlaim = konfirmasiDestruktif ? '' : deteksiKlaimSuksesTanpaBukti({
    teks: teksFinalBersih, jejakLangkah, adaToolDipanggil,
  });
  if (sebabKlaim === 'tidak-ada-eksekusi') {
    teksFinalBersih += `\n\n${tr('Catatan: aku belum menjalankan perubahan apa pun untuk permintaan ini, jadi belum ada yang tersimpan. Sebutkan lagi dengan lebih spesifik bila ingin kulakukan.')}`;
  } else if (sebabKlaim === 'verifikasi-gagal') {
    teksFinalBersih += `\n\n${tr('Catatan tujuannya tidak terbaca saat diperiksa ulang, jadi aku belum bisa memastikan perubahan itu tersimpan.')}`;
  }
  teksFinalLoop = teksFinalBersih;

  const teksFinalMentah = hiasBalasanKarakter(teksFinalLoop || tr('Maaf, aku belum mendapat hasil yang lengkap untuk permintaan itu.'), pref, {
    sapa: false,
    karakter,
    pembicara,
  });
  const hasilNormal = normalisasiBalasanMode(teksFinalMentah, {
    karakter,
    mode: modeAktif,
    emosi: emosiAktif,
    pembicara,
    pesanUser: masukan,
    adaTool: adaToolDipanggil,
    bahasa: cerminBahasa.bahasaDominan,
    gayaRespons: pref.gaya,
    riwayatBalasan: (Array.isArray(riwayatPesan) ? riwayatPesan : [])
      .filter(p => p && (p.peran === 'asisten' || p.role === 'assistant'))
      .filter(p => !konteksGrup || !p.karakterId || p.karakterId === karakter?.id)
      .map(p => String(p.teks || p.content || '')),
  });
  const hasilVerif = karakter?.personaV3
    ? verifikasiJawabanMandiri(hasilNormal.teks, {
        adaTool: adaToolDipanggil,
        bahasa: cerminBahasa.bahasaDominan,
      })
    : { teks: hasilNormal.teks, temuan: [], dikoreksi: false };
  const teksFinal = hasilVerif.teks;
  if (jejakRencana.status === 'jalan') jejakRencana.status = alasanBerhenti || 'selesai';

  return {
    teks: teksFinal,
    pemikiran: pemikiranAkhir,
    sumber: sumberFallbackInstan || (sumberWebGabung.length ? 'web' : (adaToolDipanggil ? 'aksi' : 'llm')),
    sumberWeb: sumberWebGabung.slice(0, 6),
    toolDipakai: toolTerakhir,
    jejakLangkah,
    jejakRencana,
    /* 23.2 (S5): jejak transparan ingatan yang dipakai balasan ini. */
    recall: konteks.dipicu.memoriRingkas || [],
    /* 20.1: alasan loop agen berhenti + tanda hasil parsial (untuk jejak UI/log) */
    alasanBerhenti: alasanBerhenti || '',
    hasilParsial: alasanBerhenti === 'loop' || alasanBerhenti === 'langkah-habis',
    /* 20.3: klaim sukses tulis model yang tidak didukung jejak eksekusi */
    klaimTanpaBukti: sebabKlaim || '',
    tier: intentAnalisis.tier,
    sesiBaru: intentAnalisis.sesiBaru,
    aura: tentukanAuraMood(hasilNormal.emosi || 'nyaman', sekarang),
    aksi: aksiGabung.slice(0, 6),
    konfirmasi: konfirmasiDestruktif,
    segarLayar,
    tokensPerSec: hasilLlmTerakhir?.tokensPerSec || 0,
    cacheReusedTokens: hasilLlmTerakhir?.cacheReusedTokens || 0,
    mesin: hasilLlmTerakhir?.mesin || '',
    modeAktif: hasilNormal.mode,
    emosiAktif: hasilNormal.emosi,
    bahasaTerdeteksi: cerminBahasa.bahasa,
    dialekTerdeteksi: cerminBahasa.dialek,
    verifikasiTemuan: hasilVerif.temuan,
    rencanaTool: konteks.dipicu.rencanaTool,
    pendampingan: hasilNormal.pendampingan?.mode || konteks.dipicu.pendampingan || '',
  };
}
