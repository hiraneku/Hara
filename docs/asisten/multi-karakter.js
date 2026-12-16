/**
 * Ruang Multi-Karakter — sutradara grup lokal.
 *
 * Bukan sekadar beberapa karakter menjawab bergiliran:
 * - nama dapat dipanggil dengan atau tanpa `@`;
 * - pembicara dipilih sesuai relevansi, mode, dan keadilan giliran;
 * - setiap karakter membaca transkrip grup yang sama, dengan identitas jelas;
 * - karakter boleh menanggapi rekan secara otomatis bila memang relevan;
 * - persona, memori, dan kompartemen masing-masing tetap dijaga pemanggilnya.
 *
 * Roleplay sengaja tidak termasuk fase ini.
 */

import { deteksiSinyalKrisis } from './pendamping-adaptif.js?v=20261216024527';

const KUNCI_MULTI = 'hara.v7.asisten.multiKarakter';
export const MIN_PESERTA_MULTI = 2;
export const MAKS_PESERTA_MULTI = 3;

export const MODE_GRUP_MULTI = Object.freeze({
  NGOBROL: 'ngobrol',
  MEJA_BUNDAR: 'meja-bundar',
  DEBAT: 'debat',
  TIM_AHLI: 'tim-ahli',
});

const MODE_VALID = new Set(Object.values(MODE_GRUP_MULTI));
const MAKS_BALASAN_PER_RONDE = 4;

function modeValid(mode) {
  return MODE_VALID.has(mode) ? mode : MODE_GRUP_MULTI.NGOBROL;
}

function bacaState() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KUNCI_MULTI) : null;
    const p = raw ? JSON.parse(raw) : null;
    if (p && typeof p === 'object') {
      return {
        aktif: !!p.aktif,
        peserta: Array.isArray(p.peserta) ? p.peserta.map(String).filter(Boolean).slice(0, MAKS_PESERTA_MULTI) : [],
        maksGiliran: p.maksGiliran === 1 || p.maksGiliran === 2 ? p.maksGiliran : 2,
        mode: modeValid(p.mode),
        tanggapanSilang: p.tanggapanSilang !== false,
        sesiId: typeof p.sesiId === 'string' ? p.sesiId : '',
      };
    }
  } catch {}
  return {
    aktif: false,
    peserta: [],
    maksGiliran: 2,
    mode: MODE_GRUP_MULTI.NGOBROL,
    tanggapanSilang: true,
    sesiId: '',
  };
}

function tulisState(st) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KUNCI_MULTI, JSON.stringify(st));
  } catch {}
}

export function idGrupUntukPeserta(peserta = [], kompartemen = 'ordinary') {
  const ids = [...new Set((peserta || []).map(String).filter(Boolean))].sort();
  return `grup-${kompartemen === 'owner' ? 'owner' : 'ordinary'}-${ids.join('--')}`;
}

export function ambilStateMultiKarakter(daftarKarakter = []) {
  const st = bacaState();
  const validIds = new Set((daftarKarakter || []).map(k => k.id));
  let peserta = validIds.size ? st.peserta.filter(id => validIds.has(id)) : [...st.peserta];
  if (peserta.length < MIN_PESERTA_MULTI && daftarKarakter.length >= MIN_PESERTA_MULTI) {
    for (const k of daftarKarakter) {
      if (!peserta.includes(k.id)) peserta.push(k.id);
      if (peserta.length >= MIN_PESERTA_MULTI) break;
    }
  }
  return {
    aktif: st.aktif && peserta.length >= MIN_PESERTA_MULTI,
    peserta: peserta.slice(0, MAKS_PESERTA_MULTI),
    maksGiliran: st.maksGiliran,
    mode: st.mode,
    tanggapanSilang: st.tanggapanSilang,
    sesiId: st.sesiId,
  };
}

