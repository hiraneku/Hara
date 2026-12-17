import { faseHarian, jamTenang, pilihanTenang, aturTenang } from './fase-harian.js?v=20261216024527';
/**
 * Beranda Paket 5.4 — Widget "Ringkasan Harian Adaptif" (Morning Briefing & Evening Wrap-Up)
 *
 * Fitur:
 *  - Otomatis adaptif terhadap fase waktu:
 *      • Morning Briefing (04:00–16:59): cuaca, agenda hari ini, fokus & carry-over + Intensi Pagi.
 *      • Evening Wrap-Up (17:00–03:59): progres Top 3 Fokus, tugas selesai, menit Pomodoro,
 *        kebiasaan harian, mood hari ini + Refleksi Malam 1-menit.
 *  - Saklar cepat Pagi ↔ Malam di header kartu agar user bisa meninjau kapan saja.
 *  - 1-ketuk "Simpan ke Jurnal": menyusun Markdown rapi -> blok asli Catatan Hara (heading,
 *    checklist todo, list, quote) bertag #jurnal & #ringkasan, lengkap dengan pencegahan duplikasi.
 *  - Sinergi 1-ketuk ke Sahabat Hara (Asisten) untuk briefing/refleksi interaktif.
 *  - 100% offline, menghormati privasi (catatan terkunci & sampah tidak pernah bocor).
 *  - Prefiks CSS terisolasi `.bh-rg-*` / `data-rg` (ringan 60fps).
 */

import { t as tr, bahasaSekarang } from '../core/i18n.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { cur } from '../core/router.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { state, save } from '../core/store.js?v=20261216024527';
import { punyaKunci } from '../notes/kunci.js?v=20261216024527';
import { makeNote } from '../notes/note-model.js?v=20261216024527';
import { openNote, findNote } from '../notes/model.js?v=20261216024527';
import { markdownKeBlokCatatan } from '../asisten/simpan-catatan.js?v=20261216024527';
import { bukaAsistenDenganPesan } from '../asisten/layar.js?v=20261216024527';
import { statusMesinLlm, jalankanInferensiLlm, pisahThinking } from '../asisten/mesin-llm.js?v=20261216024527';
import { karakterAktif } from '../asisten/karakter.js?v=20261216024527';
import { ambilRingkasanCuaca } from './beranda-cuaca.js?v=20261216024527';
import { rangkumAgenda } from './kalender-ringkas.js?v=20261216024527';
import { hitungProgresTugas, DAFTAR_MOOD } from './beranda-bento.js?v=20261216024527';
import {
  isoHariFokus, ambilSlotFokus, ringkasProgresFokus, cariCarryOverFokus,
} from './beranda-fokus.js?v=20261216024527';
import { ambilDaftarHabit } from './beranda-widget-ekstra.js?v=20261216024527';

const KUNCI_RINGKAS = 'hara.beranda.ringkas.v1';
const KUNCI_BENTO_FOKUS = 'hara.beranda.bento.fokus.v1';
const KUNCI_BENTO_MOOD = 'hara.beranda.bento.mood.v1';
const MAKS_TEKS_REFLEKSI = 320;
const MAKS_HARI_SIMPAN = 21;

const ICO = {
  sunrise: '<path d="M12 2v4M4.93 10.93l1.41 1.41M2 18h2M20 18h2M19.07 10.93l-1.41 1.41M22 22H2M8 18a4 4 0 0 1 8 0"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  journal: '<path d="M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M8 7h7M8 11h7M8 15h4"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
  check: '<path d="M5 13l4 4L19 7"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>',
  flame: '<path d="M12 3c2 3.2 5 5.6 5 9.5a5 5 0 0 1-10 0c0-2 .9-3.8 2-5 .3 1.4 1.3 2.2 2.2 2.2C10.5 7.6 11 5.2 12 3z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
};
const svg = (k, cls = 'bh-rg-ico') =>
  `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k] || ''}</svg>`;

function lokAktif() {
  const b = bahasaSekarang();
  return b === 'en' ? 'en-US' : b === 'ja' ? 'ja-JP' : 'id-ID';
}

