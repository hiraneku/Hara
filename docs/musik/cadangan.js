/* C10: Cadangan & Pulihkan Data Musik (Ekspor/Impor JSON).
   Mencadangkan metadata lagu (favorit, lirik, offset LRC, penanda, segmen loop,
   tempo, pitch, loop), daftar putar, EQ & preset kustom, efek, pengaturan, & riwayat
   tanpa menyertakan blob audio agar ukuran berkas tetap sangat ringan. */

import * as S from './simpan.js?v=20261211234926';
import * as D from './daftar.js?v=20261211234926';
import * as EQ from './eq.js?v=20261211234926';
import * as EF from './efek.js?v=20261211234926';
import * as R from './riwayat.js?v=20261211234926';
import * as M from './mesin.js?v=20261211234926';
import { ambilSet, ubahSet } from './set.js?v=20261211234926';
import {
  normalisasiAtur, normalisasiSegmenLoop, klampOffsetLirik,
  normalisasiEq, EQ_KUSTOM_MAKS, PENANDA_MAKS, SEGMEN_LOOP_MAKS,
} from './logika.js?v=20261211234926';

export const CADANGAN_JENIS = 'hara-musik-cadangan';
export const CADANGAN_VERSI = 1;

function kunciNamaArtis(nama, artis) {
  const n = String(nama || '').trim().toLocaleLowerCase();
  const a = String(artis || '').trim().toLocaleLowerCase();
  return n ? `${n}|${a}` : '';
}

function ringkasLagu(x) {
  const atur = normalisasiAtur(x.atur || x, x.durasi || 0);
  return {
    id: x.id,
    nama: x.nama || '',
    artis: x.artis || '',
    album: x.album || '',
    durasi: Number(x.durasi) || 0,
    favorit: !!x.favorit,
    metaKustom: !!x.metaKustom,
    lirikLrc: typeof x.lirikLrc === 'string' ? x.lirikLrc : '',
    lirikOffset: klampOffsetLirik(x.lirikOffset),
    penandaPosisi: Array.isArray(x.penandaPosisi) ? x.penandaPosisi.slice(0, PENANDA_MAKS) : [],
    segmenLoop: normalisasiSegmenLoop(x.segmenLoop, x.durasi || 36000),
    tempo: atur.tempo,
    pitch: atur.pitch,
    loop: atur.loop,
    posisi: atur.posisi,
    atur,
  };
}

export function buatObjekCadangan() {
  const lagu = S.daftarLagu().map(ringkasLagu);
  return {
    jenis: CADANGAN_JENIS,
    versi: CADANGAN_VERSI,
    dibuat: new Date().toISOString(),
    laguMeta: lagu,
    daftarPutar: D.semuaDaftar(),
    eq: EQ.ambilEq(),
    efek: {
      nilai: EF.ambilEfek(),
      bypass: EF.ambilBypassEfek(),
    },
    set: ambilSet(),
    riwayat: {
      aktif: R.riwayatAktif(),
      entri: R.ambilRiwayat().slice().reverse(),
    },
  };
}

export function eksporJsonCadangan() {
  return JSON.stringify(buatObjekCadangan(), null, 2);
}

export function namaBerkasCadangan(tanggal = new Date()) {
  const y = tanggal.getFullYear();
  const m = String(tanggal.getMonth() + 1).padStart(2, '0');
  const d = String(tanggal.getDate()).padStart(2, '0');
  return `hara-musik-cadangan-${y}${m}${d}.json`;
}

export function unduhCadanganMusik() {
  const json = eksporJsonCadangan();
  const nama = namaBerkasCadangan();
  if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && typeof document !== 'undefined') {
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nama;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch {} }, 1000);
  }
  return { nama, ukuran: json.length };
}

