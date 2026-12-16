/* Lab Latihan & Memori — Layar Opsional (Fase 3):
   Memungkinkan pengguna yang ingin melatih karakter secara mendalam untuk mengelola:
   1. Exemplar Bank (Koreksi & Ajari — Correct & Teach)
   2. Lorebook / World Info dinamis berbasis kata kunci
   3. Kurikulum (Knowledge Binding Catatan/Tag/Materi) + Mode Uji & Kuis
   4. Skill Playbooks (preset & kustom)
   5. Memori 3-Lapis (Profil User + Memori Episodik) & Meteran Context Budget */

import { esc } from '../core/dom.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { go } from '../core/router.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { state } from '../core/store.js?v=20261216024527';
import { catatanTerlihat } from './rag-lokal.js?v=20261216024527';

const $ = sel => document.querySelector(sel);
import { karakterAktif } from './karakter.js?v=20261216024527';
import { htmlAvatarKarakter } from './karakter-layar.js?v=20261216024527';
import { sesiAktif, ambilPrefAsisten } from './simpan.js?v=20261216024527';
import {
  daftarExemplar, tambahExemplar, hapusExemplar,
  daftarLorebook, tambahLorebook, hapusLorebook, picuLorebook, KATEGORI_LORE,
  ambilKurikulum, toggleCatatanKurikulum, tambahTagKurikulum, hapusTagKurikulum,
  tambahDokumenKurikulum, hapusDokumenKurikulum, buatKuisKurikulum,
  daftarPlaybook, togglePlaybook, tambahPlaybookKustom, hapusPlaybookKustom,
} from './latihan.js?v=20261216024527';
import {
  daftarProfilUser, tambahFaktaUser, ubahFaktaUser, hapusFaktaUser,
  daftarEpisodik, tambahEpisodikManual, ubahEpisodik, hapusEpisodik,
  simpanRingkasanSesi, KATEGORI_MEMORI,
} from './memori.js?v=20261216024527';
import {
  rakitKonteksOptimal, PRESET_KONTEKS, batasKonteksAktif, aturBatasKonteks,
} from './konteks.js?v=20261216024527';
import { pembicaraAktifSekarang } from './owner-bond.js?v=20261216024527';

const TAB_LAB = Object.freeze([
  { id: 'exemplar',  label: 'Ajari' },
  { id: 'lorebook',  label: 'Lorebook' },
  { id: 'kurikulum', label: 'Kurikulum' },
  { id: 'playbook',  label: 'Playbook' },
  { id: 'memori',    label: 'Memori' },
]);

let tabAktif = 'exemplar';
let tesLoreKueri = '';
let daftarKuis = [];
let indeksKuis = 0;
let bukaJawabanKuis = false;
let terikatDom = false;
let editMemori = null; /* { jenis: 'profil'|'episodik', id } */

export function setTabLab(tabId) {
  if (TAB_LAB.some(tb => tb.id === tabId)) tabAktif = tabId;
}

export function render() {
  const k = karakterAktif();
  return `
    <div class="as-lab-root">
      <header class="as-hdr as-lab-hdr">
        <button type="button" class="as-ikon-btn" id="as-lab-kembali" aria-label="${esc(t('Kembali'))}">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
        </button>
        <div class="as-lab-judul-wrap">
          <h1 class="as-judul">${esc(t('Lab Latihan & Memori'))}</h1>
          <div class="as-sub as-lab-sub">
            <span class="as-lab-av">${htmlAvatarKarakter(k, 'xs')}</span>
            <span>${esc(k.nama)} · ${esc(t('Opsional'))}</span>
          </div>
        </div>
      </header>

      <nav class="as-studio-tabs as-lab-tabs" id="as-lab-tabs" role="tablist">
        ${TAB_LAB.map(tb => `
          <button type="button" class="as-studio-tab ${tabAktif === tb.id ? 'aktif' : ''}" data-lab-tab="${tb.id}" role="tab" aria-selected="${tabAktif === tb.id}">
            ${esc(t(tb.label))}
          </button>
        `).join('')}
      </nav>

      <div class="as-lab-isi" id="as-lab-isi">
        ${htmlIsiTab(k)}
      </div>
    </div>
  `;
}

function htmlIsiTab(k) {
  switch (tabAktif) {
    case 'exemplar':  return htmlTabExemplar(k);
    case 'lorebook':  return htmlTabLorebook(k);
    case 'kurikulum': return htmlTabKurikulum(k);
    case 'playbook':  return htmlTabPlaybook(k);
    case 'memori':    return htmlTabMemori(k);
    default:          return htmlTabExemplar(k);
  }
}

/* ── TAB 1: EXEMPLAR BANK (CORRECT & TEACH) ─────────────────────────────── */

