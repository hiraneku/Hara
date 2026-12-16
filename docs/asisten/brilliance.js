/* Quiet Brilliance Engine — AI Hara v3 (Fase 4):
   7 pilar kecerdasan tenang yang deterministik & ramah KV-cache (masuk Layer 2):
   1. Adaptive Cognitive Depth (ringkas | sedang | mendalam — first-principles & trade-off).
   2. Proactive Intent & Subtext Reading (blind spot, risiko terbalik, kebutuhan tersirat).
   3. Multi-Domain Mastery (5 ranah Playbooks: teknis, strategi, riset, kreativitas, high_eq).
   4. Smart Auto-Memory Anti-Noise Filter (tolak noise fana, hipotesis, & rahasia/API key).
   5. Smart Multi-Step Tool Orchestration Planner (rantai 64+ tool Hara + Web Opsional).
   6. Self-Verification & Honest Epistemics (cek aritmetika + anti-halusinasi klaim tool + info terkini).
   7. Socratic & Adaptive Teaching (panduan belajar bertahap tanpa langsung menyuapi jawaban akhir). */

import { normalisasiTeksCari } from './bahasa-cermin.js?v=20261216013918';

export const PLAYBOOK_DOMAIN_5 = Object.freeze({
  teknis: {
    id: 'teknis',
    label: 'Teknis & Debugging',
    panduan: 'Urai dari akar masalah (first-principles), isolasi penyebab paling mungkin, pertimbangkan edge case/keamanan, dan berikan solusi paling sederhana yang bisa langsung diverifikasi.',
  },
  strategi: {
    id: 'strategi',
    label: 'Strategi & Keputusan',
    panduan: 'Petakan tujuan & batasan utama, tawarkan 2–3 opsi dengan trade-off dan risiko tersembunyi, lalu sarankan satu langkah paling mudah dibalik (reversible) untuk memulai.',
  },
  riset: {
    id: 'riset',
    label: 'Riset & Pustakawan',
    panduan: 'Saring inti fakta dengan jernih, pisahkan tegas antara data terverifikasi dan asumsi, serta jangan pernah mengarang tanggal, harga, atau sumber.',
  },
  kreativitas: {
    id: 'kreativitas',
    label: 'Kreativitas & Narasi',
    panduan: 'Bangun imaji yang konkret dan struktur yang hidup, hindari klise generik, dan tawarkan variasi sudut yang segar bila diminta eksplorasi ide.',
  },
  high_eq: {
    id: 'high_eq',
    label: 'High EQ & Pendamping',
    panduan: 'Validasi perasaan lebih dulu tanpa mendiagnosis kondisi pengguna; beri ruang bernapas, jangan langsung menumpuk daftar nasihat saat user baru mulai bercerita.',
  },
});

/* ── 1. ADAPTIVE COGNITIVE DEPTH ────────────────────────────────────────── */

export function deteksiKedalamanKognitif(pesan = '', { mode = 'character' } = {}) {
  const s = `${String(pesan || '').toLowerCase()} ${normalisasiTeksCari(pesan)}`;
  if (!s.trim()) return 'ringkas';

  if (/(?:arsitektur|strategi|trade[-\s]?off|risiko|akar\s+masalah|root\s+cause|first\s+principle|skalabilitas|migrasi|refactor|keputusan\s+besar|pro\s+dan\s+kontra|bandingkan|perbandingan|analisis\s+mendalam|kenapa\s+selalu|desain\s+sistem|security|keamanan|audit|debug\s+kompleks|optimasi)/i.test(s)) {
    return 'mendalam';
  }
  if (mode === 'professional' || /(?:jelaskan|bagaimana\s+cara|tutorial|langkah|rencana|ringkas|rangkum|konsep|perbedaan|contoh|cara\s+kerja|mengapa|kenapa|how\s+does|explain|compare)/i.test(s)) {
    return 'sedang';
  }
  if (s.trim().split(/\s+/).length >= 22) return 'sedang';
  return 'ringkas';
}

/* ── 2. PROACTIVE INTENT & SUBTEXT READING ──────────────────────────────── */