export function validasiCadangan(masuk) {
  let obj = masuk;
  if (typeof masuk === 'string') {
    try { obj = JSON.parse(masuk); } catch {
      return { ok: false, alasan: 'Berkas JSON tidak valid atau rusak.' };
    }
  }
  if (!obj || typeof obj !== 'object') {
    return { ok: false, alasan: 'Format cadangan Musik tidak dikenali.' };
  }
  if (obj.jenis !== CADANGAN_JENIS) {
    return { ok: false, alasan: 'Berkas ini bukan cadangan data Musik Hara.' };
  }
  if (!Number.isInteger(obj.versi) || obj.versi < 1 || obj.versi > CADANGAN_VERSI) {
    return { ok: false, alasan: 'Versi cadangan Musik tidak didukung.' };
  }
  return { ok: true, data: obj };
}

function gabungPenanda(lama, baru, durasi) {
  const hasil = Array.isArray(lama) ? lama.slice() : [];
  const ada = new Set(hasil.map(p => `${Math.round((p.detik || 0) * 10)}|${p.nama || p.label || ''}`));
  for (const p of (Array.isArray(baru) ? baru : [])) {
    const d = Number(p?.detik);
    if (!Number.isFinite(d) || d < 0) continue;
    const detik = durasi > 0 ? Math.min(d, durasi) : d;
    const nama = String(p?.nama || p?.label || '').trim().slice(0, 60);
    const k = `${Math.round(detik * 10)}|${nama}`;
    if (!ada.has(k)) { hasil.push({ detik, nama }); ada.add(k); }
  }
  return hasil.sort((a, b) => a.detik - b.detik).slice(0, PENANDA_MAKS);
}

function gabungSegmen(lama, baru, durasi) {
  const d = durasi > 0 ? durasi : 36000;
  const hasil = normalisasiSegmenLoop(lama, d);
  const byId = new Set(hasil.map(s => s.id));
  const byRentang = new Set(hasil.map(s => `${s.nama.toLocaleLowerCase()}|${s.a}|${s.b}`));
  for (const s of normalisasiSegmenLoop(baru, d)) {
    const k = `${s.nama.toLocaleLowerCase()}|${s.a}|${s.b}`;
    if (!byId.has(s.id) && !byRentang.has(k) && hasil.length < SEGMEN_LOOP_MAKS) {
      hasil.push(s);
      byId.add(s.id);
      byRentang.add(k);
    }
  }
  return hasil;
}

