/* Cermin Bahasa/Dialek Otomatis, Resiliensi Typo/Konteks Berantakan, & Fuzzy Matcher — AI Hara v3 (Fase 3):
   1. Normalisasi teks tahan typo & singkatan chat (ID/EN/JA) — HANYA untuk pencocokan
      internal (Lorebook, Memori, RAG, Contoh Dialog), tidak pernah mengoreksi teks user.
   2. Jarak edit Damerau-Levenshtein ringan + ambang batas berbasis panjang kata (anti false-positive).
   3. Deteksi pesan terpotong / rujukan singkat (multi-turn context carryover).
   4. Deteksi bahasa (id | en | ja | mixed), register (santai | formal | netral),
      dan dialek daerah Nusantara (jawa, sunda, betawi, banjar, minang, bali, makassar, melayu).
   5. Guard aman untuk model lokal kecil (GGUF / mode padat): cerminkan bahasa utama & register,
      dan pakai Bahasa Indonesia santai natural bila dialek daerah jarang agar tidak mengarang kata. */

export const KAMUS_SINGKATAN_CHAT = Object.freeze({
  yg: 'yang',
  yng: 'yang',
  ga: 'tidak',
  gak: 'tidak',
  gk: 'tidak',
  ngga: 'tidak',
  nggak: 'tidak',
  g: 'tidak',
  tdk: 'tidak',
  bgt: 'banget',
  bgtt: 'banget',
  bkn: 'bukan',
  udh: 'sudah',
  udah: 'sudah',
  sdh: 'sudah',
  blm: 'belum',
  blom: 'belum',
  gmn: 'gimana',
  gmna: 'gimana',
  knp: 'kenapa',
  knpa: 'kenapa',
  dgn: 'dengan',
  sm: 'sama',
  sma: 'sama',
  utk: 'untuk',
  tuk: 'untuk',
  tp: 'tapi',
  tpi: 'tapi',
  krn: 'karena',
  krna: 'karena',
  jg: 'juga',
  jga: 'juga',
  skrg: 'sekarang',
  skg: 'sekarang',
  bsk: 'besok',
  kmrn: 'kemarin',
  kmren: 'kemarin',
  lg: 'lagi',
  lgi: 'lagi',
  td: 'tadi',
  sy: 'aku',
  sya: 'aku',
  aq: 'aku',
  gw: 'aku',
  gue: 'aku',
  km: 'kamu',
  kmu: 'kamu',
  lu: 'kamu',
  lo: 'kamu',
  loe: 'kamu',
  tlg: 'tolong',
  tlng: 'tolong',
  cpt: 'cepat',
  bnt: 'bantu',
  dtg: 'datang',
  plg: 'pulang',
  mkn: 'makan',
  tdr: 'tidur',
  cpek: 'capek',
  cpk: 'capek',
  dr: 'dari',
  dlm: 'dalam',
  bbrp: 'beberapa',
  mgkn: 'mungkin',
  mngkn: 'mungkin',
  kl: 'kalau',
  klo: 'kalau',
  klu: 'kalau',
  aj: 'saja',
  aja: 'saja',
  pny: 'punya',
  hr: 'hari',
  thn: 'tahun',
  bln: 'bulan',
  dpt: 'dapat',
  bisa: 'bisa',
  bs: 'bisa',
  bikin: 'buat',
  bkl: 'bakal',
  mksih: 'makasih',
  makasi: 'makasih',
  mksh: 'makasih',
  org: 'orang',
  orng: 'orang',
  trs: 'terus',
  trus: 'terus',
  bener: 'benar',
  bnr: 'benar',
  kgn: 'kangen',
  dmn: 'dimana',
  kpn: 'kapan',
  sapa: 'siapa',
  pa: 'apa',
  apaan: 'apa',
  gt: 'gitu',
  gtu: 'gitu',
  ni: 'ini',
  tu: 'itu',
  sbntr: 'sebentar',
  bntr: 'sebentar',
  pgn: 'pengen',
  mw: 'mau',
});

/* Marker dialek daerah Nusantara (berbobot: kuat=2, ringan=1).
   Ambang aktivasi >= 2 agar 1 kata homonim (mis. "kita", "kini", "pa") tidak salah deteksi. */
