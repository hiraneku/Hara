/* Layar Character Studio Pro (`asisten-studio`):
   - Multi-karakter: pilih, buat baru, duplikat, hapus, reset preset bawaan.
   - 5 Tab Editor: Identitas & Avatar (Ikon / Foto / Studio Piksel), 6 Slider Kepribadian,
     Gaya Bicara & Aturan (Quirks, Always Do, Never Say, Sapaan per Waktu),
     Bank Contoh Dialog (Few-Shot), dan Persona Anchor + Pratinjau System Prompt.
   - Ekspor & Impor Character Card V2 JSON (kompatibel Hara V2 & standar komunitas). */

import { esc } from '../core/dom.js?v=20261214100405';
import { t as tr } from '../core/i18n.js?v=20261214100405';
import { go } from '../core/router.js?v=20261214100405';
import { toast } from '../core/toast.js?v=20261214100405';
import { daftarProyek as daftarProyekPiksel } from '../pixel/simpan.js?v=20261214100405';
import {
  daftarKarakter, karakterAktif, pilihKarakter, buatKarakter,
  simpanKarakter, duplikatKarakter, hapusKarakter, resetKarakterBawaan,
  WARNA_AKSEN_PRESET, IKON_AVATAR, DIMENSI_META,
  susunPersonaAnchor, susunSystemPrompt, estimasiTokenTeks,
  eksporCharacterCardV2, svgIkonAvatar,
} from './karakter.js?v=20261214100405';
import {
  eksporBundelKarakter, imporBundelKarakter,
} from './bundel-karakter.js?v=20261214100405';

let tabAktif = 'identitas'; /* identitas | kepribadian | gaya | dialog | anchor */
let modalPikselTerbuka = false;
let cacheProyekPiksel = [];

/* Helper bersama untuk merender avatar karakter di Chat maupun Studio. */
export function htmlAvatarKarakter(karakter, kelas = 'as-av') {
  const k = karakter || karakterAktif();
  const aksen = k?.aksen || '#3F6F5B';
  const av = k?.avatar || { jenis: 'ikon', ikon: 'hara', dataUrl: '' };
  if ((av.jenis === 'gambar' || av.jenis === 'piksel') && av.dataUrl) {
    const crisp = av.jenis === 'piksel' ? ' as-av-crisp' : '';
    return `<div class="${kelas} as-av-imgwrap" style="--as-ak:${esc(aksen)}" aria-hidden="true"><img src="${esc(av.dataUrl)}" alt="" class="as-av-img${crisp}"></div>`;
  }
  return `<div class="${kelas}" style="--as-ak:${esc(aksen)}" aria-hidden="true">${svgIkonAvatar(av.ikon)}</div>`;
}

export function tutupOverlayStudio() {
  if (modalPikselTerbuka) {
    modalPikselTerbuka = false;
    segarStudio();
    return true;
  }
  return false;
}

