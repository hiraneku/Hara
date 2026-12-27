/* Resolusi rujukan pencarian/baca lokal lintas giliran (19K.13).
   Modul ini hanya membaca metadata pesan dan catatan yang disuntik. Ia tidak
   menyalin isi catatan atau jawaban model menjadi kueri baru; kueri selalu
   berasal dari pesan pengguna. */

const MAKS_PESAN = 8; // empat giliran pengguna/assistant, tanpa melompati turn
const PERAN_USER = new Set(['user']);
const PERAN_ASSISTANT = new Set(['assistant', 'asisten', 'ai']);
const JENIS_BACA = new Set(['cari', 'baca']);

const teksPesan = p => String(p?.teks ?? p?.content ?? '').trim();
const peranPesan = p => String(p?.peran ?? p?.role ?? '').toLowerCase();
const normal = s => String(s ?? '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
const bersih = s => normal(s).replace(/^[?!.,\s]+|[?!.,\s]+$/g, '');

// Kutipan dan URL adalah literal, bukan perintah. Ini mencegah pencarian kata
// seperti "hapus" ikut diklasifikasikan sebagai perintah tulis.
function tanpaLiteral(s) {
  return String(s ?? '')
    .replace(/“[^”]*”|"[^"]*"/g, ' ')
    .replace(/https?:\/\/\S+/gi, ' ');
}

const PERINTAH_TULIS = /\b(?:catat(?:kan|in)?|simpan(?:kan|in)?|tambah(?:kan|in)?|masuk(?:kan|in)|sisip(?:kan|in)?|taruh|taro|letakkan|tempel(?:kan|in)?|hapus(?:kan|in)?|buang|arsipkan|ub(?:ah|ahin)|ganti(?:in)?|edit(?:kan)?|pindah(?:kan|in)?|geser|centang|selesaikan|buat(?:kan)?|salin(?:kan|in)?|tebalkan|miringkan|garisbawahi|sorot|warnai|rapikan|gabungkan|urutkan)\b/i;
const PERINTAH_BACA = /\b(?:cari|carikan|temukan|cek|periksa|ada|apakah|tersimpan|tercantum|mengandung|baca(?:kan)?|ringkas(?:kan)?|statistik|hitung|tampilkan|lihat|di\s+mana|dimana|blok\s+berapa)\b/i;

export function adalahPerintahTulis(teks = '') {
  return PERINTAH_TULIS.test(tanpaLiteral(teks));
}

export function adalahPermintaanBacaLokal(teks = '') {
  const s = String(teks ?? '').trim();
  if (!s || adalahPerintahTulis(s)) return false;
  const bebasLiteral = tanpaLiteral(s);
  return PERINTAH_BACA.test(bebasLiteral)
    || /\bcatatan\b/i.test(s) && /\b(?:ini|itu|tadi|sebelumnya)\b/i.test(s);
}

export function adalahPermintaanBacaMendalam(teks = '') {
  const s = String(teks ?? '').trim();
  if (!s || adalahPerintahTulis(s)) return false;
  return /\b(?:baca(?:kan)?|ringkas(?:kan)?|statistik|hitung)\b/i.test(tanpaLiteral(s))
    && /\b(?:catatan|koleksi|pixiv)\b/i.test(s);
}

// Pertanyaan ulang lama tetap dikenali, tetapi resolver baru tidak boleh
// mewarisinya tanpa jawaban RAG lokal yang valid.
export const adalahPertanyaanUlang = teks =>
  /^(?:jadi\s+)?(?:ada(?:\s*(?:ga|gak|nggak|ngga|tidak|kah))?|ketemu(?:\s*(?:ga|gak|nggak))?|di\s*mana|dimana|blok\s+berapa|cek\s+lagi|cari\s+lagi|ulangi|yang\s+tadi|itu|ini)[?!.,\s]*$/iu.test(String(teks ?? '').trim());

export const adalahFollowUpBaca = teks =>
  /^(?:berapa(?:\s+jumlah)?(?:\s+(?:link|tautan|profil|tugas))(?:nya)?|(?:tampilkan\s+|apa\s+saja\s+)?tugas\s+yang\s+belum\s+selesai|bagian\s+mana\s+yang\s+kosong)[?!.\s]*$/iu.test(String(teks ?? '').trim());

// Rujukan yang meminta pembacaan catatan, bukan mengulang kueri pencarian.
export const adalahRujukanBaca = teks => {
  const s = bersih(teks).replace(/^maou[, ]+/, '');
  if (!s) return false;
  return /^(?:(?:tolong\s+|coba\s+)?(?:baca(?:kan)?(?:\s+seluruh|\s+semua)?|ringkas(?:kan)?|statistik)\s+)?catatan(?:ku)?\s+(?:(?:yang\s+)?(?:itu|ini|tadi|sebelumnya))$/i.test(s)
    || /^(?:(?:tolong\s+|coba\s+)?(?:baca(?:kan)?(?:\s+seluruh|\s+semua)?|ringkas(?:kan)?|statistik))\s+(?:(?:yang\s+)?(?:itu|ini|tadi|sebelumnya))$/i.test(s);
};

// Bentuk pendek yang secara eksplisit menunjuk hasil/giliran sebelumnya.
export const adalahRujukanPendek = teks => {
  const s = bersih(teks);
  if (!s || s.length > 100 || adalahRujukanBaca(s) || adalahFollowUpBaca(s)) return false;
  return adalahPertanyaanUlang(s) ||
    /^(?:(?:cari|cek|lihat)\s+)?(?:yang\s+)?(?:itu|ini|tadi|sebelumnya|barusan)(?:\s+(?:link|tautan|jawaban|pertanyaan|hasil))?(?:\s+(?:yang\s+tadi))?$/.test(s) ||
    /^(?:link|tautan)\s+(?:itu|ini|tadi)$/.test(s) ||
    /^(?:cari|cek)\s+(?:yang\s+)?(?:itu|ini|tadi|sebelumnya)$/.test(s);
};

/* Sidik hanya untuk mendeteksi perubahan; isi catatan tidak disimpan.
   Dua hash FNV-1a dipakai sebagai pemeriksaan perubahan lokal, bukan keamanan. */
export function sidikCatatan(n) {
  let json;
  try { json = JSON.stringify(n); } catch { return null; }
  if (json === undefined) return null;
  let a = 2166136261, b = 2246822519;
  for (let i = 0; i < json.length; i++) {
    const c = json.charCodeAt(i);
    a = Math.imul(a ^ c, 16777619);
    b = Math.imul(b ^ c, 3266489917);
  }
  return `${json.length.toString(36)}-${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`;
}

export function normalisasiJejakSumber(x) {
  if (!x || x.versi !== 1 || !JENIS_BACA.has(x.jenis) || !Array.isArray(x.catatan)) return null;
  const catatan = [];
  for (const n of x.catatan.slice(0, 8)) {
    if (!n || typeof n.id !== 'string' || !n.id || n.id.length > 200
      || typeof n.sidik !== 'string' || !n.sidik || n.sidik.length > 100
      || !Number.isSafeInteger(n.diperbarui) || n.diperbarui < 0
      || !Number.isSafeInteger(n.blok) || n.blok < 0) return null;
    catatan.push({ id: n.id, sidik: n.sidik, diperbarui: n.diperbarui, blok: n.blok });
  }
  return { versi: 1, jenis: x.jenis, catatan };
}

/* Tambahkan metadata lokal pada hasil baca/pencarian. Metadata ini tidak
   termasuk skema `bukti` dan tidak dipetakan ke pesan LLM. */
export function denganJejakSumberLokal(hasil, notes = [], id = null, terlihat = catatanTerlihatLokal) {
  // Hasil nihil tidak membuat snapshot: fallback kompatibilitas menghitung
  // ulang kueri pada state kini, sedangkan rujukan baru meminta sidik.
  if (!hasil || hasil.sumber !== 'rag' || hasil.konfirmasi || hasil.ok === false
    || !hasil.bukti || !JENIS_BACA.has(hasil.bukti.jenis) || hasil.bukti.catatan !== 1
    || (hasil.bukti.jenis === 'cari' && hasil.bukti.cocok === 0)
    || hasil.konteksSumber != null) return hasil;
  const sumber = sumberCatatan(hasil);
  if (!sumber) return hasil;
  const target = id || sumber.id;
  if (!target || (hasil.bukti.jenis === 'baca' && !target)) return hasil;
  const cocok = notes.filter(n => n?.id === target);
  if (cocok.length !== 1 || !terlihat(cocok[0])) return hasil;
  const n = cocok[0], sidik = sidikCatatan(n);
  if (!sidik) return hasil;
  return {
    ...hasil,
    konteksSumber: {
      versi: 1,
      jenis: hasil.bukti.jenis,
      catatan: [{
        id: String(n.id),
        sidik,
        diperbarui: Number.isSafeInteger(n.updatedAt) ? n.updatedAt : 0,
        blok: Array.isArray(n.blocks) ? n.blocks.length : 0,
      }],
    },
  };
}

// Injeksi tetap memungkinkan pengujian tanpa memuat store Hara.
function catatanTerlihatLokal(n) {
  return !!n && !n.locked && !n.deletedAt;
}

function sumberCatatan(p) {
  if (!p || p.sumber !== 'rag' || p.konfirmasi || p.ok === false) return null;
  const b = p.bukti;
  if (!b || !JENIS_BACA.has(b.jenis) || !Number.isInteger(b.catatan) || b.catatan < 1) return null;
  let meta = null;
  if (p.konteksSumber != null) {
    meta = normalisasiJejakSumber(p.konteksSumber);
    if (!meta || meta.jenis !== b.jenis) return null;
  }
  const idsAksi = new Set();
  for (const a of Array.isArray(p.aksi) ? p.aksi : []) {
    if (!a || !['buka-catatan', 'lokasi-catatan'].includes(a.jenis) || !a.target) continue;
    idsAksi.add(String(a.target));
  }
  const idsMeta = meta?.catatan.map(n => n.id) || [];
  if (idsMeta.length > 1 || (idsMeta.length && b.catatan !== 1)
    || (idsAksi.size > 1 && b.catatan === 1)
    || idsMeta.some(id => idsAksi.size && !idsAksi.has(id))) return null;
  const ids = new Set([...idsAksi, ...idsMeta]);
  const id = b.catatan === 1
    ? idsMeta.length === 1 && (idsAksi.size === 0 || idsAksi.size === 1 && idsAksi.has(idsMeta[0]))
      ? idsMeta[0]
      : idsMeta.length === 0 && idsAksi.size === 1 ? [...idsAksi][0] : null
    : null;
  return { jenis: b.jenis, catatan: b.catatan, ids: [...ids], id, bukti: b, meta };
}

function turnDari(riwayat) {
  const turns = [];
  let aktif = null;
  let sebelumTurn = true;
  for (const p of Array.isArray(riwayat) ? riwayat.slice(-MAKS_PESAN) : []) {
    const peran = peranPesan(p);
    if (PERAN_USER.has(peran)) {
      aktif = { user: p, assistant: [] };
      turns.push(aktif);
      sebelumTurn = false;
    } else if (PERAN_ASSISTANT.has(peran)) {
      if (!aktif) {
        // Potongan dapat dimulai dari sisa turn yang pesan pengguna-nya
        // berada di luar jendela. Sisa itu tidak boleh dipakai sebagai sumber.
        if (sebelumTurn) continue;
        return null;
      }
      aktif.assistant.push(p);
    } else {
      // Sistem atau role asing tetap memutus rantai.
      return null;
    }
  }
  return turns;
}

function jawabanTurn(turn) {
  if (turn.assistant.length !== 1) return null;
  return sumberCatatan(turn.assistant[0]);
}

function legacyTurn(turns, mode) {
  // Kompatibilitas hanya untuk fixture/riwayat lama yang berhenti tepat setelah
  // satu pesan pengguna. Tidak pernah melewati jawaban model atau turn lain.
  if (turns.length !== 1 || turns[0].assistant.length) return null;
  const turn = turns[0], teks = teksPesan(turn.user);
  if (!teks || adalahPerintahTulis(teks)) return null;
  const layak = mode === 'cari'
    ? adalahPermintaanBacaLokal(teks)
    : adalahPermintaanBacaMendalam(teks) || adalahRujukanBaca(teks)
      || mode === 'baca-follow' && adalahPermintaanBacaLokal(teks);
  return layak ? { ...turn, teks, sumber: null, legacy: true } : null;
}

/* Cari turn sumber tanpa melompati turn yang bukan pertanyaan ulang. */
function turnPencarian(riwayat, kompatibilitas) {
  const turns = turnDari(riwayat);
  if (!turns) return null;
  if (kompatibilitas) {
    const legacy = legacyTurn(turns, 'cari');
    if (legacy) return legacy;
  }
  for (let i = turns.length - 1; i >= 0; i--) {
    const turn = turns[i], teks = teksPesan(turn.user);
    if (!teks || adalahPerintahTulis(teks)) return null;
    const sumber = jawabanTurn(turn);
    if (!sumber || sumber.jenis !== 'cari') return null;
    if (adalahFollowUpBaca(teks) || adalahRujukanBaca(teks)) return null;
    if (adalahPertanyaanUlang(teks) || adalahRujukanPendek(teks)) continue;
    if (!adalahPermintaanBacaLokal(teks)) return null;
    return { ...turn, teks, sumber, legacy: false };
  }
  return kompatibilitas ? legacyTurn(turns, 'cari') : null;
}

function turnBaca(riwayat, { follow = false, kompatibilitas = false } = {}) {
  const turns = turnDari(riwayat);
  if (!turns) return null;
  const mode = follow ? 'baca-follow' : 'baca';
  if (kompatibilitas) {
    const legacy = legacyTurn(turns, mode);
    if (legacy) return legacy;
  }
  for (let i = turns.length - 1; i >= 0; i--) {
    const turn = turns[i], teks = teksPesan(turn.user);
    if (!teks || adalahPerintahTulis(teks)) return null;
    const sumber = jawabanTurn(turn);
    if (!sumber) return null;
    if (adalahFollowUpBaca(teks)) {
      if (!follow || sumber.jenis !== 'baca') return null;
      continue;
    }
    if (adalahPertanyaanUlang(teks) || adalahRujukanPendek(teks)) {
      if (sumber.jenis !== 'cari') return null;
      continue;
    }
    if (adalahRujukanBaca(teks)) {
      if (sumber.jenis !== 'baca') return null;
      return { ...turn, teks, sumber, legacy: false };
    }
    if (!adalahPermintaanBacaLokal(teks)) return null;
    if (follow && (sumber.jenis !== 'baca' || !adalahPermintaanBacaMendalam(teks))) return null;
    return { ...turn, teks, sumber, legacy: false };
  }
  return kompatibilitas ? legacyTurn(turns, mode) : null;
}

function validasiSumber(sumber, notes, terlihat, {
  validasiVersi = true,
  wajibUnikJudul = false,
  wajibMetadata = false,
} = {}) {
  if (!sumber?.id) return { status: 'resolved', note: null };
  const cocok = notes.filter(n => n?.id === sumber.id);
  if (cocok.length !== 1) return { status: 'tidak-tersedia', alasan: 'homonim' };
  const n = cocok[0];
  if (!terlihat(n)) return { status: 'tidak-tersedia', alasan: 'akses' };
  const meta = sumber.meta?.catatan.find(x => x.id === sumber.id);
  if (sumber.meta && !meta) return { status: 'tidak-tersedia', alasan: 'metadata' };
  if (wajibMetadata && !meta) return { status: 'tidak-tersedia', alasan: 'metadata' };
  // Sidik yang sudah ada selalu diperiksa, termasuk pada pola tanya-ulang
  // lama. validasiVersi hanya mengatur fallback timestamp untuk riwayat tanpa
  // metadata yang memang diizinkan sebagai kompatibilitas.
  if (meta) {
    const sidik = sidikCatatan(n);
    if (!sidik || meta.sidik !== sidik || meta.diperbarui !== (Number.isSafeInteger(n.updatedAt) ? n.updatedAt : 0)
      || meta.blok !== (Array.isArray(n.blocks) ? n.blocks.length : 0)) {
      return { status: 'tidak-tersedia', alasan: 'berubah' };
    }
  }
  if (validasiVersi && !meta && sumber.bukti?.waktu && Number(n.updatedAt) > sumber.bukti.waktu) {
    return { status: 'tidak-tersedia', alasan: 'berubah' };
  }
  if (wajibUnikJudul) {
    const judul = normal(n.title);
    const homonim = notes.filter(x => terlihat(x) && normal(x.title) === judul);
    if (homonim.length !== 1) return { status: 'tidak-tersedia', alasan: 'homonim' };
  }
  return { status: 'resolved', note: n };
}

const klarifikasi = alasan => ({ status: 'klarifikasi', alasan });
const tidakTersedia = alasan => ({ status: 'tidak-tersedia', alasan });

/* Resolusi untuk pertanyaan ulang/pendek pada pencarian literal.
   Hasil selalu berupa kueri dari pesan pengguna, bukan teks jawaban model. */
export function resolusiPencarianKonteks(pesan, riwayat = [], {
  notes = [],
  terlihat = catatanTerlihatLokal,
  jenis = 'cari',
  kompatibilitas = false,
  validasiVersi = null,
} = {}) {
  const teks = String(pesan ?? '').trim();
  if (jenis !== 'cari' || adalahPerintahTulis(teks) || !adalahRujukanPendek(teks)) {
    return { status: 'bukan-rujukan' };
  }
  const turn = turnPencarian(riwayat, kompatibilitas);
  if (!turn) return klarifikasi('sumber-tidak-valid');
  if (turn.legacy) {
    return {
      status: 'resolved', teks: turn.teks, id: null, ids: [], jenis: 'cari',
      terikat: false, legacy: true, sumber: null, konteksSumber: null,
    };
  }
  if (!turn.sumber.id) return klarifikasi('catatan-tidak-tunggal');
  const valid = validasiSumber(turn.sumber, notes, terlihat, {
    // Pola tanya-ulang lama boleh menghitung ulang hasil nihil pada state
    // kini. Bukti positif tanpa snapshot tetap memeriksa versi; rujukan baru
    // tanpa kompatibilitas wajib memakai sidik snapshot yang sama.
    validasiVersi: validasiVersi ?? (!kompatibilitas || turn.sumber.bukti?.cocok !== 0),
    wajibUnikJudul: true,
    wajibMetadata: !kompatibilitas,
  });
  if (valid.status !== 'resolved') return tidakTersedia(valid.alasan);
  return {
    status: 'resolved',
    teks: turn.teks,
    id: turn.sumber.id,
    ids: turn.sumber.ids,
    jenis: 'cari',
    terikat: true,
    legacy: false,
    sumber: turn.sumber.bukti,
    konteksSumber: turn.sumber.meta,
  };
}

/* Resolusi untuk baca mendalam. Follow-up mensyaratkan bukti `baca`;
   perintah baca catatan dapat memakai satu sumber `cari` yang terikat ID. */
export function resolusiBacaKonteks(pesan, riwayat = [], {
  notes = [],
  terlihat = catatanTerlihatLokal,
  kompatibilitas = false,
} = {}) {
  const teks = String(pesan ?? '').trim();
  const follow = adalahFollowUpBaca(teks);
  const rujuk = adalahRujukanBaca(teks);
  if ((!follow && !rujuk) || adalahPerintahTulis(teks)) return { status: 'bukan-rujukan' };
  const turn = turnBaca(riwayat, { follow, kompatibilitas });
  if (!turn) return klarifikasi('sumber-tidak-valid');
  if (turn.legacy) {
    return {
      status: 'resolved', teks: follow ? turn.teks : teks, id: null,
      jenis: 'baca', follow, legacy: true, sumber: null, konteksSumber: null,
    };
  }
  const sumber = turn.sumber;
  if (follow && sumber.jenis !== 'baca') return klarifikasi('catatan-tidak-tunggal');
  if (!sumber.id) return klarifikasi('catatan-tidak-tunggal');
  const valid = validasiSumber(sumber, notes, terlihat, {
    validasiVersi: true,
    wajibUnikJudul: true,
    wajibMetadata: true,
  });
  if (valid.status !== 'resolved') return tidakTersedia(valid.alasan);
  return {
    status: 'resolved',
    teks: follow ? turn.teks : teks,
    id: sumber.id,
    jenis: sumber.jenis,
    follow,
    legacy: false,
    sumber: sumber.bukti,
    konteksSumber: sumber.meta,
  };
}
