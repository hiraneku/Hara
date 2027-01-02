/* Persona Arena — chat arena: pemahaman MAKSUD lintas parafrasa, penilaian
   bertahap per karakter, dan respons persona. Bukan pencocokan kata kunci
   satu kata → satu reaksi: kalimat berbeda dengan maksud sama ("payah",
   "cupu banget", "mainmu lemah total") bermuara ke maksud yang sama, lalu
   dinilai lewat kepribadian bot, mood saat ini, dan konteks permainan —
   kesal menumpuk perlahan dan baru mengubah strategi setelah melewati
   ambang, tidak meledak dari satu kalimat. Modul ini murni teks/state:
   efek gameplay dibatasi ketat (mood, fokus serangan, permintaan warna
   partner) dan tidak pernah mengubah aturan kartu. */

const WARNA_KATA = [
  { warna: 'merah', kata: ['merah', 'red', '赤', 'あか'] },
  { warna: 'biru', kata: ['biru', 'blue', '青', 'あお'] },
  { warna: 'hijau', kata: ['hijau', 'green', '緑', 'みどり'] },
  { warna: 'kuning', kata: ['kuning', 'yellow', '黄', 'きいろ'] },
];

function normalisasi(teks) {
  return ` ${String(teks || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u3040-\u9fff# ]+/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `;
}

function intensitasDari(teks, mentah) {
  let lvl = 1;
  const t = ` ${teks} `;
  if (/\b(banget|sekali|parah|total|habis|semua|amat|sangat|betul|beneran|really|so|very|totally|すごく|とても|めっちゃ)\b/.test(mentah) || /\b(banget|sekali|parah|total|really|very)\b/.test(t)) lvl = 2;
  const huruf = String(mentah || '').replace(/[^A-Za-z]/g, '');
  const besar = huruf && (huruf.split('').filter(c => c === c.toUpperCase()).length / huruf.length) > 0.75 && huruf.length >= 4;
  if (besar || /(!!|\.\.\.|👿|😠)/.test(String(mentah || ''))) lvl = 3;
  if (/\b(banget|parah|total)\b/.test(t) && besar) lvl = 3;
  return lvl;
}

const POLA = [
  {
    jenis: 'tuduh-bluff',
    pola: /\b(bluff|bluf|bohong|pembohong|palsu|ngibul|menipu|tipu|dusta|fake|lying|liar)\b|嘘|ブラフ|ごまか/,
  },
  {
    jenis: 'provokasi',
    pola: /\b(payah|cupu|lemah|bodoh|tolol|goblog|goblok|jelek|buruk|noob|loser|payah|nggak bisa|ga bisa|tidak bisa|weak|sucks?|suck|stupid|dumb|pathetic|loser)\b|下手|へた|弱い|よわい|価値|ざま/,
  },
  {
    jenis: 'ancaman',
    pola: /\b(awas|tunggu saja|tunggu dulu|ingat ya|balas dendam|ku balas|watch out|wait and see|you.ll pay)\b|待って|覚悟|やり返す/,
  },
  {
    jenis: 'minta-ampun',
    pola: /\b(ampun|kasihanilah|kasihan|belas kasihan|jangan aku|tolong jangan|please jangan|mercy|forgive|maafkan aku)\b|許して|ごめん|お願い.*やめて/,
  },
  {
    jenis: 'bujuk',
    pola: /\b(jangan ke aku|jangan serang aku|udah dong|jangan dulu|kasih kesempatan|beri aku giliran|main fair|egois|curang amat)\b|やめて|お願い|勘弁/,
  },
  {
    jenis: 'puji',
    pola: /\b(hebat|keren|pintar|bagus|jago|cantik|tampan|menawan|keren banget|nice|great|awesome|amazing|smart|beautiful|上手|すごい|素敵)\b/,
  },
  {
    jenis: 'janji-tim',
    pola: /\b(kerja sama|kerjasama|kita tim|sekarang kita|bersekutu|ally|partner|team up|aku bantu kamu|kubantu)\b|協力|味方|チーム/,
  },
  {
    jenis: 'tanya-kartu',
    pola: /\b(kartu(mu|nya)? apa|punya kartu|pegak apa|pegang apa|sisa kartumu|what cards|your cards|何を持って|手札)/,
  },
  {
    jenis: 'salam',
    pola: /^\s*(halo|hei|hai|hi|hello|hey|こんにちは|やあ|안녕)\b/,
  },
];

