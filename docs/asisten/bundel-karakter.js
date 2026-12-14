/* Ekspor & Impor Bundel Utuh Karakter (.hara-char.json — Fase 6.4):
   Mengemas 1 karakter kompleks beserta seluruh jiwa & latihannya ke dalam 1 berkas JSON portabel:
   - Definisi karakter (kompatibel Character Card V2 standar)
   - Lab Latihan (Exemplar Bank, Lorebook Multi-Turn, Kurikulum, & Skill Playbooks)
   - Setelan Suara Lokal (kecepatan, nada, auto-baca)
   - Memori Episodik karakter (opsional, default aktif) & Profil User (opsional, default mati demi privasi) */

import {
  karakterById, karakterAktif, eksporCharacterCardV2, imporCharacterCardV2,
  simpanKarakter, hapusKarakter,
} from './karakter.js?v=20261214233112';
import {
  eksporDataLatihanKarakter, imporDataLatihanKarakter,
} from './latihan.js?v=20261214233112';
import {
  daftarEpisodik, tambahEpisodikManual, daftarProfilUser, tambahFaktaUser,
} from './memori.js?v=20261214233112';
import {
  ambilSetelanSuara, simpanSetelanSuara,
} from './suara.js?v=20261214233112';
import { hitungJumlahSprite } from './ekspresi.js?v=20261214233112';

export const BUNDEL_SPEC = 'hara_character_bundle_v1';

export function eksporBundelKarakter(karakterId = '', {
  sertakanMemoriEpisodik = true,
  sertakanProfilUser = false,
} = {}) {
  const k = karakterId ? karakterById(karakterId) : karakterAktif();
  const cardV2 = eksporCharacterCardV2(k);
  const latihan = eksporDataLatihanKarakter(k.id);
  const suara = ambilSetelanSuara(k.id);
  const episodik = sertakanMemoriEpisodik
    ? daftarEpisodik(k.id).map(e => ({
        judul: e.judul,
        ringkasan: e.ringkasan,
        terkunci: Boolean(e.terkunci),
        dibuat: e.dibuat,
      }))
    : [];
  const profilUser = sertakanProfilUser
    ? daftarProfilUser().map(p => ({
        kategori: p.kategori,
        isi: p.isi,
        terkunci: Boolean(p.terkunci),
      }))
    : [];

  return {
    /* Kompatibel dengan pembaca Character Card V2 sekaligus membawa paket lengkap Hara */
    ...cardV2,
    haraBundleSpec: BUNDEL_SPEC,
    exportedAt: new Date().toISOString(),
    haraBundle: {
      latihan,
      suara,
      episodik,
      profilUser,
      statistik: {
        exemplar: latihan.exemplar.length,
        lorebook: latihan.lorebook.length,
        dokumen: latihan.kurikulum.dokumen.length,
        playbook: latihan.playbookKustom.length,
        episodik: episodik.length,
        profilUser: profilUser.length,
        sprite: hitungJumlahSprite(k),
        sapaanAlternatif: (k.sapaanAlternatif || []).length,
      },
    },
  };
}

export function imporBundelKarakter(input, {
  sertakanMemori = true,
  sertakanProfilUser = false,
  targetKarakterId = '',
} = {}) {
  let obj = input;
  if (typeof input === 'string') {
    obj = JSON.parse(input);
  }
  if (!obj || typeof obj !== 'object') {
    throw new Error('Berkas bundel karakter tidak valid.');
  }

  /* 1. Impor definisi karakter (baik buat baru atau timpa karakter tujuan) */
  const resKar = imporCharacterCardV2(obj);
  if (!resKar?.ok || !resKar.karakter) {
    return { ok: false, galat: resKar?.galat || 'Gagal mengimpor karakter.' };
  }
  let karakter = resKar.karakter;
  if (targetKarakterId && targetKarakterId !== karakter.id) {
    const tmp = karakter;
    const hasilTimpa = simpanKarakter(targetKarakterId, {
      nama: tmp.nama,
      tagline: tmp.tagline,
      peran: tmp.peran,
      backstory: tmp.backstory,
      aksen: tmp.aksen,
      avatar: tmp.avatar,
      dimensi: tmp.dimensi,
      panggilanUser: tmp.panggilanUser,
      gayaBicara: tmp.gayaBicara,
      contohDialog: tmp.contohDialog,
      personaAnchor: tmp.personaAnchor,
      authorsNote: tmp.authorsNote,
      relasi: tmp.relasi,
      sapaanAlternatif: tmp.sapaanAlternatif,
    });
    if (hasilTimpa) {
      hapusKarakter(tmp.id);
      karakter = hasilTimpa;
    }
  }

  const bundle = obj.haraBundle && typeof obj.haraBundle === 'object' ? obj.haraBundle : null;
  const stats = {
    exemplar: 0,
    lorebook: 0,
    dokumen: 0,
    playbook: 0,
    episodik: 0,
    profilUser: 0,
  };

  if (bundle) {
    /* 2. Impor Training Lab (Exemplar, Lorebook Multi-Turn, Kurikulum, Playbook) */
    if (bundle.latihan && typeof bundle.latihan === 'object') {
      const sLat = imporDataLatihanKarakter(karakter.id, bundle.latihan, { timpa: Boolean(targetKarakterId) });
      stats.exemplar = sLat.exemplar;
      stats.lorebook = sLat.lorebook;
      stats.dokumen = sLat.dokumen;
      stats.playbook = sLat.playbook;
    }

    /* 3. Impor Setelan Suara Lokal */
    if (bundle.suara && typeof bundle.suara === 'object') {
      simpanSetelanSuara(karakter.id, {
        rate: bundle.suara.rate,
        pitch: bundle.suara.pitch,
        autoBacakan: bundle.suara.autoBacakan,
      });
    }

    /* 4. Impor Memori Episodik (opsional) */
    if (sertakanMemori && Array.isArray(bundle.episodik)) {
      for (const ep of bundle.episodik.slice(0, 60)) {
        if (!ep || typeof ep !== 'object' || !ep.ringkasan) continue;
        const ok = tambahEpisodikManual({
          judul: String(ep.judul || 'Memori'),
          ringkasan: String(ep.ringkasan),
          karakterId: karakter.id,
          terkunci: Boolean(ep.terkunci),
        });
        if (ok) stats.episodik++;
      }
    }

    /* 5. Impor Profil User (hanya jika diminta eksplisit saat pemulihan cadangan pribadi) */
    if (sertakanProfilUser && Array.isArray(bundle.profilUser)) {
      for (const pf of bundle.profilUser.slice(0, 60)) {
        if (!pf || typeof pf !== 'object' || !pf.isi) continue;
        const ok = tambahFaktaUser({
          kategori: pf.kategori || 'preferensi',
          isi: String(pf.isi),
          terkunci: Boolean(pf.terkunci),
        });
        if (ok) stats.profilUser++;
      }
    }
  }

  return {
    ok: true,
    formatBundel: Boolean(bundle && obj.haraBundleSpec === BUNDEL_SPEC),
    karakter,
    statistik: stats,
  };
}