export function analisisSubteksDanBlindSpot(pesan = '', riwayatPesan = []) {
  const s = `${String(pesan || '').toLowerCase()} ${normalisasiTeksCari(pesan)}`;
  const sinyal = [];

  if (/(?:langsung\s+hapus|hapus\s+semua|tanpa\s+backup|skip\s+test|all[-\s]?in|resign\s+besok|drop\s+table|format\s+semua|force\s+push|delete\s+all)/i.test(s)) {
    sinyal.push({
      id: 'keputusan_berisiko',
      catatan: 'Aksi berisiko atau sulit dibalik terdeteksi: ingatkan singkat soal cadangan/opsi rollback secara tenang tanpa menghakimi.',
    });
  }
  if (/(?:tetap\s+(?:harus\s+)?lembur|nggak\s+tidur|tidak\s+tidur|begadang\s+lagi|paksain\s+selesai|push\s+terus|burnout|capek\s+banget\s+tapi)/i.test(s)) {
    sinyal.push({
      id: 'kelelahan_tersembunyi',
      catatan: 'Tanda kelelahan/overwork terdeteksi: jaga nada tenang, akui usaha pengguna, dan sarankan ritme istirahat atau pemangkasan prioritas seperlunya.',
    });
  }
  if (/(?:mau\s+ini\s+tapi\s+juga|bingung\s+pilih|semua\s+penting|dua[-\s]?duanya\s+urgent|prioritas\s+yang\s+mana)/i.test(s)) {
    sinyal.push({
      id: 'ambigu_multi_tujuan',
      catatan: 'Ada beberapa tujuan yang bersaing: bantu pisahkan satu hal paling berdampak lebih dulu dengan kriteria jelas.',
    });
  }
  if (/(?:pakai\s+regex\s+buat\s+(?:parse\s+)?html|simpan\s+password\s+polos|matikan\s+ssl|ignore\s+error|matikan\s+keamanan)/i.test(s)) {
    sinyal.push({
      id: 'xy_problem',
      catatan: 'Pendekatan rawan jebakan (XY problem): jawab kekhawatiran utamanya dengan lembut dan tunjukkan cara akar yang jauh lebih aman.',
    });
  }
  if (!sinyal.length && Array.isArray(riwayatPesan) && riwayatPesan.length >= 2) {
    const userSebelumnya = riwayatPesan
      .filter(m => m && (m.peran === 'user' || m.role === 'user'))
      .slice(-2)
      .map(m => String(m.teks ?? m.content ?? '').toLowerCase())
      .join(' ');
    if (/(?:capek|stres|bingung|sedih)/.test(userSebelumnya) && /(?:ya\s+udah|terserah|bingung|gatau|nggak\s+tahu)/.test(s)) {
      sinyal.push({
        id: 'butuh_ruang_tenang',
        catatan: 'Pengguna tampak kewalahan dari giliran sebelumnya: kurangi beban informasi, tawarkan 1 langkah paling ringan saja.',
      });
    }
  }
  return sinyal;
}

/* ── 3. MULTI-DOMAIN MASTERY (5 RANAH PLAYBOOKS) ────────────────────────── */

export function deteksiDomainKeahlian(pesan = '', { catatanKonteks = null } = {}) {
  const s = `${String(pesan || '').toLowerCase()} ${normalisasiTeksCari(pesan)}`;
  if (/(?:sedih|capek|lelah|kecewa|stres|cemas|takut|kesepian|curhat|patah\s+hati|marah|sendirian|burnout|overthinking|tired|lonely|sad|anxious|悲しい|疲れた)/i.test(s)) {
    return PLAYBOOK_DOMAIN_5.high_eq;
  }
  if (/(?:kode|coding|bug|error|debug|stack\s*trace|sql|regex|api|endpoint|javascript|python|java|git|refactor|algoritma|css|html|database|compile|build|apk|capacitor)/i.test(s)) {
    return PLAYBOOK_DOMAIN_5.teknis;
  }
  if (/(?:strategi|keputusan|prioritas|roadmap|trade[-\s]?off|bandingkan|pro\s+kontra|bisnis|karier|rencana\s+jangka|skenario|pilih\s+mana|risiko)/i.test(s)) {
    return PLAYBOOK_DOMAIN_5.strategi;
  }
  if (catatanKonteks || /(?:riset|referensi|sumber|bandingkan\s+data|ringkas\s+(?:buku|dokumen|catatan|artikel)|kutip|fakta|studi|jurnal|paper|search|cari\s+info|berita|harga)/i.test(s)) {
    return PLAYBOOK_DOMAIN_5.riset;
  }
  if (/(?:cerita|puisi|pantun|nulis|menulis|ide\s+kreatif|brainstorm|karakter|plot|dialog|desain|konsep\s+visual|lagu|lirik|dunia\s+fiksi)/i.test(s)) {
    return PLAYBOOK_DOMAIN_5.kreativitas;
  }
  return null;
}

