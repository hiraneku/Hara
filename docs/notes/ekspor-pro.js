/* C3.33 · Mesin Publikasi & Ekspor Pro (100% Offline):
   - HTML Mandiri 1-berkas (blog/artikel modern responsif dengan dark/light auto)
   - E-Book EPUB 3 valid (1 catatan atau kumpulan catatan, memakai renamer/zip.js STORE)
   - Dokumen Word DOCX (OOXML valid, memakai renamer/zip.js)
   - Kartu Kutipan Estetik SVG siap bagikan (4 tema gradien) */

import { state } from '../core/store.js?v=20261215101129';
import { esc } from '../core/dom.js?v=20261215101129';
import { toast } from '../core/toast.js?v=20261215101129';
import { t as tr } from '../core/i18n.js?v=20261215101129';
import { terlihat } from './kunci.js?v=20261215101129';
import { plainText } from './note-model.js?v=20261215101129';
import { createZipBlob } from '../renamer/zip.js?v=20261215101129';
import { unduh } from './data-io.js?v=20261215101129';
import { openPop } from './menus/pop.js?v=20261215101129';

const escXml = s => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&apos;');

const stripHtml = s => String(s || '')
  .replace(/<br\s*\/?>/gi, '\n')
  .replace(/<[^>]*>/g, '')
  .replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .trim();

const slugNama = s => String(s || 'catatan').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'catatan';

function blokKeXhtml(b) {
  if (!b) return '';
  const teks = escXml(stripHtml(b.content));
  if (b.type === 'heading') {
    const lv = Math.min(3, Math.max(1, Number(b.meta?.level) || 2));
    return `<h${lv}>${teks}</h${lv}>`;
  }
  if (b.type === 'bullet' || b.type === 'ordered-list') return `<p>• ${teks}</p>`;
  if (b.type === 'todo') return `<p>${b.meta?.checked ? '☑' : '☐'} ${teks}</p>`;
  if (b.type === 'quote' || b.type === 'callout') return `<blockquote><p>${teks}</p></blockquote>`;
  if (b.type === 'code') return `<pre><code>${teks}</code></pre>`;
  if (b.type === 'divider') return '<hr/>';
  if (b.type === 'table' && Array.isArray(b.meta?.rows)) {
    const rows = b.meta.rows;
    return `<table>${rows.map((r, i) => `<tr>${r.map(c => i === 0 ? `<th>${escXml(c)}</th>` : `<td>${escXml(c)}</td>`).join('')}</tr>`).join('')}</table>`;
  }
  const fallback = teks || escXml(plainText({ title: '', blocks: [b] }));
  return fallback ? `<p>${fallback.replace(/\n/g, '<br/>')}</p>` : '';
}

