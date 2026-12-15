/* B2 · Pencarian Makna (Semantic Search) & Rekomendasi Catatan Terkait (100% Lokal + ONNX On-Demand):
   - Murni tanpa DOM sehingga bisa langsung dipakai di Web Worker (`cari-worker.js`), `cari-inti.js`,
     dan `panels.js` (Panel Catatan Terkait AI).
   - Menggabungkan:
     1. Pemetaan Konsep Multibahasa (ID / EN / JA) untuk menangkap kemiripan makna meski kata berbeda
        (mis. "cara hemat pengeluaran" <-> "Anggaran Belanja & Tips Menabung").
     2. Stemming ringan ID/EN + 3-gram karakter (termasuk CJK/Jepang) dalam ruang vektor L2-normalized.
     3. Jalur ONNX on-demand (`semantic-minilm`) via `ai-manajer.js` saat dipicu di thread utama. */

const DIM_GRAM = 192;
const STOPWORDS = new Set([
  'yang', 'dan', 'di', 'ke', 'dari', 'untuk', 'pada', 'dengan', 'atau', 'ini', 'itu', 'adalah',
  'akan', 'sudah', 'telah', 'tidak', 'bukan', 'saya', 'aku', 'kamu', 'kita', 'mereka', 'ada',
  'cara', 'tips', 'buat', 'bisa', 'agar', 'supaya', 'oleh', 'dalam', 'saat', 'jika', 'bila',
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were', 'have', 'has',
  'how', 'what', 'when', 'where', 'why', 'about', 'into', 'your', 'our', 'can', 'not',
]);

