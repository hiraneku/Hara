import { ajakanKosong } from './kosong.js?v=20261216024527';
/**
 * Beranda Paket 5.2 — Widget "Top 3 Fokus Hari Ini" (Daily Focus Pin)
 *
 * Fitur:
 *  - Tepat 3 prioritas utama harian (#1, #2, #3) dengan edit inline & centang 1-ketuk.
 *  - Progress bar halus + badge perayaan lembut saat semua fokus terisi tuntas.
 *  - Smart Carry-Over lintas hari: tawarkan 1-ketuk membawa fokus kemarin yang belum
 *    selesai ke hari ini (atau abaikan).
 *  - Tarik 1-ketuk dari Tugas Catatan Hara (menghormati privasi/catatan terkunci) dengan
 *    sinkronisasi centang 2-arah ke blok `todo` asli.
 *  - Sinergi 1-ketuk ke Sahabat Hara (Asisten) untuk memecah langkah fokus aktif.
 *  - 7 titik ritme konsistensi 7 hari terakhir + pelacak streak tuntas.
 *  - Prefiks CSS terisolasi `.bh-f3-*` / `data-f3` (bebas bentrok, ringan 60fps).
 */

import { t as tr, bahasaSekarang } from '../core/i18n.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { cur } from '../core/router.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { state, save, onAfterSave } from '../core/store.js?v=20261216024527';
import { punyaKunci } from '../notes/kunci.js?v=20261216024527';
import { plainText } from '../notes/note-model.js?v=20261216024527';
import { aksiAgenda } from './aksi-agenda.js?v=20261216024527';
import { tenggatBlok } from '../notes/pengingat.js?v=20261216024527';
import { openNote } from '../notes/model.js?v=20261216024527';
import { bukaAsistenDenganPesan } from '../asisten/layar.js?v=20261216024527';

const KUNCI_TOP3 = 'hara.beranda.top3.v1';
const MAKS_SLOT = 3;
const MAKS_TEKS = 96;
const MAKS_HARI_RIWAYAT = 21;

const ICO = {
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>',
  check: '<path d="M5 13l4 4L19 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  carry: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 8v4l2.5 1.5"/>',
  note: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
  inbox: '<path d="M4 13V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8"/><path d="M4 13h4l2 3h4l2-3h4v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/>',
  play: '<path d="M7 5v14l12-7z" fill="currentColor" stroke="none"/>',
};
const svg = (k, cls = 'bh-f3-ico') =>
  `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k] || ''}</svg>`;