/** 1. Blog HTML Mandiri 1-berkas (offline-ready, responsive, dark/light auto). */
export function buatHtmlMandiri(note) {
  const judul = String(note?.title || '').trim() || tr('Tanpa judul');
  const tags = Array.isArray(note?.tags) ? note.tags : [];
  const tgl = note?.updatedAt ? new Date(note.updatedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const body = (note?.blocks || []).map(blokKeXhtml).filter(Boolean).join('\n    ');
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escXml(judul)}</title>
  <style>
    :root{color-scheme:light dark;--bg:#fafaf9;--fg:#1c1917;--mut:#78716c;--bd:#e7e5e4;--acc:#4f46e5}
    @media(prefers-color-scheme:dark){:root{--bg:#121316;--fg:#f5f5f4;--mut:#a8a29e;--bd:#292524;--acc:#818cf8}}
    body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.75 system-ui,-apple-system,sans-serif;padding:36px 18px}
    main{max-width:720px;margin:0 auto}
    h1{font-size:2rem;line-height:1.25;margin:0 0 8px}
    .meta{color:var(--mut);font-size:.9rem;margin-bottom:24px;display:flex;gap:8px;flex-wrap:wrap}
    .tag{padding:2px 9px;border-radius:999px;border:1px solid var(--bd);color:var(--acc);font-size:.82rem}
    blockquote{margin:16px 0;padding:8px 16px;border-left:3px solid var(--acc);color:var(--mut)}
    pre{padding:14px;border-radius:10px;border:1px solid var(--bd);overflow:auto}
    table{width:100%;border-collapse:collapse;margin:16px 0}
    th,td{border:1px solid var(--bd);padding:8px 10px;text-align:left}
    hr{border:none;border-top:1px solid var(--bd);margin:24px 0}
    footer{margin-top:42px;padding-top:14px;border-top:1px solid var(--bd);font-size:.82rem;color:var(--mut)}
  </style>
</head>
<body>
  <main>
    <article>
      <h1>${escXml(judul)}</h1>
      <div class="meta">${tgl ? `<span>${escXml(tgl)}</span>` : ''}${tags.map(tg => `<span class="tag">#${escXml(tg)}</span>`).join('')}</div>
      ${body}
    </article>
    <footer>Dipublikasikan offline dari Hara</footer>
  </main>
</body>
</html>`;
}

/** 2. E-Book EPUB 3 valid dari 1 catatan atau kumpulan catatan (offline via createZipBlob). */
export async function buatEpubBlob(notesInput, { judulBuku = 'Buku Catatan Hara', penulis = 'Hara' } = {}) {
  const list = (Array.isArray(notesInput) ? notesInput : [notesInput]).filter(n => n && terlihat(n));
  if (!list.length) return null;
  const uidBuku = 'urn:uuid:hara-' + Date.now().toString(36);
  const nowIso = new Date().toISOString().replace(/\.\d+Z$/, 'Z');

  const entries = [
    { name: 'mimetype', data: 'application/epub+zip' },
    {
      name: 'META-INF/container.xml',
      data: `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>`,
    },
    {
      name: 'OEBPS/style.css',
      data: 'body{font-family:Georgia,serif;line-height:1.65;margin:1em}h1,h2,h3{font-family:sans-serif}blockquote{border-left:3px solid #666;padding-left:.8em;color:#444}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:4px 8px}',
    },
  ];

  const manifestItems = [];
  const spineItems = [];
  const navLis = [];

  list.forEach((n, i) => {
    const id = `ch${i + 1}`;
    const fname = `${id}.xhtml`;
    const judul = String(n.title || '').trim() || `Bab ${i + 1}`;
    const body = (n.blocks || []).map(blokKeXhtml).filter(Boolean).join('\n');
    entries.push({
      name: `OEBPS/${fname}`,
      data: `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" lang="id">
<head><title>${escXml(judul)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head>
<body><h1>${escXml(judul)}</h1>${body}</body>
</html>`,
    });
    manifestItems.push(`<item id="${id}" href="${fname}" media-type="application/xhtml+xml"/>`);
    spineItems.push(`<itemref idref="${id}"/>`);
    navLis.push(`<li><a href="${fname}">${escXml(judul)}</a></li>`);
  });

  entries.push({
    name: 'OEBPS/toc.xhtml',
    data: `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="id">
<head><title>Daftar Isi</title></head>
<body><nav epub:type="toc"><h1>${escXml(judulBuku)}</h1><ol>${navLis.join('')}</ol></nav></body>
</html>`,
  });

  entries.push({
    name: 'OEBPS/content.opf',
    data: `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="pub-id">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="pub-id">${escXml(uidBuku)}</dc:identifier>
    <dc:title>${escXml(judulBuku)}</dc:title>
    <dc:creator>${escXml(penulis)}</dc:creator>
    <dc:language>id</dc:language>
    <meta property="dcterms:modified">${nowIso}</meta>
  </metadata>
  <manifest>
    <item id="nav" href="toc.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="css" href="style.css" media-type="text/css"/>
    ${manifestItems.join('\n    ')}
  </manifest>
  <spine>${spineItems.join('')}</spine>
</package>`,
  });

  const zipBlob = await createZipBlob(entries);
  return new Blob([await zipBlob.arrayBuffer()], { type: 'application/epub+zip' });
}

/** 3. Dokumen Word .docx (OOXML valid, offline via createZipBlob). */
export async function buatDocxBlob(note) {
  if (!note) return null;
  const judul = String(note.title || '').trim() || tr('Tanpa judul');
  const pXml = (teks, { bold = false, size = 22 } = {}) =>
    `<w:p><w:r><w:rPr>${bold ? '<w:b/>' : ''}<w:sz w:val="${size}"/></w:rPr><w:t xml:space="preserve">${escXml(teks)}</w:t></w:r></w:p>`;

  const paras = [pXml(judul, { bold: true, size: 36 })];
  for (const b of (note.blocks || [])) {
    if (!b) continue;
    const t = stripHtml(b.content) || plainText({ title: '', blocks: [b] });
    if (!t) continue;
    if (b.type === 'heading') paras.push(pXml(t, { bold: true, size: b.meta?.level === 1 ? 32 : 26 }));
    else if (b.type === 'todo') paras.push(pXml(`${b.meta?.checked ? '[x]' : '[ ]'} ${t}`));
    else if (b.type === 'bullet') paras.push(pXml(`• ${t}`));
    else paras.push(pXml(t));
  }

  const entries = [
    {
      name: '[Content_Types].xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`,
    },
    {
      name: '_rels/.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`,
    },
    {
      name: 'word/document.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${paras.join('')}</w:body>
</w:document>`,
    },
  ];
  const zipBlob = await createZipBlob(entries);
  return new Blob([await zipBlob.arrayBuffer()], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}

const TEMA_KUTIPAN = {
  senja: { bg1: '#ff7e5f', bg2: '#764ba2', fg: '#ffffff', sub: 'rgba(255,255,255,0.82)' },
  hutan: { bg1: '#134e5e', bg2: '#71b280', fg: '#ffffff', sub: 'rgba(255,255,255,0.85)' },
  malam: { bg1: '#0f172a', bg2: '#312e81', fg: '#f8fafc', sub: '#cbd5e1' },
  kertas: { bg1: '#fdfbf7', bg2: '#f3ede0', fg: '#1c1917', sub: '#78716c' },
};

/** 4. Kartu Kutipan Estetik SVG siap bagikan. */
export function renderSvgKartuKutipan(teks, { judul = '', tema = 'senja' } = {}) {
  const pal = TEMA_KUTIPAN[tema] || TEMA_KUTIPAN.senja;
  const kata = String(teks || '').trim().split(/\s+/).filter(Boolean);
  const baris = [];
  let cur = '';
  for (const w of kata) {
    if ((cur + ' ' + w).trim().length > 34) { baris.push(cur.trim()); cur = w; }
    else cur = (cur + ' ' + w).trim();
    if (baris.length >= 6) break;
  }
  if (cur && baris.length < 7) baris.push(cur);

  const tspans = baris.map((l, i) => `<text x="54" y="${145 + i * 38}" font-size="25" font-weight="700" fill="${pal.fg}" font-family="Georgia,serif">${escXml(l)}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 440" width="640" height="440">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${pal.bg1}"/><stop offset="100%" stop-color="${pal.bg2}"/></linearGradient></defs>
    <rect width="640" height="440" rx="28" fill="url(#g)"/>
    <text x="54" y="96" font-size="64" font-family="Georgia,serif" fill="${pal.sub}" opacity="0.55">“</text>
    ${tspans}
    <text x="54" y="395" font-size="16" font-weight="600" fill="${pal.sub}" font-family="system-ui,sans-serif">— ${escXml(judul || 'Hara')}</text>
  </svg>`;
}

export function bukaEksporPro() {
  const n = (state.notes || []).find(x => x.id === state.openId);
  if (!n || !terlihat(n)) { toast(tr('Buka catatan dulu')); return; }

  let tema = 'senja';
  let kutipan = plainText(n).slice(0, 180) || n.title || '';

  const render = () => {
    const svg = renderSvgKartuKutipan(kutipan, { judul: n.title || 'Hara', tema });
    openPop(`<div class="rn-modal-box" style="max-width:560px;max-height:85vh;overflow:auto">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
        <h3 class="rn-modal-title" style="margin:0"><svg class="ico-sm" aria-hidden="true"><use href="#i-book"/></svg> ${esc(tr('Publikasi & Ekspor Pro'))}</h3>
        <button type="button" class="iconbtn" data-pop-close style="width:28px;height:28px"><svg class="ico"><use href="#i-x"/></svg></button>
      </div>

      <div class="ep-grid">
        <button type="button" class="ep-card" id="ep-html"><b><svg class="ico-sm" aria-hidden="true"><use href="#i-globe"/></svg> HTML Mandiri</b><small>${esc(tr('Blog 1-berkas siap buka offline'))}</small></button>
        <button type="button" class="ep-card" id="ep-docx"><b><svg class="ico-sm" aria-hidden="true"><use href="#i-note"/></svg> Word (.docx)</b><small>${esc(tr('Dokumen Office siap sunting'))}</small></button>
        <button type="button" class="ep-card" id="ep-epub1"><b><svg class="ico-sm" aria-hidden="true"><use href="#i-book"/></svg> E-Book (.epub)</b><small>${esc(tr('Ekspor catatan ini jadi EPUB'))}</small></button>
        <button type="button" class="ep-card" id="ep-epub-all"><b><svg class="ico-sm" aria-hidden="true"><use href="#i-package"/></svg> E-Book Semua Catatan</b><small>${esc(tr('Kumpulan catatan terbuka → EPUB'))}</small></button>
      </div>

      <div class="jc-sec">
        <div class="tt-sub"><svg class="ico-sm" aria-hidden="true"><use href="#i-sparkle"/></svg> ${esc(tr('Kartu Kutipan Estetik'))}</div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px">
          ${Object.keys(TEMA_KUTIPAN).map(k => `<button type="button" class="chart-tab${tema === k ? ' on' : ''}" data-ep-tema="${k}">${esc(k)}</button>`).join('')}
        </div>
        <textarea class="in rc-ta" id="ep-q" rows="2">${esc(kutipan)}</textarea>
        <div class="ep-svg-wrap" id="ep-svg">${svg}</div>
        <button type="button" class="btn btn-pri" id="ep-dl-svg" style="height:34px;font-size:12px;margin-top:8px"><svg class="ico-sm" aria-hidden="true"><use href="#i-dl"/></svg> ${esc(tr('Unduh Kartu Kutipan (.svg)'))}</button>
      </div>
    </div>`);

    const pop = document.getElementById('pop');
    if (!pop) return;
    const qEl = document.getElementById('ep-q');
    if (qEl) {
      qEl.oninput = () => {
        kutipan = qEl.value;
        const w = document.getElementById('ep-svg');
        if (w) w.innerHTML = renderSvgKartuKutipan(kutipan, { judul: n.title || 'Hara', tema });
      };
    }
    pop.onclick = async e => {
      const tm = e.target.closest('[data-ep-tema]');
      if (tm) { tema = tm.dataset.epTema; render(); return; }
      if (e.target.closest('#ep-html')) {
        unduh(buatHtmlMandiri(n), `${slugNama(n.title)}.html`, 'text/html;charset=utf-8');
        toast(tr('HTML mandiri diekspor'));
        return;
      }
      if (e.target.closest('#ep-docx')) {
        const blob = await buatDocxBlob(n);
        if (blob) { unduh(blob, `${slugNama(n.title)}.docx`, blob.type); toast(tr('Dokumen DOCX diekspor')); }
        return;
      }
      if (e.target.closest('#ep-epub1')) {
        const blob = await buatEpubBlob([n], { judulBuku: n.title || 'Hara' });
        if (blob) { unduh(blob, `${slugNama(n.title)}.epub`, blob.type); toast(tr('E-Book EPUB diekspor')); }
        return;
      }
      if (e.target.closest('#ep-epub-all')) {
        const semua = (state.notes || []).filter(x => x && !x.deletedAt && !x.archived && terlihat(x));
        const blob = await buatEpubBlob(semua, { judulBuku: tr('Kumpulan Catatan Hara') });
        if (blob) { unduh(blob, `kumpulan-hara-${Date.now()}.epub`, blob.type); toast(tr('E-Book {n} catatan diekspor', { n: semua.length })); }
        return;
      }
      if (e.target.closest('#ep-dl-svg')) {
        const out = renderSvgKartuKutipan(kutipan, { judul: n.title || 'Hara', tema });
        unduh(out, `kutipan-${slugNama(n.title)}.svg`, 'image/svg+xml');
        toast(tr('Kartu kutipan diunduh'));
      }
    };
  };

  render();
}
