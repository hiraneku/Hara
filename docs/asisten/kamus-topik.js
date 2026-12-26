/* Kamus eksplisit untuk padanan topik lokal (19K.9).
   Elemen pertama setiap grup adalah kanonik; urutan sisanya menentukan
   prioritas ketika beberapa padanan mempunyai bobot yang sama.
   Lingkup topik dan sinonim RAG sengaja terpisah: perluasan RAG boleh lebih
   luas, tetapi tidak boleh mengubah identitas, filter, atau aksi tulis. */

export function normalisasiKata(k) {
  return String(k ?? '').normalize('NFC').trim().toLowerCase();
}

const bekuGrup = kata => Object.freeze(kata.map(normalisasiKata));

export const KELOMPOK_TOPIK = Object.freeze([
  ['ilustrasi', 'illustration', 'illustrations', 'イラスト'],
  ['seniman', 'artist', 'artists', 'アーティスト', 'artis'],
  ['gambar', 'image', 'images', 'drawing', 'drawings', '画像', 'picture', 'pictures'],
  ['favorit', 'favorite', 'favorites', 'favourite', 'favourites', 'お気に入り'],
  ['referensi', 'reference', 'references', '参考資料', '参考文献'],
  ['koleksi', 'collection', 'collections', 'コレクション'],
  ['proyek', 'project', 'projects', 'プロジェクト', 'projek'],
  ['catatan', 'note', 'notes', 'ノート', 'notebook', 'notebooks'],
  ['tautan', 'pranala', 'link', 'links', 'リンク', 'hyperlink', 'hyperlinks'],
  ['foto', 'photo', 'photos', '写真', 'fotografi', 'photograph', 'photographs'],
  ['musik', 'music', '音楽', 'lagu', 'song', 'songs', '楽曲'],
  ['buku', 'book', 'books', '本', '書籍'],
  ['resep', 'recipe', 'recipes', 'レシピ'],
  ['jadwal', 'schedule', '予定表', 'agenda', 'calendar', 'kalender', '予定'],
  ['tugas', 'task', 'tasks', 'タスク', 'todo', 'checklist', 'checklists'],
  ['ide', 'idea', 'ideas', 'アイデア'],
  ['riset', 'penelitian', 'research', '研究', '調査'],
  ['perjalanan', 'travel', '旅行', 'liburan', 'trip', 'trips', 'vacation', 'holiday', 'holidays'],
  ['pengeluaran', 'expenses', '支出', 'expense', 'expenditure', '費用'],
  ['pendapatan', 'income', '収入', 'revenue', '収益'],
  ['uang', 'money', 'お金'],
  ['dompet', 'wallet', '財布'],
  ['mood', 'feeling', 'feelings', '気分', 'capek', 'lelah', 'tired', 'stress', '疲れ'],
  ['tidur', 'sleep', '睡眠'],
  ['kode', 'code', 'codes', 'コード', 'pemrograman', 'programming', 'プログラミング'],
  ['desain', 'design', 'デザイン'],
  ['dokumen', 'document', 'documents', 'ドキュメント'],
  ['laporan', 'report', 'reports', 'レポート'],
  ['jurnal', 'diary', 'journal', 'journals', '日記'],
].map(bekuGrup));

/* Klaster RAG lama tetap menjadi lingkup tersendiri. Ini bukan terjemahan
   umum atau graf semantik; hanya sinonim yang sudah dideklarasikan. */
export const KELOMPOK_SINONIM = Object.freeze([
  ['uang', 'dompet', 'tabungan', 'anggaran', 'budget', 'biaya', 'belanja', 'hemat', 'pengeluaran', 'wallet', 'money', 'saving', 'expense', '予算', '支出', '貯金'],
  ['liburan', 'jalan', 'wisata', 'perjalanan', 'travel', 'trip', 'vacation', 'holiday', '旅行'],
  ['jadwal', 'agenda', 'kalender', 'rapat', 'meeting', 'deadline', 'tenggat', 'schedule', 'calendar', '予定', '締切'],
  ['tugas', 'todo', 'kerjaan', 'pr', 'task', 'checklist', 'action', 'タスク'],
  ['mood', 'perasaan', 'emosi', 'capek', 'lelah', 'stres', 'sedih', 'senang', 'ritme', 'tired', 'stress', 'feeling', '気分', '疲れ'],
  ['tidur', 'istirahat', 'begadang', 'insomnia', 'sleep', 'rest', '睡眠', '休憩'],
  ['proyek', 'rencana', 'ide', 'strategi', 'desain', 'project', 'plan', 'idea', 'design', '計画', '案'],
  ['kode', 'coding', 'bug', 'error', 'debug', 'aplikasi', 'fitur', 'program', 'code', 'fix', 'バグ'],
].map(bekuGrup));

/* Singkatan yang sengaja dibatasi untuk topik. Jangan memperluas seluruh
   KAMUS_SINGKATAN_CHAT: kata pendek seperti "td" atau "pr" terlalu ambigu. */
export const KAMUS_SLANG_TOPIK = Object.freeze({
  ilus: 'ilustrasi',
  muzik: 'musik',
  cpek: 'capek',
  cpk: 'capek',
  tdr: 'tidur',
});

function buatIndeks(kelompok, nama) {
  const peta = new Map();
  for (const [i, kata] of kelompok.entries()) {
    if (!kata.length || kata[0] !== normalisasiKata(kata[0])) {
      throw new Error(`Kamus ${nama} grup ${i + 1} tidak mempunyai kanonik yang valid.`);
    }
    for (const alias of kata) {
      if (!alias || /\s/u.test(alias)) {
        throw new Error(`Alias kamus ${nama} harus berupa token tunggal yang tidak kosong.`);
      }
      if (peta.has(alias)) {
        throw new Error(`Alias kamus ${nama} ganda: ${alias}`);
      }
      peta.set(alias, { kanonik: kata[0], kata });
    }
  }
  return peta;
}

const INDEKS_TOPIK = buatIndeks(KELOMPOK_TOPIK, 'topik');
const INDEKS_SINONIM = buatIndeks(KELOMPOK_SINONIM, 'sinonim');
for (const [alias, target] of Object.entries(KAMUS_SLANG_TOPIK)) {
  if (INDEKS_TOPIK.has(alias)) throw new Error(`Alias slang topik juga alias kamus: ${alias}`);
  if (!INDEKS_TOPIK.has(target)) throw new Error(`Target slang topik tidak dikenal: ${target}`);
}
const KOSONG = Object.freeze([]);
const petaUntuk = lingkup => lingkup === 'topik' ? INDEKS_TOPIK : lingkup === 'sinonim' ? INDEKS_SINONIM : null;

function grupDariPeta(peta, token, denganSlang) {
  const langsung = peta.get(token);
  if (langsung) return langsung;
  if (denganSlang) {
    const target = KAMUS_SLANG_TOPIK[token];
    if (target) return peta.get(target);
  }
  return null;
}

export function keluargaKata(k, lingkup = 'topik') {
  const peta = petaUntuk(lingkup);
  const grup = peta ? grupDariPeta(peta, normalisasiKata(k), lingkup === 'topik') : null;
  return grup?.kata || KOSONG;
}

export function kanonikKata(k, lingkup = 'topik') {
  const token = normalisasiKata(k);
  const peta = petaUntuk(lingkup);
  const grup = peta ? grupDariPeta(peta, token, lingkup === 'topik') : null;
  return grup?.kanonik ?? token;
}

export function statistikKamus() {
  return { topik: KELOMPOK_TOPIK.length, sinonim: KELOMPOK_SINONIM.length };
}
