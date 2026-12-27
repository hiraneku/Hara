import { kartuBeda, sinkronPilihan } from './diff-catatan.js?v=20261216024527';
import { kartuBukti } from './bukti.js?v=20261216024527';
import { lihatDraf, pilihBlok, pilihTujuanEdit } from './edit-presisi.js?v=20261216024527';
import { bukaSumberCatatan } from './sumber-catatan.js?v=20261216024527';
/* Asisten Cepat Real-Time & Sadar Konteks Layar (Batch 1 #5 + Batch 2 #7/#8/#9/#10):
   - Bottom Sheet mengambang tanpa memutus layar kerja aktif (lazy snapshot freeze)
   - Pill konteks transparan yang bisa dilepas 1-ketuk ([✕]) & hormat penuh enkripsi AES-GCM
   - Quick chips adaptif per layar/objek aktif (Dompet, Ritme, Zine, Catatan, Musik, Foto, Piksel, Beranda)
   - Two-Speed Brain: jalur cepat lokal (< 100 ms) + fallback streaming LLM lokal/cloud
   - Inline Action Preview: terapkan hasil langsung ke seleksi Catatan / balon Zine (+ Undo)
   - Hold-to-Talk suara pada tombol + (#fab / #fab-bnav) & Kapsul Karakter Edge-Docked opsional */

import { esc } from '../core/dom.js?v=20261216024527';
import { t as tr } from '../core/i18n.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { cur, go } from '../core/router.js?v=20261216024527';
import {
  bekukanKonteksLayar, ambilKonteksBeku, lepasBekuKonteksLayar,
  ambilKonteksLayarAktif,
} from '../core/konteks-layar.js?v=20261216024527';
import { karakterAktif } from './karakter.js?v=20261216024527';
import { prosesPesanHybrid, hentikanGenerasiAktif } from './router-otak.js?v=20261216024527';
import { renderMarkdownAsisten } from './markdown.js?v=20261216024527';
import { batalKonfirmasiCatatan, pulihPresisi, dapatPulihPresisi, jalankanTool, adaUndoAgen, batalkanAksiAgenTerakhir } from './tools.js?v=20261216024527';
import {
  dukunganDikteSuara, sedangDikteSuara, mulaiDikteSuara, hentikanDikteSuara,
} from './suara.js?v=20261216024527';

const KUNCI_PREF = 'hara.v1.asistenOverlay';
const LAYAR_KANVAS_LEGA = new Set(['zine', 'foto', 'pixel']);
const LAYAR_SEMBUNYI_KAPSUL = new Set(['asisten', 'asisten-studio', 'asisten-lab', 'asisten-mesin', 'kunci']);

const PREF_BAWAAN = Object.freeze({
  kapsulAktif: true,
  konteksOtomatis: true,
  sisiKapsul: 'kanan',
  yKapsul: 0.72,
});

let terpasang = false;
let terbuka = false;
let pakaiKonteks = true;
let sibuk = false;
let statusSuara = '';
let draftInput = '';
let pesanSesi = []; // [{ peran: 'user'|'ai', teks, sumber, konfirmasi?, aksi?, bisaTerapkan? }]
let elScrim = null;
let elSheet = null;
let elKapsul = null;
let seretKapsul = null;
let catatanPendingKirim = '';
let viewportTerpasang = false;

/* Di HP, keyboard dapat menutup bottom sheet. Geser sheet mengikuti
   visualViewport, dan jangan paksa fokus input saat sheet pertama dibuka. */
function layarSentuh() {
  try {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      && window.matchMedia('(pointer: coarse)').matches) return true;
    return (typeof navigator !== 'undefined' && (navigator.maxTouchPoints || 0) > 0);
  } catch { return false; }
}

function aturPosisiSheet() {
  if (!elSheet) return;
  const vv = typeof window !== 'undefined' ? window.visualViewport : null;
  if (!terbuka || !vv) {
    elSheet.style.bottom = '';
    elSheet.style.maxHeight = '';
    return;
  }
  const keyboard = Math.max(0, Math.round(window.innerHeight - vv.height - (vv.offsetTop || 0)));
  const tinggi = Math.max(220, Math.floor(vv.height - 16));
  elSheet.style.bottom = `${keyboard}px`;
  elSheet.style.maxHeight = `${Math.min(620, tinggi)}px`;
}