/* Kenali maksud kalimat: mengembalikan {jenis, warna?, intensitas}.
   Minta warna dideteksi lebih dulu karena membawa data (warna). */
export function kenaliMaksudArena(teks = '') {
  const mentah = String(teks || '');
  const t = normalisasi(mentah);
  const intensitas = intensitasDari(t, mentah);

  let warna = null;
  for (const entri of WARNA_KATA) {
    if (entri.kata.some(k => t.includes(` ${k} `) || t.includes(` ${k}`))) { warna = entri.warna; break; }
  }
  const mintaWarnaVerba = /\b(dong|nggak|gak|tidak|punya|mainkan|mainin|keluarkan|drop|play|give|need|butuh|minta|kasih|tolong)\b|ちょうだい|出して|ほしい|ください/.test(t);
  if (warna && mintaWarnaVerba) return { jenis: 'minta-warna', warna, intensitas };

  for (const entri of POLA) {
    if (entri.pola.test(t)) return { jenis: entri.jenis, intensitas };
  }
  if (warna) return { jenis: 'sebut-warna', warna, intensitas };
  return { jenis: 'netral', intensitas };
}

const TERIAK = {
  provokasi: [
    'Heh… "##" ya? Menarik. Aku catat itu.',
    'Kata-katamu tajam juga. Lanjut saja, aku menonton.',
    'Baru permulaan ini. Tunggu warna asliku keluar.',
    'Oho… kamu berani juga. Baiklah, giliranmu yang akan lebih sibuk.',
  ],
  puji: [
    'Terima kasih… jarang ada yang memperhatikan.',
    'Hm, terima kasih. Kamu juga tidak buruk.',
    'Pujianmu manis sekali. Awas, aku jadi semangat sekarang.',
  ],
  'minta-ampun': [
    '…Baiklah, kali ini saja.',
    'Terkesan juga aku dengan caramu memohon. Hmm, pikir dulu.',
    'Jangan pasang wajah begitu. Nanti kubantu… mungkin.',
  ],
  bujuk: [
    'Nanti dulu ya. Aku sedang tidak semudah itu dibujuk.',
    'Hmm… alasan yang masuk akal, tapi kartuku bicara lain.',
    'Bujukanmu didengar. Dipenuhi? Belum tentu.',
  ],
  'tuduh-bluff': [
    'Menuduh terang-terangan begitu? Berani sekali.',
    'Tuduhan tanpa bukti… menarik.',
    'Silakan tantang kalau berani. Aku tidak keberatan.',
  ],
  ancaman: [
    'Ancaman kosong? Coba buktikan di meja.',
    'Ooh, aku mencatat dendam itu dengan rapi.',
  ],
  'janji-tim': [
    'Kerja sama? Menarik… asal tidak menusuk dari belakang.',
    'Baik. Tapi aku melihatmu, ya.',
  ],
  'tanya-kartu': [
    'Tentu saja aku punya kartu. Banyak pula.',
    'Rahasia dapur, maaf. Tebak saja sendiri.',
  ],
  'minta-warna': [
    'Warna itu? Kita lihat saja nanti muncul atau tidak.',
    'Dicatat. Kalau ada, mungkin.',
  ],
  salam: [
    'Halo juga. Selamat duduk di mejaku.',
    'Hei. Permainan yang bagus dimulai dengan sapaan sopan.',
  ],
  netral: [
    'Hmm… maksudmu apa itu? Jelaskan sambil main.',
    'Aku menangkap sebagian maksudmu. Lanjut, aku mendengarkan.',
    'Begitu ya… lalu?',
  ],
};