export function simpanStateMultiKarakter(patch = {}, daftarKarakter = []) {
  const lama = ambilStateMultiKarakter(daftarKarakter);
  const validIds = new Set((daftarKarakter || []).map(k => k.id));
  let peserta = Array.isArray(patch.peserta)
    ? [...new Set(patch.peserta.map(String).filter(id => !validIds.size || validIds.has(id)))].slice(0, MAKS_PESERTA_MULTI)
    : lama.peserta;
  const aktif = typeof patch.aktif === 'boolean' ? (patch.aktif && peserta.length >= MIN_PESERTA_MULTI) : lama.aktif;
  const maksGiliran = patch.maksGiliran === 1 || patch.maksGiliran === 2 ? patch.maksGiliran : lama.maksGiliran;
  const pesertaBerubah = Array.isArray(patch.peserta)
    && idGrupUntukPeserta(peserta) !== idGrupUntukPeserta(lama.peserta);
  const sesiId = patch.sesiId !== undefined
    ? String(patch.sesiId || '')
    : (pesertaBerubah ? '' : lama.sesiId);
  const baru = {
    aktif,
    peserta,
    maksGiliran,
    mode: patch.mode !== undefined ? modeValid(patch.mode) : lama.mode,
    tanggapanSilang: typeof patch.tanggapanSilang === 'boolean' ? patch.tanggapanSilang : lama.tanggapanSilang,
    sesiId,
  };
  tulisState(baru);
  return baru;
}

