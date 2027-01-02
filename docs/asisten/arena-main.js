/* Persona Arena — pengendali layar: alur giliran (bot berpikir & bergerak
   bertahap), integrasi chat arena, penyimpanan head-to-head antar
   pertandingan. State permainan dipegang di memori layar; hanya statistik
   ringan antar-pertandingan yang disimpan (kunci sendiri, terisolasi dari
   memori utama asisten). Tidak ada jaringan, tidak ada panggilan LLM —
   aturan kartu selalu ditentukan mesin arena-kartu.js yang deterministik. */
import {
  buatPermainan, buatRngSeed, kartuLegal, mainkanKartu, ambilSatu,
  lewatkanGiliran, deklarasikanUNO, putuskanTantangan, bolehMainkan,
  botPilihAksi, warnaDominanTangan, turunkanGayaMain,
} from './arena-kartu.js';
import { daftarKarakter, karakterById, karakterAktif } from './karakter.js';
import { bereaksiTerhadapChat, komentarPeristiwa } from './arena-chat.js';

const KUNCI_ARENA = 'hara.arena.v1';
const PENJAGA = [
  { id: 'penjaga-licik', nama: 'Si Licik', gaya: { agresi: 78, cerdik: 70, licik: 88, sabar: 35, ceroboh: 30 } },
  { id: 'penjaga-berani', nama: 'Si Berani', gaya: { agresi: 88, cerdik: 45, licik: 40, sabar: 30, ceroboh: 48 } },
  { id: 'penjaga-sabar', nama: 'Si Sabar', gaya: { agresi: 35, cerdik: 75, licik: 30, sabar: 92, ceroboh: 10 } },
];

function muatCatatanArena() {
  try {
    const mentah = localStorage.getItem(KUNCI_ARENA);
    return mentah ? JSON.parse(mentah) : { versi: 1, lawan: {} };
  } catch { return { versi: 1, lawan: {} }; }
}
function simpanCatatanArena(catatan) {
  try { localStorage.setItem(KUNCI_ARENA, JSON.stringify(catatan)); } catch { /* ruang penuh: abaikan */ }
}

export function statistikLawan(id) {
  const catatan = muatCatatanArena();
  return catatan.lawan[id] || { main: 0, menang: 0, kalah: 0, seri: 0 };
}

function catatHasil(lawanId, hasil) {
  const catatan = muatCatatanArena();
  const entri = catatan.lawan[lawanId] || { main: 0, menang: 0, kalah: 0, seri: 0 };
  entri.main += 1;
  entri[hasil === 'menang' ? 'menang' : hasil === 'seri' ? 'seri' : 'kalah'] += 1;
  catatan.lawan[lawanId] = entri;
  simpanCatatanArena(catatan);
}

/* "Ingatan" rasa: apakah pemain pernah menyakiti bot ini (proven dados) — mempengaruhi sapaan pembuka. */
function suasanaPembuka(karakterId) {
  const s = statistikLawan(karakterId);
  if (s.main === 0) return 'baru';
  if (s.menang >= s.kalah + 2) return 'pemain-kuat';
  if (s.kalah >= s.menang + 2) return 'pemain-lemah';
  return 'seimbang';
}

/* Bangun kursi pemain dari pilihan layar pemilihan karakter. Pemain boleh
   bermain sebagai karakter tertentu (atau "Kamu" polos); lawan dipilih
   eksplisit dari roster mengikuti urutan pilihan, lalu otomatis dari roster
   yang tersisa, dan terakhir Penjaga Meja bila roster benar-benar kurang.
   Tanpa pilihan eksplisit, perilaku lama dipertahankan (karakter aktif
   tidak jadi lawan pertama). */
