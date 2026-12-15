/* Layar Character Studio Pro (`asisten-studio`):
   - Multi-karakter: pilih, buat baru, duplikat, hapus, reset preset bawaan.
   - 5 Tab Editor: Identitas & Avatar (Ikon / Foto / Studio Piksel), 6 Slider Kepribadian,
     Gaya Bicara & Aturan (Quirks, Always Do, Never Say, Sapaan per Waktu),
     Bank Contoh Dialog (Few-Shot), dan Persona Anchor + Pratinjau System Prompt.
   - Ekspor & Impor Character Card V2 JSON (kompatibel Hara V2 & standar komunitas). */

import { esc } from '../core/dom.js?v=20261215142158';
import { t as tr } from '../core/i18n.js?v=20261215142158';
import { go } from '../core/router.js?v=20261215142158';
import { toast } from '../core/toast.js?v=20261215142158';
import { daftarProyek as daftarProyekPiksel } from '../pixel/simpan.js?v=20261215142158';
import { daftarProyek as daftarProyekFoto } from '../foto/simpan.js?v=20261215142158';
import {
  daftarKarakter, karakterAktif, pilihKarakter, buatKarakter,
  simpanKarakter, duplikatKarakter, hapusKarakter, resetKarakterBawaan,
  WARNA_AKSEN_PRESET, IKON_AVATAR, DIMENSI_META,
  susunPersonaAnchor, susunSystemPrompt, estimasiTokenTeks,
  eksporCharacterCardV2, svgIkonAvatar, adalahKarakterKhusus, punyaOwnerBond,
} from './karakter.js?v=20261215142158';
import {
  ambilStatusOwnerBond, aturKunciOwner, aturFamiliarity, resetFamiliarity,
} from './owner-bond.js?v=20261215142158';
import {
  EKSPRESI_META, EMOSI_8_META, ambilSpriteEkspresi, hitungJumlahSprite, hitungJumlahSpriteEmosi,
} from './ekspresi.js?v=20261215142158';
import {
  PREFIX_AVATAR_IDB, simpanAvatarMediaKarakter, ambilUrlAvatarTerCache, muatUrlAvatarMedia,
} from './media-chat.js?v=20261215142158';
import {
  eksporBundelKarakter, imporBundelKarakter,
} from './bundel-karakter.js?v=20261215142158';
import {
  inspeksiPromptPenuh, jalankanConsistencyBench,
} from './inspektor.js?v=20261215142158';

let tabAktif = 'identitas'; /* identitas | kepribadian | gaya | dialog | anchor */
let modalSumberTerbuka = ''; /* '' | 'piksel' | 'foto' */
let targetSpriteEkspresi = ''; /* '' untuk avatar utama, atau id ekspresi ('menyapa'..'musik') */
let cacheProyekPiksel = [];
let cacheProyekFoto = [];
let pesanUjiInspektor = '';
let pembicaraUjiInspektor = 'ordinary'; /* ordinary | owner — khusus pratinjau Studio Pro */
let hasilBenchTerakhir = null;
let hasilBenchKarId = '';
let sertakanKunciEkspor = false;

/* Hidrasi elemen <img data-as-avatar-ref="idb-avatar:..."> dari IndexedDB Blob (mendukung GIF animasi penuh). */
export function hidrasiAvatarMediaDom(root = document) {
  if (!root || typeof root.querySelectorAll !== 'function') return;
  const imgs = root.querySelectorAll('img[data-as-avatar-ref]');
  imgs.forEach(img => {
    const ref = img.dataset.asAvatarRef || '';
    if (!ref.startsWith(PREFIX_AVATAR_IDB)) return;
    const cached = ambilUrlAvatarTerCache(ref);
    if (cached) {
      if (img.getAttribute('src') !== cached) img.src = cached;
      img.style.opacity = '';
      return;
    }
    muatUrlAvatarMedia(ref).then(url => {
      if (url && img.dataset.asAvatarRef === ref) {
        img.src = url;
        img.style.opacity = '';
      }
    }).catch(() => {});
  });
}

/* Helper bersama untuk merender avatar karakter di Chat maupun Studio (mendukung Sprite Pack Fase 6.5 & GIF animasi). */
export function htmlAvatarKarakter(karakter, kelas = 'as-av', ekspresi = null) {
  const k = karakter || karakterAktif();
  const aksen = k?.aksen || '#3F6F5B';
  const av = k?.avatar || { jenis: 'ikon', ikon: 'hara', dataUrl: '' };
  const spriteUrl = ekspresi ? ambilSpriteEkspresi(k, ekspresi) : '';
  const urlPakai = spriteUrl || ((av.jenis === 'gambar' || av.jenis === 'piksel') ? av.dataUrl : '');
  if (urlPakai) {
    const crisp = (av.jenis === 'piksel' && !spriteUrl) ? ' as-av-crisp' : '';
    if (urlPakai.startsWith(PREFIX_AVATAR_IDB)) {
      const cached = ambilUrlAvatarTerCache(urlPakai);
      const srcAttr = cached ? ` src="${esc(cached)}"` : ' style="opacity:0"';
      return `<div class="${kelas} as-av-imgwrap" style="--as-ak:${esc(aksen)}" aria-hidden="true"><img${srcAttr} data-as-avatar-ref="${esc(urlPakai)}" alt="" class="as-av-img${crisp}"></div>`;
    }
    return `<div class="${kelas} as-av-imgwrap" style="--as-ak:${esc(aksen)}" aria-hidden="true"><img src="${esc(urlPakai)}" alt="" class="as-av-img${crisp}"></div>`;
  }
  return `<div class="${kelas}" style="--as-ak:${esc(aksen)}" aria-hidden="true">${svgIkonAvatar(av.ikon)}</div>`;
}

