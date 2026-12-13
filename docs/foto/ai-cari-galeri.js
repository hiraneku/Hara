/* F7.14 · AI Semantic Photo Search Galeri Studio Foto (100% Lokal, 0 MB):
   - analisisSemantikDariRgba(data, w, h): ekstrak profil visual semantik (langit/pantai, senja,
     alam/hijau, wajah/potret, malam/neon, dokumen/struk, kuliner/hangat, hitam-putih, warna dominan)
   - analisisSemantikFoto(sumber): bungkus untuk Canvas/ImageBitmap/HTMLImageElement
   - cariProyekSemantik(daftarProyek, kueri): pencarian bahasa alami dwibahasa (ID/EN) + skor relevansi! */

const jepit = (v, a, b) => Math.min(b, Math.max(a, Number(v) || 0));

/* Peta sinonim semantik Indonesia + Inggris + Jepang -> kategori visual terukur */
const KAMUS_SEMANTIK = {
  langit:   ['langit', 'awan', 'sky', 'cloud', 'siang', 'cerah', 'outdoor', 'luar', '空', '青空'],
  pantai:   ['pantai', 'laut', 'ombak', 'beach', 'sea', 'ocean', 'liburan', 'wisata', '海', 'ビーチ'],
  senja:    ['senja', 'sore', 'sunset', 'sunrise', 'matahari', 'oranye', 'emas', 'golden', '夕焼け', '夕暮れ'],
  alam:     ['alam', 'hutan', 'pohon', 'daun', 'taman', 'gunung', 'hijau', 'nature', 'forest', 'tree', 'park', 'green', '自然', '森'],
  potret:   ['potret', 'wajah', 'orang', 'selfie', 'teman', 'keluarga', 'manusia', 'portrait', 'face', 'person', 'people', '人物', '顔'],
  malam:    ['malam', 'gelap', 'kota', 'lampu', 'neon', 'night', 'dark', 'city', '夜', '夜景'],
  dokumen:  ['dokumen', 'struk', 'nota', 'bon', 'kertas', 'teks', 'tulisan', 'buku', 'catatan', 'scan', 'belanja', 'receipt', 'document', 'paper', 'text', 'invoice', 'レシート', '書類'],
  kuliner:  ['makanan', 'kuliner', 'makan', 'kopi', 'kafe', 'minuman', 'hidangan', 'kue', 'food', 'coffee', 'cafe', 'meal', 'dish', '料理', '食べ物'],
  monokrom: ['hitam putih', 'bw', 'monokrom', 'abu', 'monochrome', 'grayscale', 'vintage', 'モノクロ'],
  merah:    ['merah', 'red', 'crimson', '赤'],
  biru:     ['biru', 'blue', 'azure', '青'],
  hijau:    ['hijau', 'green', '緑'],
  kuning:   ['kuning', 'emas', 'yellow', 'gold', '黄'],
  ungu:     ['ungu', 'pink', 'magenta', 'purple', '紫'],
};

export const FILTER_CEPAT_GALERI = [
  { id: '',        label: 'Semua' },
  { id: 'potret',  label: 'Potret' },
  { id: 'senja',   label: 'Senja & Pantai' },
  { id: 'alam',    label: 'Alam' },
  { id: 'malam',   label: 'Malam' },
  { id: 'dokumen', label: 'Dokumen & Struk' },
  { id: 'kuliner', label: 'Kuliner' },
];