function pasangViewportSheet() {
  if (viewportTerpasang || typeof window === 'undefined' || !window.visualViewport) return;
  viewportTerpasang = true;
  const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : fn => setTimeout(fn, 0);
  const jadwalkan = () => raf(aturPosisiSheet);
  window.visualViewport.addEventListener('resize', jadwalkan);
  window.visualViewport.addEventListener('scroll', jadwalkan);
}

const ico = (id, cls = 'ico') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;

export function ambilPrefOverlay() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KUNCI_PREF) : null;
    const obj = raw ? JSON.parse(raw) : {};
    return {
      kapsulAktif: typeof obj.kapsulAktif === 'boolean' ? obj.kapsulAktif : PREF_BAWAAN.kapsulAktif,
      konteksOtomatis: typeof obj.konteksOtomatis === 'boolean' ? obj.konteksOtomatis : PREF_BAWAAN.konteksOtomatis,
      sisiKapsul: obj.sisiKapsul === 'kiri' ? 'kiri' : 'kanan',
      yKapsul: Number.isFinite(Number(obj.yKapsul)) ? Math.min(0.86, Math.max(0.14, Number(obj.yKapsul))) : PREF_BAWAAN.yKapsul,
    };
  } catch {
    return { ...PREF_BAWAAN };
  }
}

export function simpanPrefOverlay(patch = {}) {
  const gab = { ...ambilPrefOverlay(), ...patch };
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KUNCI_PREF, JSON.stringify(gab));
  } catch { /* abaikan kuota */ }
  segarkanKapsulAsisten(cur);
  return gab;
}

/**
 * Klasifikasi perintah natural untuk Omnibar Command Palette (Ctrl/⌘+K).
 * Mengembalikan objek aksi siap-tampil atau null jika kueri lebih cocok pencarian biasa.
 */
export function deteksiPerintahOmnibar(kueri = '', screenCtx = null) {
  const s = String(kueri || '').trim();
  if (s.length < 3) return null;

  // 1. Transaksi Dompet cepat ("kopi 25rb", "gaji +5jt", "netflix 54rb /bulan")
  if (/(?:^|\s)[+-]?\d[\d.,]*\s*(?:rb|ribu|jt|juta|k|m)\b/i.test(s) || /^catat\s+/i.test(s)) {
    const bersih = s.replace(/^catat\s+/i, '').trim();
    return {
      jenis: 'dompet_catat',
      tool: 'dompet_catat',
      args: { teks: bersih },
      label: tr('Catat ke Dompet: {teks}', { teks: bersih }),
      hint: 'Asisten · Instan',
    };
  }
  // 2. Check-in Ritme cepat ("cerah 5 olahraga", "lelah 2 kurang tidur")
  if (/^(?:cerah|tenang|fokus|biasa|lelah)\s+[1-5]\b/i.test(s) || /^(?:mood|ritme)\s+/i.test(s)) {
    const bersih = s.replace(/^(?:mood|ritme)\s+/i, '').trim();
    return {
      jenis: 'ritme_catat',
      tool: 'ritme_catat',
      args: { teks: bersih },
      label: tr('Check-in Ritme: {teks}', { teks: bersih }),
      hint: 'Asisten · Instan',
    };
  }
  // 3. Pertanyaan terbuka / kalimat panjang / perintah AI
  if (s.endsWith('?') || /^(?:tanya|ask|ringkas|rangkum|jelaskan|buatkan|sarankan)\s+/i.test(s) || s.split(/\s+/).length >= 4) {
    const lblCtx = screenCtx && !screenCtx.terkunci ? ` (${screenCtx.label || screenCtx.namaModul})` : '';
    return {
      jenis: 'tanya_cepat',
      prompt: s.replace(/^(?:tanya|ask)\s+/i, '').trim(),
      label: tr('Tanya Asisten: {teks}', { teks: s.slice(0, 48) }) + lblCtx,
      hint: 'Asisten Cepat',
    };
  }
  return null;
}