const POLA_DIALEK = Object.freeze({
  jawa: [
    { kata: ['piye', 'kepiye', 'opo', 'ora', 'kowe', 'sampun', 'monggo', 'tenan', 'durung', 'ngono', 'ngene', 'wes', 'wis', 'maturnuwun', 'matur', 'nuwun', 'sampeyan', 'jenengmu', 'neng', 'ning'], bobot: 2 },
    { kata: ['karo', 'nang', 'ono', 'meh', 'arep', 'isih', 'gae', 'sopo', 'kui', 'kuwi', 'mangan', 'turu', 'mlaku', 'kabeh'], bobot: 1 },
  ],
  sunda: [
    { kata: ['kumaha', 'naon', 'teu', 'abdi', 'anjeun', 'atuh', 'pisan', 'muhun', 'geus', 'haturnuhun', 'maneh', 'urang', 'saha', 'iraha', 'dimana', 'henteu', 'bade', 'euy'], bobot: 2 },
    { kata: ['nya', 'can', 'teh', 'mah', 'ka', 'keur', 'aing', 'dahar', 'sare'], bobot: 1 },
  ],
  betawi: [
    { kata: ['kagak', 'kaga', 'apaan', 'beud', 'nyokap', 'bokap', 'elu', 'ente', 'ane', 'bagen', 'etdah', 'buset'], bobot: 2 },
    { kata: ['gue', 'gw', 'lu', 'lo', 'loe', 'nih', 'dong', 'deh', 'banget', 'beneran', 'kek'], bobot: 1 },
  ],
  banjar: [
    { kata: ['pian', 'ulun', 'kadada', 'banar', 'kayapa', 'handak', 'bulik', 'piannya', 'ikam', 'lawas', 'bujuran', 'mauk', 'bejalan', 'kawa'], bobot: 2 },
    { kata: ['kada', 'jua', 'lah', 'han', 'pang', 'nang', 'wan', 'tu'], bobot: 1 },
  ],
  minang: [
    { kata: ['ambo', 'indak', 'baa', 'bana', 'wak', 'awak', 'denai', 'sanak', 'rancak', 'bilo', 'dimano', 'makanlah', 'kamari'], bobot: 2 },
    { kata: ['ang', 'jo', 'lai', 'kini', 'bisa', 'nan', 'dek', 'iko', 'itu'], bobot: 1 },
  ],
  bali: [
    { kata: ['tiang', 'kenken', 'napi', 'punapi', 'suksma', 'konden', 'ngiring', 'melah', 'tusing', 'sing', 'matur'], bobot: 2 },
    { kata: ['cai', 'suba', 'dija', 'nyen', 'bisa', 'aji', 'luh', 'beli'], bobot: 1 },
  ],
  makassar: [
    { kata: ['kodong', 'mami', 'kamma', 'apa ji', 'inji', 'nakke', 'katte', 'battuki'], bobot: 2 },
    { kata: ['ji', 'ki', 'mi', 'pi', 'pale', 'tawwa', 'toh', 'ndi', 'ta'], bobot: 1 },
  ],
  melayu: [
    { kata: ['takde', 'taknak', 'macammana', 'macam mana', 'awak', 'korang', 'bolehlah', 'sedap', 'bestnya', 'sangatlah'], bobot: 2 },
    { kata: ['tak', 'nak', 'jom', 'kan', 'ni', 'tu'], bobot: 1 },
  ],
});

const KATA_EN = new Set([
  'the', 'is', 'are', 'was', 'were', 'you', 'your', 'i', 'my', 'me', 'we', 'our',
  'what', 'why', 'how', 'when', 'where', 'who', 'can', 'could', 'would', 'should',
  'please', 'thank', 'thanks', 'hello', 'hi', 'hey', 'good', 'morning', 'night',
  'today', 'tired', 'happy', 'sad', 'help', 'explain', 'tell', 'about', 'with',
  'this', 'that', 'have', 'want', 'need', 'like', 'love', 'feel', 'just', 'very',
  'not', 'dont', "don't", 'im', "i'm", 'its', "it's", 'really', 'sorry', 'yes', 'no',
]);

const KATA_ID = new Set([
  'aku', 'kamu', 'saya', 'anda', 'yang', 'tidak', 'nggak', 'gak', 'bukan', 'dan',
  'atau', 'di', 'ke', 'dari', 'untuk', 'dengan', 'ini', 'itu', 'apa', 'siapa',
  'kenapa', 'mengapa', 'bagaimana', 'gimana', 'kapan', 'dimana', 'tolong', 'bantu',
  'makasih', 'terima', 'kasih', 'selamat', 'pagi', 'siang', 'sore', 'malam',
  'capek', 'lelah', 'sedih', 'senang', 'suka', 'mau', 'bisa', 'sudah', 'belum',
  'lagi', 'banget', 'hari', 'tadi', 'besok', 'kemarin', 'jadi', 'tapi', 'kalau',
  'karena', 'juga', 'aja', 'saja', 'nih', 'deh', 'dong', 'ya', 'sih', 'lah',
]);

