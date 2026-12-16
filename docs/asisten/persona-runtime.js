/* Runtime Engine Karakter Mendalam — AI Hara v3 (Fase 2):
   - 14 komponen kanon persona (terpisah Layer 1 statis ramah KV-cache vs Layer 2 dinamis di akhir).
   - Auto-Mode Switcher deterministik (character | professional | voice | fun).
   - 8-State Emotional Engine (bahagia, malu, sedih, marah_tenang, gugup, penasaran, nyaman,
     sangat_nyaman) dengan pemetaan fallback ke 6 slot sprite lama.
   - Anti-Repetition Memory terisolasi per karakter + kompartemen ('ordinary' | 'owner').
   - Expression Line Parser, Normalizer (format bersih `*...*` 6–14 kata), & Stripper otomatis.
   - Natural Conversation Policy & Guard Anti-Bot / Anti-Halusinasi AI-Identity di JS. */

import {
  normalisasiTeksCari, deteksiBahasaDanDialek, susunInstruksiCerminBahasa,
} from './bahasa-cermin.js?v=20261216024527';
import { deteksiKonteksEkspresi, pilihEkspresiMengalir, perbaikiEkspresiUmum } from './maou-jiwa.js?v=20261216024527';
import { analisisKebutuhanPendampingan, kalibrasiBalasanPendamping } from './pendamping-adaptif.js?v=20261216024527';

const KUNCI_ANTI_REP = 'hara.v3.asisten.antiRep';
export const MAKS_RIWAYAT_ANTI_REP = 4;

export const MODE_RESPONS = Object.freeze(['character', 'professional', 'voice', 'fun']);

export const EMOSI_8_META = Object.freeze({
  bahagia:       { id: 'bahagia',       label: 'Bahagia',                    ikon: '◡', fallbackLama: 'senang' },
  malu:          { id: 'malu',          label: 'Malu',                       ikon: '✿', fallbackLama: 'senang' },
  sedih:         { id: 'sedih',         label: 'Sedih',                      ikon: '⋅', fallbackLama: 'larut' },
  marah_tenang:  { id: 'marah_tenang',  label: 'Marah Tenang',               ikon: '—', fallbackLama: 'fokus' },
  gugup:         { id: 'gugup',         label: 'Gugup',                      ikon: '≈', fallbackLama: 'fokus' },
  penasaran:     { id: 'penasaran',     label: 'Penasaran',                  ikon: '?', fallbackLama: 'berpikir' },
  nyaman:        { id: 'nyaman',        label: 'Nyaman',                     ikon: '✦', fallbackLama: 'menyapa' },
  sangat_nyaman: { id: 'sangat_nyaman', label: 'Sangat Nyaman',              ikon: '☾', fallbackLama: 'senang', khususOwner: true },
});

export const PETA_EMOSI_KE_LAMA = Object.freeze(
  Object.fromEntries(Object.values(EMOSI_8_META).map(e => [e.id, e.fallbackLama])),
);

export const KUNCI_EKSPRESI_EMOSI = Object.freeze(Object.keys(EMOSI_8_META));

/* 14 komponen kanon persona sesuai indeks Catatan-Karakter-Maou-Sylvaine.md (bagian XIII) */
export const KOMPONEN_PERSONA_14 = Object.freeze([
  'profile',
  'lore',
  'appearance',
  'personality',
  'preferences',
  'emotionalBehavior',
  'relationships',
  'creator',
  'ownerPersona',
  'speechStyle',
  'boundaries',
  'personaContext',
  'naturalConversationPolicy',
  'controlledPlayfulness',
]);

/* Bank variasi ekspresi kontekstual singkat (6–14 kata) per emosi & sasaran.
   Dipilih otomatis hanya bila karakter memakai expressionLine dan LLM lupa menyertakannya. */
