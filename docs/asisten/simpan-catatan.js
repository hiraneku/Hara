/* Simpan Balasan AI -> Catatan Hara (Fase 6.10 & v2 Block-Aware Note Architect):
   - Mengonversi teks Markdown kaya menjadi blok asli Catatan Hara:
     heading, bullet, ordered-list, todo, quote, code, divider, paragraph,
     serta blok kaya: table, callout (> [!info|tip|warn|danger]), toggle (:::toggle),
     math ($$...$$), chart (```chart), dan diagram (```diagram / ```mermaid).
   - Menyediakan peta struktur blok bernomor & Media Guard agar AI dapat merapikan
     catatan kompleks tanpa pernah menimpa gambar, audio, tabel, file, atau diagram.
   - 100% aman anti-XSS dan menghormati privasi catatan terkunci & Sampah. */

import { esc } from '../core/dom.js?v=20261215052722';
import { t as tr } from '../core/i18n.js?v=20261215052722';
import { state, save } from '../core/store.js?v=20261215052722';
import { findNote } from '../notes/model.js?v=20261215052722';
import { makeBlock, makeNote } from '../notes/note-model.js?v=20261215052722';
import { catatanTerlihat } from './rag-lokal.js?v=20261215052722';

/* Blok non-teks / kaya yang dilindungi otomatis saat AI merapikan teks catatan kompleks. */
export const BLOK_TERLINDUNGI = new Set([
  'image', 'audio', 'file', 'bookmark', 'table', 'chart', 'diagram',
  'columns', 'query', 'habit', 'progress', 'tabs', 'timeline', 'richcard', 'sandbox', 'calc', 'math',
]);

/* Kloning dalam blok catatan agar snapshot Undo 100% persis sama. */
export function klonBlokCatatan(blocks = []) {
  try {
    return JSON.parse(JSON.stringify(Array.isArray(blocks) ? blocks : []));
  } catch {
    return (Array.isArray(blocks) ? blocks : []).map(b => ({ ...b, meta: { ...(b?.meta || {}) } }));
  }
}