export function isoHariFokus(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const t = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${t}`;
}

function geserHariIso(iso, delta) {
  const [y, m, t] = String(iso).split('-').map(Number);
  return isoHariFokus(new Date(y, (m || 1) - 1, (t || 1) + delta));
}

function lokAktif() {
  const b = bahasaSekarang();
  return b === 'en' ? 'en-US' : b === 'ja' ? 'ja-JP' : 'id-ID';
}

function normalisasiItem(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const teks = String(raw.teks || '').trim().slice(0, MAKS_TEKS);
  if (!teks) return null;
  const out = {
    teks,
    selesai: !!raw.selesai,
    bawaan: !!raw.bawaan,
  };
  if (raw.noteId && raw.blockId) {
    out.noteId = String(raw.noteId);
    out.blockId = String(raw.blockId);
  }
  return out;
}

function bacaStore() {
  try {
    const raw = JSON.parse(localStorage.getItem(KUNCI_TOP3) || 'null');
    if (raw && typeof raw === 'object' && raw.hari && typeof raw.hari === 'object') {
      return {
        hari: raw.hari,
        abaikanCarry: raw.abaikanCarry && typeof raw.abaikanCarry === 'object' ? raw.abaikanCarry : {},
      };
    }
  } catch {}
  return { hari: {}, abaikanCarry: {} };
}

function tulisStore(store, beriTahu = true) {
  // Pangkas riwayat lama agar localStorage tetap super ramping
  const kunciHari = Object.keys(store.hari || {}).sort().slice(-MAKS_HARI_RIWAYAT);
  const hariBaru = {};
  for (const k of kunciHari) hariBaru[k] = store.hari[k];
  const kunciAbai = Object.keys(store.abaikanCarry || {}).sort().slice(-7);
  const abaiBaru = {};
  for (const k of kunciAbai) abaiBaru[k] = true;
  try {
    localStorage.setItem(KUNCI_TOP3, JSON.stringify({ hari: hariBaru, abaikanCarry: abaiBaru }));
    if (beriTahu) queueMicrotask(() => document.dispatchEvent(new window.Event('bh-fokus-berubah')));
  } catch {}
}

function pastikanSlot3(arr) {
  const out = [null, null, null];
  if (Array.isArray(arr)) {
    for (let i = 0; i < MAKS_SLOT; i++) out[i] = normalisasiItem(arr[i]);
  }
  return out;
}

/**
 * Sinkronkan status `checked` dari Catatan bila fokus tertaut ke blok todo yang terlihat.
 */
const terlihat = n => !punyaKunci(n);
function sumberAktif(n, cek = terlihat) {
  return n && !n.locked && !n.trashed && !n.trashedAt && !n.deletedAt && !n.archived && (!cek || cek(n));
}

function sinkronDariCatatan(slot, notes = state.notes || [], cekTerlihat = terlihat) {
  let berubah = false;
  slot.forEach((item,i) => {
    if (!item?.noteId) return;
    const note = notes.find(n => n?.id === item.noteId);
    const blok = sumberAktif(note,cekTerlihat) && note.blocks?.find(b => b?.id === item.blockId && b.type === 'todo');
    const teks = blok && plainText({blocks:[blok]}).trim().slice(0,MAKS_TEKS);
    if (!teks) {
      slot[i] = null;
      berubah = true;
    } else if (item.teks !== teks || item.selesai !== !!blok.meta?.checked) {
      item.teks = teks;
      item.selesai = !!blok.meta?.checked;
      berubah = true;
    }
  });
  return berubah;
}

/**
 * Ambil 3 slot fokus untuk tanggal tertentu (default hari ini).
 */
export function ambilSlotFokus(hariIso = isoHariFokus(), opsi = {}) {
  const store = bacaStore();
  const slot = pastikanSlot3(store.hari[hariIso]);
  if (opsi.sinkronCatatan !== false) {
    const berubah = sinkronDariCatatan(slot, opsi.notes, opsi.cekTerlihat);
    if (berubah) {
      store.hari[hariIso] = slot;
      tulisStore(store,false);
    }
  }
  return slot;
}

/**
 * Hitung ringkasan progres fokus harian.
 */
export function ringkasProgresFokus(slot) {
  const daftar = (slot || []).filter(Boolean);
  const terisi = daftar.length;
  const selesai = daftar.filter(x => x.selesai).length;
  const persen = terisi > 0 ? Math.round((selesai / terisi) * 100) : 0;
  const tuntasSemua = terisi > 0 && selesai === terisi;
  return { terisi, selesai, persen, tuntasSemua };
}

/**
 * Simpan atau perbarui 1 slot fokus (indeks 0..2).
 */
export function simpanSlotFokus(indeks, teks, opsi = {}, hariIso = isoHariFokus()) {
  if (indeks < 0 || indeks >= MAKS_SLOT) return null;
  const bersih = String(teks || '').trim().slice(0, MAKS_TEKS);
  if (!bersih) return null;
  const store = bacaStore();
  const slot = pastikanSlot3(store.hari[hariIso]);
  const lama = slot[indeks];
  const item = {
    teks: bersih,
    selesai: typeof opsi.selesai === 'boolean' ? opsi.selesai : !!(lama && lama.selesai),
    bawaan: typeof opsi.bawaan === 'boolean' ? opsi.bawaan : !!(lama && lama.bawaan),
  };
  if (opsi.noteId && opsi.blockId) {
    item.noteId = String(opsi.noteId);
    item.blockId = String(opsi.blockId);
  } else if (lama && lama.noteId && lama.blockId && lama.teks === bersih) {
    item.noteId = lama.noteId;
    item.blockId = lama.blockId;
  }
  slot[indeks] = item;
  store.hari[hariIso] = slot;
  tulisStore(store);
  return item;
}

/**
 * Toggle selesai/belum pada slot fokus + sinkron 2-arah ke blok todo Catatan jika tertaut.
 */
export function toggleSlotFokus(indeks, hariIso = isoHariFokus(), opsi = {}) {
  if (indeks < 0 || indeks >= MAKS_SLOT) return null;
  const store = bacaStore();
  const slot = pastikanSlot3(store.hari[hariIso]);
  sinkronDariCatatan(slot, opsi.notes, opsi.cekTerlihat);
  const item = slot[indeks];
  if (!item) return null;
  item.selesai = !item.selesai;
  store.hari[hariIso] = slot;
  tulisStore(store);

  let catatanIkutBerubah = false;
  if (item.noteId && item.blockId) {
    const notes = opsi.notes || state.notes || [];
    const cekTerlihat = opsi.cekTerlihat !== undefined ? opsi.cekTerlihat : terlihat;
    const note = notes.find(n => n && n.id === item.noteId && !n.deletedAt && !n.archived);
    if (note && (!cekTerlihat || cekTerlihat(note))) {
      const blok = (note.blocks || []).find(b => b && b.id === item.blockId && b.type === 'todo');
      if (blok) {
        if (!blok.meta) blok.meta = {};
        blok.meta.checked = item.selesai;
        if (item.selesai) blok.meta.done = Date.now();
        else delete blok.meta.done;
        note.updated = Date.now();
        catatanIkutBerubah = true;
        if (opsi.simpanCatatan !== false) {
          try { save(); } catch {}
        }
      }
    }
  }
  return { item, slot, catatanIkutBerubah, progres: ringkasProgresFokus(slot) };
}

/**
 * Kosongkan 1 slot fokus (indeks 0..2).
 */
export function hapusSlotFokus(indeks, hariIso = isoHariFokus()) {
  if (indeks < 0 || indeks >= MAKS_SLOT) return false;
  const store = bacaStore();
  const slot = pastikanSlot3(store.hari[hariIso]);
  if (!slot[indeks]) return false;
  slot[indeks] = null;
  store.hari[hariIso] = slot;
  tulisStore(store);
  return true;
}

/**
 * Cari fokus belum selesai dari hari sebelumnya (maks 7 hari ke belakang) untuk Carry-Over.
 * Hanya muncul jika hari ini masih ada slot kosong & user belum mengabaikannya hari ini.
 */
export function cariCarryOverFokus(hariIso = isoHariFokus()) {
  const store = bacaStore();
  if (store.abaikanCarry?.[hariIso]) return null;
  const slotHariIni = pastikanSlot3(store.hari[hariIso]);
  const sisaKosong = slotHariIni.filter(x => !x).length;
  if (sisaKosong <= 0) return null;

  const teksSudahAda = new Set(slotHariIni.filter(Boolean).map(x => x.teks.toLowerCase()));
  for (let mundur = 1; mundur <= 7; mundur++) {
    const tglLalu = geserHariIso(hariIso, -mundur);
    const slotLalu = pastikanSlot3(store.hari[tglLalu]);
    sinkronDariCatatan(slotLalu);
    const terisiLalu = slotLalu.filter(Boolean);
    if (!terisiLalu.length) continue;
    const belum = terisiLalu.filter(x => !x.selesai && !teksSudahAda.has(x.teks.toLowerCase()));
    if (belum.length) {
      return {
        dariHari: tglLalu,
        kemarin: mundur === 1,
        daftar: belum.slice(0, sisaKosong),
      };
    }
    break; // berhenti pada hari terisi terakhir jika semuanya sudah tuntas
  }
  return null;
}

/**
 * Bawa fokus belum selesai dari hari sebelumnya ke slot kosong hari ini.
 */
export function terapkanCarryOverFokus(hariIso = isoHariFokus()) {
  const carry = cariCarryOverFokus(hariIso);
  if (!carry || !carry.daftar.length) return 0;
  const store = bacaStore();
  const slot = pastikanSlot3(store.hari[hariIso]);
  let masuk = 0;
  for (const item of carry.daftar) {
    const idxKosong = slot.findIndex(x => !x);
    if (idxKosong < 0) break;
    slot[idxKosong] = {
      teks: item.teks,
      selesai: false,
      bawaan: true,
      ...(item.noteId && item.blockId ? { noteId: item.noteId, blockId: item.blockId } : {}),
    };
    masuk++;
  }
  store.hari[hariIso] = slot;
  store.abaikanCarry[hariIso] = true;
  tulisStore(store);
  return masuk;
}

export function abaikanCarryOverFokus(hariIso = isoHariFokus()) {
  const store = bacaStore();
  store.abaikanCarry[hariIso] = true;
  tulisStore(store);
}

/**
 * Ambil saran tugas terbuka dari Catatan Hara (menghormati privasi / catatan terkunci).
 * Prioritas: tugas bertenggat hari ini/terlambat -> catatan dipin -> terbaru.
 */
export function ambilSaranTugasFokus(
  notes = state.notes || [],
  sekarang = new Date(),
  cekTerlihat = terlihat,
  hariIso = isoHariFokus(sekarang),
) {
  const slotAktif = ambilSlotFokus(hariIso, { sinkronCatatan: false });
  const sudahBlock = new Set(slotAktif.filter(x => x?.blockId).map(x => `${x.noteId}:${x.blockId}`));
  const sudahTeks = new Set(slotAktif.filter(Boolean).map(x => x.teks.toLowerCase()));

  const awal = new Date(sekarang.getFullYear(), sekarang.getMonth(), sekarang.getDate()).getTime();
  const batasHari = awal + 86400000 - 1;
  const kandidat = [];

  for (const n of (notes || [])) {
    if (!sumberAktif(n,cekTerlihat)) continue;
    for (const b of (n.blocks || [])) {
      if (!b?.id || b.type !== 'todo') continue;
      if (b.meta && b.meta.checked) continue;
      const teks = plainText({ blocks: [b] }).trim().slice(0, MAKS_TEKS);
      if (!teks) continue;
      const kunci = `${n.id}:${b.id}`;
      if (sudahBlock.has(kunci) || sudahTeks.has(teks.toLowerCase())) continue;

      const tg = tenggatBlok(b);
      let skor = 10;
      let hariIni = false;
      if (tg && tg.waktu <= batasHari) { skor += 50; hariIni = true; }
      if (n.pinned) skor += 15;
      kandidat.push({
        noteId: n.id,
        blockId: b.id,
        teks,
        judulCatatan: String(n.title || '').trim() || tr('Catatan'),
        hariIni,
        skor,
        updated: Number(n.updated || 0),
      });
    }
  }

  kandidat.sort((a, b) => (b.skor - a.skor) || (b.updated - a.updated));
  return kandidat;
}

/**
 * Sematkan satu tugas Catatan ke slot kosong pertama hari ini.
 */
export function sematTugasKeFokus(tugas, hariIso = isoHariFokus()) {
  if (!tugas || !tugas.teks) return -1;
  const slot = ambilSlotFokus(hariIso, { sinkronCatatan: false });
  if (slot.some(x => x && x.noteId === tugas.noteId && x.blockId === tugas.blockId)) return -1;
  const idxKosong = slot.findIndex(x => !x);
  if (idxKosong < 0) return -1;
  simpanSlotFokus(idxKosong, tugas.teks, {
    selesai: false,
    bawaan: false,
    noteId: tugas.noteId,
    blockId: tugas.blockId,
  }, hariIso);
  return idxKosong;
}

/**
 * Ambil 7 titik ritme fokus terakhir + streak hari tuntas penuh.
 */
export function ambilRitmeFokus7Hari(hariIso = isoHariFokus()) {
  const store = bacaStore();
  const lok = lokAktif();
  const titik = [];
  for (let i = 6; i >= 0; i--) {
    const iso = geserHariIso(hariIso, -i);
    const [y, m, t] = iso.split('-').map(Number);
    const d = new Date(y, (m || 1) - 1, t || 1);
    const slot = pastikanSlot3(store.hari[iso]);
    const prog = ringkasProgresFokus(slot);
    let status = 'kosong';
    if (prog.tuntasSemua) status = 'penuh';
    else if (prog.selesai > 0) status = 'sebagian';
    else if (prog.terisi > 0) status = 'rencana';
    let labelHari = '';
    try { labelHari = new Intl.DateTimeFormat(lok, { weekday: 'narrow' }).format(d); } catch { labelHari = String(t); }
    titik.push({ iso, hariIni: i === 0, labelHari, status, ...prog });
  }

  // Hitung streak beruntun hari fokus tuntas penuh
  const cekPenuh = iso => ringkasProgresFokus(pastikanSlot3(store.hari[iso])).tuntasSemua;
  let cursor = cekPenuh(hariIso) ? hariIso : geserHariIso(hariIso, -1);
  let streak = 0;
  while (cekPenuh(cursor) && streak < MAKS_HARI_RIWAYAT) {
    streak++;
    cursor = geserHariIso(cursor, -1);
  }
  return { titik, streak };
}

/* ── State UI Transient (edit inline & laci saran tugas) ── */
let slotSedangEdit = -1; // -1 = tidak ada, 0..2 = sedang edit inline
let bukaSaranTugas = false;

const PLACEHOLDER_SLOT = [
  'Prioritas utama #1…',
  'Target penting #2…',
  'Bonus fokus #3…',
];

function renderBarisSlot(i, item) {
  const nomor = i + 1;
  if (slotSedangEdit === i) {
    const nilai = item ? item.teks : '';
    return `<li class="bh-f3-row is-edit" data-f3-slot="${i}">
      <span class="bh-f3-num n${nomor}" aria-hidden="true">${nomor}</span>
      <form class="bh-f3-form" data-f3-form="${i}" autocomplete="off">
        <input type="text" class="bh-f3-inp" id="bh-f3-inp-${i}" maxlength="${MAKS_TEKS}"
          value="${esc(nilai)}"
          placeholder="${esc(tr(PLACEHOLDER_SLOT[i]))}"
          aria-label="${esc(tr(PLACEHOLDER_SLOT[i]))}">
        <button type="submit" class="bh-f3-save" aria-label="${esc(tr('Simpan'))}">${svg('check')}</button>
        <button type="button" class="bh-f3-cancel" data-f3="batal" aria-label="${esc(tr('Batal'))}">${svg('x')}</button>
      </form>
    </li>`;
  }

  if (!item) {
    return `<li class="bh-f3-row is-empty" data-f3-slot="${i}">
      <button type="button" class="bh-f3-add" data-f3="edit" data-idx="${i}">
        <span class="bh-f3-num n${nomor}" aria-hidden="true">${nomor}</span>
        <span class="bh-f3-ph">${esc(tr(PLACEHOLDER_SLOT[i]))}</span>
        <span class="bh-f3-plus" aria-hidden="true">${svg('plus')}</span>
      </button>
    </li>`;
  }

  const tags = [];
  if (item.bawaan) {
    tags.push(`<span class="bh-f3-tag carry">${esc(tr('Bawaan'))}</span>`);
  }
  if (item.noteId) {
    tags.push(`<button type="button" class="bh-f3-tag note" data-f3="buka-catatan" data-note="${esc(item.noteId)}" title="${esc(tr('Buka catatan sumber'))}">${svg('note', 'bh-f3-tico')}<span>${esc(tr('Catatan'))}</span></button>`);
  }

  return `<li class="bh-f3-row${item.selesai ? ' is-done' : ''}" data-f3-slot="${i}">
    <button type="button" class="bh-f3-chk${item.selesai ? ' on' : ''}" data-f3="toggle" data-idx="${i}"
      aria-pressed="${item.selesai ? 'true' : 'false'}"
      aria-label="${esc(item.selesai ? tr('Tandai belum selesai') : tr('Tandai selesai'))}">
      ${item.selesai ? svg('check') : `<span class="bh-f3-nmini">${nomor}</span>`}
    </button>
    <div class="bh-f3-body" data-f3="toggle" data-idx="${i}">
      <span class="bh-f3-txt">${esc(item.teks)}</span>
      ${tags.length ? `<div class="bh-f3-tags">${tags.join('')}</div>` : ''}
    </div>
    <div class="bh-f3-row-acts">
      ${!item.selesai ? `<button type="button" class="bh-f3-act play" data-f3="fokus-imersif" data-idx="${i}" title="${esc(tr('Masuk Ruang Fokus Imersif'))}" aria-label="${esc(tr('Masuk Ruang Fokus Imersif'))}">${svg('play')}</button>` : ''}
      <button type="button" class="bh-f3-act" data-f3="edit" data-idx="${i}" aria-label="${esc(tr('Ubah fokus'))}">${svg('edit')}</button>
      <button type="button" class="bh-f3-act" data-f3="hapus" data-idx="${i}" aria-label="${esc(tr('Hapus fokus'))}">${svg('x')}</button>
    </div>
  </li>`;
}

export function fokusWidgetHtml(_tema, sekarang = new Date()) {
  const hariIso = isoHariFokus(sekarang);
  const slot = ambilSlotFokus(hariIso);
  const prog = ringkasProgresFokus(slot);
  const carry = cariCarryOverFokus(hariIso);
  const adaKosong = slot.some(x => !x);
  const saran = adaKosong ? ambilSaranTugasFokus(state.notes || [], sekarang, terlihat, hariIso) : [];
  const belumSelesai = slot.filter(x => x && !x.selesai);
  const { titik, streak } = ambilRitmeFokus7Hari(hariIso);

  const labelCounter = prog.terisi > 0 ? `${prog.selesai}/${prog.terisi}` : `0/${MAKS_SLOT}`;
  const carryHtml = carry ? `
    <div class="bh-f3-carry" role="region" aria-label="${esc(tr('Carry-Over Fokus'))}">
      <div class="bh-f3-carry-tx">
        ${svg('carry', 'bh-f3-cico')}
        <span>${esc(carry.kemarin
          ? tr('{n} fokus belum tuntas kemarin').replace('{n}', String(carry.daftar.length))
          : tr('{n} fokus belum tuntas sebelumnya').replace('{n}', String(carry.daftar.length)))}</span>
      </div>
      <div class="bh-f3-carry-acts">
        <button type="button" class="bh-f3-cbtn pri" data-f3="carry-terima">${esc(tr('Bawa ke Hari Ini'))}</button>
        <button type="button" class="bh-f3-cbtn" data-f3="carry-abai" aria-label="${esc(tr('Abaikan'))}">${svg('x')}</button>
      </div>
    </div>` : '';

  const saranHtml = (bukaSaranTugas && saran.length) ? `
    <div class="bh-f3-saran" aria-label="${esc(tr('Tarik dari Tugas'))}">
      <div class="bh-f3-saran-lbl">${esc(tr('Pilih tugas untuk disematkan:'))}</div>
      ${saran.length > 4 ? `<input type="search" class="bh-f3-cari" aria-label="${esc(tr('Cari tugas'))}" placeholder="${esc(tr('Cari tugas'))}">` : ''}
      <div class="bh-f3-saran-list">
        ${saran.map(s => `
          <button type="button" class="bh-f3-schip" data-f3="semat-tugas" data-note="${esc(s.noteId)}" data-block="${esc(s.blockId)}">
            ${svg('plus', 'bh-f3-tico')}
            <span class="bh-f3-stxt">${esc(s.teks)}<small>${esc(s.judulCatatan)}</small></span>
            ${s.hariIni ? `<em class="bh-f3-sbadge">${esc(tr('Hari ini'))}</em>` : ''}
          </button>`).join('')}
      </div>
    </div>` : '';

  const tombolSaran = (adaKosong && saran.length) ? `
    <button type="button" class="bh-f3-hbtn${bukaSaranTugas ? ' on' : ''}" data-f3="toggle-saran"
      title="${esc(tr('Tarik dari Tugas'))}" aria-expanded="${bukaSaranTugas ? 'true' : 'false'}">
      ${svg('inbox', 'bh-f3-hico')}<span>${esc(tr('Tugas'))}</span>
    </button>` : '';

  const tombolAsisten = belumSelesai.length ? `
    <button type="button" class="bh-f3-hbtn" data-f3="bantu-ai" title="${esc(tr('Pecah langkah bersama Asisten Hara'))}">
      ${svg('spark', 'bh-f3-hico')}
    </button>` : '';

  const footInfo = prog.tuntasSemua
    ? `<span class="bh-f3-win">${esc(tr('Semua fokus hari ini tuntas!'))}</span>`
    : streak > 0
      ? `<span class="bh-f3-streak">${esc(tr('{n} hari beruntun').replace('{n}', String(streak)))}</span>`
      : `<span class="bh-f3-hint">${esc(tr('Fokus pada 3 hal paling bermakna'))}</span>`;

  return `<section class="bh-kartu bh-top3${prog.tuntasSemua ? ' is-all-done' : ''}" id="bh-fokus-card" aria-label="${esc(tr('Top 3 Fokus Hari Ini'))}">
    <div class="bh-f3-head">
      <div class="bh-f3-title">
        ${svg('target', 'bh-f3-head-ico')}
        <span>${esc(tr('Top 3 Fokus Hari Ini'))}</span>
        <span class="bh-f3-pill${prog.tuntasSemua ? ' win' : ''}">${esc(labelCounter)}</span>
      </div>
      <div class="bh-f3-hacts">
        ${tombolSaran}
        ${tombolAsisten}
      </div>
    </div>
    <div class="bh-f3-pbar" aria-hidden="true"><i style="width:${prog.persen}%"></i></div>
    ${carryHtml}
    ${saranHtml}
    ${!prog.terisi && !carry && !saran.length && slotSedangEdit<0 ? ajakanKosong('fokus') : `<ol class="bh-f3-list">
      ${[0, 1, 2].map(i => renderBarisSlot(i, slot[i])).join('')}
    </ol>`}
    <div class="bh-f3-foot">
      ${footInfo}
      <div class="bh-f3-dots" aria-label="${esc(tr('Ritme fokus 7 hari'))}">
        ${titik.map(d => `<span class="bh-f3-dot st-${d.status}${d.hariIni ? ' today' : ''}" title="${esc(`${d.iso} · ${d.selesai}/${d.terisi || 3}`)}"></span>`).join('')}
      </div>
    </div>
  </section>`;
}

export function segarkanFokusDOM(tema, opsi = {}) {
  const wadah = document.getElementById('bh-fokus-wadah');
  if (!wadah) return;
  // Jangan ganggu user yang sedang mengetik kecuali dipaksa (setelah submit/batal)
  if (!opsi.paksa && slotSedangEdit >= 0) {
    const aktif = document.activeElement;
    if (aktif && aktif.classList && aktif.classList.contains('bh-f3-inp')) return;
  }
  const lama = !opsi.paksa && wadah.querySelector('.bh-f3-cari');
  const fokusCari = lama && document.activeElement === lama;
  const gulir = wadah.querySelector('.bh-f3-saran-list')?.scrollTop;
  wadah.innerHTML = fokusWidgetHtml(tema);
  const baru = lama && wadah.querySelector('.bh-f3-cari');
  if (baru) {
    baru.value = lama.value;
    filterSaran(baru);
    wadah.querySelector('.bh-f3-saran-list').scrollTop = gulir;
    if (fokusCari) {
      baru.focus({preventScroll:true});
      baru.setSelectionRange(lama.selectionStart,lama.selectionEnd);
    }
  }
  if (opsi.fokusInput && slotSedangEdit >= 0) {
    const inp = document.getElementById(`bh-f3-inp-${slotSedangEdit}`);
    if (inp) {
      inp.focus();
      try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch {}
    }
  }
}

function filterSaran(input) {
  const kata = input.value.trim().toLowerCase();
  for (const tombol of input.closest('.bh-f3-saran').querySelectorAll('.bh-f3-schip')) {
    tombol.hidden = !tombol.textContent.toLowerCase().includes(kata);
  }
}

let terpasangFokus = false;

export function pasangFokusBeranda({ onBerandaBerubah, onBukaRuangFokus } = {}) {
  if (terpasangFokus) return;
  terpasangFokus = true;
  document.addEventListener('input', e => {
    if (!e.target.matches?.('.bh-f3-cari')) return;
    filterSaran(e.target);
  });
  onAfterSave(() => {
    if (cur === 'home') segarkanFokusDOM();
  });
  document.addEventListener('hara-kunci-catatan', () => {
    slotSedangEdit = -1;
    segarkanFokusDOM(null,{paksa:true});
  });

  document.addEventListener('click', e => {
    const tombol = e.target.closest?.('[data-f3]');
    if (!tombol || cur !== 'home') return;
    const aksi = tombol.dataset.f3;

    if (aksi === 'fokus-imersif') {
      const idx = Number(tombol.dataset.idx);
      if (Number.isInteger(idx) && idx >= 0 && idx < MAKS_SLOT) {
        if (typeof onBukaRuangFokus === 'function') {
          onBukaRuangFokus(idx);
        } else {
          import('./beranda-standby.js?v=20261216024527')
            .then(m => m.bukaRuangFokus?.(idx, { onFokusBerubah: () => onBerandaBerubah?.() }))
            .catch(() => {});
        }
      }
      return;
    }

    if (aksi === 'edit') {
      const idx = Number(tombol.dataset.idx);
      if (Number.isInteger(idx) && idx >= 0 && idx < MAKS_SLOT) {
        slotSedangEdit = idx;
        segarkanFokusDOM(null, { paksa: true, fokusInput: true });
      }
      return;
    }

    if (aksi === 'batal') {
      slotSedangEdit = -1;
      segarkanFokusDOM(null, { paksa: true });
      return;
    }

    if (aksi === 'toggle') {
      // Hindari toggle dobel saat mengetuk tag Catatan di dalam body
      if (e.target.closest?.('[data-f3="buka-catatan"]')) return;
      const idx = Number(tombol.dataset.idx);
      const awal = document.querySelector('.bh-f3-pbar i')?.style.width;
      const item = ambilSlotFokus()[idx];
      if (item?.noteId && !item.selesai) {
        aksiAgenda(item.noteId,item.blockId,null,onBerandaBerubah);
        return;
      }
      const res = toggleSlotFokus(idx);
      if (!res) return;
      slotSedangEdit = -1;
      segarkanFokusDOM(null, { paksa: true });
      if (ambilSlotFokus()[idx]?.selesai) document.dispatchEvent(new window.Event('bh-tugas-tuntas'));
      if (res.progres.tuntasSemua) toast(tr('Semua fokus hari ini tuntas!'));
      if (res.catatanIkutBerubah && typeof onBerandaBerubah === 'function') {
        onBerandaBerubah();
      }
      // Sinkronisasi catatan dapat mengganti DOM untuk kedua kalinya.
      const kartu = document.getElementById('bh-fokus-card');
      const cek = kartu?.querySelector(`button[data-f3="toggle"][data-idx="${idx}"]`);
      if (e.detail === 0) cek?.focus({ preventScroll: true });
      if (!kartu?.closest('.bh-gerak-hemat') && !window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
        const bar = kartu?.querySelector('.bh-f3-pbar i');
        if (awal && bar) bar.animate?.([{ width: awal }, { width: bar.style.width }],
          { duration: 240, easing: 'ease-out' });
        if (cek?.classList.contains('on')) cek.classList.add('bh-baru-tuntas');
      }
      return;
    }

    if (aksi === 'hapus') {
      const idx = Number(tombol.dataset.idx);
      if (hapusSlotFokus(idx)) {
        slotSedangEdit = -1;
        segarkanFokusDOM(null, { paksa: true });
      }
      return;
    }

    if (aksi === 'carry-terima') {
      const n = terapkanCarryOverFokus();
      if (n > 0) {
        toast(tr('{n} fokus dibawa ke hari ini').replace('{n}', String(n)));
        segarkanFokusDOM(null, { paksa: true });
      }
      return;
    }

    if (aksi === 'carry-abai') {
      abaikanCarryOverFokus();
      segarkanFokusDOM(null, { paksa: true });
      return;
    }

    if (aksi === 'toggle-saran') {
      bukaSaranTugas = !bukaSaranTugas;
      segarkanFokusDOM(null, { paksa: true });
      return;
    }

    if (aksi === 'semat-tugas') {

      const daftar = ambilSaranTugasFokus(state.notes || [], new Date(), terlihat);
      const pilih = daftar.find(x => x.noteId === tombol.dataset.note && x.blockId === tombol.dataset.block);
      if (pilih && sematTugasKeFokus(pilih) >= 0) {
        const sisaKosong = ambilSlotFokus(isoHariFokus(), { sinkronCatatan: false }).some(x => !x);
        if (!sisaKosong) bukaSaranTugas = false;
        toast(tr('Tugas disematkan ke Top 3 Fokus'));
        segarkanFokusDOM(null, { paksa: true });
      }
      return;
    }

    if (aksi === 'buka-catatan') {
      const noteId = tombol.dataset.note;
      if (sumberAktif(state.notes.find(n => n.id === noteId))) openNote(noteId);
      return;
    }

    if (aksi === 'bantu-ai') {
      const aktif = ambilSlotFokus().filter(x => x && !x.selesai);
      if (!aktif.length) return;
      const daftarTeks = aktif.map((x, idx) => `${idx + 1}. ${x.teks}`).join('\n');
      const pesan = tr('Bantu pecah langkah praktis & urutan terbaik untuk Top 3 Fokus hari ini:\n{daftar}')
        .replace('{daftar}', daftarTeks);
      bukaAsistenDenganPesan(pesan);
    }
  });

  document.addEventListener('submit', e => {
    const form = e.target;
    if (!form?.matches?.('[data-f3-form]') || cur !== 'home') return;
    e.preventDefault();
    const idx = Number(form.dataset.f3Form);
    const inp = form.querySelector('.bh-f3-inp');
    const teks = (inp?.value || '').trim();
    if (!teks) {
      hapusSlotFokus(idx);
    } else {
      simpanSlotFokus(idx, teks);
    }
    slotSedangEdit = -1;
    segarkanFokusDOM(null, { paksa: true });
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && slotSedangEdit >= 0 && cur === 'home') {
      slotSedangEdit = -1;
      segarkanFokusDOM(null, { paksa: true });
    }
  });
}