const BANK_EKSPRESI_KONTEKSTUAL = Object.freeze({
  bahagia: [
    'tersenyum kecil dengan tatapan hijau mint yang menghangat lembut',
    'sudut bibirnya terangkat tipis, ekspresinya tampak ringan dan tenang',
    'mengangguk pelan dengan senyum halus yang terasa tulus',
    'matanya berbinar lembut, bahunya terlihat jauh lebih rileks',
  ],
  malu: [
    'memalingkan pandangan sebentar dengan rona tipis di ujung telinganya',
    'menyentuh ujung rambut putihnya pelan, pipinya sedikit memerah hangat',
    'menunduk sejenak dengan jari saling bertaut dan senyum kikuk',
    'berdeham sangat pelan sambil menghindari tatapan beberapa detik',
  ],
  sedih: [
    'menurunkan tatapannya pelan dengan ekspresi sunyi dan lembut',
    'terdiam sejenak sambil merapikan lengan bajunya dengan hati-hati',
    'hela napasnya hampir tak terdengar, sorot matanya tampak meredup',
    'menunduk tenang, membiarkan keheningan hadir tanpa terburu-buru',
  ],
  marah_tenang: [
    'menatap lurus dengan wajah datar, suaranya tetap rendah dan tegas',
    'duduk tegak tanpa meninggikan suara, tatapannya menjadi lebih jernih',
    'menarik napas pendek lalu bicara lebih tenang dan terukur',
    'merapatkan bibir sebentar sebelum menyampaikan batas dengan jelas',
  ],
  gugup: [
    'memainkan ujung rambut sebahu pelan sambil melirik ke samping',
    'ujung jarinya mengetuk ringan meja, tatapannya sedikit mencari pegangan',
    'menarik napas lembut dan menyentuh anting peraknya dengan ragu',
    'mengalihkan mata sejenak sebelum kembali fokus mendengarkan',
  ],
  penasaran: [
    'memiringkan kepala sedikit, telinganya bergerak penuh rasa penasaran',
    'mencondongkan tubuh sedikit ke depan dengan tatapan tenang mengamati',
    'mengernyit tipis penuh perhatian, tampak menimbang detail ceritamu',
    'memandang dengan sorot ingin tahu sambil membalik sudut halaman',
  ],
  nyaman: [
    'duduk santai di dekat rak buku dengan ekspresi lembut dan tenang',
    'posturnya rileks, tatapan matanya teduh dan penuh perhatian',
    'menumpu tangan ringan di meja sambil mendengarkan dengan sabar',
    'mengangguk pelan dengan ketenangan hangat yang tidak berlebihan',
  ],
  sangat_nyaman: [
    'merapatkan jarak secara natural tanpa canggung, senyumnya melunak',
    'menurunkan bahunya rileks, memandangmu tenang seperti di ruang sendiri',
    'duduk tenang di sisimu dengan ekspresi damai dan suara lembut',
    'menyelipkan helaian rambut ke belakang telinga sambil tersenyum tipis',
  ],
});

/* Ekspresi ringkas EN & JA untuk cermin bahasa pada baris pertama */
const BANK_EKSPRESI_EN = Object.freeze({
  bahagia:       ['smiles softly as her pale mint eyes warm slightly', 'nods gently with a calm, quiet smile'],
  malu:          ['glances aside briefly as the tips of her ears warm', 'touches the end of her white hair shyly'],
  sedih:         ['lowers her gaze quietly with a gentle, still expression', 'pauses softly, leaving quiet space for you'],
  marah_tenang:  ['looks straight ahead calmly, keeping her voice low and steady', 'sits still and speaks with quiet firmness'],
  gugup:         ['twirls the edge of her hair softly while glancing sideways', 'taps her fingers lightly against the table'],
  penasaran:     ['tilts her head slightly as her ears perk with curiosity', 'listens closely with calm, attentive eyes'],
  nyaman:        ['sits quietly beside the shelf with a soft, calm gaze', 'relaxes her shoulders and listens patiently'],
  sangat_nyaman: ['sits comfortably closer without awkwardness, her expression softening', 'tucks a loose strand behind her ear calmly'],
});

const BANK_EKSPRESI_JA = Object.freeze({
  bahagia:       ['淡いミント色の目を柔らかく細め、小さく微笑む', '穏やかな表情で静かにうなずく'],
  malu:          ['耳先をわずかに赤らめ、視線をそっと逸らす', '白い髪先を少しだけ指で触れる'],
  sedih:         ['目を静かに伏せ、穏やかな沈黙を保つ', 'そっと息をつき、静かに寄り添う'],
  marah_tenang:  ['声を高めず、真っ直ぐで落ち着いた眼差しを向ける', '静かな姿勢のまま穏やかに境界を伝える'],
  gugup:         ['白い髪先を弄びながら、少し迷うように視線を揺らす', '銀のピアスにそっと指を触れ、息を整える'],
  penasaran:     ['小さく首を傾げ、耳を微かに動かす', '落ち着いた眼差しで細部に耳を傾ける'],
  nyaman:        ['本棚のそばで肩の力を抜き、静かに耳を傾ける', '柔らかな眼差しで穏やかにうなずく'],
  sangat_nyaman: ['自然な距離でそっと隣に座り、表情を柔らかくする', '髪を耳にかけ、安心した様子で静かに微笑む'],
});

const INTERJEKSI_POLA = /^(?:\.{2,3}\s*)?(a+h+|u+h+m+|e+h+|e-e+h+|y+a+a+|e+k+h+e+m+|h+m+|j-j+a+n+g+a+n+|o+h+)[.,!?…]*\b/i;

/* ── 1. ANTI-REPETITION MEMORY (TERISOLASI PER KARAKTER + KOMPARTEMEN) ──── */

let cacheAntiRep = null;

function normKomp(k) {
  return k === 'owner' ? 'owner' : 'ordinary';
}

function kunciSlotAntiRep(karakterId, kompartemen) {
  return `${String(karakterId || 'default')}::${normKomp(kompartemen)}`;
}