function ekstrakHasilBersihUntukTerapkan(teks = '') {
  const s = String(teks || '').trim();
  const kutip = s.match(/["“]([^"”]{2,220})["”]/);
  if (kutip) return kutip[1].trim();
  const barisPertama = s.split(/\n+/).map(x => x.replace(/^[-*•\d.)\s]+/, '').trim()).filter(Boolean)[0] || s;
  return barisPertama.slice(0, 220);
}

function chipBawaanUntukKonteks(ctx) {
  if (ctx?.chips?.length) return ctx.chips;
  return [
    { id: 'def-hari', label: tr('Ringkas hari ini'), prompt: 'Ringkas hari ini dan prioritas utamaku' },
    { id: 'def-dompet', label: tr('Cek Dompet'), prompt: 'Ringkas saldo dan safe-to-spend Dompet hari ini' },
    { id: 'def-ritme', label: tr('Cek Ritme'), prompt: 'Bagaimana ritme mood dan kebiasaanku 7 hari terakhir?' },
    { id: 'def-tulis', label: tr('Buat tugas'), prompt: 'Tambah tugas ', kirimLangsung: false },
  ];
}

function bangunDom() {
  if (elSheet) return;
  elScrim = document.createElement('div');
  elScrim.className = 'ac-scrim';
  elScrim.dataset.acTutup = '1';

  elSheet = document.createElement('section');
  elSheet.className = 'ac-sheet';
  elSheet.id = 'ac-sheet';
  elSheet.setAttribute('role', 'dialog');
  elSheet.setAttribute('aria-modal', 'true');
  elSheet.setAttribute('aria-label', tr('Asisten Cepat'));

  elKapsul = document.createElement('button');
  elKapsul.type = 'button';
  elKapsul.className = 'ac-kapsul kanan hidden';
  elKapsul.id = 'ac-kapsul';
  elKapsul.setAttribute('aria-label', tr('Buka Asisten Cepat'));
  elKapsul.title = tr('Asisten Cepat');
  elKapsul.innerHTML = ico('i-asisten');

  document.body.append(elScrim, elSheet, elKapsul);
}