function normTeks(teks = '') {
  return String(teks || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function indeksFrasa(haystack, frasa) {
  if (!haystack || !frasa) return -1;
  const h = ` ${haystack} `;
  const f = ` ${frasa} `;
  return h.indexOf(f);
}

/**
 * Temukan panggilan nama alami ("Maou, menurutmu...") maupun `@Nama`.
 * Nama depan hanya dipakai bila tidak ambigu di antara peserta.
 */
export function temukanPenyebutanNama(teks = '', pesertaKarakter = []) {
  const daftar = (pesertaKarakter || []).filter(Boolean);
  const norm = normTeks(teks);
  if (!norm || !daftar.length) return [];

  const jumlahNamaDepan = new Map();
  for (const k of daftar) {
    const depan = normTeks(k.nama).split(' ')[0];
    if (depan) jumlahNamaDepan.set(depan, (jumlahNamaDepan.get(depan) || 0) + 1);
  }

  const temuan = [];
  for (const k of daftar) {
    const penuh = normTeks(k.nama);
    const depan = penuh.split(' ')[0];
    const alias = [penuh];
    if (depan && depan !== penuh && (jumlahNamaDepan.get(depan) || 0) === 1) alias.push(depan);
    for (const a of alias) {
      const idx = indeksFrasa(norm, a);
      if (idx >= 0) temuan.push({ karakter: k, indeks: idx, panjang: a.length, alias: a });
    }
  }
  temuan.sort((a, b) => a.indeks - b.indeks || b.panjang - a.panjang);
  const hasil = [];
  const dilihat = new Set();
  for (const t of temuan) {
    if (dilihat.has(t.karakter.id)) continue;
    dilihat.add(t.karakter.id);
    hasil.push(t.karakter);
  }
  return hasil;
}

function riwayatAi(riwayat = []) {
  return (riwayat || []).filter(m => m && m.karakterId && (m.peran === 'assistant' || m.peran === 'asisten'));
}

function skorTopikKarakter(k, teks = '') {
  const t = normTeks(teks);
  if (!t) return 0;
  const d = k?.dimensi || {};
  const peran = normTeks(`${k?.peran || ''} ${k?.tagline || ''} ${k?.nama || ''}`);
  let skor = 0;

  const topik = [
    { re: /\b(?:belajar|materi|hafal|ujian|kuliah|paham|jelaskan|ringkas)\b/, peran: /belajar|tutor|mentor|guru|coach/, dimensi: Number(d.mendalam) >= 70 },
    { re: /\b(?:ide|desain|kreatif|gambar|cerita|visual|warna|foto|musik)\b/, peran: /kreatif|desain|visual|seni|ide/, dimensi: Number(d.humoris) >= 60 },
    { re: /\b(?:sedih|cemas|takut|capek|lelah|kesepian|kecewa|takut|butuh didengar|cerita)\b/, peran: /pendamping|empati|konsel|teman/, dimensi: Number(d.empatik) >= 70 },
    { re: /\b(?:kode|coding|data|analisis|debug|teknis|strategi|risiko|keputusan)\b/, peran: /analis|teknis|strategi|mentor|arsip/, dimensi: Number(d.empatik) <= 65 },
    { re: /\b(?:rencana|langkah|produktif|prioritas|target|jadwal)\b/, peran: /coach|mentor|produktif|rencana/, dimensi: Number(d.proaktif) >= 70 },
  ];
  for (const x of topik) {
    if (!x.re.test(t)) continue;
    if (x.peran.test(peran)) skor += 3;
    if (x.dimensi) skor += 1.4;
  }
  return skor;
}

/**
 * Pilih pembicara awal. Pesan biasa cukup 1–2 suara; panggilan eksplisit selalu dihormati.
 */
export function pilihPembicaraBerikutnya(teksUser = '', pesertaKarakter = [], riwayat = [], maksGiliran = 2, opsi = {}) {
  const daftar = (pesertaKarakter || []).filter(Boolean).slice(0, MAKS_PESERTA_MULTI);
  if (!daftar.length) return [];
  const teks = String(teksUser || '').trim();
  const mode = modeValid(opsi.mode || MODE_GRUP_MULTI.NGOBROL);

  const disebut = temukanPenyebutanNama(teks, daftar);
  if (disebut.length) return disebut.slice(0, MAKS_PESERTA_MULTI);

  const pesanAi = riwayatAi(riwayat);
  const terakhirId = pesanAi.length ? pesanAi[pesanAi.length - 1].karakterId : '';
  const hitungBicara = new Map();
  for (const m of pesanAi) hitungBicara.set(m.karakterId, (hitungBicara.get(m.karakterId) || 0) + 1);

  const jumlahRelevan = daftar.filter(k => skorTopikKarakter(k, teks) > 0).length;
  const adaSkorTopik = jumlahRelevan > 0;
  const urutanRotasi = [];
  const idxTerakhir = daftar.findIndex(k => k.id === terakhirId);
  const mulaiRotasi = idxTerakhir >= 0 ? idxTerakhir : -1;
  for (let i = 1; i <= daftar.length; i++) {
    urutanRotasi.push(daftar[(mulaiRotasi + i + daftar.length) % daftar.length]);
  }
  const urutan = adaSkorTopik
    ? [...daftar].sort((a, b) => {
      const sa = skorTopikKarakter(a, teks)
        + (a.id === terakhirId ? -0.35 : 0.2)
        - (hitungBicara.get(a.id) || 0) * 0.12;
      const sb = skorTopikKarakter(b, teks)
        + (b.id === terakhirId ? -0.35 : 0.2)
        - (hitungBicara.get(b.id) || 0) * 0.12;
      return sb - sa;
    })
    : urutanRotasi;

  const mintaGrup = /\b(?:diskusikan|menurut\s+kalian|pendapat\s+kalian|kalian\s+semua|semua\s+pendapat|saling\s+menanggapi|tanggapi\s+satu\s+sama\s+lain|debat(?:kan)?)\b/i.test(teks);
  let jumlah = 1;
  if (mode === MODE_GRUP_MULTI.MEJA_BUNDAR) jumlah = daftar.length;
  else if (mode === MODE_GRUP_MULTI.DEBAT || mode === MODE_GRUP_MULTI.TIM_AHLI) jumlah = Math.min(daftar.length, 2);
  else if (mintaGrup) jumlah = Math.min(daftar.length, Math.max(1, Math.min(2, maksGiliran)));
  else if (Number(maksGiliran) === 2 && jumlahRelevan >= 2) jumlah = Math.min(daftar.length, 2);

  return urutan.slice(0, Math.max(1, jumlah));
}

function lensaKhasKarakter(k) {
  const d = k?.dimensi || {};
  const lensa = [];
  if (Number(d.empatik) >= 70) lensa.push('tangkap sisi manusia dan perasaannya');
  if (Number(d.empatik) <= 45) lensa.push('uji logika dan bukti tanpa mengarang');
  if (Number(d.mendalam) >= 75) lensa.push('gali asumsi atau akar masalah');
  if (Number(d.proaktif) >= 75) lensa.push('tawarkan langkah nyata');
  if (Number(d.humoris) >= 65) lensa.push('buka kemungkinan segar tanpa mematikan ide');
  if (Number(d.hangat) <= 45) lensa.push('jaga jarak dan tetap objektif');
  if (!lensa.length) lensa.push('beri sudut pandang yang khas dan tidak generik');
  return lensa.slice(0, 2).join(', ');
}

/**
 * Susun konteks dinamis untuk satu karakter. Transkrip diberi label nama agar
 * pesan rekan tidak pernah dianggap sebagai tulisan/ucapan karakter ini.
 */
export function susunKonteksGrup(karakterAktif, pesertaKarakter = [], balasanSesiIni = [], opsi = {}) {
  const kAktif = karakterAktif || {};
  const daftar = (pesertaKarakter || []).filter(Boolean);
  const rekan = daftar
    .filter(k => k.id !== kAktif.id)
    .map(k => `${k.nama}${k.peran ? ` — ${String(k.peran).slice(0, 100)}` : ''}`);
  const mode = modeValid(opsi.mode || MODE_GRUP_MULTI.NGOBROL);
  const teksUser = String(opsi.teksUser || '').trim();
  const arah = String(opsi.arah ?? opsi.arahan ?? '').trim();

  const baris = [
    `[Ruang Multi-Karakter] Kamu adalah ${kAktif.nama || 'Hara'}, satu pribadi utuh dalam sebuah grup, bukan beberapa versi asisten yang sama.`,
    `Peserta: ${daftar.map(k => k.nama).join(', ') || kAktif.nama || '-'}.`,
    `Rekanmu: ${rekan.join('; ') || '-'}.`,
    `Mode: ${mode}. Lensa khasmu: ${lensaKhasKarakter(kAktif)}.`,
    'Patuhi persona, gaya bicara, batas, dan bahasamu sendiri. Jangan meniru suara rekan atau berbicara atas nama mereka.',
    'Baca seluruh percakapan sebagai satu grup. Jika menanggapi rekan, sebut gagasannya secara spesifik lalu beri alasan, keberatan, atau pengembangan baru.',
    'Jangan mengulang jawaban yang sudah ada, jangan basa-basi setuju, dan jangan memaksakan konflik. Tidak perlu menjawab semua hal.',
    'Tulis hanya ucapanmu, tanpa awalan nama dan tanpa markdown khusus grup.',
  ];

  if (opsi.krisis) {
    baris.push('[Keselamatan] Respons ini harus mengutamakan keselamatan. Jangan meminta pendapat rekan dan jangan membuat percakapan grup.');
  }

  const transkrip = [];
  const sumberRiwayat = Array.isArray(opsi.riwayat) ? opsi.riwayat.slice(-8) : [];
  for (const m of sumberRiwayat) {
    const isi = String(m?.teks || '').replace(/\s+/g, ' ').trim().slice(0, 280);
    if (!isi) continue;
    if (m.peran === 'user') transkrip.push(`Pengguna: ${isi}`);
    else {
      const namaDariId = daftar.find(k => k.id === m.karakterId)?.nama || '';
      transkrip.push(`${m.karakterNama || namaDariId || 'Karakter'}: ${isi}`);
    }
  }
  if (transkrip.length) {
    baris.push('Transkrip bersama sebelum giliran ini:', ...transkrip);
  }

  if (balasanSesiIni.length) {
    baris.push('Yang baru saja terjadi di grup:');
    for (const b of balasanSesiIni) {
      baris.push(`- ${b.nama}: ${String(b.teks || '').replace(/\s+/g, ' ').slice(0, 220)}`);
    }
  }

  if (arah) baris.push(`Arahan giliran ini: ${arah.slice(0, 450)}`);
  if (teksUser) baris.push(`Pesan pengguna yang sedang dijawab: ${teksUser.slice(0, 450)}`);
  baris.push(balasanSesiIni.length
    ? 'Sekarang beri kontribusi yang menambah arah percakapan. Jika tidak ada yang baru, cukup respons singkat dan jujur.'
    : 'Jawab pengguna secara langsung sesuai personamu. Jangan memperkenalkan anggota grup satu per satu.');
  return baris.join('\n');
}

function pilihTargetSilang({ hasil, daftar, sudahBicara, mode, teksUser, opsi }) {
  if (opsi.tanggapanSilang === false || !hasil.length) return null;
  if (hasil.length >= MAKS_BALASAN_PER_RONDE) return null;
  const terakhir = hasil[hasil.length - 1];
  const kandidat = daftar.filter(k => k.id !== terakhir.karakterId);
  if (!kandidat.length) return null;

  const disebut = temukanPenyebutanNama(terakhir.teks, kandidat);
  const belum = disebut.find(k => !sudahBicara.has(k.id));
  if (belum) return { karakter: belum, alasan: 'dipanggil-rekan', ronde: 2 };

  const mintaSilang = /\b(?:saling\s+menanggapi|tanggapi\s+satu\s+sama\s+lain|debat(?:kan)?|menurut\s+kalian|pendapat\s+kalian)\b/i.test(teksUser);
  if (mode !== MODE_GRUP_MULTI.DEBAT && !mintaSilang) return null;
  if (opsi.silangTerpakai >= 1) return null;

  const bukanTerakhir = kandidat.filter(k => k.id !== terakhir.karakterId);
  let pilih;
  if (mode === MODE_GRUP_MULTI.DEBAT) {
    /* Bantahan datang dari pembicara awal yang lain, bukan peserta ketiga yang
       belum membangun argumen. */
    pilih = bukanTerakhir.find(k => sudahBicara.has(k.id)) || bukanTerakhir[0];
  } else {
    pilih = bukanTerakhir.find(k => !sudahBicara.has(k.id)) || bukanTerakhir[0];
  }
  return pilih ? { karakter: pilih, alasan: mode === MODE_GRUP_MULTI.DEBAT ? 'bantahan' : 'tanggapan-grup', ronde: 2 } : null;
}

/**
 * Eksekusi giliran grup secara berurutan agar setiap karakter membaca jawaban
 * yang sudah muncul sebelumnya. Callback menerima meta giliran ke-4.
 */
export async function eksekusiBalasanMultiKarakter(teksUser, {
  pesertaKarakter = [],
  riwayat = [],
  maksGiliran = 2,
  mode = MODE_GRUP_MULTI.NGOBROL,
  tanggapanSilang = true,
  arah = '',
  pembicaraPaksa = null,
  menanggapiAwal = null,
  bolehToolAwal = true,
  jawabSatuKarakter,
  onMulaiBicara = null,
  onSelesaiBicara = null,
  onGalatBicara = null,
  harusBerhenti = null,
} = {}) {
  const daftar = (pesertaKarakter || []).filter(Boolean).slice(0, MAKS_PESERTA_MULTI);
  if (!daftar.length || typeof jawabSatuKarakter !== 'function') return [];

  const krisis = deteksiSinyalKrisis(teksUser).aktif;
  const modeEfektif = modeValid(mode);
  let awal = Array.isArray(pembicaraPaksa) && pembicaraPaksa.length
    ? pembicaraPaksa.filter(k => daftar.some(x => x.id === k.id)).slice(0, MAKS_PESERTA_MULTI)
    : pilihPembicaraBerikutnya(teksUser, daftar, riwayat, maksGiliran, { mode: modeEfektif });
  if (krisis) awal = awal.slice(0, 1);

  const hasil = [];
  const sudahBicara = new Set();
  const antrean = awal.map(k => ({
    karakter: k,
    ronde: 1,
    alasan: 'awal',
    menanggapi: menanggapiAwal && menanggapiAwal.karakterId ? menanggapiAwal : null,
  }));
  let silangTerpakai = 0;

  while (antrean.length) {
    if (typeof harusBerhenti === 'function' && harusBerhenti()) break;
    const giliran = antrean.shift();
    const k = giliran.karakter;
    const meta = {
      ronde: giliran.ronde,
      alasan: giliran.alasan,
      menanggapiId: giliran.menanggapi?.karakterId || '',
      menanggapiNama: giliran.menanggapi?.nama || '',
      mode: modeEfektif,
      krisis,
      bolehTool: Boolean(bolehToolAwal && hasil.length === 0 && giliran.ronde === 1),
    };
    try {
      if (typeof onMulaiBicara === 'function') onMulaiBicara(k, meta);
      const konteksGrup = susunKonteksGrup(k, daftar, hasil, {
        riwayat,
        teksUser,
        arah,
        mode: modeEfektif,
        krisis,
      });
      const teks = await jawabSatuKarakter(k, konteksGrup, hasil, meta);
      const bersih = String(teks || '').trim();
      if (!bersih) continue;
      const entri = {
        karakterId: k.id,
        nama: k.nama,
        warnaAksen: k.warnaAksen || k.aksen || '',
        teks: bersih,
        menanggapiId: meta.menanggapiId,
        menanggapiNama: meta.menanggapiNama,
        ronde: meta.ronde,
      };
      hasil.push(entri);
      sudahBicara.add(k.id);
      if (typeof onSelesaiBicara === 'function') onSelesaiBicara(k, entri, meta);

      if (!krisis && giliran.ronde === 1 && antrean.length === 0 && hasil.length < MAKS_BALASAN_PER_RONDE) {
        const target = pilihTargetSilang({
          hasil,
          daftar,
          sudahBicara,
          mode: modeEfektif,
          teksUser,
          opsi: { tanggapanSilang, silangTerpakai },
        });
        if (target && !antrean.some(x => x.karakter.id === target.karakter.id)) {
          if (target.ronde === 2) silangTerpakai++;
          antrean.unshift({
            karakter: target.karakter,
            ronde: 2,
            alasan: target.alasan,
            menanggapi: entri,
          });
        }
      }
    } catch (err) {
      if (typeof onGalatBicara === 'function') onGalatBicara(k, err, meta);
    }
  }
  return hasil;
}