function htmlTabIdentitas(k) {
  return `<div class="cs-section">
    <div class="cs-grid-2">
      <label class="as-field">
        <span>${esc(tr('Nama karakter'))}</span>
        <input type="text" data-cs-input="nama" maxlength="36" value="${esc(k.nama)}" placeholder="Hara">
      </label>
      <label class="as-field">
        <span>${esc(tr('Panggilan untukmu'))}</span>
        <input type="text" data-cs-input="panggilanUser" maxlength="32" value="${esc(k.panggilanUser)}" placeholder="${esc(tr('Opsional, misal namamu'))}">
      </label>
    </div>

    <label class="as-field">
      <span>${esc(tr('Tagline / peran singkat'))}</span>
      <input type="text" data-cs-input="tagline" maxlength="90" value="${esc(k.tagline)}" placeholder="${esc(tr('Mis. Pendamping harian yang hangat & teratur'))}">
    </label>

    <label class="as-field">
      <span>${esc(tr('Deskripsi peran'))}</span>
      <textarea rows="3" data-cs-input="peran" maxlength="500" placeholder="${esc(tr('Jelaskan peran utama karakter ini untukmu…'))}">${esc(k.peran)}</textarea>
    </label>

    <label class="as-field">
      <span>${esc(tr('Latar belakang (Backstory)'))}</span>
      <textarea rows="4" data-cs-input="backstory" maxlength="1500" placeholder="${esc(tr('Cerita latar, hobi, sudut pandang, atau kepribadian mendalam…'))}">${esc(k.backstory)}</textarea>
    </label>

    <div class="as-field">
      <span>${esc(tr('Avatar karakter'))}</span>
      <div class="cs-av-bar">
        ${htmlAvatarKarakter(k, 'cs-av-preview')}
        <div class="cs-av-acts">
          <button type="button" class="cs-btn-sec" data-cs="unggah-foto">${esc(tr('Unggah Foto'))}</button>
          <button type="button" class="cs-btn-sec" data-cs="ambil-piksel">${esc(tr('Dari Studio Piksel'))}</button>
          <input type="file" id="cs-file-avatar" accept="image/*" hidden>
        </div>
      </div>
      <div class="cs-ikon-grid">
        ${IKON_AVATAR.map(ik => `<button type="button" class="cs-ikon-btn ${k.avatar.jenis === 'ikon' && k.avatar.ikon === ik.id ? 'on' : ''}" data-cs="pilih-ikon" data-ikon="${ik.id}" title="${esc(tr(ik.label))}" aria-label="${esc(tr(ik.label))}">${svgIkonAvatar(ik.id)}</button>`).join('')}
      </div>
    </div>

    <div class="as-field">
      <span>${esc(tr('Warna aksen tema obrolan'))}</span>
      <div class="cs-warna-row">
        ${WARNA_AKSEN_PRESET.map(w => `<button type="button" class="cs-swatch ${k.aksen.toLowerCase() === w.hex.toLowerCase() ? 'on' : ''}" style="background:${w.hex}" data-cs="pilih-warna" data-hex="${w.hex}" title="${esc(tr(w.nama))}" aria-label="${esc(tr(w.nama))}"></button>`).join('')}
        <label class="cs-swatch-kustom" title="${esc(tr('Warna kustom'))}">
          <input type="color" id="cs-warna-kustom" value="${esc(k.aksen)}" aria-label="${esc(tr('Warna kustom'))}">
          <span>+</span>
        </label>
      </div>
    </div>
  </div>`;
}

function htmlTabKepribadian(k) {
  return `<div class="cs-section">
    <div class="cs-preset-bar">
      <span class="cs-sub-lbl">${esc(tr('Preset cepat:'))}</span>
      <button type="button" class="cs-pill" data-cs="preset-dim" data-preset="hangat">${esc(tr('Hangat'))}</button>
      <button type="button" class="cs-pill" data-cs="preset-dim" data-preset="santai">${esc(tr('Santai'))}</button>
      <button type="button" class="cs-pill" data-cs="preset-dim" data-preset="tegas">${esc(tr('Tegas'))}</button>
      <button type="button" class="cs-pill" data-cs="preset-dim" data-preset="analitis">${esc(tr('Analitis'))}</button>
    </div>

    <div class="cs-sliders">
      ${DIMENSI_META.map(m => {
        const nilai = k.dimensi?.[m.id] ?? 50;
        return `<div class="cs-slider-card">
          <div class="cs-slider-hd">
            <span class="cs-slider-kiri">${esc(tr(m.kiri))}</span>
            <strong class="cs-slider-val" id="cs-val-${m.id}">${nilai}</strong>
            <span class="cs-slider-kanan">${esc(tr(m.kanan))}</span>
          </div>
          <input type="range" class="cs-range" min="0" max="100" step="1" value="${nilai}" data-cs-dim="${m.id}" aria-label="${esc(tr(m.kiri))} - ${esc(tr(m.kanan))}">
          <div class="cs-slider-ket">
            <span>${esc(tr(m.ketKiri))}</span>
            <span>${esc(tr(m.ketKanan))}</span>
          </div>
        </div>`;
      }).join('')}
    </div>
  </div>`;
}