function formatTanggalLengkap(d = new Date()) {
  try {
    return new Intl.DateTimeFormat(lokAktif(), {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    }).format(d);
  } catch {
    return isoHariFokus(d);
  }
}

/**
 * Tentukan mode adaptif: 'pagi' (04:00..16:59) atau 'malam' (17:00..03:59).
 */
export function tentukanModeRingkasan(sekarang = new Date()) {
  const jam = sekarang.getHours();
  return (jam >= 4 && jam < 17) ? 'pagi' : 'malam';
}

/* ── Penyimpanan Lokal Intensi Pagi, Refleksi Malam, & ID Jurnal Harian ── */
function bacaStore() {
  try {
    const raw = JSON.parse(localStorage.getItem(KUNCI_RINGKAS) || 'null');
    if (raw && typeof raw === 'object' && raw.hari && typeof raw.hari === 'object') {
      return { hari: raw.hari };
    }
  } catch {}
  return { hari: {} };
}

function tulisStore(store) {
  const kunci = Object.keys(store.hari || {}).sort().slice(-MAKS_HARI_SIMPAN);
  const baru = {};
  for (const k of kunci) baru[k] = store.hari[k];
  try { localStorage.setItem(KUNCI_RINGKAS, JSON.stringify({ hari: baru })); } catch {}
}

export function ambilCatatanRefleksiHari(hariIso = isoHariFokus()) {
  const store = bacaStore();
  const entri = store.hari[hariIso] || {};
  return {
    intensi: String(entri.intensi || '').slice(0, MAKS_TEKS_REFLEKSI),
    refleksi: String(entri.refleksi || '').slice(0, MAKS_TEKS_REFLEKSI),
    jurnalNoteId: String(entri.jurnalNoteId || ''),
  };
}

export function simpanCatatanRefleksiHari(hariIso = isoHariFokus(), patch = {}) {
  const store = bacaStore();
  const lama = ambilCatatanRefleksiHari(hariIso);
  const baru = {
    intensi: patch.intensi !== undefined ? String(patch.intensi || '').slice(0, MAKS_TEKS_REFLEKSI) : lama.intensi,
    refleksi: patch.refleksi !== undefined ? String(patch.refleksi || '').slice(0, MAKS_TEKS_REFLEKSI) : lama.refleksi,
    jurnalNoteId: patch.jurnalNoteId !== undefined ? String(patch.jurnalNoteId || '') : lama.jurnalNoteId,
  };
  store.hari[hariIso] = baru;
  tulisStore(store);
  return baru;
}

function bacaMenitPomodoroHari(hariIso) {
  try {
    const raw = JSON.parse(localStorage.getItem(KUNCI_BENTO_FOKUS) || 'null');
    if (raw && raw.hari === hariIso) {
      return {
        sesi: Math.max(0, Number(raw.sesiHari) || 0),
        menit: Math.max(0, Number(raw.menitHari) || 0),
      };
    }
  } catch {}
  return { sesi: 0, menit: 0 };
}

function bacaMoodHari(hariIso) {
  try {
    if (localStorage.getItem('hara.v1.ritme.enc')) return null;
    const raw = JSON.parse(localStorage.getItem(KUNCI_BENTO_MOOD) || 'null');
    const id = raw && typeof raw === 'object' ? String(raw[hariIso] || '') : '';
    const info = DAFTAR_MOOD.find(m => m.id === id) || null;
    return info ? { id: info.id, nama: tr(info.nama), warna: info.warna } : null;
  } catch { return null; }
}

/**
 * Kumpulkan seluruh snapshot data harian secara murni & aman (menghormati privasi).
 */
