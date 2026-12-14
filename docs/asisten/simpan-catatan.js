/* Simpan Balasan AI -> Catatan Hara (Fase 6.10):
   - Mengonversi teks Markdown balasan AI menjadi blok asli Catatan Hara
     (heading, bullet, ordered-list, todo, quote, code, divider, paragraph).
   - 1-ketuk simpan ke Catatan Baru atau tempel ke catatan yang sedang dibahas / dipilih.
   - 100% aman anti-XSS dan menghormati privasi catatan terkunci & Sampah. */

import { esc } from '../core/dom.js?v=20261214152934';
import { t as tr } from '../core/i18n.js?v=20261214152934';
import { state, save } from '../core/store.js?v=20261214152934';
import { findNote } from '../notes/model.js?v=20261214152934';
import { makeBlock, makeNote } from '../notes/note-model.js?v=20261214152934';
import { catatanTerlihat } from './rag-lokal.js?v=20261214152934';

/* Format inline teks aman untuk konten blok editor Hara (escape HTML dahulu). */
function inlineKeHtmlBlok(teks = '') {
  let s = esc(String(teks || '').trim());
  s = s.replace(/`([^`\n]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*\n]+?)\*\*/g, '<b>$1</b>');
  s = s.replace(/(^|[\s(])\*([^*\n]+?)\*(?=[\s.,!?;:)\]]|$)/g, '$1<i>$2</i>');
  return s;
}

/* Konversi teks Markdown balasan AI menjadi array block asli `note-model.js`. */
export function markdownKeBlokCatatan(teks = '') {
  const s = String(teks || '').trim();
  if (!s) return [];

  const blocks = [];
  const reCode = /```([a-zA-Z0-9_+#.-]*)\r?\n?([\s\S]*?)(?:```|$)/g;
  const bagian = [];
  let last = 0;
  let m;

  while ((m = reCode.exec(s)) !== null) {
    if (m.index > last) bagian.push({ jenis: 'teks', isi: s.slice(last, m.index) });
    bagian.push({ jenis: 'kode', lang: (m[1] || '').trim().toLowerCase(), isi: m[2].replace(/\r?\n$/, '') });
    last = reCode.lastIndex;
  }
  if (last < s.length) bagian.push({ jenis: 'teks', isi: s.slice(last) });

  for (const b of bagian) {
    if (b.jenis === 'kode') {
      blocks.push(makeBlock({
        type: 'code',
        content: esc(b.isi),
        meta: b.lang ? { lang: b.lang } : {},
      }));
      continue;
    }

    const lines = b.isi.split(/\r?\n/);
    for (const rawLine of lines) {
      const trim = rawLine.trim();
      if (!trim) continue;

      if (/^(?:---|\*\*\*|___)\s*$/.test(trim)) {
        blocks.push(makeBlock({ type: 'divider', content: '' }));
        continue;
      }

      const hm = rawLine.match(/^\s*(#{1,3})\s+(.+)$/);
      if (hm) {
        blocks.push(makeBlock({
          type: 'heading',
          content: inlineKeHtmlBlok(hm[2]),
          meta: { level: Math.min(3, hm[1].length) },
        }));
        continue;
      }

      const todoM = rawLine.match(/^\s*[-*•]\s+\[([ xX])\]\s+(.+)$/);
      if (todoM) {
        blocks.push(makeBlock({
          type: 'todo',
          content: inlineKeHtmlBlok(todoM[2]),
          meta: { checked: todoM[1].toLowerCase() === 'x' },
        }));
        continue;
      }

      if (/^\s*>\s?/.test(rawLine)) {
        blocks.push(makeBlock({
          type: 'quote',
          content: inlineKeHtmlBlok(rawLine.replace(/^\s*>\s?/, '')),
        }));
        continue;
      }

      if (/^\s*(?:[-•]|\*(?!\*))\s+/.test(rawLine)) {
        blocks.push(makeBlock({
          type: 'bullet',
          content: inlineKeHtmlBlok(rawLine.replace(/^\s*(?:[-•]|\*(?!\*))\s+/, '')),
        }));
        continue;
      }

      if (/^\s*\d+[.)]\s+/.test(rawLine)) {
        blocks.push(makeBlock({
          type: 'ordered-list',
          content: inlineKeHtmlBlok(rawLine.replace(/^\s*\d+[.)]\s+/, '')),
        }));
        continue;
      }

      blocks.push(makeBlock({
        type: 'paragraph',
        content: inlineKeHtmlBlok(trim),
      }));
    }
  }

  return blocks.length ? blocks : [makeBlock({ type: 'paragraph', content: esc(s) })];
}

