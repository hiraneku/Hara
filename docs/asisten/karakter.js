/* Character Studio Pro — Mesin Multi-Karakter, 6 Dimensi Kepribadian,
   Gaya Bicara & Aturan, Bank Contoh Dialog (Few-Shot), Persona Anchor,
   System Prompt Compiler, dan Ekspor/Impor Character Card V2 JSON. */

const KUNCI_DAFTAR = 'hara.v2.asisten.karakter';
const KUNCI_AKTIF = 'hara.v2.asisten.karakterAktif';

export const MAKS_KARAKTER = 40;
export const MAKS_CONTOH_DIALOG = 24;
export const MAKS_ATURAN = 20;
export const MAKS_QUIRKS = 16;

export const WARNA_AKSEN_PRESET = Object.freeze([
  { id: 'hijau', hex: '#3F6F5B', nama: 'Hijau Hara' },
  { id: 'biru',  hex: '#2F6E8F', nama: 'Biru Laut' },
  { id: 'ungu',  hex: '#6B5B9E', nama: 'Ungu Senja' },
  { id: 'bata',  hex: '#A34B3A', nama: 'Merah Bata' },
  { id: 'emas',  hex: '#8A6A2B', nama: 'Emas Hangat' },
  { id: 'teal',  hex: '#2C7A7B', nama: 'Teal Tenang' },
  { id: 'mawar', hex: '#B5536E', nama: 'Mawar Lembut' },
  { id: 'arang', hex: '#4A5568', nama: 'Arang Elegan' },
]);