const POLA_FORMAL_ID = /\b(?:saya|anda|bapak|ibu|mohon|terima\s+kasih\s+sebelumnya|dengan\s+hormat|perkenankan|izin\s+bertanya|berkenan|silakan|harap)\b/i;
const POLA_SANTAI_ID = /\b(?:aku|kamu|nggak|gak|ga|nih|dong|deh|banget|bgt|aja|kok|sih|dong|dongg|yah|yg|udh|blm|gmn|knp|gw|lu|gue|lo)\b/i;

/* ── 1. NORMALISASI TEKS & TYPO-RESILIENCE ──────────────────────────────── */

/* Pangkas huruf berulang berlebihan ("sylvaaaineee" -> "sylvaine", "maouuuu" -> "maou").
   Melindungi angka & pasangan huruf ganda alami seperlunya lewat fungsi pencocokan. */
export function lipatHurufBerulang(teks = '', maksUlang = 1) {
  const s = String(teks || '');
  const m = maksUlang === 2 ? '$1$1' : '$1';
  return s.replace(/([a-zA-Z\u3040-\u30ff])\1{2,}/g, m);
}

/* Bersihkan tanda baca bising dan lipat huruf berulang menjadi bentuk stabil. */
export function normalisasiTeksCari(teks = '', { ekspansiSingkatan = true } = {}) {
  const dasar = lipatHurufBerulang(String(teks || '').toLowerCase(), 1)
    .replace(/['’`´]/g, '')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!dasar || !ekspansiSingkatan) return dasar;
  return dasar
    .split(' ')
    .map(tok => KAMUS_SINGKATAN_CHAT[tok] || tok)
    .join(' ');
}

/* Hitung jumlah singkatan/typo berat dalam pesan pengguna (untuk memberi sinyal ramah di Layer 2). */
export function deteksiTeksBerantakan(teks = '') {
  const asli = String(teks || '').trim();
  if (!asli) return { adaTypoAtauSingkatan: false, adaHurufBerulang: false, adaSingkatan: false, jumlahSingkatan: 0 };
  const adaHurufBerulang = /([a-zA-Z])\1{2,}/.test(asli);
  const token = asli.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
  let jumlahSingkatan = 0;
  for (const t of token) {
    if (KAMUS_SINGKATAN_CHAT[t] && KAMUS_SINGKATAN_CHAT[t] !== t) jumlahSingkatan++;
  }
  const adaSingkatan = jumlahSingkatan >= 2 || (token.length <= 4 && jumlahSingkatan >= 1);
  return {
    adaTypoAtauSingkatan: adaHurufBerulang || adaSingkatan,
    adaHurufBerulang,
    adaSingkatan,
    jumlahSingkatan,
  };
}

/* Deteksi apakah pesan terbaru adalah fragmen / rujukan pendek lintas giliran ("yg itu", "terus?", "gmn?"). */
export function adalahPesanTerpotong(teks = '') {
  const s = String(teks || '').trim();
  if (!s) return false;
  const norm = normalisasiTeksCari(s);
  const kata = norm.split(/\s+/).filter(Boolean);
  if (kata.length > 5) return false;
  return /^(?:(?:yang|terus|lalu|nah|dan|tapi|jadi|maksudnya|gimana|kenapa|apa|bisa|kalau)\s*){0,2}(?:itu|ini|tadi|dia|nya|sih|dong|dongg|ya|iya|oh|gitu|mana|lagi|dong|nih|continue|lanjut|next|why|what|how|that|this|more)?$/.test(norm)
    || /^(?:yg|ya|iya|oh|hmm+|hm+|terus|trus|lanjut|maksudnya|gmn|gimana|knp|kenapa|yg mana|yg itu|yg tadi|trus gmn|oh gitu|kok bisa)[\s?!.,]*$/i.test(s);
}

/* Perluas kueri pencarian internal (Lorebook/Memori/RAG) saat pesan terbaru berupa fragmen singkat.
   Tidak pernah mengubah teks asli pesan pengguna di UI atau payload akhir. */
export function perkayaKueriLintasGiliran(pesanTerbaru = '', riwayatPesan = [], maksBalik = 2) {
  const terbaru = String(pesanTerbaru || '').trim();
  if (!adalahPesanTerpotong(terbaru) || !Array.isArray(riwayatPesan) || !riwayatPesan.length) {
    return terbaru;
  }
  const userSebelumnya = [];
  for (let i = riwayatPesan.length - 1; i >= 0 && userSebelumnya.length < maksBalik; i--) {
    const m = riwayatPesan[i];
    if (!m || (m.peran && m.peran !== 'user') || (m.role && m.role !== 'user')) continue;
    const t = String(m.teks ?? m.content ?? '').trim();
    if (t && t !== terbaru) userSebelumnya.unshift(t);
  }
  if (!userSebelumnya.length) return terbaru;
  return [...userSebelumnya, terbaru].join(' ');
}

/* ── 2. DAMERAU-LEVENSHTEIN & FUZZY KEYWORD MATCHER ────────────────────── */

export function jarakEditDamerau(a = '', b = '') {
  const s = String(a || '');
  const t = String(b || '');
  const n = s.length;
  const m = t.length;
  if (n === 0) return m;
  if (m === 0) return n;
  if (Math.abs(n - m) > 3) return Math.abs(n - m);

  const d = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 0; i <= n; i++) d[i][0] = i;
  for (let j = 0; j <= m; j++) d[0][j] = j;

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      let best = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + cost,
      );
      if (i > 1 && j > 1 && s[i - 1] === t[j - 2] && s[i - 2] === t[j - 1]) {
        best = Math.min(best, d[i - 2][j - 2] + cost);
      }
      d[i][j] = best;
    }
  }
  return d[n][m];
}

