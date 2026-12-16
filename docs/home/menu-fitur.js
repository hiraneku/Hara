/* Direktori dari registri bersama; fitur utama didahulukan. */
import { t as tr } from '../core/i18n.js?v=20261216024527';
import { daftarFitur, saringFitur } from '../core/menu-fitur.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { openPop, closeAll } from '../notes/menus/pop.js?v=20261216024527';
import { sheet, shAksi } from '../notes/sheet.js?v=20261216024527';

/* Semua fitur dalam bentuk datar, dan peta id → aksi untuk klik. */
let semua = [];
let peta = new Map();

const KUNCI = 'hara.beranda.direktori.v1';
let kisi = true;

/* Kartu grid (layar utama): ikon di atas nama, keterangan di bawah. */
function kartu(x) {
  return `<button type="button" class="fm-item" data-fm-id="${esc(x.id)}"${x.hint ? ` title="${esc(x.hint)}"` : ''}>
      <span class="fm-ikon" aria-hidden="true"><svg class="ico"><use href="#${esc(x.ikon || 'i-circle')}"/></svg></span>
      <span class="fm-teks"><b>${esc(x.label)}</b>${x.hint ? `<small>${esc(x.hint)}</small>` : ''}</span>
    </button>`;
}

/* Baris hasil pencarian: nama, lalu grup dan keterangan. */
function baris(x) {
  const ket = [x.grup, x.hint].filter(Boolean).join(' · ');
  return `<button type="button" class="fm-baris" data-fm-id="${esc(x.id)}">
      <span class="fm-ikon" aria-hidden="true"><svg class="ico"><use href="#${esc(x.ikon || 'i-circle')}"/></svg></span>
      <span class="fm-teks"><b>${esc(x.label)}</b>${ket ? `<small>${esc(ket)}</small>` : ''}</span>
    </button>`;
}

function isiMenu(q = '', kategori = '') {
  const hasil = saringFitur(semua, q, kategori);
  const isi = hasil.length
    ? `<div class="${kisi ? 'fm-kisi' : 'fm-daftar'}">${hasil.map(kisi ? kartu : baris).join('')}</div>`
    : `<p class="sh-kosong">${tr('Tidak ada fitur yang cocok')}</p>`;
  return `<div class="fm-jumlah" role="status">${tr('Fitur')} · ${hasil.length} / ${semua.length}</div>${isi}`;
}

function segarkan() {
  const wadah = document.getElementById('fm-isi');
  if (!wadah) return;
  wadah.innerHTML = isiMenu(document.getElementById('fm-cari').value, document.getElementById('fm-grup').value);
  for (const btn of document.querySelectorAll('.fm-sheet [data-fm-mode]')) {
    btn.setAttribute('aria-pressed', String((btn.dataset.fmMode === 'kisi') === kisi));
  }
}

export function bukaMenuFitur() {
  semua = daftarFitur();
  const grup = [...new Set(semua.map(x => x.grup))];
  try { kisi = localStorage.getItem(KUNCI) !== 'daftar'; } catch {}
  peta = new Map(semua.map(x => [x.id, x]));

  openPop(sheet({
    ikon: 'i-list',
    judul: tr('Lainnya'),
    catatan: esc(tr('Cari fitur atau pilih kategori.')),
    isi: `<label class="fm-bar">
        <svg class="ico" aria-hidden="true"><use href="#i-search"/></svg>
        <input id="fm-cari" type="search" autocomplete="off" enterkeyhint="search"
          placeholder="${esc(tr('Cari fitur, mis. musik'))}" aria-label="${esc(tr('Cari fitur'))}">
      </label>
      <div class="fm-pilih">
        <select id="fm-grup" aria-label="${esc(tr('Kategori'))}">
          <option value="">${esc(tr('Semua fitur'))}</option>
          ${grup.map(g=>`<option value="${esc(g)}">${esc(g)}</option>`).join('')}
        </select>
        ${[['kisi','i-grid-canvas','Tampilan kisi'],['daftar','i-list','Tampilan daftar']].map(([mode,ikon,label]) =>
          `<button type="button" data-fm-mode="${mode}" aria-label="${esc(tr(label))}" title="${esc(tr(label))}" aria-pressed="${(mode === 'kisi') === kisi}"><svg class="ico" aria-hidden="true"><use href="#${ikon}"/></svg></button>`).join('')}
      </div>
      <div id="fm-isi">${isiMenu('')}</div>`,
    kaki: shAksi({ batal: tr('Tutup'), tutup: true }),
    kelas: 'fm-sheet',
  }));
}

/* Pemasangan sekali (dari mulaiBeranda). */
let terpasang = false;
export function pasangMenuFitur() {
  if (terpasang) return;
  terpasang = true;

  document.addEventListener('click', e => {
    const mode = e.target.closest?.('.fm-sheet [data-fm-mode]')?.dataset.fmMode;
    if (mode) {
      kisi = mode === 'kisi';
      try { localStorage.setItem(KUNCI,mode); } catch {}
      segarkan();
      return;
    }
    const b = e.target.closest && e.target.closest('[data-fm-id]');
    if (!b) return;
    const x = peta.get(b.dataset.fmId);
    closeAll();
    if (x && typeof x.jalan === 'function') x.jalan();
  });

  document.addEventListener('input', e => { if (e.target.id === 'fm-cari') segarkan(); });
  document.addEventListener('change', e => { if (e.target.id === 'fm-grup') segarkan(); });
}