function htmlTabExemplar(k) {
  const list = daftarExemplar(k.id);
  return `
    <section class="as-st-kartu">
      <div class="as-st-label">${esc(t('Ajari Cara Menjawab'))} (${list.length})</div>
      <p class="as-st-bantuan">${esc(t('Setiap koreksi yang disimpan membuat karakter mengingat cara menjawab yang kamu harapkan di situasi serupa.'))}</p>
      <div class="as-lab-form">
        <input type="text" class="as-st-input" id="as-ex-tanya" placeholder="${esc(t('Situasi atau pertanyaan pengguna...'))}" maxlength="220" />
        <textarea class="as-st-textarea" id="as-ex-ideal" rows="2" placeholder="${esc(t('Jawaban ideal yang kamu inginkan...'))}" maxlength="600"></textarea>
        <input type="text" class="as-st-input" id="as-ex-aturan" placeholder="${esc(t('Aturan singkat (opsional, mis: jangan terlalu formal)'))}" maxlength="200" />
        <button type="button" class="as-btn-utama" id="as-ex-tambah">+ ${esc(t('Simpan Pelajaran'))}</button>
      </div>
    </section>

    <section class="as-st-kartu">
      <div class="as-st-label">${esc(t('Bank Pelajaran Aktif'))}</div>
      ${list.length ? `
        <div class="as-lab-daftar">
          ${list.map(ex => `
            <article class="as-lab-item">
              <div class="as-lab-item-atas">
                <span class="as-lab-badge ${ex.penilaian < 0 ? 'koreksi' : 'suka'}">${esc(ex.penilaian < 0 ? t('Koreksi') : t('Contoh Baik'))}</span>
                <button type="button" class="as-st-hapus-kecil" data-hapus-ex="${esc(ex.id)}" aria-label="${esc(t('Hapus'))}">✕</button>
              </div>
              ${ex.pertanyaan ? `<div class="as-lab-baris"><strong>${esc(t('Situasi'))}:</strong> ${esc(ex.pertanyaan)}</div>` : ''}
              ${ex.jawabanIdeal ? `<div class="as-lab-baris ideal"><strong>${esc(t('Ideal'))}:</strong> ${esc(ex.jawabanIdeal)}</div>` : ''}
              ${ex.aturan ? `<div class="as-lab-baris aturan"><strong>${esc(t('Aturan'))}:</strong> ${esc(ex.aturan)}</div>` : ''}
            </article>
          `).join('')}
        </div>
      ` : `<div class="as-kosong-kecil">${esc(t('Belum ada pelajaran tersimpan. Kamu juga bisa mengetuk tombol Ajari langsung pada balasan AI di chat.'))}</div>`}
    </section>
  `;
}

/* ── TAB 2: LOREBOOK / WORLD INFO ───────────────────────────────────────── */

function htmlTabLorebook(k) {
  const list = daftarLorebook(k.id);
  const terpicu = tesLoreKueri ? picuLorebook(k.id, tesLoreKueri, 5) : [];
  return `
    <section class="as-st-kartu">
      <div class="as-st-label">${esc(t('Tambah Entri Lorebook'))} (${list.length})</div>
      <p class="as-st-bantuan">${esc(t('Fakta dunia, istilah proyek, atau info khusus yang otomatis disuntikkan ke AI berdasarkan kata kunci multi-pesan, prioritas, atau mode Selalu Aktif.'))}</p>
      <div class="as-lab-form">
        <div class="as-lab-row">
          <input type="text" class="as-st-input" id="as-lore-judul" placeholder="${esc(t('Judul entri (mis: Proyek Hara)'))}" maxlength="80" />
          <select class="as-st-input as-lab-sel" id="as-lore-kat">
            ${KATEGORI_LORE.map(kt => `<option value="${kt.id}">${esc(t(kt.label))}</option>`).join('')}
          </select>
        </div>
        <input type="text" class="as-st-input" id="as-lore-kunci" placeholder="${esc(t('Kata kunci pemicu (pisah koma, mis: hara, rilis, apk)'))}" maxlength="200" />
        <div class="as-lab-row">
          <input type="text" class="as-st-input" id="as-lore-sekunder" placeholder="${esc(t('Kata kunci sekunder opsional (pisah koma)'))}" maxlength="200" />
          <select class="as-st-input as-lab-sel" id="as-lore-mode-sek" aria-label="${esc(t('Mode kata kunci sekunder'))}">
            <option value="and">${esc(t('Harus ada (AND)'))}</option>
            <option value="not">${esc(t('Kecualikan (NOT)'))}</option>
          </select>
        </div>
        <div class="as-lab-row as-lore-meta-row">
          <label class="as-lore-num">
            <span>${esc(t('Prioritas'))}</span>
            <input type="number" class="as-st-input" id="as-lore-prio" min="1" max="100" value="50" />
          </label>
          <label class="as-lore-num">
            <span>${esc(t('Pindai pesan'))}</span>
            <input type="number" class="as-st-input" id="as-lore-depth" min="1" max="8" value="4" />
          </label>
          <label class="as-toggle as-lore-const">
            <input type="checkbox" id="as-lore-const" />
            <span>${esc(t('Selalu aktif'))}</span>
          </label>
        </div>
        <textarea class="as-st-textarea" id="as-lore-isi" rows="3" placeholder="${esc(t('Penjelasan atau fakta yang perlu diingat karakter...'))}" maxlength="1600"></textarea>
        <button type="button" class="as-btn-utama" id="as-lore-tambah">+ ${esc(t('Tambah ke Lorebook'))}</button>
      </div>
    </section>

    <section class="as-st-kartu">
      <div class="as-st-label">${esc(t('Uji Pemicu Lorebook'))}</div>
      <input type="text" class="as-st-input" id="as-lore-tes" value="${esc(tesLoreKueri)}" placeholder="${esc(t('Ketik kalimat chat untuk melihat entri mana yang terpicu...'))}" />
      ${tesLoreKueri ? `
        <div class="as-lab-tes-hasil">
          ${terpicu.length
            ? terpicu.map(l => `<span class="as-lab-chip-aktif">${l.selaluAktif ? '📌' : '⚡'} ${esc(l.judul)}</span>`).join('')
            : `<span class="as-st-bantuan">${esc(t('Tidak ada entri Lorebook yang terpicu oleh kalimat ini.'))}</span>`}
        </div>
      ` : ''}
    </section>

    <section class="as-st-kartu">
      <div class="as-st-label">${esc(t('Daftar Lorebook'))}</div>
      ${list.length ? `
        <div class="as-lab-daftar">
          ${list.map(l => `
            <article class="as-lab-item">
              <div class="as-lab-item-atas">
                <div class="as-lab-item-judul">
                  <strong>${esc(l.judul)}</strong>
                  <span class="as-lab-badge">${esc(t(KATEGORI_LORE.find(c => c.id === l.kategori)?.label || 'Fakta'))}</span>
                  ${l.kanon ? `<span class="as-lab-badge as-lab-badge-kanon">${esc(t('Kanon'))}</span>` : ''}
                  ${l.sasaran && l.sasaran !== 'semua' ? `<span class="as-lab-badge">${esc(l.sasaran === 'owner' ? t('Mode Hira') : t('Mode Tamu'))}</span>` : ''}
                  ${l.selaluAktif ? `<span class="as-lab-badge as-lab-badge-const">${esc(t('Selalu aktif'))}</span>` : ''}
                  <span class="as-lab-badge">P${esc(String(l.prioritas ?? 50))} · ${esc(String(l.kedalamanPindai ?? 4))}p</span>
                </div>
                ${l.kanon ? '' : `<button type="button" class="as-st-hapus-kecil" data-hapus-lore="${esc(l.id)}" aria-label="${esc(t('Hapus'))}">✕</button>`}
              </div>
              <div class="as-lab-kunci-wrap">
                ${(l.kataKunci || []).map(w => `<span class="as-lab-kunci">${esc(w)}</span>`).join('')}
                ${(l.kataKunciSekunder || []).map(w => `<span class="as-lab-kunci as-lab-kunci-sek">${esc((l.modeSekunder === 'not' ? 'NOT ' : 'AND ') + w)}</span>`).join('')}
              </div>
              <div class="as-lab-baris">${esc(l.isi)}</div>
            </article>
          `).join('')}
        </div>
      ` : `<div class="as-kosong-kecil">${esc(t('Belum ada entri Lorebook untuk karakter ini.'))}</div>`}
    </section>
  `;
}