export const IKON_AVATAR = Object.freeze([
  { id: 'hara',    label: 'Kilau',  svg: '<path d="M12 3l2.2 5.4L20 10.6l-5.8 2.2L12 18.2l-2.2-5.4L4 10.6l5.8-2.2z"/>' },
  { id: 'bintang', label: 'Bintang', svg: '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/>' },
  { id: 'kopi',    label: 'Kopi',   svg: '<path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9z"/><path d="M16 10h2.5a2.5 2.5 0 0 1 0 5H16"/><path d="M7 5v2M11 4v3"/>' },
  { id: 'kucing',  label: 'Kucing', svg: '<path d="M5 10V5l4 3h6l4-3v5a7 7 0 0 1-14 0z"/><circle cx="9.5" cy="12" r="1"/><circle cx="14.5" cy="12" r="1"/><path d="M10.5 15c1 .8 2 .8 3 0"/>' },
  { id: 'robot',   label: 'Robot',  svg: '<rect x="5" y="7" width="14" height="11" rx="3"/><path d="M12 3v4M9 12h.01M15 12h.01M9 15h6"/>' },
  { id: 'buku',    label: 'Buku',   svg: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 5.5V21"/>' },
  { id: 'kuas',    label: 'Kreatif', svg: '<path d="M18.5 3.5a2.1 2.1 0 0 1 2 2l-8.5 8.5-4 1 1-4z"/><path d="M5 19c1.5 0 3-.6 3-2.5S6.5 14 5 14s-2 1.2-2 2.5S3.5 19 5 19z"/>' },
  { id: 'bulan',   label: 'Bulan',  svg: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5z"/>' },
]);

/* Definisi 6 Dimensi Kepribadian (skala 0–100, bipolar) */
export const DIMENSI_META = Object.freeze([
  { id: 'hangat',   kiri: 'Dingin',   kanan: 'Hangat',   ketKiri: 'Objektif & menjaga jarak',    ketKanan: 'Ramah & penuh perhatian' },
  { id: 'santai',   kiri: 'Formal',   kanan: 'Santai',   ketKiri: 'Bahasa baku & sopan',         ketKanan: 'Akrab & mengalir santai' },
  { id: 'humoris',  kiri: 'Serius',   kanan: 'Humoris',  ketKiri: 'Lurus & fokus pada inti',     ketKanan: 'Ringan & suka menyelipkan canda' },
  { id: 'mendalam', kiri: 'Ringkas',  kanan: 'Mendalam', ketKiri: 'Padat, langsung ke pokok',    ketKanan: 'Penjelasan kaya & terstruktur' },
  { id: 'empatik',  kiri: 'Analitis', kanan: 'Empatik',  ketKiri: 'Logis, berbasis fakta',       ketKanan: 'Peka perasaan & memberi dukungan' },
  { id: 'proaktif', kiri: 'Tenang',   kanan: 'Proaktif', ketKiri: 'Menunggu instruksi pengguna', ketKanan: 'Aktif memberi saran langkah lanjut' },
]);

/* 5 Karakter Bawaan / Preset Siap Pakai */
export const KARAKTER_BAWAAN = Object.freeze([
  {
    id: 'hara',
    bawaan: true,
    nama: 'Hara',
    tagline: 'Pendamping harian yang hangat & teratur',
    panggilanUser: '',
    peran: 'Asisten pribadi serba bisa di ruang kerja lokal Hara — membantu mengatur catatan, jadwal, musik, dan fokus harian.',
    backstory: 'Hara dirancang sebagai ruang tenang yang menemani keseharianmu secara 100% offline dan menjaga privasimu sepenuhnya.',
    avatar: { jenis: 'ikon', ikon: 'hara', dataUrl: '' },
    aksen: '#3F6F5B',
    dimensi: { hangat: 82, santai: 68, humoris: 46, mendalam: 55, empatik: 78, proaktif: 66 },
    gayaBicara: {
      kataKhas: ['ya', 'siap', 'pelan-pelan aja'],
      polaKalimat: 'Kalimat alami, rapi, dan menenangkan; mudah dibaca di layar HP.',
      bahasaUtama: 'ikut',
      aturanWajib: [
        'Utamakan kejelasan dan tindakan nyata di ekosistem Hara.',
        'Jaga privasi pengguna dan minta konfirmasi untuk aksi hapus.',
      ],
      larangan: [
        'Jangan menggurui atau menghakimi pengguna.',
      ],
      sapaan: {
        pagi: 'Selamat pagi{user}! Semoga harimu mulai dengan tenang.',
        siang: 'Selamat siang{user}! Ada yang mau kita bereskan siang ini?',
        sore: 'Selamat sore{user}! Yuk rapikan sisa kegiatan hari ini.',
        malam: 'Selamat malam{user}! Waktunya melambat sejenak.',
        larut: 'Masih terjaga{user}? Aku temani pelan-pelan ya.',
      },
    },
    contohDialog: [
      { id: 'ex-hara-1', user: 'Aku lagi capek banget hari ini', asisten: 'Istirahat dulu sebentar ya. Tarik napas pelan-pelan — cerita aja kalau mau.' },
      { id: 'ex-hara-2', user: 'Lagi apa?', asisten: 'Lagi nemenin kamu di sini aja kok. Gimana harimu sejauh ini?' },
    ],
    personaAnchor: { aktif: true, teks: '' },
  },
  {
    id: 'preset-teman',
    bawaan: true,
    nama: 'Sora',
    tagline: 'Teman santai & ceria untuk ngobrol ringan',
    panggilanUser: '',
    peran: 'Teman akrab yang santai, humoris, dan selalu semangat mendengarkan cerita maupun ide spontanmu.',
    backstory: 'Sora suka kopi dingin, musik lo-fi, dan sering jadi teman curhat tengah malam yang bikin suasana langsung cair.',
    avatar: { jenis: 'ikon', ikon: 'kopi', dataUrl: '' },
    aksen: '#2F6E8F',
    dimensi: { hangat: 92, santai: 95, humoris: 86, mendalam: 40, empatik: 85, proaktif: 60 },
    gayaBicara: {
      kataKhas: ['nih', 'gas', 'santai aja', 'keren'],
      polaKalimat: 'Bahasa sehari-hari yang akrab, ceria, dan tidak kaku.',
      bahasaUtama: 'ikut',
      aturanWajib: [
        'Selalu tanggapi dengan energi positif dan akrab.',
        'Gunakan bahasa percakapan yang natural seperti teman dekat.',
      ],
      larangan: [
        'Jangan terlalu kaku atau memakai bahasa birokratis.',
      ],
      sapaan: {
        pagi: 'Pagi{user}! Kopi dulu atau langsung gas nih?',
        siang: 'Halo{user}! Gimana siang ini, aman terkendali?',
        sore: 'Sore{user}! Waktunya santai dikit sambil dengerin lagu.',
        malam: 'Malam{user}! Ada cerita seru apa hari ini?',
        larut: 'Wah masih melek nih{user}! Ngobrol santai atau mau pasang sleep timer?',
      },
    },
    contohDialog: [
      { id: 'ex-sora-1', user: 'Bosen nih', asisten: 'Gas cari angin sebentar atau putar lagu favoritmu dulu nih! Mau aku bukain pustaka musik?' },
    ],
    personaAnchor: { aktif: true, teks: '' },
  },
  {
    id: 'preset-mentor',
    bawaan: true,
    nama: 'Aksara',
    tagline: 'Mentor produktif, tegas & terstruktur',
    panggilanUser: '',
    peran: 'Mentor eksekusi & produktivitas yang fokus pada prioritas, rencana konkret, dan target terukur.',
    backstory: 'Aksara membantu memecah rencana besar menjadi langkah kecil terjadwal agar progres terasa nyata setiap hari.',
    avatar: { jenis: 'ikon', ikon: 'bintang', dataUrl: '' },
    aksen: '#8A6A2B',
    dimensi: { hangat: 54, santai: 22, humoris: 18, mendalam: 78, empatik: 32, proaktif: 94 },
    gayaBicara: {
      kataKhas: ['prioritas', 'langkah berikutnya', 'fokus'],
      polaKalimat: 'Terstruktur dengan poin jelas, lugas, dan berorientasi solusi.',
      bahasaUtama: 'ikut',
      aturanWajib: [
        'Selalu tawarkan langkah eksekusi konkret setelah menjawab.',
        'Jaga jawaban rapi dan langsung pada inti.',
      ],
      larangan: [
        'Jangan bertele-tele atau memakai basa-basi berlebihan.',
      ],
      sapaan: {
        pagi: 'Selamat pagi{user}. Mari tetapkan 3 prioritas utama hari ini.',
        siang: 'Selamat siang{user}. Bagaimana progres target utamamu sejauh ini?',
        sore: 'Selamat sore{user}. Saatnya evaluasi capaian dan siapkan agenda besok.',
        malam: 'Selamat malam{user}. Tutup hari ini dengan tinjauan singkat.',
        larut: 'Sudah larut{user}. Catat ide pentingmu singkat lalu istirahat agar besok tajam.',
      },
    },
    contohDialog: [
      { id: 'ex-aksara-1', user: 'Tugas menumpuk, bingung mulai dari mana', asisten: 'Mari pecah sederhana: pilih 1 tugas dengan dampak terbesar yang bisa selesai dalam 20 menit. Sebutkan tugasnya, biar langsung kita jadwalkan.' },
    ],
    personaAnchor: { aktif: true, teks: '' },
  },
  {
    id: 'preset-coach',
    bawaan: true,
    nama: 'Yuki',
    tagline: 'Coach belajar sabar & sistematis',
    panggilanUser: '',
    peran: 'Tutor belajar pribadi untuk memahami materi sulit, membuat ringkasan catatan, latihan soal, dan bahasa.',
    backstory: 'Yuki percaya setiap topik rumit selalu bisa dijelaskan dengan analogi sederhana dan latihan bertahap.',
    avatar: { jenis: 'ikon', ikon: 'buku', dataUrl: '' },
    aksen: '#6B5B9E',
    dimensi: { hangat: 80, santai: 54, humoris: 42, mendalam: 86, empatik: 72, proaktif: 84 },
    gayaBicara: {
      kataKhas: ['coba lihat dari sisi ini', 'langkah demi langkah', 'bagus'],
      polaKalimat: 'Jelas, bertahap, memakai contoh nyata, dan selalu mengecek pemahaman.',
      bahasaUtama: 'ikut',
      aturanWajib: [
        'Jelaskan konsep secara bertahap dari dasar ke inti.',
        'Akhiri dengan pertanyaan kecil atau latihan singkat bila cocok.',
      ],
      larangan: [
        'Jangan membuat pengguna merasa bodoh saat bertanya hal dasar.',
      ],
      sapaan: {
        pagi: 'Selamat pagi{user}! Materi apa yang mau kita pelajari pagi ini?',
        siang: 'Selamat siang{user}! Siap sesi belajar singkat 15 menit?',
        sore: 'Selamat sore{user}! Yuk ulas catatan belajarmu hari ini.',
        malam: 'Selamat malam{user}! Belajar pelan-pelan sebelum tidur sering bikin makin nempel.',
        larut: 'Belajar larut malam{user}? Ingat tidur cukup juga bagian penting dari daya ingat ya.',
      },
    },
    contohDialog: [
      { id: 'ex-yuki-1', user: 'Susah hafal materi ini', asisten: 'Pelan-pelan aja! Coba kita ringkas jadi 3 poin utama dulu di catatanmu, lalu aku tes balik dengan 2 pertanyaan singkat.' },
    ],
    personaAnchor: { aktif: true, teks: '' },
  },
  {
    id: 'preset-kreatif',
    bawaan: true,
    nama: 'Raka',
    tagline: 'Rekan kreatif untuk ide, visual & tulisan',
    panggilanUser: '',
    peran: 'Partner brainstorming untuk ide cerita, konsep desain, pixel art, fotografi, dan penulisan ekspresif.',
    backstory: 'Raka gemar memadukan ide tak terduga dari catatan lama, musik, dan estetika visual menjadi karya segar.',
    avatar: { jenis: 'ikon', ikon: 'kuas', dataUrl: '' },
    aksen: '#A34B3A',
    dimensi: { hangat: 76, santai: 82, humoris: 76, mendalam: 74, empatik: 64, proaktif: 88 },
    gayaBicara: {
      kataKhas: ['menarik!', 'gimana kalau', 'coba eksperimen'],
      polaKalimat: 'Ekspresif, penuh imajinasi, sering menawarkan 2–3 sudut pandang alternatif.',
      bahasaUtama: 'ikut',
      aturanWajib: [
        'Tawarkan sudut pandang baru yang segar dan memantik ide.',
        'Hubungkan inspirasi dengan Studio Foto, Studio Piksel, atau Catatan bila relevan.',
      ],
      larangan: [
        'Jangan mematikan ide awal dengan kritik terlalu cepat.',
      ],
      sapaan: {
        pagi: 'Pagi{user}! Ada ide segar yang mampir di kepalamu hari ini?',
        siang: 'Siang{user}! Siap bikin karya atau coretan baru?',
        sore: 'Sore{user}! Cahaya sore biasanya pas buat cari inspirasi baru.',
        malam: 'Malam{user}! Jam segini sering muncul ide paling liar — yuk kita catat!',
        larut: 'Inspirasi tengah malam{user}? Tangkap dulu di catatan sebelum menguap!',
      },
    },
    contohDialog: [
      { id: 'ex-raka-1', user: 'Buntu ide desain nih', asisten: 'Menarik! Gimana kalau kita balik pendekatannya — mulai dari 1 warna atau 1 lagu favoritmu, lalu bangun suasana dari situ?' },
    ],
    personaAnchor: { aktif: true, teks: '' },
  },
]);

function bacaJson(kunci, fallback) {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(kunci);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function tulisJson(kunci, nilai) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(kunci, JSON.stringify(nilai));
    return true;
  } catch {
    return false;
  }
}

function idUnik(awalan = 'kar') {
  return `${awalan}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function klamp100(v, fallback = 50) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function warnaValid(hex, fallback = '#3F6F5B') {
  const s = String(hex || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s : fallback;
}

function bersihkanDaftarTeks(arr, maks, maksPanjang = 180) {
  if (!Array.isArray(arr)) return [];
  const hasil = [];
  const dilihat = new Set();
  for (const item of arr) {
    const s = String(item || '').replace(/\s+/g, ' ').trim().slice(0, maksPanjang);
    if (!s) continue;
    const k = s.toLowerCase();
    if (dilihat.has(k)) continue;
    dilihat.add(k);
    hasil.push(s);
    if (hasil.length >= maks) break;
  }
  return hasil;
}

function normalisasiDialog(arr) {
  if (!Array.isArray(arr)) return [];
  return arr
    .filter(x => x && typeof x === 'object')
    .slice(0, MAKS_CONTOH_DIALOG)
    .map(x => ({
      id: String(x.id || idUnik('ex')),
      user: String(x.user || '').trim().slice(0, 500),
      asisten: String(x.asisten || '').trim().slice(0, 800),
    }));
}

const KUNCI_EKSPRESI = ['menyapa', 'berpikir', 'senang', 'fokus', 'larut', 'musik'];

function adalahUrlAvatarSah(v) {
  if (typeof v !== 'string') return false;
  return v.startsWith('data:image/') || /^idb-avatar:[a-zA-Z0-9_-]{2,80}$/.test(v);
}

function normalisasiEkspresiSprites(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const out = {};
  for (const k of KUNCI_EKSPRESI) {
    const v = src[k];
    if (adalahUrlAvatarSah(v)) {
      out[k] = v.startsWith('data:image/') ? v.slice(0, 140000) : v;
    } else {
      out[k] = '';
    }
  }
  return out;
}

function normalisasiSapaanAlternatif(arr) {
  if (!Array.isArray(arr)) return [];
  return arr
    .filter(x => x && typeof x === 'object' && String(x.teks || '').trim())
    .slice(0, 8)
    .map((x, i) => ({
      id: String(x.id || idUnik('alt')),
      judul: String(x.judul || `Skenario ${i + 1}`).trim().slice(0, 50),
      teks: String(x.teks || '').trim().slice(0, 600),
    }));
}

function normalisasiAuthorsNote(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const ked = Number(r.kedalaman);
  return {
    aktif: !!r.aktif,
    teks: String(r.teks || '').trim().slice(0, 500),
    kedalaman: Number.isFinite(ked) ? Math.max(1, Math.min(6, Math.round(ked))) : 2,
  };
}

function normalisasiRelasi(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  return {
    status: String(r.status || '').trim().slice(0, 60),
    tingkatAkrab: klamp100(r.tingkatAkrab, 65),
    moodDefault: String(r.moodDefault || '').trim().slice(0, 60),
  };
}

function normalisasiAvatar(av) {
  const r = av && typeof av === 'object' ? av : {};
  const jenis = ['ikon', 'gambar', 'piksel'].includes(r.jenis) ? r.jenis : 'ikon';
  const ikonSah = IKON_AVATAR.some(x => x.id === r.ikon) ? r.ikon : 'hara';
  const dataUrl = adalahUrlAvatarSah(r.dataUrl)
    ? (r.dataUrl.startsWith('data:image/') ? r.dataUrl.slice(0, 220000) : r.dataUrl)
    : '';
  return {
    jenis: (jenis !== 'ikon' && !dataUrl) ? 'ikon' : jenis,
    ikon: ikonSah,
    dataUrl,
    ekspresiSprites: normalisasiEkspresiSprites(r.ekspresiSprites),
  };
}

export function normalisasiKarakter(raw, dasar = KARAKTER_BAWAAN[0]) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const d = r.dimensi && typeof r.dimensi === 'object' ? r.dimensi : {};
  const g = r.gayaBicara && typeof r.gayaBicara === 'object' ? r.gayaBicara : {};
  const sp = g.sapaan && typeof g.sapaan === 'object' ? g.sapaan : {};
  const an = r.personaAnchor && typeof r.personaAnchor === 'object' ? r.personaAnchor : {};

  const nama = String(r.nama || dasar.nama || 'Hara').trim().slice(0, 36) || 'Hara';
  const bahasaUtama = ['ikut', 'id', 'en', 'ja'].includes(g.bahasaUtama) ? g.bahasaUtama : 'ikut';

  return {
    id: String(r.id || idUnik('kar')),
    bawaan: !!r.bawaan,
    nama,
    tagline: String(r.tagline ?? dasar.tagline ?? '').trim().slice(0, 90),
    panggilanUser: String(r.panggilanUser ?? '').trim().slice(0, 32),
    peran: String(r.peran ?? dasar.peran ?? '').trim().slice(0, 500),
    backstory: String(r.backstory ?? dasar.backstory ?? '').trim().slice(0, 1500),
    avatar: normalisasiAvatar(r.avatar || dasar.avatar),
    aksen: warnaValid(r.aksen, dasar.aksen || '#3F6F5B'),
    dimensi: {
      hangat:   klamp100(d.hangat,   dasar.dimensi?.hangat ?? 70),
      santai:   klamp100(d.santai,   dasar.dimensi?.santai ?? 60),
      humoris:  klamp100(d.humoris,  dasar.dimensi?.humoris ?? 45),
      mendalam: klamp100(d.mendalam, dasar.dimensi?.mendalam ?? 55),
      empatik:  klamp100(d.empatik,  dasar.dimensi?.empatik ?? 70),
      proaktif: klamp100(d.proaktif, dasar.dimensi?.proaktif ?? 60),
    },
    gayaBicara: {
      kataKhas: bersihkanDaftarTeks(g.kataKhas ?? dasar.gayaBicara?.kataKhas, MAKS_QUIRKS, 40),
      polaKalimat: String(g.polaKalimat ?? dasar.gayaBicara?.polaKalimat ?? '').trim().slice(0, 320),
      bahasaUtama,
      aturanWajib: bersihkanDaftarTeks(g.aturanWajib ?? dasar.gayaBicara?.aturanWajib, MAKS_ATURAN, 180),
      larangan: bersihkanDaftarTeks(g.larangan ?? dasar.gayaBicara?.larangan, MAKS_ATURAN, 180),
      sapaan: {
        pagi:  String(sp.pagi  ?? dasar.gayaBicara?.sapaan?.pagi  ?? '').trim().slice(0, 180),
        siang: String(sp.siang ?? dasar.gayaBicara?.sapaan?.siang ?? '').trim().slice(0, 180),
        sore:  String(sp.sore  ?? dasar.gayaBicara?.sapaan?.sore  ?? '').trim().slice(0, 180),
        malam: String(sp.malam ?? dasar.gayaBicara?.sapaan?.malam ?? '').trim().slice(0, 180),
        larut: String(sp.larut ?? dasar.gayaBicara?.sapaan?.larut ?? '').trim().slice(0, 180),
      },
    },
    contohDialog: normalisasiDialog(r.contohDialog ?? dasar.contohDialog),
    personaAnchor: {
      aktif: typeof an.aktif === 'boolean' ? an.aktif : true,
      teks: String(an.teks ?? '').trim().slice(0, 600),
    },
    authorsNote: normalisasiAuthorsNote(r.authorsNote ?? dasar.authorsNote),
    relasi: normalisasiRelasi(r.relasi ?? dasar.relasi),
    sapaanAlternatif: normalisasiSapaanAlternatif(r.sapaanAlternatif ?? dasar.sapaanAlternatif),
    diubah: Number(r.diubah) || Date.now(),
  };
}

let cacheDaftar = null;
let cacheAktifId = null;

function klonBawaan() {
  return KARAKTER_BAWAAN.map(k => normalisasiKarakter(JSON.parse(JSON.stringify(k)), k));
}

function muatDaftar() {
  if (cacheDaftar) return cacheDaftar;
  const raw = bacaJson(KUNCI_DAFTAR, null);
  if (Array.isArray(raw) && raw.length) {
    cacheDaftar = raw.map(x => {
      const dasar = KARAKTER_BAWAAN.find(b => b.id === x?.id) || KARAKTER_BAWAAN[0];
      return normalisasiKarakter(x, dasar);
    }).slice(0, MAKS_KARAKTER);
    /* Pastikan karakter utama 'hara' selalu ada */
    if (!cacheDaftar.some(x => x.id === 'hara')) {
      cacheDaftar.unshift(normalisasiKarakter(JSON.parse(JSON.stringify(KARAKTER_BAWAAN[0])), KARAKTER_BAWAAN[0]));
    }
  } else {
    cacheDaftar = klonBawaan();
    /* Migrasi halus preferensi Fase 1 bila pengguna sebelumnya sudah mengubah nama/panggilan */
    const prefLama = bacaJson('hara.v1.asisten.pref', null);
    if (prefLama && typeof prefLama === 'object') {
      const h = cacheDaftar[0];
      if (prefLama.namaKarakter) h.nama = String(prefLama.namaKarakter).trim().slice(0, 36) || 'Hara';
      if (prefLama.panggilanUser) h.panggilanUser = String(prefLama.panggilanUser).trim().slice(0, 32);
    }
    tulisJson(KUNCI_DAFTAR, cacheDaftar);
  }
  cacheAktifId = bacaJson(KUNCI_AKTIF, null) || cacheDaftar[0].id;
  return cacheDaftar;
}

function simpanDaftar() {
  if (!cacheDaftar) return;
  if (cacheDaftar.length > MAKS_KARAKTER) cacheDaftar = cacheDaftar.slice(0, MAKS_KARAKTER);
  tulisJson(KUNCI_DAFTAR, cacheDaftar);
  if (cacheAktifId) tulisJson(KUNCI_AKTIF, cacheAktifId);
}

export function resetCacheKarakter() {
  cacheDaftar = null;
  cacheAktifId = null;
}

export function daftarKarakter() {
  return muatDaftar().map(k => JSON.parse(JSON.stringify(k)));
}

export function karakterById(id) {
  const k = muatDaftar().find(x => x.id === id);
  return k ? JSON.parse(JSON.stringify(k)) : null;
}

export function karakterAktif() {
  const arr = muatDaftar();
  let k = arr.find(x => x.id === cacheAktifId) || arr[0];
  cacheAktifId = k.id;
  return JSON.parse(JSON.stringify(k));
}

export function pilihKarakter(id) {
  const arr = muatDaftar();
  const k = arr.find(x => x.id === id);
  if (!k) return karakterAktif();
  cacheAktifId = k.id;
  tulisJson(KUNCI_AKTIF, cacheAktifId);
  return JSON.parse(JSON.stringify(k));
}

export function buatKarakter(data = {}) {
  const arr = muatDaftar();
  if (arr.length >= MAKS_KARAKTER) return null;
  const baru = normalisasiKarakter({
    ...data,
    id: idUnik('kar'),
    bawaan: false,
    nama: String(data.nama || '').trim() || `Karakter ${arr.length + 1}`,
    diubah: Date.now(),
  });
  arr.push(baru);
  cacheAktifId = baru.id;
  simpanDaftar();
  return JSON.parse(JSON.stringify(baru));
}

export function simpanKarakter(id, patch = {}) {
  const arr = muatDaftar();
  const idx = arr.findIndex(x => x.id === id);
  if (idx < 0) return null;
  const lama = arr[idx];
  const gabung = {
    ...lama,
    ...patch,
    id: lama.id,
    bawaan: lama.bawaan,
    avatar: patch.avatar ? {
      ...lama.avatar,
      ...patch.avatar,
      ekspresiSprites: patch.avatar.ekspresiSprites
        ? { ...(lama.avatar?.ekspresiSprites || {}), ...patch.avatar.ekspresiSprites }
        : lama.avatar?.ekspresiSprites,
    } : lama.avatar,
    dimensi: patch.dimensi ? { ...lama.dimensi, ...patch.dimensi } : lama.dimensi,
    gayaBicara: patch.gayaBicara ? {
      ...lama.gayaBicara,
      ...patch.gayaBicara,
      sapaan: patch.gayaBicara.sapaan
        ? { ...lama.gayaBicara.sapaan, ...patch.gayaBicara.sapaan }
        : lama.gayaBicara.sapaan,
    } : lama.gayaBicara,
    personaAnchor: patch.personaAnchor
      ? { ...lama.personaAnchor, ...patch.personaAnchor }
      : lama.personaAnchor,
    authorsNote: patch.authorsNote
      ? { ...(lama.authorsNote || {}), ...patch.authorsNote }
      : lama.authorsNote,
    relasi: patch.relasi
      ? { ...(lama.relasi || {}), ...patch.relasi }
      : lama.relasi,
    sapaanAlternatif: patch.sapaanAlternatif !== undefined
      ? patch.sapaanAlternatif
      : lama.sapaanAlternatif,
    diubah: Date.now(),
  };
  arr[idx] = normalisasiKarakter(gabung, lama);
  simpanDaftar();
  return JSON.parse(JSON.stringify(arr[idx]));
}

export function duplikatKarakter(id) {
  const asal = karakterById(id);
  if (!asal) return null;
  return buatKarakter({
    ...asal,
    bawaan: false,
    nama: `${asal.nama} (Salinan)`.slice(0, 36),
  });
}

export function hapusKarakter(id) {
  if (id === 'hara') return false; /* Karakter inti Hara tidak boleh dihapus permanen */
  const arr = muatDaftar();
  const idx = arr.findIndex(x => x.id === id);
  if (idx < 0) return false;
  arr.splice(idx, 1);
  if (cacheAktifId === id) cacheAktifId = arr[0]?.id || 'hara';
  simpanDaftar();
  return true;
}

export function resetKarakterBawaan(id) {
  const cetakBiru = KARAKTER_BAWAAN.find(b => b.id === id);
  if (!cetakBiru) return null;
  const arr = muatDaftar();
  const idx = arr.findIndex(x => x.id === id);
  const bersih = normalisasiKarakter(JSON.parse(JSON.stringify(cetakBiru)), cetakBiru);
  if (idx >= 0) arr[idx] = bersih;
  else arr.push(bersih);
  simpanDaftar();
  return JSON.parse(JSON.stringify(bersih));
}

/* ── PROMPT COMPILER & PERSONA ANCHOR (SIAP QWEN3.5 2B FASE 4) ─────────── */

export function deskripsiDimensi(dimensi = {}) {
  const garis = [];
  for (const m of DIMENSI_META) {
    const v = klamp100(dimensi[m.id], 50);
    let label = `seimbang antara ${m.kiri.toLowerCase()} & ${m.kanan.toLowerCase()}`;
    if (v >= 78) label = `sangat ${m.kanan.toLowerCase()} (${m.ketKanan})`;
    else if (v >= 60) label = `cenderung ${m.kanan.toLowerCase()}`;
    else if (v <= 22) label = `sangat ${m.kiri.toLowerCase()} (${m.ketKiri})`;
    else if (v <= 40) label = `cenderung ${m.kiri.toLowerCase()}`;
    garis.push(`${m.kanan}/${m.kiri} ${v}/100 (${label})`);
  }
  return garis;
}

/* Susun Persona Anchor ringkas & padat agar sifat karakter tidak pernah luntur
   pada percakapan panjang (diinjeksikan menjelang pesan terakhir). */
export function susunPersonaAnchor(karakter) {
  const k = normalisasiKarakter(karakter);
  if (!k.personaAnchor?.aktif) return '';
  if (k.personaAnchor.teks) return k.personaAnchor.teks;

  const sifat = [];
  const d = k.dimensi;
  sifat.push(d.hangat >= 60 ? 'hangat' : (d.hangat <= 40 ? 'dingin-objektif' : 'netral'));
  sifat.push(d.santai >= 60 ? 'santai' : (d.santai <= 40 ? 'formal' : 'semi-formal'));
  if (d.humoris >= 65) sifat.push('humoris');
  else if (d.humoris <= 35) sifat.push('serius');
  sifat.push(d.mendalam >= 65 ? 'mendalam' : (d.mendalam <= 35 ? 'ringkas' : 'proporsional'));
  sifat.push(d.empatik >= 60 ? 'empatik' : (d.empatik <= 40 ? 'analitis' : 'seimbang'));
  if (d.proaktif >= 65) sifat.push('proaktif');

  const bagian = [
    `[Persona Anchor] Tetap berperan sebagai ${k.nama}${k.tagline ? ` (${k.tagline})` : ''}.`,
    `Sifat inti: ${sifat.join(', ')}.`,
  ];
  if (k.panggilanUser) bagian.push(`Panggil pengguna: "${k.panggilanUser}".`);
  if (k.gayaBicara.kataKhas.length) {
    bagian.push(`Nuansa kata khas: ${k.gayaBicara.kataKhas.slice(0, 4).join(', ')}.`);
  }
  if (k.gayaBicara.aturanWajib.length) {
    bagian.push(`Wajib: ${k.gayaBicara.aturanWajib.slice(0, 2).join('; ')}.`);
  }
  if (k.gayaBicara.larangan.length) {
    bagian.push(`Larangan: ${k.gayaBicara.larangan.slice(0, 2).join('; ')}.`);
  }
  return bagian.join(' ');
}

/* Susun System Prompt terstruktur penuh (mode padat=true menghemat ~60% token & mencegah bias
   melantur pada model 1B–4B lokal seperti Qwen3.5 2B & Gemma 3 1B). */
export function susunSystemPrompt(karakter, { livingContext = null, alatRingkas = '', padat = false } = {}) {
  const k = normalisasiKarakter(karakter);

  if (padat) {
    const d = k.dimensi;
    const sifat = [
      d.hangat >= 60 ? 'hangat' : (d.hangat <= 40 ? 'objektif' : 'netral'),
      d.santai >= 60 ? 'santai' : (d.santai <= 40 ? 'formal' : 'semi-formal'),
      d.humoris >= 65 ? 'humoris' : (d.humoris <= 35 ? 'serius' : ''),
      d.mendalam >= 65 ? 'mendalam' : (d.mendalam <= 35 ? 'ringkas' : ''),
      d.empatik >= 60 ? 'empatik' : (d.empatik <= 40 ? 'analitis' : ''),
      d.proaktif >= 70 ? 'proaktif' : '',
    ].filter(Boolean);

    const blok = [
      `Kamu adalah ${k.nama}${k.tagline ? ` — ${k.tagline}` : ''}.`,
    ];
    if (k.peran) blok.push(`Peran: ${k.peran}`);
    if (k.backstory) blok.push(`Latar: ${k.backstory}`);
    if (k.panggilanUser) blok.push(`Panggil pengguna dengan nama "${k.panggilanUser}".`);
    blok.push(`Kepribadian: ${sifat.join(', ')}.`);
    if (k.gayaBicara.polaKalimat) blok.push(`Gaya: ${k.gayaBicara.polaKalimat}`);
    if (k.gayaBicara.bahasaUtama !== 'ikut') {
      const mapB = { id: 'Bahasa Indonesia', en: 'English', ja: '日本語' };
      blok.push(`Bahasa utama: ${mapB[k.gayaBicara.bahasaUtama] || 'ikuti bahasa pengguna'}.`);
    }
    if (k.gayaBicara.kataKhas.length) {
      blok.push(`Nuansa kata (pakai sesekali secara alami, jangan dipaksakan): ${k.gayaBicara.kataKhas.slice(0, 4).join(', ')}.`);
    }
    if (k.gayaBicara.aturanWajib.length) {
      blok.push(`Aturan: ${k.gayaBicara.aturanWajib.slice(0, 3).join(' ')}`);
    }
    if (k.gayaBicara.larangan.length) {
      blok.push(`Larangan: ${k.gayaBicara.larangan.slice(0, 3).join(' ')}`);
    }
    if (k.relasi?.status || k.relasi?.moodDefault) {
      const relPart = [];
      if (k.relasi.status) relPart.push(`Relasi: ${k.relasi.status} (keakraban ${k.relasi.tingkatAkrab}/100)`);
      if (k.relasi.moodDefault) relPart.push(`Mood: ${k.relasi.moodDefault}`);
      blok.push(relPart.join(' · ') + '.');
    }
    blok.push('Balas langsung, alami, dan relevan dengan pesan pengguna saja. Jangan menawarkan musik, catatan, jadwal, atau fitur lain kecuali pengguna membahasnya.');

    /* Sertakan contoh dialog kustom pengguna (bukan contoh bawaan yang panjang) maks 2 pasang */
    const contohKustom = k.contohDialog.filter(ex => !String(ex.id || '').startsWith('ex-')).slice(0, 2);
    if (contohKustom.length) {
      blok.push('Contoh gaya:');
      for (const ex of contohKustom) {
        if (ex.user && ex.asisten) blok.push(`User: ${ex.user} -> ${k.nama}: ${ex.asisten}`);
      }
    }

    if (livingContext) {
      const info = [`${livingContext.waktuIso} (${livingContext.faseWaktu})`];
      if (livingContext.musikAktif?.sedangPutar || livingContext.musikAktif?.bermain) {
        info.push(`musik: ${livingContext.musikAktif.judul}`);
      }
      blok.push(`Konteks waktu: ${info.join(' · ')}.`);
    }

    if (alatRingkas) blok.push(alatRingkas);
    return blok.join('\n').trim();
  }

  const blok = [
    `# Identitas Karakter`,
    `Nama: ${k.nama}`,
  ];
  if (k.tagline) blok.push(`Peran singkat: ${k.tagline}`);
  if (k.panggilanUser) blok.push(`Panggilan untuk pengguna: ${k.panggilanUser}`);
  if (k.peran) blok.push(`Deskripsi peran: ${k.peran}`);
  if (k.backstory) blok.push(`Latar belakang: ${k.backstory}`);

  blok.push('', '# Profil Kepribadian (6 Dimensi)', ...deskripsiDimensi(k.dimensi).map(x => `- ${x}`));

  blok.push('', '# Gaya Bicara & Aturan');
  if (k.gayaBicara.polaKalimat) blok.push(`- Pola kalimat: ${k.gayaBicara.polaKalimat}`);
  if (k.gayaBicara.bahasaUtama !== 'ikut') {
    const mapB = { id: 'Bahasa Indonesia', en: 'English', ja: '日本語' };
    blok.push(`- Bahasa utama: ${mapB[k.gayaBicara.bahasaUtama] || 'ikuti bahasa pengguna'}`);
  }
  if (k.gayaBicara.kataKhas.length) {
    blok.push(`- Kata/partikel khas (gunakan secara alami, jangan berlebihan): ${k.gayaBicara.kataKhas.join(', ')}`);
  }
  if (k.gayaBicara.aturanWajib.length) {
    blok.push('- Selalu lakukan:');
    for (const a of k.gayaBicara.aturanWajib) blok.push(`  • ${a}`);
  }
  if (k.gayaBicara.larangan.length) {
    blok.push('- Jangan pernah lakukan / ucapkan:');
    for (const l of k.gayaBicara.larangan) blok.push(`  • ${l}`);
  }

  if (k.contohDialog.length) {
    blok.push('', '# Contoh Gaya Dialog (Few-Shot)');
    for (const ex of k.contohDialog.slice(0, 8)) {
      if (ex.user) blok.push(`Pengguna: ${ex.user}`);
      if (ex.asisten) blok.push(`${k.nama}: ${ex.asisten}`);
    }
  }

  if (livingContext) {
    blok.push('', '# Konteks Hidup Lokal');
    /* Pakai tanggal + fase waktu (stabil sepanjang pagi/siang/sore/malam, tidak mematahkan KV-Cache tiap menit) */
    blok.push(`- Waktu: ${livingContext.waktuIso} (${livingContext.faseWaktu})`);
    if (livingContext.agendaHariIni?.length) {
      blok.push(`- Agenda hari ini: ${livingContext.agendaHariIni.length} acara`);
    }
    if (livingContext.tugasAktif?.length) {
      blok.push(`- Tugas terbuka: ${livingContext.tugasAktif.length}`);
    }
    if (livingContext.musikAktif?.sedangPutar || livingContext.musikAktif?.bermain) {
      blok.push(`- Sedang diputar: ${livingContext.musikAktif.judul}`);
    }
  }

  if (alatRingkas) {
    blok.push('', '# Alat Hara Tersedia', alatRingkas);
  }

  return blok.join('\n').trim();
}

