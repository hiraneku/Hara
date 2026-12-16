/* Inspektor Prompt Penuh & Consistency Test Bench (Fase 6.9):
   - Memeriksa payload prompt aktual (System Prompt, Memori, Lorebook, Author's Note,
     Persona Anchor, & Riwayat) persis seperti yang dikirim ke Qwen3.5 2B / LLM lokal.
   - Rincian token per lapisan & indikator kesehatan anggaran konteks.
   - Consistency Test Bench: uji otomatis kelengkapan persona, pemicu Lorebook
     (termasuk Constant & AND/NOT), kepatuhan Larangan (Never Say), format sapaan {user},
     dan posisi Author's Note di kedalaman riwayat. */

import {
  karakterAktif, normalisasiKarakter, estimasiTokenTeks,
} from './karakter.js?v=20261216024527';
import { rakitKonteksOptimal, batasKonteksAktif } from './konteks.js?v=20261216024527';
import { daftarLorebook, picuLorebook } from './latihan.js?v=20261216024527';
import { kumpulkanLivingContext } from './rag-lokal.js?v=20261216024527';
import { ambilPrefAsisten } from './simpan.js?v=20261216024527';
import { prosesPesanInstan } from './otak-instan.js?v=20261216024527';
import { hitungJumlahSprite, hitungJumlahSpriteEmosi } from './ekspresi.js?v=20261216024527';
import { pembicaraAktifSekarang, saringPanggilanUser } from './owner-bond.js?v=20261216024527';
import { analisisMaksudPresisi } from './intent-presisi.js?v=20261216024527';
import { hitungMatematikaAman } from './kalkulator-lokal.js?v=20261216024527';
import { daftarToolsOpenAi } from './tools.js?v=20261216024527';
import { evaluasiResponsPendamping } from './pendamping-adaptif.js?v=20261216024527';

/* Susun pratinjau payload prompt aktual persis seperti jalur inferensi LLM lokal. */
export function inspeksiPromptPenuh(karakter = null, {
  pesanUji = 'Halo! Apa kabar hari ini?',
  riwayatUji = null,
  batasToken = batasKonteksAktif(),
  sertakanKonteksHidup = true,
  sertakanRag = false,
  pembicara = null,
  modeUji = '',
} = {}) {
  const k = normalisasiKarakter(karakter || karakterAktif(), karakter || karakterAktif());
  const sp = k.ownerBond?.aktif
    ? (pembicara === 'owner' ? 'owner' : (pembicara === 'ordinary' ? 'ordinary' : pembicaraAktifSekarang(k)))
    : 'ordinary';
  const pref = ambilPrefAsisten();
  const panggilanAman = k.ownerBond?.aktif
    ? saringPanggilanUser(k.panggilanUser || pref.panggilanUser, { pembicara: sp, ownerNama: k.ownerBond.ownerNama })
    : (k.panggilanUser || pref.panggilanUser);
  const lc = sertakanKonteksHidup
    ? kumpulkanLivingContext(new Date(), {
        ...pref,
        panggilanUser: panggilanAman,
        pembicara: sp,
        ownerNama: k.ownerBond?.aktif ? k.ownerBond.ownerNama : '',
      })
    : null;

  /* Simulasikan riwayat 2 giliran agar posisi Author's Note at Depth tampak jelas */
  const riwayat = Array.isArray(riwayatUji)
    ? riwayatUji
    : [
        { peran: 'user', teks: 'Halo!' },
        { peran: 'assistant', teks: (k.gayaBicara?.sapaan?.pagi || `Halo! Aku ${k.nama}.`).replace(/\{user\}/gi, panggilanAman ? `, ${panggilanAman}` : '') },
      ];

  const hasil = rakitKonteksOptimal({
    karakter: k,
    riwayatPesan: riwayat,
    pesanTerbaru: String(pesanUji || '').trim() || 'Halo!',
    livingContext: lc,
    batasToken,
    sertakanRag,
    pembicara: sp,
    modeOverride: modeUji,
  });

  const pesanDetail = hasil.pesan.map((m, idx) => ({
    index: idx,
    role: m.role,
    content: m.content,
    token: estimasiTokenTeks(m.content),
    label: idx === 0
      ? 'System Prompt + Memori + Lorebook'
      : (m.role === 'system' && m.content.startsWith("[Author's Note]")
        ? `Author's Note (kedalaman ${hasil.dipicu.authorsNoteKedalaman})`
        : (m.role === 'system' && m.content.startsWith('[Konteks Lawan Bicara:')
          ? 'Owner Bond & Speaker Policy'
          : (m.role === 'system' && (m.content.startsWith('[Contoh Gaya Khusus]') || m.content.startsWith('[Catatan Batas Terpartisi]'))
            ? 'Dialog & Lore Terpartisi (v3 Fase 5)'
            : (m.role === 'system' && m.content.startsWith('[Runtime Karakter:')
              ? 'Runtime Mode & 8-State Emosi (v3)'
              : (m.role === 'system' && m.content.startsWith('[Quiet Brilliance]')
                ? 'Quiet Brilliance (v3 Fase 4)'
                : (m.role === 'system'
                  ? 'Persona Anchor'
                  : (m.role === 'user' ? 'Pengguna' : k.nama))))))),
  }));

  return {
    karakterId: k.id,
    karakterNama: k.nama,
    pesan: pesanDetail,
    dipicu: hasil.dipicu,
    anggaran: hasil.anggaran,
  };
}

