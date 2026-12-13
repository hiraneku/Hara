/* C3.31 · Mesin Pemindai Dokumen Multi-Halaman & Struk Otomatis (100% Offline):
   - Kumpulkan 1–10 halaman foto dari kamera atau galeri.
   - Pra-olah dokumen pro (Auto-Deskew + Anti-Bayangan Integral Image via praolah-pro.js).
   - Generator PDF Multi-Halaman offline murni (`buatPdfMultiHalaman`, valid %PDF-1.4 /DCTDecode).
   - Ekstraktor Struk Otomatis (`ekstrakStrukOtomatis`) + OCR ke catatan dengan tabel biaya! */

import { state, save } from '../core/store.js?v=20261213140851';
import { esc } from '../core/dom.js?v=20261213140851';
import { toast } from '../core/toast.js?v=20261213140851';
import { t as tr } from '../core/i18n.js?v=20261213140851';
import { praolahKanvasOcrPro, rapikanHasilOcrPro } from './ocr/praolah-pro.js?v=20261213140851';
import { makeNote, makeBlock, touch } from './note-model.js?v=20261213140851';
import { openNote } from './model.js?v=20261213140851';
import { unduh } from './data-io.js?v=20261213140851';
import { openPop, closeAll } from './menus/pop.js?v=20261213140851';

const enc = new TextEncoder();

/**
 * Bangun dokumen PDF 1.4 multi-halaman valid 100% offline dari daftar gambar JPEG.
 * Setiap halaman: { jpegBytes: Uint8Array, width: number, height: number }.
 */