/* ── 4. SMART AUTO-MEMORY ANTI-NOISE FILTER ─────────────────────────────── */

const POLA_NOISE_MEMORI = [
  /* Keadaan fana sesaat */
  /(?:sekarang\s+(?:jam|pukul)|hari\s+ini\s+(?:hujan|panas|cerah|dingin)|lagi\s+(?:makan|minum|nunggu|jalan|mandi|tidur|di\s+jalan|berak|rebahan)|baru\s+bangun|ngantuk\s+sekarang|laper\s+sekarang)/i,
  /* Kalimat hipotesis / candaan / tes */
  /^(?:kalau|misalnya|andai|umpama|seandainya|if\s+i\s+were|suppose|tes\s+123|test\s+123|testing)\b/i,
  /* Potensi kredensial / secret / API key / kata kunci verifikasi */
  /(?:\bsk-[a-z0-9_-]{12,}|\bghp_[a-z0-9]{12,}|\bbearer\s+[a-z0-9._-]{12,}|\b(?:password|passwd|pin|otp|token|api\s*key|secret|kata\s*kunci(?:\s+owner)?)\s*(?:ku|saya|nya)?\s*[:=is])/i,
  /\b[a-z0-9_-]{28,}\b/i,
];

export function adalahKandidatNoiseMemori(isi = '') {
  const s = String(isi || '').replace(/\s+/g, ' ').trim();
  if (s.length < 8) return true;
  for (const re of POLA_NOISE_MEMORI) {
    if (re.test(s)) return true;
  }
  /* Buang kalimat tanya murni yang bukan fakta */
  if (/\?\s*$/.test(s) && s.split(/\s+/).length <= 12) return true;
  /* Terlalu generik tanpa informasi bermakna */
  if (/^(?:suka|mau|ingin|preferensi\s*:|minat\s*:)\s*(?:itu|ini|dia|aja|saja|dong|nih|ya|banget)?\s*$/i.test(s)) return true;
  return false;
}

/* ── 5. MULTI-STEP TOOL ORCHESTRATION PLANNER ───────────────────────────── */

export function rencanakanLangkahTool(pesan = '', { izinkanWeb = false, catatanKonteks = null } = {}) {
  const s = `${String(pesan || '').toLowerCase()} ${normalisasiTeksCari(pesan)}`;
  const langkah = [];

  if (/(?:cari\s+(?:web|internet|berita|info\s+terbaru)|search\s+web|google)/i.test(s) && izinkanWeb) {
    langkah.push('web_cari');
  }
  if (/(?:cari\s+catatan|buka\s+catatan|temukan\s+catatan|catatan\s+tentang)/i.test(s)) {
    langkah.push('catatan_cari');
  }
  if (catatanKonteks || /(?:ringkas(?:kan)?\s+catatan|rangkum(?:kan)?\s+catatan|ringkas(?:kan)?\s+(?:itu|hasilnya|tadi))/i.test(s)) {
    langkah.push('catatan_ringkas');
  }
  if (/(?:(?:simpan|tulis|buat|jadikan)\s+(?:jadi\s+|sebagai\s+|ke\s+)?catatan|catatan\s+baru)/i.test(s)) {
    langkah.push('catatan_buat');
  }
  if (/(?:(?:buat|tambah|pecah\s+jadi)\s+(?:tugas|todo|to-do|checklist))/i.test(s)) {
    langkah.push('tugas_tambah');
  }
  if (/(?:(?:buat|tambah|jadwalkan|pasang)\s+(?:agenda|jadwal|acara|event|kalender|time.?block))/i.test(s)) {
    langkah.push('kalender_tambah_agenda');
  }
  if (/(?:putar|play|setel)\s+(?:musik|lagu)/i.test(s)) {
    langkah.push('musik_cari_putar');
  }
  if (/(?:sleep\s*timer|timer\s+tidur|matikan\s+musik\s+otomatis)/i.test(s)) {
    langkah.push('musik_sleep_timer');
  }
  if (/(?:slowed|reverb|nightcore|8d|lofi|lo-?fi|efek\s+audio)/i.test(s)) {
    langkah.push('musik_atur_efek');
  }

  return [...new Set(langkah)].slice(0, 4);
}