/* ── TAB 3: KURIKULUM (KNOWLEDGE BINDING) + MODE UJI ────────────────────── */

function htmlTabKurikulum(k) {
  const kur = ambilKurikulum(k.id);
  const catatan = (state.notes || []).filter(catatanTerlihat).slice(0, 18);
  const soalAktif = daftarKuis[indeksKuis] || null;

  return `
    <section class="as-st-kartu">
      <div class="as-st-label">${esc(t('Ikat Catatan Hara sebagai Bahan Belajar'))}</div>
      <p class="as-st-bantuan">${esc(t('Pilih catatan tertentu atau tag yang menjadi keahlian utama karakter ini. Catatan terkunci tetap aman dan tidak pernah dibaca.'))}</p>
      <div class="as-lab-tag-input">
        <input type="text" class="as-st-input" id="as-kur-tag" placeholder="${esc(t('Tambah tag catatan (mis: kuliah, kerja)...'))}" maxlength="40" />
        <button type="button" class="as-btn-sekunder" id="as-kur-tag-tambah">${esc(t('Ikat Tag'))}</button>
      </div>
      ${kur.tag.length ? `
        <div class="as-lab-kunci-wrap">
          ${kur.tag.map(tg => `
            <span class="as-lab-chip-aktif">
              #${esc(tg)}
              <button type="button" class="as-lab-chip-x" data-hapus-kur-tag="${esc(tg)}" aria-label="${esc(t('Hapus'))}">×</button>
            </span>
          `).join('')}
        </div>
      ` : ''}
      <div class="as-lab-catatan-grid">
        ${catatan.length ? catatan.map(c => {
          const aktif = kur.catatanIds.includes(c.id);
          return `
            <button type="button" class="as-lab-cat-pill ${aktif ? 'aktif' : ''}" data-toggle-kur-cat="${esc(c.id)}">
              <span class="as-lab-cat-cek">${aktif ? '✓' : '+'}</span>
              <span class="as-lab-cat-judul">${esc(c.title || c.judul || t('Tanpa judul'))}</span>
            </button>
          `;
        }).join('') : `<div class="as-kosong-kecil">${esc(t('Belum ada catatan Hara yang bisa diikat.'))}</div>`}
      </div>
    </section>

    <section class="as-st-kartu">
      <div class="as-st-label">${esc(t('Materi Teks Khusus'))} (${kur.dokumen.length})</div>
      <div class="as-lab-form">
        <input type="text" class="as-st-input" id="as-kur-dok-judul" placeholder="${esc(t('Judul materi / modul...'))}" maxlength="80" />
        <textarea class="as-st-textarea" id="as-kur-dok-isi" rows="3" placeholder="${esc(t('Tempelkan ringkasan materi, SOP, glosarium, atau bahan belajar...'))}" maxlength="4000"></textarea>
        <button type="button" class="as-btn-sekunder" id="as-kur-dok-tambah">+ ${esc(t('Tambah Materi'))}</button>
      </div>
      ${kur.dokumen.length ? `
        <div class="as-lab-daftar" style="margin-top:10px">
          ${kur.dokumen.map(d => `
            <article class="as-lab-item">
              <div class="as-lab-item-atas">
                <strong>${esc(d.judul)}</strong>
                <button type="button" class="as-st-hapus-kecil" data-hapus-kur-dok="${esc(d.id)}" aria-label="${esc(t('Hapus'))}">✕</button>
              </div>
              <div class="as-lab-baris">${esc(d.isi.slice(0, 180))}${d.isi.length > 180 ? '…' : ''}</div>
            </article>
          `).join('')}
        </div>
      ` : ''}
    </section>

    <section class="as-st-kartu">
      <div class="as-st-baris-atas">
        <span class="as-st-label">${esc(t('Mode Uji & Kuis Materi'))}</span>
        <button type="button" class="as-btn-utama as-btn-mini" id="as-kur-buat-kuis">${esc(t('Buat Kuis'))}</button>
      </div>
      ${soalAktif ? `
        <div class="as-lab-kuis">
          <div class="as-lab-kuis-meta">${esc(t('Soal'))} ${indeksKuis + 1}/${daftarKuis.length} · ${esc(soalAktif.sumber)}</div>
          <div class="as-lab-kuis-tanya">${esc(soalAktif.pertanyaan)}</div>
          ${bukaJawabanKuis ? `<div class="as-lab-kuis-jawab">${esc(soalAktif.kunciJawaban)}</div>` : ''}
          <div class="as-lab-kuis-aksi">
            <button type="button" class="as-btn-sekunder as-btn-mini" id="as-kur-toggle-jawab">${esc(bukaJawabanKuis ? t('Sembunyikan Jawaban') : t('Lihat Kunci Jawaban'))}</button>
            ${daftarKuis.length > 1 ? `<button type="button" class="as-btn-sekunder as-btn-mini" id="as-kur-soal-lanjut">${esc(t('Soal Berikutnya'))} →</button>` : ''}
          </div>
        </div>
      ` : `<div class="as-kosong-kecil">${esc(t('Ikat minimal 1 catatan atau tambah materi teks, lalu tekan Buat Kuis untuk berlatih.'))}</div>`}
    </section>
  `;
}