/* Klaster konsep lintas bahasa (ID + EN + JA): tiap klaster memiliki kata akar/stem & label ramah */
export const KLASTER_KONSEP = Object.freeze([
  {
    id: 'keuangan', label: 'Keuangan & Hemat',
    kata: ['uang', 'hemat', 'tabung', 'nabung', 'anggar', 'budget', 'belanja', 'gaji', 'tagih', 'keluar',
      'biaya', 'bayar', 'harga', 'diskon', 'invest', 'saham', 'reksa', 'utang', 'cicil', 'pajak', 'kas',
      'dompet', 'keuang', 'money', 'save', 'saving', 'expense', 'spend', 'bill', 'salary', 'finance',
      'income', 'cost', 'cheap', '家計', '節約', '貯金', '予算', '支出', '給料'],
  },
  {
    id: 'perjalanan', label: 'Perjalanan & Wisata',
    kata: ['libur', 'wisata', 'pantai', 'gunung', 'perjalanan', 'piknik', 'tamasya', 'tiket', 'hotel', 'pesawat', 'kereta', 'koper',
      'packing', 'paspor', 'bandara', 'bali', 'jogja', 'bandung', 'jepang', 'tokyo', 'peta', 'rute', 'pulau', 'tropis',
      'travel', 'trip', 'vacation', 'holiday', 'beach', 'flight', 'itinerary', 'camp', 'tour',
      '旅行', '観光', '休暇', 'ホテル', '空港'],
  },
  {
    id: 'kerja', label: 'Kerja & Proyek',
    kata: ['kerja', 'rapat', 'proyek', 'kantor', 'klien', 'lapor', 'deadline', 'tenggat', 'tim', 'presentasi',
      'slide', 'sprint', 'kontrak', 'bisnis', 'produk', 'rilis', 'evaluasi', 'notulen', 'agenda', 'bos',
      'work', 'meeting', 'project', 'client', 'report', 'office', 'business', 'team', 'release', 'task',
      '仕事', '会議', '企画', '締切', '報告'],
  },
  {
    id: 'belajar', label: 'Belajar & Riset',
    kata: ['belajar', 'kuliah', 'ujian', 'materi', 'buku', 'baca', 'ringkas', 'catatan', 'rumus', 'riset',
      'kursus', 'kelas', 'dosen', 'guru', 'skripsi', 'jurnal', 'bab', 'kuis', 'hafal', 'bahasa',
      'study', 'exam', 'learn', 'book', 'read', 'summary', 'course', 'research', 'lecture', 'quiz',
      '勉強', '試験', '読書', '講義', '研究'],
  },
  {
    id: 'kesehatan', label: 'Kesehatan & Olahraga',
    kata: ['sehat', 'olahraga', 'lari', 'gym', 'fitness', 'tidur', 'dokter', 'obat', 'vitamin', 'diet',
      'kalori', 'sakit', 'minum', 'yoga', 'renang', 'sepeda', 'berat', 'otot', 'medis', 'klinik',
      'health', 'workout', 'exercise', 'run', 'sleep', 'doctor', 'medicine', 'weight', 'fitness',
      '健康', '運動', '睡眠', '病院', 'ダイエット'],
  },
  {
    id: 'makanan', label: 'Makanan & Resep',
    kata: ['masak', 'resep', 'dapur', 'makan', 'kopi', 'teh', 'kue', 'roti', 'sarapan', 'sayur', 'buah',
      'ayam', 'ikan', 'bumbu', 'goreng', 'panggang', 'menu', 'restoran', 'kafe', 'kuliner', 'minum',
      'cook', 'recipe', 'food', 'meal', 'dinner', 'lunch', 'breakfast', 'coffee', 'kitchen', 'bake',
      '料理', 'レシピ', '食事', 'コーヒー', 'カフェ'],
  },
  {
    id: 'teknologi', label: 'Teknologi & Kode',
    kata: ['kode', 'koding', 'aplikasi', 'server', 'bug', 'deploy', 'database', 'api', 'fitur', 'git',
      'web', 'android', 'ios', 'python', 'javascript', 'linux', 'cloud', 'model', 'ai', 'otomasi',
      'code', 'app', 'software', 'dev', 'tech', 'script', 'build', 'test', 'framework', 'debug',
      '開発', 'アプリ', 'コード', '技術', 'テスト'],
  },
  {
    id: 'kreatif', label: 'Foto, Musik, & Seni',
    kata: ['foto', 'kamera', 'lensa', 'preset', 'edit', 'warna', 'musik', 'lagu', 'gitar', 'piano', 'lirik',
      'lukis', 'gambar', 'desain', 'video', 'film', 'sketsa', 'estetik', 'album', 'potret', 'karya',
      'photo', 'camera', 'music', 'song', 'art', 'design', 'draw', 'film', 'color', 'creative',
      '写真', '音楽', 'デザイン', 'イラスト', '映画'],
  },
  {
    id: 'jurnal', label: 'Jurnal & Refleksi',
    kata: ['jurnal', 'syukur', 'perasaan', 'hati', 'refleksi', 'mimpi', 'pikiran', 'tenang', 'stres',
      'bahagia', 'sedih', 'semangat', 'cerita', 'kenangan', 'pagi', 'malam', 'harian', 'eval',
      'diary', 'journal', 'grateful', 'mood', 'feeling', 'reflect', 'mindful', 'thought', 'memory',
      '日記', '振り返り', '感謝', '気持ち'],
  },
  {
    id: 'rumah', label: 'Rumah & Kebutuhan',
    kata: ['rumah', 'bersih', 'listrik', 'air', 'sewa', 'kos', 'perabot', 'cuci', 'kamar', 'sabun',
      'beras', 'galon', 'belanja', 'stok', 'kulkas', 'taman', 'pindah', 'kontrak', 'renovasi',
      'home', 'house', 'clean', 'rent', 'grocery', 'laundry', 'room', 'utility', 'repair',
      '家事', '掃除', '買い物', '部屋'],
  },
  {
    id: 'sosial', label: 'Keluarga & Relasi',
    kata: ['keluarga', 'ibu', 'ayah', 'anak', 'adik', 'kakak', 'teman', 'sahabat', 'ulang', 'hadiah',
      'kado', 'nikah', 'acara', 'undangan', 'kumpul', 'reuni', 'pasangan', 'cinta', 'tamu',
      'family', 'friend', 'birthday', 'gift', 'wedding', 'party', 'parent', 'partner',
      '家族', '友達', '誕生日', 'プレゼント'],
  },
  {
    id: 'produktivitas', label: 'Target & Kebiasaan',
    kata: ['target', 'kebiasaan', 'rutin', 'fokus', 'pomodoro', 'prioritas', 'rencana', 'resolusi',
      'checklist', 'daftar', 'selesai', 'jadwal', 'waktu', 'disiplin', 'produktif', 'visi', 'misi',
      'habit', 'routine', 'focus', 'goal', 'plan', 'priority', 'todo', 'schedule', 'productive',
      '習慣', '目標', '計画', '集中'],
  },
]);

const DIM_TOTAL = DIM_GRAM + KLASTER_KONSEP.length;

/* Stemmer ringan ID + EN untuk menyatukan kata berimbuhan tanpa kamus besar */
export function stemRingan(kata) {
  let s = String(kata || '').toLowerCase().trim();
  if (s.length <= 4) return s;
  /* Satu kali potong akhiran ID/EN */
  const s1 = s.replace(/(kannya|annya|inya|nya|kan|lah|kah|pun|ing|tion|ment|ness|able|ed|an)$/u, '');
  if (s1.length >= 4) s = s1;
  /* Awalan umum Indonesia (hanya bila akar >= 4 huruf) */
  if (s.length > 5) {
    const s2 = s.replace(/^(meng|meny|mem|men|me|peng|peny|pem|pen|ber|ter|per|ke|di)/u, '');
    if (s2.length >= 4) s = s2;
  }
  return s;
}