/* Susun judul default yang rapi dari pertanyaan atau baris pertama balasan AI. */
export function saranJudulDariBalasan(teks = '', { pertanyaan = '', namaKarakter = 'Hara' } = {}) {
  const barisPertama = String(teks || '')
    .split(/\r?\n/)
    .map(l => l.replace(/^[#>*\-\s`"]+/, '').replace(/[*`"]+$/g, '').trim())
    .find(l => l.length >= 4);
  const sumber = String(pertanyaan || '').trim() || barisPertama || '';
  if (sumber) return sumber.slice(0, 68);
  return tr('Catatan dari {nama}', { nama: namaKarakter || 'Hara' });
}

/* Ambil daftar catatan terbaru yang boleh ditempeli (bebas Sampah & catatan terkunci). */
export function daftarCatatanTujuan(batas = 12) {
  return (state.notes || [])
    .filter(n => catatanTerlihat(n) && !n.archived)
    .slice()
    .sort((a, b) => (b.updatedAt || b.updated || 0) - (a.updatedAt || a.updated || 0))
    .slice(0, batas)
    .map(n => ({ id: n.id, judul: n.title || tr('Tanpa judul') }));
}

/* Simpan balasan AI ke Catatan Baru atau tempelkan ke catatan tujuan. */
export function simpanBalasanKeCatatan({
  teks = '',
  judul = '',
  mode = 'baru',        /* 'baru' | 'tempel' */
  noteId = '',
  namaKarakter = 'Hara',
  sertakanSumber = true,
} = {}) {
  const bersih = String(teks || '').trim();
  if (!bersih) return { ok: false, galat: tr('Isi balasan kosong.') };

  const blocks = markdownKeBlokCatatan(bersih);
  if (sertakanSumber && namaKarakter) {
    blocks.push(makeBlock({
      type: 'quote',
      content: esc(tr('Disimpan dari obrolan bersama {nama}', { nama: namaKarakter })),
    }));
  }

  if (mode === 'tempel' && noteId) {
    const target = findNote(noteId);
    if (!target || !catatanTerlihat(target)) {
      return { ok: false, galat: tr('Catatan tujuan tidak ditemukan atau sedang terkunci.') };
    }
    if (!Array.isArray(target.blocks)) target.blocks = [];
    if (target.blocks.length) {
      target.blocks.push(makeBlock({ type: 'divider', content: '' }));
    }
    target.blocks.push(...blocks);
    target.updatedAt = Date.now();
    target.updated = target.updatedAt;
    save();
    return {
      ok: true,
      mode: 'tempel',
      noteId: target.id,
      judul: target.title || tr('Tanpa judul'),
      jumlahBlok: blocks.length,
    };
  }

  const judulFinal = String(judul || '').trim().slice(0, 90)
    || saranJudulDariBalasan(bersih, { namaKarakter });
  const baru = makeNote({ title: judulFinal, blocks, tags: ['asisten'] });
  if (!Array.isArray(state.notes)) state.notes = [];
  state.notes.unshift(baru);
  save();
  return {
    ok: true,
    mode: 'baru',
    noteId: baru.id,
    judul: baru.title,
    jumlahBlok: blocks.length,
  };
}