export function kumpulkanDataRingkasanHarian(sekarang = new Date(), opsi = {}) {
  const hariIso = isoHariFokus(sekarang);
  const notes = opsi.notes || state.notes || [];
  const cekTerlihat = opsi.cekTerlihat !== undefined ? opsi.cekTerlihat : n => !punyaKunci(n);

  let cuaca = null;
  try {
    const c = opsi.cuaca !== undefined ? opsi.cuaca : ambilRingkasanCuaca();
    // Sumber cuaca memberikan label berformat (atau --°), bukan selalu angka.
    const nilai = String(c?.detail?.suhu ?? c?.suhu ?? '').trim().replace(/\s*°C?$/i, '');
    if (nilai && Number.isFinite(Number(nilai))) {
      cuaca = {
        suhu: `${Math.round(Number(nilai))}°`,
        ket: String(c.ket || c.label || '').trim(),
        kota: String(c.namaKota || '').trim(),
      };
    }
  } catch {}

  let agenda = [], jumlahAgenda = 0, sorotan = null;
  if (Array.isArray(opsi.agenda)) {
    agenda = opsi.agenda;
    jumlahAgenda = agenda.length;
  } else {
    const info = rangkumAgenda('hari',sekarang);
    agenda = info.rows;
    jumlahAgenda = info.jumlah;
    sorotan = info.berikut;
  }

  const slotFokus = ambilSlotFokus(hariIso, { notes, cekTerlihat });
  const progFokus = ringkasProgresFokus(slotFokus);
  const carryOver = cariCarryOverFokus(hariIso);
  const tugas = hitungProgresTugas(notes, sekarang, cekTerlihat);
  const pomodoro = bacaMenitPomodoroHari(hariIso);
  const mood = bacaMoodHari(hariIso);

  const daftarHabit = ambilDaftarHabit();
  const habitSelesai = daftarHabit.filter(h => h.riwayat.includes(hariIso)).length;
  const habit = { selesai: habitSelesai, total: daftarHabit.length };

  const catatan = ambilCatatanRefleksiHari(hariIso);
  // Verifikasi apakah jurnalNoteId masih ada & tidak dihapus/terkunci
  let jurnalAktifId = '';
  if (catatan.jurnalNoteId) {
    const n = (notes || []).find(x => x && x.id === catatan.jurnalNoteId && !x.deletedAt);
    if (n && (!cekTerlihat || cekTerlihat(n))) jurnalAktifId = n.id;
  }

  return {
    hariIso,
    tanggalLengkap: formatTanggalLengkap(sekarang),
    modeOtomatis: tentukanModeRingkasan(sekarang),
    cuaca,
    agenda, jumlahAgenda, sorotan,
    slotFokus,
    progFokus,
    carryOver,
    tugas,
    pomodoro,
    mood,
    habit,
    intensi: catatan.intensi,
    refleksi: catatan.refleksi,
    jurnalNoteId: jurnalAktifId,
  };
}

/**
 * Susun Markdown Jurnal Harian terstruktur dari snapshot data harian.
 */
export function susunMarkdownJurnalHarian(data, mode = data?.modeOtomatis || 'malam') {
  const bagian = [];
  const header = mode === 'pagi'
    ? `## ${tr('Briefing Pagi')} — ${data.tanggalLengkap}`
    : `## ${tr('Rekap Harian')} — ${data.tanggalLengkap}`;
  bagian.push(header);

  const meta = [];
  if (data.cuaca) meta.push(`- **${tr('Cuaca')}:** ${data.cuaca.suhu}${data.cuaca.ket ? ` (${data.cuaca.ket})` : ''}${data.cuaca.kota ? ` · ${data.cuaca.kota}` : ''}`);
  if (data.mood) meta.push(`- **${tr('Suasana hati')}:** ${data.mood.nama}`);
  if (data.progFokus.terisi > 0) meta.push(`- **${tr('Top 3 Fokus')}:** ${data.progFokus.selesai}/${data.progFokus.terisi} (${data.progFokus.persen}%)`);
  if (data.tugas.total > 0) meta.push(`- **${tr('Tugas Catatan')}:** ${data.tugas.selesai}/${data.tugas.total} (${data.tugas.persen}%)`);
  if (data.pomodoro.menit > 0) meta.push(`- **${tr('Fokus Pomodoro')}:** ${data.pomodoro.menit} ${tr('mnt')} (${data.pomodoro.sesi} ${tr('sesi')})`);
  if (data.habit.selesai > 0) meta.push(`- **${tr('Kebiasaan Harian')}:** ${data.habit.selesai}/${data.habit.total}`);
  if (meta.length) bagian.push(meta.join('\n'));

  const fokusTerisi = (data.slotFokus || []).filter(Boolean);
  if (fokusTerisi.length) {
    bagian.push(`### ${tr('Top 3 Fokus Hari Ini')}\n` +
      fokusTerisi.map(f => `- [${f.selesai ? 'x' : ' '}] ${f.teks}`).join('\n'));
  }

  if (data.agenda && data.agenda.length) {
    bagian.push(`### ${tr('Agenda Hari Ini')}\n` +
      data.agenda.slice(0, 6).map(a => `- ${a.waktu ? `**${a.waktu}** — ` : ''}${a.judul}`).join('\n'));
  }

  if (data.intensi && data.intensi.trim()) {
    bagian.push(`### ${tr('Intensi Pagi')}\n> ${data.intensi.trim()}`);
  }

  if (data.refleksi && data.refleksi.trim()) {
    bagian.push(`### ${tr('Refleksi & Syukur')}\n> ${data.refleksi.trim()}`);
  }

  return bagian.join('\n\n');
}