function htmlDaftarChipEdit(daftar, jenis, placeholder, tombolLabel) {
  return `<div class="cs-list-wrap">
    <div class="cs-chip-list">
      ${daftar.length ? daftar.map((item, idx) => `<span class="cs-tag-item">
        <span>${esc(item)}</span>
        <button type="button" class="cs-tag-del" data-cs="hapus-${jenis}" data-idx="${idx}" aria-label="${esc(tr('Hapus'))}">✕</button>
      </span>`).join('') : `<span class="cs-empty-hint">${esc(tr('Belum ada entri.'))}</span>`}
    </div>
    <div class="cs-add-row">
      <input type="text" id="cs-add-${jenis}" placeholder="${esc(placeholder)}" maxlength="180">
      <button type="button" class="cs-btn-sec" data-cs="tambah-${jenis}">${esc(tombolLabel)}</button>
    </div>
  </div>`;
}

function htmlTabGaya(k) {
  const g = k.gayaBicara;
  const sapaList = [
    { id: 'pagi',  label: tr('Sapaan pagi') },
    { id: 'siang', label: tr('Sapaan siang') },
    { id: 'sore',  label: tr('Sapaan sore') },
    { id: 'malam', label: tr('Sapaan malam') },
    { id: 'larut', label: tr('Sapaan larut malam') },
  ];
  return `<div class="cs-section">
    <div class="as-field">
      <span>${esc(tr('Kata khas / partikel (Quirks)'))}</span>
      ${htmlDaftarChipEdit(g.kataKhas, 'quirk', tr('Contoh: ya, nih, mantap, pelan-pelan…'), tr('Tambah'))}
    </div>

    <div class="cs-grid-2">
      <label class="as-field">
        <span>${esc(tr('Bahasa utama karakter'))}</span>
        <select data-cs-input="bahasaUtama">
          <option value="ikut" ${g.bahasaUtama === 'ikut' ? 'selected' : ''}>${esc(tr('Ikuti bahasa Hara'))}</option>
          <option value="id" ${g.bahasaUtama === 'id' ? 'selected' : ''}>Bahasa Indonesia</option>
          <option value="en" ${g.bahasaUtama === 'en' ? 'selected' : ''}>English</option>
          <option value="ja" ${g.bahasaUtama === 'ja' ? 'selected' : ''}>日本語</option>
        </select>
      </label>
      <label class="as-field">
        <span>${esc(tr('Pola kalimat'))}</span>
        <input type="text" data-cs-input="polaKalimat" maxlength="320" value="${esc(g.polaKalimat)}" placeholder="${esc(tr('Mis. Pendek, hangat, mudah dipindai'))}">
      </label>
    </div>

    <div class="as-field">
      <span>${esc(tr('Aturan wajib (Always Do)'))}</span>
      ${htmlDaftarChipEdit(g.aturanWajib, 'wajib', tr('Contoh: Selalu berikan 1 langkah praktis…'), tr('Tambah'))}
    </div>

    <div class="as-field">
      <span>${esc(tr('Larangan (Never Say / Never Do)'))}</span>
      ${htmlDaftarChipEdit(g.larangan, 'larangan', tr('Contoh: Jangan menggurui, jangan pakai kata "terserah"…'), tr('Tambah'))}
    </div>

    <div class="as-field">
      <span>${esc(tr('Sapaan per waktu (gunakan {user} untuk nama panggilan)'))}</span>
      <div class="cs-sapa-grid">
        ${sapaList.map(sp => `<label class="cs-sapa-row">
          <small>${esc(sp.label)}</small>
          <input type="text" data-cs-sapa="${sp.id}" maxlength="180" value="${esc(g.sapaan?.[sp.id] || '')}">
        </label>`).join('')}
      </div>
    </div>
  </div>`;
}

