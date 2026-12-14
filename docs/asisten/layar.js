/* Layar Utama Asisten Karakter Hara (Fase 1–3 — Desain Visual Editorial Glass):
   - Chat multi-sesi dengan riwayat & pencarian sesi + ringkasan otomatis Memori Episodik.
   - Living Context adaptif + Welcome Hero modern + saran cepat kontekstual.
   - Kartu aksi interaktif & konfirmasi destruktif 1-ketuk.
   - Correct & Teach langsung di balasan AI (👍 / Ajari → Exemplar Bank).
   - Progressive disclosure: Character Studio Pro (Fase 2) & Lab Latihan/Memori (Fase 3)
     tersedia secara opsional tanpa memenuhi layar chat utama. */

import { esc } from '../core/dom.js?v=20261214063822';
import { t as tr } from '../core/i18n.js?v=20261214063822';
import { go } from '../core/router.js?v=20261214063822';
import { toast } from '../core/toast.js?v=20261214063822';
import { openNote } from '../notes/model.js?v=20261214063822';
import * as A from '../musik/aksi.js?v=20261214063822';
import {
  sesiAktif, daftarSesi, buatSesiBaru, pilihSesi, hapusSesi,
  tambahPesan, perbaruiPesan, cariRiwayatSesi,
  ambilPrefAsisten, ubahPrefAsisten,
} from './simpan.js?v=20261214063822';
import {
  karakterAktif, daftarKarakter, pilihKarakter, simpanKarakter,
} from './karakter.js?v=20261214063822';
import { htmlAvatarKarakter } from './karakter-layar.js?v=20261214063822';
import { kumpulkanLivingContext } from './rag-lokal.js?v=20261214063822';
import {
  buatSapaanKonteks, saranCepatKontekstual,
} from './otak-instan.js?v=20261214063822';
import { prosesPesanHybrid, hentikanGenerasiAktif } from './router-otak.js?v=20261214063822';
import { statusMesinLlm } from './mesin-llm.js?v=20261214063822';
import { jalankanTool } from './tools.js?v=20261214063822';
import { tambahExemplar, daftarExemplar, daftarLorebook } from './latihan.js?v=20261214063822';
import { simpanRingkasanSesi, daftarProfilUser } from './memori.js?v=20261214063822';

/* Kumpulan ikon SVG vektor tajam (1.8px stroke) untuk tampilan chat flagship */
const ICO = Object.freeze({
  baru:    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>',
  riwayat: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>',
  menu:    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/><circle cx="5" cy="12" r="1.5"/></svg>',
  studio:  '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/></svg>',
  lab:     '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6"/><path d="M10 3v6.5L5.2 18a2 2 0 0 0 1.7 3h10.2a2 2 0 0 0 1.7-3L14 9.5V3"/><path d="M8.5 14h7"/></svg>',
  mesin:   '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="3"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/></svg>',
  kirim:   '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>',
  stop:    '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>',
  salin:   '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  suka:    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10v12"/><path d="M15 5.88L14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88z"/></svg>',
  ajari:   '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>',
  hapus:   '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>',
  tutup:   '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18M6 6l12 12"/></svg>',
  panah:   '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
  kilau:   '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.4L18.2 9.2l-4.4 1.8L12 15.4l-1.8-4.4L5.8 9.2l4.4-1.8L12 3z"/></svg>',
});

let drawerTerbuka = false;
let setelanTerbuka = false;
let pemilihKarTerbuka = false;
let ajariMsgId = '';
let cariSesiQ = '';
let sedangProses = false;
let drafStream = null; /* { teks, pemikiran, sedangBerpikir } */

export function tutupOverlayAsisten() {
  if (ajariMsgId) {
    ajariMsgId = '';
    segarLayarAsisten();
    return true;
  }
  if (pemilihKarTerbuka) {
    pemilihKarTerbuka = false;
    segarLayarAsisten();
    return true;
  }
  if (setelanTerbuka) {
    setelanTerbuka = false;
    segarLayarAsisten();
    return true;
  }
  if (drawerTerbuka) {
    drawerTerbuka = false;
    segarLayarAsisten();
    return true;
  }
  return false;
}

