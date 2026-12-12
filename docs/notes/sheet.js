/* Kerangka bottom sheet bersama untuk panel Catatan.

   Satu bentuk untuk semua panel formulir (Cari & Ganti, Saringan,
   Info catatan, dan panel berikutnya): pegangan geser di atas, judul
   besar dengan ikon, isi yang bisa digulung, dan kaki berisi tombol
   aksi. Struktur `.sh` sengaja dibuat kecil dan tanpa state supaya
   mudah dipakai ulang; penutup (×) dipasang otomatis oleh
   `setPopIsi` ke slot `.sh-x`.

   Tidak ada emoji: seluruh ikon memakai sprite SVG `#i-…` di
   docs/index.html agar bentuknya seragam dengan sisa aplikasi. */

import { esc } from '../core/dom.js?v=20261212033629';
import { t as tr } from '../core/i18n.js?v=20261212033629';

/* Satu tombol baris formulir dengan ikon di kiri. */
export function shField({ id, ikon = '', label = '', value = '', placeholder = '',
  type = 'text', maxlength = 0, enter = '', atribut = '' }) {
  const batas = maxlength ? ` maxlength="${Number(maxlength) || 0}"` : '';
  const hint = enter ? ` enterkeyhint="${esc(enter)}"` : '';
  return `<label class="sh-field"${id ? ` for="${esc(id)}"` : ''}>
    ${label ? `<span class="sh-lab">${esc(label)}</span>` : ''}
    <span class="sh-in">
      ${ikon ? `<svg class="ico sh-in-ico" aria-hidden="true"><use href="#${esc(ikon)}"/></svg>` : ''}
      <input${id ? ` id="${esc(id)}"` : ''} type="${esc(type)}" autocomplete="off"${batas}${hint}
        placeholder="${esc(placeholder)}" value="${esc(value)}" ${atribut}>
    </span>
  </label>`;
}

/* Sekelompok tombol kecil (segmented control) di dalam satu track. */
export function shSeg(items = []) {
  return `<div class="sh-seg" role="group">${items.map(x => `
    <button type="button" class="sh-seg-b${x.on ? ' on' : ''}"
      ${x.opsi ? `data-cg-opsi="${esc(x.opsi)}"` : ''}
      ${x.atribut || ''} aria-pressed="${x.on ? 'true' : 'false'}">
      ${x.ikon ? `<svg class="ico" aria-hidden="true"><use href="#${esc(x.ikon)}"/></svg>` : ''}
      <span>${esc(x.teks || '')}</span>
    </button>`).join('')}</div>`;
}

/* Kerangka lembar. `isi` sudah berupa HTML aman dari pemanggil. */
export function sheet({ ikon = '', judul = '', catatan = '', isi = '', kaki = '', kelas = '' }) {
  return `<div class="sh${kelas ? ' ' + kelas : ''}">
    <span class="sh-grip" aria-hidden="true"></span>
    <div class="sh-h">
      ${ikon ? `<span class="sh-ico" aria-hidden="true"><svg class="ico"><use href="#${esc(ikon)}"/></svg></span>` : ''}
      <div class="sh-ttl">
        <div class="pop-h">${esc(judul)}</div>
        ${catatan ? `<p class="sh-sub">${catatan}</p>` : ''}
      </div>
      <span class="sh-x"></span>
    </div>
    ${isi ? `<div class="sh-b">${isi}</div>` : ''}
    ${kaki ? `<div class="sh-f">${kaki}</div>` : ''}
  </div>`;
}

/* Tombol kaki standar: satu aksi utama + satu pembatal. */
export const shAksi = ({ utama, utamaId = '', batal = '', tutup = false }) =>
  `${batal ? `<button type="button" class="sh-btn"${tutup ? ' data-pop-close' : ''}>${esc(batal)}</button>` : ''}` +
  `${utama ? `<button type="button" class="sh-btn pri"${utamaId ? ` id="${esc(utamaId)}"` : ''}>${esc(utama)}</button>` : ''}`;

/* ── Dialog lembar mandiri (pengganti window.confirm / prompt / alert) ──
   Dipasang sebagai overlay terpisah (z-index di atas #pop dan penampil PDF)
   sehingga tidak menimpa panel atau penampil yang sedang terbuka dan tidak
   memblokir thread seperti dialog native WebView Android. */