function renderSheet() {
  if (!elSheet) return;
  const k = karakterAktif();
  const ctx = pakaiKonteks ? ambilKonteksBeku() : null;
  const ctxTersedia = ambilKonteksBeku();
  const chips = chipBawaanUntukKonteks(ctx);
  const suaraAktif = sedangDikteSuara();

  const ctxHtml = ctx
    ? `<div class="ac-ctx-row">
        <span class="ac-ctx-pill ${ctx.terkunci ? 'locked' : ''}" title="${esc(ctx.label)}">
          ${ico(ctx.terkunci ? 'i-lock' : 'i-clip')}
          <span>${esc(tr('Konteks'))}: ${esc(ctx.label)}</span>
          <button type="button" class="ac-ctx-off" data-ac-lepas-ctx aria-label="${esc(tr('Lepas konteks layar'))}">×</button>
        </span>
      </div>`
    : (ctxTersedia ? `<div class="ac-ctx-row">
        <button type="button" class="ac-ctx-restore" data-ac-pakai-ctx>+ ${esc(tr('Sertakan konteks'))}: ${esc(ctxTersedia.namaModul)}</button>
      </div>` : '');

  const isiHtml = pesanSesi.length
    ? pesanSesi.map((m, idx) => {
        if (m.peran === 'user') return `<div class="ac-msg user">${esc(m.teks)}</div>`;
        const aksiHtml = (m.aksi || []).filter(a=>a.jenis!=='undo-presisi' || dapatPulihPresisi(a.target)).map(a =>
          `<button type="button" class="ac-act-btn" data-ac-aksi-idx="${idx}" data-ac-target="${esc(a.target || '')}" data-ac-sub="${esc(a.sub || '')}" data-ac-jenis="${esc(a.jenis || '')}">${esc(a.label || a.target)}</button>`
        ).join('');
        const presisi=m.konfirmasi?.tool==='catatan_presisi';
        const draf=presisi && lihatDraf(m.konfirmasi.args.token);
        const konfHtml = m.memproses ? `<div role="status">${esc(tr('Memproses perubahan…'))}</div>`
          : presisi && !draf ? `<div role="status">${esc(tr('Pratinjau tidak aktif. Buat ulang permintaannya.'))}</div>`
          : m.konfirmasi
          ? `${draf?kartuBeda(draf):''}<div class="ac-actions">
              <button type="button" class="ac-act-btn primary" ${draf?.pilih && draf.lewati.size===draf.beda.length?'disabled':''} data-ac-konf-ya="${idx}">${ico('i-check2')} ${esc(tr(draf?.hapus?'Hapus duplikat':'Konfirmasi'))}</button>
              <button type="button" class="ac-act-btn danger" data-ac-konf-batal="${idx}">${esc(tr('Batal'))}</button>
            </div>`
          : '';
        const terapkanHtml = m.bisaTerapkan && typeof ctx?.selection?.terapkan === 'function'
          ? `<div class="ac-preview-bar">
              <span>${esc(tr('Terapkan ke'))}: <b>${esc(ctx.selection.judul || tr('objek aktif'))}</b></span>
              <button type="button" class="ac-act-btn primary" data-ac-terapkan="${idx}">${ico('i-check2')} ${esc(tr('Terapkan'))}</button>
            </div>`
          : '';
        const undoHtml = !m.memproses && !m.konfirmasi && idx === pesanSesi.length - 1 && adaUndoAgen() && !m.aksi?.some(a=>a.jenis==='undo-presisi')
          ? `<button type="button" class="ac-act-btn" data-ac-undo>${ico('i-undo')} ${esc(tr('Urungkan'))}</button>`
          : '';
        return `<div class="ac-msg ai"${m.aura ? ` data-maou-aura="${esc(m.aura)}"` : ''}>${renderMarkdownAsisten(m.teks)}
          ${kartuBukti(m)}
          ${terapkanHtml}
          ${konfHtml}
          ${(aksiHtml || undoHtml) ? `<div class="ac-actions">${aksiHtml}${undoHtml}</div>` : ''}
          ${m.sumber ? `<div class="ac-msg-meta">${esc(m.sumber === 'llm' ? 'LLM' : (m.sumber === 'tool' ? tr('Aksi Lokal') : tr('Otak Instan')))}</div>` : ''}
        </div>`;
      }).join('')
    : `<div class="ac-empty">${esc(ctx?.terkunci
        ? tr('Modul ini sedang terkunci AES-GCM. Asisten tidak membaca isinya sampai kamu membuka kunci.')
        : tr('Ketik atau tahan mic untuk bertanya atau mencatat cepat tanpa meninggalkan layar ini.'))}</div>`;

  elSheet.innerHTML = `
    <div class="ac-handle" aria-hidden="true"></div>
    <div class="ac-head">
      <div class="ac-avatar">${ico('i-asisten')}</div>
      <div class="ac-head-txt">
        <strong>${esc(k?.nama || 'Hara')} · ${esc(tr('Asisten Cepat'))}</strong>
        <small>${esc(sibuk ? tr('Sedang memproses…') : (ctx ? tr('Menyesuaikan dengan {layar}', { layar: ctx.namaModul }) : tr('Siap di atas layar aktif')))}</small>
      </div>
      <button type="button" class="ac-icon-btn" data-ac-buka-penuh title="${esc(tr('Buka layar Asisten penuh'))}" aria-label="${esc(tr('Buka layar Asisten penuh'))}">${ico('i-arrow-ne')}</button>
      <button type="button" class="ac-icon-btn" data-ac-tutup aria-label="${esc(tr('Tutup'))}">${ico('i-x')}</button>
    </div>
    ${ctxHtml}
    <div class="ac-chips">${chips.map((c, i) => `<button type="button" class="ac-chip" data-ac-chip="${i}">${esc(tr(c.label))}</button>`).join('')}</div>
    <div class="ac-body" id="ac-body">${isiHtml}</div>
    ${suaraAktif || statusSuara ? `<div class="ac-voice-bar"><span class="ac-dot"></span><span>${esc(statusSuara || tr('Mendengarkan…'))}</span></div>` : ''}
    <form class="ac-composer" data-ac-form>
      <button type="button" class="ac-mic ${suaraAktif ? 'live' : ''}" data-ac-mic aria-label="${esc(suaraAktif ? tr('Hentikan suara') : tr('Bicara ke Asisten'))}" title="${esc(tr('Dikte suara'))}">${ico('i-mic')}</button>
      <input type="text" class="ac-input" id="ac-input" value="${esc(draftInput)}" placeholder="${esc(tr('Tanya, catat kopi 25rb, mood tenang 4…'))}" autocomplete="off">
      <button type="submit" class="ac-send" ${sibuk ? 'disabled' : ''} aria-label="${esc(tr('Kirim'))}">${ico('i-up')}</button>
    </form>`;

  const body = elSheet.querySelector('#ac-body');
  if (body) body.scrollTop = body.scrollHeight;
}