/* ── TAB 4: SKILL PLAYBOOKS ─────────────────────────────────────────────── */

function htmlTabPlaybook(k) {
  const list = daftarPlaybook(k.id);
  return `
    <section class="as-st-kartu">
      <div class="as-st-label">${esc(t('Skill Playbooks'))}</div>
      <p class="as-st-bantuan">${esc(t('Aktifkan alur keahlian tertentu agar karakter menjawab dengan struktur terarah saat kata kuncinya muncul.'))}</p>
      <div class="as-lab-daftar">
        ${list.map(p => `
          <article class="as-lab-item as-pb-item ${p.aktif ? 'aktif' : ''}">
            <div class="as-lab-item-atas">
              <label class="as-pb-toggle">
                <input type="checkbox" data-toggle-pb="${esc(p.id)}" ${p.aktif ? 'checked' : ''} />
                <strong>${esc(t(p.nama))}</strong>
              </label>
              <div class="as-pb-kanan">
                <span class="as-lab-badge">${esc(p.bawaan ? t('Bawaan') : t('Kustom'))}</span>
                ${!p.bawaan ? `<button type="button" class="as-st-hapus-kecil" data-hapus-pb="${esc(p.id)}" aria-label="${esc(t('Hapus'))}">✕</button>` : ''}
              </div>
            </div>
            <div class="as-lab-baris">${esc(t(p.deskripsi || p.instruksi))}</div>
            ${p.pemicu?.length ? `<div class="as-lab-kunci-wrap">${p.pemicu.map(w => `<span class="as-lab-kunci">${esc(w)}</span>`).join('')}</div>` : ''}
          </article>
        `).join('')}
      </div>
    </section>

    <section class="as-st-kartu">
      <div class="as-st-label">${esc(t('Buat Playbook Kustom'))}</div>
      <div class="as-lab-form">
        <input type="text" class="as-st-input" id="as-pb-nama" placeholder="${esc(t('Nama skill (mis: Review Kode, Latihan Wawancara)'))}" maxlength="60" />
        <input type="text" class="as-st-input" id="as-pb-pemicu" placeholder="${esc(t('Kata kunci pemicu (pisah koma)'))}" maxlength="180" />
        <textarea class="as-st-textarea" id="as-pb-instruksi" rows="3" placeholder="${esc(t('Langkah-langkah cara karakter membantu saat skill ini aktif...'))}" maxlength="600"></textarea>
        <button type="button" class="as-btn-utama" id="as-pb-tambah">+ ${esc(t('Simpan Playbook'))}</button>
      </div>
    </section>
  `;
}

/* ── TAB 5: MEMORI 3-LAPIS & CONTEXT BUDGET METER ───────────────────────── */

