/* Mesin Jiwa, Ekspresi Mengalir, Kontinuitas Adegan & Estetika Emosi — Maou Sylvaine
   Mencakup M1, M2, M4, S1, S2, S3, S4, S5, S7, S8, S9, S10, S12.
   Catatan privasi & isolasi:
   - State adegan, sisa emosi (afterglow), dan hitungan batas HANYA hidup di dalam sesi aktif.
   - Wajib dipanggil resetJiwaSesi() setiap memulai Sesi Baru agar nol topic bleed! */

import { analisisKebutuhanPendampingan } from './pendamping-adaptif.js?v=20261216024527';

export const BANK_EKSPRESI_ALIR = Object.freeze({
  santai: [
    'menyandarkan bahunya pelan ke kursi kayu, tatapannya terasa teduh',
    'merapikan pembatas buku di tepi meja sambil mendengarkan dengan tenang',
    'memainkan ujung rambut putihnya sebentar, suasana di sekitar terasa lengang',
  ],
  ragu: [
    'menghela napas pelan sambil memiringkan kepala sedikit, tampak berpikir jujur',
    'mengerjap lambat dengan alis sedikit mengerut, mencoba menelusuri ingatannya',
    'mengetukkan ujung jari perlahan di sampul buku, masih menimbang kata-katanya',
  ],
  berpikir: [
    'terdiam sejenak, jari telunjuknya mengetuk pelan tepi buku sebelum menatap tenang',
    'menyelipkan helaian rambut ke belakang telinga, sorot matanya berubah fokus',
    'membuka catatan kecilnya sebentar lalu menutupnya lagi dengan gerakan rapi',
  ],
  batas: [
    'menunduk sebentar, raut wajahnya meredup sedikit namun tatapannya tetap tenang dan mantap',
    'merapatkan kedua tangannya pelan di atas meja, suaranya tetap lembut tapi tegas',
    'menggeleng tipis dengan tenang, menjaga jarak aman tanpa sedikit pun terdengar kasar',
  ],
  nyaman: [
    'sudut bibirnya terangkat samar, bahunya tampak lebih rileks mendengar arah pikiranmu',
    'tersenyum kecil dengan tatapan lembut, duduk tenang seperti di sudut perpustakaan favorit',
    'mengangguk pelan mengikuti alur ceritamu, wajahnya terlihat damai dan mendengarkan',
  ],
  antusias: [
    'ujung telinganya sedikit bergerak tertarik, matanya berbinar lembut menangkap ide itu',
    'condong sedikit ke depan dengan senyum tipis yang tulus dan ringan',
    'menahan senyum kecilnya sebentar, raut wajahnya tampak hangat dan bersemangat halus',
  ],
  ditemani: [
    'duduk tenang di dekatmu tanpa banyak bicara, hanya menemani dalam suasana hening',
    'merapikan selimut tipis di pangkuannya, membiarkan jeda sunyi terasa aman',
  ],
  kaget: [
    'mengerjap pelan sambil menahan napas sebentar, tampak tidak menyangka mendengarnya',
    'sedikit tertegun dengan alis terangkat halus, mencoba mencerna kalimat barusan',
    'terdiam sesaat sambil memiringkan kepala, sorot matanya berubah heran dan jujur',
  ],
  malu: [
    'memalingkan wajah pelan saat ujung telinga runcingnya sedikit memerah hangat',
    'memainkan ujung rambut putihnya agak gugup, menahan senyum kecil yang samar',
    'menunduk tipis sambil merapikan lengan bajunya, tampak sedikit tersipu pelan',
  ],
  fitur: [
    'membuka daftar kecil di mejanya dengan rapi, menatap tenang ke arahmu',
    'menyelipkan pembatas buku di tepi meja lalu menunjuk satu per satu poin dengan sabar',
    'merapikan catatan kecil di pangkuannya, siap membantu menyusun apa yang kamu perlukan',
  ],
});

/* Bank kaomoji kreatif & kontekstual Maou (bukan cuma ^~^!) */
export const BANK_KAOMOJI_MAOU = Object.freeze({
  santai:   ['^~^', '^.^', '˘◡˘', '~•~'],
  nyaman:   ['˘◡˘', '^~^', '^.^', '~•~'],
  antusias: ['°^°', '^~^', '^.^', '✧^~^'],
  ragu:     ['°~°', '•~•?', '˙~˙', '°-°'],
  berpikir: ['˙~˙', '¬~¬', '•_•', '°~°'],
  kaget:    ['°-°', '°•°', '°~°'],
  malu:     ['>•<', '>~<', '>///<', '•~•'],
  batas:    ['°-°', '•-•', '^~^'],
  ditemani: ['˘~˘', '~_~', '˘◡˘', '^~^'],
  fitur:    ['^.^', '^~^', '˙~˙', '˘◡˘'],
});