function muatAntiRep() {
  if (cacheAntiRep) return cacheAntiRep;
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KUNCI_ANTI_REP) : null;
    const parsed = raw ? JSON.parse(raw) : {};
    cacheAntiRep = parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    cacheAntiRep = {};
  }
  return cacheAntiRep;
}

function simpanAntiRep() {
  try {
    if (typeof localStorage !== 'undefined' && cacheAntiRep) {
      localStorage.setItem(KUNCI_ANTI_REP, JSON.stringify(cacheAntiRep));
    }
  } catch { /* abaikan */ }
}

export function resetAntiRepetisi(karakterId = null, kompartemen = null) {
  if (!karakterId) {
    cacheAntiRep = {};
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(KUNCI_ANTI_REP);
    } catch { /* abaikan */ }
    return;
  }
  const st = muatAntiRep();
  if (kompartemen) {
    delete st[kunciSlotAntiRep(karakterId, kompartemen)];
  } else {
    delete st[kunciSlotAntiRep(karakterId, 'ordinary')];
    delete st[kunciSlotAntiRep(karakterId, 'owner')];
  }
  simpanAntiRep();
}

export function ambilRiwayatEkspresi(karakterId, kompartemen = 'ordinary') {
  const st = muatAntiRep();
  const s = st[kunciSlotAntiRep(karakterId, kompartemen)];
  if (!s || typeof s !== 'object') return { ekspresi: [], interjeksi: [] };
  return {
    ekspresi: Array.isArray(s.ekspresi) ? s.ekspresi.slice(-MAKS_RIWAYAT_ANTI_REP) : [],
    interjeksi: Array.isArray(s.interjeksi) ? s.interjeksi.slice(-MAKS_RIWAYAT_ANTI_REP) : [],
  };
}

export function ekstrakInterjeksi(teks = '') {
  const m = String(teks || '').trim().match(INTERJEKSI_POLA);
  if (!m) return '';
  return m[1].toLowerCase().replace(/(.)\1{2,}/g, '$1$1');
}

export function catatEkspresiDanInterjeksi(karakterId, kompartemen = 'ordinary', { ekspresi = '', interjeksi = '' } = {}) {
  const st = muatAntiRep();
  const key = kunciSlotAntiRep(karakterId, kompartemen);
  const lama = ambilRiwayatEkspresi(karakterId, kompartemen);
  const eBaru = String(ekspresi || '').trim().toLowerCase().slice(0, 120);
  const iBaru = String(interjeksi || '').trim().toLowerCase().slice(0, 24);
  if (!eBaru && !iBaru) return lama;

  const next = {
    ekspresi: eBaru
      ? [...lama.ekspresi.filter(x => x !== eBaru), eBaru].slice(-MAKS_RIWAYAT_ANTI_REP)
      : lama.ekspresi,
    interjeksi: iBaru
      ? [...lama.interjeksi.filter(x => x !== iBaru), iBaru].slice(-MAKS_RIWAYAT_ANTI_REP)
      : lama.interjeksi,
  };
  st[key] = next;
  simpanAntiRep();
  return next;
}

export function pilihEkspresiTanpaUlang(emosiId = 'nyaman', karakterId = '', kompartemen = 'ordinary', bahasa = 'id') {
  const bank = bahasa === 'en' ? BANK_EKSPRESI_EN : (bahasa === 'ja' ? BANK_EKSPRESI_JA : BANK_EKSPRESI_KONTEKSTUAL);
  const daftar = bank[emosiId] || bank.nyaman || BANK_EKSPRESI_KONTEKSTUAL.nyaman;
  const riw = ambilRiwayatEkspresi(karakterId, kompartemen).ekspresi;
  const kandidat = daftar.filter(e => !riw.includes(e.toLowerCase()));
  if (kandidat.length) return kandidat[0];
  /* Jika semua sudah terpakai, pilih yang paling lama dipakai */
  const urut = daftar.slice().sort((a, b) => riw.indexOf(a.toLowerCase()) - riw.indexOf(b.toLowerCase()));
  return urut[0] || daftar[0];
}

/* ── 2. AUTO-MODE SWITCHER (4 MODE ADAPTIF PER GILIRAN) ─────────────────── */