export function pulihkanCadangan(masuk, { mode = 'gabung' } = {}) {
  const cek = validasiCadangan(masuk);
  if (!cek.ok) return cek;
  const data = cek.data;
  const timpa = mode === 'timpa';

  /* 1. Metadata lagu: cocokkan by id, lalu fallback nama+artis. */
  const lokal = S.daftarLagu();
  const byId = new Map(lokal.map(x => [x.id, x]));
  const byKunci = new Map();
  for (const x of lokal) {
    const k = kunciNamaArtis(x.nama, x.artis);
    if (k && !byKunci.has(k)) byKunci.set(k, x);
  }
  const petaId = new Map();
  let laguCocok = 0;

  if (Array.isArray(data.laguMeta)) {
    for (const m of data.laguMeta) {
      if (!m || typeof m !== 'object') continue;
      const target = byId.get(m.id) || byKunci.get(kunciNamaArtis(m.nama, m.artis));
      if (!target) continue;
      petaId.set(m.id, target.id);
      laguCocok++;
      const penandaMasuk = Array.isArray(m.penandaPosisi) ? m.penandaPosisi : m.penanda;
      const lirikMasuk = typeof m.lirikLrc === 'string' ? m.lirikLrc : m.lirik;
      const aturMasuk = m.atur && typeof m.atur === 'object' ? m.atur : m;
      const aturBersih = normalisasiAtur(aturMasuk, target.durasi || m.durasi || 0);
      const patch = {
        favorit: timpa ? !!m.favorit : (!!target.favorit || !!m.favorit),
        lirikOffset: timpa
          ? klampOffsetLirik(m.lirikOffset)
          : (target.lirikOffset ? target.lirikOffset : klampOffsetLirik(m.lirikOffset)),
        penandaPosisi: timpa
          ? gabungPenanda([], penandaMasuk, target.durasi)
          : gabungPenanda(target.penandaPosisi, penandaMasuk, target.durasi),
        segmenLoop: timpa
          ? normalisasiSegmenLoop(m.segmenLoop, target.durasi || 36000)
          : gabungSegmen(target.segmenLoop, m.segmenLoop, target.durasi),
      };
      if (typeof lirikMasuk === 'string' && (timpa || (!target.lirikLrc && lirikMasuk))) {
        patch.lirikLrc = lirikMasuk;
      }
      if (m.metaKustom && (timpa || !target.metaKustom)) {
        if (typeof m.nama === 'string' && m.nama.trim()) patch.nama = m.nama.trim();
        if (typeof m.artis === 'string') patch.artis = m.artis;
        if (typeof m.album === 'string') patch.album = m.album;
        patch.metaKustom = true;
      }
      S.perbaruiLagu(target.id, patch);
      const aturLokal = S.aturLagu(target.id);
      const lokalDefault = Math.abs((aturLokal.tempo ?? 1) - 1) <= 0.005
        && Math.abs(aturLokal.pitch ?? 0) <= 0.005
        && !aturLokal.loop?.aktif
        && aturLokal.loop?.a === null
        && aturLokal.loop?.b === null;
      if (timpa || lokalDefault) {
        S.simpanAtur(target.id, aturBersih);
      }
    }
  }

  /* 2. Daftar putar: petakan ID lama -> ID lokal yang cocok. */
  let daftarPulih = 0;
  if (Array.isArray(data.daftarPutar)) {
    const daftarDipeta = data.daftarPutar.map(d => ({
      ...d,
      lagu: Array.isArray(d?.lagu) ? d.lagu.map(id => petaId.get(id) || id) : [],
    }));
    daftarPulih = D.pulihkanDaftar(daftarDipeta, timpa ? 'timpa' : 'gabung');
  }

  /* 3. EQ & preset kustom. */
  let eqKustom = 0;
  if (data.eq && typeof data.eq === 'object') {
    const eqMasuk = normalisasiEq(data.eq);
    if (timpa) {
      const hasil = EQ.ubahEq(eqMasuk);
      M.setEq(hasil);
      eqKustom = hasil.kustom.length;
    } else {
      const kini = EQ.ambilEq();
      const gabung = kini.kustom.slice();
      const namaAda = new Set(gabung.map(k => k.nama.toLocaleLowerCase()));
      for (const item of eqMasuk.kustom) {
        if (!namaAda.has(item.nama.toLocaleLowerCase()) && gabung.length < EQ_KUSTOM_MAKS) {
          gabung.push(item);
          namaAda.add(item.nama.toLocaleLowerCase());
        }
      }
      const hasil = EQ.ubahEq({ ...eqMasuk, kustom: gabung });
      M.setEq(hasil);
      eqKustom = hasil.kustom.length;
    }
  }

  /* 4. Efek DSP + bypass. */
  if (data.efek && typeof data.efek === 'object') {
    EF.pulihkanEfek(data.efek.nilai || data.efek, !!data.efek.bypass);
  }

  /* 5. Pengaturan pemutar. */
  if (data.set && typeof data.set === 'object') {
    const baru = ubahSet(data.set);
    M.aturNormalisasiKenyaringan(baru.normalisasiKenyaringan);
    M.aturKeluaranAudio({ volumeApp: baru.volumeApp, balance: baru.balance, audioMono: baru.audioMono });
  }

  /* 6. Riwayat pemutaran. */
  let riwayatPulih = 0;
  if (data.riwayat && typeof data.riwayat === 'object') {
    const entriDipeta = Array.isArray(data.riwayat.entri)
      ? data.riwayat.entri.map(e => (e && typeof e.id === 'string' ? { ...e, id: petaId.get(e.id) || e.id } : e))
      : [];
    riwayatPulih = R.pulihkanRiwayat({ aktif: data.riwayat.aktif, entri: entriDipeta }, timpa ? 'timpa' : 'gabung');
  }

  M.beritahu('atur');
  return { ok: true, laguCocok, daftar: daftarPulih, eqKustom, riwayat: riwayatPulih };
}