function ambangJarakUntukPanjang(len) {
  if (len <= 3) return 0; /* kata pendek wajib eksak agar tidak false positive */
  if (len <= 6) return 1;
  return 2;
}

/* Cek kecocokan satu kata kunci (tunggal atau frasa) terhadap korpus multi-turn.
   Mengembalikan `{ cocok: boolean, mode: 'exact' | 'fuzzy' | 'none' }`. */
export function cocokKataKunciFuzzy(kunciMentah = '', korpusMentah = '') {
  const kLow = String(kunciMentah || '').trim().toLowerCase();
  const cLow = String(korpusMentah || '').toLowerCase();
  if (!kLow || !cLow) return { cocok: false, mode: 'none' };

  /* 1. Cek eksak substring cepat (menjaga kompatibilitas 100% dengan Lorebook lama & CJK) */
  if (cLow.includes(kLow)) return { cocok: true, mode: 'exact' };

  /* 2. Normalisasi tanpa tanda baca & huruf berulang dilipat (tanpa ekspansi singkatan agar kunci tetap presisi) */
  const kNorm = normalisasiTeksCari(kLow, { ekspansiSingkatan: false });
  const cNorm = normalisasiTeksCari(cLow, { ekspansiSingkatan: false });
  if (!kNorm || !cNorm) return { cocok: false, mode: 'none' };
  if (cNorm.includes(kNorm)) return { cocok: true, mode: 'fuzzy' };

  /* 3. Bandingkan token 1-kata atau frasa sliding-window dengan jarak Damerau-Levenshtein */
  const kTok = kNorm.split(' ').filter(Boolean);
  const cTok = cNorm.split(' ').filter(Boolean);
  if (!kTok.length || !cTok.length) return { cocok: false, mode: 'none' };

  /* Frasa CJK tanpa spasi: cukup eksak / lipat huruf */
  if (kTok.length === 1 && /[\u3040-\u30ff\u4e00-\u9faf]/.test(kTok[0])) {
    return { cocok: false, mode: 'none' };
  }

  /* Token tunggal */
  if (kTok.length === 1) {
    const target = kTok[0];
    const ambang = ambangJarakUntukPanjang(target.length);
    if (ambang === 0) return { cocok: false, mode: 'none' };
    for (const ct of cTok) {
      if (Math.abs(ct.length - target.length) > ambang) continue;
      if (jarakEditDamerau(target, ct) <= ambang) {
        return { cocok: true, mode: 'fuzzy' };
      }
      /* Tangani variasi ganda alami seperti "sylvaaaineee" vs "sylvaine" (target dilipat=1) */
      if (jarakEditDamerau(lipatHurufBerulang(target, 1), lipatHurufBerulang(ct, 1)) <= ambang) {
        return { cocok: true, mode: 'fuzzy' };
      }
    }
    return { cocok: false, mode: 'none' };
  }

  /* Frasa multi-kata: sliding window sepanjang kTok.length */
  const ambangFrasa = Math.min(2, Math.max(1, Math.floor(kNorm.length / 7)));
  if (cTok.length >= kTok.length) {
    for (let i = 0; i <= cTok.length - kTok.length; i++) {
      const cand = cTok.slice(i, i + kTok.length).join(' ');
      if (jarakEditDamerau(kNorm, cand) <= ambangFrasa) {
        return { cocok: true, mode: 'fuzzy' };
      }
    }
  }

  return { cocok: false, mode: 'none' };
}

