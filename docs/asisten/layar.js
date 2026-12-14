/* Layar Utama Asisten Karakter Hara (Fase 1):
   - Chat multi-sesi dengan riwayat & pencarian sesi.
   - Living Context adaptif + saran chip cepat kontekstual.
   - Kartu aksi interaktif (buka catatan, putar lagu, buka layar) & kartu konfirmasi destruktif 1-ketuk.
   - Sheet cepat Pengaturan Karakter & Privasi Konteks (fondasi Character Studio Pro Fase 2). */

import { esc } from '../core/dom.js?v=20261214060136';
import { t as tr } from '../core/i18n.js?v=20261214060136';
import { go } from '../core/router.js?v=20261214060136';
import { toast } from '../core/toast.js?v=20261214060136';
import { openNote } from '../notes/model.js?v=20261214060136';
import * as A from '../musik/aksi.js?v=20261214060136';
import {
  sesiAktif, daftarSesi, buatSesiBaru, pilihSesi, hapusSesi,
  tambahPesan, perbaruiPesan, cariRiwayatSesi,
  ambilPrefAsisten, ubahPrefAsisten,
} from './simpan.js?v=20261214060136';
import {
  karakterAktif, daftarKarakter, pilihKarakter, simpanKarakter,
} from './karakter.js?v=20261214060136';
import { htmlAvatarKarakter } from './karakter-layar.js?v=20261214060136';
import { kumpulkanLivingContext } from './rag-lokal.js?v=20261214060136';
import {
  prosesPesanInstan, buatSapaanKonteks, saranCepatKontekstual,
} from './otak-instan.js?v=20261214060136';
import { jalankanTool } from './tools.js?v=20261214060136';

let drawerTerbuka = false;
let setelanTerbuka = false;
let pemilihKarTerbuka = false;
let cariSesiQ = '';
let sedangProses = false;

export function tutupOverlayAsisten() {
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
  return tr('Otak Instan');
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
  const avatar = isUser
    ? ''
    : htmlAvatarKarakter(karakter, 'as-av-mini');
  const badge = !isUser && msg.sumber
    ? `<span class="as-badge-src">${esc(labelSumber(msg.sumber))}</span>`
    : '';
  return `<article class="as-row ${isUser ? 'as-row-user' : 'as-row-ai'}" data-msg-id="${esc(msg.id)}">
    ${avatar}
    <div class="as-bubble ${isUser ? 'as-bubble-user' : 'as-bubble-ai'}">
      <div class="as-bubble-body">${renderTeksAman(msg.teks)}</div>
      ${!isUser ? htmlKonfirmasi(msg) : ''}
      ${!isUser ? htmlAksi(msg.aksi) : ''}
      <footer class="as-bubble-meta">
        ${badge}
        <time class="as-jam">${esc(formatJamPesan(msg.waktu))}</time>
        ${!isUser ? `<button type="button" class="as-salin" data-as="salin" data-msg="${esc(msg.id)}" title="${esc(tr('Salin balasan'))}" aria-label="${esc(tr('Salin balasan'))}">⧉</button>` : ''}
      </footer>
    </div>
  </article>`;
}

