/* Render Markdown Kaya & Gaya Dialog vs Narasi (Fase 6.7):
   - 100% aman dari XSS (seluruh teks pengguna & LLM di-escape HTML terlebih dahulu).
   - Mendukung blok kode berpagar ```lang ... ``` lengkap dengan header bahasa & tombol Salin 1-ketuk.
   - Mendukung heading (#, ##, ###), blockquote (>), daftar (- / 1.), garis pemisah (---),
     kode inline (`...`), tebal (**...**), coret (~~...~~).
   - Gaya Roleplay Editorial: aksi/narasi (*...*) dibedakan halus dari dialog ("..." / “...”). */

import { t as tr } from '../core/i18n.js?v=20261215160235';
import { uraiBarisEkspresi } from './persona-runtime.js?v=20261215160235';

export function escHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* Format inline Markdown + gaya Dialog vs Narasi secara aman tanpa menyentuh tag HTML yang sudah terbentuk. */
function formatInline(raw = '', { gayaRoleplay = true } = {}) {
  const inlineCodes = [];
  /* 1. Lindungi inline code (`...`) terlebih dahulu agar simbol * atau " di dalam kode tidak diubah */
  let teks = String(raw || '').replace(/`([^`\n]+)`/g, (_, isi) => {
    const idx = inlineCodes.length;
    inlineCodes.push(`<code class="as-code">${escHtml(isi)}</code>`);
    return `\u0000CODE${idx}\u0000`;
  });

  /* 2. Escape seluruh HTML mentah (anti-XSS total) */
  teks = escHtml(teks);

  /* 3. Tebal-miring (***...***), Tebal beraksen Mint (M4: **...**), Sorotan lembut (==...==) & Coret (~~...~~) */
  teks = teks.replace(/\*\*\*([^*\n]+?)\*\*\*/g, '<strong class="as-key-bold"><em class="as-em">$1</em></strong>');
  teks = teks.replace(/\*\*([^*\n]+?)\*\*/g, '<strong class="as-key-bold">$1</strong>');
  teks = teks.replace(/==([^=\n]+?)==/g, '<mark class="as-key-mark">$1</mark>');
  teks = teks.replace(/~~([^~\n]+?)~~/g, '<del class="as-del">$1</del>');

  /* 4. Narasi / aksi (*...*) dan miring lembut (_..._, aman terhadap snake_case) */
  teks = teks.replace(/(^|[\s(\[—–\-])\*([^*\n]+?)\*(?=[\s.,!?;:)\]'”—–\-]|$)/g, (_, pre, isi) => {
    const cls = gayaRoleplay ? 'as-narasi' : 'as-em';
    return `${pre}<em class="${cls}">${isi}</em>`;
  });
  teks = teks.replace(/(^|[\s(\[—–\-])_([^_\n]+?)_(?=[\s.,!?;:)\]'”—–\-]|$)/g, '$1<em class="as-em">$2</em>');

  /* 5. Dialog dalam tanda kutip ("..." atau “...”) — hanya ketika gayaRoleplay aktif, mendukung entitas &amp;/&lt;/&gt; */
  if (gayaRoleplay) {
    /* Lindungi tag HTML yang sudah dibentuk agar atribut class="..." tidak ikut tersentuh */
    const tags = [];
    teks = teks.replace(/<[^>]+>/g, m => {
      const idx = tags.length;
      tags.push(m);
      return `\u0000TAG${idx}\u0000`;
    });
    teks = teks.replace(/&quot;((?:(?!&quot;)[^\n]){2,320}?)&quot;/g, '<span class="as-dialog">&ldquo;$1&rdquo;</span>');
    teks = teks.replace(/“([^”\n]{2,320}?)”/g, '<span class="as-dialog">“$1”</span>');
    teks = teks.replace(/\u0000TAG(\d+)\u0000/g, (_, i) => tags[Number(i)] || '');
  }

  /* 6. Kembalikan inline code */
  teks = teks.replace(/\u0000CODE(\d+)\u0000/g, (_, i) => inlineCodes[Number(i)] || '');
  return teks;
}

function renderBlokTeks(blok, opsi) {
  const lines = String(blok || '').split(/\r?\n/);
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trim = line.trim();

    if (!trim) {
      i++;
      continue;
    }

    /* Garis pemisah --- / *** */
    if (/^(?:---|\*\*\*|___)\s*$/.test(trim)) {
      out.push('<hr class="as-md-hr" />');
      i++;
      continue;
    }

    /* Heading #, ##, ### */
    const hm = line.match(/^\s*(#{1,3})\s+(.+)$/);
    if (hm) {
      const lvl = Math.min(3, hm[1].length);
      out.push(`<div class="as-md-h as-md-h${lvl}">${formatInline(hm[2].trim(), opsi)}</div>`);
      i++;
      continue;
    }

    /* Blockquote (> ...) */
    if (/^\s*>\s?/.test(line)) {
      const qLines = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        qLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      out.push(`<blockquote class="as-md-quote">${qLines.map(l => formatInline(l, opsi)).join('<br>')}</blockquote>`);
      continue;
    }

    /* Unordered list (- / * / •) */
    if (/^\s*(?:[-•]|\*(?!\*))\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*(?:[-•]|\*(?!\*))\s+/.test(lines[i])) {
        const isi = lines[i].replace(/^\s*(?:[-•]|\*(?!\*))\s+/, '');
        items.push(`<li>${formatInline(isi, opsi)}</li>`);
        i++;
      }
      out.push(`<ul class="as-md-list">${items.join('')}</ul>`);
      continue;
    }

    /* Ordered list (1. 2. ...) */
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        const isi = lines[i].replace(/^\s*\d+[.)]\s+/, '');
        items.push(`<li>${formatInline(isi, opsi)}</li>`);
        i++;
      }
      out.push(`<ol class="as-md-list as-md-ol">${items.join('')}</ol>`);
      continue;
    }

    /* Paragraf biasa (gabungkan baris berurutan sampai baris kosong / blok khusus berikutnya) */
    const pLines = [];
    while (
      i < lines.length
      && lines[i].trim()
      && !/^\s*(?:#{1,3}\s+|>\s?|(?:---|\*\*\*|___)\s*$|(?:[-•]|\*(?!\*))\s+|\d+[.)]\s+)/.test(lines[i])
    ) {
      pLines.push(formatInline(lines[i], opsi));
      i++;
    }
    if (pLines.length) {
      out.push(`<p class="as-md-p">${pLines.join('<br>')}</p>`);
    }
  }

  return out.join('');
}

/* Titik masuk utama render Markdown kaya + blok kode + gaya dialog/narasi (100% anti-XSS). */
export function renderMarkdownAsisten(teks = '', { gayaRoleplay = true } = {}) {
  const sAwal = String(teks ?? '');
  if (!sAwal.trim()) return '';

  /* Ekstrak tepat 1 baris ekspresi di paling atas (AI Hara v3: `*...*` atau fallback `-# _*"..."*_`) */
  const { ekspresi, dialog, formatAsal } = uraiBarisEkspresi(sAwal);
  const exprHtml = (ekspresi && dialog && formatAsal !== 'none')
    ? `<p class="as-expr-line"><em>${escHtml(ekspresi)}</em></p>`
    : '';
  const s = exprHtml ? dialog : sAwal;

  /* Pisahkan blok kode berpagar ```lang ... ``` terlebih dahulu (termasuk blok yang masih streaming belum tertutup) */
  const bagian = [];
  const reCode = /```([a-zA-Z0-9_+#.-]*)\r?\n?([\s\S]*?)(?:```|$)/g;
  let last = 0;
  let m;

  while ((m = reCode.exec(s)) !== null) {
    if (m.index > last) {
      bagian.push({ jenis: 'teks', isi: s.slice(last, m.index) });
    }
    bagian.push({
      jenis: 'kode',
      bahasa: (m[1] || '').trim().toLowerCase().slice(0, 24),
      isi: m[2].replace(/\r?\n$/, ''),
    });
    last = reCode.lastIndex;
  }
  if (last < s.length) {
    bagian.push({ jenis: 'teks', isi: s.slice(last) });
  }

  const salinLabel = escHtml(tr('Salin kode'));
  const opsi = { gayaRoleplay };

  return exprHtml + bagian.map(b => {
    if (b.jenis === 'kode') {
      const langLabel = b.bahasa ? escHtml(b.bahasa) : escHtml(tr('Kode'));
      return `<div class="as-codeblock">
        <div class="as-codeblock-hd">
          <span class="as-codeblock-lang">${langLabel}</span>
          <button type="button" class="as-codeblock-copy" data-as="salin-kode" aria-label="${salinLabel}">${salinLabel}</button>
        </div>
        <pre class="as-codeblock-pre"><code>${escHtml(b.isi)}</code></pre>
      </div>`;
    }
    return renderBlokTeks(b.isi, opsi);
  }).join('');
}