/* ── 6. SELF-VERIFICATION & HONEST EPISTEMICS ───────────────────────────── */

export function deteksiKlaimFaktaTerkini(pesan = '') {
  const s = `${String(pesan || '').toLowerCase()} ${normalisasiTeksCari(pesan)}`;
  return /(?:harga\s+(?:sekarang|hari\s+ini|terbaru|saham|emas|btc|bitcoin|kurs|dolar)|cuaca\s+(?:sekarang|hari\s+ini|besok)|berita\s+(?:terbaru|hari\s+ini)|skor\s+(?:terakhir|hari\s+ini|tadi\s+malam)|jadwal\s+rilis\s+terbaru|siapa\s+juara\s+terbaru|current\s+price|weather\s+today|latest\s+news|today'?s\s+score|今の天気|最新ニュース)/i.test(s);
}

const POLA_KLAIM_SUDAH_AKSI = /(?:(?:sudah|telah)\s+(?:ku|aku\s+|saya\s+)?(?:buatkan|buat|simpan|hapus|tambahkan|tambah|jadwalkan|pasang|putarkan|putar|kirim|ubah|rapikan|centang|arsipkan)\s+(?:catatan|tugas|todo|agenda|jadwal|acara|pengingat|reminder|lagu|musik|playlist|sleep\s*timer|tema|efek)|i(?:'ve| have)\s+(?:created|deleted|saved|scheduled|added|played)\s+(?:the\s+|your\s+)?(?:note|task|event|reminder|song|playlist))/i;

function cekAritmetikaSederhana(teks = '') {
  const temuan = [];
  const re = /\b(\d{1,6})\s*([+\-*×])\s*(\d{1,6})\s*=\s*(-?\d{1,12})\b/g;
  let m;
  while ((m = re.exec(String(teks || ''))) !== null) {
    const a = Number(m[1]);
    const op = m[2];
    const b = Number(m[3]);
    const klaim = Number(m[4]);
    const benar = op === '+' ? a + b : (op === '-' ? a - b : a * b);
    if (Number.isFinite(benar) && benar !== klaim) {
      temuan.push({
        jenis: 'aritmetika',
        ekspresi: `${a} ${op} ${b}`,
        klaim,
        benar,
      });
    }
    if (temuan.length >= 3) break;
  }
  return temuan;
}

/* Verifikasi mandiri balasan akhir sebelum tampil ke pengguna.
   Mengembalikan `{ teks, temuan, dikoreksi }`. */
export function verifikasiJawabanMandiri(jawaban = '', {
  adaTool = false,
  bahasa = 'id',
} = {}) {
  let out = String(jawaban || '').trim();
  const temuan = [];
  if (!out) return { teks: out, temuan, dikoreksi: false };

  /* 1. Anti-halusinasi klaim eksekusi tool ketika tidak ada tool yang benar-benar berjalan */
  if (!adaTool && POLA_KLAIM_SUDAH_AKSI.test(out)) {
    temuan.push({ jenis: 'klaim_tool_tanpa_eksekusi' });
    const catatan = bahasa === 'en'
      ? '(Honest note: I did not actually run that app action yet — let me know if you want me to run it explicitly.)'
      : (bahasa === 'ja'
        ? '（正直な補足：まだアプリ上の操作は実行していません。必要なら明示的に指示してください。）'
        : '(Catatan jujur: aku belum benar-benar menjalankan aksi itu di aplikasi — beri tahu jika ingin kujalankan langsung ya.)');
    out = `${out}\n\n${catatan}`;
  }

  /* 2. Cek aritmetika sederhana yang tertulis eksplisit */
  const salahHitung = cekAritmetikaSederhana(out);
  for (const s of salahHitung) {
    temuan.push(s);
    const koreksi = bahasa === 'en'
      ? `(Quick check: ${s.ekspresi} = ${s.benar}, not ${s.klaim}.)`
      : (bahasa === 'ja'
        ? `（計算の補足：${s.ekspresi} = ${s.benar} であり、${s.klaim} ではありません。）`
        : `(Koreksi hitung cepat: ${s.ekspresi} = ${s.benar}, bukan ${s.klaim}.)`);
    out = `${out}\n${koreksi}`;
  }

  return {
    teks: out,
    temuan,
    dikoreksi: temuan.length > 0,
  };
}

/* ── 7. SOCRATIC & ADAPTIVE TEACHING ────────────────────────────────────── */

export function deteksiNiatBelajar(pesan = '') {
  const s = `${String(pesan || '').toLowerCase()} ${normalisasiTeksCari(pesan)}`;
  return /(?:ajari\s+(?:aku|saya)|bimbing\s+(?:aku|saya)|jelaskan\s+pelan|belum\s+paham|kurang\s+paham|gimana\s+cara\s+mikir|kenapa\s+bisa\s+begitu|latihan\s+soal|socratic|teach\s+me|guide\s+me|help\s+me\s+understand|quiz\s+me|step\s+by\s+step|教えて|わかりやすく|練習問題)/i.test(s);
}

/* ── KOMPILER BLOK LAYER 2 (RAMAH KV-CACHE) ─────────────────────────────── */

export function susunBlokBrillianceDinamis({
  pesanUser = '',
  riwayatPesan = [],
  mode = 'character',
  catatanKonteks = null,
  sumberWebAda = false,
  izinkanWeb = false,
  padat = false,
} = {}) {
  const kedalaman = deteksiKedalamanKognitif(pesanUser, { mode });
  const domain = deteksiDomainKeahlian(pesanUser, { catatanKonteks });
  const subteks = analisisSubteksDanBlindSpot(pesanUser, riwayatPesan);
  const belajar = deteksiNiatBelajar(pesanUser);
  const butuhWebTerkini = deteksiKlaimFaktaTerkini(pesanUser) && !sumberWebAda;
  const rencanaTool = rencanakanLangkahTool(pesanUser, { izinkanWeb, catatanKonteks });

  const baris = [];
  if (kedalaman === 'mendalam') {
    baris.push('Kedalaman: MENDALAM (first-principles, akar masalah, trade-off & risiko tersembunyi secara ringkas dan jernih).');
  } else if (kedalaman === 'sedang' && !padat) {
    baris.push('Kedalaman: terstruktur dan mudah diikuti tanpa bertele-tele.');
  }
  if (domain) {
    baris.push(`Ranah aktif (${domain.label}): ${domain.panduan}`);
  }
  if (subteks.length) {
    baris.push(`Peka subteks: ${subteks[0].catatan}`);
  }
  if (belajar) {
    baris.push('Mode belajar Sokratik: jelaskan intuisi atau analogi singkat lebih dulu, pecah bertahap, lalu ajukan maks 1 pertanyaan pemandu agar pengguna ikut menalar (jangan langsung menyuapi seluruh jawaban akhir kecuali diminta).');
  }
  if (butuhWebTerkini) {
    baris.push('Epistemik jujur: pengguna menanyakan info terkini sementara data web belum tersedia — akui dengan tenang bahwa kamu belum memverifikasi info terbaru, jangan mengarang angka/harga/jadwal/berita.');
  }
  if (rencanaTool.length >= 2) {
    baris.push(`Rencana multi-langkah yang mungkin relevan: ${rencanaTool.join(' -> ')}.`);
  }

  return {
    teks: baris.length ? `[Quiet Brilliance]\n${baris.join('\n')}` : '',
    meta: {
      kedalaman,
      domainId: domain?.id || '',
      domainLabel: domain?.label || '',
      subteksIds: subteks.map(x => x.id),
      modeSokratik: belajar,
      butuhWebTerkini,
      rencanaTool,
    },
  };
}
