/* C3.1 · Mesin RAG Lokal "Tanya Vault / Chat dengan Catatan" (100% Offline + Auto-Download ONNX):
   - Memindai semua catatan terbuka (!deletedAt && terlihat(n)) pada tingkat BLOK (data-bid).
   - Menggabungkan vektor semantik lokal (ai-semantik.js, 0 MB instan) + pencocokan token/frasa
     + deteksi niat (nominal/uang, waktu/kapan, tugas/todo) untuk mensintesis jawaban ringkas.
   - Setiap jawaban disertai kartu sitasi bernomor [1][2][3] yang langsung melompat ke catatan
     & blok sumber (openNote + lompatKe).
   - Secara otomatis menghangatkan/mengunduh model ONNX `semantic-minilm` di latar belakang
     tanpa konfirmasi agar mesin AI semantik selalu siap pakai. */

import { state } from '../core/store.js?v=20261215014313';
import { esc } from '../core/dom.js?v=20261215014313';
import { t as tr } from '../core/i18n.js?v=20261215014313';
import { terlihat } from './kunci.js?v=20261215014313';
import { plainText } from './note-model.js?v=20261215014313';
import { vektorSemantikLokal, similaritasKosinus, ekstrakToken } from './ai-semantik.js?v=20261215014313';
import { parseAngkaPintar, formatHasilCalc } from './editor/blok-calc.js?v=20261215014313';
import { openPop, closeAll, pop } from './menus/pop.js?v=20261215014313';

const stripTags = s => String(s || '')
  .replace(/<br\s*\/?>/gi, ' ')
  .replace(/<[^>]*>/g, ' ')
  .replace(/&nbsp;/gi, ' ')
  .replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/\s+/g, ' ')
  .trim();

function teksDariBlok(b) {
  if (!b) return '';
  if (b.type === 'toggle') return [b.meta?.summary, stripTags(b.content)].filter(Boolean).join(' — ');
  if (b.type === 'table' && Array.isArray(b.meta?.rows)) {
    return b.meta.rows.map(r => r.join(' · ')).join(' | ');
  }
  if (b.type === 'calc') return String(b.meta?.teks || '');
  if (b.type === 'chart') return [b.meta?.judul, b.meta?.data].filter(Boolean).join(' — ');
  if (b.type === 'diagram') return String(b.meta?.kode || '');
  if (b.type === 'columns' && Array.isArray(b.meta?.kolom)) return b.meta.kolom.map(stripTags).filter(Boolean).join(' · ');
  if (b.type === 'bookmark') return [b.meta?.title, b.meta?.desc, b.meta?.kutipan].filter(Boolean).join(' — ');
  if (b.type === 'image') return String(b.meta?.ocr || b.meta?.alt || '');
  if (b.type === 'audio') {
    const trk = Array.isArray(b.meta?.transcript) ? b.meta.transcript.map(x => x?.teks || '').join(' ') : '';
    return [b.meta?.title, trk].filter(Boolean).join(' — ');
  }
  return stripTags(b.content);
}

/** Ekstrak semua nominal uang/Rupiah dari sebuah teks. */
export function ekstrakNominalUang(teks) {
  const s = String(teks || '');
  const hasil = [];
  const re = /(?:(?:rp\.?|idr)\s*([\d.,]+(?:\s*(?:ribu|juta|miliar|rb|jt|k))?)|(\d+(?:[.,]\d+)?\s*(?:ribu|juta|miliar|rb|jt)))(?=\b|\s|$|[^a-zA-Z0-9])/gi;
  let m;
  while ((m = re.exec(s)) !== null) {
    const mentah = (m[1] || m[2] || '').replace(/\s+/g, '').replace(/[.,]+$/, '');
    const v = parseAngkaPintar(mentah);
    if (Number.isFinite(v) && v > 0) hasil.push(v);
  }
  return hasil;
}