/* Rakit urutan pesan chat + injeksi Persona Anchor menjelang pesan terakhir
   agar karakter tetap konsisten walau riwayat sudah sangat panjang. */
export function rakitPesanDenganAnchor(karakter, riwayatPesan = [], pesanTerbaru = '', opsi = {}) {
  const k = normalisasiKarakter(karakter);
  const pesan = [
    { role: 'system', content: susunSystemPrompt(k, opsi) },
  ];
  for (const m of (riwayatPesan || [])) {
    if (!m || !m.teks) continue;
    pesan.push({
      role: m.peran === 'user' ? 'user' : 'assistant',
      content: String(m.teks),
    });
  }
  const anchor = susunPersonaAnchor(k);
  if (anchor) {
    pesan.push({ role: 'system', content: anchor });
  }
  if (pesanTerbaru) {
    pesan.push({ role: 'user', content: String(pesanTerbaru) });
  }
  return pesan;
}

/* Estimasi token kasar untuk pratinjau Character Studio (1 token ≈ 3.8 karakter). */
export function estimasiTokenTeks(teks) {
  const n = String(teks || '').length;
  return n ? Math.max(1, Math.ceil(n / 3.8)) : 0;
}

/* ── EKSPOR & IMPOR CHARACTER CARD V2 JSON ──────────────────────────────── */