/**
 * Simpan Ringkasan Harian sebagai Catatan Jurnal asli Hara (bertag #jurnal & #ringkasan).
 */
export function simpanRingkasanKeJurnal(sekarang = new Date(), opsi = {}) {
  const data = kumpulkanDataRingkasanHarian(sekarang, opsi);
  const mode = opsi.mode || data.modeOtomatis;
  const md = susunMarkdownJurnalHarian(data, mode);
  const blocks = markdownKeBlokCatatan(md);
  const judul = `${mode === 'pagi' ? tr('Briefing Pagi') : tr('Jurnal Harian')} · ${data.hariIso}`;

  if (!Array.isArray(state.notes)) state.notes = [];
  const baru = makeNote({
    title: judul,
    blocks,
    tags: ['jurnal', 'ringkasan'],
  });
  state.notes.unshift(baru);
  if (opsi.simpanStore !== false) {
    try { save(); } catch {}
  }
  simpanCatatanRefleksiHari(data.hariIso, { jurnalNoteId: baru.id });
  return { ok: true, noteId: baru.id, judul: baru.title, jumlahBlok: blocks.length };
}

/* ── Override Mode Manual Sementara (selama sesi) ── */
let modeOverride = ''; // '' = otomatis | 'pagi' | 'malam'

function modeAktif(sekarang = new Date()) {
  if (modeOverride === 'pagi' || modeOverride === 'malam') return modeOverride;
  return tentukanModeRingkasan(sekarang);
}

export function aturModeRingkasan(mode) {
  modeOverride = (mode === 'pagi' || mode === 'malam') ? mode : '';
  return modeOverride;
}

let cacheBriefingAi = { kunci: '', teks: '', sedangMuat: false };

/**
 * Susun Briefing Pagi / Rekap Malam AI 1-ketuk langsung di kartu Beranda (Tahap 3 Ambient AI).
 */