function htmlTabMemori(k) {
  const kompartemen = k?.ownerBond?.aktif ? pembicaraAktifSekarang(k) : 'ordinary';
  const profil = daftarProfilUser({ kompartemen });
  const episodik = daftarEpisodik(k.id, { kompartemen });
  const sesi = sesiAktif({ karakterId: k.id, kompartemen });
  const memoriAktif = ambilPrefAsisten().memoriAktif !== false;
  const batas = batasKonteksAktif();
  const hasilKonteks = rakitKonteksOptimal({
    karakter: k,
    riwayatPesan: sesi?.pesan || [],
    pesanTerbaru: '',
    batasToken: batas,
    sertakanRag: false,
    pembicara: kompartemen,
  });
  const ag = hasilKonteks.anggaran;

  return `
    ${memoriAktif ? '' : `<section class="as-studio-banner">
      <strong>${esc(t('Memori jangka panjang nonaktif'))}</strong>
      <small>${esc(t('Maou tidak memakai atau menambah memori. Data lama tetap bisa dilihat, diedit, dan dihapus.'))}</small>
    </section>`}

    <section class="as-st-kartu">
      <div class="as-st-baris-atas">
        <span class="as-st-label">${esc(t('Anggaran Konteks (Context Budget)'))}</span>
        <div class="as-lab-preset-wrap">
          ${PRESET_KONTEKS.map(p => `
            <button type="button" class="as-lab-preset-btn ${batas === p ? 'aktif' : ''}" data-set-batas="${p}">${p / 1024}K</button>
          `).join('')}
        </div>
      </div>
      <div class="as-meter-bar" role="progressbar" aria-valuenow="${ag.persen}" aria-valuemin="0" aria-valuemax="100">
        <div class="as-meter-isi" style="width:${ag.persen}%"></div>
      </div>
      <div class="as-meter-ringkas">
        <span>~${ag.total} / ${ag.batas} ${esc(t('token'))} (${ag.persen}%)</span>
        <span>${esc(t('Cadangan jawaban'))}: ${ag.cadanganJawaban}</span>
      </div>
      <div class="as-meter-rinci">
        <span>${esc(t('Persona'))}: ${ag.persona + ag.anchor}</span>
        <span>${esc(t('Memori'))}: ${ag.memori}</span>
        <span>${esc(t('Lorebook'))}: ${ag.lorebook}</span>
        <span>${esc(t('Latihan'))}: ${ag.latihan}</span>
        <span>${esc(t('Riwayat'))}: ${ag.riwayat}</span>
      </div>
    </section>

    <section class="as-st-kartu">
      <div class="as-st-label">${esc(t('Profil User (Lapis 1)'))} (${profil.length})</div>
      <p class="as-st-bantuan">${esc(t('Fakta inti tentang dirimu yang selalu diingat asisten. Kamu juga bisa mengetik "Ingat bahwa ..." langsung di chat.'))}</p>
      <div class="as-lab-form">
        <div class="as-lab-row">
          <select class="as-st-input as-lab-sel" id="as-mem-kat">
            ${KATEGORI_MEMORI.map(kt => `<option value="${kt.id}">${esc(t(kt.label))}</option>`).join('')}
          </select>
          <input type="text" class="as-st-input" id="as-mem-isi" placeholder="${esc(t('Mis: Panggil aku Rina, sedang belajar desain UI'))}" maxlength="220" />
        </div>
        <button type="button" class="as-btn-utama" id="as-mem-tambah">+ ${esc(t('Simpan ke Memori'))}</button>
      </div>
      ${profil.length ? `
        <div class="as-lab-daftar" style="margin-top:10px">
          ${profil.map(p => {
            const sedangEdit = editMemori?.jenis === 'profil' && editMemori.id === p.id;
            if (sedangEdit) {
              return `
                <article class="as-lab-item">
                  <div class="as-lab-form">
                    <div class="as-lab-row">
                      <select class="as-st-input as-lab-sel" id="as-edit-mem-kat">
                        ${KATEGORI_MEMORI.map(kt => `<option value="${kt.id}" ${kt.id === p.kategori ? 'selected' : ''}>${esc(t(kt.label))}</option>`).join('')}
                      </select>
                      <input type="text" class="as-st-input" id="as-edit-mem-isi" value="${esc(p.isi)}" maxlength="220" />
                    </div>
                    <div class="as-lab-row">
                      <button type="button" class="as-btn-utama" data-simpan-profil="${esc(p.id)}">${esc(t('Simpan Perubahan'))}</button>
                      <button type="button" class="as-btn-sekunder" data-batal-edit>${esc(t('Batal'))}</button>
                    </div>
                  </div>
                </article>`;
            }
            return `
              <article class="as-lab-item">
                <div class="as-lab-item-atas">
                  <span class="as-lab-badge">${esc(t(KATEGORI_MEMORI.find(c => c.id === p.kategori)?.label || 'Lainnya'))}</span>
                  <div class="as-lab-aksi-item">
                    <button type="button" class="as-st-hapus-kecil" data-edit-profil="${esc(p.id)}" title="${esc(t('Edit Memori'))}">✎</button>
                    <button type="button" class="as-st-hapus-kecil ${p.terkunci ? 'pin-aktif' : ''}" data-pin-profil="${esc(p.id)}" title="${esc(t('Kunci Memori'))}">📌</button>
                    <button type="button" class="as-st-hapus-kecil" data-hapus-profil="${esc(p.id)}" aria-label="${esc(t('Hapus'))}">✕</button>
                  </div>
                </div>
                <div class="as-lab-baris">${esc(p.isi)}</div>
              </article>`;
          }).join('')}
        </div>
      ` : `<div class="as-kosong-kecil">${esc(t('Belum ada fakta profil tersimpan.'))}</div>`}
    </section>

    <section class="as-st-kartu">
      <div class="as-st-baris-atas">
        <span class="as-st-label">${esc(t('Memori Episodik (Lapis 2)'))} (${episodik.length})</span>
        <button type="button" class="as-btn-sekunder as-btn-mini" id="as-epi-ringkas-sesi">${esc(t('Ringkas Sesi Aktif'))}</button>
      </div>
      <div class="as-lab-form" style="margin-bottom:10px">
        <input type="text" class="as-st-input" id="as-epi-judul" placeholder="${esc(t('Judul ringkasan obrolan...'))}" maxlength="72" />
        <textarea class="as-st-textarea" id="as-epi-isi" rows="2" placeholder="${esc(t('Ringkasan penting dari obrolan sebelumnya...'))}" maxlength="400"></textarea>
        <button type="button" class="as-btn-sekunder" id="as-epi-tambah">+ ${esc(t('Tambah Memori Episodik'))}</button>
      </div>
      ${episodik.length ? `
        <div class="as-lab-daftar">
          ${episodik.map(ep => {
            const sedangEdit = editMemori?.jenis === 'episodik' && editMemori.id === ep.id;
            if (sedangEdit) {
              return `
                <article class="as-lab-item">
                  <div class="as-lab-form">
                    <input type="text" class="as-st-input" id="as-edit-epi-judul" value="${esc(ep.judul)}" maxlength="72" />
                    <textarea class="as-st-textarea" id="as-edit-epi-isi" rows="3" maxlength="420">${esc(ep.ringkasan)}</textarea>
                    <div class="as-lab-row">
                      <button type="button" class="as-btn-utama" data-simpan-epi="${esc(ep.id)}">${esc(t('Simpan Perubahan'))}</button>
                      <button type="button" class="as-btn-sekunder" data-batal-edit>${esc(t('Batal'))}</button>
                    </div>
                  </div>
                </article>`;
            }
            return `
              <article class="as-lab-item">
                <div class="as-lab-item-atas">
                  <strong>${esc(ep.judul)}</strong>
                  <div class="as-lab-aksi-item">
                    <button type="button" class="as-st-hapus-kecil" data-edit-epi="${esc(ep.id)}" title="${esc(t('Edit Memori'))}">✎</button>
                    <button type="button" class="as-st-hapus-kecil ${ep.terkunci ? 'pin-aktif' : ''}" data-pin-epi="${esc(ep.id)}" title="${esc(t('Kunci Memori'))}">📌</button>
                    <button type="button" class="as-st-hapus-kecil" data-hapus-epi="${esc(ep.id)}" aria-label="${esc(t('Hapus'))}">✕</button>
                  </div>
                </div>
                <div class="as-lab-baris">${esc(ep.ringkasan)}</div>
              </article>`;
          }).join('')}
        </div>
      ` : `<div class="as-kosong-kecil">${esc(t('Belum ada ringkasan lintas sesi. Tekan Ringkas Sesi Aktif untuk menyimpan topik obrolan saat ini.'))}</div>`}
    </section>
  `;
}