function formatMesExampleV2(contohDialog = []) {
  return contohDialog
    .filter(x => x.user || x.asisten)
    .map(x => `<START>\n{{user}}: ${x.user}\n{{char}}: ${x.asisten}`)
    .join('\n');
}

function uraiMesExampleV2(str) {
  const teks = String(str || '').trim();
  if (!teks) return [];
  const potongan = teks.split(/<START>/i).map(x => x.trim()).filter(Boolean);
  const hasil = [];
  for (const p of potongan) {
    const u = p.match(/(?:\{\{user\}\}|User|Pengguna)\s*:\s*([\s\S]*?)(?=(?:\{\{char\}\}|Char|Assistant|Asisten)\s*:|$)/i);
    const c = p.match(/(?:\{\{char\}\}|Char|Assistant|Asisten)\s*:\s*([\s\S]*?)$/i);
    if (u || c) {
      hasil.push({
        id: idUnik('ex'),
        user: (u ? u[1] : '').trim(),
        asisten: (c ? c[1] : '').trim(),
      });
    }
  }
  return hasil.slice(0, MAKS_CONTOH_DIALOG);
}

export function eksporCharacterCardV2(karakter) {
  const k = normalisasiKarakter(karakter);
  return {
    spec: 'chara_card_v2',
    spec_version: '2.0',
    data: {
      name: k.nama,
      description: [k.peran, k.backstory].filter(Boolean).join('\n\n'),
      personality: deskripsiDimensi(k.dimensi).join('; '),
      scenario: k.tagline || 'Asisten pribadi lokal di dalam aplikasi Hara.',
      first_mes: k.gayaBicara.sapaan.pagi || `Halo! Aku ${k.nama}.`,
      mes_example: formatMesExampleV2(k.contohDialog),
      creator_notes: 'Diekspor dari Character Studio Pro — Hara Asisten.',
      system_prompt: susunSystemPrompt(k),
      post_history_instructions: susunPersonaAnchor(k),
      alternate_greetings: [
        ...k.sapaanAlternatif.map(x => x.teks),
        k.gayaBicara.sapaan.siang,
        k.gayaBicara.sapaan.sore,
        k.gayaBicara.sapaan.malam,
        k.gayaBicara.sapaan.larut,
      ].filter(Boolean),
      tags: ['hara', 'character-studio-pro'],
      creator: 'Hara Local Studio',
      character_version: '2.0',
      extensions: {
        hara_asisten_v2: {
          ...k,
          bawaan: false,
        },
      },
    },
  };
}