/* Render markdown ringan yang 100% aman (escape HTML dulu baru format bold/italic/code/bullet). */
export function renderTeksAman(teks) {
  let s = esc(String(teks || ''));
  s = s.replace(/`([^`\n]+)`/g, '<code class="as-code">$1</code>');
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,!?:]|$)/g, '$1<em>$2</em>');
  return s.replace(/\n/g, '<br>');
}

function formatJamPesan(ts) {
  try {
    const d = new Date(ts);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  } catch {
    return '';
  }
}

function labelSumber(s) {
  if (s === 'aksi') return tr('Aksi Hara');
  if (s === 'rag') return tr('Vault Lokal');
  if (s === 'konteks') return tr('Konteks Hidup');
  if (s === 'persona') return tr('Suara Karakter');
  if (s === 'memori') return tr('Memori');
  if (s === 'lorebook') return tr('Lorebook');
  if (s === 'kurikulum') return tr('Kurikulum');
  if (s === 'playbook') return tr('Playbook');
  if (s === 'latihan') return tr('Terlatih');
  if (s === 'llm') return tr('LLM Lokal');
  return tr('Otak Instan');
}

function cariPertanyaanSebelum(sesi, msgId) {
  const idx = sesi.pesan.findIndex(m => m.id === msgId);
  if (idx <= 0) return '';
  for (let i = idx - 1; i >= 0; i--) {
    if (sesi.pesan[i].peran === 'user') return sesi.pesan[i].teks;
  }
  return '';
}

function htmlKonfirmasi(msg) {
  const k = msg.konfirmasi;
  if (!k) return '';
  if (k.status === 'disetujui') {
    return `<div class="as-konf as-konf-done"><span>✓ ${esc(tr('Disetujui dan dijalankan'))}</span></div>`;
  }
  if (k.status === 'dibatalkan') {
    return `<div class="as-konf as-konf-cancel"><span>✕ ${esc(tr('Dibatalkan'))}</span></div>`;
  }
  return `<div class="as-konf" data-konf-msg="${esc(msg.id)}">
    <div class="as-konf-judul">${esc(tr('Konfirmasi Aksi'))}</div>
    <div class="as-konf-btns">
      <button type="button" class="as-btn-ok" data-as="konf-ya" data-msg="${esc(msg.id)}">${esc(tr('Ya, lanjutkan'))}</button>
      <button type="button" class="as-btn-batal" data-as="konf-batal" data-msg="${esc(msg.id)}">${esc(tr('Batal'))}</button>
    </div>
  </div>`;
}

function htmlAksi(aksi = []) {
  if (!aksi.length) return '';
  return `<div class="as-aksi-bar">${aksi.map((a, idx) =>
    `<button type="button" class="as-aksi-chip" data-as="aksi-kartu" data-jenis="${esc(a.jenis)}" data-target="${esc(a.target)}" data-idx="${idx}">${esc(a.label)}</button>`
  ).join('')}</div>`;
}

function htmlPesan(msg, karakter) {
  const isUser = msg.peran === 'user';
  const avatar = isUser ? '' : htmlAvatarKarakter(karakter, 'as-av-mini');
  const badge = !isUser && msg.sumber
    ? `<span class="as-badge-src">${esc(labelSumber(msg.sumber))}${msg.tokensPerSec ? ` · ${msg.tokensPerSec} tok/s` : ''}</span>`
    : '';
  const sudahSuka = msg.umpanBalik === 'bagus';
  const sudahAjari = msg.umpanBalik === 'diajarkan';
  const blokPikir = !isUser && msg.pemikiran
    ? `<details class="as-think-box"><summary>${esc(tr('Proses Berpikir'))}</summary><div class="as-think-isi">${renderTeksAman(msg.pemikiran)}</div></details>`
    : '';

  return `<article class="as-row ${isUser ? 'as-row-user' : 'as-row-ai'}" data-msg-id="${esc(msg.id)}">
    ${avatar}
    <div class="as-bubble ${isUser ? 'as-bubble-user' : 'as-bubble-ai'}">
      ${blokPikir}
      <div class="as-bubble-body">${renderTeksAman(msg.teks)}</div>
      ${!isUser ? htmlKonfirmasi(msg) : ''}
      ${!isUser ? htmlAksi(msg.aksi) : ''}
      <footer class="as-bubble-meta">
        ${badge}
        <time class="as-jam">${esc(formatJamPesan(msg.waktu))}</time>
        ${!isUser ? `
          <div class="as-msg-tools">
            <button type="button" class="as-tool-btn ${sudahSuka ? 'aktif' : ''}" data-as="nilai-bagus" data-msg="${esc(msg.id)}" title="${esc(tr('Tandai jawaban bagus'))}" aria-label="${esc(tr('Tandai jawaban bagus'))}">${ICO.suka}</button>
            <button type="button" class="as-tool-btn ${sudahAjari ? 'aktif' : ''}" data-as="buka-ajari" data-msg="${esc(msg.id)}" title="${esc(tr('Perbaiki & Ajari'))}" aria-label="${esc(tr('Perbaiki & Ajari'))}">${ICO.ajari}<span>${esc(sudahAjari ? tr('Terlatih') : tr('Ajari'))}</span></button>
            <button type="button" class="as-tool-btn" data-as="salin" data-msg="${esc(msg.id)}" title="${esc(tr('Salin balasan'))}" aria-label="${esc(tr('Salin balasan'))}">${ICO.salin}</button>
          </div>
        ` : ''}
      </footer>
    </div>
  </article>`;
}

function htmlStreamRow(karakter) {
  if (!sedangProses) return '';
  const teks = drafStream?.teks || '';
  const pemikiran = drafStream?.pemikiran || '';
  const sedangBerpikir = !!drafStream?.sedangBerpikir;
  return `<article class="as-row as-row-ai" id="as-stream-row">
    ${htmlAvatarKarakter(karakter, 'as-av-mini')}
    <div class="as-bubble as-bubble-ai as-bubble-stream">
      ${pemikiran ? `<details class="as-think-box" ${sedangBerpikir ? 'open' : ''}><summary>${esc(sedangBerpikir ? tr('Sedang berpikir...') : tr('Proses Berpikir'))}</summary><div class="as-think-isi" id="as-stream-think">${renderTeksAman(pemikiran)}</div></details>` : ''}
      <div class="as-bubble-body" id="as-stream-body">${teks ? renderTeksAman(teks) : `<span class="as-typing-dots"><i></i><i></i><i></i></span>`}</div>
    </div>
  </article>`;
}

function htmlKosong(lc, pref, karakter) {
  const sapa = buatSapaanKonteks(lc, pref, karakter);
  const saran = saranCepatKontekstual(lc);

  return `<section class="as-welcome">
    <div class="as-welcome-aura">
      ${htmlAvatarKarakter(karakter, 'as-welcome-av')}
    </div>
    <h2 class="as-welcome-title">${esc(sapa.judul)}</h2>
    <p class="as-welcome-sub">${esc(sapa.sub)}</p>
    <div class="as-welcome-pill">
      <span class="as-dot-live" aria-hidden="true"></span>
      <span>${esc(tr('100% Offline · Otak Instan 0 MB'))}</span>
    </div>
    <div class="as-welcome-grid">
      ${saran.map(s => `<button type="button" class="as-card-saran" data-as="${s.isiSaja ? 'isi-input' : 'kirim-cepat'}" data-teks="${esc(s.teks)}">
        <span class="as-card-saran-top">
          <span class="as-card-saran-ico" aria-hidden="true">${ICO.kilau}</span>
          <span class="as-card-saran-lbl">${esc(s.label)}</span>
        </span>
        <span class="as-card-saran-ex">${esc(s.teks)}</span>
      </button>`).join('')}
    </div>
  </section>`;
}

function htmlPemilihKarakter(aktif) {
  if (!pemilihKarTerbuka) return '';
  const semua = daftarKarakter();
  return `<div class="as-overlay" data-as="tutup-overlay">
    <section class="as-sheet" role="dialog" aria-label="${esc(tr('Pilih Karakter'))}">
      <header class="as-drawer-hd">
        <h3>${esc(tr('Pilih Karakter'))}</h3>
        <button type="button" class="as-ico-btn" data-as="tutup-overlay" aria-label="${esc(tr('Tutup'))}">${ICO.tutup}</button>
      </header>
      <div class="as-kar-list">
        ${semua.map(k => `<button type="button" class="as-kar-row ${k.id === aktif.id ? 'on' : ''}" data-as="ganti-kar" data-id="${esc(k.id)}" style="--as-ak:${esc(k.aksen)}">
          ${htmlAvatarKarakter(k, 'as-av')}
          <span class="as-kar-info">
            <strong>${esc(k.nama)}</strong>
            <small>${esc(k.tagline || k.peran || '')}</small>
          </span>
          ${k.id === aktif.id ? `<span class="as-kar-cek">✓</span>` : ''}
        </button>`).join('')}
      </div>
      <div class="as-kar-foot as-kar-foot-grid">
        <button type="button" class="as-btn-sek-pill" data-as="buka-studio">${ICO.studio}<span>${esc(tr('Studio Pro'))}</span></button>
        <button type="button" class="as-btn-sek-pill" data-as="buka-lab">${ICO.lab}<span>${esc(tr('Lab Latihan'))}</span></button>
      </div>
    </section>
  </div>`;
}

function htmlDrawer(sesiSekarang) {
  if (!drawerTerbuka) return '';
  const daftar = cariRiwayatSesi(cariSesiQ);
  return `<div class="as-overlay" data-as="tutup-overlay">
    <aside class="as-drawer" role="dialog" aria-label="${esc(tr('Riwayat Obrolan'))}">
      <header class="as-drawer-hd">
        <h3>${esc(tr('Riwayat Obrolan'))}</h3>
        <button type="button" class="as-ico-btn" data-as="tutup-overlay" aria-label="${esc(tr('Tutup'))}">${ICO.tutup}</button>
      </header>
      <div class="as-drawer-tools">
        <input type="search" class="as-drawer-cari" id="as-cari-sesi" value="${esc(cariSesiQ)}" placeholder="${esc(tr('Cari riwayat percakapan…'))}" autocomplete="off">
        <button type="button" class="as-btn-baru" data-as="sesi-baru">${ICO.baru}<span>${esc(tr('Obrolan Baru'))}</span></button>
      </div>
      <div class="as-drawer-list">
        ${daftar.length ? daftar.map(s => `<div class="as-sesi-item ${s.id === sesiSekarang.id ? 'on' : ''}">
          <button type="button" class="as-sesi-pilih" data-as="pilih-sesi" data-id="${esc(s.id)}">
            <span class="as-sesi-judul">${esc(s.judul)}</span>
            <span class="as-sesi-meta">${esc(tr('{n} pesan', { n: s.pesan.length }))}</span>
          </button>
          <button type="button" class="as-sesi-hapus" data-as="hapus-sesi" data-id="${esc(s.id)}" title="${esc(tr('Hapus obrolan'))}" aria-label="${esc(tr('Hapus obrolan'))}">${ICO.hapus}</button>
        </div>`).join('') : `<p class="as-drawer-kosong">${esc(tr('Belum ada riwayat yang cocok.'))}</p>`}
      </div>
    </aside>
  </div>`;
}

function htmlSetelan(pref, karakter) {
  if (!setelanTerbuka) return '';
  const jmlEx = daftarExemplar(karakter.id).length;
  const jmlLore = daftarLorebook(karakter.id).length;
  const jmlMem = daftarProfilUser().length;

  return `<div class="as-overlay" data-as="tutup-overlay">
    <section class="as-sheet" role="dialog" aria-label="${esc(tr('Karakter & Privasi'))}">
      <header class="as-drawer-hd">
        <h3>${esc(tr('Karakter & Privasi'))}</h3>
        <button type="button" class="as-ico-btn" data-as="tutup-overlay" aria-label="${esc(tr('Tutup'))}">${ICO.tutup}</button>
      </header>
      <div class="as-opt-group">
        <div class="as-opt-label">${esc(tr('Kustomisasi Opsional'))}</div>
        <button type="button" class="as-opt-card" data-as="buka-studio">
          <span class="as-opt-ico">${ICO.studio}</span>
          <span class="as-opt-txt">
            <strong>${esc(tr('Character Studio Pro'))}</strong>
            <small>${esc(karakter.nama)} · ${esc(tr('Kepribadian, gaya bicara, & contoh dialog'))}</small>
          </span>
          <span class="as-opt-arrow">${ICO.panah}</span>
        </button>
        <button type="button" class="as-opt-card" data-as="buka-lab">
          <span class="as-opt-ico">${ICO.lab}</span>
          <span class="as-opt-txt">
            <strong>${esc(tr('Lab Latihan & Memori'))}</strong>
            <small>${esc(tr('{ex} pelajaran · {lore} lorebook · {mem} memori', { ex: jmlEx, lore: jmlLore, mem: jmlMem }))}</small>
          </span>
          <span class="as-opt-arrow">${ICO.panah}</span>
        </button>
        <button type="button" class="as-opt-card" data-as="buka-mesin">
          <span class="as-opt-ico">${ICO.mesin}</span>
          <span class="as-opt-txt">
            <strong>${esc(tr('Mesin AI Offline'))}</strong>
            <small>${esc(statusMesinLlm().label)}</small>
          </span>
          <span class="as-opt-arrow">${ICO.panah}</span>
        </button>
      </div>
      <form class="as-form" id="as-form-pref">
        <label class="as-field">
          <span>${esc(tr('Panggilan untukmu'))}</span>
          <input type="text" name="panggilanUser" maxlength="32" value="${esc(karakter.panggilanUser || pref.panggilanUser)}" placeholder="${esc(tr('Opsional, misal namamu'))}">
        </label>
        <label class="as-toggle">
          <input type="checkbox" name="izinKonteksHidup" ${pref.izinKonteksHidup ? 'checked' : ''}>
          <span>${esc(tr('Izinkan Konteks Hidup (agenda, musik aktif, mood)'))}</span>
        </label>
        <label class="as-toggle">
          <input type="checkbox" name="konfirmasiDestruktif" ${pref.konfirmasiDestruktif ? 'checked' : ''}>
          <span>${esc(tr('Konfirmasi 1-ketuk sebelum aksi hapus'))}</span>
        </label>
        <p class="as-sheet-note">${esc(tr('Catatan terkunci dan Sampah tidak pernah dibaca oleh asisten.'))}</p>
        <div class="as-sheet-foot">
          <button type="button" class="as-btn-batal" data-as="ringkas-sesi">${esc(tr('Simpan ke Memori'))}</button>
          <button type="submit" class="as-btn-ok">${esc(tr('Simpan'))}</button>
        </div>
      </form>
    </section>
  </div>`;
}

/* Modal Correct & Teach (Fase 3.1) langsung dari pesan balasan AI */
function htmlModalAjari(sesi) {
  if (!ajariMsgId) return '';
  const msg = sesi.pesan.find(m => m.id === ajariMsgId);
  if (!msg) return '';
  const pertanyaan = cariPertanyaanSebelum(sesi, ajariMsgId);
  return `<div class="as-overlay" data-as="tutup-overlay">
    <section class="as-sheet" role="dialog" aria-label="${esc(tr('Perbaiki & Ajari'))}">
      <header class="as-drawer-hd">
        <h3>${esc(tr('Perbaiki & Ajari'))}</h3>
        <button type="button" class="as-ico-btn" data-as="tutup-overlay" aria-label="${esc(tr('Tutup'))}">${ICO.tutup}</button>
      </header>
      <form class="as-form" id="as-form-ajari">
        <p class="as-sheet-note">${esc(tr('Tulis jawaban yang lebih pas agar karakter mengingat gaya yang kamu sukai di kesempatan berikutnya.'))}</p>
        ${pertanyaan ? `<div class="as-ajari-prev"><span>${esc(tr('Situasi'))}</span><p>${esc(pertanyaan)}</p></div>` : ''}
        <label class="as-field">
          <span>${esc(tr('Jawaban ideal'))}</span>
          <textarea name="jawabanIdeal" rows="3" maxlength="600" placeholder="${esc(tr('Bagaimana seharusnya karakter menjawab...'))}">${esc(msg.teks)}</textarea>
        </label>
        <label class="as-field">
          <span>${esc(tr('Aturan singkat (opsional)'))}</span>
          <input type="text" name="aturan" maxlength="200" placeholder="${esc(tr('Mis: jawab lebih ringkas dan langsung ke inti'))}">
        </label>
        <div class="as-sheet-foot">
          <button type="button" class="as-btn-batal" data-as="tutup-overlay">${esc(tr('Batal'))}</button>
          <button type="submit" class="as-btn-ok">${esc(tr('Simpan Pelajaran'))}</button>
        </div>
      </form>
    </section>
  </div>`;
}

export function renderAsisten() {
  const sesi = sesiAktif();
  const pref = ambilPrefAsisten();
  const karakter = karakterAktif();
  const stMesin = statusMesinLlm();
  const lc = kumpulkanLivingContext(new Date(), {
    ...pref,
    panggilanUser: karakter.panggilanUser || pref.panggilanUser,
  });
  const saran = saranCepatKontekstual(lc);

  return `<div class="as-page" id="as-page" style="--as-ak:${esc(karakter.aksen)}">
    <div class="as-ambient" aria-hidden="true"></div>
    <header class="as-topbar">
      <button type="button" class="as-id as-id-btn" data-as="buka-pemilih-kar" title="${esc(tr('Pilih atau ganti karakter'))}">
        ${htmlAvatarKarakter(karakter, 'as-av')}
        <div class="as-id-txt">
          <div class="as-nama">${esc(karakter.nama)} <span class="as-caret" aria-hidden="true">▾</span></div>
          <div class="as-status">
            <span class="as-dot-live" aria-hidden="true"></span>
            <span>${esc(stMesin.jenis === 'instan' ? tr('Offline Instan · 0 MB') : stMesin.label)}</span>
          </div>
        </div>
      </button>
      <div class="as-top-acts">
        <button type="button" class="as-ico-btn" data-as="sesi-baru" title="${esc(tr('Obrolan Baru'))}" aria-label="${esc(tr('Obrolan Baru'))}">${ICO.baru}</button>
        <button type="button" class="as-ico-btn" data-as="buka-drawer" title="${esc(tr('Riwayat Obrolan'))}" aria-label="${esc(tr('Riwayat Obrolan'))}">${ICO.riwayat}</button>
        <button type="button" class="as-ico-btn" data-as="buka-setelan" title="${esc(tr('Karakter & Privasi'))}" aria-label="${esc(tr('Karakter & Privasi'))}">${ICO.menu}</button>
      </div>
    </header>

    <main class="as-feed" id="as-feed" aria-live="polite">
      ${sesi.pesan.length
        ? sesi.pesan.map(m => htmlPesan(m, karakter)).join('') + htmlStreamRow(karakter)
        : htmlKosong(lc, pref, karakter)}
    </main>

    <footer class="as-composer-wrap">
      ${sesi.pesan.length ? `
        <div class="as-chips-strip" role="list">
          ${saran.map(s => `<button type="button" class="as-chip-mini" data-as="${s.isiSaja ? 'isi-input' : 'kirim-cepat'}" data-teks="${esc(s.teks)}">${esc(s.label)}</button>`).join('')}
        </div>
      ` : ''}
      <div class="as-composer">
        <textarea id="as-input" class="as-input" rows="1" placeholder="${esc(tr('Tanya catatan, jadwalkan, atau kontrol Hara…'))}" aria-label="${esc(tr('Tulis pesan untuk Asisten Hara'))}"></textarea>
        ${sedangProses
          ? `<button type="button" class="as-send as-send-stop" id="as-stop" data-as="stop-generasi" title="${esc(tr('Hentikan generasi'))}" aria-label="${esc(tr('Hentikan generasi'))}">${ICO.stop}</button>`
          : `<button type="button" class="as-send" id="as-send" data-as="kirim" aria-label="${esc(tr('Kirim pesan'))}">${ICO.kirim}</button>`}
      </div>
    </footer>

    ${htmlDrawer(sesi)}
    ${htmlSetelan(pref, karakter)}
    ${htmlPemilihKarakter(karakter)}
    ${htmlModalAjari(sesi)}
  </div>`;
}

function gulirKeBawah() {
  const feed = document.getElementById('as-feed');
  if (feed) feed.scrollTop = feed.scrollHeight;
}

export function segarLayarAsisten({ fokusInput = false } = {}) {
  const w = document.getElementById('wrap');
  if (!w || !document.getElementById('as-page')) return;
  const inputLama = document.getElementById('as-input');
  const draf = inputLama ? inputLama.value : '';
  w.innerHTML = renderAsisten();
  const inputBaru = document.getElementById('as-input');
  if (inputBaru && draf) {
    inputBaru.value = draf;
    sesuaikanTinggiInput(inputBaru);
  }
  gulirKeBawah();
  pasangEventInput();
  if (fokusInput && inputBaru) inputBaru.focus();
}

function sesuaikanTinggiInput(el) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = Math.min(132, Math.max(40, el.scrollHeight)) + 'px';
}

function perbaruiStreamDom() {
  const row = document.getElementById('as-stream-row');
  if (!row || !drafStream) return;
  const bubble = row.querySelector('.as-bubble-stream');
  if (!bubble) return;
  const pem = drafStream.pemikiran || '';
  const txt = drafStream.teks || '';
  const bp = !!drafStream.sedangBerpikir;
  let thinkEl = document.getElementById('as-stream-think');
  if (pem && !thinkEl) {
    bubble.insertAdjacentHTML(
      'afterbegin',
      `<details class="as-think-box" ${bp ? 'open' : ''}><summary>${esc(bp ? tr('Sedang berpikir...') : tr('Proses Berpikir'))}</summary><div class="as-think-isi" id="as-stream-think"></div></details>`,
    );
    thinkEl = document.getElementById('as-stream-think');
  }
  if (thinkEl) {
    thinkEl.innerHTML = renderTeksAman(pem);
    const sum = thinkEl.parentElement?.querySelector('summary');
    if (sum) sum.textContent = bp ? tr('Sedang berpikir...') : tr('Proses Berpikir');
  }
  const bodyEl = document.getElementById('as-stream-body');
  if (bodyEl) {
    bodyEl.innerHTML = txt ? renderTeksAman(txt) : `<span class="as-typing-dots"><i></i><i></i><i></i></span>`;
  }
  gulirKeBawah();
}

export async function kirimPesanPengguna(teksMasuk) {
  const teks = String(teksMasuk || '').trim();
  if (!teks || sedangProses) return;
  sedangProses = true;
  drafStream = { teks: '', pemikiran: '', sedangBerpikir: false };
  const sesi = sesiAktif();
  const riwayatSebelum = sesi.pesan.slice();
  tambahPesan(sesi.id, { peran: 'user', teks });
  const inputEl = document.getElementById('as-input');
  if (inputEl) inputEl.value = '';
  segarLayarAsisten();

  try {
    const hasil = await prosesPesanHybrid(teks, {
      riwayatPesan: riwayatSebelum,
      onStream: ev => {
        drafStream = ev;
        perbaruiStreamDom();
      },
    });
    if (hasil.teks) {
      tambahPesan(sesi.id, {
        peran: 'assistant',
        teks: hasil.teks,
        pemikiran: hasil.pemikiran || '',
        sumber: hasil.sumber || 'instan',
        toolDipakai: hasil.toolDipakai || '',
        aksi: hasil.aksi || [],
        konfirmasi: hasil.konfirmasi || null,
        tokensPerSec: hasil.tokensPerSec || 0,
      });
    }
    if (hasil.segarLayar) {
      sedangProses = false;
      drafStream = null;
      go('asisten', { segar: true });
      return;
    }
  } finally {
    sedangProses = false;
    drafStream = null;
    segarLayarAsisten();
  }
}

async function tanganiKonfirmasi(msgId, setuju) {
  const sesi = sesiAktif();
  const msg = sesi.pesan.find(m => m.id === msgId);
  if (!msg || !msg.konfirmasi || msg.konfirmasi.status !== 'menunggu') return;

  if (!setuju) {
    perbaruiPesan(sesi.id, msgId, {
      konfirmasi: { ...msg.konfirmasi, status: 'dibatalkan' },
    });
    tambahPesan(sesi.id, {
      peran: 'assistant',
      teks: tr('Baik, aksi dibatalkan. Tidak ada data yang diubah.'),
      sumber: 'instan',
    });
    segarLayarAsisten();
    return;
  }

  const res = await jalankanTool(msg.konfirmasi.tool, msg.konfirmasi.args, { sudahKonfirmasi: true });
  perbaruiPesan(sesi.id, msgId, {
    konfirmasi: { ...msg.konfirmasi, status: 'disetujui' },
  });
  tambahPesan(sesi.id, {
    peran: 'assistant',
    teks: res.teks,
    sumber: 'aksi',
    toolDipakai: msg.konfirmasi.tool,
    aksi: res.aksi || [],
  });
  segarLayarAsisten();
}

async function tanganiAksiKartu(jenis, target) {
  if (jenis === 'buka-layar' && target) {
    go(target);
    return;
  }
  if (jenis === 'buka-catatan' && target) {
    openNote(target);
    return;
  }
  if (jenis === 'putar-lagu' && target) {
    await A.mainkanLagu(target, { putar: true });
    toast(tr('Memutar lagu pilihan…'));
    return;
  }
  if (jenis === 'kirim-teks' && target) {
    await kirimPesanPengguna(target);
  }
}

function pasangEventInput() {
  const input = document.getElementById('as-input');
  if (input && !input.dataset.bound) {
    input.dataset.bound = '1';
    input.addEventListener('input', () => sesuaikanTinggiInput(input));
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        kirimPesanPengguna(input.value);
      }
    });
  }
  const cari = document.getElementById('as-cari-sesi');
  if (cari && !cari.dataset.bound) {
    cari.dataset.bound = '1';
    cari.addEventListener('input', () => {
      cariSesiQ = cari.value;
      const listEl = document.querySelector('.as-drawer-list');
      if (listEl) {
        const sesi = sesiAktif();
        const daftar = cariRiwayatSesi(cariSesiQ);
        listEl.innerHTML = daftar.length ? daftar.map(s => `<div class="as-sesi-item ${s.id === sesi.id ? 'on' : ''}">
          <button type="button" class="as-sesi-pilih" data-as="pilih-sesi" data-id="${esc(s.id)}">
            <span class="as-sesi-judul">${esc(s.judul)}</span>
            <span class="as-sesi-meta">${esc(tr('{n} pesan', { n: s.pesan.length }))}</span>
          </button>
          <button type="button" class="as-sesi-hapus" data-as="hapus-sesi" data-id="${esc(s.id)}" title="${esc(tr('Hapus obrolan'))}" aria-label="${esc(tr('Hapus obrolan'))}">${ICO.hapus}</button>
        </div>`).join('') : `<p class="as-drawer-kosong">${esc(tr('Belum ada riwayat yang cocok.'))}</p>`;
      }
    });
  }
  const form = document.getElementById('as-form-pref');
  if (form && !form.dataset.bound) {
    form.dataset.bound = '1';
    form.addEventListener('submit', e => {
      e.preventDefault();
      const fd = new FormData(form);
      const panggilan = String(fd.get('panggilanUser') || '').trim();
      ubahPrefAsisten({
        panggilanUser: panggilan,
        izinKonteksHidup: form.querySelector('[name="izinKonteksHidup"]')?.checked !== false,
        konfirmasiDestruktif: form.querySelector('[name="konfirmasiDestruktif"]')?.checked !== false,
      });
      const k = karakterAktif();
      simpanKarakter(k.id, { panggilanUser: panggilan });
      setelanTerbuka = false;
      toast(tr('Pengaturan karakter disimpan'));
      segarLayarAsisten();
    });
  }
  const formAjari = document.getElementById('as-form-ajari');
  if (formAjari && !formAjari.dataset.bound) {
    formAjari.dataset.bound = '1';
    formAjari.addEventListener('submit', e => {
      e.preventDefault();
      const fd = new FormData(formAjari);
      const jawabanIdeal = String(fd.get('jawabanIdeal') || '').trim();
      const aturan = String(fd.get('aturan') || '').trim();
      if (!jawabanIdeal && !aturan) {
        toast(tr('Isi jawaban ideal atau aturan singkat terlebih dahulu'));
        return;
      }
      const sesi = sesiAktif();
      const msg = sesi.pesan.find(m => m.id === ajariMsgId);
      const pertanyaan = cariPertanyaanSebelum(sesi, ajariMsgId);
      tambahExemplar(karakterAktif().id, {
        pertanyaan,
        jawabanLama: msg?.teks || '',
        jawabanIdeal,
        aturan,
        penilaian: -1,
      });
      if (msg) perbaruiPesan(sesi.id, msg.id, { umpanBalik: 'diajarkan' });
      ajariMsgId = '';
      toast(tr('Pelajaran disimpan ke Exemplar Bank'));
      segarLayarAsisten();
    });
  }
}

export function pasangAsistenSetelahRender() {
  gulirKeBawah();
  pasangEventInput();
}

export function tanganiKlikAsisten(e) {
  const el = e.target.closest('[data-as]');
  if (!el) return false;
  const aksi = el.dataset.as;

  if (aksi === 'tutup-overlay') {
    if (el.classList.contains('as-overlay') && e.target !== el) return false;
    drawerTerbuka = false;
    setelanTerbuka = false;
    pemilihKarTerbuka = false;
    ajariMsgId = '';
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'buka-pemilih-kar') {
    pemilihKarTerbuka = true;
    drawerTerbuka = false;
    setelanTerbuka = false;
    ajariMsgId = '';
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'ganti-kar') {
    const baru = pilihKarakter(el.dataset.id);
    pemilihKarTerbuka = false;
    toast(tr('Karakter aktif: {nama}', { nama: baru.nama }));
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'buka-studio') {
    pemilihKarTerbuka = false;
    setelanTerbuka = false;
    drawerTerbuka = false;
    ajariMsgId = '';
    go('asisten-studio');
    return true;
  }
  if (aksi === 'buka-lab') {
    pemilihKarTerbuka = false;
    setelanTerbuka = false;
    drawerTerbuka = false;
    ajariMsgId = '';
    go('asisten-lab');
    return true;
  }
  if (aksi === 'buka-mesin') {
    pemilihKarTerbuka = false;
    setelanTerbuka = false;
    drawerTerbuka = false;
    ajariMsgId = '';
    go('asisten-mesin');
    return true;
  }
  if (aksi === 'stop-generasi') {
    hentikanGenerasiAktif();
    toast(tr('Menghentikan generasi...'));
    return true;
  }
  if (aksi === 'buka-drawer') {
    drawerTerbuka = true;
    setelanTerbuka = false;
    pemilihKarTerbuka = false;
    ajariMsgId = '';
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'buka-setelan') {
    setelanTerbuka = true;
    drawerTerbuka = false;
    pemilihKarTerbuka = false;
    ajariMsgId = '';
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'sesi-baru') {
    /* Simpan otomatis ringkasan sesi sebelumnya ke Memori Episodik bila cukup panjang */
    const lama = sesiAktif();
    if (lama && lama.pesan.length >= 4) {
      simpanRingkasanSesi(lama, karakterAktif().id);
    }
    buatSesiBaru();
    drawerTerbuka = false;
    segarLayarAsisten({ fokusInput: true });
    return true;
  }
  if (aksi === 'ringkas-sesi') {
    const res = simpanRingkasanSesi(sesiAktif(), karakterAktif().id);
    toast(res ? tr('Ringkasan sesi disimpan ke Memori Episodik') : tr('Sesi belum memiliki cukup percakapan untuk diringkas'));
    return true;
  }
  if (aksi === 'pilih-sesi') {
    pilihSesi(el.dataset.id);
    drawerTerbuka = false;
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'hapus-sesi') {
    const id = el.dataset.id;
    hapusSesi(id);
    if (!daftarSesi().length) buatSesiBaru();
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'pilih-gaya') {
    ubahPrefAsisten({ gaya: el.dataset.gaya });
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'kirim') {
    const input = document.getElementById('as-input');
    if (input) kirimPesanPengguna(input.value);
    return true;
  }
  if (aksi === 'kirim-cepat') {
    kirimPesanPengguna(el.dataset.teks || '');
    return true;
  }
  if (aksi === 'isi-input') {
    const input = document.getElementById('as-input');
    if (input) {
      input.value = el.dataset.teks || '';
      sesuaikanTinggiInput(input);
      input.focus();
    }
    return true;
  }
  if (aksi === 'konf-ya') {
    tanganiKonfirmasi(el.dataset.msg, true);
    return true;
  }
  if (aksi === 'konf-batal') {
    tanganiKonfirmasi(el.dataset.msg, false);
    return true;
  }
  if (aksi === 'aksi-kartu') {
    tanganiAksiKartu(el.dataset.jenis, el.dataset.target);
    return true;
  }
  if (aksi === 'nilai-bagus') {
    const sesi = sesiAktif();
    const msg = sesi.pesan.find(m => m.id === el.dataset.msg);
    if (msg) {
      const pertanyaan = cariPertanyaanSebelum(sesi, msg.id);
      tambahExemplar(karakterAktif().id, {
        pertanyaan,
        jawabanIdeal: msg.teks,
        penilaian: 1,
      });
      perbaruiPesan(sesi.id, msg.id, { umpanBalik: 'bagus' });
      toast(tr('Ditandai sebagai contoh jawaban bagus'));
      segarLayarAsisten();
    }
    return true;
  }
  if (aksi === 'buka-ajari') {
    ajariMsgId = el.dataset.msg || '';
    drawerTerbuka = false;
    setelanTerbuka = false;
    pemilihKarTerbuka = false;
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'salin') {
    const msg = sesiAktif().pesan.find(m => m.id === el.dataset.msg);
    if (msg && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(msg.teks).then(() => toast(tr('Disalin ke papan klip'))).catch(() => {});
    }
    return true;
  }
  return false;
}