function kupasTag(h = '') {
  return String(h || '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/* Susun peta struktur bernomor dari blok-blok sebuah catatan agar AI dapat mengedit secara bedah. */
export function ringkasStrukturBlokCatatan(note, { mulai = 0, batas = 40 } = {}) {
  const blocks = Array.isArray(note?.blocks) ? note.blocks : [];
  const awal = Math.max(0, Math.min(blocks.length, Number(mulai) || 0));
  const maks = Math.max(1, Math.min(80, Number(batas) || 40));
  const irisan = blocks.slice(awal, awal + maks);

  const jumlahTerlindungi = blocks.filter(b => BLOK_TERLINDUNGI.has(b?.type)).length;
  const baris = irisan.map((b, offset) => {
    const idx = awal + offset;
    const tipe = b?.type || 'paragraph';
    const meta = b?.meta || {};
    const kunci = BLOK_TERLINDUNGI.has(tipe) ? ' · DILINDUNGI' : '';
    let info = '';
    if (tipe === 'heading') {
      info = `(H${meta.level || 2}) ${kupasTag(b.content).slice(0, 120)}`;
    } else if (tipe === 'todo') {
      info = `(${meta.checked ? '☑' : '☐'}) ${kupasTag(b.content).slice(0, 140)}`;
    } else if (tipe === 'table') {
      const rows = Array.isArray(meta.rows) ? meta.rows : [];
      const kol = Array.isArray(rows[0]) ? rows[0].length : 0;
      const head = Array.isArray(rows[0]) ? rows[0].map(c => String(c || '').trim()).join(' | ') : '';
      info = `(${rows.length}×${kol}) ${head.slice(0, 120)}`;
    } else if (tipe === 'image') {
      info = `alt="${String(meta.alt || 'gambar').slice(0, 60)}"`;
    } else if (tipe === 'audio') {
      info = `judul="${String(meta.title || 'memo suara').slice(0, 60)}" (${meta.duration || 0}s)`;
    } else if (tipe === 'file') {
      info = `berkas="${String(meta.name || 'lampiran').slice(0, 60)}"`;
    } else if (tipe === 'callout') {
      info = `(${meta.variant || 'info'}${meta.label ? ':' + meta.label : ''}) ${kupasTag(b.content).slice(0, 140)}`;
    } else if (tipe === 'toggle') {
      info = `"${String(meta.summary || '').slice(0, 70)}" → ${kupasTag(b.content).slice(0, 100)}`;
    } else if (tipe === 'math') {
      info = String(meta.expr || '').slice(0, 100);
    } else if (tipe === 'chart') {
      info = `(${meta.tipe || 'bar'}) ${String(meta.judul || '').slice(0, 60)}`;
    } else if (tipe === 'diagram') {
      info = `(${meta.tipe || 'flowchart'}) ${String(meta.kode || '').replace(/\s+/g, ' ').slice(0, 80)}`;
    } else if (tipe === 'code') {
      info = `(${meta.lang || 'kode'}) ${kupasTag(b.content).slice(0, 90)}`;
    } else if (tipe === 'divider') {
      info = '---';
    } else {
      info = kupasTag(b.content).slice(0, 160);
    }
    return `[#${idx} ${tipe}${kunci}] ${info}`.trim();
  });

  return {
    totalBlok: blocks.length,
    mulai: awal,
    akhir: awal + irisan.length,
    jumlahTerlindungi,
    masihAda: awal + irisan.length < blocks.length,
    baris,
  };
}

/* Format inline teks aman untuk konten blok editor Hara (escape HTML dahulu). */
function inlineKeHtmlBlok(teks = '') {
  let s = esc(String(teks || '').trim());
  s = s.replace(/`([^`\n]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*\n]+?)\*\*/g, '<b>$1</b>');
  s = s.replace(/(^|[\s(])\*([^*\n]+?)\*(?=[\s.,!?;:)\]]|$)/g, '$1<i>$2</i>');
  return s;
}

/* Parse blok tabel Markdown (| A | B | \n | --- | --- | \n | 1 | 2 |) -> array rows 2D. */
function uraiBarisTabelMd(line = '') {
  const bersih = String(line || '').trim().replace(/^\|/, '').replace(/\|$/, '');
  return bersih.split('|').map(c => c.trim());
}
function adalahGarisPemisahTabel(line = '') {
  const t = String(line || '').trim();
  if (!t.includes('-')) return false;
  const sel = uraiBarisTabelMd(t);
  return sel.length >= 2 && sel.every(c => /^:?-{2,}:?$/.test(c));
}