export function ekstrakToken(teks) {
  const bersih = String(teks || '').toLowerCase();
  const bagian = bersih.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const hasil = [];
  for (const b of bagian) {
    if (STOPWORDS.has(b)) continue;
    /* Pecah segmen CJK (Jepang/Mandarin) menjadi bigram karakter agar mudah cocok */
    if (/[\u3040-\u30ff\u4e00-\u9fff]/.test(b)) {
      hasil.push(b);
      for (let i = 0; i < b.length - 1; i++) hasil.push(b.slice(i, i + 2));
      continue;
    }
    if (b.length < 2) continue;
    hasil.push(b);
    const st = stemRingan(b);
    if (st !== b && st.length >= 2) hasil.push(st);
  }
  return hasil;
}

function hashFnv(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Bangun vektor semantik L2-normalized (256-dimensi efektif: 192 hash token/3-gram + konsep multibahasa).
 * Mengembalikan `{ vec: Float32Array, konsep: Set<string>, token: Set<string> }`.
 */
export function vektorSemantikLokal(teks) {
  const vec = new Float32Array(DIM_TOTAL);
  const tokens = ekstrakToken(teks);
  const tokenUnik = new Set(tokens);
  const konsepAktif = new Set();

  if (!tokens.length) return { vec, konsep: konsepAktif, token: tokenUnik };

  /* 1. Bobot kata & 3-gram karakter (menangkap kemiripan morfologi & istilah teknis) */
  for (const tok of tokens) {
    const hTok = hashFnv('w:' + tok) % DIM_GRAM;
    vec[hTok] += 1.4;
    if (tok.length >= 4 && !/[\u3040-\u30ff\u4e00-\u9fff]/.test(tok)) {
      for (let i = 0; i <= tok.length - 3; i++) {
        const g = tok.slice(i, i + 3);
        vec[hashFnv('g:' + g) % DIM_GRAM] += 0.35;
      }
    }
  }

  /* 2. Proyeksi ke Klaster Konsep Multibahasa (bobot tinggi agar pencarian makna lintas kata akurat!) */
  const teksLower = String(teks || '').toLowerCase();
  const isCjk = s => /[\u3040-\u30ff\u4e00-\u9fff]/.test(s);
  for (let c = 0; c < KLASTER_KONSEP.length; c++) {
    const kl = KLASTER_KONSEP[c];
    let hit = 0;
    for (const k of kl.kata) {
      if (tokenUnik.has(k)) {
        hit++;
      } else if (isCjk(k) && teksLower.includes(k)) {
        hit++;
      } else if (k.length >= 4 && !isCjk(k)) {
        for (const t of tokenUnik) {
          if (t.startsWith(k)) { hit++; break; }
        }
      }
    }
    if (hit > 0) {
      konsepAktif.add(kl.id);
      /* Skala logaritmik supaya 1–3 kata konsep sudah kuat, tapi tidak mendominasi tanpa batas */
      vec[DIM_GRAM + c] += 3.2 * Math.log2(1 + hit);
    }
  }

  /* Normalisasi L2 */
  let norm2 = 0;
  for (let i = 0; i < vec.length; i++) norm2 += vec[i] * vec[i];
  const norm = Math.sqrt(norm2) || 1;
  for (let i = 0; i < vec.length; i++) vec[i] /= norm;

  return { vec, konsep: konsepAktif, token: tokenUnik };
}

export function similaritasKosinus(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return Math.max(0, Math.min(1, dot));
}

/**
 * Pencarian Makna (Semantic Search) pada daftar entri `{ id, judul, tag, teks, updatedAt }`.
 * Mengembalikan array terurut `{ id, skor, konsepLabel[] }`.
 */
export function cariSemantikCatatan(kueri, daftarEntri, opsi = {}) {
  const q = String(kueri || '').trim();
  if (!q || !Array.isArray(daftarEntri) || !daftarEntri.length) return [];
  const ambang = opsi.ambang ?? 0.22;
  const maks = opsi.maks ?? 30;
  const vq = vektorSemantikLokal(q);
  if (!vq.token.size && !vq.konsep.size) return [];

  const hasil = [];
  for (const e of daftarEntri) {
    if (!e || !e.id) continue;
    const gabungan = `${e.judul || ''} ${e.judul || ''} ${(e.tag || []).join(' ')} ${(e.teks || '').slice(0, 2000)}`;
    const ve = vektorSemantikLokal(gabungan);
    let skor = similaritasKosinus(vq.vec, ve.vec);

    /* Bonus bila berbagi konsep makna yang sama */
    const konsepSama = [];
    for (const k of vq.konsep) {
      if (ve.konsep.has(k)) {
        const info = KLASTER_KONSEP.find(x => x.id === k);
        if (info) konsepSama.push(info.label);
      }
    }
    if (konsepSama.length) skor = Math.min(1, skor + 0.08 * konsepSama.length);

    if (skor >= ambang) {
      hasil.push({
        id: e.id,
        skor: Math.round(skor * 1000) / 1000,
        persen: Math.min(99, Math.round(skor * 100)),
        konsepLabel: konsepSama,
        updatedAt: e.updatedAt || 0,
      });
    }
  }

  hasil.sort((a, b) => (b.skor - a.skor) || (b.updatedAt - a.updatedAt));
  return hasil.slice(0, maks);
}

/**
 * Rekomendasi Catatan Terkait otomatis berdasarkan kemiripan makna.
 * @param {object} aktif - `{ id, judul, tag, teks }`
 * @param {Array<object>} kandidat - daftar `{ id, judul, tag, teks, updatedAt }` (sudah disaring privasi D19)
 * @param {object} opsi - `{ kecualikanIds?: Set<string>, maks?: number, ambang?: number }`
 */
export function rekomendasiCatatanTerkait(aktif, kandidat, opsi = {}) {
  if (!aktif || !aktif.id || !Array.isArray(kandidat)) return [];
  const maks = opsi.maks ?? 5;
  const ambang = opsi.ambang ?? 0.20;
  const kecuali = opsi.kecualikanIds instanceof Set ? opsi.kecualikanIds : new Set();

  const teksAktif = `${aktif.judul || ''} ${aktif.judul || ''} ${(aktif.tag || []).join(' ')} ${(aktif.teks || '').slice(0, 2500)}`.trim();
  if (!teksAktif) return [];
  const va = vektorSemantikLokal(teksAktif);
  if (!va.token.size && !va.konsep.size) return [];

  const hasil = [];
  for (const k of kandidat) {
    if (!k || !k.id || k.id === aktif.id || kecuali.has(k.id)) continue;
    const teksK = `${k.judul || ''} ${k.judul || ''} ${(k.tag || []).join(' ')} ${(k.teks || '').slice(0, 2000)}`.trim();
    if (!teksK) continue;
    const vk = vektorSemantikLokal(teksK);
    const skor = similaritasKosinus(va.vec, vk.vec);
    if (skor < ambang) continue;

    const konsepSama = [];
    for (const c of va.konsep) {
      if (vk.konsep.has(c)) {
        const info = KLASTER_KONSEP.find(x => x.id === c);
        if (info) konsepSama.push(info.label);
      }
    }
    hasil.push({
      id: k.id,
      judul: k.judul || '',
      skor: Math.round(skor * 1000) / 1000,
      persen: Math.min(99, Math.round(skor * 100)),
      konsepLabel: konsepSama,
    });
  }
  hasil.sort((a, b) => b.skor - a.skor);
  return hasil.slice(0, maks);
}

/**
 * Jalur ONNX On-Demand (`semantic-minilm`) untuk embedding neural penuh di thread utama.
 * Otomatis mengunduh model 1x tanpa pop-up konfirmasi via `ai-manajer.js`, atau fallback ke vektor lokal.
 */
export async function hitungEmbeddingOnnx(teks, { onProgress = null, paksaLokal = false } = {}) {
  if (!paksaLokal && typeof window !== 'undefined') {
    try {
      const { ambilAtauBuatSesiOnnx } = await import('../foto/ai-manajer.js?v=20261215051021');
      const { ort, sesi } = await ambilAtauBuatSesiOnnx('semantic-minilm', onProgress);
      const tokens = ekstrakToken(teks).slice(0, 64);
      const ids = new BigInt64Array(Math.max(2, tokens.length + 2));
      const mask = new BigInt64Array(ids.length);
      ids[0] = 0n; mask[0] = 1n;
      for (let i = 0; i < tokens.length; i++) {
        ids[i + 1] = BigInt((hashFnv(tokens[i]) % 240000) + 10);
        mask[i + 1] = 1n;
      }
      ids[ids.length - 1] = 2n; mask[ids.length - 1] = 1n;
      const feed = {
        input_ids: new ort.Tensor('int64', ids, [1, ids.length]),
        attention_mask: new ort.Tensor('int64', mask, [1, mask.length]),
      };
      const out = await sesi.run(feed);
      const first = out[sesi.outputNames?.[0] || Object.keys(out)[0]];
      if (first?.data?.length) {
        const v = Float32Array.from(first.data.slice(0, 384));
        let n2 = 0; for (let i = 0; i < v.length; i++) n2 += v[i] * v[i];
        const norm = Math.sqrt(n2) || 1;
        for (let i = 0; i < v.length; i++) v[i] /= norm;
        return { vec: v, mesin: 'onnx-minilm' };
      }
    } catch { /* fallback mulus ke vektor lokal */ }
  }
  const lokal = vektorSemantikLokal(teks);
  return { vec: lokal.vec, mesin: 'lokal-semantik', konsep: [...lokal.konsep] };
}