async function kirimPesanCepat(teksRaw = '') {
  const teks = String(teksRaw || '').trim();
  if (!teks || sibuk) return;
  draftInput = '';
  pesanSesi.push({ peran: 'user', teks });
  const aiSlot = { peran: 'ai', teks: '…', sumber: '', aksi: [], bisaTerapkan: false };
  pesanSesi.push(aiSlot);
  sibuk = true;
  renderSheet();

  const ctxAktif = pakaiKonteks ? ambilKonteksBeku() : null;
  try {
    const res = await prosesPesanHybrid(teks, {
      // Jangan sertakan metadata bukti dan token aksi dalam riwayat untuk model.
      riwayatLokal: pesanSesi.slice(-10,-2).map(m=>({peran:m.peran==='user'?'user':'assistant',
        teks:m.teks,sumber:m.sumber,bukti:m.bukti,aksi:m.aksi,ok:m.ok,
        konfirmasi:m.konfirmasi,konteksSumber:m.konteksSumber})),
      riwayatPesan: pesanSesi.slice(0, -2).map(m => ({ peran: m.peran === 'user' ? 'user' : 'assistant', teks: m.teks })),
      screenContext: ctxAktif,
      onStream: partial => {
        if (partial?.teks) {
          aiSlot.teks = partial.teks;
          aiSlot.sumber = 'llm';
          const last = elSheet?.querySelector('#ac-body .ac-msg.ai:last-child');
          if (last) last.textContent = partial.teks;
        }
      },
    });
    aiSlot.teks = res?.teks || tr('Selesai.');
    aiSlot.sumber = res?.sumber || 'instan';
    aiSlot.bukti = res?.bukti;
    aiSlot.aura = res?.aura || '';
    aiSlot.aksi = Array.isArray(res?.aksi) ? res.aksi : [];
    aiSlot.konfirmasi = res?.konfirmasi || null;
    aiSlot.ok = res?.ok;
    aiSlot.konteksSumber = res?.konteksSumber || null;
    aiSlot.bisaTerapkan = Boolean(ctxAktif?.selection?.terapkan && !aiSlot.bukti && !aiSlot.konfirmasi && aiSlot.teks.length >= 2 && aiSlot.teks.length <= 420);
  } catch (err) {
    aiSlot.teks = err?.message || tr('Maaf, terjadi gangguan saat memproses.');
    aiSlot.sumber = 'instan';
  } finally {
    sibuk = false;
    renderSheet();
  }
}

export function mulaiRekamSuaraCepat() {
  if (!dukunganDikteSuara()) {
    toast(tr('Perangkat ini belum mendukung dikte suara langsung.'));
    return false;
  }
  if (sedangDikteSuara()) {
    hentikanDikteSuara();
    statusSuara = '';
    renderSheet();
    return false;
  }
  statusSuara = tr('Mendengarkan…');
  mulaiDikteSuara({
    onHasil: ({ teks, final }) => {
      draftInput = teks || '';
      const inp = elSheet?.querySelector('#ac-input');
      if (inp) inp.value = draftInput;
      statusSuara = final ? '' : tr('Mendengarkan…');
      if (final && draftInput.trim()) {
        const siap = draftInput.trim();
        renderSheet();
        kirimPesanCepat(siap);
      }
    },
    onSelesai: () => { statusSuara = ''; if (terbuka) renderSheet(); },
    onGalat: msg => { statusSuara = ''; if (msg) toast(msg); if (terbuka) renderSheet(); },
  });
  renderSheet();
  return true;
}