/** Deteksi jenis niat pertanyaan pengguna. */
export function deteksiNiatTanya(q) {
  const s = String(q || '').toLowerCase();
  if (/\b(berapa|total|jumlah|biaya|pengeluaran|budget|anggaran|harga|ongkos|spend|cost|how much|totalnya)\b/.test(s)) {
    return 'nominal';
  }
  if (/\b(kapan|terakhir|tanggal|jadwal|deadline|tenggat|when|last time)\b/.test(s)) {
    return 'waktu';
  }
  if (/\b(tugas|todo|to-do|belum selesai|pending|action item|checklist|task)\b/.test(s)) {
    return 'tugas';
  }
  return 'umum';
}

/**
 * Mesin RAG Lokal murni (sinkron, 0 MB, deterministik, 100% dapat diuji di Node):
 * Mengembalikan { jawaban, niat, totalNominal, sitasi: [{ nomor, noteId, judul, bid, cuplikan, skor, updatedAt, tipeBlok }] }
 */
export function tanyaVault(pertanyaan, notes, opsi = {}) {
  const q = String(pertanyaan || '').trim();
  const limit = Math.max(1, Math.min(10, opsi.limit || 5));
  if (!q) {
    return { jawaban: '', niat: 'umum', totalNominal: null, sitasi: [] };
  }

  const niat = deteksiNiatTanya(q);
  const vQ = vektorSemantikLokal(q).vec;
  const tokQ = ekstrakToken(q).filter(t => t.length >= 2);
  const frasaLow = q.toLowerCase();

  const kandidat = [];
  for (const n of (Array.isArray(notes) ? notes : [])) {
    if (!n || n.deletedAt) continue;
    if (opsi.cekTerlihat !== false && !terlihat(n)) continue;
    const judul = String(n.title || tr('Tanpa judul'));
    const judulLow = judul.toLowerCase();
    const tagsStr = Array.isArray(n.tags) ? n.tags.join(' ') : '';
    const blokList = Array.isArray(n.blocks) && n.blocks.length
      ? n.blocks
      : [{ id: '', type: 'paragraph', content: plainText(n) }];

    for (const b of blokList) {
      const teks = teksDariBlok(b);
      if (!teks || teks.length < 2) continue;
      const gabung = `${judul} ${tagsStr} ${teks}`;
      const gabungLow = gabung.toLowerCase();

      /* 1. Skor semantik kosinus */
      const sim = similaritasKosinus(vQ, vektorSemantikLokal(gabung).vec);
      /* 2. Skor kecocokan token leksikal */
      let cocokTok = 0;
      for (const tk of tokQ) {
        if (gabungLow.includes(tk)) cocokTok++;
      }
      const rasioTok = tokQ.length ? cocokTok / tokQ.length : 0;
      /* 3. Bonus judul / frasa persis / niat khusus */
      let bonus = 0;
      if (judulLow.includes(frasaLow) || teks.toLowerCase().includes(frasaLow)) bonus += 0.28;
      if (niat === 'nominal' && ekstrakNominalUang(teks).length > 0) bonus += 0.22;
      if (niat === 'tugas' && b.type === 'todo' && !b.meta?.checked) bonus += 0.35;
      if (niat === 'waktu' && (/\b20\d{2}\b|\b\d{1,2}\s+(jan|feb|mar|apr|mei|jun|jul|agu|sep|okt|nov|des)/i.test(teks))) bonus += 0.18;

      const skor = sim * 0.52 + rasioTok * 0.42 + bonus;
      if (skor >= 0.18 || (niat === 'tugas' && b.type === 'todo' && !b.meta?.checked && (cocokTok > 0 || tokQ.length <= 2))) {
        kandidat.push({
          noteId: n.id,
          judul,
          bid: b.id || '',
          tipeBlok: b.type || 'paragraph',
          checked: !!b.meta?.checked,
          cuplikan: teks.length > 220 ? teks.slice(0, 217) + '…' : teks,
          teksPenuh: teks,
          skor: Math.round(skor * 1000) / 1000,
          updatedAt: n.updatedAt || n.createdAt || 0,
        });
      }
    }
  }

  /* Urutkan: untuk pertanyaan "kapan/terakhir", beri bobot pada catatan terbaru bila skor dekat */
  kandidat.sort((a, b) => {
    if (niat === 'waktu' && Math.abs(b.skor - a.skor) < 0.08) return b.updatedAt - a.updatedAt;
    return b.skor - a.skor || b.updatedAt - a.updatedAt;
  });

  /* Deduplikasi blok terlalu mirip dalam catatan yang sama (maks 2 blok per catatan) */
  const hitungPerNote = new Map();
  const terpilih = [];
  for (const k of kandidat) {
    const c = hitungPerNote.get(k.noteId) || 0;
    if (c >= 2) continue;
    hitungPerNote.set(k.noteId, c + 1);
    terpilih.push({ ...k, nomor: terpilih.length + 1 });
    if (terpilih.length >= limit) break;
  }

  if (!terpilih.length) {
    return {
      jawaban: tr('Belum ditemukan catatan yang cocok untuk pertanyaan ini. Coba kata kunci yang lebih singkat.'),
      niat,
      totalNominal: null,
      sitasi: [],
    };
  }

  /* Sintesis jawaban ekstraktif berdasarkan niat */
  let totalNominal = null;
  let jawaban = '';

  if (niat === 'nominal') {
    const semuaNominal = [];
    for (const s of terpilih) {
      const nums = ekstrakNominalUang(s.teksPenuh);
      if (nums.length) semuaNominal.push(...nums);
    }
    if (semuaNominal.length) {
      totalNominal = semuaNominal.reduce((a, b) => a + b, 0);
      jawaban = tr('Ditemukan {c} angka terkait dengan estimasi total {total} dari {n} bagian catatan [1].', {
        c: semuaNominal.length,
        total: formatHasilCalc(totalNominal, { unit: 'Rp', uang: true }),
        n: terpilih.length,
      });
    }
  }

  if (!jawaban && niat === 'tugas') {
    const terbuka = terpilih.filter(s => s.tipeBlok === 'todo' && !s.checked);
    if (terbuka.length) {
      jawaban = tr('Ada {n} tugas terbuka yang cocok: {daftar}', {
        n: terbuka.length,
        daftar: terbuka.slice(0, 3).map(s => `${s.cuplikan} [${s.nomor}]`).join(' · '),
      });
    }
  }

  if (!jawaban && niat === 'waktu') {
    const top = terpilih[0];
    const tgl = top.updatedAt
      ? new Date(top.updatedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
      : '';
    jawaban = tr('Catatan paling relevan terakhir diperbarui {tgl} di "{judul}" [1]: {isi}', {
      tgl: tgl || '-',
      judul: top.judul,
      isi: top.cuplikan.slice(0, 140),
    });
  }

  if (!jawaban) {
    const ringkas = terpilih.slice(0, 2).map(s => `${s.cuplikan.slice(0, 120)} [${s.nomor}]`).join(' ');
    jawaban = tr('Berdasarkan {n} catatan di vault Anda: {ringkas}', { n: terpilih.length, ringkas });
  }

  return { jawaban, niat, totalNominal, sitasi: terpilih };
}

/* Auto-hangatkan model AI semantik ONNX tanpa konfirmasi saat Tanya Vault dibuka */
let sudahAutoHangat = false;
function hangatModelSemantikOtomatis(elBadge) {
  if (sudahAutoHangat || typeof window === 'undefined') return;
  sudahAutoHangat = true;
  import('../foto/ai-manajer.js?v=20261215014313').then(async ({ pastikanModelSiap, ambilBerkasModel }) => {
    const sudah = await ambilBerkasModel('semantic-minilm').catch(() => null);
    if (sudah && elBadge) {
      elBadge.textContent = tr('Mesin AI Semantik ONNX · Siap Offline');
      return;
    }
    if (elBadge) elBadge.textContent = tr('Mengaktifkan mesin AI semantik…');
    await pastikanModelSiap('semantic-minilm', p => {
      if (elBadge && typeof p?.persen === 'number') {
        elBadge.textContent = tr('Mengunduh mesin semantik ({n}%)…', { n: Math.round(p.persen) });
      }
    }).then(() => {
      if (elBadge) elBadge.textContent = tr('Mesin AI Semantik ONNX · Siap Offline');
    }).catch(() => {
      if (elBadge) elBadge.textContent = tr('Mesin Semantik Lokal · Siap Offline');
    });
  }).catch(() => {});
}

const CONTOH_TANYA = [
  'Berapa total pengeluaran bulan ini?',
  'Tugas apa yang belum selesai?',
  'Kapan terakhir catatan rapat diperbarui?',
];

/** Buka panel bottom-sheet interaktif "Tanya Vault AI". */
export function bukaTanyaVault(pertanyaanAwal = '') {
  const html = `<div class="rag-wrap">
    <div class="rag-top">
      <div class="rag-title">✦ ${esc(tr('Tanya Vault Catatan'))}</div>
      <span class="rag-badge" data-rag-badge>${esc(tr('Mesin Semantik Lokal · Siap Offline'))}</span>
    </div>
    <form class="rag-form" data-rag-form>
      <input type="search" class="rag-in" data-rag-in value="${esc(pertanyaanAwal)}"
        placeholder="${esc(tr('Tanyakan apa saja dari catatan Anda…'))}" autocomplete="off">
      <button type="submit" class="btn btn-pri rag-go">${esc(tr('Tanya'))}</button>
    </form>
    <div class="rag-chips" data-rag-chips>${CONTOH_TANYA.map(c =>
      `<button type="button" class="rag-chip" data-rag-ex="${esc(c)}">${esc(tr(c))}</button>`
    ).join('')}</div>
    <div class="rag-out" data-rag-out>
      <div class="rag-hint">${esc(tr('Jawaban dirangkum 100% di perangkat lengkap dengan sitasi blok yang bisa diklik.'))}</div>
    </div>
  </div>`;

  openPop(html, null);
  const sh = pop()?.querySelector('.rag-wrap');
  if (!sh) return;
  const input = sh.querySelector('[data-rag-in]');
  const out = sh.querySelector('[data-rag-out]');
  const badge = sh.querySelector('[data-rag-badge]');

  hangatModelSemantikOtomatis(badge);

  const jalankan = q => {
    const teks = String(q || '').trim();
    if (!teks) return;
    const res = tanyaVault(teks, state.notes || []);
    out.innerHTML = `<div class="rag-ans">
      <div class="rag-ans-h">${esc(tr('Ringkasan Jawaban'))}</div>
      <p class="rag-ans-p">${esc(res.jawaban)}</p>
    </div>
    ${res.sitasi.length ? `<div class="rag-cit-h">${esc(tr('Sumber Sitasi ({n})', { n: res.sitasi.length }))}</div>
    <div class="rag-cits">${res.sitasi.map(s => `<button type="button" class="rag-cit" data-rag-go="${esc(s.noteId)}" data-rag-bid="${esc(s.bid)}">
      <span class="rag-num">[${s.nomor}]</span>
      <span class="rag-cit-b">
        <span class="rag-cit-t">${esc(s.judul)}</span>
        <span class="rag-cit-s">${esc(s.cuplikan)}</span>
      </span>
      <span class="rag-pct">${Math.min(99, Math.round(s.skor * 100))}%</span>
    </button>`).join('')}</div>` : ''}`;
  };

  sh.querySelector('[data-rag-form]')?.addEventListener('submit', e => {
    e.preventDefault();
    jalankan(input?.value || '');
  });
  sh.addEventListener('click', e => {
    const ex = e.target.closest?.('[data-rag-ex]');
    if (ex && input) {
      input.value = ex.dataset.ragEx || '';
      jalankan(input.value);
      return;
    }
    const go = e.target.closest?.('[data-rag-go]');
    if (go) {
      const noteId = go.dataset.ragGo;
      const bid = go.dataset.ragBid || '';
      closeAll();
      import('./model.js?v=20261215014313').then(({ openNote }) => {
        openNote(noteId);
        if (bid) {
          setTimeout(() => {
            import('./lompat-tautan.js?v=20261215014313').then(({ lompatKe }) => lompatKe(noteId, bid)).catch(() => {});
          }, 90);
        }
      });
    }
  });

  if (pertanyaanAwal) jalankan(pertanyaanAwal);
  else setTimeout(() => input?.focus(), 60);
}