function htmlKosong(lc, pref, karakter) {
  const sapa = buatSapaanKonteks(lc, pref, karakter);
  const saran = saranCepatKontekstual(lc);

  return `<section class="as-welcome">
    ${htmlAvatarKarakter(karakter, 'as-welcome-av')}
    <h2 class="as-welcome-title">${esc(sapa.judul)}</h2>
    <p class="as-welcome-sub">${esc(sapa.sub)}</p>
    <div class="as-welcome-pill">
      <span class="as-dot-live" aria-hidden="true"></span>
      <span>${esc(tr('100% Offline · Otak Instan 0 MB'))}</span>
    </div>
    <div class="as-welcome-grid">
      ${saran.map(s => `<button type="button" class="as-card-saran" data-as="${s.isiSaja ? 'isi-input' : 'kirim-cepat'}" data-teks="${esc(s.teks)}">
        <span class="as-card-saran-lbl">${esc(s.label)}</span>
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
        <button type="button" class="as-ico-btn" data-as="tutup-overlay" aria-label="${esc(tr('Tutup'))}">✕</button>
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
      <div class="as-kar-foot">
        <button type="button" class="as-btn-baru" data-as="buka-studio">✦ ${esc(tr('Buka Character Studio Pro'))}</button>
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
        <button type="button" class="as-ico-btn" data-as="tutup-overlay" aria-label="${esc(tr('Tutup'))}">✕</button>
      </header>
      <div class="as-drawer-tools">
        <input type="search" class="as-drawer-cari" id="as-cari-sesi" value="${esc(cariSesiQ)}" placeholder="${esc(tr('Cari riwayat percakapan…'))}" autocomplete="off">
        <button type="button" class="as-btn-baru" data-as="sesi-baru">+ ${esc(tr('Obrolan Baru'))}</button>
      </div>
      <div class="as-drawer-list">
        ${daftar.length ? daftar.map(s => `<div class="as-sesi-item ${s.id === sesiSekarang.id ? 'on' : ''}">
          <button type="button" class="as-sesi-pilih" data-as="pilih-sesi" data-id="${esc(s.id)}">
            <span class="as-sesi-judul">${esc(s.judul)}</span>
            <span class="as-sesi-meta">${esc(tr('{n} pesan', { n: s.pesan.length }))}</span>
          </button>
          <button type="button" class="as-sesi-hapus" data-as="hapus-sesi" data-id="${esc(s.id)}" title="${esc(tr('Hapus obrolan'))}" aria-label="${esc(tr('Hapus obrolan'))}">🗑</button>
        </div>`).join('') : `<p class="as-drawer-kosong">${esc(tr('Belum ada riwayat yang cocok.'))}</p>`}
      </div>
    </aside>
  </div>`;
}

function htmlSetelan(pref, karakter) {
  if (!setelanTerbuka) return '';
  return `<div class="as-overlay" data-as="tutup-overlay">
    <section class="as-sheet" role="dialog" aria-label="${esc(tr('Karakter & Privasi'))}">
      <header class="as-drawer-hd">
        <h3>${esc(tr('Karakter & Privasi'))}</h3>
        <button type="button" class="as-ico-btn" data-as="tutup-overlay" aria-label="${esc(tr('Tutup'))}">✕</button>
      </header>
      <form class="as-form" id="as-form-pref">
        <div class="as-studio-banner">
          <div>
            <strong>${esc(karakter.nama)}</strong>
            <small>${esc(karakter.tagline || tr('Edit 6 dimensi kepribadian, gaya bicara, & Few-Shot'))}</small>
          </div>
          <button type="button" class="as-btn-ok" data-as="buka-studio">${esc(tr('Studio Pro'))}</button>
        </div>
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
          <button type="submit" class="as-btn-ok">${esc(tr('Simpan'))}</button>
        </div>
      </form>
    </section>
  </div>`;
}

export function renderAsisten() {
  const sesi = sesiAktif();
  const pref = ambilPrefAsisten();
  const karakter = karakterAktif();
  const lc = kumpulkanLivingContext(new Date(), {
    ...pref,
    panggilanUser: karakter.panggilanUser || pref.panggilanUser,
  });
  const saran = saranCepatKontekstual(lc);

  return `<div class="as-page" id="as-page" style="--as-ak:${esc(karakter.aksen)}">
    <header class="as-topbar">
      <button type="button" class="as-id as-id-btn" data-as="buka-pemilih-kar" title="${esc(tr('Pilih atau ganti karakter'))}">
        ${htmlAvatarKarakter(karakter, 'as-av')}
        <div class="as-id-txt">
          <div class="as-nama">${esc(karakter.nama)} <span class="as-caret" aria-hidden="true">▾</span></div>
          <div class="as-status">
            <span class="as-dot-live" aria-hidden="true"></span>
            <span>${esc(tr('Offline Instan · 0 MB'))}</span>
          </div>
        </div>
      </button>
      <div class="as-top-acts">
        <button type="button" class="as-ico-btn" data-as="buka-studio" title="${esc(tr('Character Studio Pro'))}" aria-label="${esc(tr('Character Studio Pro'))}">✦</button>
        <button type="button" class="as-ico-btn" data-as="buka-drawer" title="${esc(tr('Riwayat Obrolan'))}" aria-label="${esc(tr('Riwayat Obrolan'))}">☰</button>
        <button type="button" class="as-ico-btn" data-as="sesi-baru" title="${esc(tr('Obrolan Baru'))}" aria-label="${esc(tr('Obrolan Baru'))}">＋</button>
        <button type="button" class="as-ico-btn" data-as="buka-setelan" title="${esc(tr('Karakter & Privasi'))}" aria-label="${esc(tr('Karakter & Privasi'))}">⚙</button>
      </div>
    </header>

    <main class="as-feed" id="as-feed" aria-live="polite">
      ${sesi.pesan.length
        ? sesi.pesan.map(m => htmlPesan(m, karakter)).join('')
        : htmlKosong(lc, pref, karakter)}
    </main>

    <footer class="as-composer-wrap">
      <div class="as-chips-strip" role="list">
        ${saran.map(s => `<button type="button" class="as-chip-mini" data-as="${s.isiSaja ? 'isi-input' : 'kirim-cepat'}" data-teks="${esc(s.teks)}">${esc(s.label)}</button>`).join('')}
      </div>
      <div class="as-composer">
        <textarea id="as-input" class="as-input" rows="1" placeholder="${esc(tr('Tanya catatan, jadwalkan, atau kontrol Hara…'))}" aria-label="${esc(tr('Tulis pesan untuk Asisten Hara'))}"></textarea>
        <button type="button" class="as-send" id="as-send" data-as="kirim" aria-label="${esc(tr('Kirim pesan'))}" ${sedangProses ? 'disabled' : ''}>↑</button>
      </div>
    </footer>

    ${htmlDrawer(sesi)}
    ${htmlSetelan(pref, karakter)}
    ${htmlPemilihKarakter(karakter)}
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

export async function kirimPesanPengguna(teksMasuk) {
  const teks = String(teksMasuk || '').trim();
  if (!teks || sedangProses) return;
  sedangProses = true;
  const sesi = sesiAktif();
  tambahPesan(sesi.id, { peran: 'user', teks });
  const inputEl = document.getElementById('as-input');
  if (inputEl) inputEl.value = '';
  segarLayarAsisten();

  try {
    const hasil = await prosesPesanInstan(teks);
    if (hasil.teks) {
      tambahPesan(sesi.id, {
        peran: 'assistant',
        teks: hasil.teks,
        sumber: hasil.sumber || 'instan',
        toolDipakai: hasil.toolDipakai || '',
        aksi: hasil.aksi || [],
        konfirmasi: hasil.konfirmasi || null,
      });
    }
    if (hasil.segarLayar) {
      go('asisten', { segar: true });
      return;
    }
  } finally {
    sedangProses = false;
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
          <button type="button" class="as-sesi-hapus" data-as="hapus-sesi" data-id="${esc(s.id)}" title="${esc(tr('Hapus obrolan'))}" aria-label="${esc(tr('Hapus obrolan'))}">🗑</button>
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
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'buka-pemilih-kar') {
    pemilihKarTerbuka = true;
    drawerTerbuka = false;
    setelanTerbuka = false;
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
    go('asisten-studio');
    return true;
  }
  if (aksi === 'buka-drawer') {
    drawerTerbuka = true;
    setelanTerbuka = false;
    pemilihKarTerbuka = false;
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'buka-setelan') {
    setelanTerbuka = true;
    drawerTerbuka = false;
    pemilihKarTerbuka = false;
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'sesi-baru') {
    buatSesiBaru();
    drawerTerbuka = false;
    segarLayarAsisten({ fokusInput: true });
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
  if (aksi === 'salin') {
    const msg = sesiAktif().pesan.find(m => m.id === el.dataset.msg);
    if (msg && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(msg.teks).then(() => toast(tr('Disalin ke papan klip'))).catch(() => {});
    }
    return true;
  }
  return false;
}