function segarkanIsi() {
  const k = karakterAktif();
  const wadah = $('#as-lab-isi');
  if (wadah) wadah.innerHTML = htmlIsiTab(k);
  document.querySelectorAll('#as-lab-tabs [data-lab-tab]').forEach(btn => {
    const aktif = btn.dataset.labTab === tabAktif;
    btn.classList.toggle('aktif', aktif);
    btn.setAttribute('aria-selected', String(aktif));
  });
}

export function onAfterRender() {
  if (terikatDom) return;
  terikatDom = true;

  document.addEventListener('click', (e) => {
    const root = document.querySelector('.as-lab-root');
    if (!root || !root.contains(e.target)) return;
    const k = karakterAktif();

    if (e.target.closest('#as-lab-kembali')) {
      go('asisten');
      return;
    }

    const tabBtn = e.target.closest('[data-lab-tab]');
    if (tabBtn) {
      tabAktif = tabBtn.dataset.labTab;
      editMemori = null;
      segarkanIsi();
      return;
    }

    /* Exemplar */
    if (e.target.closest('#as-ex-tambah')) {
      const tanya = $('#as-ex-tanya')?.value || '';
      const ideal = $('#as-ex-ideal')?.value || '';
      const aturan = $('#as-ex-aturan')?.value || '';
      if (!ideal.trim() && !aturan.trim()) {
        toast(t('Isi jawaban ideal atau aturan singkat terlebih dahulu'));
        return;
      }
      tambahExemplar(k.id, { pertanyaan: tanya, jawabanIdeal: ideal, aturan, penilaian: -1 });
      toast(t('Pelajaran disimpan ke Exemplar Bank'));
      segarkanIsi();
      return;
    }
    const delEx = e.target.closest('[data-hapus-ex]');
    if (delEx) {
      hapusExemplar(k.id, delEx.dataset.hapusEx);
      segarkanIsi();
      return;
    }

    /* Lorebook */
    if (e.target.closest('#as-lore-tambah')) {
      const judul = $('#as-lore-judul')?.value || '';
      const kategori = $('#as-lore-kat')?.value || 'istilah';
      const kataKunci = $('#as-lore-kunci')?.value || '';
      const kataKunciSekunder = $('#as-lore-sekunder')?.value || '';
      const modeSekunder = $('#as-lore-mode-sek')?.value || 'and';
      const prioritas = Number($('#as-lore-prio')?.value || 50);
      const kedalamanPindai = Number($('#as-lore-depth')?.value || 4);
      const selaluAktif = Boolean($('#as-lore-const')?.checked);
      const isi = $('#as-lore-isi')?.value || '';
      if (!judul.trim() || !isi.trim()) {
        toast(t('Judul dan isi Lorebook wajib diisi'));
        return;
      }
      tambahLorebook(k.id, {
        judul, kategori, kataKunci, kataKunciSekunder, modeSekunder,
        prioritas, kedalamanPindai, selaluAktif, isi,
      });
      toast(t('Entri Lorebook ditambahkan'));
      segarkanIsi();
      return;
    }
    const delLore = e.target.closest('[data-hapus-lore]');
    if (delLore) {
      hapusLorebook(k.id, delLore.dataset.hapusLore);
      segarkanIsi();
      return;
    }

    /* Kurikulum */
    const togCat = e.target.closest('[data-toggle-kur-cat]');
    if (togCat) {
      toggleCatatanKurikulum(k.id, togCat.dataset.toggleKurCat);
      segarkanIsi();
      return;
    }
    if (e.target.closest('#as-kur-tag-tambah')) {
      const val = $('#as-kur-tag')?.value || '';
      if (val.trim()) {
        tambahTagKurikulum(k.id, val);
        segarkanIsi();
      }
      return;
    }
    const delTag = e.target.closest('[data-hapus-kur-tag]');
    if (delTag) {
      hapusTagKurikulum(k.id, delTag.dataset.hapusKurTag);
      segarkanIsi();
      return;
    }
    if (e.target.closest('#as-kur-dok-tambah')) {
      const judul = $('#as-kur-dok-judul')?.value || '';
      const isi = $('#as-kur-dok-isi')?.value || '';
      if (!isi.trim()) {
        toast(t('Isi materi teks terlebih dahulu'));
        return;
      }
      tambahDokumenKurikulum(k.id, { judul, isi });
      toast(t('Materi belajar ditambahkan'));
      segarkanIsi();
      return;
    }
    const delDok = e.target.closest('[data-hapus-kur-dok]');
    if (delDok) {
      hapusDokumenKurikulum(k.id, delDok.dataset.hapusKurDok);
      segarkanIsi();
      return;
    }
    if (e.target.closest('#as-kur-buat-kuis')) {
      daftarKuis = buatKuisKurikulum(k.id, 6);
      indeksKuis = 0;
      bukaJawabanKuis = false;
      if (!daftarKuis.length) toast(t('Belum ada materi cukup untuk membuat kuis'));
      segarkanIsi();
      return;
    }
    if (e.target.closest('#as-kur-toggle-jawab')) {
      bukaJawabanKuis = !bukaJawabanKuis;
      segarkanIsi();
      return;
    }
    if (e.target.closest('#as-kur-soal-lanjut')) {
      if (daftarKuis.length) {
        indeksKuis = (indeksKuis + 1) % daftarKuis.length;
        bukaJawabanKuis = false;
        segarkanIsi();
      }
      return;
    }

    /* Playbook */
    if (e.target.closest('#as-pb-tambah')) {
      const nama = $('#as-pb-nama')?.value || '';
      const pemicu = $('#as-pb-pemicu')?.value || '';
      const instruksi = $('#as-pb-instruksi')?.value || '';
      if (!nama.trim() || !instruksi.trim()) {
        toast(t('Nama dan langkah Playbook wajib diisi'));
        return;
      }
      tambahPlaybookKustom(k.id, { nama, pemicu, instruksi });
      toast(t('Skill Playbook disimpan'));
      segarkanIsi();
      return;
    }
    const delPb = e.target.closest('[data-hapus-pb]');
    if (delPb) {
      hapusPlaybookKustom(k.id, delPb.dataset.hapusPb);
      segarkanIsi();
      return;
    }

    /* Memori & Context Budget */
    const setBatas = e.target.closest('[data-set-batas]');
    if (setBatas) {
      aturBatasKonteks(Number(setBatas.dataset.setBatas));
      segarkanIsi();
      return;
    }
    if (e.target.closest('#as-mem-tambah')) {
      if (ambilPrefAsisten().memoriAktif === false) {
        toast(t('Aktifkan memori jangka panjang terlebih dahulu'));
        return;
      }
      const kategori = $('#as-mem-kat')?.value || 'preferensi';
      const isi = $('#as-mem-isi')?.value || '';
      if (!isi.trim()) {
        toast(t('Tulis fakta memori terlebih dahulu'));
        return;
      }
      const komp = k?.ownerBond?.aktif ? pembicaraAktifSekarang(k) : 'ordinary';
      const hasil = tambahFaktaUser({ kategori, isi, kompartemen: komp });
      toast(hasil ? t('Disimpan ke Profil User') : t('Fakta memori belum bisa disimpan'));
      if (hasil) segarkanIsi();
      return;
    }
    const editPr = e.target.closest('[data-edit-profil]');
    if (editPr) {
      editMemori = { jenis: 'profil', id: editPr.dataset.editProfil };
      segarkanIsi();
      return;
    }
    const simpanPr = e.target.closest('[data-simpan-profil]');
    if (simpanPr) {
      const isi = String($('#as-edit-mem-isi')?.value || '').trim();
      if (!isi) {
        toast(t('Tulis fakta memori terlebih dahulu'));
        return;
      }
      const komp = k?.ownerBond?.aktif ? pembicaraAktifSekarang(k) : 'ordinary';
      ubahFaktaUser(simpanPr.dataset.simpanProfil, {
        kategori: $('#as-edit-mem-kat')?.value || 'preferensi',
        isi,
      }, { kompartemen: komp });
      editMemori = null;
      toast(t('Memori diperbarui'));
      segarkanIsi();
      return;
    }
    const pinPr = e.target.closest('[data-pin-profil]');
    if (pinPr) {
      const komp = k?.ownerBond?.aktif ? pembicaraAktifSekarang(k) : 'ordinary';
      const item = daftarProfilUser({ kompartemen: komp }).find(x => x.id === pinPr.dataset.pinProfil);
      if (item) ubahFaktaUser(item.id, { terkunci: !item.terkunci }, { kompartemen: komp });
      segarkanIsi();
      return;
    }
    const delPr = e.target.closest('[data-hapus-profil]');
    if (delPr) {
      const komp = k?.ownerBond?.aktif ? pembicaraAktifSekarang(k) : 'ordinary';
      hapusFaktaUser(delPr.dataset.hapusProfil, { kompartemen: komp });
      segarkanIsi();
      return;
    }
    if (e.target.closest('#as-epi-ringkas-sesi')) {
      if (ambilPrefAsisten().memoriAktif === false) {
        toast(t('Aktifkan memori jangka panjang terlebih dahulu'));
        return;
      }
      const komp = k?.ownerBond?.aktif ? pembicaraAktifSekarang(k) : 'ordinary';
      const sesi = sesiAktif({ karakterId: k.id, kompartemen: komp });
      const res = simpanRingkasanSesi(sesi, k.id, { kompartemen: komp });
      toast(res ? t('Ringkasan sesi disimpan ke Memori Episodik') : t('Sesi belum memiliki cukup percakapan untuk diringkas'));
      segarkanIsi();
      return;
    }
    if (e.target.closest('#as-epi-tambah')) {
      if (ambilPrefAsisten().memoriAktif === false) {
        toast(t('Aktifkan memori jangka panjang terlebih dahulu'));
        return;
      }
      const judul = $('#as-epi-judul')?.value || '';
      const ringkasan = $('#as-epi-isi')?.value || '';
      if (!ringkasan.trim()) {
        toast(t('Isi ringkasan memori terlebih dahulu'));
        return;
      }
      const komp = k?.ownerBond?.aktif ? pembicaraAktifSekarang(k) : 'ordinary';
      const hasil = tambahEpisodikManual({ judul, ringkasan, karakterId: k.id, kompartemen: komp });
      toast(hasil ? t('Memori Episodik ditambahkan') : t('Memori episodik belum bisa disimpan'));
      if (hasil) segarkanIsi();
      return;
    }
    const editEp = e.target.closest('[data-edit-epi]');
    if (editEp) {
      editMemori = { jenis: 'episodik', id: editEp.dataset.editEpi };
      segarkanIsi();
      return;
    }
    const simpanEp = e.target.closest('[data-simpan-epi]');
    if (simpanEp) {
      const judul = String($('#as-edit-epi-judul')?.value || '').trim();
      const ringkasan = String($('#as-edit-epi-isi')?.value || '').trim();
      if (!ringkasan) {
        toast(t('Isi ringkasan memori terlebih dahulu'));
        return;
      }
      const komp = k?.ownerBond?.aktif ? pembicaraAktifSekarang(k) : 'ordinary';
      ubahEpisodik(simpanEp.dataset.simpanEpi, { judul, ringkasan }, { kompartemen: komp });
      editMemori = null;
      toast(t('Memori diperbarui'));
      segarkanIsi();
      return;
    }
    const batalEdit = e.target.closest('[data-batal-edit]');
    if (batalEdit) {
      editMemori = null;
      segarkanIsi();
      return;
    }
    const pinEp = e.target.closest('[data-pin-epi]');
    if (pinEp) {
      const komp = k?.ownerBond?.aktif ? pembicaraAktifSekarang(k) : 'ordinary';
      const item = daftarEpisodik(k.id, { kompartemen: komp }).find(x => x.id === pinEp.dataset.pinEpi);
      if (item) ubahEpisodik(item.id, { terkunci: !item.terkunci }, { kompartemen: komp });
      segarkanIsi();
      return;
    }
    const delEp = e.target.closest('[data-hapus-epi]');
    if (delEp) {
      const komp = k?.ownerBond?.aktif ? pembicaraAktifSekarang(k) : 'ordinary';
      hapusEpisodik(delEp.dataset.hapusEpi, { kompartemen: komp });
      segarkanIsi();
    }
  });

  document.addEventListener('change', (e) => {
    const root = document.querySelector('.as-lab-root');
    if (!root || !root.contains(e.target)) return;
    const pbCek = e.target.closest('[data-toggle-pb]');
    if (pbCek) {
      togglePlaybook(karakterAktif().id, pbCek.dataset.togglePb, pbCek.checked);
      segarkanIsi();
    }
  });

  document.addEventListener('input', (e) => {
    const root = document.querySelector('.as-lab-root');
    if (!root || !root.contains(e.target)) return;
    if (e.target.id === 'as-lore-tes') {
      tesLoreKueri = e.target.value;
      const k = karakterAktif();
      const terpicu = tesLoreKueri ? picuLorebook(k.id, tesLoreKueri, 5) : [];
      const kartu = e.target.closest('.as-st-kartu');
      if (kartu) {
        let box = kartu.querySelector('.as-lab-tes-hasil');
        if (!tesLoreKueri) {
          if (box) box.remove();
        } else {
          if (!box) {
            box = document.createElement('div');
            box.className = 'as-lab-tes-hasil';
            kartu.appendChild(box);
          }
          box.innerHTML = terpicu.length
            ? terpicu.map(l => `<span class="as-lab-chip-aktif">⚡ ${esc(l.judul)}</span>`).join('')
            : `<span class="as-st-bantuan">${esc(t('Tidak ada entri Lorebook yang terpicu oleh kalimat ini.'))}</span>`;
        }
      }
    }
  });
}