export function analisisSemantikDariRgba(data, w, h) {
  if (!data || !w || !h) return { skor: {}, tag: [], warna: '' };
  const total = w * h;
  let nLangit = 0, nSenja = 0, nAlam = 0, nKulitTengah = 0, nTengah = 0;
  let nGelap = 0, nSorotan = 0, nPutih = 0, nTepiTajam = 0, nKulinerTengah = 0;
  let sumSat = 0, sumLum = 0;
  const hitWarna = { merah: 0, biru: 0, hijau: 0, kuning: 0, ungu: 0 };

  for (let y = 0; y < h; y++) {
    const ny = y / Math.max(1, h - 1);
    const diTengah = ny >= 0.2 && ny <= 0.85;
    for (let x = 0; x < w; x++) {
      const nx = x / Math.max(1, w - 1);
      const pusat = diTengah && nx >= 0.2 && nx <= 0.8;
      const i = (y * w + x) * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const maxC = Math.max(r, g, b), minC = Math.min(r, g, b);
      const sat = maxC > 1 ? (maxC - minC) / maxC : 0;
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      sumSat += sat;
      sumLum += lum;

      /* Langit / Pantai biru (terutama paruh atas atau luas) */
      if (b > 105 && b > r + 24 && b >= g - 15 && sat > 0.18 && ny < 0.65) nLangit++;
      /* Senja hangat (oranye / keemasan / merah muda) */
      if (r > 155 && g > 70 && g < 205 && b < 150 && r > b + 45 && sat > 0.28) nSenja++;
      /* Hijau alam / daun */
      if (g > 70 && g > r + 14 && g > b + 14 && sat > 0.18) nAlam++;
      /* Gelap & titik lampu malam */
      if (lum < 0.22) nGelap++;
      if (lum > 0.82 && sat < 0.45) nSorotan++;
      /* Kertas putih dokumen / struk */
      if (lum > 0.78 && sat < 0.12) nPutih++;

      /* Tepi kontras tinggi (teks pada dokumen / struk) */
      if (x + 1 < w) {
        const j = i + 4;
        const lum2 = (0.299 * data[j] + 0.587 * data[j + 1] + 0.114 * data[j + 2]) / 255;
        if (Math.abs(lum - lum2) > 0.35) nTepiTajam++;
      }

      if (pusat) {
        nTengah++;
        /* Deteksi kulit YCbCr */
        const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
        const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
        if (r > 85 && g > 40 && b > 20 && r > g && r > b && cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173) {
          nKulitTengah++;
        }
        /* Warna hangat menggugah selera di tengah (kuliner/makanan) */
        if (r > 125 && g > 60 && b < r * 0.72 && sat > 0.35) nKulinerTengah++;
      }

      if (sat > 0.28 && lum > 0.15 && lum < 0.92) {
        if (r > g + 35 && r > b + 35) hitWarna.merah++;
        else if (b > r + 30 && b > g + 15) hitWarna.biru++;
        else if (g > r + 20 && g > b + 20) hitWarna.hijau++;
        else if (r > 150 && g > 130 && b < 100) hitWarna.kuning++;
        else if (r > 110 && b > 110 && g < Math.min(r, b) - 20) hitWarna.ungu++;
      }
    }
  }

  const rLangit = nLangit / total;
  const rSenja = nSenja / total;
  const rAlam = nAlam / total;
  const rKulit = nKulitTengah / Math.max(1, nTengah);
  const rGelap = nGelap / total;
  const rPutih = nPutih / total;
  const rTepi = nTepiTajam / total;
  const rKuliner = nKulinerTengah / Math.max(1, nTengah);
  const avgSat = sumSat / total;
  const avgLum = sumLum / total;

  const skor = {
    langit:   jepit(rLangit * 2.6, 0, 1),
    pantai:   jepit(rLangit * 1.8 + (rSenja > 0.12 ? 0.35 : 0) + (hitWarna.biru / total) * 1.4, 0, 1),
    senja:    jepit(rSenja * 2.8, 0, 1),
    alam:     jepit(rAlam * 2.6, 0, 1),
    potret:   jepit(rKulit * 2.4, 0, 1),
    malam:    jepit((rGelap > 0.45 ? (rGelap - 0.3) * 1.6 : 0) + (avgLum < 0.32 ? 0.35 : 0) + (nSorotan / total > 0.01 && rGelap > 0.4 ? 0.2 : 0), 0, 1),
    dokumen:  jepit((rPutih > 0.52 && avgSat < 0.14 ? 0.65 : 0) + (rTepi > 0.025 && rPutih > 0.45 ? 0.45 : 0), 0, 1),
    kuliner:  jepit(rKuliner * 1.8 * (rLangit < 0.12 ? 1 : 0.4), 0, 1),
    monokrom: jepit(avgSat < 0.08 && rPutih < 0.72 ? (0.08 - avgSat) * 12.5 : 0, 0, 1),
    merah:    jepit((hitWarna.merah / total) * 2.5, 0, 1),
    biru:     jepit((hitWarna.biru / total) * 2.5, 0, 1),
    hijau:    jepit((hitWarna.hijau / total) * 2.5, 0, 1),
    kuning:   jepit((hitWarna.kuning / total) * 2.5, 0, 1),
    ungu:     jepit((hitWarna.ungu / total) * 2.5, 0, 1),
  };

  /* Pilih hingga 4 tag terkuat dengan ambang >= 0.42 */
  const kategoriUtama = ['dokumen', 'malam', 'senja', 'pantai', 'alam', 'potret', 'kuliner', 'langit', 'monokrom'];
  const tag = kategoriUtama
    .filter(k => skor[k] >= 0.42)
    .sort((a, b) => skor[b] - skor[a])
    .slice(0, 4);

  const warnaTerbaik = Object.entries(hitWarna).sort((a, b) => b[1] - a[1])[0];
  const warna = warnaTerbaik && warnaTerbaik[1] / total >= 0.12 ? warnaTerbaik[0] : (avgLum < 0.28 ? 'gelap' : 'terang');

  /* Simpan skor ringkas 2 desimal agar hemat ruang localStorage */
  const skorRingkas = {};
  for (const [k, v] of Object.entries(skor)) {
    if (v >= 0.2) skorRingkas[k] = Math.round(v * 100) / 100;
  }
  return { skor: skorRingkas, tag, warna };
}

