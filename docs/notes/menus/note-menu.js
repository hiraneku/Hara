/* Menu "···" di header editor: lembar bawah terstruktur (.sh) untuk
   catatan yang sedang dibuka.

   Dirancang dengan hierarki yang cepat dipindai:
   • Baris aksi cepat 4 ikon di atas (Sematkan, Bagikan, Kunci, Duplikat)
   • Kendali baca & fokus kompak (A−/A+, Cari, Ganti, Daftar isi, Fokus, Zen)
   • Kelompok aksi terpisah (Tampilan & Organisasi, Alat & Produktivitas,
     Ekspor & Riwayat, serta Arsip & Hapus)

   Aksi dijalankan lewat delegasi klik global di app.js (`data-note-act`)
   dan baca-plus.js / navigasi-fokus.js (`data-et` + `data-pop-baca`). */
import { state } from '../../core/store.js?v=20261215073714';
import { esc } from '../../core/dom.js?v=20261215073714';
import { punyaKunci, terbukaSesi } from '../kunci.js?v=20261215073714';
import { belajarAktif } from '../belajar-jembatan.js?v=20261215073714';
import { namaRuangUntuk } from '../ruang.js?v=20261215073714';
import { sheet } from '../sheet.js?v=20261215073714';
import { t as tr } from '../../core/i18n.js?v=20261215073714';
import { karakterAktif } from '../../asisten/karakter.js?v=20261215073714';

const item = (act, ikon, label, { danger = false, pressed = null } = {}) =>
  `<button type="button" class="pop-i nm-i${danger ? ' pop-danger' : ''}" data-note-act="${act}"` +
  `${pressed === null ? '' : ` aria-pressed="${pressed ? 'true' : 'false'}"`}>` +
  `<svg class="ico" aria-hidden="true"><use href="#${ikon}"/></svg><span>${esc(label)}</span></button>`;