export function bukaAsistenCepat({
  modeSuara = false,
  promptAwal = '',
  kirimOtomatis = false,
  abaikanKonteks = false,
} = {}) {
  bangunDom();
  const pref = ambilPrefOverlay();
  bekukanKonteksLayar(cur);
  pakaiKonteks = !abaikanKonteks && pref.konteksOtomatis;
  terbuka = true;
  if (promptAwal) draftInput = String(promptAwal);
  pasangViewportSheet();
  elScrim.classList.add('on');
  elSheet.classList.add('on');
  elKapsul?.classList.add('hidden');
  renderSheet();
  aturPosisiSheet();

  const inp = elSheet.querySelector('#ac-input');
  /* Fokus otomatis pada sentuh langsung memunculkan keyboard dan dapat
     menutupi sheet — pengguna cukup mengetuk kolom input saat siap mengetik. */
  if (!modeSuara && inp && !layarSentuh()) {
    setTimeout(() => { try { inp.focus(); } catch {} }, 60);
  } else if (inp && layarSentuh()) {
    try { document.activeElement?.blur?.(); } catch {}
  }
  setTimeout(aturPosisiSheet, 120);
  if (modeSuara) {
    setTimeout(() => mulaiRekamSuaraCepat(), 100);
  } else if (kirimOtomatis && promptAwal) {
    catatanPendingKirim = String(promptAwal);
    setTimeout(() => {
      const p = catatanPendingKirim;
      catatanPendingKirim = '';
      if (terbuka && p) kirimPesanCepat(p);
    }, 30);
  }
}

export function tutupAsistenCepat() {
  if (!terbuka) return;
  terbuka = false;
  if (sibuk) { try { hentikanGenerasiAktif(); } catch {} sibuk = false; }
  if (sedangDikteSuara()) hentikanDikteSuara();
  statusSuara = '';
  lepasBekuKonteksLayar();
  elScrim?.classList.remove('on');
  elSheet?.classList.remove('on');
  if (elSheet) { elSheet.style.bottom = ''; elSheet.style.maxHeight = ''; }
  segarkanKapsulAsisten(cur);
}

export function apakahAsistenCepatTerbuka() {
  return terbuka;
}

export function tanganiKembaliAsistenCepat() {
  if (terbuka) { tutupAsistenCepat(); return true; }
  return false;
}

export function segarkanKapsulAsisten(layarAktif = cur) {
  if (!elKapsul) return;
  const pref = ambilPrefOverlay();
  if (!pref.kapsulAktif || terbuka || LAYAR_SEMBUNYI_KAPSUL.has(layarAktif)) {
    elKapsul.classList.add('hidden');
    return;
  }
  elKapsul.classList.remove('hidden');
  elKapsul.classList.toggle('kiri', pref.sisiKapsul === 'kiri');
  elKapsul.classList.toggle('kanan', pref.sisiKapsul !== 'kiri');
  elKapsul.classList.toggle('menyusut', LAYAR_KANVAS_LEGA.has(layarAktif));
  elKapsul.style.top = `${Math.round(pref.yKapsul * 100)}vh`;
}

