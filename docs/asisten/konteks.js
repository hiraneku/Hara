/* Context Budget Manager (Fase 3.6):
   Mengalokasikan jatah token secara cerdas dan terukur (2K / 4K / 8K token)
   agar seluruh lapisan — Persona, Persona Anchor, Memori 3-Lapis, Lorebook,
   Exemplar Bank (Correct & Teach), Skill Playbooks, Kurikulum, RAG Vault, &
   Riwayat Chat — selalu muat optimal dalam batas memori HP Android. */

import {
  susunSystemPrompt, susunPersonaAnchor, estimasiTokenTeks, karakterAktif,
} from './karakter.js?v=20261216024527';
import {
  cariExemplarRelevan, picuLorebook, cariMateriKurikulum, cocokkanPlaybookAktif,
} from './latihan.js?v=20261216024527';
import {
  cariProfilRelevan, cariEpisodikRelevan,
} from './memori.js?v=20261216024527';
import {
  pembicaraAktifSekarang, ambilFamiliarity, saringPanggilanUser, susunInstruksiOwnerBond,
} from './owner-bond.js?v=20261216024527';
import {
  deteksiModeRespons, tentukanEmosiKarakter, susunBlokRuntimeDinamis, ambilRiwayatEkspresi,
} from './persona-runtime.js?v=20261216024527';
import {
  deteksiBahasaDanDialek, perkayaKueriLintasGiliran,
} from './bahasa-cermin.js?v=20261216024527';
import { susunBlokBrillianceDinamis } from './brilliance.js?v=20261216024527';
import { cariVaultLokal } from './rag-lokal.js?v=20261216024527';
import { formatKonteksLayarUntukPrompt } from '../core/konteks-layar.js?v=20261216024527';
import { analisisMaksudPresisi, susunDirektifPresisiLayer2 } from './intent-presisi.js?v=20261216024527';
import { cariSkillRelevan, formatSkillUntukPrompt, catatSkillDipakai } from './skill-lokal.js?v=20261216024527';
import { susunDirektifJiwaMaou, deteksiMintaLanggarBatas } from './maou-jiwa.js?v=20261216024527';
import { cariMemoriDalam } from './memori-idb.js?v=20261216024527';
import { formatGrafHidupUntukPrompt } from './graf-hidup.js?v=20261216024527';
import { analisisKebutuhanPendampingan, susunDirektifPendamping } from './pendamping-adaptif.js?v=20261216024527';
import { ambilPrefAsisten } from './simpan.js?v=20261216024527';
import { selesaikanRujukan, daftarRujukan } from './konteks-kerja.js?v=20261216024527';

export const PRESET_KONTEKS = Object.freeze([2048, 4096, 8192]);
const KUNCI_BUDGET = 'hara.v3.asisten.konteksBatas';

export function batasKonteksAktif() {
  try {
    if (typeof localStorage === 'undefined') return 4096;
    const n = Number(localStorage.getItem(KUNCI_BUDGET));
    return PRESET_KONTEKS.includes(n) ? n : 4096;
  } catch {
    return 4096;
  }
}

export function aturBatasKonteks(batas) {
  const n = PRESET_KONTEKS.includes(Number(batas)) ? Number(batas) : 4096;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KUNCI_BUDGET, String(n));
  } catch { /* abaikan */ }
  return n;
}

function potongKeToken(teks, maksToken) {
  if (maksToken <= 0) return '';
  const s = String(teks || '').trim();
  if (!s) return '';
  const maksKarakter = Math.floor(maksToken * 3.8);
  if (s.length <= maksKarakter) return s;
  return s.slice(0, Math.max(0, maksKarakter - 1)).trim() + '…';
}

function perluRagUntukKueri(kueri = '') {
  const s = String(kueri || '').trim();
  if (s.length < 12) return false;
  if (/^(?:halo+|hai+|hei+|hello|hi|pagi|siang|sore|malam|apa\s+kabar|lagi\s+apa|gimana\s+kabar|oke+|ok|siap|makasih|terima\s+kasih|thanks|thank\s+you|おはよう|こんにちは|こんばんは|元気|ありがとう)[\s!?.😊🙏]*$/i.test(s)) {
    return false;
  }
  return true;
}

