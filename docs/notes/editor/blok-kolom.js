/* C3.8 · Blok Tata Letak Multi-Kolom (/columns):
   - Mendukung rasio 2 kolom (50/50, 35/65, 65/35) & 3 kolom (33/33/33).
   - Tiap kolom dapat disunting langsung (contenteditable) & tersimpan utuh di blocks[].meta.
   - Di layar HP sempit (< 600px), kolom otomatis menumpuk vertikal dengan rapi. */

import { esc } from '../../core/dom.js?v=20261214140758';
import { t as tr } from '../../core/i18n.js?v=20261214140758';

export const RASIO_KOLOM = Object.freeze({
  '50-50': { label: '50 / 50', n: 2, tpl: '1fr 1fr' },
  '35-65': { label: '35 / 65', n: 2, tpl: '0.7fr 1.3fr' },
  '65-35': { label: '65 / 35', n: 2, tpl: '1.3fr 0.7fr' },
  '33-33-33': { label: '3 Kolom', n: 3, tpl: '1fr 1fr 1fr' },
});

export function normalRasioKolom(r) {
  return (r && r in RASIO_KOLOM) ? r : '50-50';
}

export function renderHtmlBlokKolom({ rasio = '50-50', kolom } = {}) {
  const rk = normalRasioKolom(rasio);
  const spec = RASIO_KOLOM[rk];
  const isi = Array.isArray(kolom) ? [...kolom] : [];
  while (isi.length < spec.n) isi.push('');
  const potong = isi.slice(0, spec.n);
  return `<div class="kol-hd" contenteditable="false">
      <span class="kol-lbl">▥ ${esc(tr('Kolom'))}</span>
      <div class="kol-tabs">${Object.entries(RASIO_KOLOM).map(([k, v]) =>
        `<button type="button" class="kol-tab${k === rk ? ' on' : ''}" data-kol-rasio="${k}">${esc(k === '33-33-33' ? tr('3 Kolom') : v.label)}</button>`
      ).join('')}</div>
    </div>
    <div class="kol-grid" data-kol-grid style="--kol-tpl:${spec.tpl}">
      ${potong.map((teks, i) => `<div class="kol-cell" data-kol-i="${i}" contenteditable="true" data-ph="${esc(tr('Kolom {n}…', { n: i + 1 }))}">${teks || ''}</div>`).join('')}
    </div>`;
}
