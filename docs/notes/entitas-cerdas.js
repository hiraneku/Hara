/* C3.13 · Mesin Pengenal Entitas Otomatis (Smart Entity Extractor — 100% Offline, 0 MB):
   Mendeteksi entitas penting dari isi catatan secara deterministik & instan:
   - Tanggal & jam (ID/EN + ISO) -> aksi 1-ketuk buat tugas bertenggat / pengingat
   - Nominal uang (Rp / rb / jt / $) -> ringkas total & sisipkan ke blok /calc
   - Email -> salin / kirim email (mailto:)
   - Nomor telepon (08xx / +62 / internasional) -> salin / telepon (tel:)
   - URL https:// -> buka / salin
   - Kode resi & nomor referensi (INV-..., JNE/SPX/JNT/ID...) -> salin 1-ketuk */

import { state } from '../core/store.js?v=20261215135627';
import { esc } from '../core/dom.js?v=20261215135627';
import { toast } from '../core/toast.js?v=20261215135627';
import { t as tr } from '../core/i18n.js?v=20261215135627';
import { plainText, makeBlock, blockToHtml } from './note-model.js?v=20261215135627';
import { parseAngkaPintar, formatHasilCalc } from './editor/blok-calc.js?v=20261215135627';
import { tautanAman } from './url-aman.js?v=20261215135627';
import { openPop, closeAll, pop } from './menus/pop.js?v=20261215135627';
import { docEl } from './editor/caret.js?v=20261215135627';
import { snap } from './editor/history.js?v=20261215135627';
import { refresh } from './editor/cleanup.js?v=20261215135627';
import { pastikanKolomAkhir } from './editor/blocks.js?v=20261215135627';

const BULAN_MAP = {
  jan: 1, januari: 1, january: 1,
  feb: 2, februari: 2, february: 2,
  mar: 3, maret: 3, march: 3,
  apr: 4, april: 4,
  mei: 5, may: 5,
  jun: 6, juni: 6, june: 6,
  jul: 7, juli: 7, july: 7,
  agu: 8, agt: 8, agustus: 8, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  okt: 10, oktober: 10, oct: 10, october: 10,
  nov: 11, november: 11,
  des: 12, desember: 12, dec: 12, december: 12,
};

function pad2(n) { return String(n).padStart(2, '0'); }

function isoDariTanggal(y, m, d) {
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1970 || y > 2100) return '';
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

/**
 * Ekstrak semua entitas penting dari sebuah catatan atau teks polos.
 * Mengembalikan { tanggal, nominal, totalNominalIdr, email, telepon, url, resi, jumlahTotal }.
 */
