/* C3.19 · Blok Kartu Kaya (/card — Resep, Patungan/Split Bill, Buku, Film):
   Modul murni bebas siklus impor (hanya core/dom.js & core/i18n.js).
   - Resep: skala porsi otomatis (×0.5 / ×1 / ×2 / ±) mengalikan takaran bahan secara langsung.
   - Patungan: hitung total, pajak/tip %, & biaya per orang secara instan.
   - Buku / Film: rating bintang interaktif (1–5), status, progres, & ulasan. */

import { esc } from '../../core/dom.js?v=20261214015608';
import { t as tr } from '../../core/i18n.js?v=20261214015608';

export const JENIS_KARTU = ['resep', 'patungan', 'buku', 'film'];

export function normalMetaKartu(m = {}) {
  const jenis = JENIS_KARTU.includes(m.jenis) ? m.jenis : 'resep';
  return {
    jenis,
    judul: String(m.judul ?? (jenis === 'resep' ? 'Nasi Goreng Rumahan' : jenis === 'patungan' ? 'Patungan Makan Bersama' : jenis === 'buku' ? 'Judul Buku' : 'Judul Film')).trim(),
    sub: String(m.sub ?? '').trim(),
    porsiDasar: Math.max(1, Number(m.porsiDasar) || 2),
    porsi: Math.max(0.5, Number(m.porsi) || Number(m.porsiDasar) || 2),
    waktu: String(m.waktu ?? '20 mnt').trim(),
    bahan: String(m.bahan ?? '200 g nasi putih\n2 butir telur\n1 sdm kecap manis\n0.5 sdt garam'),
    langkah: String(m.langkah ?? 'Tumis bumbu, masukkan telur dan nasi, aduk rata.'),
    orang: Math.max(1, Math.round(Number(m.orang) || 4)),
    pajak: Math.max(0, Math.min(100, Number(m.pajak) || 0)),
    tagihan: String(m.tagihan ?? 'Makanan utama: 180000\nMinuman: 60000'),
    rating: Math.max(0, Math.min(5, Math.round(Number(m.rating) || 4))),
    status: String(m.status ?? 'Sedang').trim(),
    ulasan: String(m.ulasan ?? '').trim(),
  };
}

/** Skala setiap angka di awal baris bahan sesuai rasio `porsi / porsiDasar`. */
export function skalakanBahan(teksBahan, porsiDasar, porsiAktif) {
  const rasio = (Number(porsiAktif) || 1) / Math.max(0.1, Number(porsiDasar) || 1);
  return String(teksBahan || '').split(/\r?\n/).filter(l => l.trim()).map(baris => {
    return baris.replace(/^(\s*)(\d+(?:[.,]\d+)?)/, (_, sp, num) => {
      const v = parseFloat(num.replace(',', '.')) * rasio;
      const rapi = Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100);
      return sp + rapi;
    });
  });
}

/** Hitung ringkasan patungan (split bill) dari teks baris `Nama: 50000`. */
export function hitungPatungan(meta) {
  const k = normalMetaKartu(meta);
  const items = [];
  let subtotal = 0;
  for (const baris of String(k.tagihan || '').split(/\r?\n/)) {
    const t = baris.trim();
    if (!t) continue;
    const m = /^(.+?)[:=]\s*(?:rp\.?\s*)?([\d.,]+)\s*(rb|ribu|jt|juta)?$/i.exec(t);
    if (!m) {
      items.push({ nama: t, nominal: 0 });
      continue;
    }
    let raw = m[2].replace(/\./g, '').replace(',', '.');
    let v = parseFloat(raw) || 0;
    const suf = (m[3] || '').toLowerCase();
    if (suf === 'rb' || suf === 'ribu') v *= 1000;
    else if (suf === 'jt' || suf === 'juta') v *= 1_000_000;
    subtotal += v;
    items.push({ nama: m[1].trim(), nominal: v });
  }
  const nilaiPajak = Math.round(subtotal * (k.pajak / 100));
  const total = subtotal + nilaiPajak;
  const perOrang = Math.ceil(total / Math.max(1, k.orang));
  return { items, subtotal, nilaiPajak, total, perOrang, orang: k.orang };
}

const fmtRp = n => 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');