export function susunKursi(mode, { targetSkor = 300, namaPemain = 'Kamu', karakterPemainId = null, lawanIds = null } = {}) {
  const roster = daftarKarakter().filter(k => k?.id);
  const jumlah = mode === 'duel' ? 2 : mode === 'tim' ? 4 : mode === 'ffa3' ? 3 : 4;
  let aktif = null;
  try { aktif = karakterAktif(); } catch { aktif = null; }
  const charPemain = karakterPemainId ? (roster.find(k => k.id === karakterPemainId) || null) : null;
  const kursi = [{
    id: 'kamu', nama: namaPemain, isBot: false,
    tim: mode === 'tim' ? 0 : null, gaya: null,
    karakterId: charPemain?.id || null, penjaga: false,
    avatar: charPemain?.avatar || null, aksen: charPemain?.aksen || null,
  }];
  const dipakai = new Set(charPemain ? [charPemain.id] : []);
  // Antrian lawan: pilihan eksplisit (urutan layar), valid & belum dipakai.
  const antrianEksplisit = Array.isArray(lawanIds)
    ? lawanIds.map(id => roster.find(k => k.id === id)).filter(Boolean)
    : null;
  let penjagaIdx = 0;
  for (let i = 1; i < jumlah; i++) {
    const tim = mode === 'tim' ? (i % 2 === 1 ? 1 : 0) : null;
    let pilihan = null;
    if (antrianEksplisit?.length) {
      const berikut = antrianEksplisit.find(k => !dipakai.has(k.id));
      if (berikut) pilihan = berikut;
    }
    if (!pilihan) pilihan = roster.find(k => !dipakai.has(k.id) && (!aktif || k.id !== aktif.id) && k.id !== charPemain?.id)
      || roster.find(k => !dipakai.has(k.id) && k.id !== charPemain?.id);
    if (pilihan) {
      dipakai.add(pilihan.id);
      kursi.push({
        id: pilihan.id, nama: pilihan.nama || pilihan.id, isBot: true, tim,
        gaya: turunkanGayaMain(pilihan), karakterId: pilihan.id, penjaga: false,
        avatar: pilihan.avatar || null, aksen: pilihan.aksen || null,
      });
    } else {
      const pg = PENJAGA[penjagaIdx % PENJAGA.length]; penjagaIdx++;
      kursi.push({
        id: pg.id, nama: pg.nama, isBot: true, tim,
        gaya: { ...pg.gaya }, karakterId: pg.id, penjaga: true, avatar: null, aksen: null,
      });
    }
  }
  return kursi;
}

export function karakterLawanDariId(id) {
  return karakterById(id) || null;
}

/* Buat satu pertandingan penuh (dipakai layar arena). */
export function buatPertandinganArena(mode, opsi = {}) {
  const kursi = susunKursi(mode, opsi);
  const rng = buatRngSeed((Date.now() ^ (Math.random() * 1e9)) >>> 0);
  const modeMesin = mode === 'duel' ? 'duel' : mode === 'tim' ? 'tim' : 'ffa';
  const state = buatPermainan({
    mode: modeMesin,
    pemain: kursi.map(k => ({ id: k.id, nama: k.nama, isBot: k.isBot, tim: k.tim, gaya: k.gaya, karakterId: k.karakterId, penjaga: k.penjaga })),
    rng,
    targetSkor: opsi.targetSkor ?? 300,
    pakaiTantangan: true,
  });
  // Samakan gaya/mood dari kursi (buatPermainan menyalin gaya) — simpan referensi kursi di state untuk layar.
  state.kursiMeta = kursi;
  state.rng = rng;
  return state;
}

/* Satu langkah bot (untuk layar): mengambil keputusan, menerapkan, dan
   mengembalikan {events, chat: [], selesai} agar layar bisa menganimasi
   lalu memanggil lagi. Bila bukan giliran bot, kembalikan null. */
export function langkahBot(state, rng = state.rng) {
  if (!state || state.status === 'selesai') return null;
  const seatIdx = state.status === 'tantangan' ? state.menunggu.seatIdxKorban : state.giliran;
  const kursi = state.kursi[seatIdx];
  if (!kursi?.isBot) return null;

  const aksi = botPilihAksi(state, seatIdx, rng);
  const events = [];
  const chat = [];
  const dorongKomentar = evts => {
    for (const e of evts || []) {
      const k = komentarPeristiwa(state, e, rng);
      if (k?.respon) chat.push(k);
    }
  };

  if (aksi.aksi === 'tantang' || aksi.aksi === 'terima') {
    dorongKomentar(putuskanTantangan(state, seatIdx, aksi.aksi === 'tantang'));
  } else if (aksi.aksi === 'ambil') {
    dorongKomentar(ambilSatu(state, seatIdx));
    const baru = state.baruDiambil;
    const kartu = baru ? state.kursi[seatIdx].tangan.find(c => c.uid === baru.uid) : null;
    if (kartu && bolehMainkan(state, kartu)) {
      const col = aksi.warnaDipilih || warnaDominanTangan(state.kursi[seatIdx].tangan);
      const hasil = mainkanKartu(state, seatIdx, kartu.uid, { warnaDipilih: col });
      dorongKomentar(hasil);
      if (state.kursi[seatIdx].tangan.length === 1 && aksi.deklarasikan) deklarasikanUNO(state, seatIdx);
    } else {
      dorongKomentar(lewatkanGiliran(state, seatIdx));
    }
  } else if (aksi.aksi === 'main') {
    const kartu = state.kursi[seatIdx].tangan.find(c => c.uid === aksi.uid);
    if (kartu) {
      const hasil = mainkanKartu(state, seatIdx, kartu.uid, { warnaDipilih: aksi.warnaDipilih });
      dorongKomentar(hasil);
      if (state.kursi[seatIdx].tangan.length === 1 && aksi.deklarasikan) deklarasikanUNO(state, seatIdx);
    } else {
      dorongKomentar(lewatkanGiliran(state, seatIdx));
    }
  } else {
    return null;
  }
  return { events, chat, selesai: state.status === 'selesai' };
}