/* ── 3. DYNAMIC LANGUAGE & DIALECT MIRRORING ────────────────────────────── */

function deteksiDialekDaerah(teks = '') {
  const bersih = String(teks || '').toLowerCase().replace(/[^\p{L}\p{N}\s']/gu, ' ');
  const token = bersih.split(/\s+/).filter(Boolean);
  if (!token.length) return { dialek: '', skor: 0, kataTerdeteksi: [] };

  let terbaik = { dialek: '', skor: 0, kataTerdeteksi: [] };
  for (const [nama, grupList] of Object.entries(POLA_DIALEK)) {
    let skor = 0;
    const kena = [];
    for (const g of grupList) {
      for (const k of g.kata) {
        if (k.includes(' ')) {
          if (bersih.includes(k)) { skor += g.bobot; kena.push(k); }
        } else if (token.includes(k)) {
          skor += g.bobot;
          kena.push(k);
        }
      }
    }
    /* Minimal skor >= 2 agar 1 kata umum tidak memicu dialek palsu */
    if (skor >= 2 && skor > terbaik.skor) {
      terbaik = { dialek: nama, skor, kataTerdeteksi: [...new Set(kena)].slice(0, 4) };
    }
  }
  return terbaik;
}

function pesanHanyaSimbol(teks = '') {
  return !/[\p{L}]/u.test(String(teks || ''));
}

/* Deteksi profil bahasa, code-switching, register, & dialek dari pesan terbaru pengguna.
   Bila pesan terbaru hanya emoji/angka/tanda baca, mewarisi bahasa dari pesan user terakhir. */
export function deteksiBahasaDanDialek(pesanTerbaru = '', riwayatPesan = []) {
  let sumber = String(pesanTerbaru || '').trim();
  if (pesanHanyaSimbol(sumber) && Array.isArray(riwayatPesan)) {
    for (let i = riwayatPesan.length - 1; i >= 0; i--) {
      const m = riwayatPesan[i];
      if (!m || (m.peran && m.peran !== 'user') || (m.role && m.role !== 'user')) continue;
      const t = String(m.teks ?? m.content ?? '').trim();
      if (t && !pesanHanyaSimbol(t)) { sumber = t; break; }
    }
  }

  if (!sumber || pesanHanyaSimbol(sumber)) {
    return {
      bahasa: 'id',
      bahasaDominan: 'id',
      codeSwitch: false,
      pasanganBahasa: [],
      dialek: '',
      kataDialek: [],
      register: 'santai',
      typo: deteksiTeksBerantakan(''),
    };
  }

  const adaJa = /[\u3040-\u30ff\u4e00-\u9faf]/.test(sumber);
  const tokens = sumber.toLowerCase().replace(/[^\p{L}\p{N}'\s]/gu, ' ').split(/\s+/).filter(Boolean);
  let skorEn = 0;
  let skorId = 0;
  for (const t of tokens) {
    if (KATA_EN.has(t)) skorEn++;
    if (KATA_ID.has(t)) skorId++;
  }
  const dialekInfo = deteksiDialekDaerah(sumber);
  if (dialekInfo.dialek) skorId += dialekInfo.skor;

  let bahasaDominan = 'id';
  const pasangan = [];
  if (adaJa) {
    const latinKata = tokens.filter(t => /^[a-z]{2,}$/i.test(t)).length;
    if (latinKata >= 2 && (skorId >= 1 || skorEn >= 1)) {
      pasangan.push('ja', skorEn > skorId ? 'en' : 'id');
      bahasaDominan = 'ja';
    } else {
      bahasaDominan = 'ja';
      pasangan.push('ja');
    }
  } else if (skorEn >= 2 && skorEn > skorId) {
    bahasaDominan = 'en';
    pasangan.push('en');
    if (skorId >= 1) pasangan.push('id');
  } else if (skorId >= 1 && skorEn >= 2) {
    bahasaDominan = 'id';
    pasangan.push('id', 'en');
  } else if (skorEn === 1 && skorId === 0 && !/[\u3040-\u30ff]/.test(sumber) && tokens.length <= 3) {
    bahasaDominan = 'en';
    pasangan.push('en');
  } else {
    bahasaDominan = 'id';
    pasangan.push('id');
    if (skorEn >= 2) pasangan.push('en');
  }

  const codeSwitch = pasangan.length >= 2;
  const register = bahasaDominan === 'id'
    ? (POLA_FORMAL_ID.test(sumber) && !POLA_SANTAI_ID.test(sumber) ? 'formal' : 'santai')
    : 'netral';

  return {
    bahasa: codeSwitch ? 'mixed' : bahasaDominan,
    bahasaDominan,
    codeSwitch,
    pasanganBahasa: pasangan,
    dialek: bahasaDominan === 'id' ? dialekInfo.dialek : '',
    kataDialek: bahasaDominan === 'id' ? dialekInfo.kataTerdeteksi : [],
    register,
    typo: deteksiTeksBerantakan(sumber),
  };
}

const NAMA_BAHASA = Object.freeze({
  id: 'Bahasa Indonesia',
  en: 'English',
  ja: '日本語 (Japanese)',
});

const NAMA_DIALEK = Object.freeze({
  jawa: 'Jawa',
  sunda: 'Sunda',
  betawi: 'Betawi / Jakarta santai',
  banjar: 'Banjar',
  minang: 'Minang',
  bali: 'Bali',
  makassar: 'Makassar / Bugis-Melayu',
  melayu: 'Melayu',
});

/* Susun instruksi Layer 2 (dinamis, di akhir pesan — ramah KV-cache!) untuk Auto-Mirror
   Bahasa/Dialek + Resiliensi Typo/Fragmen, dengan GUARD AMAN untuk model lokal kecil (GGUF). */
export function susunInstruksiCerminBahasa(info, { modelLokalKecil = false, pakaiBarisEkspresi = false } = {}) {
  if (!info || typeof info !== 'object') return '';
  const baris = [];
  const namaUtama = NAMA_BAHASA[info.bahasaDominan] || 'Bahasa Indonesia';

  if (info.codeSwitch) {
    baris.push(`Bahasa pengguna campur (${info.pasanganBahasa.map(b => NAMA_BAHASA[b] || b).join(' + ')}): ikuti secara alami dengan dominan ${namaUtama}${pakaiBarisEkspresi ? ' (termasuk baris ekspresi di atas)' : ''}, jangan mengkritik campuran bahasa.`);
  } else {
    baris.push(`Balas dalam ${namaUtama}${pakaiBarisEkspresi ? ' (termasuk baris ekspresi *...* di atas)' : ''} mengikuti gaya bahasa terbaru pengguna.`);
  }

  /* Dialek daerah: penuh pada model cloud besar, guard aman pada model lokal kecil GGUF */
  if (info.dialek) {
    const labelD = NAMA_DIALEK[info.dialek] || info.dialek;
    if (modelLokalKecil && info.dialek !== 'betawi') {
      baris.push(`Pengguna memakai nuansa dialek ${labelD}: karena berjalan di model lokal ringan, balas hangat dalam Bahasa Indonesia santai yang natural (boleh menyapa balik maks 1 kata yang dipakai pengguna bila pasti paham, JANGAN mengarang kosakata ${labelD}).`);
    } else if (info.dialek === 'betawi') {
      baris.push('Pengguna memakai nuansa santai Jakarta/Betawi: balas santai, hangat, dan akrab tanpa memaksakan slang berlebihan.');
    } else {
      baris.push(`Pengguna memakai nuansa dialek ${labelD}: sesuaikan kehangatan atau selipkan sapaan ${labelD} yang natural bila yakin tepat; jangan sampai terasa dipaksakan.`);
    }
  } else if (info.bahasaDominan === 'id') {
    baris.push(info.register === 'formal'
      ? 'Register pengguna formal/sopan: jaga bahasa tetap halus, rapi, dan tidak terlalu santai.'
      : 'Register pengguna santai: gunakan ragam percakapan alami ("aku/kamu", "tapi", "jadi") tanpa kaku.');
  }

  if (info.typo?.adaTypoAtauSingkatan) {
    baris.push('Pahami maksud di balik typo, huruf berulang, atau singkatan chat pengguna secara tenang tanpa mengoreksi ejaannya.');
  }

  return baris.join(' ');
}