export function renderHtmlBlokKartu(metaMentah = {}) {
  const k = normalMetaKartu(metaMentah);
  const ic = id => `<svg class="ico-sm" aria-hidden="true"><use href="#${id}"/></svg>`;
  const tabs = [
    ['resep', 'i-utensils', tr('Resep')],
    ['patungan', 'i-receipt', tr('Patungan')],
    ['buku', 'i-book', tr('Buku')],
    ['film', 'i-film', tr('Film')],
  ].map(([j, ico, lbl]) => `<button type="button" class="chart-tab${k.jenis === j ? ' on' : ''}" data-rc-jenis="${j}">${ic(ico)} ${esc(lbl)}</button>`).join('');

  let badan = '';
  if (k.jenis === 'resep') {
    const bahanSkala = skalakanBahan(k.bahan, k.porsiDasar, k.porsi);
    badan = `<div class="rc-meta-row">
        <span class="rc-chip">${ic('i-clock')} <input type="text" class="rc-in-sm" data-rc-f="waktu" value="${esc(k.waktu)}" aria-label="${esc(tr('Waktu'))}"></span>
        <span class="rc-chip">${ic('i-utensils')} ${esc(tr('Porsi'))}:
          <button type="button" class="rc-step" data-rc-porsi="-1">−</button>
          <b data-rc-porsi-val>${k.porsi}</b>
          <button type="button" class="rc-step" data-rc-porsi="1">+</button>
          <button type="button" class="rc-step" data-rc-porsi-set="${k.porsiDasar * 2}">×2</button>
        </span>
      </div>
      <div class="rc-split">
        <div class="rc-col">
          <div class="rc-sub">${esc(tr('Bahan (otomatis diskalakan)'))}</div>
          <ul class="rc-list" data-rc-bahan-out>${bahanSkala.map(b => `<li>${esc(b)}</li>`).join('')}</ul>
          <textarea class="in rc-ta" data-rc-f="bahan" rows="3" placeholder="${esc(tr('Satu bahan per baris, mis. 200 g tepung'))}">${esc(k.bahan)}</textarea>
        </div>
        <div class="rc-col">
          <div class="rc-sub">${esc(tr('Langkah'))}</div>
          <textarea class="in rc-ta" data-rc-f="langkah" rows="4" placeholder="${esc(tr('Tulis langkah singkat…'))}">${esc(k.langkah)}</textarea>
        </div>
      </div>`;
  } else if (k.jenis === 'patungan') {
    const h = hitungPatungan(k);
    badan = `<div class="rc-meta-row">
        <label class="rc-chip">${ic('i-users')} ${esc(tr('Orang'))} <input type="number" class="rc-in-num" data-rc-f="orang" min="1" value="${k.orang}"></label>
        <label class="rc-chip">% ${esc(tr('Pajak/Tip'))} <input type="number" class="rc-in-num" data-rc-f="pajak" min="0" max="100" value="${k.pajak}"></label>
      </div>
      <textarea class="in rc-ta" data-rc-f="tagihan" rows="3" placeholder="${esc(tr('Item: harga (per baris)'))}">${esc(k.tagihan)}</textarea>
      <div class="rc-bill-sum" data-rc-bill-out>
        <span>${esc(tr('Total'))}: <b>${esc(fmtRp(h.total))}</b></span>
        <span class="rc-per">${esc(tr('Per orang'))} (${h.orang}): <b>${esc(fmtRp(h.perOrang))}</b></span>
      </div>`;
  } else {
    const bintang = [1, 2, 3, 4, 5].map(n =>
      `<button type="button" class="rc-star${n <= k.rating ? ' on' : ''}" data-rc-star="${n}" aria-label="${n}/5">★</button>`
    ).join('');
    badan = `<div class="rc-meta-row">
        <input type="text" class="in rc-in-sub" data-rc-f="sub" value="${esc(k.sub)}" placeholder="${esc(k.jenis === 'buku' ? tr('Penulis / progres halaman') : tr('Sutradara / tahun'))}">
        <select class="in rc-sel" data-rc-f="status" aria-label="${esc(tr('Status'))}">
          ${['Ingin', 'Sedang', 'Selesai'].map(s => `<option value="${s}"${k.status === s ? ' selected' : ''}>${esc(tr(s))}</option>`).join('')}
        </select>
        <div class="rc-stars" role="group" aria-label="${esc(tr('Rating'))}">${bintang}</div>
      </div>
      <textarea class="in rc-ta" data-rc-f="ulasan" rows="2" placeholder="${esc(tr('Tulis ulasan atau kutipan favorit…'))}">${esc(k.ulasan)}</textarea>`;
  }

  return `<div class="rc-hd" contenteditable="false">
    <input type="text" class="hb-title" data-rc-f="judul" value="${esc(k.judul)}" aria-label="${esc(tr('Judul kartu'))}">
    <div class="rc-tabs">${tabs}</div>
  </div>
  <div class="rc-body" contenteditable="false">${badan}</div>`;
}