/* Aksi pemain manusia: validasi + terapkan. Mengembalikan {ok, alasan?, events, chat}. */
export function aksiPemain(state, aksi) {
  const gagal = alasan => ({ ok: false, alasan, events: [], chat: [] });
  if (!state || state.status === 'selesai') return gagal('selesai');
  const seatIdx = state.kursi.findIndex(k => !k.isBot);
  if (seatIdx < 0) return gagal('tidak-ada-pemain');
  if (aksi.jenis === 'tantang' || aksi.jenis === 'terima') {
    if (state.status !== 'tantangan' || state.menunggu.seatIdxKorban !== seatIdx) return gagal('bukan-giliran');
    const ev = putuskanTantangan(state, seatIdx, aksi.jenis === 'tantang');
    return { ok: true, events: ev, chat: [], selesai: state.status === 'selesai' };
  }
  if (state.giliran !== seatIdx || state.status !== 'main') return gagal('bukan-giliran');
  if (aksi.jenis === 'main') {
    const kartu = state.kursi[seatIdx].tangan.find(c => c.uid === aksi.uid);
    if (!kartu) return gagal('kartu-hilang');
    if (!bolehMainkan(state, kartu)) return gagal('kartu-tidak-cocok');
    if ((kartu.jenis === 'wild' || kartu.jenis === 'wild4')
      && !['merah', 'biru', 'hijau', 'kuning'].includes(aksi.warnaDipilih)) return gagal('pilih-warna');
    const ev = mainkanKartu(state, seatIdx, kartu.uid, { warnaDipilih: aksi.warnaDipilih });
    if (state.kursi[seatIdx].tangan.length === 1) {
      // Pemain manusia selalu diberi kesempatan deklarasi lewat tombol UNO; tidak otomatis.
      state.kursi[seatIdx].deklarasiUNO = false;
    }
    return { ok: true, events: ev, chat: [], selesai: state.status === 'selesai' };
  }
  if (aksi.jenis === 'deklarasi') {
    deklarasikanUNO(state, seatIdx);
    return { ok: true, events: [], chat: [], selesai: false };
  }
  if (aksi.jenis === 'ambil') {
    const ev = ambilSatu(state, seatIdx);
    return { ok: true, events: ev, chat: [], selesai: state.status === 'selesai' };
  }
  if (aksi.jenis === 'lewat') {
    const ev = lewatkanGiliran(state, seatIdx);
    return { ok: true, events: ev, chat: [], selesai: state.status === 'selesai' };
  }
  return gagal('aksi-tidak-dikenal');
}

/* Pemain mengirim pesan chat di arena: semua bot menilai (paling terpengaruh
   yang fokus/menangis berhak), respons dikumpulkan. Batas: hanya bot yang
   merespons secara verbal satu per pesan agar percakapan terasa wajar. */
export function chatPemain(state, teks, rng) {
  const pemainIdx = state.kursi.findIndex(k => !k.isBot);
  const balasan = [];
  if (pemainIdx < 0 || !String(teks || '').trim()) return { balasan };
  let terpilih = null;
  let skorTerpilih = -Infinity;
  state.kursi.forEach((k, i) => {
    if (i === pemainIdx || !k.isBot) return;
    const reaksi = bereaksiTerhadapChat(state, i, pemainIdx, teks, rng);
    if (!reaksi) return;
    const skor = Math.abs(reaksi.deltaKesal) + Math.abs(reaksi.deltaSenang) + (k.fokusSerang === pemainIdx ? 5 : 0);
    if (skor > skorTerpilih) { skorTerpilih = skor; terpilih = { seatIdx: i, reaksi }; }
  });
  if (terpilih) balasan.push({ seatIdx: terpilih.seatIdx, respon: terpilih.reaksi.respon, emoji: terpilih.reaksi.emoji });
  return { balasan };
}

export function finalkanCatatan(state) {
  if (!state || state.status !== 'selesai' || state._catatanTercatat) return;
  state._catatanTercatat = true;
  const pemainIdx = state.kursi.findIndex(k => !k.isBot);
  if (pemainIdx < 0) return;
  let menang;
  if (state.mode === 'tim') {
    const timMenang = state.juaraSeri?.tim ?? state.kursi[state.pemenang]?.tim;
    menang = state.kursi[pemainIdx].tim === timMenang;
  } else {
    menang = state.pemenang === pemainIdx;
  }
  state.kursi.forEach((k, i) => {
    const meta = state.kursiMeta?.[i];
    if (i === pemainIdx || !k.isBot || meta?.penjaga) return;
    catatHasil(k.karakterId || k.id, menang ? 'menang' : 'kalah');
  });
}

export { PENJAGA, KUNCI_ARENA, muatCatatanArena, suasanaPembuka, kartuLegal, KUNCI_ARENA as KUNCI };