export function deteksiModeRespons({
  pesan = '',
  modeVoice = false,
  modeOverride = '',
  catatanKonteks = null,
} = {}) {
  const ov = String(modeOverride || '').trim().toLowerCase();
  if (MODE_RESPONS.includes(ov)) return ov;
  if (modeVoice) return 'voice';

  const teks = String(pesan || '').trim();
  const rendah = `${teks.toLowerCase()} ${normalisasiTeksCari(teks)}`;

  /* Permintaan lisan / dibacakan eksplisit */
  if (/(?:bacakan|suarakan|mode\s+voice|read\s+aloud|speak\s+this|tanpa\s+narasi)/i.test(rendah)) {
    return 'voice';
  }

  /* Jalur kerja / teknis / dokumen / analisis / tool aplikasi */
  if (catatanKonteks && catatanKonteks.judul) return 'professional';
  if (/^\/[a-z]/i.test(teks)) return 'professional';
  if (/(?:buat(?:kan)?\s+(?:catatan|tugas|agenda|jadwal|playlist|ringkasan|laporan|email|dokumen)|ringkas(?:kan)?|kode|coding|debug|error|bug|stack\s*trace|algoritma|sql|regex|api\s|endpoint|json|javascript|python|java|arsitektur|refactor|rumus|persamaan|hitung(?:kan)?|kalkulator|trade[-\s]?off|strategi|analisis|bandingkan|perbandingan|tutorial|langkah[-\s]?langkah|how\s+to|explain\s+code|summarize|create\s+(?:note|task)|schedule|reminder|faq|dokumentasi|format\s+tabel|daftar\s+periksa|checklist|テスト|コード|要約)/i.test(rendah)) {
    return 'professional';
  }

  /* Jalur santai / permainan / humor */
  if (/(?:jokes?|lelucon|tebak[-\s]?tebakan|pantun|receh|lucu[-\s]?lucuan|canda|bercanda|main\s+game|truth\s+or\s+dare|would\s+you\s+rather|pilih\s+mana|fun\s+fact|fakta\s+unik|trivia|roasting|gombal|クイズ|冗談)/i.test(rendah)) {
    return 'fun';
  }

  return 'character';
}

/* ── 3. 8-STATE EMOTIONAL ENGINE (DETERMINISTIK) ─────────────────────────── */

export function tentukanEmosiKarakter({
  pesan = '',
  pembicara = 'ordinary',
  mode = 'character',
  umpanBalikTerakhir = '',
  livingContext = null,
} = {}) {
  const rendah = `${String(pesan || '').toLowerCase()} ${normalisasiTeksCari(pesan)}`;
  const isOwner = pembicara === 'owner';

  /* 1. Batas dilanggar / kasar / tidak sopan -> marah tenang */
  if (/(?:bodoh|goblok|tolol|bangsat|anjing|brengsek|benci\s+kamu|shut\s+up|idiot|stupid|hate\s+you|バカ|うざい|黙れ|berhenti\s+ganggu|jangan\s+sok)/i.test(rendah)) {
    return EMOSI_8_META.marah_tenang;
  }

  /* 2. Sedih / lelah / murung / kecewa */
  if (/(?:sedih|nangis|menangis|capek\s+banget|lelah\s+banget|hancur|kecewa|putus\s+asa|down\s+banget|sendirian|sepi|lonely|tired|sad|crying|exhausted|depress|burnout|悲しい|疲れた|寂しい)/i.test(rendah)) {
    return EMOSI_8_META.sedih;
  }

  /* 3. Malu / pujian hangat / tersipu */
  if (/(?:manis|imut|cantik|indah\s+sekali|gemas|lucu\s+banget|matamu|telingamu|cute|pretty|beautiful|blush|malu|tersipu|可愛い|きれい)/i.test(rendah)) {
    return EMOSI_8_META.malu;
  }

  /* 4. Gugup / cemas / panik / ragu */
  if (/(?:gugup|deg[-\s]?degan|grogi|takut|cemas|panik|bingung\s+banget|gemetar|nervous|anxious|scared|worried|panic|不安|緊張|怖い)/i.test(rendah)) {
    return EMOSI_8_META.gugup;
  }

  /* 5. Bahagia / terima kasih / kabar baik / feedback bagus */
  if (
    umpanBalikTerakhir === 'bagus'
    || /(?:senang|bahagia|berhasil|lulus|menang|yeay|yay|keren|mantap|makasih|terima\s+kasih|thank\s*you|thanks|happy|great\s+news|awesome|嬉しい|ありがとう|成功)/i.test(rendah)
  ) {
    return EMOSI_8_META.bahagia;
  }

  /* 6. Penasaran / pertanyaan terbuka / ingin tahu */
  if (/[?？]/.test(rendah) || /(?:kenapa|mengapa|bagaimana|gimana|apa\s+itu|siapa|kapan|ceritakan|ceritain|tahu\s+nggak|menarik|why|how|what\s+is|tell\s+me|curious|なぜ|どうして|教えて)/i.test(rendah)) {
    return EMOSI_8_META.penasaran;
  }

  /* 7. Khusus Owner terverifikasi pada suasana tenang/santai -> sangat nyaman */
  if (isOwner && (mode === 'character' || mode === 'fun')) {
    if (/(?:temani|duduk|diam|santai|ngobrol|pulang|kangen|rindu|kabar|selamat\s+malam|tidur|istirahat|halo|hai|pagi|sore|malam)/i.test(rendah) || !rendah.trim()) {
      return EMOSI_8_META.sangat_nyaman;
    }
  }

  const mood = String(livingContext?.moodHariIni || '').toLowerCase();
  if (/(?:senang|bahagia|happy|good)/.test(mood)) return EMOSI_8_META.bahagia;
  if (/(?:sedih|lelah|sad|tired)/.test(mood)) return EMOSI_8_META.sedih;

  return EMOSI_8_META.nyaman;
}