export function ekstrakEntitasCatatan(noteAtauTeks, acuan = new Date()) {
  const teks = typeof noteAtauTeks === 'string'
    ? noteAtauTeks
    : `${noteAtauTeks?.title || ''}\n${plainText(noteAtauTeks)}`;

  const hasil = {
    tanggal: [],
    nominal: [],
    totalNominalIdr: 0,
    email: [],
    telepon: [],
    url: [],
    resi: [],
    jumlahTotal: 0,
  };
  if (!teks.trim()) return hasil;

  const lihat = {
    tanggal: new Set(),
    email: new Set(),
    telepon: new Set(),
    url: new Set(),
    resi: new Set(),
  };

  /* 1. Tanggal ISO (2026-12-25) & DD/MM/YYYY */
  for (const m of teks.matchAll(/\b(20\d{2})-(0?[1-9]|1[0-2])-(0?[1-9]|[12]\d|3[01])(?:\s+(\d{1,2}[:.]\d{2}))?\b/g)) {
    const iso = isoDariTanggal(+m[1], +m[2], +m[3]);
    const key = `${iso} ${m[4] || ''}`.trim();
    if (iso && !lihat.tanggal.has(key)) {
      lihat.tanggal.add(key);
      hasil.tanggal.push({ teks: m[0], iso, jam: (m[4] || '').replace('.', ':') });
    }
  }
  for (const m of teks.matchAll(/\b(0?[1-9]|[12]\d|3[01])\/(0?[1-9]|1[0-2])\/(20\d{2})\b/g)) {
    const iso = isoDariTanggal(+m[3], +m[2], +m[1]);
    if (iso && !lihat.tanggal.has(iso)) {
      lihat.tanggal.add(iso);
      hasil.tanggal.push({ teks: m[0], iso, jam: '' });
    }
  }
  /* Tanggal bahasa Indonesia/Inggris: "15 Des 2026" atau "15 Desember" + jam opsional */
  const reBln = /\b(\d{1,2})\s+(januari|january|jan|februari|february|feb|maret|march|mar|april|apr|mei|may|juni|june|jun|juli|july|jul|agustus|august|agu|agt|aug|september|sept|sep|oktober|october|okt|oct|november|nov|desember|december|des)(?:\s+(20\d{2}))?(?:[,\s]+(?:jam|pukul)?\s*(\d{1,2}[:.]\d{2}))?\b/gi;
  for (const m of teks.matchAll(reBln)) {
    const bln = BULAN_MAP[m[2].toLowerCase()];
    const thn = m[3] ? +m[3] : acuan.getFullYear();
    const iso = isoDariTanggal(thn, bln, +m[1]);
    const jam = (m[4] || '').replace('.', ':');
    const key = `${iso} ${jam}`.trim();
    if (iso && !lihat.tanggal.has(key)) {
      lihat.tanggal.add(key);
      hasil.tanggal.push({ teks: m[0].trim(), iso, jam });
    }
  }
  /* Kata relatif: besok / lusa */
  for (const [kata, tambahHari] of [['besok', 1], ['lusa', 2], ['tomorrow', 1]]) {
    const reRel = new RegExp(`\\b${kata}(?:\\s+(?:jam|pukul)?\\s*(\\d{1,2}[:.]\\d{2}))?\\b`, 'i');
    const m = reRel.exec(teks);
    if (m) {
      const dt = new Date(acuan.getTime() + tambahHari * 86400_000);
      const iso = isoDariTanggal(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
      const jam = (m[1] || '').replace('.', ':');
      const key = `${iso} ${jam}`.trim();
      if (iso && !lihat.tanggal.has(key)) {
        lihat.tanggal.add(key);
        hasil.tanggal.push({ teks: m[0].trim(), iso, jam });
      }
    }
  }

  /* 2. Nominal uang (Rp / IDR / rb / jt / $) */
  const reUang = /(?:(?:rp\.?|idr)\s*(\d[\d.,]*(?:\s*(?:ribu|juta|miliar|rb|jt|k))?)|(\d+(?:[.,]\d+)?\s*(?:ribu|juta|miliar|rb|jt))|\$\s*(\d[\d.,]*(?:\s*k)?))(?=\b|\s|$|[^a-zA-Z0-9])/gi;
  for (const m of teks.matchAll(reUang)) {
    const isUsd = m[3] !== undefined;
    const mentah = (m[1] || m[2] || m[3] || '').replace(/\s+/g, '').replace(/[.,]+$/, '');
    const nilai = parseAngkaPintar(mentah);
    if (!Number.isFinite(nilai) || nilai <= 0) continue;
    const unit = isUsd ? 'USD' : 'Rp';
    hasil.nominal.push({
      teks: m[0].trim(),
      nilai,
      unit,
      tampilan: formatHasilCalc(nilai, { unit, uang: true }),
    });
    if (!isUsd) hasil.totalNominalIdr += nilai;
  }

  /* 3. Email */
  for (const m of teks.matchAll(/\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g)) {
    const v = m[0].toLowerCase();
    if (!lihat.email.has(v)) {
      lihat.email.add(v);
      hasil.email.push({ teks: m[0], nilai: v });
    }
  }

  /* 4. Nomor telepon (ID 08xx / +62 / internasional 10-15 digit) */
  for (const m of teks.matchAll(/(?:\+62|62|0)[\s-]?8\d{1,3}[\s-]?\d{3,4}[\s-]?\d{3,5}\b|\+\d{1,3}[\s-]?\d{2,4}[\s-]?\d{3,4}[\s-]?\d{3,5}\b/g)) {
    const bersih = m[0].replace(/[\s-]+/g, '');
    if (bersih.length >= 10 && bersih.length <= 16 && !lihat.telepon.has(bersih)) {
      lihat.telepon.add(bersih);
      hasil.telepon.push({ teks: m[0].trim(), nilai: bersih });
    }
  }

  /* 5. URL https:// / http:// aman */
  for (const m of teks.matchAll(/\bhttps?:\/\/[^\s<>"')\]]+/gi)) {
    const bersih = m[0].replace(/[.,;:!?]+$/, '');
    const aman = tautanAman(bersih);
    if (aman && !lihat.url.has(aman)) {
      lihat.url.add(aman);
      let host = aman;
      try { host = new URL(aman).hostname.replace(/^www\./, ''); } catch {}
      hasil.url.push({ teks: host, nilai: aman });
    }
  }

  /* 6. Kode resi & nomor referensi (INV-..., ORD-..., SPXID..., JP..., JNE...) */
  for (const m of teks.matchAll(/\b(?:INV|ORD|REF|TRX|PO|SO|RESI)[-#][A-Z0-9-]{4,24}\b|\b(?:SPXID|JNAP|JNE|JNT|JX|JP|ID|TKP)[A-Z0-9]{7,18}\b/gi)) {
    const v = m[0].toUpperCase();
    if (!lihat.resi.has(v)) {
      lihat.resi.add(v);
      hasil.resi.push({ teks: m[0], nilai: v });
    }
  }

  hasil.jumlahTotal = hasil.tanggal.length + hasil.nominal.length + hasil.email.length +
    hasil.telepon.length + hasil.url.length + hasil.resi.length;
  return hasil;
}

async function salinTeks(teks) {
  try {
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(teks);
    toast(tr('Disalin: {teks}', { teks: teks.slice(0, 32) }));
  } catch {
    toast(tr('Gagal menyalin'));
  }
}

function sisipBlokKeAkhirCatatan(blk) {
  const d = docEl();
  if (!d) return false;
  snap();
  const w = document.createElement('div');
  w.innerHTML = blockToHtml(blk);
  if (w.firstElementChild) d.appendChild(w.firstElementChild);
  pastikanKolomAkhir(d);
  refresh();
  return true;
}

/** Buka panel Smart Entity Extractor untuk catatan yang sedang terbuka. */
export function bukaPanelEntitasCatatan(note = null) {
  const n = note || (state.notes || []).find(x => x.id === state.openId);
  if (!n) { toast(tr('Buka sebuah catatan terlebih dahulu')); return; }

  const ent = ekstrakEntitasCatatan(n);

  const seksi = (judul, ikon, isi) => `<div class="ent-sec">
    <div class="ent-sec-h">${ikon} ${esc(judul)}</div>
    <div class="ent-list">${isi}</div>
  </div>`;

  let body = '';
  const ic = id => `<svg class="ico-sm" aria-hidden="true"><use href="#${id}"/></svg>`;
  if (!ent.jumlahTotal) {
    body = `<div class="empty" style="padding:24px 12px">
      <h3>${esc(tr('Belum ada entitas terdeteksi'))}</h3>
      <p>${esc(tr('Tulis tanggal, nominal Rupiah, email, nomor telepon, URL, atau kode resi di catatan — aksi cepat akan muncul otomatis di sini.'))}</p>
    </div>`;
  } else {
    if (ent.tanggal.length) {
      body += seksi(tr('Tanggal & Jadwal ({n})', { n: ent.tanggal.length }), ic('i-cal'), ent.tanggal.map((t, i) => `
        <div class="ent-row">
          <div class="ent-val"><b>${esc(t.teks)}</b><small>${esc(t.iso)}${t.jam ? ` · ${esc(t.jam)}` : ''}</small></div>
          <button type="button" class="ent-btn ent-btn-pri" data-ent-tugas="${i}">+ ${esc(tr('Jadikan Tugas'))}</button>
        </div>`).join(''));
    }
    if (ent.nominal.length) {
      body += seksi(
        tr('Nominal Uang ({n})', { n: ent.nominal.length }) +
        (ent.totalNominalIdr > 0 ? ` · ${tr('Total')} ${formatHasilCalc(ent.totalNominalIdr, { unit: 'Rp', uang: true })}` : ''),
        ic('i-coin'),
        ent.nominal.map(u => `
          <div class="ent-row">
            <div class="ent-val"><b>${esc(u.tampilan)}</b><small>${esc(u.teks)}</small></div>
            <button type="button" class="ent-btn" data-ent-copy="${esc(u.tampilan)}">${esc(tr('Salin'))}</button>
          </div>`).join('') +
        (ent.nominal.length >= 2 ? `<button type="button" class="btn btn-pri ent-calc-all" data-ent-ke-calc>∑ ${esc(tr('Jumlahkan semua di blok /calc'))}</button>` : '')
      );
    }
    if (ent.email.length) {
      body += seksi(tr('Email ({n})', { n: ent.email.length }), ic('i-mail'), ent.email.map(e => `
        <div class="ent-row">
          <div class="ent-val"><b>${esc(e.nilai)}</b></div>
          <div class="ent-acts">
            <a class="ent-btn" href="mailto:${esc(e.nilai)}">${esc(tr('Kirim'))}</a>
            <button type="button" class="ent-btn" data-ent-copy="${esc(e.nilai)}">${esc(tr('Salin'))}</button>
          </div>
        </div>`).join(''));
    }
    if (ent.telepon.length) {
      body += seksi(tr('Telepon ({n})', { n: ent.telepon.length }), ic('i-phone'), ent.telepon.map(p => `
        <div class="ent-row">
          <div class="ent-val"><b>${esc(p.teks)}</b></div>
          <div class="ent-acts">
            <a class="ent-btn" href="tel:${esc(p.nilai)}">${esc(tr('Hubungi'))}</a>
            <button type="button" class="ent-btn" data-ent-copy="${esc(p.nilai)}">${esc(tr('Salin'))}</button>
          </div>
        </div>`).join(''));
    }
    if (ent.url.length) {
      body += seksi(tr('Tautan ({n})', { n: ent.url.length }), ic('i-link'), ent.url.map(u => `
        <div class="ent-row">
          <div class="ent-val"><b>${esc(u.teks)}</b><small>${esc(u.nilai.slice(0, 48))}</small></div>
          <div class="ent-acts">
            <a class="ent-btn" href="${esc(u.nilai)}" target="_blank" rel="noopener noreferrer">${esc(tr('Buka'))}</a>
            <button type="button" class="ent-btn" data-ent-copy="${esc(u.nilai)}">${esc(tr('Salin'))}</button>
          </div>
        </div>`).join(''));
    }
    if (ent.resi.length) {
      body += seksi(tr('Kode Resi & Referensi ({n})', { n: ent.resi.length }), ic('i-package'), ent.resi.map(r => `
        <div class="ent-row">
          <div class="ent-val"><b>${esc(r.nilai)}</b></div>
          <button type="button" class="ent-btn" data-ent-copy="${esc(r.nilai)}">${esc(tr('Salin'))}</button>
        </div>`).join(''));
    }
  }

  const html = `<div class="ent-wrap">
    <div class="qc-hd">
      <div class="qc-t">${ic('i-sparkle')} ${esc(tr('Entitas Cerdas'))}</div>
      <span class="rag-badge">${esc(tr('{n} terdeteksi', { n: ent.jumlahTotal }))}</span>
    </div>
    ${body}
  </div>`;

  openPop(html, null);
  const sh = pop()?.querySelector('.ent-wrap');
  if (!sh) return;

  sh.addEventListener('click', e => {
    const cp = e.target.closest?.('[data-ent-copy]');
    if (cp) { salinTeks(cp.dataset.entCopy || ''); return; }

    const tg = e.target.closest?.('[data-ent-tugas]');
    if (tg) {
      const item = ent.tanggal[Number(tg.dataset.entTugas)];
      if (!item) return;
      const teks = `${n.title || tr('Pengingat')} @${item.iso}${item.jam ? ' ' + item.jam : ''}`;
      if (sisipBlokKeAkhirCatatan(makeBlock({ type: 'todo', content: esc(teks), meta: { checked: false } }))) {
        closeAll();
        toast(tr('Tugas bertenggat ditambahkan ke catatan'));
      }
      return;
    }

    if (e.target.closest?.('[data-ent-ke-calc]')) {
      const baris = ent.nominal
        .filter(u => u.unit === 'Rp')
        .map((u, idx) => `item${idx + 1} = ${u.nilai}`);
      if (!baris.length) { toast(tr('Tidak ada nominal Rupiah untuk dijumlahkan')); return; }
      baris.push('total');
      if (sisipBlokKeAkhirCatatan(makeBlock({ type: 'calc', content: '', meta: { teks: baris.join('\n') } }))) {
        closeAll();
        toast(tr('Kalkulator ringkasan nominal ditambahkan'));
      }
    }
  });
}