function htmlTabDialog(k) {
  const list = k.contohDialog || [];
  return `<div class="cs-section">
    <p class="as-sheet-note">${esc(tr('Tambahkan contoh tanya-jawab untuk mengunci gaya bicara karakter. Contoh ini langsung dipakai Otak Instan 0 MB maupun sebagai Few-Shot prompt untuk Qwen3.5 2B.'))}</p>
    <div class="cs-dialog-list">
      ${list.length ? list.map((ex, idx) => `<div class="cs-dialog-card" data-dialog-idx="${idx}">
        <div class="cs-dialog-hd">
          <span>${esc(tr('Contoh #{n}', { n: idx + 1 }))}</span>
          <button type="button" class="cs-tag-del" data-cs="hapus-dialog" data-idx="${idx}" aria-label="${esc(tr('Hapus contoh'))}">🗑</button>
        </div>
        <label class="as-field">
          <span>${esc(tr('Pesan pengguna'))}</span>
          <input type="text" data-cs-dialog-u="${idx}" maxlength="500" value="${esc(ex.user)}" placeholder="${esc(tr('Mis. Aku lagi capek banget hari ini'))}">
        </label>
        <label class="as-field">
          <span>${esc(tr('Balasan ideal {nama}', { nama: k.nama }))}</span>
          <textarea rows="2" data-cs-dialog-a="${idx}" maxlength="800" placeholder="${esc(tr('Tulis gaya balasan khas karakter ini…'))}">${esc(ex.asisten)}</textarea>
        </label>
      </div>`).join('') : `<p class="as-drawer-kosong">${esc(tr('Belum ada contoh dialog. Ketuk tombol di bawah untuk menambah.'))}</p>`}
    </div>
    <button type="button" class="as-btn-baru" data-cs="tambah-dialog">+ ${esc(tr('Tambah Contoh Dialog'))}</button>
  </div>`;
}

function htmlTabAnchor(k) {
  const anchorHasil = susunPersonaAnchor(k);
  const promptHasil = susunSystemPrompt(k);
  const tokPrompt = estimasiTokenTeks(promptHasil);
  const tokAnchor = estimasiTokenTeks(anchorHasil);
  const contohSapa = (k.gayaBicara?.sapaan?.pagi || `Halo! Aku ${k.nama}.`)
    .replace(/\{user\}/gi, k.panggilanUser ? `, ${k.panggilanUser}` : '');

  return `<div class="cs-section">
    <div class="cs-preview-box" style="--as-ak:${esc(k.aksen)}">
      <div class="cs-preview-lbl">${esc(tr('Pratinjau langsung obrolan'))}</div>
      <div class="as-row as-row-ai">
        ${htmlAvatarKarakter(k, 'as-av-mini')}
        <div class="as-bubble as-bubble-ai">${esc(contohSapa)}</div>
      </div>
      <div class="as-row as-row-user" style="margin-top:8px">
        <div class="as-bubble as-bubble-user" style="background:${esc(k.aksen)}">${esc(tr('Bantu cek jadwalku hari ini ya!'))}</div>
      </div>
    </div>

    <label class="as-toggle">
      <input type="checkbox" id="cs-anchor-aktif" ${k.personaAnchor.aktif ? 'checked' : ''}>
      <span>${esc(tr('Aktifkan Persona Anchor (disisipkan menjelang pesan terakhir agar karakter tidak pernah luntur)'))}</span>
    </label>

    <label class="as-field">
      <span>${esc(tr('Persona Anchor kustom (kosongkan untuk otomatis dari kepribadian)'))}</span>
      <textarea rows="3" data-cs-input="anchorTeks" maxlength="600" placeholder="${esc(tr('Kosongkan untuk menggunakan Persona Anchor otomatis…'))}">${esc(k.personaAnchor.teks)}</textarea>
    </label>

    <div class="cs-code-box">
      <div class="cs-code-hd">
        <span>${esc(tr('Persona Anchor aktif'))}</span>
        <small>~${tokAnchor} ${esc(tr('token'))}</small>
      </div>
      <pre class="cs-pre">${esc(anchorHasil || tr('(Nonaktif)'))}</pre>
    </div>

    <div class="cs-code-box">
      <div class="cs-code-hd">
        <span>${esc(tr('System Prompt terkompilasi (siap Qwen3.5 2B)'))}</span>
        <small>~${tokPrompt} ${esc(tr('token'))}</small>
      </div>
      <pre class="cs-pre">${esc(promptHasil)}</pre>
    </div>
  </div>`;
}