/* Konversi teks Markdown kaya balasan AI menjadi array block asli `note-model.js`. */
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
      if (b.lang === 'chart') {
        const ls = b.isi.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
        let tipe = 'bar';
        let judul = '';
        const dataLines = [];
        for (const l of ls) {
          const mt = l.match(/^(?:tipe|type)\s*:\s*(bar|line|donut|batang|garis|donat)/i);
          const mj = l.match(/^(?:judul|title)\s*:\s*(.+)$/i);
          if (mt) {
            const v = mt[1].toLowerCase();
            tipe = v === 'garis' ? 'line' : (v === 'donat' ? 'donut' : (v === 'batang' ? 'bar' : v));
          } else if (mj) {
            judul = mj[1].trim();
          } else {
            dataLines.push(l);
          }
        }
        blocks.push(makeBlock({
          type: 'chart',
          content: '',
          meta: { tipe, judul, data: dataLines.join('\n') },
        }));
        continue;
      }
      if (b.lang === 'diagram' || b.lang === 'mermaid') {
        let tipe = 'flowchart';
        const isiLow = b.isi.trim().toLowerCase();
        if (isiLow.startsWith('mindmap')) tipe = 'mindmap';
        else if (isiLow.startsWith('sequence') || b.isi.includes('->')) tipe = b.isi.includes('-->') ? 'flowchart' : 'sequence';
        else if (isiLow.startsWith('timeline')) tipe = 'timeline';
        blocks.push(makeBlock({
          type: 'diagram',
          content: '',
          meta: { tipe, kode: b.isi.trim() },
        }));
        continue;
      }
      blocks.push(makeBlock({
        type: 'code',
        content: esc(b.isi),
        meta: b.lang ? { lang: b.lang } : {},
      }));
      continue;
    }

    const lines = b.isi.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const rawLine = lines[i];
      const trim = rawLine.trim();
      if (!trim) continue;

      /* 1. Blok Math: $$...$$ (1 baris atau multi-baris) */
      if (trim.startsWith('$$')) {
        if (trim.length > 4 && trim.endsWith('$$')) {
          blocks.push(makeBlock({ type: 'math', content: '', meta: { expr: trim.slice(2, -2).trim() } }));
          continue;
        }
        const mathLines = [];
        const sisaAwal = trim.slice(2).trim();
        if (sisaAwal) mathLines.push(sisaAwal);
        let j = i + 1;
        while (j < lines.length && !lines[j].trim().endsWith('$$')) {
          mathLines.push(lines[j].trim());
          j++;
        }
        if (j < lines.length) {
          const akhir = lines[j].trim().slice(0, -2).trim();
          if (akhir) mathLines.push(akhir);
          i = j;
        } else {
          i = j - 1;
        }
        blocks.push(makeBlock({ type: 'math', content: '', meta: { expr: mathLines.join(' ').trim() } }));
        continue;
      }

      /* 2. Blok Toggle: :::toggle Judul ... ::: */
      const tglM = trim.match(/^:::toggle(?:\s+(.+))?$/i);
      if (tglM) {
        const summary = (tglM[1] || tr('Rincian')).trim();
        const isiToggle = [];
        let j = i + 1;
        while (j < lines.length && lines[j].trim() !== ':::') {
          if (lines[j].trim()) isiToggle.push(inlineKeHtmlBlok(lines[j]));
          j++;
        }
        i = j < lines.length ? j : j - 1;
        blocks.push(makeBlock({
          type: 'toggle',
          content: isiToggle.join('<br>'),
          meta: { summary, open: false },
        }));
        continue;
      }

      /* 3. Blok Tabel Markdown (header + garis pemisah + baris data) */
      if (trim.includes('|') && i + 1 < lines.length && adalahGarisPemisahTabel(lines[i + 1])) {
        const head = uraiBarisTabelMd(rawLine);
        const rows = [head];
        let j = i + 2;
        while (j < lines.length && lines[j].trim().includes('|') && !adalahGarisPemisahTabel(lines[j])) {
          const row = uraiBarisTabelMd(lines[j]);
          while (row.length < head.length) row.push('');
          rows.push(row.slice(0, head.length));
          j++;
        }
        i = j - 1;
        blocks.push(makeBlock({
          type: 'table',
          content: '',
          meta: { rows },
        }));
        continue;
      }

      /* 4. Blok Callout: > [!info|tip|warn|warning|danger] Judul Opsional */
      const calM = rawLine.match(/^\s*>\s*\[!(info|tip|warn|warning|danger|note|penting)\]\s*(.*)$/i);
      if (calM) {
        const rawVar = calM[1].toLowerCase();
        const variant = rawVar === 'warning' ? 'warn'
          : (rawVar === 'note' ? 'info' : (rawVar === 'penting' ? 'danger' : rawVar));
        const label = (calM[2] || '').trim();
        const isiCal = [];
        let j = i + 1;
        while (j < lines.length && /^\s*>\s?/.test(lines[j])) {
          const t = lines[j].replace(/^\s*>\s?/, '').trim();
          if (t) isiCal.push(inlineKeHtmlBlok(t));
          j++;
        }
        i = j - 1;
        blocks.push(makeBlock({
          type: 'callout',
          content: isiCal.join('<br>') || inlineKeHtmlBlok(label),
          meta: { variant, ...(label ? { label } : {}) },
        }));
        continue;
      }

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