export async function buatBriefingAiInline(mode = modeAktif(), sekarang = new Date()) {
  const data = kumpulkanDataRingkasanHarian(sekarang);
  const md = susunMarkdownJurnalHarian(data, mode);
  const kar = karakterAktif();
  const st = statusMesinLlm();
  const kunci = `${data.hariIso}:${mode}`;

  if (!st.siapLlm) {
    const jmlAgenda = data.jumlahAgenda;
    const jmlFokus = data.progFokus.terisi;
    const selesaiFokus = data.progFokus.selesai;
    const teksFallback = mode === 'pagi'
      ? tr('{nama}: Selamat pagi! Hari ini ada {a} agenda dan {f} prioritas fokus. Mulai dari langkah paling ringan dulu agar ritmemu tetap tenang.', {
          nama: kar.nama, a: jmlAgenda, f: jmlFokus,
        })
      : tr('{nama}: Terima kasih sudah berjuang hari ini! Kamu menuntaskan {s}/{f} prioritas fokus. Istirahat yang cukup ya untuk esok hari.', {
          nama: kar.nama, s: selesaiFokus, f: jmlFokus,
        });
    cacheBriefingAi = { kunci, teks: teksFallback, sedangMuat: false };
    return { ok: true, teks: teksFallback, sumber: 'instan' };
  }

  const permintaan = cacheBriefingAi = { kunci, teks: '', sedangMuat: true };
  const instruksi = mode === 'pagi'
    ? 'Berikan Morning Briefing hangat & tajam dalam 3–4 kalimat (tanpa markdown panjang): soroti 1 prioritas utama hari ini dan 1 tips ritme tenang.'
    : 'Berikan Evening Wrap-Up hangat dalam 3–4 kalimat: apresiasi progres hari ini dan 1 saran ringan sebelum tidur.';
  const res = await jalankanInferensiLlm({
    pesan: [
      { role: 'system', content: `Kamu adalah ${kar.nama}, sahabat produktivitas di Hara. ${instruksi}` },
      { role: 'user', content: md.slice(0, 2200) },
    ],
  });
  const { jawaban } = pisahThinking(res.teks || '');
  const teks = jawaban.trim() || tr('Briefing AI siap dilanjutkan di layar Asisten.');
  if (cacheBriefingAi === permintaan) cacheBriefingAi = { kunci, teks, sedangMuat: false };
  return { ok: true, teks, sumber: 'llm', mesin: res.mesin || st.label };
}