function pilihDari(list, rng) {
  if (!list?.length) return '';
  return list[Math.floor((rng ? rng() : Math.random()) * list.length) % list.length];
}

function emojiDariMood(kesal, senang) {
  if (kesal >= 70) return 'marah';
  if (kesal >= 40) return 'sebal';
  if (senang >= 60) return 'senang';
  if (senang >= 25) return 'setuju';
  return 'pikir';
}

/* Nilai satu ucapan pemain terhadap bot: memperbarui kesal/senang/mood/
   fokus/permintaan warna bot (bertahap, dibatasi), mengingat ucapan itu,
   dan mengembalikan respons natural + emoji reaksi. */
export function bereaksiTerhadapChat(state, botIdx, pengirimIdx, teks = '', rng = Math.random) {
  const bot = state.kursi[botIdx];
  const pengirim = state.kursi[pengirimIdx];
  if (!bot || !pengirim) return null;
  const maksud = kenaliMaksudArena(teks);
  const gaya = bot.gaya;
  const dasar = [0, 8, 16, 26][Math.min(3, maksud.intensitas)] || 8;
  let dKesal = 0;
  let dSenang = 0;
  let emoji = emojiDariMood(bot.kesal || 0, bot.senang || 0);
  let jawabanKhusus = null;

  const sabarF = 0.45 + gaya.sabar / 130;
  switch (maksud.jenis) {
    case 'provokasi':
      dKesal = Math.round(dasar * (1 + (100 - gaya.sabar) / 140) * (pengirimIdx === bot.fokusSerang ? 1.3 : 1));
      emoji = (bot.kesal || 0) + dKesal >= 40 ? 'sebal' : 'sarkastik';
      break;
    case 'ancaman':
      dKesal = Math.round(dasar * (0.7 + gaya.agresi / 120));
      emoji = 'marah';
      break;
    case 'puji':
      dSenang = Math.round((5 + maksud.intensitas * 3) * (1.25 - gaya.licik / 220));
      emoji = gaya.licik > 65 ? 'licik' : 'senang';
      break;
    case 'minta-ampun':
      dKesal = -Math.round((8 + maksud.intensitas * 4) * (0.4 + gaya.sabar / 110));
      emoji = (bot.kesal || 0) + dKesal < 25 ? 'senang' : 'licik';
      break;
    case 'bujuk':
      dKesal = -Math.round(4 * sabarF * maksud.intensitas);
      emoji = 'pikir';
      break;
    case 'tuduh-bluff': {
      // Bot bersalah bila +4 terakhirnya memang bluff (mesin mencatat snapshot).
      const bluffBaru = state.terakhirWild4Guilty && state.terakhirWild4Guilty.seatIdx === botIdx;
      if (bluffBaru) { dSenang = 8; emoji = 'licik'; jawabanKhusus = 'Ketahuan? Hahaha. Permainan tanpa tipu itu membosankan.'; }
      else { dKesal = Math.round(7 * maksud.intensitas * (0.6 + gaya.licik / 160)); emoji = 'curiga'; }
      break;
    }
    case 'minta-warna':
      if (state.mode === 'tim' && pengirim.tim === bot.tim) {
        bot.mintaWarnaDari = { warna: maksud.warna, dariSeatIdx: pengirimIdx };
        dSenang = 4;
        emoji = 'setuju';
        jawabanKhusus = `Baik, warna ${maksud.warna} kucari untukmu.`;
      } else {
        emoji = 'pikir';
      }
      break;
    case 'janji-tim':
      if (state.mode === 'tim' && pengirim.tim === bot.tim) { dSenang = 8; dKesal = -6; emoji = 'setuju'; }
      else emoji = 'pikir';
      break;
    case 'tanya-kartu': {
      if (gaya.licik > 65 && rng() < 0.55) {
        jawabanKhusus = `Kartuku? Yang jelas bukan warna yang kamu harapkan.`;
        emoji = 'licik';
      } else {
        jawabanKhusus = `Sisa kartuku ${bot.tangan.length}. Isinya… rahasia meja.`;
        emoji = 'pikir';
      }
      break;
    }
    case 'salam':
      dSenang = 3;
      emoji = 'senang';
      break;
    default:
      emoji = 'pikir';
  }

  bot.kesal = Math.max(0, Math.min(100, (bot.kesal || 0) + dKesal));
  bot.senang = Math.max(0, Math.min(100, (bot.senang || 0) + dSenang));
  bot.mood = bot.kesal >= 70 ? 'marah' : bot.kesal >= 40 ? 'sebal' : bot.senang >= 60 ? 'gembira' : bot.senang >= 25 ? 'senang' : 'netral';
  if (pengirimIdx !== botIdx) {
    if (bot.kesal >= 60) bot.fokusSerang = pengirimIdx;
    else if (bot.kesal < 20 && bot.fokusSerang === pengirimIdx) bot.fokusSerang = null;
  }

  bot.ingatanChat = bot.ingatanChat || [];
  bot.ingatanChat.push({ dari: pengirim.nama, maksud: maksud.jenis, teks: String(teks).trim().slice(0, 90) });
  if (bot.ingatanChat.length > 12) bot.ingatanChat.splice(0, bot.ingatanChat.length - 12);

  const template = jawabanKhusus || pilihDari(TERIAK[maksud.jenis] || TERIAK.netral, rng);
  const respon = template.replace('##', String(teks).trim().slice(0, 40));
  return { klasifikasi: maksud, deltaKesal: dKesal, deltaSenang: dSenang, respon, emoji, mood: bot.mood };
}