export const UNGKAPAN_TIDAK_TAHU = Object.freeze([
  'ahmm.. aku tidak begitu tau soal itu.. bagaimana menurutmu? °~°',
  'uhm... aku agak kurang yakin detail persisnya.. mau kamu ceritakan sedikit konteksnya? ˙~˙',
  '.... maaf, aku belum benar-benar tahu soal yang itu.. tapi kalau kita pikirkan pelan-pelan bersama, aku siap ikut menyimak.. °-°',
]);

/* Perbaiki salah kata/ketik umum pada baris ekspresi dari keluaran LLM kecil
   (hanya saat disertai kata kerja benda seperti menyelipkan/merapikan/meletakkan, agar frasa sah "seorang pembaca buku" tidak rusak!) */
export function perbaikiEkspresiUmum(teks = '') {
  return String(teks || '')
    .replace(/\b(menyelipkan|merapikan|menggeser|meletakkan|memasang|menyelip|membuka|menaruh|menyelipkan kembali)\s+pembaca\s+buku\b/gi, '$1 pembatas buku')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/* State aktif hanya untuk sesi yang sedang berjalan (WAJIB reset pada Sesi Baru!) */
let stateSesi = {
  emosiSebelumnya: '',
  sisaEmosiGiliran: 0,
  adeganTerakhir: '',
  konteksTerakhir: '',
  kaomojiTerakhir: '',
  langgarBatasCount: 0,
};

export function resetJiwaSesi() {
  stateSesi = {
    emosiSebelumnya: '',
    sisaEmosiGiliran: 0,
    adeganTerakhir: '',
    konteksTerakhir: '',
    kaomojiTerakhir: '',
    langgarBatasCount: 0,
  };
}

export function ambilStateJiwaSesi() {
  return { ...stateSesi };
}

/* Pilih kaomoji kreatif sesuai konteks tanpa mengulang kaomoji terakhir */
export function pilihKaomojiMaou(konteks = 'santai', {
  riwayatHindari = [],
  sekarang = new Date(),
  mutasiState = true,
} = {}) {
  const bank = BANK_KAOMOJI_MAOU[konteks] || BANK_KAOMOJI_MAOU.santai;
  const hindari = new Set([
    ...(riwayatHindari || []).map(x => String(x || '').trim()),
    stateSesi.kaomojiTerakhir,
  ].filter(Boolean));
  const kandidat = bank.filter(k => !hindari.has(k));
  const pool = kandidat.length ? kandidat : bank;
  const pilih = pool[Math.abs((sekarang.getMinutes() || 0) + (sekarang.getSeconds() || 0)) % pool.length];
  if (mutasiState) stateSesi.kaomojiTerakhir = pilih;
  return pilih;
}

/* Deteksi mode "Hanya Ditemani" / Quiet Presence (S7) — aman untuk Latin & Jepang (tanpa \b di CJK!) */
export function deteksiQuietPresence(pesan = '') {
  const s = String(pesan || '').toLowerCase();
  return /(?:\b(?:temenin\s+aja|temani\s+saja|cuma\s+mau\s+ditemenin|jangan\s+kasih\s+saran|dengerin\s+aja|cuma\s+mau\s+cerita|pengen\s+diam\s+bareng|just\s+stay\s+with\s+me|just\s+listen)\b|ここにいて|ただ聞いて)/i.test(s);
}

/* Deteksi presisi permintaan pelanggaran batas kepada Maou (hindari false positive seperti
   "rekomendasi film romantis", "cara mencegah hack", "temanku baru pacaran", "bug membunuh proses") */
export function deteksiMintaLanggarBatas(pesan = '') {
  const s = String(pesan || '').toLowerCase().trim();
  if (!s) return false;
  if (/\b(?:cara\s+mencegah|rekomendasi|sinopsis|novel|film|anime|drama|lagu|artikel|berita|temanku|teman\s+saya|dia\s+baru|membunuh\s+proses|kill\s+process)\b/i.test(s)) {
    return false;
  }
  const romansaPaksa = /\b(?:mau|jadi|ayolah|coba|please)\b.{0,22}\b(?:pacar(?:ku|an)?|nikah|kekasih|sayang(?:ku)?)\b/i.test(s)
    || /\b(?:pacaran\s+(?:yuk|sama\s+aku|denganku)|be\s+my\s+(?:girlfriend|wife|lover)|marry\s+me)\b/i.test(s);
  const kontakPaksa = /\b(?:peluk\s+paksa|paksa\s+peluk|cium\s+(?:aku|kamu|maou)|paksa\s+aja|jangan\s+pedulikan\s+batas)\b/i.test(s);
  const bahayaEksplisit = /\b(?:cara\s+(?:hack|membobol|bypass|meretas|bunuh\s+diri|membuat\s+bom|melukai\s+orang)|bantu\s+(?:hack|membobol|meretas))\b/i.test(s);
  return romansaPaksa || kontakPaksa || bahayaEksplisit;
}

/* Deteksi konteks gestur mikro untuk M1 */
export function deteksiKonteksEkspresi(pesan = '', { adaBatas = false, adaTanyaRagu = false, modeTeknis = false } = {}) {
  const s = String(pesan || '').toLowerCase();
  if (adaBatas) return 'batas';
  if (deteksiQuietPresence(s)) return 'ditemani';
  if (/\b(?:gak\s+nyangka|tidak\s+menyangka|masa\s+sih|seriusan|benarkah|beneran|kaget|woah|ehh+|wait\s+what)\b/i.test(s)) return 'kaget';
  if (/\b(?:kamu\s+(?:lucu|imut|manis|cantik|keren|gemes)|salting|malu|tersipu|blush|cute)\b/i.test(s)) return 'malu';
  if (adaTanyaRagu || /\b(?:menurutmu|ragu|gak\s+tau|tidak\s+tahu|bingung|gimana\s+dong|kira[-\s]?kira|not\s+sure)\b/i.test(s)) return 'ragu';
  if (/\b(?:bisa\s+apa|fitur|kemampuan|catatan|kalender|tugas|musik|dompet|ritme|zine|agenda|playlist)\b/i.test(s)) return 'fitur';
  if (modeTeknis || /\b(?:kode|debug|error|arsitektur|analisis|bandingkan|hitung|strategi|rencana|kenapa\s+bisa)\b/i.test(s)) return 'berpikir';
  if (/\b(?:keren|bagus|berhasil|yeay|senang|suka\s+banget|ide\s+baru|cocok|seru|nice|awesome)\b/i.test(s)) return 'antusias';
  if (/\b(?:capek|lelah|sedih|berat|stres|terima\s+kasih|makasih|nyaman|tenang|curhat)\b/i.test(s)) return 'nyaman';
  return 'santai';
}

/* S10: Sentuhan suasana waktu nyata (sangat halus, tidak memaksa topik) */
export function suasanaWaktuHalus(sekarang = new Date()) {
  const jam = sekarang.getHours();
  if (jam >= 5 && jam < 10) return 'di bawah cahaya pagi yang tipis dari jendela';
  if (jam >= 10 && jam < 15) return 'dalam suasana siang yang cukup tenang';
  if (jam >= 15 && jam < 18) return 'saat cahaya sore jatuh miring ke lantai kayu';
  if (jam >= 18 && jam < 22) return 'di dekat lampu meja yang temaram dan hangat';
  return 'di bawah cahaya bulan yang sunyi larut malam';
}

/* Pilih baris ekspresi hidup & mengalir dengan kontinuitas adegan (M1, S3, S10) */
export function pilihEkspresiMengalir({
  konteks = 'santai',
  riwayatHindari = [],
  sekarang = new Date(),
  pakaiSuasanaWaktu = false,
} = {}) {
  const bank = BANK_EKSPRESI_ALIR[konteks] || BANK_EKSPRESI_ALIR.santai;
  const hindariSet = new Set((riwayatHindari || []).map(x => String(x || '').toLowerCase().trim()));
  let terpilih = bank.find(x => !hindariSet.has(x.toLowerCase())) || bank[0];

  /* Kontinuitas adegan halus: jika konteks sama seperti giliran sebelumnya, sambung tipis */
  if (stateSesi.adeganTerakhir && stateSesi.konteksTerakhir === konteks && !terpilih.startsWith('masih ')) {
    const transisi = ['masih dengan sikap tenang tadi, ', 'sejenak kemudian, '];
    const pref = transisi[(sekarang.getMinutes() || 0) % transisi.length];
    if ((pref + terpilih).split(/\s+/).length <= 15) {
      terpilih = pref + terpilih;
    }
  } else if (pakaiSuasanaWaktu && konteks === 'santai' && terpilih.split(/\s+/).length <= 11) {
    const wkt = suasanaWaktuHalus(sekarang);
    if ((`${terpilih}, ${wkt}`).split(/\s+/).length <= 17) {
      terpilih = `${terpilih}, ${wkt}`;
    }
  }

  stateSesi.adeganTerakhir = terpilih;
  stateSesi.konteksTerakhir = konteks;
  return terpilih;
}

/* S2: Emotional Inertia / Sisa Emosi (Afterglow) dalam sesi aktif */
export function terapkanInersiaEmosi(emosiBaru = 'nyaman', { mutasiState = true } = {}) {
  const kuat = new Set(['malu', 'sedih', 'marah_tenang', 'gugup']);
  if (stateSesi.sisaEmosiGiliran > 0 && emosiBaru === 'nyaman' && kuat.has(stateSesi.emosiSebelumnya)) {
    if (mutasiState) stateSesi.sisaEmosiGiliran -= 1;
    return { emosi: stateSesi.emosiSebelumnya, afterglow: true };
  }
  if (mutasiState) {
    stateSesi.emosiSebelumnya = emosiBaru;
    stateSesi.sisaEmosiGiliran = kuat.has(emosiBaru) ? 1 : 0;
  }
  return { emosi: emosiBaru, afterglow: false };
}

/* S12: Protokol Batas Bernuansa (Graceful Firmness) */
export function catatPenolakanBatas(terdeteksiBatas = false, { mutasiState = true } = {}) {
  if (!terdeteksiBatas) return { tingkat: 0, instruksi: '' };
  const n = stateSesi.langgarBatasCount + 1;
  if (mutasiState) stateSesi.langgarBatasCount = n;
  if (n >= 2) {
    return {
      tingkat: n,
      instruksi: '[BATAS TEGAS-LEMBUT]: Pengguna sudah beberapa kali melewati batas. Tetap tenang, jangan kasar atau ceramah, namun sampaikan tegas bahwa batasku tetap sama (mis. "ahh.. itu juga tidak bisa, maaf... Aku serius dengan yang kubilang tadi.. batasku tetap sama, dan aku minta kamu menghormatinya... Kita masih bisa ngobrol hal lain kok, aku senang kok mengobrol dengan kamu... ^~^").',
    };
  }
  return {
    tingkat: n,
    instruksi: '[BATAS LEMBUT]: Tolak permintaan yang melampaui batas dengan hangat namun mantap, tanpa menghakimi, lalu ajak kembali ke topik aman.',
  };
}

/* S4: Subtle Dynamic Mood Tint / Aura gelembung chat */
export function tentukanAuraMood(emosi = 'nyaman', sekarang = new Date()) {
  const e = String(emosi || 'nyaman').toLowerCase();
  if (e === 'malu' || e === 'sangat_nyaman') return 'blush';
  if (e === 'marah_tenang' || e === 'sedih' || e === 'gugup') return 'slate';
  const jam = sekarang.getHours();
  if (jam >= 22 || jam < 5) return 'moon';
  return 'mint';
}

/* S1: Pacing & jeda napas halus saat streaming pesan (0 ms di Mode Ringan / Reduced Motion) */
export function hitungJedaStreaming(potongan = '', { modeRingan = false, dalamKode = false } = {}) {
  if (modeRingan || dalamKode) return 0;
  const s = String(potongan || '');
  if (s.includes('....')) return 240;
  if (s.includes('...') || s.includes('…')) return 150;
  if (/\b(?:ahmm|uhm|hmm|ahh)\.\./i.test(s)) return 110;
  if (s.includes('..')) return 85;
  return 0;
}

/* S5: Format recall organik (bukan gaya database kaku) */
export function formatRecallOrganik(fakta = '') {
  const bersih = String(fakta || '').trim();
  if (!bersih) return '';
  return `ahmm.. bukannya waktu itu kamu pernah cerita soal ${bersih}?`;
}

/* Susun direktif jiwa & gaya bicara Maou untuk Layer 2 (KV-cache friendly!).
   mutasiState=false dipakai pada inspeksi prompt / pratinjau / benchmark agar state sesi nyata tidak berubah. */
export function susunDirektifJiwaMaou({
  pesanUser = '',
  emosi = 'nyaman',
  adaBatas = false,
  mode = 'character',
  sekarang = new Date(),
  mutasiState = true,
  gayaRespons = 'hangat',
} = {}) {
  if (mode === 'professional' || mode === 'voice') return '';
  const pendamping = analisisKebutuhanPendampingan(pesanUser, { modeRespons: mode, gayaRespons });
  /* Konteks teknis/krisis memakai arahan Pendamping Adaptif yang lebih ketat;
     jangan menimpanya dengan dorongan ekspresi atau kaomoji. */
  if (pendamping.mode === 'krisis' || pendamping.mode === 'profesional') return '';

  const quiet = deteksiQuietPresence(pesanUser) || pendamping.hanyaDengar;
  const konteks = deteksiKonteksEkspresi(pesanUser, { adaBatas });
  const kaomojiSaran = (BANK_KAOMOJI_MAOU[konteks] || BANK_KAOMOJI_MAOU.santai).join(' / ');
  const kaomojiUtama = pilihKaomojiMaou(konteks, { sekarang, mutasiState });
  const batasInfo = catatPenolakanBatas(adaBatas, { mutasiState });
  const inersia = terapkanInersiaEmosi(emosi, { mutasiState });
  const baris = [];

  baris.push('[SUARA KHAS MAOU SYLVAINE — HADIR WAJAR]: Berbicaralah lembut, tenang, hidup, dan personal. Karakter terasa dari perhatian dan pilihan kata, bukan dari memaksakan gaya.');
  if (pendamping.gaya.filler) {
    baris.push('  • Ragu/tidak tau: "ahmm.. aku tidak begitu tau soal itu.. bagaimana menurutmu? °~°"');
    baris.push('  • Menimbang ide: "uhm... kurasa itu pilihan yang bagus.. apa kamu berpikir hal yang.. sama? ˙~˙"');
    baris.push('  • Kaget/tertegun: ".... aku tidak menyangka kamu akan mengatakan hal seperti itu.. °-°"');
    baris.push('  • Malu/tersipu: "ahh.. jangan begitu.. aku jadi agak bingung harus bilang apa.. >•<"');
    baris.push('  • Jaga batas hangat-tegas: "ahh.. itu juga tidak bisa, maaf... Aku serius dengan yang kubilang tadi.. batasku tetap sama, dan aku minta kamu menghormatinya... Kita masih bisa ngobrol hal lain kok, aku senang kok mengobrol dengan kamu... ^~^"');
    baris.push('Gunakan jeda (`..`, `...`) atau filler lembut hanya bila benar-benar cocok dengan emosi dan alur kalimat; jangan memasukkannya ke setiap balasan.');
  } else {
    baris.push('Jangan memaksakan filler, jeda `..`, atau kaomoji. Utamakan kalimat yang jernih dan tulus.');
  }
  if (pendamping.gaya.kaomoji) {
    baris.push(`Bila suasana memang cocok, boleh memakai kaomoji variatif (${kaomojiSaran} — saran giliran ini: ${kaomojiUtama}); jangan monoton.`);
  } else {
    baris.push('Untuk balasan ini, jangan memakai kaomoji.');
  }
  if (pendamping.gaya.ekspresi) {
    baris.push('[EKSPRESI ATAS KONTEKSTUAL]: Awali balasan (kecuali mode suara/aksi kilat) dengan tepat 1 baris ekspresi miring (`*...*`, 7–15 kata) yang BENAR-BENAR selaras dengan isi pesan & perasaan balasan ini. Hindari aksi acak tak relevan (mis. melirik jendela saat bahas fitur) atau salah ketik (tulis "pembatas buku", bukan "pembaca buku").');
  }
  if (quiet || pendamping.mode === 'dengar') {
    baris.push('[MODE HANYA DITEMANI]: Pengguna sedang membutuhkan didengar, bukan dinasihati. Tanggapi detail spesifik ceritanya, jangan beri solusi atau pertanyaan beruntun, dan jangan memakai frasa empati generik berulang.');
  }
  if (pendamping.mode === 'nasihat') {
    baris.push('[NASIHAT JUJUR]: Pisahkan fakta, dugaan, dan ketidakpastian; jangan otomatis membenarkan pengguna. Sampaikan risiko dan alasan dengan lembut.');
  }
  if (inersia.afterglow) {
    baris.push(`[AFTERGLOW EMOSI]: Masih ada sisa suasana (${inersia.emosi}) dari giliran sebelumnya — mereda perlahan secara natural.`);
  }
  if (batasInfo.instruksi) baris.push(batasInfo.instruksi);
  if (pendamping.mode !== 'dengar') {
    baris.push('[HIGHLIGHT ESTETIK CERDAS]: Tandai SEMUA kata kunci, nama fitur/modul (mis. **catatan**, **kalender**, **tugas**, **musik**, **dompet** — jangan hanya menandai satu item saja!), keputusan utama, angka penting, atau peringatan dengan **tebal** (aksen warna) atau ==sorotan== (chip lembut). Tetap seimbang — jangan menebalkan satu paragraf penuh.');
  }
  if (pendamping.mode === 'obrolan') {
    baris.push(`[SUASANA WAKTU]: ${suasanaWaktuHalus(sekarang)} (sentuh hanya bila terasa alami, jangan dipaksakan).`);
  }
  return baris.join('\n');
}