function htmlModalPiksel() {
  if (!modalPikselTerbuka) return '';
  return `<div class="as-overlay" data-cs="tutup-modal-piksel">
    <section class="as-sheet" role="dialog" aria-label="${esc(tr('Ambil Avatar dari Studio Piksel'))}">
      <header class="as-drawer-hd">
        <h3>${esc(tr('Ambil dari Studio Piksel'))}</h3>
        <button type="button" class="as-ico-btn" data-cs="tutup-modal-piksel" aria-label="${esc(tr('Tutup'))}">✕</button>
      </header>
      <div class="cs-piksel-grid">
        ${cacheProyekPiksel.length ? cacheProyekPiksel.map(p => `<button type="button" class="cs-piksel-item" data-cs="pakai-piksel" data-thumb="${esc(p.thumb)}">
          <img src="${esc(p.thumb)}" alt="${esc(p.nama || 'Piksel')}" class="as-av-crisp">
          <span>${esc(p.nama || tr('Tanpa judul'))}</span>
        </button>`).join('') : `<p class="as-drawer-kosong">${esc(tr('Belum ada karya pixel art tersimpan. Buat dulu di Studio Piksel!'))}</p>`}
      </div>
    </section>
  </div>`;
}

export function renderCharacterStudio() {
  const daftar = daftarKarakter();
  const aktif = karakterAktif();
  const tabs = [
    { id: 'identitas',   label: tr('Identitas') },
    { id: 'kepribadian', label: tr('Kepribadian') },
    { id: 'gaya',        label: tr('Gaya & Aturan') },
    { id: 'dialog',      label: tr('Contoh Dialog') },
    { id: 'anchor',      label: tr('Anchor & Prompt') },
  ];

  let kontenTab = '';
  if (tabAktif === 'identitas') kontenTab = htmlTabIdentitas(aktif);
  else if (tabAktif === 'kepribadian') kontenTab = htmlTabKepribadian(aktif);
  else if (tabAktif === 'gaya') kontenTab = htmlTabGaya(aktif);
  else if (tabAktif === 'dialog') kontenTab = htmlTabDialog(aktif);
  else kontenTab = htmlTabAnchor(aktif);

  return `<div class="cs-page" id="cs-page" style="--as-ak:${esc(aktif.aksen)}">
    <header class="cs-strip-wrap">
      <div class="cs-strip" role="listbox" aria-label="${esc(tr('Daftar Karakter'))}">
        ${daftar.map(k => `<button type="button" class="cs-kar-pill ${k.id === aktif.id ? 'on' : ''}" data-cs="pilih-kar" data-id="${esc(k.id)}" style="--as-ak:${esc(k.aksen)}">
          ${htmlAvatarKarakter(k, 'cs-pill-av')}
          <span class="cs-pill-nama">${esc(k.nama)}</span>
        </button>`).join('')}
        <button type="button" class="cs-kar-pill cs-kar-add" data-cs="kar-baru">＋ ${esc(tr('Baru'))}</button>
      </div>
      <div class="cs-toolbar">
        <button type="button" class="cs-tool-btn" data-cs="duplikat">${esc(tr('Duplikat'))}</button>
        <button type="button" class="cs-tool-btn" data-cs="impor-json">${esc(tr('Impor JSON'))}</button>
        <button type="button" class="cs-tool-btn" data-cs="ekspor-json">${esc(tr('Ekspor JSON'))}</button>
        <button type="button" class="cs-tool-btn" data-cs="ekspor-bundel" title="${esc(tr('Ekspor karakter + Lorebook + Latihan + Suara + Memori dalam 1 berkas'))}">${esc(tr('Ekspor Bundel'))}</button>
        ${aktif.bawaan
          ? `<button type="button" class="cs-tool-btn" data-cs="reset-bawaan">${esc(tr('Reset Bawaan'))}</button>`
          : `<button type="button" class="cs-tool-btn cs-tool-danger" data-cs="hapus-kar">${esc(tr('Hapus'))}</button>`}
        <button type="button" class="cs-tool-btn cs-tool-primary" data-cs="mulai-chat">${esc(tr('Pakai & Chat'))}</button>
        <input type="file" id="cs-file-json" accept=".json,.hara-char.json,application/json" hidden>
      </div>
    </header>

    <nav class="cs-tabs" role="tablist">
      ${tabs.map(t => `<button type="button" role="tab" aria-selected="${tabAktif === t.id}" class="cs-tab ${tabAktif === t.id ? 'on' : ''}" data-cs="tab" data-tab="${t.id}">${esc(t.label)}</button>`).join('')}
    </nav>

    <main class="cs-body" id="cs-body">
      ${kontenTab}
    </main>

    ${htmlModalPiksel()}
  </div>`;
}

