/* Menu "/" — sisipkan blok dasar.

   Hanya blok dasar; command lanjutan sengaja tidak dimasukkan.
   Bisa difilter dengan mengetik, dipilih lewat sentuh maupun papan ketik. */

import { esc } from '../../core/dom.js?v=20261214060136';
import { t as tr } from '../../core/i18n.js?v=20261214060136';

/* [ikon, nama, pintasan markdown, aksi, kata kunci pencarian] */
export const SLASH = [
  ['i-txt',    'Teks',             '',        'b-p',     'teks paragraf paragraph biasa text plain'],
  ['i-hash',   'Heading 1',        '#',       'b-h1',    'heading judul h1 besar title big'],
  ['i-hash',   'Heading 2',        '##',      'b-h2',    'heading judul h2 title'],
  ['i-hash',   'Heading 3',        '###',     'b-h3',    'heading judul h3 kecil title small'],
  ['i-list',   'Daftar',           '-',       'b-li',    'daftar bullet list butir titik bullets'],
  ['i-listol', 'Daftar bernomor',  '1.',      'b-ol',    'daftar nomor numbered ordered urut list'],
  ['i-check2', 'To-do',            '- [ ]',   'b-todo',  'todo checkbox centang tugas task'],
  ['i-quote',  'Kutipan',          '>',       'b-quote', 'kutipan quote block'],
  ['i-code',   'Kode',             '```',     'b-code',  'kode code blok program block'],
  ['i-minus',  'Pembatas',         '---',     'hr',      'pembatas divider garis pemisah line'],
  ['i-img',    'Gambar',           '',        'img',     'gambar image foto sisip photo picture'],
  ['i-chev',   'Bagian lipat',     '',        'toggle',  'toggle lipat accordion buka tutup details'],
  ['i-table',  'Tabel',            '| |',     'table',   'tabel table kolom baris grid data'],
  ['i-mic',    'Memo suara',       '',        'audio',    'suara audio rekam voice memo mikrofon'],
  ['i-pen',    'Sketsa & coretan', '',        'sketch',   'sketsa coretan gambar tangan tanda tangan draw sketch canvas'],
  ['i-sigma',  'Rumus matematika', '$$',      'math',     'rumus matematika math latex pecahan akar equation'],
  ['i-sigma',  'Kalkulator pintar','/calc',   'calc',     'kalkulator hitung calc konversi kurs persen rupiah calculator'],
  ['i-graph',  'Grafik & chart',   '/chart',  'chart',    'grafik chart batang garis donat pie progress data'],
  ['i-graph',  'Diagram dari teks','/diagram','diagram',  'diagram alur flowchart mindmap timeline sequence mermaid'],
  ['i-table',  'Multi-kolom',      '/columns','columns',  'kolom columns tata letak layout berdampingan 2 3'],
  ['i-filter', 'Query dinamis',    '/query',  'query',    'query saring daftar dinamis database live filter tag tugas'],
  ['i-check2', 'Pelacak kebiasaan','/habit',  'habit',    'habit kebiasaan streak heatmap rutin mingguan'],
  ['i-target', 'Bilah progres',    '/progress','progress','progress bar bilah progres target persen'],
  ['i-list',   'Tab bersarang',    '/tabs',   'tabs',     'tabs tab panel bagian kelompok'],
  ['i-history','Timeline',         '/timeline','timeline','timeline linimasa kronologis tonggak proyek'],
  ['i-note',   'Kartu kaya',       '/card',   'richcard', 'card kartu resep patungan split bill buku film'],
  ['i-code',   'Code Sandbox',     '/sandbox','sandbox',  'sandbox preview svg html json tree diff kode'],
  ['i-link2',  'Kartu tautan',     '',        'bookmark', 'bookmark kartu tautan link url web'],
  ['i-clip',   'Lampiran berkas',  '',        'file',     'lampiran berkas file pdf dokumen attachment'],
  /* aksi cepat tambahan (B13) — bukan blok, tapi jalan pintas yang
     dipakai tanpa keluar dari alur ketikan */
  ['i-cal',    'Tanggal hari ini', '',        'date',    'tanggal hari ini now date waktu today'],
  ['i-palette','Warna tag…',       '',        'tagwarna','warna tag label chip # color'],
];

/* Saring berdasarkan apa yang diketik setelah "/". */
export function saringSlash(kunci) {
  const q = (kunci || '').trim().toLowerCase();
  if (!q) return SLASH;
  return SLASH.filter(([, nama, , , tag]) =>
    nama.toLowerCase().includes(q) || (tag || '').includes(q));
}

export function slashMenu(kunci = '') {
  const isi = saringSlash(kunci);
  if (!isi.length)
    return `<div class="pop-h">${tr('Sisipkan blok')}</div>
      <p class="pop-note">${tr('Tidak ada yang cocok dengan')} "${esc(kunci)}".</p>`;

  return `<div class="pop-h">${tr('Sisipkan blok')}</div>` +
    isi.map(([ikon, nama, tombol, aksi], i) =>
      `<button class="pop-i${i === 0 ? ' sel' : ''}" data-blk="${aksi}">
        <svg class="ico"><use href="#${ikon}"/></svg>${esc(tr(nama))}
        ${tombol ? `<span class="k">${esc(tombol)}</span>` : ''}
      </button>`).join('');
}