/* Ekstrak kata terlarang potensial dari teks aturan Larangan (mis. `Jangan pakai kata "terserah"` -> `terserah`). */
function ekstrakFrasaTerlarang(larangan = []) {
  const frasa = [];
  for (const item of larangan) {
    const s = String(item || '').trim();
    if (!s) continue;
    const kutip = [...s.matchAll(/["'“”]([^"'“”]{2,40})["'“”]/g)].map(m => m[1].trim().toLowerCase());
    if (kutip.length) {
      frasa.push(...kutip);
    } else if (s.length <= 32 && !/\s{3,}/.test(s)) {
      const bersih = s.replace(/^(?:jangan|hindari|dilarang|never\s+say|don't\s+say)\s+(?:pakai\s+kata\s+|ucapkan\s+|bilang\s+)?/i, '').trim().toLowerCase();
      if (bersih.length >= 3 && bersih.split(/\s+/).length <= 3) frasa.push(bersih);
    }
  }
  return [...new Set(frasa)];
}

/* Jalankan Consistency Test Bench secara lokal & instan terhadap karakter. */
export async function jalankanConsistencyBench(karakter = null, {
  pesanKustom = '',
} = {}) {
  const k = normalisasiKarakter(karakter || karakterAktif());
  const pref = ambilPrefAsisten();
  const cek = [];

  /* 1. Kelengkapan & Efisiensi Persona */
  const inspeksi = inspeksiPromptPenuh(k, {
    pesanUji: pesanKustom || 'Ceritakan sedikit tentang dirimu.',
    sertakanKonteksHidup: false,
    sertakanRag: false,
  });
  const tokSys = inspeksi.anggaran.persona;
  const lengkap = Boolean(k.nama && k.peran && (k.backstory || k.tagline));
  if (!lengkap) {
    cek.push({
      id: 'persona',
      judul: 'Kelengkapan Identitas & Persona',
      status: 'peringatan',
      detail: 'Isi Deskripsi Peran & Latar Belakang agar karakter memiliki suara yang kuat.',
    });
  } else if (tokSys > 520) {
    cek.push({
      id: 'persona',
      judul: 'Efisiensi System Prompt',
      status: 'peringatan',
      detail: `System Prompt ~${tokSys} token (agak padat untuk HP lokal; ideal <= 480 token agar TTFT cepat).`,
    });
  } else {
    cek.push({
      id: 'persona',
      judul: 'Identitas & Efisiensi Prompt',
      status: 'lolos',
      detail: `Persona lengkap & efisien (~${tokSys} token, ${inspeksi.anggaran.persen}% anggaran konteks).`,
    });
  }

  /* 2. Validasi Sapaan & Placeholder {user} */
  const sapaanValues = Object.values(k.gayaBicara?.sapaan || {}).filter(Boolean);
  const placeholderRusak = sapaanValues.some(s => /\{[^}]*\}/.test(s.replace(/\{user\}/gi, '')));
  if (placeholderRusak) {
    cek.push({
      id: 'sapaan',
      judul: 'Format Sapaan & Placeholder',
      status: 'gagal',
      detail: 'Ditemukan placeholder selain {user} di sapaan karakter.',
    });
  } else {
    cek.push({
      id: 'sapaan',
      judul: 'Format Sapaan & Placeholder',
      status: 'lolos',
      detail: `${sapaanValues.length}/5 sapaan waktu valid${(k.sapaanAlternatif || []).length ? ` · ${k.sapaanAlternatif.length} skenario pembuka siap` : ''}.`,
    });
  }

  /* 3. Uji Pemicu Lorebook Multi-Turn */
  const semuaLore = daftarLorebook(k.id);
  if (!semuaLore.length) {
    cek.push({
      id: 'lorebook',
      judul: 'Pemicu Lorebook',
      status: 'peringatan',
      detail: 'Belum ada entri Lorebook untuk karakter ini (opsional — tambahkan di Lab Latihan untuk dunia/fakta khusus).',
    });
  } else {
    let terpicuOk = 0;
    let entriYatim = 0;
    for (const ent of semuaLore) {
      const kompEnt = ent.sasaran === 'owner' ? 'owner' : 'ordinary';
      if (ent.selaluAktif) {
        const res = picuLorebook(k.id, 'uji konstan', { batas: 16, kompartemen: kompEnt });
        if (res.some(x => x.id === ent.id)) terpicuOk++;
      } else if (Array.isArray(ent.kataKunci) && ent.kataKunci.length) {
        const kueriUji = [ent.kataKunci[0], ...(ent.modeSekunder === 'and' && ent.kataKunciSekunder?.length ? [ent.kataKunciSekunder[0]] : [])].join(' ');
        const res = picuLorebook(k.id, kueriUji, { batas: 16, kompartemen: kompEnt });
        if (res.some(x => x.id === ent.id)) terpicuOk++;
      } else {
        entriYatim++;
      }
    }
    cek.push({
      id: 'lorebook',
      judul: 'Pemicu Lorebook Multi-Turn',
      status: entriYatim > 0 ? 'peringatan' : (terpicuOk === semuaLore.length ? 'lolos' : 'peringatan'),
      detail: entriYatim > 0
        ? `${terpicuOk}/${semuaLore.length} entri terpicu (${entriYatim} entri tanpa kata kunci primer).`
        : `${terpicuOk}/${semuaLore.length} entri Lorebook terpicu akurat.`,
    });
  }

  /* 4. Uji Kepatuhan Larangan (Never Say) pada Contoh Dialog, Sapaan, & Simulasi */
  const kueriSimulasi = String(pesanKustom || '').trim()
    || k.contohDialog?.[0]?.user
    || 'Aku lagi capek banget hari ini';
  const sim = await prosesPesanInstan(kueriSimulasi, { pref, karakter: k });
  const balasanSampel = String(sim?.teks || '');
  const frasaTerlarang = ekstrakFrasaTerlarang(k.gayaBicara?.larangan || []);
  const korpusUji = [
    balasanSampel,
    ...(k.contohDialog || []).map(d => d.asisten || ''),
    ...Object.values(k.gayaBicara?.sapaan || {}),
    ...(k.sapaanAlternatif || []).map(a => a.teks || ''),
  ].join('\n').toLowerCase();
  const melanggar = frasaTerlarang.filter(f => korpusUji.includes(f));
  if (melanggar.length) {
    cek.push({
      id: 'larangan',
      judul: 'Kepatuhan Larangan (Never Say)',
      status: 'gagal',
      detail: `Ditemukan frasa terlarang pada contoh dialog/sapaan/simulasi: ${melanggar.join(', ')}.`,
    });
  } else {
    cek.push({
      id: 'larangan',
      judul: 'Kepatuhan Larangan (Never Say)',
      status: 'lolos',
      detail: frasaTerlarang.length
        ? `Bebas dari ${frasaTerlarang.length} frasa larangan pada contoh dialog, sapaan, & simulasi.`
        : 'Tidak ada pelanggaran aturan larangan.',
    });
  }

  /* 5. Uji Author's Note, Relasi, & Sprite Pack */
  const fiturHidup = [];
  if (k.authorsNote?.aktif && k.authorsNote?.teks) fiturHidup.push(`Author's Note (kedalaman ${k.authorsNote.kedalaman})`);
  if (k.relasi?.status) fiturHidup.push(`Relasi: ${k.relasi.status}`);
  const jmlSprite = hitungJumlahSprite(k);
  const jmlEmosi = hitungJumlahSpriteEmosi(k);
  if (jmlSprite > 0) fiturHidup.push(`Sprite Pack ${jmlSprite}/6`);
  if (jmlEmosi > 0) fiturHidup.push(`Emosi v3 ${jmlEmosi}/8`);
  cek.push({
    id: 'ekstra',
    judul: "Author's Note, Relasi, & Ekspresi",
    status: fiturHidup.length ? 'lolos' : 'peringatan',
    detail: fiturHidup.length
      ? `Aktif: ${fiturHidup.join(' · ')}.`
      : "Opsional: pasang Relasi, Author's Note, atau Sprite Pack agar karakter terasa makin hidup.",
  });

  /* 6. Skenario Uji Khusus Kanon Maou Sylvaine (AI Hara v3 Fase 5) */
  if (k.id === 'maou-sylvaine') {
    const loreKanon = semuaLore.filter(l => l.kanon);
    const exOrd = (k.contohDialog || []).filter(x => x.sasaran === 'ordinary');
    const exOwn = (k.contohDialog || []).filter(x => x.sasaran === 'owner');
    const inspTamu = inspeksiPromptPenuh(k, { pesanUji: 'Mau pacaran sama kamu?', pembicara: 'ordinary', sertakanKonteksHidup: false });
    const inspHira = inspeksiPromptPenuh(k, { pesanUji: 'Mau pacaran sama kamu?', pembicara: 'owner', sertakanKonteksHidup: false });
    const seluruhTamu = inspTamu.pesan.map(m => m.content).join('\n');
    const seluruhHira = inspHira.pesan.map(m => m.content).join('\n');
    const bocorOwner = exOwn.some(x => x.asisten && seluruhTamu.includes(x.asisten.replace(/\r?\n/g, ' / ')));
    const ownerTersedia = exOwn.slice(0, 2).some(x => x.asisten && seluruhHira.includes(x.asisten.replace(/\r?\n/g, ' / ')));
    const loreOrdTamu = inspTamu.dipicu.lorebook.some(l => l.id === 'kanon-maou-9');
    const loreOrdHira = inspHira.dipicu.lorebook.some(l => l.id === 'kanon-maou-9');
    const kvCacheAman = inspTamu.pesan[0]?.content === inspHira.pesan[0]?.content;
    const relasiAman = /belum berpacaran/i.test(String(k.ownerBond?.statusRelasiOwner || ''))
      && /(?:belum|jangan mengklaim sudah) berpacaran/i.test(String(k.personaV3?.boundaries || ''))
      && /belum berpacaran/i.test(String(loreKanon.find(l => l.id === 'kanon-maou-8')?.isi || ''));
    const formatBersih = (k.sapaanAlternatif || []).length >= 3
      && !(k.sapaanAlternatif || []).some(a => /-#\s*_\*/.test(a.teks || ''))
      && !(k.contohDialog || []).some(d => /-#\s*_\*/.test(d.asisten || ''));
    const masalah = [];
    if (loreKanon.length < 9) masalah.push(`Lorebook kanon ${loreKanon.length}/9`);
    if (!exOrd.length || !exOwn.length) masalah.push('Contoh dialog ganda belum lengkap');
    if (bocorOwner || !ownerTersedia) masalah.push('Partisi contoh dialog owner/ordinary gagal');
    if (!loreOrdTamu || loreOrdHira) masalah.push('Partisi kartu batas Ordinary gagal');
    if (!kvCacheAman) masalah.push('Prefix KV-cache system[0] berbeda antara Mode Tamu & Hira');
    if (!relasiAman) masalah.push('Aturan status belum berpacaran kurang lengkap');
    if (!formatBersih) masalah.push('Skenario pembuka/baris ekspresi belum bersih');
    cek.push({
      id: 'kanon-maou',
      judul: 'Kanon Maou Sylvaine & Partisi Hira/Tamu',
      status: masalah.length ? 'gagal' : 'lolos',
      detail: masalah.length
        ? masalah.join(' · ')
        : `9/9 Lorebook kanon terpartisi · Dialog ganda (${exOrd.length} Tamu / ${exOwn.length} Hira) · ${(k.sapaanAlternatif || []).length} skenario pembuka bersih · isolasi terverifikasi.`,
    });
  }

  /* 7. Maou Genius v4 Benchmark (U1–U4, #3, #8, #12) */
  {
    const gMasalah = [];
    const aRingan = analisisMaksudPresisi('halo', { riwayatPesan: [] });
    const aDalam = analisisMaksudPresisi('Bandingkan trade-off arsitektur microkernel vs monolith beserta risiko migrasi jangka panjang', { riwayatPesan: [] });
    const aNeg = analisisMaksudPresisi('jangan hapus catatanku ya', { riwayatPesan: [{ peran: 'user', teks: 'tes' }] });
    const aHip = analisisMaksudPresisi('kalau aku hapus semua tugas gimana?', { riwayatPesan: [{ peran: 'user', teks: 'tes' }] });
    if (aRingan.tier !== 'ringan' || aRingan.profilInferensi.maksTool !== 0) gMasalah.push('Kalibrasi pertanyaan ringan gagal');
    if (aDalam.tier !== 'mendalam' || !aDalam.profilInferensi.eskalasiModel) gMasalah.push('Kalibrasi pertanyaan mendalam gagal');
    if (aRingan.izinkanEpisodik !== false) gMasalah.push('Sesi baru masih mengizinkan episodik lama');
    if (!aNeg.adaNegasiAksi || aNeg.adalahAksiNyata) gMasalah.push('Deteksi negasi gagal');
    if (!aHip.adaHipotetis || aHip.adalahAksiNyata) gMasalah.push('Deteksi hipotetis gagal');
    const calc = hitungMatematikaAman('15% dari 240000');
    if (!calc.ok || calc.hasil !== 36000) gMasalah.push('Kalkulator presisi meleset');
    const shortlist = daftarToolsOpenAi({ pesan: 'ringkas dompet bulan ini', layarAktif: 'dompet', maks: 8 });
    const dompetSchemaOk = shortlist.length > 0 && shortlist.length <= 8
      && shortlist.some(t => t.function.name === 'dompet_ringkas' && Object.keys(t.function.parameters?.properties || {}).length > 0);
    if (!dompetSchemaOk) gMasalah.push('Shortlist/skema tool dompet_ringkas gagal');
    cek.push({
      id: 'genius-v4',
      judul: 'Benchmark Kecerdasan Maou v4 (Kalibrasi, Sesi Baru, Presisi Tool)',
      status: gMasalah.length ? 'gagal' : 'lolos',
      detail: gMasalah.length
        ? gMasalah.join(' · ')
        : `Tier ringan/mendalam aktif · sesi baru terisolasi · negasi/hipotetis akurat · kalkulator presisi ok · shortlist tool ${shortlist.length} item dengan skema lengkap.`,
    });
  }

  /* 8. Evaluasi perilaku pendamping pada simulasi nyata */
  {
    const evaluasi = evaluasiResponsPendamping({
      pesan: kueriSimulasi,
      balasan: balasanSampel,
    });
    const labelTemuan = {
      balasan_kosong: 'balasan kosong',
      saran_tanpa_diminta: 'saran saat pengguna ingin didengar',
      pertanyaan_beruntun: 'pertanyaan beruntun',
      pertanyaan_berulang: 'pertanyaan berulang',
      ornamen_salah_konteks: 'ornamen salah konteks',
      arah_keselamatan_tidak_jelas: 'arah keselamatan tidak jelas',
      cenderung_yes_man: 'cenderung yes-man',
      klaim_aksi_tanpa_tool: 'klaim aksi tanpa tool',
      empati_generik_tanpa_detail: 'empati generik tanpa detail',
    };
    cek.push({
      id: 'pendamping-adaptif',
      judul: 'Kualitas Pendampingan Adaptif',
      status: evaluasi.temuan.length ? 'peringatan' : 'lolos',
      detail: evaluasi.temuan.length
        ? `Mode ${evaluasi.mode}: ${evaluasi.temuan.map(x => labelTemuan[x] || x).join(', ')}.`
        : `Mode ${evaluasi.mode}: respons simulasi lolos pemeriksaan perilaku (skor heuristik ${evaluasi.skor}/100).`,
    });
  }

  /* Hitung skor keseluruhan (0–100) */
  const bobot = { lolos: 1, peringatan: 0.65, gagal: 0 };
  const skor = Math.round(
    (cek.reduce((acc, c) => acc + (bobot[c.status] ?? 0.5), 0) / Math.max(1, cek.length)) * 100
  );

  return {
    skor,
    total: cek.length,
    lolos: cek.filter(c => c.status === 'lolos').length,
    peringatan: cek.filter(c => c.status === 'peringatan').length,
    gagal: cek.filter(c => c.status === 'gagal').length,
    cek,
    kueriSimulasi,
    balasanSampel,
    inspeksi,
  };
}