/* Rakit seluruh lapisan konteks dalam satu paket pesan siap-inferensi + laporan meteran token. */
export function rakitKonteksOptimal({
  karakter = null,
  riwayatPesan = [],
  pesanTerbaru = '',
  livingContext = null,
  batasToken = batasKonteksAktif(),
  cadanganJawaban = 512,
  sertakanRag = true,
  authorsNoteSesi = null,
  moodSesi = '',
  modePrompt = 'padat', /* 'padat' (GGUF 1B-4B lokal) | 'penuh' (Cloud/API seperti Grok, Cerebras, NaraRouter) */
  pembicara = null,   /* 'owner' | 'ordinary' | null (otomatis dari owner-bond.js) */
  familiarity = null,
  modeVoice = false,
  modeOverride = '',
  catatanKonteks = null,
  screenContext = null,
  intentAnalisis = null,
  umpanBalikTerakhir = '',
  sumberWebAda = false,
  izinkanWeb = false,
  mutasiJiwa = false,
  gayaRespons = null,
  memoriAktif = null,
} = {}) {
  const k = karakter || karakterAktif();
  const prefRuntime = ambilPrefAsisten();
  const gayaDipakai = ['hangat', 'santai', 'ringkas', 'profesional'].includes(gayaRespons)
    ? gayaRespons
    : (prefRuntime.gaya || 'hangat');
  const memoriDipakai = typeof memoriAktif === 'boolean'
    ? memoriAktif
    : prefRuntime.memoriAktif !== false;
  const speaker = k.ownerBond?.aktif
    ? (pembicara === 'owner' ? 'owner' : (pembicara === 'ordinary' ? 'ordinary' : pembicaraAktifSekarang(k)))
    : 'ordinary';
  const famAktif = k.ownerBond?.aktif ? (familiarity || ambilFamiliarity(k.id)) : null;
  const panggilanAman = k.ownerBond?.aktif
    ? saringPanggilanUser(k.panggilanUser, { pembicara: speaker, ownerNama: k.ownerBond.ownerNama })
    : k.panggilanUser;
  const penuh = modePrompt === 'penuh';
  const batas = Math.max(penuh ? 8192 : 1024, Number(batasToken) || 4096);
  const ruangInput = Math.max(512, batas - Math.min(cadanganJawaban, Math.floor(batas * 0.25)));
  const kueri = String(pesanTerbaru || '').trim();

  /* Auto-Mode Switcher, 8-State Emotional Engine, Cermin Bahasa/Dialek, & Kueri Tahan Fragmen (Fase 2–3) */
  const cerminBahasa = deteksiBahasaDanDialek(kueri, riwayatPesan);
  let kueriCari = riwayatPesan.length ? perkayaKueriLintasGiliran(kueri, riwayatPesan, 2) : kueri;
  /* 21.3 — Kueri elips/anaphora ("yang tadi itu?") diperkaya label entitas
     terakhir sesi aktif agar penilaian memori/RAG/Lorebook memakai topik
     yang benar; pesan asli pengguna tidak pernah diubah. */
  const rujukanKonteks = selesaikanRujukan(kueri, { kompartemen: speaker });
  if (rujukanKonteks?.label) kueriCari = `${rujukanKonteks.label} ${kueriCari}`.trim();
  const intentAktif = intentAnalisis || analisisMaksudPresisi(kueri, { riwayatPesan, screenContext });
  const direktifPresisiTeks = susunDirektifPresisiLayer2(intentAktif);
  const skillRelevan = cariSkillRelevan(kueri, k.id, 3);
  if (mutasiJiwa && skillRelevan.length) catatSkillDipakai(skillRelevan.map(s => s.id));
  const skillTeks = skillRelevan.length ? formatSkillUntukPrompt(skillRelevan) : '';
  const memDalam = memoriDipakai
    ? cariMemoriDalam(kueriCari, {
        kompartemen: speaker,
        karakterId: k.id,
        batas: 4,
        izinkanTimeline: intentAktif.izinkanEpisodik,
      })
    : [];
  const memDalamTeks = memDalam.length
    ? 'Ingatan Jangka Panjang Relevan:\n' + memDalam.map(x => `- [${x.lapis}] ${x.teks}`).join('\n')
    : '';
  const butuhGrafHidup = intentAktif.tier === 'mendalam'
    || /\b(?:dompet|anggaran|budget|langganan|ritme|mood|jadwal|agenda|besok|hariku|minggu\s+ini|capek|berat|ringkas)\b/i.test(kueri);
  const grafHidupTeks = butuhGrafHidup ? formatGrafHidupUntukPrompt() : '';
  const modeAktif = deteksiModeRespons({
    pesan: kueri,
    modeVoice,
    modeOverride: modeOverride || (gayaDipakai === 'profesional' ? 'professional' : ''),
    catatanKonteks,
  });
  const pendampingHasil = analisisKebutuhanPendampingan(kueri, {
    modeRespons: modeAktif,
    gayaRespons: gayaDipakai,
    padat: !penuh,
  });
  const pendampingTeks = k.personaV3 && intentAktif.tier !== 'aksi'
    ? susunDirektifPendamping(pendampingHasil)
    : '';
  const emosiAktif = tentukanEmosiKarakter({
    pesan: kueri,
    pembicara: speaker,
    mode: modeAktif,
    umpanBalikTerakhir,
    livingContext,
  });
  const jiwaTeks = k.id === 'maou-sylvaine' && intentAktif.tier !== 'aksi'
    ? susunDirektifJiwaMaou({
        pesanUser: kueri,
        emosi: emosiAktif?.id || 'nyaman',
        adaBatas: deteksiMintaLanggarBatas(kueri),
        mode: modeAktif,
        mutasiState: mutasiJiwa,
        gayaRespons: gayaDipakai,
      })
    : '';
  const antiRepSnapshot = ambilRiwayatEkspresi(k.id, speaker);

  /* 0. Author's Note Dinamis (Fase 6.6) — override per-sesi > bawaan karakter */
  const anSumber = authorsNoteSesi && typeof authorsNoteSesi === 'object'
    ? authorsNoteSesi
    : (k.authorsNote || null);
  const anAktif = !!(anSumber && anSumber.aktif && String(anSumber.teks || '').trim());
  const anKedalaman = Math.max(1, Math.min(6, Math.round(Number(anSumber?.kedalaman) || 2)));
  const moodAktif = String(moodSesi || '').trim();
  const bagianNote = [];
  if (anAktif) bagianNote.push(String(anSumber.teks).trim());
  if (moodAktif) bagianNote.push(`Suasana/Mood saat ini: ${moodAktif}.`);
  const authorsNoteGabung = bagianNote.length
    ? potongKeToken(`[Author's Note] ${bagianNote.join(' ')}`, Math.floor(ruangInput * 0.10))
    : '';
  const tokAuthorsNote = estimasiTokenTeks(authorsNoteGabung);

  /* 1. Persona System Prompt:
        - 'padat': hemat token untuk GGUF 1B–4B lokal Android
        - 'penuh': persona lengkap + contoh dialog few-shot untuk API Key (Grok, Cerebras, NaraRouter, dll.) */
  const rasioPersona = penuh ? 0.42 : 0.34;
  const personaTeks = potongKeToken(
    susunSystemPrompt(k, {
      livingContext: k.personaV3 ? null : livingContext,
      padat: !penuh,
      panggilanUserOverride: panggilanAman,
      pembicara: speaker,
    }),
    Math.floor(ruangInput * rasioPersona),
  );
  const tokPersona = estimasiTokenTeks(personaTeks);

  /* 2. Persona Anchor (wajib — disisipkan menjelang pesan terakhir) */
  const anchorTeks = potongKeToken(susunPersonaAnchor(k, { panggilanUserOverride: panggilanAman }), Math.floor(ruangInput * 0.10));
  const tokAnchor = estimasiTokenTeks(anchorTeks);

  /* 2b. Instruksi Owner Bond & Runtime Mode/Emosi dinamis (di akhir agar prefix statis KV-cache tetap awet) */
  const bondTeks = k.ownerBond?.aktif
    ? potongKeToken(susunInstruksiOwnerBond(k, { pembicara: speaker, familiarity: famAktif }), Math.floor(ruangInput * 0.12))
    : '';
  const tokBond = estimasiTokenTeks(bondTeks);
  const runtimeTeks = k.personaV3
    ? potongKeToken(susunBlokRuntimeDinamis(k, {
        mode: modeAktif,
        emosi: emosiAktif,
        pembicara: speaker,
        pesanUser: kueri,
        riwayatPesan,
        cerminBahasa,
        modelLokalKecil: !penuh,
        padat: !penuh,
      }), Math.floor(ruangInput * 0.14))
    : '';
  const tokRuntime = estimasiTokenTeks(runtimeTeks);
  const brillianceHasil = susunBlokBrillianceDinamis({
    pesanUser: kueri,
    riwayatPesan,
    mode: modeAktif,
    catatanKonteks,
    sumberWebAda,
    izinkanWeb,
    padat: !penuh,
  });
  const brillianceTeks = (k.personaV3 && brillianceHasil.teks && intentAktif.tier !== 'ringan')
    ? potongKeToken(brillianceHasil.teks, Math.floor(ruangInput * 0.12))
    : '';
  const tokBrilliance = estimasiTokenTeks(brillianceTeks);
  const presisiTeks = potongKeToken([
    direktifPresisiTeks,
    pendampingTeks,
    jiwaTeks,
    memDalamTeks,
    grafHidupTeks,
    skillTeks,
  ].filter(Boolean).join('\n'), Math.floor(ruangInput * 0.16));
  const tokPresisi = estimasiTokenTeks(presisiTeks);

  const screenCtxTeks = screenContext
    ? potongKeToken(formatKonteksLayarUntukPrompt(screenContext), 160)
    : '';
  const tokScreenCtx = estimasiTokenTeks(screenCtxTeks);

  /* 3. Pesan terbaru pengguna (wajib) */
  const tokTerbaru = estimasiTokenTeks(kueri);

  let sisa = Math.max(0, ruangInput - tokPersona - tokAnchor - tokBond - tokRuntime - tokBrilliance - tokPresisi - tokAuthorsNote - tokScreenCtx - tokTerbaru);

  /* 4. Memori Bertingkat (Profil User + Memori Episodik) — TERISOLASI 2-KOMPARTEMEN & SESI BARU!
     Saat awal sesi baru (riwayatPesan kosong & tidak meminta ingat sesi lama),
     JANGAN suntikkan Memori Episodik dari sesi sebelumnya agar tidak ada topic bleed (U2). */
  const jatahMemori = Math.min(sisa, Math.floor(ruangInput * 0.14));
  const profil = memoriDipakai
    ? cariProfilRelevan(kueriCari, intentAktif.tier === 'ringan' ? 3 : 8, { kompartemen: speaker })
        .filter(p => p.aktif !== false)
    : [];
  const episodik = memoriDipakai && intentAktif.izinkanEpisodik
    ? cariEpisodikRelevan(kueriCari, k.id, 2, { kompartemen: speaker, skorMinimum: 14, izinkanTerkunciTanpaCocok: false })
    : [];
  const bagianMem = [];
  if (profil.length) {
    bagianMem.push('Profil Pengguna:\n' + profil.map(p => `- [${p.kategori}] ${p.isi}`).join('\n'));
  }
  if (episodik.length) {
    bagianMem.push('Memori Percakapan Sebelumnya:\n' + episodik.map(e => `- ${e.judul}: ${e.ringkasan}`).join('\n'));
  }
  /* 23.2 (S5): label transparan dari ingatan yang BENAR-BENAR masuk
     prompt balasan ini (sudah lolos relevansi + kompartemen di atas) —
     maks 2 cuplikan, dipotong aman; ditampilkan router sebagai jejak
     recall di bawah gelembung. Bukan teks prompt: tidak mengubah pesan. */
  const memoriRingkas = [
    ...profil.map(p => String(p.isi || '').trim()),
    ...episodik.map(e => String(e.ringkasan || e.judul || '').trim()),
  ].filter(Boolean).slice(0, 2).map(x => x.length > 90 ? `${x.slice(0, 90)}…` : x);
  const memoriTeks = potongKeToken(bagianMem.join('\n'), jatahMemori);
  const tokMemori = estimasiTokenTeks(memoriTeks);
  sisa = Math.max(0, sisa - tokMemori);

  /* 5. Lorebook Dinamis Multi-Turn (Constant + Fuzzy + Scan Depth + Prioritas + AND/NOT + Partisi Sasaran) */
  const jatahLore = Math.min(sisa, Math.floor(ruangInput * 0.16));
  const loreTerpicu = picuLorebook(k.id, kueriCari, { batas: 6, riwayatPesan, kompartemen: speaker });
  const loreUmum = k.personaV3
    ? loreTerpicu.filter(l => !l.sasaran || l.sasaran === 'semua')
    : loreTerpicu;
  const lorePartisi = k.personaV3
    ? loreTerpicu.filter(l => l.sasaran && l.sasaran !== 'semua')
    : [];
  const loreTeks = loreUmum.length
    ? potongKeToken('Lorebook / World Info Relevan:\n' + loreUmum.map(l => `- [${l.kategori}] ${l.judul}: ${l.isi}`).join('\n'), jatahLore)
    : '';
  const tokLore = estimasiTokenTeks(loreTeks);
  sisa = Math.max(0, sisa - tokLore);

  /* 5b. Contoh Dialog & Lorebook Terpartisi (ordinary vs owner) di Layer 2 agar system[0] tetap KV-cache identik */
  const bagianPartisi = [];
  if (k.personaV3) {
    const sasaranAktif = speaker === 'owner' ? 'owner' : 'ordinary';
    const exKhusus = (k.contohDialog || []).filter(ex => ex.sasaran === sasaranAktif && ex.user && ex.asisten).slice(0, penuh ? 3 : 2);
    if (exKhusus.length) {
      bagianPartisi.push(`[Contoh Gaya Khusus]\n${exKhusus.map(ex => `User: ${ex.user} -> ${k.nama}: ${ex.asisten.replace(/\r?\n/g, ' / ')}`).join('\n')}`);
    }
    if (lorePartisi.length) {
      bagianPartisi.push(`[Catatan Batas Terpartisi]\n${lorePartisi.map(l => `- [${l.kategori}] ${l.judul}: ${l.isi}`).join('\n')}`);
    }
  }
  const partisiTeks = bagianPartisi.length
    ? potongKeToken(bagianPartisi.join('\n'), Math.min(sisa, Math.floor(ruangInput * 0.14)))
    : '';
  const tokPartisi = estimasiTokenTeks(partisiTeks);
  sisa = Math.max(0, sisa - tokPartisi);

  /* 6. Exemplar Bank (Correct & Teach) + Skill Playbooks */
  const jatahLatihan = Math.min(sisa, Math.floor(ruangInput * 0.14));
  const exemplars = cariExemplarRelevan(k.id, kueriCari, 3);
  const playbooks = cocokkanPlaybookAktif(k.id, kueriCari);
  const bagianLat = [];
  if (playbooks.length) {
    bagianLat.push('Skill Playbook Aktif:\n' + playbooks.map(p => `- ${p.nama}: ${p.instruksi}`).join('\n'));
  }
  if (exemplars.length) {
    bagianLat.push('Pelajaran dari Koreksi Sebelumnya:\n' + exemplars.map(ex => {
      const baris = [];
      if (ex.pertanyaan) baris.push(`Situasi: ${ex.pertanyaan}`);
      if (ex.jawabanIdeal) baris.push(`Jawaban ideal: ${ex.jawabanIdeal}`);
      if (ex.aturan) baris.push(`Aturan: ${ex.aturan}`);
      return `- ${baris.join(' | ')}`;
    }).join('\n'));
  }
  const latihanTeks = potongKeToken(bagianLat.join('\n'), jatahLatihan);
  const tokLatihan = estimasiTokenTeks(latihanTeks);
  sisa = Math.max(0, sisa - tokLatihan);

  /* 7. Kurikulum (Knowledge Binding) & RAG Vault Lokal */
  const jatahPengetahuan = Math.min(sisa, Math.floor(ruangInput * 0.14));
  const materiKur = cariMateriKurikulum(k.id, kueriCari, 3);
  const ragVault = (sertakanRag && perluRagUntukKueri(kueriCari))
    ? cariVaultLokal(kueriCari, { batasCatatan: 2, batasAgenda: 2, batasTugas: 2, batasLagu: 0 })
    : { catatan: [], agenda: [], tugas: [] };
  const bagianKnow = [];
  if (penuh && livingContext) {
    const barisLive = [];
    if (livingContext.layarAktif) {
      barisLive.push(`Layar aktif saat ini: ${livingContext.layarAktif}`);
    }
    if (Array.isArray(livingContext.top3Fokus) && livingContext.top3Fokus.length) {
      barisLive.push('Top 3 Fokus Hari Ini: ' + livingContext.top3Fokus.map(f => `${f.slot}. [${f.selesai ? 'x' : ' '}] ${f.teks}`).join(' | '));
    }
    if (livingContext.catatanTerbuka?.judul) {
      const ct = livingContext.catatanTerbuka;
      const metaBlok = Number.isFinite(ct.totalBlok)
        ? ` (${ct.totalBlok} blok${ct.jumlahMediaTerlindungi ? `, ${ct.jumlahMediaTerlindungi} blok media/kaya DILINDUNGI` : ''}${ct.todoTerbuka ? `, ${ct.todoTerbuka} to-do terbuka` : ''})`
        : '';
      barisLive.push(`Catatan aktif terakhir dibuka: "${ct.judul}"${metaBlok}`);
    }
    if (livingContext.musikAktif?.judul) {
      const mk = livingContext.musikAktif;
      const dsp = Array.isArray(livingContext.audioEfekAktif) && livingContext.audioEfekAktif.length
        ? `, DSP: ${livingContext.audioEfekAktif.join('+')}`
        : '';
      barisLive.push(`Audio aktif: "${mk.judul}" (${mk.bermain ? 'diputar' : 'dijeda'}, tempo ${Math.round((mk.tempo || 1) * 100)}%, pitch ${mk.pitch || 0}${dsp})`);
    }
    if (Array.isArray(livingContext.catatanTerbaru) && livingContext.catatanTerbaru.length) {
      barisLive.push('Catatan terbaru: ' + livingContext.catatanTerbaru.map(c => `"${c.judul}"`).join(', '));
    }
    if (barisLive.length) {
      bagianKnow.push('Kesadaran Aplikasi Hara (Live):\n' + barisLive.map(b => `- ${b}`).join('\n'));
    }
  }
  if (materiKur.length) {
    bagianKnow.push('Bahan Belajar Karakter:\n' + materiKur.map(m => `- ${m.judul}: ${m.cuplikan}`).join('\n'));
  }
  if (ragVault.catatan.length) {
    bagianKnow.push('Catatan Hara Relevan:\n' + ragVault.catatan.map(c => `- ${c.judul}: ${c.cuplikan}`).join('\n'));
  }
  const pengetahuanTeks = potongKeToken(bagianKnow.join('\n'), jatahPengetahuan);
  const tokPengetahuan = estimasiTokenTeks(pengetahuanTeks);
  sisa = Math.max(0, sisa - tokPengetahuan);

  /* 8. Riwayat Chat — ambil dari pesan terbaru mundur selama sisa token mencukupi,
        serta saring defensif bila pesan membawa tag kompartemen berbeda. */
  const riwayatTerpilih = [];
  let tokRiwayat = 0;
  const daftarRiwayat = (Array.isArray(riwayatPesan) ? riwayatPesan : []).filter(m => {
    if (!m || !m.teks) return false;
    if (k.ownerBond?.aktif && m.kompartemen && m.kompartemen !== speaker) return false;
    return true;
  });
  for (let i = daftarRiwayat.length - 1; i >= 0; i--) {
    const m = daftarRiwayat[i];
    const t = estimasiTokenTeks(m.teks) + 4;
    if (tokRiwayat + t > sisa) break;
    tokRiwayat += t;
    riwayatTerpilih.unshift({
      role: m.peran === 'user' ? 'user' : 'assistant',
      content: String(m.teks),
    });
  }

  /* Susun array final pesan dengan urutan optimal.
     Pada percakapan pendek (<6 pesan), Persona utama sudah tepat di atas pesan pertama sehingga
     menghindari pesan system berpindah yang mematahkan KV-Cache Prefix Reuse (terutama Qwen3.5).
     Pada percakapan panjang (>=6 pesan), sisipkan Persona Anchor tepat menjelang pesan terbaru.
     Instruksi dinamis Owner Bond selalu disisipkan menjelang pesan terakhir agar prefix statis awet. */
  const systemGabung = [personaTeks, memoriTeks, loreTeks, latihanTeks, pengetahuanTeks]
    .filter(Boolean)
    .join('\n\n');

  const pesan = [{ role: 'system', content: systemGabung }];
  for (const r of riwayatTerpilih) pesan.push(r);
  const pakaiAnchorAkhir = Boolean(anchorTeks && riwayatTerpilih.length >= 6);
  if (pakaiAnchorAkhir) pesan.push({ role: 'system', content: anchorTeks });
  if (bondTeks) pesan.push({ role: 'system', content: bondTeks });
  if (partisiTeks) pesan.push({ role: 'system', content: partisiTeks });
  if (runtimeTeks) pesan.push({ role: 'system', content: runtimeTeks });
  if (brillianceTeks) pesan.push({ role: 'system', content: brillianceTeks });
  if (presisiTeks) pesan.push({ role: 'system', content: presisiTeks });
  if (screenCtxTeks) pesan.push({ role: 'system', content: screenCtxTeks });
  if (kueri) pesan.push({ role: 'user', content: kueri });

  /* Sisipkan Author's Note tepat pada kedalaman `anKedalaman` dari ujung akhir percakapan
     (kedalaman 1 = tepat sebelum pesan user terbaru; 2 = sebelum pesan sebelumnya, dst.) */
  if (authorsNoteGabung) {
    const idxSisip = Math.max(1, pesan.length - anKedalaman);
    pesan.splice(idxSisip, 0, { role: 'system', content: authorsNoteGabung });
  }

  const totalTerpakai = tokPersona + (pakaiAnchorAkhir ? tokAnchor : 0) + tokBond + tokPartisi + tokRuntime + tokBrilliance + tokPresisi + tokAuthorsNote + tokScreenCtx + tokMemori + tokLore + tokLatihan + tokPengetahuan + tokRiwayat + tokTerbaru;

  return {
    pesan,
    intent: intentAktif,
    dipicu: {
      profil: profil.length,
      episodik: episodik.length,
      memoriRingkas,
      lorebook: loreTerpicu,
      exemplar: exemplars,
      playbook: playbooks,
      kurikulum: materiKur,
      skills: skillRelevan.length,
      tier: intentAktif.tier,
      sesiBaru: intentAktif.sesiBaru,
      authorsNote: Boolean(authorsNoteGabung),
      authorsNoteKedalaman: authorsNoteGabung ? anKedalaman : 0,
      ownerBond: Boolean(bondTeks),
      runtimeV3: Boolean(runtimeTeks),
      brillianceV3: Boolean(brillianceTeks),
      pembicara: speaker,
      modeAktif,
      emosiAktif: emosiAktif.id,
      antiRepetisi: antiRepSnapshot,
      bahasaTerdeteksi: cerminBahasa.bahasa,
      bahasaDominan: cerminBahasa.bahasaDominan,
      dialekTerdeteksi: cerminBahasa.dialek,
      kueriDiperkaya: kueriCari !== kueri,
      kedalamanKognitif: brillianceHasil.meta.kedalaman,
      domainKeahlian: brillianceHasil.meta.domainId,
      subteksIds: brillianceHasil.meta.subteksIds,
      modeSokratik: brillianceHasil.meta.modeSokratik,
      rencanaTool: brillianceHasil.meta.rencanaTool,
      pendampingan: pendampingHasil.mode,
      gayaRespons: gayaDipakai,
      memoriAktif: memoriDipakai,
      rujukanTerakhir: rujukanKonteks?.label || null,
      ukuranKonteksKerja: daftarRujukan({ kompartemen: speaker }).length,
    },
    anggaran: {
      batas,
      ruangInput,
      cadanganJawaban,
      persona: tokPersona,
      anchor: tokAnchor,
      ownerBond: tokBond,
      runtimeV3: tokRuntime,
      brillianceV3: tokBrilliance,
      authorsNote: tokAuthorsNote,
      presisi: tokPresisi,
      screenCtx: tokScreenCtx,
      memori: tokMemori,
      lorebook: tokLore,
      latihan: tokLatihan,
      pengetahuan: tokPengetahuan,
      riwayat: tokRiwayat,
      pesanTerbaru: tokTerbaru,
      total: totalTerpakai,
      persen: Math.min(100, Math.round((totalTerpakai / batas) * 100)),
    },
  };
}