export function ringkasWidgetHtml(_tema, sekarang = new Date()) {
  const data = kumpulkanDataRingkasanHarian(sekarang);
  const mode = modeAktif(sekarang);
  const fase = modeOverride || faseHarian(sekarang);
  const tenang = jamTenang(sekarang);
  const adalahPagi = mode === 'pagi';
  const judul = tenang && !modeOverride ? tr('Jam tenang') : fase === 'siang' ? tr('Progres siang')
    : fase === 'sore' ? tr('Prioritas sore') : adalahPagi ? tr('Briefing Pagi') : tr('Rekap Malam');

  const utama = data.sorotan || data.agenda[0];
  const agendaPertama = utama
    ? `${utama.waktu ? utama.waktu + ' · ' : ''}${utama.judul}`
    : tr('Jadwal lengang hari ini');

  const fokusTerbuka = (data.slotFokus || []).filter(x => x && !x.selesai).length;
  const labelFokusPagi = data.progFokus.terisi > 0
    ? tr('{n} fokus siap dikerjakan').replace('{n}', String(fokusTerbuka))
    : data.carryOver
      ? tr('{n} carry-over menunggu').replace('{n}', String(data.carryOver.daftar.length))
      : tr('Belum ada fokus disematkan');

  const isiUtama = adalahPagi ? `
    <div class="bh-rg-metrics is-pagi${data.cuaca ? '' : ' tanpa-cuaca'}">
      ${data.cuaca ? `<div class="bh-rg-m">
        <span class="bh-rg-mico">${svg('sun')}</span>
        <div class="bh-rg-mtxt">
          <b>${esc(data.cuaca.suhu)}</b>
          <small>${esc(data.cuaca.ket || data.cuaca.kota || tr('Cuaca'))}</small>
        </div>
      </div>` : ''}
      <div class="bh-rg-m">
        <span class="bh-rg-mico">${svg('cal')}</span>
        <div class="bh-rg-mtxt">
          <b>${esc(tr('{n} agenda').replace('{n}', String(data.jumlahAgenda)))}</b>
          <small>${esc(agendaPertama)}</small>
        </div>
      </div>
      <div class="bh-rg-m">
        <span class="bh-rg-mico">${svg('target')}</span>
        <div class="bh-rg-mtxt">
          <b>${esc(data.progFokus.terisi ? `${data.progFokus.selesai}/${data.progFokus.terisi}` : `${data.tugas.total} ${tr('tugas')}`)}</b>
          <small>${esc(labelFokusPagi)}</small>
        </div>
      </div>
    </div>
    <div class="bh-rg-prompt">
      <label class="bh-rg-lbl" for="bh-rg-intensi">${esc(tr('Intensi Pagi'))}</label>
      <input type="text" class="bh-rg-inp" id="bh-rg-intensi" data-rg-input="intensi" maxlength="${MAKS_TEKS_REFLEKSI}"
        value="${esc(data.intensi)}"
        placeholder="${esc(tr('Satu hal bermakna yang ingin kamu wujudkan hari ini…'))}">
    </div>` : `
    <div class="bh-rg-metrics is-malam">
      <div class="bh-rg-m">
        <span class="bh-rg-mico">${svg('target')}</span>
        <div class="bh-rg-mtxt">
          <b>${data.progFokus.terisi ? `${data.progFokus.selesai}/${data.progFokus.terisi}` : '0/3'}</b>
          <small>${esc(tr('Top 3 Fokus'))}</small>
        </div>
      </div>
      <div class="bh-rg-m">
        <span class="bh-rg-mico">${svg('check')}</span>
        <div class="bh-rg-mtxt">
          <b>${data.tugas.selesai}/${data.tugas.total}</b>
          <small>${esc(tr('Tugas selesai'))}</small>
        </div>
      </div>
      <div class="bh-rg-m">
        <span class="bh-rg-mico">${svg('clock')}</span>
        <div class="bh-rg-mtxt">
          <b>${data.pomodoro.menit} ${esc(tr('mnt'))}</b>
          <small>${esc(tr('Pomodoro'))}</small>
        </div>
      </div>
      <div class="bh-rg-m">
        <span class="bh-rg-mico">${svg('flame')}</span>
        <div class="bh-rg-mtxt">
          <b>${data.habit.selesai}/${data.habit.total}</b>
          <small>${esc(data.mood ? data.mood.nama : tr('Kebiasaan'))}</small>
        </div>
      </div>
    </div>
    <div class="bh-rg-prompt">
      <label class="bh-rg-lbl" for="bh-rg-refleksi">${esc(tr('Refleksi Malam'))}</label>
      <textarea class="bh-rg-ta" id="bh-rg-refleksi" data-rg-input="refleksi" rows="2" maxlength="${MAKS_TEKS_REFLEKSI}"
        placeholder="${esc(tr('Tulis 1 momen berkesan, pelajaran, atau hal yang kamu syukuri hari ini…'))}">${esc(data.refleksi)}</textarea>
    </div>`;

  const tombolJurnal = data.jurnalNoteId
    ? `<button type="button" class="bh-rg-btn pri" data-rg="buka-jurnal" data-note="${esc(data.jurnalNoteId)}">${svg('journal', 'bh-rg-bico')}<span>${esc(tr('Buka Jurnal Hari Ini'))}</span>${svg('arrow', 'bh-rg-bico')}</button>
       <button type="button" class="bh-rg-btn" data-rg="simpan-jurnal" title="${esc(tr('Simpan salinan terbaru ke Jurnal'))}">${svg('check', 'bh-rg-bico')}<span>${esc(tr('Simpan Lagi'))}</span></button>`
    : `<button type="button" class="bh-rg-btn pri" data-rg="simpan-jurnal">${svg('journal', 'bh-rg-bico')}<span>${esc(tr('Simpan ke Jurnal'))}</span></button>`;

  return `<section class="bh-kartu bh-ringkas mode-${mode}" id="bh-ringkas-card" data-hari="${data.hariIso}" data-fase="${fase}" data-tenang="${tenang}" aria-label="${esc(judul)}">
    <div class="bh-rg-head">
      <div class="bh-rg-title">
        <span class="bh-rg-badge-ico">${svg(adalahPagi ? 'sunrise' : 'moon')}</span>
        <div class="bh-rg-tmeta">
          <b>${esc(judul)}</b>
          <small>${esc(data.tanggalLengkap)}</small>
        </div>
      </div>
      <div class="bh-rg-seg" role="tablist" aria-label="${esc(tr('Mode ringkasan'))}">
        <button type="button" class="bh-rg-sbtn${!modeOverride ? ' on' : ''}" data-rg="mode" data-mode="auto" role="tab" aria-selected="${!modeOverride}">${esc(tr('Otomatis'))}</button>
        <button type="button" class="bh-rg-sbtn${modeOverride === 'pagi' ? ' on' : ''}" data-rg="mode" data-mode="pagi" role="tab" aria-selected="${modeOverride === 'pagi'}">${esc(tr('Pagi'))}</button>
        <button type="button" class="bh-rg-sbtn${modeOverride === 'malam' ? ' on' : ''}" data-rg="mode" data-mode="malam" role="tab" aria-selected="${modeOverride === 'malam'}">${esc(tr('Malam'))}</button>
      </div>
    </div>
    ${tenang && !modeOverride ? `<div class="bh-rg-fase">${tr('Waktunya beristirahat')}</div>`
      : fase === 'siang' ? `<div class="bh-rg-fase">${tr('Top 3 Fokus')} · ${data.progFokus.selesai}/${data.progFokus.terisi}<progress aria-label="${tr('Top 3 Fokus')}" value="${data.progFokus.selesai}" max="${data.progFokus.terisi || 3}"></progress></div>`
      : fase === 'sore' ? `<div class="bh-rg-fase">${tr('Sisa fokus: {n}',{n:fokusTerbuka})}<strong>${esc(data.slotFokus.find(x => x && !x.selesai)?.teks || '')}</strong></div>` : ''}
    ${isiUtama}
    <label class="bh-rg-tenang"><input type="checkbox" data-rg-tenang ${pilihanTenang() ? 'checked' : ''}><span>${tr('Senyapkan bel fokus')} · 22:00–06:00</span></label>
    ${(() => {
      const k = `${data.hariIso}:${mode}`;
      if (cacheBriefingAi.kunci !== k || (!cacheBriefingAi.sedangMuat && !cacheBriefingAi.teks)) return '';
      return `<div class="bh-rg-ai-box" style="margin-top:8px;padding:9px 11px;border-radius:12px;background:color-mix(in srgb,var(--accent,#3F6F5B) 12%,transparent);border:1px solid color-mix(in srgb,var(--accent,#3F6F5B) 26%,transparent);font-size:12.5px;line-height:1.45">
        ${cacheBriefingAi.sedangMuat ? esc(tr('Menyusun briefing AI…')) : esc(cacheBriefingAi.teks)}
      </div>`;
    })()}
    <div class="bh-rg-foot">
      <div class="bh-rg-acts">${tombolJurnal}</div>
      <div style="display:flex;gap:6px;align-items:center">
        <button type="button" class="bh-rg-btn" data-rg="briefing-ai-inline" title="${esc(tr('Briefing AI 1-Ketuk'))}">
          ${svg('spark', 'bh-rg-bico')}<span>${esc(tr('Briefing AI'))}</span>
        </button>
        <button type="button" class="bh-rg-btn" data-rg="bantu-ai" title="${esc(adalahPagi ? tr('Briefing bersama Asisten Hara') : tr('Refleksi bersama Asisten Hara'))}">
          <span>${esc(tr('Asisten'))}</span>
        </button>
      </div>
    </div>
  </section>`;
}