export function analisisSemantikFoto(sumber) {
  if (!sumber || typeof document === 'undefined') return { skor: {}, tag: [], warna: '' };
  const iw = sumber.naturalWidth || sumber.width || 0;
  const ih = sumber.naturalHeight || sumber.height || 0;
  if (!iw || !ih) return { skor: {}, tag: [], warna: '' };
  const w = 48, h = Math.max(16, Math.min(48, Math.round((48 * ih) / iw)));
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { skor: {}, tag: [], warna: '' };
  try {
    ctx.drawImage(sumber, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    return analisisSemantikDariRgba(data, w, h);
  } catch {
    return { skor: {}, tag: [], warna: '' };
  }
}

/* Pecah kueri bahasa alami menjadi daftar kategori semantik + token teks mentah */
export function tafsirKueriSemantik(kueri) {
  const bersih = String(kueri || '').toLowerCase().trim();
  if (!bersih) return { token: [], kategori: [] };
  const token = bersih.split(/[\s,./&+-]+/).filter(Boolean);
  const katSet = new Set();
  for (const [kat, daftar] of Object.entries(KAMUS_SEMANTIK)) {
    for (const kw of daftar) {
      if (kw.includes(' ')) {
        if (bersih.includes(kw)) katSet.add(kat);
      } else {
        for (const t of token) {
          if (t === kw || (kw.length >= 4 && t.startsWith(kw))) katSet.add(kat);
        }
      }
    }
  }
  return { token, kategori: Array.from(katSet) };
}

export function cariProyekSemantik(daftarProyek, kueri) {
  if (!Array.isArray(daftarProyek)) return [];
  const q = String(kueri || '').trim();
  if (!q) return daftarProyek;
  const { token, kategori } = tafsirKueriSemantik(q);
  const qLow = q.toLowerCase();

  const dinilai = [];
  for (const p of daftarProyek) {
    const nama = String(p.nama || '').toLowerCase();
    let skor = 0;
    /* 1. Cocok langsung nama berkas / proyek */
    if (nama.includes(qLow)) skor += 2.0;
    else {
      let cocokTok = 0;
      for (const t of token) if (t.length >= 2 && nama.includes(t)) cocokTok++;
      if (cocokTok) skor += (cocokTok / token.length) * 1.4;
    }
    /* 2. Cocok profil visual semantik */
    const sem = p.semantik;
    if (sem && kategori.length) {
      let sumSem = 0;
      let hitKat = 0;
      for (const k of kategori) {
        const s = sem.skor?.[k] || (Array.isArray(sem.tag) && sem.tag.includes(k) ? 0.7 : 0);
        if (s >= 0.32) { sumSem += s; hitKat++; }
      }
      if (hitKat > 0) skor += (sumSem / kategori.length) * 1.8 + (hitKat === kategori.length ? 0.45 : 0);
    }
    if (skor > 0.35) dinilai.push({ p, skor });
  }
  dinilai.sort((a, b) => b.skor - a.skor);
  return dinilai.map(x => x.p);
}