export function buatPdfMultiHalaman(halamanList) {
  const pages = (Array.isArray(halamanList) ? halamanList : [])
    .filter(p => p && p.jpegBytes instanceof Uint8Array && p.jpegBytes.length > 0 && p.width > 0 && p.height > 0);
  if (!pages.length) return new Uint8Array(0);

  const chunks = [];
  const offsets = [0];
  let bytePos = 0;

  const tulis = data => {
    const bytes = typeof data === 'string' ? enc.encode(data) : data;
    chunks.push(bytes);
    bytePos += bytes.length;
  };

  tulis('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  /* Objek 1: Catalog, Objek 2: Pages. Tiap halaman memakai 3 objek: Page, Content, Image. */
  const pageIds = pages.map((_, i) => 3 + i * 3);

  const mulaiObj = id => { offsets[id] = bytePos; tulis(`${id} 0 obj\n`); };
  const tutupObj = () => tulis('\nendobj\n');

  mulaiObj(1);
  tulis('<< /Type /Catalog /Pages 2 0 R >>');
  tutupObj();

  mulaiObj(2);
  tulis(`<< /Type /Pages /Count ${pages.length} /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] >>`);
  tutupObj();

  pages.forEach((p, idx) => {
    const pageId = 3 + idx * 3;
    const contentId = pageId + 1;
    const imgId = pageId + 2;
    /* Ukuran halaman A4 (595 x 842 pt) disesuaikan dengan rasio gambar */
    const maxW = 595, maxH = 842;
    const scale = Math.min(maxW / p.width, maxH / p.height);
    const pw = Math.round(p.width * scale * 100) / 100;
    const ph = Math.round(p.height * scale * 100) / 100;

    mulaiObj(pageId);
    tulis(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>`);
    tutupObj();

    const streamCmd = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
    mulaiObj(contentId);
    tulis(`<< /Length ${streamCmd.length} >>\nstream\n${streamCmd}\nendstream`);
    tutupObj();

    mulaiObj(imgId);
    tulis(`<< /Type /XObject /Subtype /Image /Width ${Math.round(p.width)} /Height ${Math.round(p.height)} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpegBytes.length} >>\nstream\n`);
    tulis(p.jpegBytes);
    tulis('\nendstream');
    tutupObj();
  });

  const xrefPos = bytePos;
  const totalObj = 2 + pages.length * 3;
  tulis(`xref\n0 ${totalObj + 1}\n0000000000 65535 f \n`);
  for (let id = 1; id <= totalObj; id++) {
    tulis(`${String(offsets[id] || 0).padStart(10, '0')} 00000 n \n`);
  }
  tulis(`trailer\n<< /Size ${totalObj + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

  const out = new Uint8Array(bytePos);
  let pos = 0;
  for (const c of chunks) { out.set(c, pos); pos += c.length; }
  return out;
}

/** Ekstrak struktur struk belanja (toko, tanggal, item+harga, & total) dari teks OCR mentah. */
export function ekstrakStrukOtomatis(teksMentah) {
  const baris = String(teksMentah || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
  if (!baris.length) return { toko: '', tanggal: '', items: [], total: 0 };

  const toko = baris.find(l => !/^(\d|rp|total|tgl|date|kasir|struk)/i.test(l) && l.length >= 3) || baris[0];
  let tanggal = '';
  let total = 0;
  const items = [];

  const parseNom = s => {
    const bersih = String(s || '').replace(/[^\d.,]/g, '').replace(/\./g, '').replace(',', '.');
    const v = parseFloat(bersih);
    return Number.isFinite(v) ? Math.round(v) : 0;
  };

  for (const l of baris) {
    if (!tanggal) {
      const mt = /(\d{4}-\d{2}-\d{2}|\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/.exec(l);
      if (mt) tanggal = mt[1];
    }
    const mTot = /\b(grand\s*total|total\s*bayar|total|jumlah)\b[\s:.\-]*(?:rp\.?\s*)?([\d.,]{3,})/i.exec(l);
    if (mTot) {
      const v = parseNom(mTot[2]);
      if (v > total) total = v;
      continue;
    }
    if (/\b(tunai|cash|kembalian|kembali|change|ppn|tax|subtotal|diskon)\b/i.test(l)) continue;
    const mItem = /^(.{2,42}?)\s+(?:rp\.?\s*)?([\d]{1,3}(?:[.,]\d{3})+|\d{4,})$/i.exec(l);
    if (mItem) {
      const nama = mItem[1].replace(/[-:.]+$/, '').trim();
      const harga = parseNom(mItem[2]);
      if (nama && harga > 0 && nama.toLowerCase() !== toko.toLowerCase()) {
        items.push({ nama, harga });
      }
    }
  }
  if (!total && items.length) total = items.reduce((a, b) => a + b.harga, 0);
  return { toko, tanggal, items, total };
}

function dataUrlKeBytes(dataUrl) {
  const b64 = String(dataUrl || '').split(',')[1] || '';
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr;
}

async function prosesBerkasHalaman(file, pindaiBersih = true) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = url;
    });
    const maxSisi = 1600;
    const scale = Math.min(1, maxSisi / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    cv.getContext('2d').drawImage(img, 0, 0, w, h);
    const akhir = pindaiBersih ? praolahKanvasOcrPro(cv) : cv;
    const dataUrl = akhir.toDataURL('image/jpeg', 0.86);
    return {
      nama: file.name || 'halaman.jpg',
      width: akhir.width,
      height: akhir.height,
      dataUrl,
      jpegBytes: dataUrlKeBytes(dataUrl),
      kanvas: akhir,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function bukaPemindaiDokumen() {
  let halaman = [];
  let modeBersih = true;
  let teksOcr = '';
  let sedangOcr = false;

  const render = () => {
    const struk = teksOcr ? ekstrakStrukOtomatis(teksOcr) : null;
    const grid = halaman.map((p, i) => `<div class="sc-pg">
      <img src="${p.dataUrl}" alt="${esc(p.nama)}">
      <div class="sc-pg-bar">
        <span>#${i + 1}</span>
        <button type="button" class="hb-del" data-sc-del="${i}" aria-label="${esc(tr('Hapus'))}">×</button>
      </div>
    </div>`).join('');

    openPop(`<div class="rn-modal-box" style="max-width:600px;max-height:85vh;overflow:auto">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <h3 class="rn-modal-title" style="margin:0"><svg class="ico-sm" aria-hidden="true"><use href="#i-receipt"/></svg> ${esc(tr('Pemindai Dokumen & Struk'))}</h3>
        <button type="button" class="iconbtn" data-pop-close style="width:28px;height:28px"><svg class="ico"><use href="#i-x"/></svg></button>
      </div>
      <div class="sc-ctrl">
        <label class="btn btn-pri" style="height:34px;font-size:12px;cursor:pointer">
          <svg class="ico-sm" aria-hidden="true"><use href="#i-camera"/></svg> ${esc(tr('Tambah Halaman (1–10)'))}
          <input type="file" id="sc-file" accept="image/*" multiple capture="environment" hidden>
        </label>
        <button type="button" class="chart-tab${modeBersih ? ' on' : ''}" id="sc-mode"><svg class="ico-sm" aria-hidden="true"><use href="#i-sparkle"/></svg> ${esc(modeBersih ? tr('Pindai Bersih Pro') : tr('Warna Asli'))}</button>
        ${halaman.length ? `<button type="button" class="btn btn-sec" id="sc-pdf" style="height:34px;font-size:12px"><svg class="ico-sm" aria-hidden="true"><use href="#i-dl"/></svg> ${esc(tr('Unduh PDF ({n} hal)', { n: halaman.length }))}</button>` : ''}
        ${halaman.length ? `<button type="button" class="btn btn-sec" id="sc-ocr" style="height:34px;font-size:12px"${sedangOcr ? ' disabled' : ''}><svg class="ico-sm" aria-hidden="true"><use href="#i-search"/></svg> ${esc(sedangOcr ? tr('Memindai…') : tr('OCR & Baca Struk'))}</button>` : ''}
      </div>

      ${halaman.length
        ? `<div class="sc-grid">${grid}</div>`
        : `<p class="qry-empty">${esc(tr('Ambil foto dokumen atau struk belanja (hingga 10 halaman). Hara meluruskan & membersihkan bayangan otomatis secara offline.'))}</p>`}

      ${teksOcr ? `<div class="sc-ocr-box">
        <div class="tt-sub">${esc(tr('Hasil OCR & Ekstraksi Struk'))}</div>
        ${struk && struk.items.length ? `<div class="rl-nums">
          <span class="rl-chip"><svg class="ico-sm" aria-hidden="true"><use href="#i-store"/></svg> <b>${esc(struk.toko)}</b></span>
          ${struk.tanggal ? `<span class="rl-chip"><svg class="ico-sm" aria-hidden="true"><use href="#i-cal"/></svg> ${esc(struk.tanggal)}</span>` : ''}
          <span class="rl-chip"><svg class="ico-sm" aria-hidden="true"><use href="#i-coin"/></svg> Total: <b>Rp ${struk.total.toLocaleString('id-ID')}</b> (${struk.items.length} item)</span>
        </div>` : ''}
        <textarea class="in rc-ta" id="sc-teks" rows="5">${esc(teksOcr)}</textarea>
      </div>` : ''}

      ${halaman.length ? `<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px">
        <button type="button" class="btn btn-pri" id="sc-save">${esc(tr('Simpan jadi Catatan'))}</button>
      </div>` : ''}
    </div>`);

    const pop = document.getElementById('pop');
    if (!pop) return;
    pop.onchange = async e => {
      if (e.target.id === 'sc-file' && e.target.files?.length) {
        const sisa = Math.max(0, 10 - halaman.length);
        const list = Array.from(e.target.files).slice(0, sisa);
        for (const f of list) {
          try { halaman.push(await prosesBerkasHalaman(f, modeBersih)); } catch {}
        }
        render();
      }
    };
    pop.onclick = async e => {
      if (e.target.closest('#sc-mode')) { modeBersih = !modeBersih; render(); return; }
      const del = e.target.closest('[data-sc-del]');
      if (del) { halaman.splice(Number(del.dataset.scDel), 1); render(); return; }
      if (e.target.closest('#sc-pdf') && halaman.length) {
        const bytes = buatPdfMultiHalaman(halaman);
        const blob = new Blob([bytes], { type: 'application/pdf' });
        unduh(blob, `pindaian-hara-${Date.now()}.pdf`, 'application/pdf');
        toast(tr('PDF multi-halaman berhasil dibuat'));
        return;
      }
      if (e.target.closest('#sc-ocr') && halaman.length && !sedangOcr) {
        sedangOcr = true;
        render();
        try {
          const { jalankanOcrKanvas } = await import('./ocr/mesin.js?v=20261213140851');
          const hasil = [];
          for (const p of halaman) {
            const t = await jalankanOcrKanvas(p.kanvas);
            if (t) hasil.push(rapikanHasilOcrPro(t));
          }
          teksOcr = hasil.join('\n\n');
          toast(teksOcr ? tr('OCR selesai') : tr('Teks tidak terbaca — kamu bisa mengetik manual'));
        } catch {
          toast(tr('Mesin OCR offline belum tersedia di perangkat ini'));
        } finally {
          sedangOcr = false;
          render();
        }
        return;
      }
      if (e.target.closest('#sc-save') && halaman.length) {
        const teksAkhir = document.getElementById('sc-teks')?.value || teksOcr;
        const struk = teksAkhir ? ekstrakStrukOtomatis(teksAkhir) : null;
        const blocks = [];
        for (const p of halaman) {
          blocks.push(makeBlock({ type: 'image', content: '', meta: { src: p.dataUrl, alt: p.nama } }));
        }
        if (struk && struk.items.length) {
          const rows = [['Item', 'Harga'], ...struk.items.map(it => [it.nama, String(it.harga)])];
          blocks.push(makeBlock({ type: 'table', content: '', meta: { rows } }));
        }
        if (teksAkhir.trim()) {
          blocks.push(makeBlock({ type: 'paragraph', content: esc(teksAkhir).replace(/\n/g, '<br>') }));
        }
        const baru = makeNote({
          title: struk?.toko ? `${tr('Pindaian')}: ${struk.toko}` : `${tr('Pindaian Dokumen')} (${halaman.length} hal)`,
          tags: [struk?.items?.length ? 'keuangan/struk' : 'dokumen/pindaian'],
          blocks,
        });
        state.seq++;
        state.notes.unshift(baru);
        state.openId = baru.id;
        touch(baru);
        save();
        closeAll();
        openNote(baru.id);
        toast(tr('Dokumen pindaian disimpan sebagai catatan'));
      }
    };
  };

  render();
}
