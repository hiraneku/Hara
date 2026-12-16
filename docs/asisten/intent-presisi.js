/* Analisis Maksud & Kompleksitas Presisi (AI Maou Genius v4 — U1, U2, U3, U4, #1, #10, #12).
   Menentukan:
   - Tier kompleksitas ('ringan' | 'sedang' | 'mendalam' | 'aksi') untuk kalibrasi maxTokens/temperature/thinking/tools
   - Deteksi negasi ("jangan hapus"), kalimat hipotetis ("kalau aku..."), koreksi ("maksudku... bukan...")
   - Deteksi apakah user secara eksplisit merujuk sesi chat sebelumnya (mencegah topic bleed di sesi baru!)
   - Membedakan cerita/pernyataan biasa vs perintah eksekusi aksi aplikasi
   - Menyusun direktif Layer 2 hemat token yang menjaga Maou tetap tenang, tepat sasaran, & anti-yes-man */

import { normalisasiTeksCari } from './bahasa-cermin.js?v=20261216013918';

const RE_NEGASI_AKSI = /(?:\b(?:jangan|gak\s+usah|nggak\s+usah|tidak\s+usah|tak\s+usah|tidak\s+perlu|batal|stop\s+jangan|don'?t|do\s+not|stop\s+(?:trying|doing))\b|やめ|しないで|いらない)/i;
const RE_HIPOTETIS = /(?:\b(?:kalau\s+aku|jika\s+aku|seandainya|andai|misalnya|misal\s+aku|apa\s+yang\s+terjadi\s+kalau|menurutmu\s+bagus\s+tidak|worth\s+it|what\s+if|if\s+i|suppose)\b|もし|たらどう)/i;
const RE_KOREKSI = /(?:\b(?:maksudku|maksud\s+saya|bukan\s+(?:itu|yang\s+itu|begitu)|salah\s+paham|koreksi|bukan\s+[^,.]{1,24}\s+tapi|i\s+meant|not\s+that|actually\s+i\s+want)\b|そうじゃなく|じゃなくて)/i;
const RE_RUJUK_SESI_LAMA = /(?:\b(?:obrolan\s+(?:sebelumnya|kemarin|tadi)|sesi\s+(?:sebelumnya|lama|kemarin|tadi)|percakapan\s+(?:sebelumnya|kemarin|tadi)|lanjut(?:kan)?\s+(?:topik|obrolan|cerita)\s+(?:tadi|kemarin|sebelumnya)|yang\s+tadi\s+kita\s+bahas|remember\s+(?:last|our\s+previous)\s+(?:chat|session|conversation)|earlier\s+conversation)\b|前回の会話|さっきの話|昨日の話)/i;
const RE_SAPAAN_RINGAN = /^(?:hai|halo|hei|hey|hi|hello|pagi|siang|sore|malam|yo|tes|test|ping|ok|oke|okay|sip|siap|makasih|terima\s+kasih|thanks|thank\s+you|sama[\s-]sama|iya|ya|yup|nope|nggak|engga|oh|ohh|hm+|hmm+|wkwk+|haha+|おはよう|こんにちは|こんばんは|ありがとう|了解|うん)[.!?~…\s]*$/i;
const RE_AKSI_EKSPLISIT = /(?:\b(?:buka|bukakan|tampilkan|lihat|cek|ringkas|rangkum|buat|buatkan|tambah|tambahkan|catat|simpan|hapus|buang|arsipkan|centang|selesaikan|jadwalkan|pasang|atur|ubah|ganti|pindah|putar|putarkan|jeda|pause|stop|hentikan|lanjut|next|prev|kembali|cari|carikan|hitung|konversi|kalibrasi|open|show|create|add|save|delete|schedule|play|pause|calculate|check|summarize)\b|開いて|作って|追加|記録|削除|再生|停止|計算|要約)/i;
const RE_OBJEK_FITUR = /(?:\b(?:catatan|note|notes|tugas|todo|task|agenda|jadwal|acara|kalender|pengingat|reminder|dompet|pengeluaran|pemasukan|saldo|anggaran|budget|langganan|ritme|mood|kebiasaan|habit|refleksi|napas|zine|komik|panel|balon|musik|lagu|playlist|eq|tempo|pitch|foto|filter|preset|pixel|piksel|kanvas|palet|renamer|berkas|file|tema|mode\s+gelap|mode\s+terang|fokus|pomodoro|ambience|hujan|kafe)\b|メモ|ノート|予定|カレンダー|タスク|音楽|日記|家計)/i;
const RE_HOWTO_ATAU_LAMPAU = /(?:\b(?:gimana\s+cara|bagaimana\s+cara|cara\s+(?:mem)?buat|cara\s+hapus|tips\s+(?:mem)?buat|how\s+to|tadi\s+aku\s+(?:sudah|udah)|aku\s+(?:sudah|udah|baru\s+saja)\s+(?:hapus|buat|buka|simpan|catat|ganti)|kemarin\s+aku\s+(?:hapus|buat|buka))\b|作り方|やり方|さっき.*(?:した|消した))/i;
const RE_CURHAT_PANJANG = /\b(?:capek|lelah|sedih|berat|stres|bingung|curhat|hampa|overthinking|kesepian|pusing\s+banget|kangen)\b/i;
const RE_MENDALAM = /\b(?:arsitektur|strategi|trade[\s-]?off|risiko|akar\s+masalah|root\s+cause|first\s+principle|skalabilitas|migrasi|refactor|keputusan\s+besar|pro\s+dan\s+kontra|bandingkan|perbandingan|analisis|debug|race\s+condition|algoritma|kompleksitas|optimasi|keamanan|security|audit|desain\s+sistem|struktur\s+data|ekonomi|filsafat|bunga\s+majemuk|statistik|regresi|bukti|turunkan\s+rumus|mengapa\s+bisa|compare|architecture|strategy|analyze|prove|optimize)\b/i;
const RE_TANYA_SINGKAT = /^(?:apa\s+(?:itu|arti)|siapa|kapan|di\s*mana|berapa|jam\s+berapa|hari\s+apa|tanggal\s+berapa|what\s+is|who\s+is|when\s+is|how\s+much)\b/i;

/**
 * Analisis presisi maksud kalimat pengguna.
 */
export function analisisMaksudPresisi(pesan = '', {
  riwayatPesan = [],
  screenContext = null,
} = {}) {
  const mentah = String(pesan || '').trim();
  const s = `${mentah.toLowerCase()} ${normalisasiTeksCari(mentah)}`.trim();
  const kata = mentah ? mentah.split(/\s+/).filter(Boolean) : [];
  const adaTanya = mentah.includes('?') || /\b(?:apa|apakah|bagaimana|gimana|kenapa|mengapa|siapa|kapan|mana|berapa|how|why|what|when|where|which|should\s+i|is\s+it|どう|なぜ|何|いつ)\b/i.test(s);

  const sesiBaru = !Array.isArray(riwayatPesan) || riwayatPesan.length === 0;
  const rujukSesiLama = RE_RUJUK_SESI_LAMA.test(s);
  const adaNegasiAksi = RE_NEGASI_AKSI.test(s);
  const adaHipotetis = RE_HIPOTETIS.test(s);
  const adaKoreksi = RE_KOREKSI.test(s);
  const sapaanRingan = RE_SAPAAN_RINGAN.test(mentah);

  const punyaKataAksi = RE_AKSI_EKSPLISIT.test(s);
  const punyaObjekFitur = RE_OBJEK_FITUR.test(s);
  const adalahHowToAtauLampau = RE_HOWTO_ATAU_LAMPAU.test(s);
  const adalahAksiNyata = punyaKataAksi && (punyaObjekFitur || /\b(?:kopi|makan|gaji|bensin|listrik)\s+[+-]?\d/i.test(s) || /\b(?:cerah|tenang|fokus|biasa|lelah)\s+[1-5]\b/i.test(s))
    && !adaNegasiAksi && !adaHipotetis && !adalahHowToAtauLampau;

  const adaMultilineAtauKode = mentah.includes('\n') || mentah.includes('```') || /[{}();=>]{3,}/.test(mentah);
  const multiLangkah = /(?:\b(?:lalu|kemudian|setelah\s+itu|habis\s+itu|dan\s+juga|dan\s+tambahkan|and\s+then|then|after\s+that)\b|それから|その後)/i.test(s);
  const curhatSantaiPanjang = RE_CURHAT_PANJANG.test(s) && !RE_MENDALAM.test(s) && !adaMultilineAtauKode;
  const adalahMendalam = RE_MENDALAM.test(s) || (kata.length >= 28 && !curhatSantaiPanjang) || (adaMultilineAtauKode && kata.length >= 10);
  const adalahPertanyaanSingkat = !adalahMendalam && !adalahAksiNyata && (sapaanRingan || (kata.length <= 7 && (RE_TANYA_SINGKAT.test(s) || adaTanya)) || kata.length <= 4);

  let tier = 'sedang';
  if (sapaanRingan) tier = 'ringan';
  else if (adalahMendalam) tier = 'mendalam';
  else if (adalahAksiNyata) tier = 'aksi';
  else if (adalahPertanyaanSingkat) tier = 'ringan';

  // Apakah pertanyaan ini cukup kabur sehingga berisiko salah tafsir?
  const ambiguKritis = kata.length <= 2 && !sapaanRingan && !screenContext?.selection && /^(?:itu|ini|dia|benerin|rapihin|hapus|ganti|ubah|bantu|tolong|cek|fix|it|this)$/i.test(mentah.replace(/[?!.]+$/g, ''));

  // Deteksi kebutuhan tool eksternal: jangan membanjiri LLM dengan tool jika bukan perintah/pertanyaan data
  const butuhTool = adalahAksiNyata || (!adalahHowToAtauLampau && /\b(?:catatan|tugas|agenda|jadwal|kalender|dompet|saldo|pengeluaran|langganan|ritme|mood|habit|zine|komik|musik|lagu|playlist|hitung|selisih\s+hari|tanggal\s+berapa|web|berita|cuaca|harga)\b/i.test(s))
    || Boolean(screenContext?.selection);

  // Kalibrasi parameter inferensi adaptif (#1 & U1): multi-langkah mencakup semua klaster relevan (maks 12)
  const profilInferensi = tier === 'ringan'
    ? { maxTokens: 160, temperature: 0.55, thinkingMode: 'mati', maksTool: 0, kritikMandiri: false, eskalasiModel: false }
    : tier === 'aksi'
      ? { maxTokens: multiLangkah ? 420 : 280, temperature: 0.18, thinkingMode: 'mati', maksTool: multiLangkah ? 12 : 6, kritikMandiri: false, eskalasiModel: false }
      : tier === 'mendalam'
        ? { maxTokens: 960, temperature: 0.28, thinkingMode: 'aktif', maksTool: multiLangkah ? 12 : 8, kritikMandiri: true, eskalasiModel: true }
        : { maxTokens: 420, temperature: 0.52, thinkingMode: 'otomatis', maksTool: butuhTool ? (multiLangkah ? 12 : 6) : 0, kritikMandiri: false, eskalasiModel: false };

  return {
    tier,
    sesiBaru,
    rujukSesiLama,
    izinkanEpisodik: rujukSesiLama || (!sesiBaru && kata.length >= 6),
    adaNegasiAksi,
    adaHipotetis,
    adaKoreksi,
    sapaanRingan,
    adalahAksiNyata,
    butuhTool,
    ambiguKritis,
    adaTanya,
    profilInferensi,
  };
}

/**
 * Susun instruksi presisi ringkas untuk Layer 2 (ramah KV-cache, tidak menyentuh system[0]).
 */
export function susunDirektifPresisiLayer2(analisis) {
  if (!analisis || typeof analisis !== 'object') return '';
  const baris = [];

  if (analisis.sesiBaru && !analisis.rujukSesiLama) {
    baris.push('[BATAS SESI BARU]: Ini adalah awal sesi obrolan baru. Jangan mengungkit atau melanjutkan topik dari sesi obrolan sebelumnya kecuali pengguna secara eksplisit memintanya.');
  }
  if (analisis.tier === 'ringan') {
    baris.push('[KEDALAMAN: RINGKAS]: Jawab langsung, alami, dan pendek (1–2 kalimat tajam). Jangan berpanjang lebar atau membuat daftar panjang.');
  } else if (analisis.tier === 'aksi') {
    baris.push('[MODE EKSEKUSI PRESISI]: Langsung jalankan tool paling tepat atau konfirmasi singkat 1 kalimat. Jangan bertele-tele atau memanggil tool yang tidak diminta.');
  } else if (analisis.tier === 'mendalam') {
    baris.push('[REASONING → VOICE]: Di dalam penalaran, bedah masalah secara objektif, cek asumsi/edge-case, dan pisahkan fakta terverifikasi vs dugaan. Di jawaban akhir, sampaikan terstruktur rapi namun tetap tenang khas suara Maou Sylvaine.');
  }
  if (analisis.adaNegasiAksi) {
    baris.push('[PERHATIAN NEGASI]: Pengguna melarang atau membatalkan aksi. JANGAN mengeksekusi aksi perubahan data.');
  }
  if (analisis.adaHipotetis) {
    baris.push('[PERTANYAAN HIPOTETIS]: Pengguna hanya berandai-andai atau bertanya dampak, BUKAN menyuruh mengeksekusi perubahan. Jawab analisisnya saja.');
  }
  if (analisis.adaKoreksi) {
    baris.push('[KOREKSI PENGGUNA]: Pengguna sedang meluruskan salah paham sebelumnya. Ikuti maksud koreksi terbaru, jangan mempertahankan asumsi lama.');
  }
  if (analisis.ambiguKritis) {
    baris.push('[KLARIFIKASI]: Maksud objek sangat singkat/ambigu. Ajukan maksimal 1 pertanyaan klarifikasi singkat sebelum menebak.');
  }
  baris.push('[ANTI-YES-MAN & FOKUS]: Tanggapi inti kalimat terbaru pengguna terlebih dulu. Jangan mengiyakan asumsi keliru/berisiko — luruskan lembut dengan alasan jelas.');
  return baris.join('\n');
}