export function segarStudio() {
  const w = document.getElementById('wrap');
  if (!w || !document.getElementById('cs-page')) return;
  const body = document.getElementById('cs-body');
  const gulir = body ? body.scrollTop : 0;
  w.innerHTML = renderCharacterStudio();
  const bodyBaru = document.getElementById('cs-body');
  if (bodyBaru) bodyBaru.scrollTop = gulir;
  pasangEventStudio();
}

function kompresGambarAvatar(file) {
  return new Promise((res, rej) => {
    const reader = new FileReader();
    reader.onerror = () => rej(new Error('gagal baca'));
    reader.onload = () => {
      const dataAsli = String(reader.result || '');
      try {
        const img = new Image();
        img.onload = () => {
          try {
            const c = document.createElement('canvas');
            const maks = 192;
            const skala = Math.min(1, maks / Math.max(img.width || 1, img.height || 1));
            c.width = Math.max(1, Math.round(img.width * skala));
            c.height = Math.max(1, Math.round(img.height * skala));
            const ctx = c.getContext?.('2d');
            if (!ctx) return res(dataAsli.slice(0, 200000));
            ctx.drawImage(img, 0, 0, c.width, c.height);
            res(c.toDataURL('image/webp', 0.82));
          } catch {
            res(dataAsli.slice(0, 200000));
          }
        };
        img.onerror = () => res(dataAsli.slice(0, 200000));
        img.src = dataAsli;
      } catch {
        res(dataAsli.slice(0, 200000));
      }
    };
    reader.readAsDataURL(file);
  });
}

function unduhJsonKarakter(karakter) {
  const card = eksporCharacterCardV2(karakter);
  const json = JSON.stringify(card, null, 2);
  const slug = String(karakter.nama || 'hara').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'karakter';
  const namaBerkas = `${slug}-character-card-v2.json`;
  try {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = namaBerkas;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(tr('Character Card diekspor: {nama}', { nama: namaBerkas }));
  } catch {
    toast(tr('Gagal mengekspor JSON'));
  }
}

function unduhBundelKarakter(karakter) {
  const bundel = eksporBundelKarakter(karakter.id, { sertakanMemoriEpisodik: true, sertakanProfilUser: false });
  const json = JSON.stringify(bundel, null, 2);
  const slug = String(karakter.nama || 'hara').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'karakter';
  const namaBerkas = `${slug}.hara-char.json`;
  try {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = namaBerkas;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(tr('Bundel lengkap diekspor: {nama}', { nama: namaBerkas }));
  } catch {
    toast(tr('Gagal mengekspor bundel karakter'));
  }
}