export function menuCatatan() {
  const n = state.notes.find(x => x.id === state.openId);
  if (!n) return `<div class="pop-h">${tr('Catatan')}</div>`;

  const judul = n.title || tr('Tanpa judul');
  const terkunci = punyaKunci(n);
  const sedangTerbukaPin = terkunci && terbukaSesi(n.id);
  const ruang = n.folderId ? namaRuangUntuk(n.folderId) : '';
  const meta = [
    ruang,
    n.pinned ? tr('Disematkan') : '',
    terkunci ? tr('Terkunci') : '',
    n.archived ? tr('Diarsipkan') : '',
  ].filter(Boolean);

  const quick = `<div class="nm-quick" role="group" aria-label="${esc(tr('Aksi cepat'))}">
    <button type="button" class="nm-q${n.pinned ? ' on' : ''}" data-note-act="pin" aria-pressed="${n.pinned ? 'true' : 'false'}">
      <svg class="ico" aria-hidden="true"><use href="#i-pin"/></svg>
      <span>${esc(n.pinned ? tr('Lepas sematan') : tr('Sematkan'))}</span>
    </button>
    <button type="button" class="nm-q" data-note-act="bagi">
      <svg class="ico" aria-hidden="true"><use href="#i-share"/></svg>
      <span>${esc(tr('Bagikan'))}</span>
    </button>
    <button type="button" class="nm-q${terkunci ? ' on' : ''}" data-note-act="kunci" aria-pressed="${terkunci ? 'true' : 'false'}" title="${esc(terkunci ? tr('Ganti / buka kunci') : tr('Kunci catatan…'))}">
      <svg class="ico" aria-hidden="true"><use href="#i-lock"/></svg>
      <span>${esc(terkunci ? tr('Ganti / buka kunci') : tr('Kunci catatan…'))}</span>
    </button>
    <button type="button" class="nm-q" data-note-act="duplikat">
      <svg class="ico" aria-hidden="true"><use href="#i-copy"/></svg>
      <span>${esc(tr('Duplikat'))}</span>
    </button>
  </div>`;

  /* P1: kendali baca tetap tersedia dari menu ··· (kecil/besar/cari/ganti/dafis/fokus/zen). */
  const baca = `<section class="nm-sec">
    <div class="nm-sec-h">${esc(tr('Kendali baca'))}</div>
    <div class="nm-read-top">
      <button type="button" class="nm-sz" data-et="kecil" data-pop-baca aria-label="${esc(tr('Perkecil teks bacaan'))}">
        <span class="pop-ab" aria-hidden="true">A−</span><span>${esc(tr('Perkecil'))}</span>
      </button>
      <button type="button" class="nm-sz" data-et="besar" data-pop-baca aria-label="${esc(tr('Perbesar teks bacaan'))}">
        <span class="pop-ab" aria-hidden="true">A+</span><span>${esc(tr('Perbesar'))}</span>
      </button>
    </div>
    <div class="nm-read-grid">
      <button type="button" class="nm-pill" data-et="cari" data-pop-baca>
        <svg class="ico" aria-hidden="true"><use href="#i-search"/></svg><span>${esc(tr('Cari'))}</span>
      </button>
      <button type="button" class="nm-pill" data-et="ganti" data-pop-baca>
        <svg class="ico" aria-hidden="true"><use href="#i-replace"/></svg><span>${esc(tr('Cari & ganti'))}</span>
      </button>
      <button type="button" class="nm-pill" data-et="dafis" data-pop-baca>
        <svg class="ico" aria-hidden="true"><use href="#i-list"/></svg><span>${esc(tr('Daftar isi'))}</span>
      </button>
      <button type="button" class="nm-pill" data-et="fokus-tulis" data-pop-baca>
        <svg class="ico" aria-hidden="true"><use href="#i-target"/></svg><span>${esc(tr('Fokus tulis'))}</span>
      </button>
      <button type="button" class="nm-pill" data-et="zen" data-pop-baca>
        <svg class="ico" aria-hidden="true"><use href="#i-zen"/></svg><span>${esc(tr('Mode fokus'))}</span>
      </button>
    </div>
  </section>`;

  const tampilan = `<section class="nm-sec">
    <div class="nm-sec-h">${esc(tr('Tampilan & organisasi'))}</div>
    <div class="nm-grp">
      ${item('sampul', 'i-drop', tr('Sampul catatan…'))}
      ${item('kertas', 'i-note', tr('Latar kertas…'))}
      ${item('ruang', 'i-arch', tr('Pindahkan ke ruang…'))}
      ${item('belajar', 'i-book', tr('Mode belajar: materi dan catatan'), { pressed: belajarAktif() })}
      ${item('split-view', 'i-table', tr('Split-View berdampingan'))}
      ${item('presentasi', 'i-print', tr('Presentasi slide otomatis'))}
      ${sedangTerbukaPin ? item('kunci-ulang', 'i-lock', tr('Kunci lagi sekarang')) : ''}
    </div>
  </section>`;

  const namaKarakter = karakterAktif()?.nama || 'Hara';
  const alat = `<section class="nm-sec">
    <div class="nm-sec-h">${esc(tr('Alat & produktivitas'))}</div>
    <div class="nm-grp">
      ${!terkunci ? item('tanya-asisten', 'i-bulb', tr('Tanya {nama}', { nama: namaKarakter })) : ''}
      ${item('asisten-tulis', 'i-bulb', tr('Asisten penulisan AI (offline)…'))}
      ${item('tanya-vault', 'i-search', tr('Tanya Vault AI…'))}
      ${item('mindmap', 'i-graph', tr('Mindmap dari outline catatan…'))}
      ${item('entitas', 'i-link', tr('Entitas cerdas (tanggal/uang/kontak)…'))}
      ${item('writing-coach', 'i-bulb', tr('Writing Coach & komentar margin…'))}
      ${item('snippets', 'i-code', tr('Text Expander & snippet pribadi…'))}
      ${item('daily-planner', 'i-bell', tr('Daily Planner & Time-Blocking…'))}
      ${item('tugas-pro', 'i-check2', tr('Tugas Pro (prioritas/berulang/sub-tugas)…'))}
      ${item('pomodoro', 'i-target', tr('Pomodoro & Deep Work Timer…'))}
      ${item('jurnal-cerdas', 'i-bulb', tr('Jurnal Cerdas: Mood & On This Day…'))}
      ${item('cloze-cornell', 'i-book', tr('Active Recall Cloze & Cornell Notes…'))}
      ${item('pemindai-dok', 'i-img', tr('Pemindai Dokumen & Struk…'))}
      ${item('cari-suara', 'i-mic', tr('Cari dalam Suara & Bab…'))}
      ${item('soundtrack', 'i-music', tr('Soundtrack Catatan (Musik Hara)…'))}
      ${item('impor-vault', 'i-arch', tr('Impor Obsidian (.zip) / Evernote…'))}
      ${item('tts', 'i-volume', tr('Baca keras (TTS)'))}
      ${item('dikte', 'i-mic', tr('Dikte suara (catatan baru)'))}
      ${item('pintar', 'i-bulb', tr('Ringkas catatan (lokal)'))}
      ${item('aturan', 'i-cog', tr('Otomasi aturan…'))}
      ${item('remind', 'i-bell', tr('Jadikan pengingat'))}
      ${item('tenggat-tugas', 'i-check2', tr('Ubah baris bertenggat jadi tugas'))}
      ${item('reset-todo', 'i-check2', tr('Reset semua centang To-do'))}
      ${item('tpl', 'i-tpl', tr('Simpan sebagai templat…'))}
    </div>
  </section>`;

  const ekspor = `<section class="nm-sec">
    <div class="nm-sec-h">${esc(tr('Ekspor, riwayat & info'))}</div>
    <div class="nm-grp">
      ${item('ekspor-pro', 'i-book', tr('Publikasi & Ekspor Pro (HTML/EPUB/DOCX)…'))}
      ${item('ekspor', 'i-dl', tr('Ekspor .md'))}
      ${item('kartu-gambar', 'i-img', tr('Kartu gambar & HTML…'))}
      ${item('cetak', 'i-print', tr('Cetak / PDF…'))}
      ${item('versi', 'i-history', tr('Riwayat versi lokal…'))}
      ${item('time-travel', 'i-history', tr('Time-Travel & diff kata…'))}
      ${item('info', 'i-info', tr('Info catatan'))}
    </div>
  </section>`;

  const kelola = `<section class="nm-sec">
    <div class="nm-grp">
      ${item('arsip', 'i-arch', n.archived ? tr('Kembalikan dari arsip') : tr('Arsipkan'))}
      ${item('hapus', 'i-trash', tr('Hapus — masuk sampah dulu'), { danger: true })}
    </div>
  </section>`;

  return sheet({
    ikon: 'i-note',
    judul,
    catatan: meta.length ? esc(meta.join(' · ')) : esc(tr('Aksi catatan')),
    isi: quick + baca + tampilan + alat + ekspor + kelola,
    kelas: 'nm-sheet',
  });
}