export function segarkanRingkasDOM(tema, opsi = {}) {
  const wadah = document.getElementById('bh-ringkas-wadah');
  if (!wadah) return;
  if (!opsi.paksa) {
    const aktif = document.activeElement;
    if (aktif && aktif.hasAttribute?.('data-rg-input')) return;
  }
  const aktif = document.activeElement;
  const kontrol = wadah.contains(aktif) ? aktif : null;
  wadah.innerHTML = ringkasWidgetHtml(tema);
  if (!opsi.paksa && kontrol) {
    const sama = [...wadah.querySelectorAll('[data-rg],[data-rg-tenang]')].find(el =>
      el.dataset.rg === kontrol.dataset.rg && el.dataset.mode === kontrol.dataset.mode);
    sama?.focus({preventScroll:true});
  }
}

let ringkasTerpasang = false;

export function pasangRingkasBeranda({ onBerandaBerubah } = {}) {
  if (ringkasTerpasang) return;
  ringkasTerpasang = true;
  document.addEventListener('bh-fokus-berubah', () => {
    cacheBriefingAi = { kunci:'', teks:'', sedangMuat:false };
    if (cur === 'home') segarkanRingkasDOM();
  });
  document.addEventListener('change', e => {
    if (!e.target.matches?.('[data-rg-tenang]')) return;
    if (!aturTenang(e.target.checked)) toast(tr('Pengaturan gagal disimpan'));
    document.dispatchEvent(new window.Event("bh-jam-tenang"));
    segarkanRingkasDOM(null,{paksa:true});
    document.querySelector('[data-rg-tenang]')?.focus({preventScroll:true});
  });
  document.addEventListener('hara-kunci-catatan', () => {
    cacheBriefingAi = { kunci:'', teks:'', sedangMuat:false };
    segarkanRingkasDOM(null,{paksa:true});
  });

  document.addEventListener('input', e => {
    const inp = e.target;
    if (!inp?.hasAttribute?.('data-rg-input') || cur !== 'home') return;
    const bidang = inp.getAttribute('data-rg-input');
    const hariIso = inp.closest('#bh-ringkas-card')?.dataset.hari || isoHariFokus();
    if (bidang === 'intensi') simpanCatatanRefleksiHari(hariIso, { intensi: inp.value });
    else if (bidang === 'refleksi') simpanCatatanRefleksiHari(hariIso, { refleksi: inp.value });
  });

  document.addEventListener('click', e => {
    const tombol = e.target.closest?.('[data-rg]');
    if (!tombol || cur !== 'home') return;
    const aksi = tombol.dataset.rg;

    if (aksi === 'mode') {
      const berubah = tombol.getAttribute('aria-selected') !== 'true';
      aturModeRingkasan(tombol.dataset.mode);
      segarkanRingkasDOM(null, { paksa: true });
      const kartu = document.getElementById('bh-ringkas-card');
      if (berubah) kartu?.classList.add('bh-ganti-fase');
      if (e.detail === 0) kartu?.querySelector('[aria-selected="true"]')?.focus({ preventScroll: true });
      return;
    }

    if (aksi === 'simpan-jurnal') {
      const res = simpanRingkasanKeJurnal(new Date(), { mode: modeAktif() });
      if (res && res.ok) {
        toast(tr('Ringkasan harian disimpan ke Jurnal Catatan'));
        segarkanRingkasDOM(null, { paksa: true });
        if (typeof onBerandaBerubah === 'function') onBerandaBerubah();
      }
      return;
    }

    if (aksi === 'buka-jurnal') {
      const id = tombol.dataset.note;
      if (id && findNote(id)) {
        openNote(id);
      } else {
        simpanCatatanRefleksiHari(isoHariFokus(), { jurnalNoteId: '' });
        segarkanRingkasDOM(null, { paksa: true });
      }
      return;
    }

    if (aksi === 'briefing-ai-inline') {
      const mode = modeAktif();
      const hariIso = isoHariFokus();
      cacheBriefingAi = { kunci: `${hariIso}:${mode}`, teks: '', sedangMuat: true };
      segarkanRingkasDOM(null, { paksa: true });
      buatBriefingAiInline(mode).then(() => {
        segarkanRingkasDOM(null, { paksa: true });
      }).catch(() => {
        cacheBriefingAi.sedangMuat = false;
        segarkanRingkasDOM(null, { paksa: true });
      });
      return;
    }

    if (aksi === 'bantu-ai') {
      const mode = modeAktif();
      const data = kumpulkanDataRingkasanHarian();
      const md = susunMarkdownJurnalHarian(data, mode);
      const pesan = mode === 'pagi'
        ? tr('Ini briefing pagiku hari ini. Bantu aku menyusun ritme kerja yang tenang & realistis:\n\n{ringkasan}').replace('{ringkasan}', md)
        : tr('Ini rekap hariku hari ini. Beri apresiasi singkat & 1 saran ringan untuk besok:\n\n{ringkasan}').replace('{ringkasan}', md);
      bukaAsistenDenganPesan(pesan);
    }
  });
}