export function pasangEventStudio() {
  const root = document.getElementById('cs-page');
  if (!root || root.dataset.bound) return;
  root.dataset.bound = '1';

  /* Input teks / textarea / select */
  root.addEventListener('change', e => {
    const t = e.target;
    const k = karakterAktif();

    if (t.matches('[data-cs-input]')) {
      const f = t.dataset.csInput;
      if (f === 'nama' || f === 'panggilanUser' || f === 'tagline' || f === 'peran' || f === 'backstory') {
        simpanKarakter(k.id, { [f]: t.value });
        if (f === 'nama') segarStudio();
      } else if (f === 'polaKalimat' || f === 'bahasaUtama') {
        simpanKarakter(k.id, { gayaBicara: { [f]: t.value } });
      } else if (f === 'anchorTeks') {
        simpanKarakter(k.id, { personaAnchor: { teks: t.value } });
        segarStudio();
      }
      return;
    }

    if (t.matches('[data-cs-sapa]')) {
      simpanKarakter(k.id, { gayaBicara: { sapaan: { [t.dataset.csSapa]: t.value } } });
      return;
    }

    if (t.matches('[data-cs-dialog-u], [data-cs-dialog-a]')) {
      const list = (k.contohDialog || []).slice();
      const idx = Number(t.dataset.csDialogU ?? t.dataset.csDialogA);
      if (list[idx]) {
        if (t.dataset.csDialogU !== undefined) list[idx].user = t.value;
        else list[idx].asisten = t.value;
        simpanKarakter(k.id, { contohDialog: list });
      }
      return;
    }

    if (t.id === 'cs-anchor-aktif') {
      simpanKarakter(k.id, { personaAnchor: { aktif: !!t.checked } });
      segarStudio();
      return;
    }

    if (t.id === 'cs-warna-kustom') {
      simpanKarakter(k.id, { aksen: t.value });
      segarStudio();
      return;
    }

    if (t.id === 'cs-file-avatar' && t.files?.[0]) {
      kompresGambarAvatar(t.files[0]).then(dataUrl => {
        simpanKarakter(k.id, { avatar: { jenis: 'gambar', dataUrl } });
        toast(tr('Avatar diperbarui'));
        segarStudio();
      }).catch(() => toast(tr('Gagal memuat gambar')));
      return;
    }

    if (t.id === 'cs-file-json' && t.files?.[0]) {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const res = imporBundelKarakter(String(reader.result || ''));
          if (res.ok) {
            if (res.formatBundel) {
              const s = res.statistik;
              toast(tr('Bundel "{nama}" diimpor ({lore} lore · {ex} pelajaran · {ep} memori)', {
                nama: res.karakter.nama, lore: s.lorebook, ex: s.exemplar, ep: s.episodik,
              }));
            } else {
              toast(tr('Karakter "{nama}" berhasil diimpor', { nama: res.karakter.nama }));
            }
            segarStudio();
          } else {
            toast(res.galat || tr('Gagal mengimpor Character Card'));
          }
        } catch {
          toast(tr('Gagal mengimpor Character Card'));
        }
      };
      reader.readAsText(t.files[0]);
      t.value = '';
    }
  });

  /* Slider 6 Dimensi real-time */
  root.addEventListener('input', e => {
    const t = e.target;
    if (!t.matches('[data-cs-dim]')) return;
    const dimId = t.dataset.csDim;
    const val = Number(t.value);
    const lbl = document.getElementById(`cs-val-${dimId}`);
    if (lbl) lbl.textContent = String(val);
    const k = karakterAktif();
    simpanKarakter(k.id, { dimensi: { [dimId]: val } });
  });
}

