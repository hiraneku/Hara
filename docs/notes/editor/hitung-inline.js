/* Parser Aritmetika Rekursif Aman (Tanpa eval) + Kalkulator Inline di Editor.
   Diekstrak dari alat-cerdas.js (Gelombang 2) agar editor/events.js tidak menarik
   alat-cerdas.js, data-io.js, atau hamoji.js saat cold start. */

import { curBlock, caretEnd } from './caret.js?v=20261212050212';
import { refresh } from './cleanup.js?v=20261212050212';
import { snap } from './history.js?v=20261212050212';
import { toast } from '../../core/toast.js?v=20261212050212';
import { t as tr, LOKALE } from '../../core/i18n.js?v=20261212050212';

export function normalisasiAngkaToken(s) {
  /* Contoh: 125.000 -> 125000 (pemisah ribuan Indonesia), sedangkan 12.5 tetap 12.5 */
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) return s.replace(/\./g, '');
  if (/^\d{1,3}(,\d{3})+$/.test(s)) return s.replace(/,/g, '');
  return s.replace(',', '.');
}

export function evaluasiEkspresiAman(mentah) {
  const s = String(mentah || '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .trim();
  if (!s || !/[+\-*/^%]/.test(s)) return null;
  if (!/^[\d\s.,+\-*/^%()]+$/.test(s)) return null;

  const tokens = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (/[+\-*/^%()]/.test(ch)) { tokens.push(ch); i++; continue; }
    const m = /^[\d.,]+/.exec(s.slice(i));
    if (!m) return null;
    const nilai = Number(normalisasiAngkaToken(m[0]));
    if (!Number.isFinite(nilai)) return null;
    tokens.push(nilai);
    i += m[0].length;
  }
  if (tokens.length < 3) return null;

  let pos = 0;
  function parseTambahKurang() {
    let kiri = parseKaliBagi();
    while (pos < tokens.length && (tokens[pos] === '+' || tokens[pos] === '-')) {
      const op = tokens[pos++];
      const kanan = parseKaliBagi();
      kiri = op === '+' ? kiri + kanan : kiri - kanan;
    }
    return kiri;
  }
  function parseKaliBagi() {
    let kiri = parsePangkat();
    while (pos < tokens.length && (tokens[pos] === '*' || tokens[pos] === '/' || tokens[pos] === '%')) {
      const op = tokens[pos++];
      const kanan = parsePangkat();
      if ((op === '/' || op === '%') && kanan === 0) return NaN;
      kiri = op === '*' ? kiri * kanan : op === '/' ? kiri / kanan : kiri % kanan;
    }
    return kiri;
  }
  function parsePangkat() {
    let dasar = parseUnary();
    if (pos < tokens.length && tokens[pos] === '^') {
      pos++;
      dasar = Math.pow(dasar, parsePangkat());
    }
    return dasar;
  }
  function parseUnary() {
    if (tokens[pos] === '+') { pos++; return parseUnary(); }
    if (tokens[pos] === '-') { pos++; return -parseUnary(); }
    if (tokens[pos] === '(') {
      pos++;
      const v = parseTambahKurang();
      if (tokens[pos] !== ')') return NaN;
      pos++;
      return v;
    }
    const v = tokens[pos++];
    return typeof v === 'number' ? v : NaN;
  }

  const hasil = parseTambahKurang();
  if (pos !== tokens.length || !Number.isFinite(hasil)) return null;
  return Math.round(hasil * 1e6) / 1e6;
}

export function formatHasilHitung(angka) {
  return Number.isInteger(angka)
    ? angka.toLocaleString(LOKALE())
    : angka.toLocaleString(LOKALE(), { maximumFractionDigits: 4 });
}

/**
 * Periksa apakah di ujung blok aktif ada pola `<ekspresi> =`
 * lalu sisipkan hasil perhitungannya secara otomatis.
 */
export function cobaHitungInlineSekarang(tampilPesanBilaKosong = false) {
  const b = curBlock();
  if (!b || b.classList.contains('b-code')) return null;
  const teks = Array.from(b.childNodes)
    .filter(n => !(n.nodeType === 1 && n.classList && n.classList.contains('blk-h')))
    .map(n => n.textContent || '')
    .join('');
  const m = /([\d.,\s()+\-*/×÷^%]+)=\s*$/.exec(teks);
  if (!m) {
    if (tampilPesanBilaKosong) {
      toast(tr('Ketik hitungan diakhiri "=" misal: 45000 + 18500 * 2 ='));
    }
    return null;
  }
  const nilai = evaluasiEkspresiAman(m[1]);
  if (nilai === null) {
    if (tampilPesanBilaKosong) toast(tr('Hitungan belum lengkap'));
    return null;
  }
  const terformat = formatHasilHitung(nilai);
  snap();
  const walker = document.createTreeWalker(b, 4, {
    acceptNode: nd => (nd.parentElement && nd.parentElement.closest('.blk-h')) ? 2 : 1,
  });
  let last = null, n;
  while ((n = walker.nextNode())) last = n;
  if (last) {
    const tambahan = (/\s$/.test(last.data) ? '' : ' ') + terformat;
    last.data += tambahan;
  } else {
    const handle = b.querySelector('.blk-h');
    b.insertBefore(document.createTextNode(' ' + terformat), handle || null);
  }
  caretEnd(b);
  refresh();
  toast(`= ${terformat}`);
  return terformat;
}
