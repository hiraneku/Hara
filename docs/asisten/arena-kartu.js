/* Persona Arena — mesin kartu (UNO-like) murni, tanpa DOM/penyimpanan.
   Aturan resmi lengkap: deck 108, cocok warna/angka/simbol, Skip/Reverse/+2,
   Wild & Wild +4 dengan Challenge (tantang bluff), deklarasi UNO dengan
   penalti, kartu terakhir +2/+4, skor ronde. Mode: duel 1v1, tim 2v2,
   free-for-all 3/4 pemain. Semua fungsi bermutasi pada state dan
   mengembalikan daftar kejadian (events) untuk lapisan UI/chat/reaksi —
   mesin tidak pernah memutuskan dialog, hanya kebenaran permainan. */

export const WARNA_ARENA = Object.freeze([
  Object.freeze({ id: 'merah', simbol: '●', label: 'Merah' }),
  Object.freeze({ id: 'biru', simbol: '▲', label: 'Biru' }),
  Object.freeze({ id: 'hijau', simbol: '■', label: 'Hijau' }),
  Object.freeze({ id: 'kuning', simbol: '◆', label: 'Kuning' }),
]);
const ID_WARNA = WARNA_ARENA.map(w => w.id);

export function buatRngSeed(seed = 123456789) {
  let t = (Number(seed) || 1) >>> 0;
  return function rng() {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

let nomorUid = 0;
function kartu(warna, jenis, nilai = null) {
  nomorUid += 1;
  return { uid: `k${nomorUid}`, warna, jenis, nilai };
}

export function buatDeck(rng = Math.random) {
  const deck = [];
  for (const w of ID_WARNA) {
    deck.push(kartu(w, 'angka', 0));
    for (let n = 1; n <= 9; n++) { deck.push(kartu(w, 'angka', n)); deck.push(kartu(w, 'angka', n)); }
    deck.push(kartu(w, 'skip')); deck.push(kartu(w, 'skip'));
    deck.push(kartu(w, 'reverse')); deck.push(kartu(w, 'reverse'));
    deck.push(kartu(w, 'draw2')); deck.push(kartu(w, 'draw2'));
  }
  for (let i = 0; i < 4; i++) deck.push(kartu(null, 'wild'));
  for (let i = 0; i < 4; i++) deck.push(kartu(null, 'wild4'));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function skorKartu(card) {
  if (!card) return 0;
  if (card.jenis === 'wild' || card.jenis === 'wild4') return 50;
  if (card.jenis === 'angka') return Number(card.nilai) || 0;
  return 20;
}

function hashId(teks) {
  let h = 2166136261;
  const s = String(teks || 'karakter');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 1000) / 1000;
}

/* Gaya main diturunkan dari data karakter: dimensi persona bila ada,
   kata kunci sifat pada teks peran/bicara, sisanya benih stabil dari id
   (karakter yang sama selalu bermain dengan gaya yang sama). Maou
   (flagship) menerima profil tangan sesuai kanon platonisnya. */
export function turunkanGayaMain(karakter = {}) {
  if (karakter.id === 'maou-sylvaine') {
    return { agresi: 38, cerdik: 72, licik: 30, sabar: 82, ceroboh: 18 };
  }
  const dim = karakter.dimensi || {};
  const benih = hashId(karakter.id || karakter.nama || 'bot');
  const basis = 34 + benih * 32;
  const teks = `${karakter.tagline || ''} ${karakter.peran || ''} ${karakter.gayaBicara?.polaKalimat || ''} ${karakter.relasi?.moodDefault || ''}`.toLowerCase();
  const kunci = (daftar, menambah, mengurangi) => daftar.some(k => teks.includes(k)) ? menambah : mengurangi;
  let agresi = basis + (Number(dim.proaktif) || 50) / 5 - 10;
  agresi += kunci(['agresif', 'berani', 'tegas', 'kompetitif', 'petarung'], 14, -4);
  agresi += kunci(['lembut', 'tenang', 'penyayang', 'pemalu', 'tertutup'], -12, 2);
  let licik = basis;
  licik += kunci(['licik', 'cerdik manipulatif', 'menggoda', 'provokatif', 'nakal', 'usil'], 16, -6);
  licik += kunci(['jujur', 'tulus', 'polos', 'apa adanya'], -14, 2);
  let sabar = basis + (Number(dim.santai) || 50) / 5;
  sabar += kunci(['sabar', 'tenang', 'teliti', 'hati-hati', 'observan'], 12, -6);
  sabar += kunci(['tidak sabar', 'impulsif', 'terburu', 'meledak'], -18, 2);
  let cerdik = basis + ((Number(dim.mendalam) || 50) + (Number(dim.empatik) || 50)) / 10 - 10;
  cerdik += kunci(['cerdas', 'analitis', 'strategis', 'pintar', 'menghitung'], 12, -4);
  let ceroboh = 70 - basis;
  ceroboh += kunci(['pelupa', 'ceroboh', 'kacau', 'lucu', 'konol', 'teledor'], 16, -6);
  ceroboh += kunci(['teliti', 'terorganisir', 'disiplin', 'presisi'], -14, 2);
  const clamp = v => Math.max(5, Math.min(95, Math.round(v)));
  return { agresi: clamp(agresi), cerdik: clamp(cerdik), licik: clamp(licik), sabar: clamp(sabar), ceroboh: clamp(ceroboh) };
}

export function buatPermainan({ mode = 'ffa', pemain = [], rng = Math.random, targetSkor = 300, pakaiTantangan = true, mulaiSkor = null } = {}) {
  if (!Array.isArray(pemain) || pemain.length < 2 || pemain.length > 4) {
    throw new Error('Persona Arena butuh 2–4 pemain.');
  }
  if (mode === 'duel' && pemain.length !== 2) throw new Error('Mode duel tepat 2 pemain.');
  if (mode === 'tim' && pemain.length !== 4) throw new Error('Mode tim tepat 4 pemain (2v2).');
  const deck = buatDeck(rng);
  const buang = [];
  const kursi = pemain.map((p, i) => ({
    idx: i,
    id: p.id || `p${i}`,
    nama: p.nama || `Pemain ${i + 1}`,
    karakterId: p.karakterId || p.id || `p${i}`,
    tim: mode === 'tim' ? (p.tim ?? (i % 2)) : 0,
    isBot: !!p.isBot,
    gaya: p.gaya || turunkanGayaMain(p.karakter || {}),
    tangan: [],
    deklarasiUNO: true,
    mood: 'netral',
    kesal: 0,
    senang: 0,
    bluffTerbukti: 0,
    tantanganBerhasil: 0,
    fokusSerang: null,
  }));
  for (let n = 0; n < 7; n++) for (const k of kursi) k.tangan.push(deck.pop());
  // Kartu awal tumpukan: cari kartu angka sebagai pembuka yang adil.
  let pembuka = deck.pop();
  while (pembuka && pembuka.jenis !== 'angka') { buang.push(pembuka); pembuka = deck.pop(); }
  buang.push(pembuka);
  const state = {
    mode, kursi, deck, buang,
    arah: 1,
    giliran: 0,
    status: 'main',
    menunggu: null,
    baruDiambil: null,
    warnaAktif: pembuka.warna,
    targetSkor,
    pakaiTantangan: !!pakaiTantangan,
    skorKursi: kursi.map((_, i) => mulaiSkor?.[i] || 0),
    skorTim: mode === 'tim' ? [0, 0] : null,
    pemenang: null,
    juaraSeri: null,
    rondeKe: 1,
    daurDeck: 0,
    rng,
  };
  return state;
}

export function kartuTeratas(state) {
  return state.buang[state.buang.length - 1] || null;
}

export function bolehMainkan(state, card) {
  if (!card) return false;
  if (card.jenis === 'wild' || card.jenis === 'wild4') return true;
  const top = kartuTeratas(state);
  if (!top) return true;
  if (card.warna === state.warnaAktif) return true;
  if (card.jenis === 'angka' && top.jenis === 'angka' && card.nilai === top.nilai) return true;
  if (card.jenis === top.jenis && card.jenis !== 'angka') return true;
  return false;
}

export function kartuLegal(state, seatIdx) {
  const k = state.kursi[seatIdx];
  return k ? k.tangan.filter(c => bolehMainkan(state, c)) : [];
}

function ambilDariDeck(state, jumlah) {
  const hasil = [];
  for (let i = 0; i < jumlah; i++) {
    if (!state.deck.length) {
      if (state.buang.length <= 1) break;
      const atas = state.buang.pop();
      const sisa = state.buang.splice(0);
      for (let j = sisa.length - 1; j > 0; j--) {
        const m = Math.floor(state.rng() * (j + 1));
        [sisa[j], sisa[m]] = [sisa[m], sisa[j]];
      }
      state.deck = sisa;
      state.buang = [atas];
      state.daurDeck = (state.daurDeck || 0) + 1;
    }
    const c = state.deck.pop();
    if (c) hasil.push(c);
  }
  return hasil;
}

/* Jendela deklarasi UNO: dari saat kartu tersisa satu sampai AWAL
   giliran berikutnya pemiliknya. Penalti hanya diterapkan ketika
   giliran itu tiba dan ia belum mendeklarasikan — memberi bot dan
   pemain manusia kesempatan nyata untuk menekan deklarasi. */
function periksaPenaltiUNO(state, events, seatIdx) {
  const k = state.kursi[seatIdx];
  if (k && k.tangan.length === 1 && !k.deklarasiUNO && state.abaikanPenaltiSeat !== seatIdx) {
    const kena = ambilDariDeck(state, 2);
    k.tangan.push(...kena);
    k.deklarasiUNO = true;
    events.push({ jenis: 'penalti-uno', seatIdx, jumlah: kena.length });
  }
}

function majukanGiliran(state, events, langkah = 1) {
  const sebelum = state.giliran;
  const n = state.kursi.length;
  state.giliran = ((sebelum + state.arah * langkah) % n + n) % n;
  state.baruDiambil = null;
  periksaPenaltiUNO(state, events, state.giliran);
  events.push({ jenis: 'giliran', seatIdx: state.giliran });
}

export function deklarasikanUNO(state, seatIdx) {
  const k = state.kursi[seatIdx];
  if (!k) return [{ jenis: 'tidak-sah', alasan: 'kursi-tidak-ada' }];
  k.deklarasiUNO = true;
  return [{ jenis: 'deklarasi-uno', seatIdx }];
}

function selesaikanRonde(state, events, pemenangIdx) {
  const mode = state.mode;
  let poin = 0;
  let juara = null;
  if (mode === 'tim') {
    const timMenang = state.kursi[pemenangIdx].tim;
    poin = state.kursi.filter(k => k.tim !== timMenang).reduce((s, k) => s + k.tangan.reduce((a, c) => a + skorKartu(c), 0), 0);
    state.skorTim[timMenang] += poin;
    juara = { tim: timMenang };
    if (state.skorTim[timMenang] >= state.targetSkor) state.juaraSeri = juara;
  } else {
    poin = state.kursi.filter(k => k.idx !== pemenangIdx).reduce((s, k) => s + k.tangan.reduce((a, c) => a + skorKartu(c), 0), 0);
    state.skorKursi[pemenangIdx] += poin;
    juara = { seatIdx: pemenangIdx };
    if (state.skorKursi[pemenangIdx] >= state.targetSkor) state.juaraSeri = juara;
  }
  state.status = 'selesai';
  state.pemenang = pemenangIdx;
  state.poinRondeTerakhir = poin;
  events.push({ jenis: 'ronde-selesai', seatIdx: pemenangIdx, poin, juara });
}

const BATAS_DAUR_DECK = 5;

/* Pengaman rumah: bila deck sudah didaur ulang terlalu banyak, ronde
   ditutup oleh kursi dengan kartu paling sedikit (seri: skor tangan
   terendah) supaya pertandingan tidak berputar tanpa akhir. */
function periksaBatasDaur(state, events) {
  if (state.status !== 'main' || (state.daurDeck || 0) < BATAS_DAUR_DECK) return;
  let calon = 0;
  for (let i = 1; i < state.kursi.length; i++) {
    const kini = state.kursi[i];
    const terpilih = state.kursi[calon];
    const skorKini = kini.tangan.reduce((a, c) => a + skorKartu(c), 0);
    const skorTerpilih = terpilih.tangan.reduce((a, c) => a + skorKartu(c), 0);
    if (kini.tangan.length < terpilih.tangan.length
      || (kini.tangan.length === terpilih.tangan.length && skorKini < skorTerpilih)) calon = i;
  }
  events.push({ jenis: 'batas-daur', seatIdx: calon });
  selesaikanRonde(state, events, calon);
}

export function mainkanKartu(state, seatIdx, uid, { warnaDipilih = null } = {}) {
  const events = [];
  if (state.status !== 'main') return [{ jenis: 'tidak-sah', alasan: 'status-bukan-main' }];
  if (state.giliran !== seatIdx) return [{ jenis: 'tidak-sah', alasan: 'bukan-giliran' }];
  const pemain = state.kursi[seatIdx];
  const pos = pemain.tangan.findIndex(c => c.uid === uid);
  if (pos < 0) return [{ jenis: 'tidak-sah', alasan: 'kartu-tidak-di-tangan' }];
  const card = pemain.tangan[pos];
  if (!bolehMainkan(state, card)) return [{ jenis: 'tidak-sah', alasan: 'kartu-tidak-cocok' }];

  const warnaSebelum = state.warnaAktif;
  const topSebelum = kartuTeratas(state);
  pemain.tangan.splice(pos, 1);
  state.buang.push(card);
  state.baruDiambil = null;
  events.push({ jenis: 'main', seatIdx, uid, kartuJenis: card.jenis, warna: card.warna, nilai: card.nilai });

  if (pemain.tangan.length === 1) {
    pemain.deklarasiUNO = false;
    state.abaikanPenaltiSeat = seatIdx;
  } else {
    pemain.deklarasiUNO = true;
    state.abaikanPenaltiSeat = null;
  }

  const habis = pemain.tangan.length === 0;

  if (card.jenis === 'wild' || card.jenis === 'wild4') {
    const w = ID_WARNA.includes(warnaDipilih) ? warnaDipilih : (pemain.tangan.find(c => c.warna)?.warna || 'merah');
    state.warnaAktif = w;
    events.push({ jenis: 'warna-dipilih', seatIdx, warna: w });
  } else {
    state.warnaAktif = card.warna;
  }

  if (habis) {
    if (card.jenis === 'draw2' || card.jenis === 'wild4') {
      const berikutnya = ((seatIdx + state.arah) % state.kursi.length + state.kursi.length) % state.kursi.length;
      const jumlah = card.jenis === 'draw2' ? 2 : 4;
      const kena = ambilDariDeck(state, jumlah);
      state.kursi[berikutnya].tangan.push(...kena);
      events.push({ jenis: 'ambil-paksa', seatIdx: berikutnya, jumlah: kena.length, karena: card.jenis });
    }
    selesaikanRonde(state, events, seatIdx);
    return events;
  }
  periksaBatasDaur(state, events);
  if (state.status === 'selesai') return events;

  switch (card.jenis) {
    case 'reverse': {
      state.arah = state.arah === 1 ? -1 : 1;
      events.push({ jenis: 'reverse', seatIdx, arahBaru: state.arah });
      majukanGiliran(state, events, state.kursi.length === 2 ? 2 : 1);
      break;
    }
    case 'skip': {
      const lompat = ((seatIdx + state.arah) % state.kursi.length + state.kursi.length) % state.kursi.length;
      events.push({ jenis: 'dilompati', seatIdx: lompat });
      majukanGiliran(state, events, 2);
      break;
    }
    case 'draw2': {
      majukanGiliran(state, events, 1);
      const korban = state.giliran;
      const kena = ambilDariDeck(state, 2);
      state.kursi[korban].tangan.push(...kena);
      events.push({ jenis: 'ambil-paksa', seatIdx: korban, jumlah: kena.length, karena: 'draw2' });
      majukanGiliran(state, events, 1);
      break;
    }
    case 'wild4': {
      if (state.pakaiTantangan) {
        const snapshotLegalWarna = pemain.tangan.some(c => c.warna === warnaSebelum);
        state.status = 'tantangan';
        state.menunggu = {
          seatIdxKorban: ((seatIdx + state.arah) % state.kursi.length + state.kursi.length) % state.kursi.length,
          seatIdxPelaku: seatIdx,
          snapshotLegalWarna,
          topSebelumJenis: topSebelum?.jenis || null,
        };
        events.push({ jenis: 'kesempatan-tantang', seatIdx: state.menunggu.seatIdxKorban, olehSeatIdx: seatIdx });
      } else {
        majukanGiliran(state, events, 1);
        const korban = state.giliran;
        const kena = ambilDariDeck(state, 4);
        state.kursi[korban].tangan.push(...kena);
        events.push({ jenis: 'ambil-paksa', seatIdx: korban, jumlah: kena.length, karena: 'wild4' });
        majukanGiliran(state, events, 1);
      }
      break;
    }
    default:
      majukanGiliran(state, events, 1);
  }
  periksaBatasDaur(state, events);
  return events;
}

/* Menyelesaikan Wild +4 yang menunggu tantangan. */
export function putuskanTantangan(state, seatIdxKorban, tantang) {
  const events = [];
  if (state.status !== 'tantangan' || !state.menunggu || state.menunggu.seatIdxKorban !== seatIdxKorban) {
    return [{ jenis: 'tidak-sah', alasan: 'tidak-ada-tantangan-menunggu' }];
  }
  const { seatIdxPelaku, snapshotLegalWarna } = state.menunggu;
  const korban = state.kursi[seatIdxKorban];
  const pelaku = state.kursi[seatIdxPelaku];
  state.status = 'main';
  state.menunggu = null;
  if (tantang && snapshotLegalWarna) {
    pelaku.bluffTerbukti += 1;
    const kena = ambilDariDeck(state, 4);
    pelaku.tangan.push(...kena);
    events.push({ jenis: 'tantangan-berhasil', seatIdx: seatIdxKorban, olehSeatIdx: seatIdxPelaku, pelakuAmbil: kena.length });
    state.giliran = seatIdxKorban;
    state.baruDiambil = null;
  } else if (tantang) {
    const kena = ambilDariDeck(state, 6);
    korban.tangan.push(...kena);
    events.push({ jenis: 'tantangan-gagal', seatIdx: seatIdxKorban, olehSeatIdx: seatIdxPelaku, korbanAmbil: kena.length });
    majukanGiliran(state, events, 1);
  } else {
    const kena = ambilDariDeck(state, 4);
    korban.tangan.push(...kena);
    events.push({ jenis: 'ambil-paksa', seatIdx: seatIdxKorban, jumlah: kena.length, karena: 'wild4' });
    majukanGiliran(state, events, 1);
  }
  return events;
}

export function ambilSatu(state, seatIdx) {
  const events = [];
  if (state.status !== 'main' || state.giliran !== seatIdx) return [{ jenis: 'tidak-sah', alasan: 'bukan-giliran' }];
  const kena = ambilDariDeck(state, 1);
  state.kursi[seatIdx].tangan.push(...kena);
  state.baruDiambil = kena[0] ? { seatIdx, uid: kena[0].uid } : null;
  events.push({ jenis: 'ambil', seatIdx, jumlah: kena.length, kartuBaru: kena[0]?.uid || null });
  return events;
}

export function lewatkanGiliran(state, seatIdx) {
  const events = [];
  if (state.status !== 'main' || state.giliran !== seatIdx) return [{ jenis: 'tidak-sah', alasan: 'bukan-giliran' }];
  majukanGiliran(state, events, 1);
  return events;
}

/* Warna dominan di tangan (untuk pilihan Wild bot). */
export function warnaDominanTangan(tangan) {
  const hit = {};
  for (const c of tangan) if (c.warna) hit[c.warna] = (hit[c.warna] || 0) + 1;
  let terbaik = 'merah';
  let maks = -1;
  for (const w of ID_WARNA) if ((hit[w] || 0) > maks) { maks = hit[w] || 0; terbaik = w; }
  return terbaik;
}

/* Keputusan bot untuk satu giliran. Mengembalikan aksi yang harus
   diterapkan pemanggil lewat mainkanKartu/ambilSatu/putuskanTantangan,
   plus keputusan deklarasi UNO bila sisa kartunya satu. */
export function botPilihAksi(state, seatIdx, rng = state.rng || Math.random) {
  const pemain = state.kursi[seatIdx];
  if (!pemain) return { aksi: 'ambil' };

  if (state.status === 'tantangan' && state.menunggu?.seatIdxKorban === seatIdx) {
    const pelaku = state.kursi[state.menunggu.seatIdxPelaku];
    const curiga = Math.min(0.9, Math.max(0.05,
      0.25 + (pemain.gaya.cerdik / 100) * 0.35 + (pelaku.bluffTerbukti * 0.12) + (pemain.gaya.licik / 100) * 0.15
      - (pelaku.gaya.sabar / 100) * 0.2));
    const tantang = rng() < curiga;
    return { aksi: tantang ? 'tantang' : 'terima' };
  }

  const legal = kartuLegal(state, seatIdx);
  if (!legal.length) return { aksi: 'ambil' };

  const kursiBerikut = state.kursi[(seatIdx + state.arah + state.kursi.length) % state.kursi.length];
  const lawanBerikutSatu = kursiBerikut && kursiBerikut.tangan.length === 1;
  const gaya = pemain.gaya;
  const skor = c => {
    let s = skorKartu(c) * 0.4;
    if (c.jenis === 'wild4') s += 30 + gaya.agresi * 0.5 + (lawanBerikutSatu ? 40 : 0);
    else if (c.jenis === 'wild') s += gaya.sabar > 65 && pemain.tangan.length <= 4 ? -5 : 18;
    else if (c.jenis === 'draw2') s += 14 + gaya.agresi * 0.4 + (lawanBerikutSatu ? 30 : 0);
    else if (c.jenis === 'skip' || c.jenis === 'reverse') s += 12 + (lawanBerikutSatu ? 22 : 0);
    else if (c.jenis === 'angka') s += c.nilai || 0;
    if (c.warna && c.warna === warnaDominanTangan(pemain.tangan)) s += gaya.sabar * 0.15;
    if (pemain.fokusSerang != null && pemain.fokusSerang === kursiBerikut.idx) s += gaya.agresi * 0.25;
    return s;
  };

  let pilihan = legal.slice().sort((a, b) => skor(b) - skor(a))[0];
  const peluangCeroboh = Math.min(0.25, gaya.ceroboh / 400);
  if (rng() < peluangCeroboh) pilihan = legal[Math.floor(rng() * legal.length)];

  const sisaSetelah = pemain.tangan.length - 1;
  let deklarasikan = true;
  if (sisaSetelah === 1) {
    let peluang = 0.9 + gaya.cerdik / 600 + gaya.sabar / 700 - gaya.ceroboh / 600;
    if (gaya.licik > 65 && gaya.agresi > 60) peluang -= 0.18;
    deklarasikan = rng() < Math.max(0.1, Math.min(0.98, peluang));
  }
  return {
    aksi: 'main',
    uid: pilihan.uid,
    warnaDipilih: (pilihan.jenis === 'wild' || pilihan.jenis === 'wild4') ? warnaDominanTangan(pemain.tangan.filter(c => c.uid !== pilihan.uid)) : null,
    deklarasikan,
  };
}