export function tutupOverlayStudio() {
  if (modalSumberTerbuka) {
    modalSumberTerbuka = '';
    targetSpriteEkspresi = '';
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
          <button type="button" class="cs-btn-sec" data-cs="ambil-foto">${esc(tr('Dari Studio Foto'))}</button>
          <input type="file" id="cs-file-avatar" class="as-sr-file" accept="image/*,.gif">
        </div>
      </div>
      <div class="cs-ikon-grid">
        ${IKON_AVATAR.map(ik => `<button type="button" class="cs-ikon-btn ${k.avatar.jenis === 'ikon' && k.avatar.ikon === ik.id ? 'on' : ''}" data-cs="pilih-ikon" data-ikon="${ik.id}" title="${esc(tr(ik.label))}" aria-label="${esc(tr(ik.label))}">${svgIkonAvatar(ik.id)}</button>`).join('')}
      </div>
    </div>

    <div class="as-field">
      <span>${esc(tr('Sprite Pack Ekspresi ({n}/6 terpasang)', { n: hitungJumlahSprite(k) }))}</span>
      <p class="as-sheet-note" style="margin:0 0 8px">${esc(tr('Pasang gambar terpisah untuk tiap kondisi suasana agar avatar berubah hidup saat mengobrol.'))}</p>
      <div class="cs-sprite-grid">
        ${Object.values(EKSPRESI_META).map(em => {
          const url = k.avatar?.ekspresiSprites?.[em.id] || '';
          const isIdb = url.startsWith(PREFIX_AVATAR_IDB);
          const cached = isIdb ? ambilUrlAvatarTerCache(url) : url;
          const imgHtml = url
            ? (isIdb
              ? `<img${cached ? ` src="${esc(cached)}"` : ' style="opacity:0"'} data-as-avatar-ref="${esc(url)}" alt="${esc(tr(em.label))}" class="as-av-img">`
              : `<img src="${esc(url)}" alt="${esc(tr(em.label))}" class="as-av-img">`)
            : `<span class="cs-sprite-ico">${esc(em.ikon)}</span>`;
          return `<div class="cs-sprite-card">
            <div class="cs-sprite-thumb" style="--as-ak:${esc(k.aksen)}">
              ${imgHtml}
            </div>
            <div class="cs-sprite-info">
              <strong>${esc(tr(em.label))}</strong>
              <div class="cs-sprite-acts">
                <button type="button" class="cs-mini-btn" data-cs="sprite-unggah" data-expr="${em.id}">${esc(tr('Foto'))}</button>
                <button type="button" class="cs-mini-btn" data-cs="sprite-piksel" data-expr="${em.id}">${esc(tr('Piksel'))}</button>
                <button type="button" class="cs-mini-btn" data-cs="sprite-foto" data-expr="${em.id}">${esc(tr('Studio'))}</button>
                ${url ? `<button type="button" class="cs-mini-btn cs-mini-del" data-cs="sprite-hapus" data-expr="${em.id}" aria-label="${esc(tr('Hapus'))}">✕</button>` : ''}
              </div>
            </div>
          </div>`;
        }).join('')}
      </div>
      <input type="file" id="cs-file-sprite" class="as-sr-file" accept="image/*,.gif">
      <div class="cs-sprite-subhd">
        <span>${esc(tr('Sprite Pack Emosi v3 ({n}/8 terpasang)', { n: hitungJumlahSpriteEmosi(k) }))}</span>
        <small>${esc(tr('Bila kosong, otomatis fallback ke 6 ekspresi aktivitas lama atau avatar utama.'))}</small>
      </div>
      <div class="cs-sprite-grid">
        ${Object.values(EMOSI_8_META).map(em => {
          const url = k.avatar?.ekspresiSprites?.[em.id] || '';
          const isIdb = url.startsWith(PREFIX_AVATAR_IDB);
          const cached = isIdb ? ambilUrlAvatarTerCache(url) : url;
          const imgHtml = url
            ? (isIdb
              ? `<img${cached ? ` src="${esc(cached)}"` : ' style="opacity:0"'} data-as-avatar-ref="${esc(url)}" alt="${esc(tr(em.label))}" class="as-av-img">`
              : `<img src="${esc(url)}" alt="${esc(tr(em.label))}" class="as-av-img">`)
            : `<span class="cs-sprite-ico">${esc(em.ikon)}</span>`;
          return `<div class="cs-sprite-card">
            <div class="cs-sprite-thumb" style="--as-ak:${esc(k.aksen)}">
              ${imgHtml}
            </div>
            <div class="cs-sprite-info">
              <strong>${esc(tr(em.label))}</strong>
              <div class="cs-sprite-acts">
                <button type="button" class="cs-mini-btn" data-cs="sprite-unggah" data-expr="${em.id}">${esc(tr('Foto'))}</button>
                <button type="button" class="cs-mini-btn" data-cs="sprite-piksel" data-expr="${em.id}">${esc(tr('Piksel'))}</button>
                <button type="button" class="cs-mini-btn" data-cs="sprite-foto" data-expr="${em.id}">${esc(tr('Studio'))}</button>
                ${url ? `<button type="button" class="cs-mini-btn cs-mini-del" data-cs="sprite-hapus" data-expr="${em.id}" aria-label="${esc(tr('Hapus'))}">✕</button>` : ''}
              </div>
            </div>
          </div>`;
        }).join('')}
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

    <div class="as-field">
      <span>${esc(tr('Relasi & Mood Bawaan Karakter'))}</span>
      <div class="cs-grid-2">
        <label class="as-field">
          <span>${esc(tr('Status relasi'))}</span>
          <input type="text" data-cs-rel="status" maxlength="60" value="${esc(k.relasi?.status || '')}" placeholder="${esc(tr('Mis. Sahabat dekat, Mentor, Rekan kerja'))}">
        </label>
        <label class="as-field">
          <span>${esc(tr('Mood bawaan'))}</span>
          <input type="text" data-cs-rel="moodDefault" maxlength="60" value="${esc(k.relasi?.moodDefault || '')}" placeholder="${esc(tr('Mis. Tenang & suportif, Ceria'))}">
        </label>
      </div>
      <div class="cs-slider-card" style="margin-top:8px">
        <div class="cs-slider-hd">
          <span class="cs-slider-kiri">${esc(tr('Baru kenal'))}</span>
          <strong class="cs-slider-val" id="cs-val-akrab">${esc(k.relasi?.tingkatAkrab ?? 65)}</strong>
          <span class="cs-slider-kanan">${esc(tr('Sangat akrab'))}</span>
        </div>
        <input type="range" class="cs-range" min="0" max="100" step="1" value="${esc(k.relasi?.tingkatAkrab ?? 65)}" id="cs-rel-akrab" aria-label="${esc(tr('Tingkat keakraban'))}">
      </div>
    </div>

    <div class="as-field">
      <span>${esc(tr('Skenario Pembuka (Alternate Greetings)'))}</span>
      <p class="as-sheet-note" style="margin:0 0 8px">${esc(tr('Tambahkan beberapa sapaan/skenario pembuka untuk dipilih 1-ketuk saat memulai obrolan baru.'))}</p>
      <div class="cs-dialog-list">
        ${(k.sapaanAlternatif || []).length ? (k.sapaanAlternatif || []).map((al, idx) => `<div class="cs-dialog-card">
          <div class="cs-dialog-hd">
            <span>${esc(tr('Skenario #{n}', { n: idx + 1 }))}</span>
            <button type="button" class="cs-tag-del" data-cs="hapus-alt" data-idx="${idx}" aria-label="${esc(tr('Hapus'))}">🗑</button>
          </div>
          <label class="as-field">
            <span>${esc(tr('Judul skenario'))}</span>
            <input type="text" data-cs-alt-j="${idx}" maxlength="50" value="${esc(al.judul)}" placeholder="${esc(tr('Mis. Kafe Hujan, Sesi Belajar'))}">
          </label>
          <label class="as-field">
            <span>${esc(tr('Teks pembuka karakter'))}</span>
            <textarea rows="2" data-cs-alt-t="${idx}" maxlength="600" placeholder="${esc(tr('*Menyodorkan secangkir kopi hangat.* "Mau mulai dari mana hari ini?"'))}">${esc(al.teks)}</textarea>
          </label>
        </div>`).join('') : `<span class="cs-empty-hint">${esc(tr('Belum ada skenario pembuka alternatif.'))}</span>`}
      </div>
      <button type="button" class="cs-btn-sec" style="margin-top:8px" data-cs="tambah-alt">+ ${esc(tr('Tambah Skenario Pembuka'))}</button>
    </div>
  </div>`;
}

function htmlTabDialog(k) {
  const list = k.contohDialog || [];
  const labelSasaran = s => s === 'owner' ? tr('Mode Hira') : (s === 'ordinary' ? tr('Mode Tamu') : tr('Semua'));
  const readOnly = adalahKarakterKhusus(k);
  return `<div class="cs-section">
    <p class="as-sheet-note">${esc(tr('Tambahkan contoh tanya-jawab untuk mengunci gaya bicara karakter. Contoh ini langsung dipakai Otak Instan 0 MB maupun sebagai Few-Shot prompt untuk Qwen3.5 2B.'))}</p>
    <div class="cs-dialog-list">
      ${list.length ? list.map((ex, idx) => `<div class="cs-dialog-card" data-dialog-idx="${idx}">
        <div class="cs-dialog-hd">
          <div class="cs-dialog-hd-left">
            <span>${esc(tr('Contoh #{n}', { n: idx + 1 }))}</span>
            ${readOnly
              ? `<span class="cs-dialog-sasaran cs-sasaran-${esc(ex.sasaran || 'semua')}">${esc(labelSasaran(ex.sasaran || 'semua'))}</span>`
              : `<select class="cs-dialog-sel" data-cs-dialog-s="${idx}" aria-label="${esc(tr('Sasaran contoh dialog'))}">
                  <option value="semua" ${(ex.sasaran || 'semua') === 'semua' ? 'selected' : ''}>${esc(tr('Semua'))}</option>
                  <option value="ordinary" ${ex.sasaran === 'ordinary' ? 'selected' : ''}>${esc(tr('Mode Tamu'))}</option>
                  <option value="owner" ${ex.sasaran === 'owner' ? 'selected' : ''}>${esc(tr('Mode Hira'))}</option>
                </select>`}
          </div>
          ${readOnly ? '' : `<button type="button" class="cs-tag-del" data-cs="hapus-dialog" data-idx="${idx}" aria-label="${esc(tr('Hapus contoh'))}">🗑</button>`}
        </div>
        <label class="as-field">
          <span>${esc(tr('Pesan pengguna'))}</span>
          <input type="text" data-cs-dialog-u="${idx}" maxlength="500" value="${esc(ex.user)}" ${readOnly ? 'disabled' : ''} placeholder="${esc(tr('Mis. Aku lagi capek banget hari ini'))}">
        </label>
        <label class="as-field">
          <span>${esc(tr('Balasan ideal {nama}', { nama: k.nama }))}</span>
          <textarea rows="2" data-cs-dialog-a="${idx}" maxlength="800" ${readOnly ? 'disabled' : ''} placeholder="${esc(tr('Tulis gaya balasan khas karakter ini…'))}">${esc(ex.asisten)}</textarea>
        </label>
      </div>`).join('') : `<p class="as-drawer-kosong">${esc(tr('Belum ada contoh dialog. Ketuk tombol di bawah untuk menambah.'))}</p>`}
    </div>
    ${readOnly ? '' : `<button type="button" class="as-btn-baru" data-cs="tambah-dialog">+ ${esc(tr('Tambah Contoh Dialog'))}</button>`}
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
    <fieldset class="cs-readonly-fs" ${adalahKarakterKhusus(k) ? 'disabled' : ''}>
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

    <div class="cs-an-box">
      <label class="as-toggle">
        <input type="checkbox" id="cs-an-aktif" ${k.authorsNote?.aktif ? 'checked' : ''}>
        <span>${esc(tr("Aktifkan Author's Note Dinamis (sisipan instruksi arah/suasana di tengah riwayat)"))}</span>
      </label>
      <div class="cs-slider-card" style="margin:8px 0">
        <div class="cs-slider-hd">
          <span class="cs-slider-kiri">${esc(tr('Kedalaman sisipan'))}</span>
          <strong class="cs-slider-val" id="cs-val-an-ked">${esc(k.authorsNote?.kedalaman ?? 2)}</strong>
          <span class="cs-slider-kanan">${esc(tr('pesan sebelum akhir'))}</span>
        </div>
        <input type="range" class="cs-range" min="1" max="6" step="1" value="${esc(k.authorsNote?.kedalaman ?? 2)}" id="cs-an-ked" aria-label="${esc(tr('Kedalaman Author Note'))}">
      </div>
      <label class="as-field">
        <span>${esc(tr("Isi Author's Note (bawaan karakter, bisa di-override per sesi di chat)"))}</span>
        <textarea rows="3" data-cs-input="anTeks" maxlength="500" placeholder="${esc(tr('Mis. Gunakan gaya narasi *miring* untuk aksi & kalimat dialog yang hangat.'))}">${esc(k.authorsNote?.teks || '')}</textarea>
      </label>
    </div>
    </fieldset>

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

    ${htmlPanelInspektorDanBench(k)}
  </div>`;
}

function htmlPanelInspektorDanBench(k) {
  const punyaBond = punyaOwnerBond(k);
  const modeSp = punyaBond ? (pembicaraUjiInspektor === 'owner' ? 'owner' : 'ordinary') : 'ordinary';
  const kueri = pesanUjiInspektor || (k.contohDialog?.find(x => !x.sasaran || x.sasaran === 'semua' || x.sasaran === modeSp)?.user || tr('Halo! Apa kabar hari ini?'));
  const insp = inspeksiPromptPenuh(k, { pesanUji: kueri, pembicara: modeSp });
  const a = insp.anggaran;
  const bench = hasilBenchTerakhir && hasilBenchKarId === k.id ? hasilBenchTerakhir : null;

  return `
    <div class="cs-insp-box" id="cs-inspektor">
      <div class="cs-insp-hd">
        <div>
          <strong>${esc(tr('Inspektor Prompt Penuh'))}</strong>
          <small>${esc(tr('Payload aktual yang dikirim ke mesin LLM lokal'))}</small>
        </div>
        <span class="cs-insp-badge">${esc(a.total)} / ${esc(a.batas)} ${esc(tr('token'))} (${esc(a.persen)}%)</span>
      </div>
      ${punyaBond ? `
        <div class="cs-insp-seg" role="group" aria-label="${esc(tr('Simulasi lawan bicara'))}">
          <button type="button" class="${modeSp === 'ordinary' ? 'aktif' : ''}" data-cs="insp-pembicara" data-pembicara="ordinary">${esc(tr('Mode Tamu'))}</button>
          <button type="button" class="${modeSp === 'owner' ? 'aktif' : ''}" data-cs="insp-pembicara" data-pembicara="owner">${esc(tr('Mode Hira'))}</button>
        </div>
      ` : ''}
      <div class="cs-insp-bar" aria-hidden="true">
        <div class="cs-insp-bar-fill" style="width:${Math.min(100, a.persen)}%"></div>
      </div>
      <div class="cs-insp-chips">
        <span>${esc(tr('Persona'))}: <strong>${a.persona}</strong></span>
        <span>${esc(tr('Memori'))}: <strong>${a.memori}</strong></span>
        <span>${esc(tr('Lorebook'))}: <strong>${a.lorebook}</strong></span>
        <span>${esc(tr("Author's Note"))}: <strong>${a.authorsNote}</strong></span>
        <span>${esc(tr('Riwayat'))}: <strong>${a.riwayat}</strong></span>
        ${insp.dipicu.modeAktif ? `<span>${esc(tr('Mode'))}: <strong>${esc(insp.dipicu.modeAktif)}</strong></span>` : ''}
        ${insp.dipicu.emosiAktif ? `<span>${esc(tr('Emosi'))}: <strong>${esc(insp.dipicu.emosiAktif)}</strong></span>` : ''}
        ${insp.dipicu.bahasaTerdeteksi ? `<span>${esc(tr('Bahasa'))}: <strong>${esc(insp.dipicu.bahasaTerdeteksi)}</strong></span>` : ''}
        ${insp.dipicu.dialekTerdeteksi ? `<span>${esc(tr('Dialek'))}: <strong>${esc(insp.dipicu.dialekTerdeteksi)}</strong></span>` : ''}
        ${insp.dipicu.kedalamanKognitif ? `<span>${esc(tr('Kedalaman'))}: <strong>${esc(insp.dipicu.kedalamanKognitif)}</strong></span>` : ''}
        ${insp.dipicu.domainKeahlian ? `<span>${esc(tr('Ranah'))}: <strong>${esc(insp.dipicu.domainKeahlian)}</strong></span>` : ''}
      </div>
      <div class="cs-add-row" style="margin-top:8px">
        <input type="text" id="cs-insp-kueri" value="${esc(pesanUjiInspektor)}" maxlength="240" placeholder="${esc(tr('Ketik pesan uji untuk mengecek pemicu lore & prompt…'))}">
        <button type="button" class="cs-btn-sec" data-cs="jalankan-inspeksi">${esc(tr('Inspeksi'))}</button>
      </div>
      ${insp.dipicu.lorebook.length ? `<div class="cs-insp-lore">
        <span>${esc(tr('Lorebook terpicu:'))}</span>
        ${insp.dipicu.lorebook.map(l => `<em class="cs-insp-lore-pill">${esc(l.judul)}${l.selaluAktif ? ' ★' : ''}${l.sasaran && l.sasaran !== 'semua' ? ` · ${esc(l.sasaran === 'owner' ? tr('Mode Hira') : tr('Mode Tamu'))}` : ''}</em>`).join('')}
      </div>` : ''}
      <div class="cs-insp-msgs">
        ${insp.pesan.map(m => `<details class="cs-insp-msg">
          <summary>
            <span class="cs-insp-role cs-role-${esc(m.role)}">${esc(m.role)}</span>
            <span class="cs-insp-lbl">${esc(m.label)}</span>
            <small>~${m.token} ${esc(tr('token'))}</small>
          </summary>
          <pre class="cs-pre">${esc(m.content)}</pre>
        </details>`).join('')}
      </div>
    </div>

    <div class="cs-insp-box" id="cs-bench">
      <div class="cs-insp-hd">
        <div>
          <strong>${esc(tr('Consistency Test Bench'))}</strong>
          <small>${esc(tr('Uji cepat identitas, pemicu Lorebook, & kepatuhan larangan'))}</small>
        </div>
        <button type="button" class="cs-btn-sec" data-cs="jalankan-bench">${esc(tr('Jalankan Tes'))}</button>
      </div>
      ${bench ? `
        <div class="cs-bench-score">
          <strong class="cs-bench-num">${bench.skor}/100</strong>
          <span>${esc(tr('{ok} lolos · {warn} catatan · {fail} gagal', { ok: bench.lolos, warn: bench.peringatan, fail: bench.gagal }))}</span>
        </div>
        <div class="cs-bench-list">
          ${bench.cek.map(c => `<div class="cs-bench-item cs-bench-${esc(c.status)}">
            <span class="cs-bench-dot" aria-hidden="true">${c.status === 'lolos' ? '✓' : (c.status === 'gagal' ? '✕' : '!')}</span>
            <div class="cs-bench-txt">
              <strong>${esc(tr(c.judul))}</strong>
              <small>${esc(c.detail)}</small>
            </div>
          </div>`).join('')}
        </div>
        <div class="cs-bench-sample">
          <span>${esc(tr('Simulasi uji:'))} "${esc(bench.kueriSimulasi)}"</span>
          <p>${esc(bench.balasanSampel)}</p>
        </div>
      ` : `<p class="as-sheet-note" style="margin:6px 0 0">${esc(tr('Ketuk "Jalankan Tes" untuk memverifikasi konsistensi karakter & pemicu Lorebook secara instan.'))}</p>`}
    </div>
  `;
}

function htmlModalSumberGambar() {
  if (!modalSumberTerbuka) return '';
  const isFoto = modalSumberTerbuka === 'foto';
  const daftar = isFoto ? cacheProyekFoto : cacheProyekPiksel;
  const judul = isFoto ? tr('Ambil dari Studio Foto') : tr('Ambil dari Studio Piksel');
  const kosong = isFoto
    ? tr('Belum ada proyek Studio Foto tersimpan. Buat dulu di Studio Foto!')
    : tr('Belum ada karya pixel art tersimpan. Buat dulu di Studio Piksel!');
  const metaExprModal = targetSpriteEkspresi
    ? (EKSPRESI_META[targetSpriteEkspresi] || EMOSI_8_META[targetSpriteEkspresi])
    : null;
  const exprLabel = metaExprModal ? ` · ${tr(metaExprModal.label)}` : '';
  return `<div class="as-overlay" data-cs="tutup-modal-sumber">
    <section class="as-sheet" role="dialog" aria-label="${esc(judul)}">
      <header class="as-drawer-hd">
        <h3>${esc(judul + exprLabel)}</h3>
        <button type="button" class="as-ico-btn" data-cs="tutup-modal-sumber" aria-label="${esc(tr('Tutup'))}">✕</button>
      </header>
      <div class="cs-piksel-grid">
        ${daftar.length ? daftar.map(p => `<button type="button" class="cs-piksel-item" data-cs="pakai-sumber" data-sumber="${esc(modalSumberTerbuka)}" data-thumb="${esc(p.thumb)}">
          <img src="${esc(p.thumb)}" alt="${esc(p.nama || 'Gambar')}" class="${isFoto ? '' : 'as-av-crisp'}">
          <span>${esc(p.nama || tr('Tanpa judul'))}</span>
        </button>`).join('') : `<p class="as-drawer-kosong">${esc(kosong)}</p>`}
      </div>
    </section>
  </div>`;
}

function htmlKartuOwnerBond(k) {
  if (!punyaOwnerBond(k)) return '';
  const st = ambilStatusOwnerBond(k.id);
  const labelTingkat = st.familiarity.tingkat === 'friend'
    ? tr('Teman (Platonis)')
    : (st.familiarity.tingkat === 'stranger' ? tr('Baru kenal') : tr('Kenalan'));
  return `<section class="cs-owner-bond-card" aria-label="${esc(tr('Verifikasi Lokal & Kedekatan'))}">
    <div class="cs-ob-hd">
      <strong>${esc(tr('Verifikasi Lokal & Kedekatan'))}</strong>
      <span class="cs-ob-chip">${esc(st.punyaKunciAktivasi ? tr('Frasa aktif') : tr('Belum diatur'))}</span>
    </div>
    <p class="as-st-bantuan">${esc(tr('Kredensial disimpan terpisah dari DNA karakter memakai PBKDF2-SHA256 + salt acak (tidak pernah menyimpan teks asli). Perubahan tetap aman walau karakter ini bersifat khusus.'))}</p>
    <form class="cs-ob-form" id="cs-form-owner-bond" autocomplete="off">
      ${st.punyaKunciAktivasi ? `
        <label class="as-field">
          <span>${esc(tr('Frasa aktivasi saat ini'))}</span>
          <input type="password" name="kunciSaatIni" maxlength="80" autocomplete="off" placeholder="${esc(tr('Diperlukan untuk ubah / hapus'))}">
        </label>
      ` : ''}
      <div class="cs-grid-2">
        <label class="as-field">
          <span>${esc(st.punyaKunciAktivasi ? tr('Frasa aktivasi baru') : tr('Frasa aktivasi'))}</span>
          <input type="password" name="aktivasi" maxlength="80" autocomplete="new-password" placeholder="${esc(tr('Minimal 3 karakter'))}">
        </label>
        <label class="as-field">
          <span>${esc(tr('Frasa penonaktifan (opsional)'))}</span>
          <input type="password" name="nonaktif" maxlength="80" autocomplete="new-password" placeholder="${esc(tr('Berbeda dari aktivasi'))}">
        </label>
      </div>
      <div class="cs-ob-acts">
        <button type="submit" class="cs-tool-btn cs-tool-primary">${esc(tr('Simpan Frasa Lokal'))}</button>
        ${st.punyaKunciAktivasi ? `<button type="button" class="cs-tool-btn cs-tool-danger" data-cs="ob-hapus-kunci">${esc(tr('Hapus Frasa'))}</button>` : ''}
      </div>
    </form>
    <div class="cs-ob-sep"></div>
    <div class="cs-ob-row">
      <div>
        <div class="cs-ob-sub">${esc(tr('Progresi kedekatan platonis (opt-in)'))}</div>
        <small class="as-st-bantuan">${esc(tr('Tahap saat ini: {tahap} · {n} interaksi (metadata saja)', { tahap: labelTingkat, n: st.familiarity.jumlahGiliran }))}</small>
      </div>
      <div class="cs-ob-acts">
        <label class="cs-ob-toggle">
          <input type="checkbox" id="cs-ob-fam-aktif" ${st.familiarity.aktif ? 'checked' : ''}>
          <span>${esc(tr('Aktif'))}</span>
        </label>
        <button type="button" class="cs-tool-btn" data-cs="ob-fam-reset">${esc(tr('Reset'))}</button>
      </div>
    </div>
    <div class="cs-ob-sep"></div>
    <label class="cs-ob-toggle">
      <input type="checkbox" id="cs-ob-sertakan-kunci" ${sertakanKunciEkspor ? 'checked' : ''}>
      <span>${esc(tr('Sertakan hash frasa & seluruh kompartemen saat Ekspor Bundel (untuk pindah perangkat)'))}</span>
    </label>
  </section>`;
}

export function renderCharacterStudio() {
  const daftar = daftarKarakter();
  const aktif = karakterAktif();
  const khusus = adalahKarakterKhusus(aktif);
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
        ${khusus ? '' : `<button type="button" class="cs-tool-btn" data-cs="duplikat">${esc(tr('Duplikat'))}</button>`}
        <button type="button" class="cs-tool-btn" data-cs="impor-json">${esc(tr('Impor JSON'))}</button>
        <button type="button" class="cs-tool-btn" data-cs="ekspor-json">${esc(tr('Ekspor JSON'))}</button>
        <button type="button" class="cs-tool-btn" data-cs="ekspor-bundel" title="${esc(tr('Ekspor karakter + Lorebook + Latihan + Suara + Memori dalam 1 berkas'))}">${esc(tr('Ekspor Bundel'))}</button>
        ${khusus
          ? ''
          : (aktif.bawaan
            ? `<button type="button" class="cs-tool-btn" data-cs="reset-bawaan">${esc(tr('Reset Bawaan'))}</button>`
            : `<button type="button" class="cs-tool-btn cs-tool-danger" data-cs="hapus-kar">${esc(tr('Hapus'))}</button>`)}
        <button type="button" class="cs-tool-btn cs-tool-primary" data-cs="mulai-chat">${esc(tr('Pakai & Chat'))}</button>
        <input type="file" id="cs-file-json" accept=".json,.hara-char.json,application/json" hidden>
      </div>
    </header>

    <nav class="cs-tabs" role="tablist">
      ${tabs.map(t => `<button type="button" role="tab" aria-selected="${tabAktif === t.id}" class="cs-tab ${tabAktif === t.id ? 'on' : ''}" data-cs="tab" data-tab="${t.id}">${esc(t.label)}</button>`).join('')}
    </nav>

    <main class="cs-body" id="cs-body">
      ${khusus ? `<div class="cs-readonly-note" role="note">${esc(tr('Karakter khusus bawaan — DNA karakter tidak dapat diubah lewat aplikasi.'))}</div>` : ''}
      ${tabAktif === 'anchor'
        ? kontenTab
        : `<fieldset class="cs-readonly-fs" ${khusus ? 'disabled' : ''}>${kontenTab}</fieldset>`}
      ${htmlKartuOwnerBond(aktif)}
    </main>

    ${htmlModalSumberGambar()}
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
  hidrasiAvatarMediaDom(w);
  pasangEventStudio();
}

function kompresGambarAvatar(file, karakterId = '', kunciKustom = '') {
  const tipe = String(file?.type || '').toLowerCase();
  const nama = String(file?.name || '').toLowerCase();
  /* GIF animasi disimpan sebagai Blob asli di IndexedDB agar animasinya tidak mati di canvas */
  if (tipe === 'image/gif' || nama.endsWith('.gif')) {
    return simpanAvatarMediaKarakter(karakterId || karakterAktif().id, file, kunciKustom).then(res => {
      if (!res.ok) throw new Error(res.galat || 'gagal simpan gif');
      return res.ref;
    });
  }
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
  const bundel = eksporBundelKarakter(karakter.id, {
    sertakanMemoriEpisodik: true,
    sertakanProfilUser: sertakanKunciEkspor,
    sertakanOwnerBond: sertakanKunciEkspor,
  });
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
  hidrasiAvatarMediaDom(root);

  /* Form Owner Bond lokal (terpisah dari DNA karakter khusus) */
  const formOb = document.getElementById('cs-form-owner-bond');
  if (formOb && !formOb.dataset.bound) {
    formOb.dataset.bound = '1';
    formOb.addEventListener('submit', async e => {
      e.preventDefault();
      const k = karakterAktif();
      const fd = new FormData(formOb);
      const aktivasi = String(fd.get('aktivasi') || '');
      const nonaktif = String(fd.get('nonaktif') || '');
      const kunciSaatIni = String(fd.get('kunciSaatIni') || '');
      const patch = { kunciSaatIni };
      if (aktivasi.trim()) patch.aktivasi = aktivasi;
      if (nonaktif.trim()) patch.nonaktif = nonaktif;
      if (!patch.aktivasi && !patch.nonaktif) {
        toast(tr('Isi frasa aktivasi atau penonaktifan baru terlebih dahulu.'));
        return;
      }
      const res = await aturKunciOwner(k.id, patch);
      if (!res.ok) {
        toast(tr(res.galat || 'Gagal menyimpan frasa lokal.'));
        return;
      }
      toast(tr('Frasa verifikasi lokal diperbarui'));
      segarStudio();
    });
  }

  /* Input teks / textarea / select */
  root.addEventListener('change', e => {
    const t = e.target;
    const k = karakterAktif();

    if (t.id === 'cs-ob-fam-aktif') {
      aturFamiliarity(k.id, { aktif: !!t.checked });
      toast(t.checked ? tr('Progresi kedekatan diaktifkan') : tr('Progresi kedekatan dijeda'));
      segarStudio();
      return;
    }
    if (t.id === 'cs-ob-sertakan-kunci') {
      sertakanKunciEkspor = !!t.checked;
      return;
    }

    if (t.matches('[data-cs-input]')) {
      if (adalahKarakterKhusus(k)) return;
      const f = t.dataset.csInput;
      if (f === 'nama' || f === 'panggilanUser' || f === 'tagline' || f === 'peran' || f === 'backstory') {
        simpanKarakter(k.id, { [f]: t.value });
        if (f === 'nama') segarStudio();
      } else if (f === 'polaKalimat' || f === 'bahasaUtama') {
        simpanKarakter(k.id, { gayaBicara: { [f]: t.value } });
      } else if (f === 'anchorTeks') {
        simpanKarakter(k.id, { personaAnchor: { teks: t.value } });
        segarStudio();
      } else if (f === 'anTeks') {
        simpanKarakter(k.id, { authorsNote: { teks: t.value } });
      }
      return;
    }

    if (t.matches('[data-cs-rel]')) {
      if (adalahKarakterKhusus(k)) return;
      simpanKarakter(k.id, { relasi: { [t.dataset.csRel]: t.value } });
      return;
    }

    if (t.matches('[data-cs-alt-j], [data-cs-alt-t]')) {
      if (adalahKarakterKhusus(k)) return;
      const list = (k.sapaanAlternatif || []).map(x => ({ ...x }));
      const idx = Number(t.dataset.csAltJ ?? t.dataset.csAltT);
      if (list[idx]) {
        if (t.dataset.csAltJ !== undefined) list[idx].judul = t.value;
        else list[idx].teks = t.value;
        simpanKarakter(k.id, { sapaanAlternatif: list });
      }
      return;
    }

    if (t.id === 'cs-an-aktif') {
      if (adalahKarakterKhusus(k)) return;
      simpanKarakter(k.id, { authorsNote: { aktif: !!t.checked } });
      return;
    }

    if (t.id === 'cs-file-sprite' && t.files?.[0] && targetSpriteEkspresi) {
      if (adalahKarakterKhusus(k)) { t.value = ''; return; }
      const exprId = targetSpriteEkspresi;
      const kunciUnik = `av_${k.id}_sp_${exprId}`;
      kompresGambarAvatar(t.files[0], k.id, kunciUnik).then(dataUrl => {
        simpanKarakter(k.id, { avatar: { ekspresiSprites: { [exprId]: dataUrl } } });
        targetSpriteEkspresi = '';
        toast(tr('Sprite ekspresi diperbarui'));
        segarStudio();
      }).catch(() => toast(tr('Gagal memuat gambar')));
      t.value = '';
      return;
    }

    if (t.matches('[data-cs-sapa]')) {
      if (adalahKarakterKhusus(k)) return;
      simpanKarakter(k.id, { gayaBicara: { sapaan: { [t.dataset.csSapa]: t.value } } });
      return;
    }

    if (t.matches('[data-cs-dialog-u], [data-cs-dialog-a], [data-cs-dialog-s]')) {
      if (adalahKarakterKhusus(k)) return;
      const list = (k.contohDialog || []).slice();
      const idx = Number(t.dataset.csDialogU ?? t.dataset.csDialogA ?? t.dataset.csDialogS);
      if (list[idx]) {
        if (t.dataset.csDialogU !== undefined) list[idx].user = t.value;
        else if (t.dataset.csDialogA !== undefined) list[idx].asisten = t.value;
        else list[idx].sasaran = t.value;
        simpanKarakter(k.id, { contohDialog: list });
      }
      return;
    }

    if (t.id === 'cs-anchor-aktif') {
      if (adalahKarakterKhusus(k)) return;
      simpanKarakter(k.id, { personaAnchor: { aktif: !!t.checked } });
      segarStudio();
      return;
    }

    if (t.id === 'cs-warna-kustom') {
      if (adalahKarakterKhusus(k)) return;
      simpanKarakter(k.id, { aksen: t.value });
      segarStudio();
      return;
    }

    if (t.id === 'cs-file-avatar' && t.files?.[0]) {
      const berkas = t.files[0];
      t.value = '';
      if (adalahKarakterKhusus(k)) return;
      kompresGambarAvatar(berkas, k.id).then(dataUrl => {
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
          const res = imporBundelKarakter(String(reader.result || ''), { sertakanOwnerBond: true });
          if (res.ok) {
            if (res.khususTerlindungi) {
              toast(res.statistik?.ownerBondDiimpor
                ? tr('Konfigurasi lokal untuk "{nama}" dipulihkan (DNA tetap terlindungi)', { nama: res.karakter.nama })
                : tr('Karakter khusus "{nama}" tidak dapat ditimpa lewat impor', { nama: res.karakter.nama }));
            } else if (res.formatBundel) {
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

  /* Slider 6 Dimensi + Keakraban + Kedalaman Author's Note real-time */
  root.addEventListener('input', e => {
    const t = e.target;
    const k = karakterAktif();
    if (adalahKarakterKhusus(k)) return;
    if (t.matches('[data-cs-dim]')) {
      const dimId = t.dataset.csDim;
      const val = Number(t.value);
      const lbl = document.getElementById(`cs-val-${dimId}`);
      if (lbl) lbl.textContent = String(val);
      simpanKarakter(k.id, { dimensi: { [dimId]: val } });
      return;
    }
    if (t.id === 'cs-rel-akrab') {
      const val = Number(t.value);
      const lbl = document.getElementById('cs-val-akrab');
      if (lbl) lbl.textContent = String(val);
      simpanKarakter(k.id, { relasi: { tingkatAkrab: val } });
      return;
    }
    if (t.id === 'cs-an-ked') {
      const val = Number(t.value);
      const lbl = document.getElementById('cs-val-an-ked');
      if (lbl) lbl.textContent = String(val);
      simpanKarakter(k.id, { authorsNote: { kedalaman: val } });
    }
  });
}

export async function tanganiKlikStudio(e) {
  const el = e.target.closest('[data-cs]');
  if (!el) return false;
  const aksi = el.dataset.cs;
  const k = karakterAktif();

  if (aksi === 'tutup-modal-sumber') {
    if (el.classList.contains('as-overlay') && e.target !== el) return false;
    modalSumberTerbuka = '';
    targetSpriteEkspresi = '';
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
  if (aksi === 'ob-hapus-kunci') {
    const formOb = document.getElementById('cs-form-owner-bond');
    const kunciSaatIni = String(formOb?.querySelector('[name="kunciSaatIni"]')?.value || '');
    const res = await aturKunciOwner(k.id, { aktivasi: null, nonaktif: null, kunciSaatIni });
    if (!res.ok) {
      toast(tr(res.galat || 'Kata kunci saat ini tidak sesuai.'));
      return true;
    }
    toast(tr('Frasa verifikasi lokal dihapus'));
    segarStudio();
    return true;
  }
  if (aksi === 'ob-fam-reset') {
    resetFamiliarity(k.id, k.ownerBond?.ordinaryDefault || 'acquaintance');
    toast(tr('Progresi kedekatan direset'));
    segarStudio();
    return true;
  }
  if (aksi === 'duplikat') {
    if (adalahKarakterKhusus(k)) {
      toast(tr('Karakter khusus tidak dapat diubah atau diduplikasi.'));
      return true;
    }
    const salin = duplikatKarakter(k.id);
    if (salin) {
      toast(tr('Karakter diduplikat: {nama}', { nama: salin.nama }));
      segarStudio();
    }
    return true;
  }
  if (aksi === 'hapus-kar') {
    if (adalahKarakterKhusus(k)) {
      toast(tr('Karakter khusus tidak dapat dihapus.'));
      return true;
    }
    if (hapusKarakter(k.id)) {
      toast(tr('Karakter "{nama}" dihapus', { nama: k.nama }));
      segarStudio();
    }
    return true;
  }
  if (aksi === 'reset-bawaan') {
    if (adalahKarakterKhusus(k)) return true;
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
  if (aksi === 'jalankan-inspeksi') {
    const inp = document.getElementById('cs-insp-kueri');
    pesanUjiInspektor = inp ? inp.value.trim() : '';
    segarStudio();
    return true;
  }
  if (aksi === 'insp-pembicara') {
    pembicaraUjiInspektor = el.dataset.pembicara === 'owner' ? 'owner' : 'ordinary';
    const inp = document.getElementById('cs-insp-kueri');
    if (inp) pesanUjiInspektor = inp.value.trim();
    segarStudio();
    return true;
  }
  if (aksi === 'jalankan-bench') {
    const inp = document.getElementById('cs-insp-kueri');
    pesanUjiInspektor = inp ? inp.value.trim() : pesanUjiInspektor;
    hasilBenchTerakhir = await jalankanConsistencyBench(k, { pesanKustom: pesanUjiInspektor });
    hasilBenchKarId = k.id;
    toast(tr('Tes konsistensi selesai: skor {skor}/100', { skor: hasilBenchTerakhir.skor }));
    segarStudio();
    return true;
  }
  if (adalahKarakterKhusus(k)) {
    return true; /* Blokir semua aksi mutasi DNA pada karakter khusus */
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
  if (aksi === 'ambil-piksel' || aksi === 'sprite-piksel') {
    targetSpriteEkspresi = aksi === 'sprite-piksel' ? (el.dataset.expr || '') : '';
    try {
      const proyek = await daftarProyekPiksel();
      cacheProyekPiksel = (proyek || []).filter(p => p && p.thumb);
    } catch {
      cacheProyekPiksel = [];
    }
    modalSumberTerbuka = 'piksel';
    segarStudio();
    return true;
  }
  if (aksi === 'ambil-foto' || aksi === 'sprite-foto') {
    targetSpriteEkspresi = aksi === 'sprite-foto' ? (el.dataset.expr || '') : '';
    try {
      const proyek = await daftarProyekFoto();
      cacheProyekFoto = (proyek || []).filter(p => p && p.thumb);
    } catch {
      cacheProyekFoto = [];
    }
    modalSumberTerbuka = 'foto';
    segarStudio();
    return true;
  }
  if (aksi === 'sprite-unggah') {
    targetSpriteEkspresi = el.dataset.expr || '';
    document.getElementById('cs-file-sprite')?.click();
    return true;
  }
  if (aksi === 'sprite-hapus') {
    const exprId = el.dataset.expr || '';
    if (exprId) {
      simpanKarakter(k.id, { avatar: { ekspresiSprites: { [exprId]: '' } } });
      toast(tr('Sprite ekspresi dihapus'));
      segarStudio();
    }
    return true;
  }
  if (aksi === 'pakai-sumber') {
    const thumb = el.dataset.thumb || '';
    const sumber = el.dataset.sumber || 'piksel';
    if (targetSpriteEkspresi) {
      simpanKarakter(k.id, { avatar: { ekspresiSprites: { [targetSpriteEkspresi]: thumb } } });
      toast(tr('Sprite ekspresi diterapkan'));
    } else {
      simpanKarakter(k.id, { avatar: { jenis: sumber === 'piksel' ? 'piksel' : 'gambar', dataUrl: thumb } });
      toast(sumber === 'piksel' ? tr('Avatar pixel art diterapkan') : tr('Avatar Studio Foto diterapkan'));
    }
    modalSumberTerbuka = '';
    targetSpriteEkspresi = '';
    segarStudio();
    return true;
  }
  if (aksi === 'tambah-alt') {
    const list = [...(k.sapaanAlternatif || []), {
      judul: tr('Skenario #{n}', { n: (k.sapaanAlternatif || []).length + 1 }),
      teks: `*${tr('Menyapa dengan hangat.')}* "${tr('Mau mulai cerita dari mana?')}"`,
    }];
    simpanKarakter(k.id, { sapaanAlternatif: list });
    segarStudio();
    return true;
  }
  if (aksi === 'hapus-alt') {
    const idx = Number(el.dataset.idx);
    const list = (k.sapaanAlternatif || []).filter((_, i) => i !== idx);
    simpanKarakter(k.id, { sapaanAlternatif: list });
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
    const list = [...(k.contohDialog || []), { user: '', asisten: '', sasaran: 'semua' }];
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