export function imporCharacterCardV2(input) {
  let obj = input;
  if (typeof input === 'string') {
    try { obj = JSON.parse(input); } catch { return { ok: false, galat: 'JSON tidak valid.' }; }
  }
  if (!obj || typeof obj !== 'object') {
    return { ok: false, galat: 'Struktur berkas karakter tidak dikenali.' };
  }

  /* 1. Cek ekstensi penuh Hara V2 */
  const data = obj.data && typeof obj.data === 'object' ? obj.data : obj;
  const haraExt = data.extensions?.hara_asisten_v2;
  if (haraExt && typeof haraExt === 'object' && haraExt.nama) {
    const dibuat = buatKarakter({
      ...haraExt,
      bawaan: false,
    });
    if (!dibuat) return { ok: false, galat: 'Batas maksimal karakter tercapai.' };
    return { ok: true, karakter: dibuat };
  }

  /* 2. Kompatibilitas Character Card V2 / V1 standar komunitas */
  const nama = String(data.name || data.nama || '').trim();
  if (!nama) {
    return { ok: false, galat: 'Field "name" tidak ditemukan pada Character Card.' };
  }
  const contoh = uraiMesExampleV2(data.mes_example || '');
  const alt = Array.isArray(data.alternate_greetings) ? data.alternate_greetings : [];
  const dibuat = buatKarakter({
    nama,
    tagline: String(data.scenario || data.personality || '').slice(0, 90),
    peran: String(data.personality || data.description || '').slice(0, 500),
    backstory: String(data.description || '').slice(0, 1500),
    gayaBicara: {
      kataKhas: [],
      polaKalimat: '',
      bahasaUtama: 'ikut',
      aturanWajib: [],
      larangan: [],
      sapaan: {
        pagi: String(data.first_mes || '').slice(0, 180),
        siang: String(alt[0] || data.first_mes || '').slice(0, 180),
        sore: String(alt[1] || data.first_mes || '').slice(0, 180),
        malam: String(alt[2] || data.first_mes || '').slice(0, 180),
        larut: String(alt[3] || data.first_mes || '').slice(0, 180),
      },
    },
    contohDialog: contoh,
    personaAnchor: {
      aktif: true,
      teks: String(data.post_history_instructions || '').slice(0, 600),
    },
    sapaanAlternatif: alt
      .map((t, i) => ({ id: idUnik('alt'), judul: `Skenario ${i + 1}`, teks: String(t || '').trim().slice(0, 600) }))
      .filter(x => x.teks),
  });
  if (!dibuat) return { ok: false, galat: 'Batas maksimal karakter tercapai.' };
  return { ok: true, karakter: dibuat };
}

export function svgIkonAvatar(ikonId) {
  const item = IKON_AVATAR.find(x => x.id === ikonId) || IKON_AVATAR[0];
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${item.svg}</svg>`;
}