/* Komentar bot atas kejadian permainan (dipicu engine events). */
export function komentarPeristiwa(state, event, rng = Math.random) {
  if (!event) return null;
  const nama = i => state.kursi[i]?.nama || 'seseorang';
  const baris = (seatIdx, respon, emoji) => ({ seatIdx, respon, emoji });
  switch (event.jenis) {
    case 'ambil-paksa': {
      const korban = state.kursi[event.seatIdx];
      if (!korban?.isBot) return baris(event.seatIdx, null, 'sebal');
      return baris(event.seatIdx,
        event.karena === 'wild4' ? 'Aduh… +4 lagi. Kamu memang tidak pernah baik hati.' : 'Hah… ditumpuk begini kartuku.',
        event.karena === 'wild4' ? 'marah' : 'kaget');
    }
    case 'reverse':
      return state.kursi[event.seatIdx]?.isBot
        ? baris(event.seatIdx, pickCtx(['Putar balik! Rasakan arahnya berubah.', 'Oho, arahnya kubalikkan untukmu.'], rng), 'licik') : null;
    case 'penalti-uno':
      return state.kursi[event.seatIdx]?.isBot
        ? baris(event.seatIdx, 'Ah… lupa bilang UNO. Sialan, ketahuan.', 'gugup') : null;
    case 'deklarasi-uno':
      return state.kursi[event.seatIdx]?.isBot
        ? baris(event.seatIdx, 'UNO! Satu kartu lagi!', 'percaya') : null;
    case 'kesempatan-tantang':
      return state.kursi[event.seatIdx]?.isBot
        ? baris(event.seatIdx, 'Giliranku menantang… berani tidak ya?', 'curiga') : null;
    case 'tantangan-berhasil':
      return baris(event.seatIdx, `Bluff-nya ketahuan! ${nama(event.olehSeatIdx)} ambil 4. Selamat, detektif.`, 'gembira');
    case 'tantangan-gagal':
      return baris(event.seatIdx, `Hah! Tantangan meleset. Ambil 6-mu.`, 'marah');
    case 'ronde-selesai': {
      const pemenang = state.kursi[event.seatIdx];
      if (pemenang?.isBot) return baris(event.seatIdx, `Ronde ini milikku. Lain kali lebih cepat ya.`, 'gembira');
      if (pemenang) return baris(event.seatIdx, null, 'sedih');
      return null;
    }
    default:
      return null;
  }
}

function pickCtx(list, rng) {
  return list[Math.floor((rng ? rng() : Math.random()) * list.length) % list.length];
}