function pasangDialogSheet(html, fokusSel, onSelesai) {
  if (typeof document === 'undefined' || !document.body) {
    onSelesai(null, null);
    return;
  }
  const sebelumnya = document.activeElement;
  const wrap = document.createElement('div');
  wrap.className = 'sh-dlg-wrap';
  wrap.setAttribute('role', 'dialog');
  wrap.setAttribute('aria-modal', 'true');
  wrap.innerHTML = `<div class="sh-dlg-scrim" data-dlg-batal></div>${html}`;
  const slotX = wrap.querySelector('.sh-x');
  if (slotX) {
    slotX.innerHTML = `<button type="button" class="pop-x" data-dlg-batal aria-label="${esc(tr('Tutup'))}" title="${esc(tr('Tutup'))}"><svg class="ico"><use href="#i-x"/></svg></button>`;
  }
  const judul = wrap.querySelector('.pop-h');
  if (judul) {
    judul.classList.add('ber-x');
    if (!judul.id) judul.id = 'sh-dlg-ttl-' + Math.random().toString(36).slice(2, 7);
    wrap.setAttribute('aria-labelledby', judul.id);
  }
  document.body.appendChild(wrap);

  let selesai = false;
  const tutup = (ok) => {
    if (selesai) return;
    selesai = true;
    document.removeEventListener('keydown', onKey, true);
    const val = wrap.querySelector('[data-dlg-in]')?.value ?? null;
    wrap.remove();
    if (sebelumnya && typeof sebelumnya.focus === 'function' && sebelumnya.isConnected) {
      try { sebelumnya.focus(); } catch {}
    }
    onSelesai(ok, val);
  };

  const onKey = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      tutup(false);
    } else if (e.key === 'Enter') {
      const inp = wrap.querySelector('[data-dlg-in]');
      if (inp && e.target === inp) {
        e.preventDefault();
        e.stopImmediatePropagation();
        tutup(true);
      }
    }
  };
  document.addEventListener('keydown', onKey, true);

  wrap.addEventListener('click', (e) => {
    if (e.target.closest('[data-dlg-ok]')) { tutup(true); return; }
    if (e.target.closest('[data-dlg-batal]')) { tutup(false); return; }
  });

  const target = (fokusSel && wrap.querySelector(fokusSel)) || wrap.querySelector('[data-dlg-ok]');
  if (target && typeof target.focus === 'function') {
    try { target.focus(); if (target.select) target.select(); } catch {}
  }
}

export function konfirmasiSheet({
  ikon = 'i-warn',
  judul = tr('Konfirmasi'),
  pesan = '',
  detail = '',
  teksOk = tr('Lanjutkan'),
  teksBatal = tr('Batal'),
  bahaya = false,
} = {}) {
  return new Promise(resolve => {
    const isi = `${pesan ? `<p class="sh-dlg-msg">${esc(pesan)}</p>` : ''}` +
      `${detail ? `<div class="sh-dlg-det">${esc(detail)}</div>` : ''}`;
    const kaki = `<button type="button" class="sh-btn" data-dlg-batal>${esc(teksBatal)}</button>` +
      `<button type="button" class="sh-btn ${bahaya ? 'danger' : 'pri'}" data-dlg-ok>${esc(teksOk)}</button>`;
    const html = sheet({ ikon, judul, isi, kaki, kelas: 'sh-dlg' });
    pasangDialogSheet(html, '[data-dlg-ok]', (ok) => resolve(!!ok));
  });
}

export function inputSheet({
  ikon = 'i-pen',
  judul = tr('Masukkan teks'),
  pesan = '',
  label = '',
  placeholder = '',
  nilaiAwal = '',
  maxlength = 0,
  teksOk = tr('Simpan'),
  teksBatal = tr('Batal'),
} = {}) {
  return new Promise(resolve => {
    const isi = `${pesan ? `<p class="sh-dlg-msg">${esc(pesan)}</p>` : ''}` +
      shField({
        id: 'sh-dlg-in',
        label,
        placeholder,
        value: nilaiAwal,
        maxlength,
        enter: 'done',
        atribut: 'data-dlg-in',
      });
    const kaki = `<button type="button" class="sh-btn" data-dlg-batal>${esc(teksBatal)}</button>` +
      `<button type="button" class="sh-btn pri" data-dlg-ok>${esc(teksOk)}</button>`;
    const html = sheet({ ikon, judul, isi, kaki, kelas: 'sh-dlg' });
    pasangDialogSheet(html, '[data-dlg-in]', (ok, val) => resolve(ok ? String(val ?? '') : null));
  });
}

export function infoSheet({
  ikon = 'i-info',
  judul = tr('Info'),
  pesan = '',
  teksTutup = tr('Tutup'),
} = {}) {
  return new Promise(resolve => {
    const isi = pesan ? `<p class="sh-dlg-msg">${esc(pesan)}</p>` : '';
    const kaki = `<button type="button" class="sh-btn pri" data-dlg-ok>${esc(teksTutup)}</button>`;
    const html = sheet({ ikon, judul, isi, kaki, kelas: 'sh-dlg' });
    pasangDialogSheet(html, '[data-dlg-ok]', () => resolve());
  });
}