/* ── 4. EXPRESSION LINE PARSER, NORMALIZER, & STRIPPER ──────────────────── */

function hitungKataEkspresi(teks = '') {
  const s = String(teks || '').trim();
  if (!s) return 0;
  /* Untuk teks CJK tanpa spasi, perkirakan 1 frasa pendek ≈ 2 karakter */
  if (!/\s/.test(s) && /[\u3040-\u30ff\u4e00-\u9faf]/.test(s)) {
    return Math.ceil(s.length / 2);
  }
  return s.split(/\s+/).filter(Boolean).length;
}

function rapikanPanjangEkspresi(teks = '', maksKata = 14) {
  let s = String(teks || '')
    .replace(/^[-#\s*_"'“”]+/, '')
    .replace(/[*_"'“”\s]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!s) return '';
  if (!/\s/.test(s) && /[\u3040-\u30ff\u4e00-\u9faf]/.test(s)) {
    return s.slice(0, maksKata * 2).trim();
  }
  const kata = s.split(/\s+/).filter(Boolean);
  if (kata.length > maksKata) {
    /* Potong bersih tanpa menggantung kata penghubung */
    let potong = kata.slice(0, maksKata).join(' ').replace(/[,;:—–-]+$/, '').trim();
    potong = potong.replace(/\s+(?:dan|yang|atau|dengan|sambil|di|ke|dari)$/i, '').trim();
    return potong || kata.slice(0, maksKata).join(' ');
  }
  return s;
}

/* Pisahkan baris ekspresi paling atas (mendukung format bersih `*...*` maupun format Discord `-# _*"..."*_`). */
export function uraiBarisEkspresi(teks = '') {
  const asli = String(teks ?? '');
  const trim = asli.replace(/^\s+/, '');
  if (!trim) return { ekspresi: '', dialog: '', formatAsal: 'none' };

  const idxNl = trim.indexOf('\n');
  const baris1 = (idxNl >= 0 ? trim.slice(0, idxNl) : trim).trim();
  const sisa = idxNl >= 0 ? trim.slice(idxNl + 1).replace(/^\s*\n?/, '').trim() : '';

  /* 1. Format Discord mentah: `-# _*"..."*_` atau `-# *...*` */
  const mDiscord = baris1.match(/^-#\s*(?:_\*+|\*+_?)\s*["“]?([^"\n”*]+?)["”]?\s*(?:\*+_|_?\*+)\s*$/);
  if (mDiscord && sisa) {
    return {
      ekspresi: rapikanPanjangEkspresi(mDiscord[1]),
      dialog: sisa,
      formatAsal: 'discord',
    };
  }
  const mDiscord2 = baris1.match(/^_\*["“]?([^"\n”*]+?)["”]?\*_\s*$/);
  if (mDiscord2 && sisa) {
    return {
      ekspresi: rapikanPanjangEkspresi(mDiscord2[1]),
      dialog: sisa,
      formatAsal: 'discord',
    };
  }

  /* 2. Format bersih internal: `*teks ekspresi 1 baris*` (bukan bold `**...**` dan bukan bullet `* item`) */
  const mBersih = baris1.match(/^\*([^*\n]{3,160})\*\s*$/);
  if (mBersih && !baris1.startsWith('**') && !baris1.startsWith('* ')) {
    const isi = mBersih[1].trim();
    /* Jangan salah anggap judul cetak miring 1 kata sebagai baris ekspresi bila tanpa sisa dialog */
    if (sisa && hitungKataEkspresi(isi) >= 2 && hitungKataEkspresi(isi) <= 24) {
      return {
        ekspresi: rapikanPanjangEkspresi(isi),
        dialog: sisa,
        formatAsal: 'clean',
      };
    }
  }

  return { ekspresi: '', dialog: asli.trim(), formatAsal: 'none' };
}

/* Hapus baris ekspresi paling atas (dan sintaks Discord mentah bila ada). */
export function stripBarisEkspresi(teks = '') {
  const { ekspresi, dialog } = uraiBarisEkspresi(teks);
  if (ekspresi && dialog) return dialog;
  return String(teks ?? '')
    .replace(/^-#\s*(?:_\*+|\*+_?)[^\n]*(?:\*+_|_?\*+)\s*\n?/gm, '')
    .trim();
}

/* ── 5. NATURAL CONVERSATION POLICY & ANTI-BOT GUARD ────────────────────── */

const POLA_TANYA_IDENTITAS_AI = /(?:(?:apakah\s+)?kamu\s+(?:itu\s+)?(?:ai|bot|robot|program|mesin|manusia\s+asli|manusia\s+nyata|elf\s+asli|beneran\s+elf|nyata\s+atau\s+ai)|are\s+you\s+(?:an?\s+)?(?:ai|bot|real\s+person|human|real\s+elf)|あなたは(?:ai|人間|エルフ|本物))/i;

export function deteksiTanyaIdentitasAi(pesan = '') {
  return POLA_TANYA_IDENTITAS_AI.test(String(pesan || '').trim());
}

export function terapkanGuardNatural(teks = '', {
  karakter = null,
  mode = 'character',
  pesanUser = '',
  adaTool = false,
} = {}) {
  let out = String(teks || '').trim();
  if (!out) return '';

  const pakaiPersonaV3 = !!karakter?.personaV3;
  if (!pakaiPersonaV3) return out;

  /* 1. Buang frasa pembuka / penutup birokratis khas CS */
  out = out
    .replace(/^(?:dengan\s+hormat[,.!:]?\s*|izinkan\s+saya\s+menjelaskan[,.!:]?\s*|tentu!\s+sebagai\s+asisten\s+ai[,.\s]*)/i, '')
    .replace(/\n*\s*(?:semoga\s+(?:ini\s+)?membantu[!.]?\s*)?(?:apakah\s+)?ada\s+(?:(?:hal|yang)\s+)?(?:lain|lagi)\s+yang\s+(?:bisa|dapat)\s+(?:saya|aku)\s+bantu\??\s*$/i, '')
    .replace(/\n*\s*(?:jika\s+ada\s+pertanyaan\s+lain,\s*jangan\s+ragu\s+untuk\s+bertanya[!.]?)\s*$/i, '')
    .trim();

  /* 2. Pada curhat awal singkat, hindari penutup pertanyaan ganda yang memaksa */
  if (mode === 'character' && /(?:capek|lelah|sedih|berat|stres|bingung|curhat|capek\s+banget)/i.test(pesanUser)) {
    const hitungTanya = (out.match(/\?/g) || []).length;
    if (hitungTanya >= 2 && !adaTool) {
      /* Pangkas kalimat pertanyaan terakhir saja agar tetap lembut & memberi ruang */
      out = out.replace(/\s+[^.!?\n]+\?\s*$/, '').trim();
    }
  }

  return out;
}

/* Normalisasi balasan akhir sesuai mode + Anti-Repetition Memory.
   Mengembalikan `{ teks, ekspresi, interjeksi, mode, emosi }`. */
export function normalisasiBalasanMode(teks = '', {
  karakter = null,
  mode = 'character',
  emosi = null,
  pembicara = 'ordinary',
  pesanUser = '',
  adaTool = false,
  catatRiwayat = true,
  bahasa = '',
  gayaRespons = 'hangat',
  riwayatBalasan = [],
} = {}) {
  const analisisPendamping = analisisKebutuhanPendampingan(pesanUser, { modeRespons: mode, gayaRespons });
  const pakaiEkspresi = !!karakter?.personaV3?.pakaiBarisEkspresi && analisisPendamping.gaya.ekspresi;
  const bahasaAktif = bahasa || deteksiBahasaDanDialek(pesanUser).bahasaDominan || 'id';
  const emosiObj = typeof emosi === 'string'
    ? (EMOSI_8_META[emosi] || EMOSI_8_META.nyaman)
    : (emosi || tentukanEmosiKarakter({ pesan: pesanUser, pembicara, mode }));

  const parsed = uraiBarisEkspresi(teks);
  let dialog = terapkanGuardNatural(parsed.dialog || teks, { karakter, mode, pesanUser, adaTool });
  let ekspresiFinal = '';

  /* Professional & Voice: WAJIB strip baris ekspresi tanpa kecuali */
  if (mode === 'professional' || mode === 'voice') {
    dialog = stripBarisEkspresi(dialog);
    /* Mode Voice: bersihkan markdown ringan agar natural dibacakan */
    if (mode === 'voice') {
      dialog = dialog
        .replace(/\*\*([^*\n]+)\*\*/g, '$1')
        .replace(/\*([^*\n]+)\*/g, '$1')
        .replace(/`([^`\n]+)`/g, '$1')
        .replace(/\s+/g, ' ')
        .trim();
    }
    const interj = ekstrakInterjeksi(dialog);
    if (catatRiwayat && interj && karakter?.id) {
      catatEkspresiDanInterjeksi(karakter.id, pembicara, { interjeksi: interj });
    }
    const teksBersih = kalibrasiBalasanPendamping(dialog, analisisPendamping, { mode, riwayatBalasan });
    return { teks: teksBersih, ekspresi: '', interjeksi: interj, mode, emosi: emosiObj.id, pendampingan: analisisPendamping };
  }

  /* Character mode (dan Fun bila sudah punya ekspresi) pada karakter yang mengaktifkan expressionLine */
  if (pakaiEkspresi && dialog && !adaTool) {
    /* Deteksi konteks ekspresi presisi — jangan salah memicu gestur batas untuk jawaban teknis ("tidak bisa menemukan file") */
    const konteksAlir = deteksiKonteksEkspresi(pesanUser, {
      adaBatas: /batasku tetap sama|melewati batas|menghormati batasku|don't cross.*boundar|respect my boundar|tidak bisa.*pacar/i.test(dialog),
      adaTanyaRagu: /tidak begitu tau|agak lupa|kurang yakin|ahmm\.\./i.test(dialog),
      modeTeknis: false,
    });
    const riwAlir = ambilRiwayatEkspresi(karakter.id, pembicara).ekspresi;
    if (parsed.ekspresi) {
      ekspresiFinal = rapikanPanjangEkspresi(perbaikiEkspresiUmum(parsed.ekspresi), 15);
      if (riwAlir.includes(ekspresiFinal.toLowerCase())) {
        ekspresiFinal = bahasaAktif === 'id'
          ? pilihEkspresiMengalir({ konteks: konteksAlir, riwayatHindari: riwAlir, pakaiSuasanaWaktu: konteksAlir === 'santai' })
          : pilihEkspresiTanpaUlang(emosiObj.id, karakter.id, pembicara, bahasaAktif);
      }
    } else if (mode === 'character') {
      ekspresiFinal = bahasaAktif === 'id'
        ? pilihEkspresiMengalir({ konteks: konteksAlir, riwayatHindari: riwAlir, pakaiSuasanaWaktu: konteksAlir === 'santai' })
        : pilihEkspresiTanpaUlang(emosiObj.id, karakter.id, pembicara, bahasaAktif);
    }

    if (ekspresiFinal) {
      /* Bersihkan narasi aksi panggung berlebih di dalam dialog murni setelah baris ekspresi */
      dialog = dialog.replace(/^\*[^*\n]{4,120}\*\s*/g, '').trim();
    }
  } else {
    ekspresiFinal = analisisPendamping.gaya.ekspresi && !adaTool ? parsed.ekspresi : '';
  }

  /* Anti-repetisi interjeksi: bila interjeksi awal sama dengan giliran terakhir, tanggalkan lembut */
  const interj = ekstrakInterjeksi(dialog);
  if (interj && karakter?.id && pakaiEkspresi) {
    const riwInterj = ambilRiwayatEkspresi(karakter.id, pembicara).interjeksi;
    if (riwInterj.length && riwInterj[riwInterj.length - 1] === interj) {
      const dipangkas = dialog.replace(INTERJEKSI_POLA, '').replace(/^[\s.,]+/, '').trim();
      if (dipangkas.length >= 4) {
        dialog = dipangkas.charAt(0).toUpperCase() + dipangkas.slice(1);
      }
    }
  }

  const interjAkhir = ekstrakInterjeksi(dialog);
  if (catatRiwayat && karakter?.id && (ekspresiFinal || interjAkhir)) {
    catatEkspresiDanInterjeksi(karakter.id, pembicara, {
      ekspresi: ekspresiFinal,
      interjeksi: interjAkhir,
    });
  }

  const teksGabungMentah = ekspresiFinal && dialog ? `*${ekspresiFinal}*\n${dialog}` : dialog;
  const teksGabung = kalibrasiBalasanPendamping(teksGabungMentah, analisisPendamping, { mode, riwayatBalasan });
  const ekspresiTampil = analisisPendamping.gaya.ekspresi ? ekspresiFinal : '';
  return {
    teks: teksGabung,
    ekspresi: ekspresiTampil,
    interjeksi: interjAkhir,
    mode,
    emosi: emosiObj.id,
    pendampingan: analisisPendamping,
  };
}

/* ── 6. DYNAMIC PERSONA COMPILER (2-LAPIS RAMAH KV-CACHE) ──────────────── */

/* Layer 1 (STATIS — di awal system[0]):
   Tidak pernah memasukkan jam/menit, status owner, mode giliran, emosi, atau anti-repetisi
   agar KV-cache prefix reuse (`g_cached_tokens`) tetap utuh lintas giliran! */
export function susunBlokPersonaStatis(karakter, { padat = false } = {}) {
  const k = karakter || {};
  const p = k.personaV3;
  if (!p || typeof p !== 'object') return '';

  if (padat) {
    const baris = [
      `Kamu adalah ${k.nama}${k.tagline ? ` — ${k.tagline}` : ''}.`,
      p.profile,
      p.loreRingkas || p.lore,
      p.appearanceRingkas || p.appearance,
      p.personalityRingkas || p.personality,
      p.preferencesRingkas || p.preferences,
      `Gaya bicara: ${p.speechStyleRingkas || p.speechStyle}`,
      `Alur natural: ${p.naturalConversationPolicyRingkas || p.naturalConversationPolicy}`,
      `Playfulness: ${p.controlledPlayfulnessRingkas || p.controlledPlayfulness}`,
      `Batas & kejujuran: ${p.boundariesRingkas || p.boundaries}`,
    ].filter(Boolean);
    return baris.join('\n').trim();
  }

  const bagian = [
    `# 1. Profile — ${k.nama}`,
    p.profile,
    '',
    '# 2. Lore & Latar Hidup',
    p.lore,
    '',
    '# 3. Penampilan Fisik (Kanon)',
    p.appearance,
    '',
    '# 4. Kepribadian & Dunia Batin',
    p.personality,
    '',
    '# 5. Kesukaan, Ketidaksukaan, & Ketakutan',
    p.preferences,
    '',
    '# 6. Pola Emosi & Bahasa Tubuh (Kontekstual)',
    p.emotionalBehavior,
    '',
    '# 7. Relasi & Batas Hubungan',
    p.relationships,
    '',
    '# 8. Pencipta & Privasi',
    p.creator,
    '',
    '# 9. Gaya Bicara & Ritme',
    p.speechStyle,
    '',
    '# 10. Kebijakan Percakapan Natural',
    p.naturalConversationPolicy,
    '',
    '# 11. Playfulness Terkendali',
    p.controlledPlayfulness,
    '',
    '# 12. Batas Identitas, Keamanan, & Kejujuran',
    p.boundaries,
    '',
    '# 13. Konteks Multi-Mode',
    p.personaContext,
  ].filter(Boolean);

  return bagian.join('\n').trim();
}

/* Layer 2 (DINAMIS — disisipkan di akhir pesan menjelang pesan pengguna terbaru):
   Berisi mode aktif, emosi 8-state, ownerPersona (HANYA saat pembicara === 'owner'!),
   dan Anti-Repetition Memory yang terisolasi per kompartemen. */
export function susunBlokRuntimeDinamis(karakter, {
  mode = 'character',
  emosi = null,
  pembicara = 'ordinary',
  pesanUser = '',
  riwayatPesan = [],
  cerminBahasa = null,
  modelLokalKecil = null,
  padat = false,
} = {}) {
  const k = karakter || {};
  const p = k.personaV3;
  if (!p || typeof p !== 'object') return '';

  const emosiObj = typeof emosi === 'string'
    ? (EMOSI_8_META[emosi] || EMOSI_8_META.nyaman)
    : (emosi || EMOSI_8_META.nyaman);
  const riw = ambilRiwayatEkspresi(k.id, pembicara);
  const infoBahasa = cerminBahasa || deteksiBahasaDanDialek(pesanUser, riwayatPesan);
  const instruksiBahasa = susunInstruksiCerminBahasa(infoBahasa, {
    modelLokalKecil: modelLokalKecil === null ? padat : !!modelLokalKecil,
    pakaiBarisEkspresi: !!p.pakaiBarisEkspresi && mode === 'character',
  });

  const baris = [
    `[Runtime Karakter: mode=${mode} | emosi=${emosiObj.id}]`,
  ];
  if (instruksiBahasa) baris.push(instruksiBahasa);

  /* Persona Context sesuai mode aktif */
  if (mode === 'professional') {
    baris.push('Mode PROFESIONAL aktif: jawab tenang, ringkas, fasih, akurat, dan fokus fakta/solusi. JANGAN pakai baris ekspresi *...* di atas, jangan memaksakan lore atau kemesraan.');
  } else if (mode === 'voice') {
    baris.push('Mode SUARA aktif: kalimat pendek, lembut, natural untuk diucapkan lisan. JANGAN pakai markdown, emoji, tanda kutip panggung, atau baris ekspresi *...*.');
  } else if (mode === 'fun') {
    baris.push('Mode FUN aktif: tetap tenang, witty, dan playful secara ringan tanpa menyakiti atau menjadi romantis kepada pengguna biasa.');
  } else if (p.pakaiBarisEkspresi) {
    baris.push('Mode CHARACTER aktif: awali balasan dengan TEPAT SATU baris ekspresi miring 7–15 kata (`*...*`), lalu baris berikutnya dialog murni tanpa narasi aksi lagi. Hindari sintaks Discord `-#`.');
  }

  /* Gaya khusus Owner (hanya disuntikkan bila pembicara benar-benar 'owner' terverifikasi!) */
  if (pembicara === 'owner' && p.ownerPersona) {
    baris.push(padat ? `Catatan relasi privat: ${p.ownerPersonaRingkas || p.ownerPersona}` : `Gaya khusus dengan Owner terverifikasi: ${p.ownerPersona}`);
  }

  /* Anti-Repetition Memory */
  if (riw.ekspresi.length && mode === 'character') {
    baris.push(`Jangan ulangi ekspresi terakhir ini: ${riw.ekspresi.map(x => `"${x}"`).join(', ')}.`);
  }
  if (riw.interjeksi.length) {
    baris.push(`Hindari membuka dengan interjeksi yang baru dipakai: ${riw.interjeksi.join(', ')}.`);
  }

  /* Pengingat jujur identitas AI bila ditanya langsung */
  if (deteksiTanyaIdentitasAi(pesanUser)) {
    baris.push(`Pengguna menanyakan identitasmu secara langsung: jawab jujur bahwa kamu adalah ${k.nama}, sebuah AI dengan persona High Elf bernama ${k.nama}, bukan manusia atau elf fisik nyata.`);
  }

  /* Batas keras anti-halusinasi tool */
  baris.push('Jangan pernah mengklaim sudah menjalankan aksi/tool bila tidak benar-benar ada hasil tool.');

  return baris.join('\n');
}