/* Hold-to-Talk suara pada tombol + (#fab / #fab-bnav). Ketuk normal tetap membuka #sheet. */
export function pasangHoldToTalkFab(el) {
  if (!el || el.dataset.acHtt === '1') return;
  el.dataset.acHtt = '1';
  let timer = 0;
  let aktifLongPress = false;
  const batal = () => { if (timer) { clearTimeout(timer); timer = 0; } };

  el.addEventListener('pointerdown', () => {
    aktifLongPress = false;
    batal();
    timer = setTimeout(() => {
      aktifLongPress = true;
      timer = 0;
      try { navigator.vibrate?.(18); } catch {}
      bukaAsistenCepat({ modeSuara: true });
    }, 450);
  });
  el.addEventListener('pointerup', batal);
  el.addEventListener('pointerleave', batal);
  el.addEventListener('pointercancel', batal);
  el.addEventListener('click', e => {
    if (aktifLongPress) {
      e.preventDefault();
      e.stopImmediatePropagation();
      aktifLongPress = false;
    }
  }, true);
}

export function initAsistenCepat() {
  if (terpasang || typeof document === 'undefined') return;
  terpasang = true;
  bangunDom();
  segarkanKapsulAsisten(cur);

  /* Event drag + click pada Kapsul Karakter edge-docked */
  elKapsul.addEventListener('pointerdown', e => {
    seretKapsul = { id: e.pointerId, startX: e.clientX, startY: e.clientY, geser: false };
    try { elKapsul.setPointerCapture(e.pointerId); } catch {}
  });
  elKapsul.addEventListener('pointermove', e => {
    if (!seretKapsul || e.pointerId !== seretKapsul.id) return;
    if (Math.hypot(e.clientX - seretKapsul.startX, e.clientY - seretKapsul.startY) > 10) {
      seretKapsul.geser = true;
      const yFrac = Math.min(0.86, Math.max(0.14, e.clientY / Math.max(1, window.innerHeight)));
      elKapsul.style.top = `${Math.round(yFrac * 100)}vh`;
    }
  });
  elKapsul.addEventListener('pointerup', e => {
    if (!seretKapsul || e.pointerId !== seretKapsul.id) return;
    const hasil = seretKapsul;
    seretKapsul = null;
    if (hasil.geser) {
      const sisiKapsul = e.clientX < window.innerWidth / 2 ? 'kiri' : 'kanan';
      const yKapsul = Math.min(0.86, Math.max(0.14, e.clientY / Math.max(1, window.innerHeight)));
      simpanPrefOverlay({ sisiKapsul, yKapsul });
    } else {
      bukaAsistenCepat();
    }
  });

  elScrim.addEventListener('click', () => tutupAsistenCepat());

  elSheet.addEventListener('input', e => {
    if (e.target?.id === 'ac-input') draftInput = e.target.value;
  });

  elSheet.addEventListener('change',e=>{
    const cek=e.target.closest('[data-ma-blok]');
    if (!cek) return;
    const tombol=cek.closest('.ac-msg')?.querySelector('[data-ac-konf-ya]');
    if (!tombol) return;
    const k=pesanSesi[Number(tombol.dataset.acKonfYa)]?.konfirmasi;
    const valid=pilihBlok(k?.args?.token,Number(cek.dataset.maBlok),cek.checked);
    sinkronPilihan(cek,tombol,valid);
  });
  elSheet.addEventListener('submit', e => {
    if (!e.target?.matches?.('[data-ac-form]')) return;
    e.preventDefault();
    kirimPesanCepat(draftInput);
  });

  elSheet.addEventListener('click', async e => {
    const t = e.target;
    if (t.closest('[data-ac-tutup]')) { tutupAsistenCepat(); return; }
    if (t.closest('[data-ac-buka-penuh]')) { tutupAsistenCepat(); go('asisten'); return; }
    if (t.closest('[data-ac-lepas-ctx]')) { pakaiKonteks = false; renderSheet(); return; }
    if (t.closest('[data-ac-pakai-ctx]')) { pakaiKonteks = true; renderSheet(); return; }
    if (t.closest('[data-ac-mic]')) { mulaiRekamSuaraCepat(); return; }
    if (t.closest('[data-ac-undo]')) {
      const hasil=await batalkanAksiAgenTerakhir();
      toast(hasil.teks);
      renderSheet(); return;
    }

    const chipBtn = t.closest('[data-ac-chip]');
    if (chipBtn) {
      const ctx = pakaiKonteks ? ambilKonteksBeku() : null;
      const chip = chipBawaanUntukKonteks(ctx)[Number(chipBtn.dataset.acChip)];
      if (!chip) return;
      if (typeof chip.jalankan === 'function') {
        const hasil = chip.jalankan();
        if (hasil) pesanSesi.push({ peran: 'ai', teks: String(hasil), sumber: 'tool' });
        renderSheet(); return;
      }
      if (!chip.kirimLangsung) {
        draftInput = chip.prompt;
        renderSheet();
        elSheet.querySelector('#ac-input')?.focus();
        return;
      }
      kirimPesanCepat(chip.prompt);
      return;
    }

    const terapkanBtn = t.closest('[data-ac-terapkan]');
    if (terapkanBtn) {
      const m = pesanSesi[Number(terapkanBtn.dataset.acTerapkan)];
      const ctx = ambilKonteksBeku();
      if (m && typeof ctx?.selection?.terapkan === 'function') {
        const bersih = ekstrakHasilBersihUntukTerapkan(m.teks);
        if (ctx.selection.terapkan(bersih)) {
          m.bisaTerapkan = false;
          toast(tr('Perubahan diterapkan ke objek aktif.'));
          renderSheet();
        }
      }
      return;
    }

    const konfYa = t.closest('[data-ac-konf-ya]');
    if (konfYa) {
      const m = pesanSesi[Number(konfYa.dataset.acKonfYa)];
      const kf = m?.konfirmasi;
      if (!kf) return;
      m.konfirmasi = null;
      m.konteksSumber = null;
      m.bukti = null;
      m.aksi = [];
      delete m.ok;
      m.memproses=true;
      renderSheet();
      let r;
      try { r=await jalankanTool(kf.tool,kf.args||{},{sudahKonfirmasi:true}); }
      catch { r={ok:false,teks:tr('Aksi gagal')}; }
      finally { m.memproses=false; }
      m.teks = r?.teks || tr(r?.ok?'Aksi dijalankan.':'Aksi gagal');
      if (typeof r?.ok === 'boolean') m.ok = r.ok;
      else delete m.ok;
      m.bukti = r?.bukti || null;
      m.sumber = m.bukti ? 'aksi' : 'tool';
      m.aksi = Array.isArray(r?.aksi) ? r.aksi : [];
      renderSheet(); return;
    }

    const konfBatal = t.closest('[data-ac-konf-batal]');
    if (konfBatal) {
      const m = pesanSesi[Number(konfBatal.dataset.acKonfBatal)];
      if (m?.konfirmasi) {
        batalKonfirmasiCatatan(m.konfirmasi);
        m.konfirmasi = null;
        m.konteksSumber = null;
        m.bukti = null;
        m.aksi = [];
        delete m.ok;
        m.teks = tr('Aksi dibatalkan.');
      }
      renderSheet(); return;
    }

    const actBtn = t.closest('[data-ac-aksi-idx]');
    if (actBtn) {
      const jenis = actBtn.dataset.acJenis;
      const target = actBtn.dataset.acTarget;
      if (jenis==='undo-presisi') {
        const ok=await pulihPresisi(target);
        toast(ok?tr('Perubahan diurungkan dan hasilnya tersimpan.'):tr('Gagal membatalkan aksi agen.'));
        renderSheet(); return;
      }
      if (jenis==='pilih-catatan-edit') {
        pesanSesi.push({peran:'ai',...pilihTujuanEdit(target)});
        renderSheet(); return;
      }
      if (jenis==='lokasi-catatan' || jenis==='buka-catatan') {
        bukaSumberCatatan(jenis,target,actBtn.dataset.acSub,tutupAsistenCepat);
        return;
      }
      if (jenis === 'buka-layar' && target) { tutupAsistenCepat(); go(target); }
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && terbuka) {
      e.preventDefault();
      tutupAsistenCepat();
    }
  });

  // Expose helper konteks segar untuk palette.js tanpa circular import
  window.__haraAsistenCepat = {
    buka: bukaAsistenCepat,
    tutup: tutupAsistenCepat,
    ambilKonteks: () => ambilKonteksLayarAktif(cur),
  };
}