export async function tanganiKlikStudio(e) {
  const el = e.target.closest('[data-cs]');
  if (!el) return false;
  const aksi = el.dataset.cs;
  const k = karakterAktif();

  if (aksi === 'tutup-modal-piksel') {
    if (el.classList.contains('as-overlay') && e.target !== el) return false;
    modalPikselTerbuka = false;
    segarStudio();
    return true;
  }
  if (aksi === 'tab') {
    tabAktif = el.dataset.tab || 'identitas';
    segarStudio();
    return true;
  }
  if (aksi === 'pilih-kar') {
    pilihKarakter(el.dataset.id);
    segarStudio();
    return true;
  }
  if (aksi === 'kar-baru') {
    const baru = buatKarakter({ nama: tr('Karakter Baru'), tagline: tr('Karakter kustom milikmu') });
    if (baru) {
      tabAktif = 'identitas';
      toast(tr('Karakter baru dibuat'));
      segarStudio();
    } else {
      toast(tr('Batas maksimal karakter tercapai'));
    }
    return true;
  }
  if (aksi === 'duplikat') {
    const salin = duplikatKarakter(k.id);
    if (salin) {
      toast(tr('Karakter diduplikat: {nama}', { nama: salin.nama }));
      segarStudio();
    }
    return true;
  }
  if (aksi === 'hapus-kar') {
    if (hapusKarakter(k.id)) {
      toast(tr('Karakter "{nama}" dihapus', { nama: k.nama }));
      segarStudio();
    }
    return true;
  }
  if (aksi === 'reset-bawaan') {
    resetKarakterBawaan(k.id);
    toast(tr('Karakter "{nama}" dikembalikan ke bawaan', { nama: k.nama }));
    segarStudio();
    return true;
  }
  if (aksi === 'ekspor-json') {
    unduhJsonKarakter(k);
    return true;
  }
  if (aksi === 'ekspor-bundel') {
    unduhBundelKarakter(k);
    return true;
  }
  if (aksi === 'impor-json') {
    document.getElementById('cs-file-json')?.click();
    return true;
  }
  if (aksi === 'mulai-chat') {
    go('asisten');
    return true;
  }
  if (aksi === 'pilih-ikon') {
    simpanKarakter(k.id, { avatar: { jenis: 'ikon', ikon: el.dataset.ikon, dataUrl: '' } });
    segarStudio();
    return true;
  }
  if (aksi === 'unggah-foto') {
    document.getElementById('cs-file-avatar')?.click();
    return true;
  }
  if (aksi === 'ambil-piksel') {
    try {
      const proyek = await daftarProyekPiksel();
      cacheProyekPiksel = (proyek || []).filter(p => p && p.thumb);
    } catch {
      cacheProyekPiksel = [];
    }
    modalPikselTerbuka = true;
    segarStudio();
    return true;
  }
  if (aksi === 'pakai-piksel') {
    simpanKarakter(k.id, { avatar: { jenis: 'piksel', dataUrl: el.dataset.thumb || '' } });
    modalPikselTerbuka = false;
    toast(tr('Avatar pixel art diterapkan'));
    segarStudio();
    return true;
  }
  if (aksi === 'pilih-warna') {
    simpanKarakter(k.id, { aksen: el.dataset.hex });
    segarStudio();
    return true;
  }
  if (aksi === 'preset-dim') {
    const p = el.dataset.preset;
    const peta = {
      hangat:   { hangat: 88, santai: 70, humoris: 52, mendalam: 58, empatik: 86, proaktif: 66 },
      santai:   { hangat: 86, santai: 94, humoris: 85, mendalam: 42, empatik: 78, proaktif: 60 },
      tegas:    { hangat: 48, santai: 22, humoris: 15, mendalam: 74, empatik: 34, proaktif: 92 },
      analitis: { hangat: 42, santai: 35, humoris: 20, mendalam: 88, empatik: 24, proaktif: 72 },
    };
    if (peta[p]) {
      simpanKarakter(k.id, { dimensi: peta[p] });
      segarStudio();
    }
    return true;
  }
  if (aksi === 'tambah-quirk' || aksi === 'tambah-wajib' || aksi === 'tambah-larangan') {
    const jenis = aksi.replace('tambah-', '');
    const inp = document.getElementById(`cs-add-${jenis}`);
    const val = inp ? inp.value.trim() : '';
    if (!val) return true;
    const mapField = { quirk: 'kataKhas', wajib: 'aturanWajib', larangan: 'larangan' };
    const field = mapField[jenis];
    const baru = [...(k.gayaBicara?.[field] || []), val];
    simpanKarakter(k.id, { gayaBicara: { [field]: baru } });
    segarStudio();
    return true;
  }
  if (aksi === 'hapus-quirk' || aksi === 'hapus-wajib' || aksi === 'hapus-larangan') {
    const jenis = aksi.replace('hapus-', '');
    const idx = Number(el.dataset.idx);
    const mapField = { quirk: 'kataKhas', wajib: 'aturanWajib', larangan: 'larangan' };
    const field = mapField[jenis];
    const baru = (k.gayaBicara?.[field] || []).filter((_, i) => i !== idx);
    simpanKarakter(k.id, { gayaBicara: { [field]: baru } });
    segarStudio();
    return true;
  }
  if (aksi === 'tambah-dialog') {
    const list = [...(k.contohDialog || []), { user: '', asisten: '' }];
    simpanKarakter(k.id, { contohDialog: list });
    segarStudio();
    return true;
  }
  if (aksi === 'hapus-dialog') {
    const idx = Number(el.dataset.idx);
    const list = (k.contohDialog || []).filter((_, i) => i !== idx);
    simpanKarakter(k.id, { contohDialog: list });
    segarStudio();
    return true;
  }
  return false;
}
