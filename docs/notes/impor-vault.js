/* C3.34 · Impor Obsidian Vault (.zip) & Evernote (.enex) — 100% Offline:
   - Memanfaatkan docs/renamer/unzip.js (`extractZip`) untuk membongkar arsip Obsidian `.zip`.
   - Mem-parse frontmatter YAML, tag `#tag`, `[[wikilink]]`, struktur folder → Ruang Hara.
   - Mem-parse XML Evernote `.enex` (`<note>`, `<title>`, `<tag>`, `<created>`, ENML `<en-todo>`). */

import { state, save } from '../core/store.js?v=20261215101129';
import { esc } from '../core/dom.js?v=20261215101129';
import { toast } from '../core/toast.js?v=20261215101129';
import { t as tr } from '../core/i18n.js?v=20261215101129';
import { extractZip } from '../renamer/unzip.js?v=20261215101129';
import { makeNote, makeBlock, touch } from './note-model.js?v=20261215101129';
import { daftarRuang, tambahRuang } from './ruang.js?v=20261215101129';
import { openNote } from './model.js?v=20261215101129';
import { openPop, closeAll } from './menus/pop.js?v=20261215101129';

const formatInlineWl = teks => esc(teks).replace(/\[\[([^\[\]]+)\]\]/g, '<span class="wl" contenteditable="false">[[$1]]</span>');

/** Konversi Markdown Obsidian (termasuk YAML frontmatter & [[wikilink]]) menjadi data catatan Hara. */
export function uraiCatatanMarkdownObsidian(pathDalamZip, isiMd) {
  let src = String(isiMd || '').replace(/\r\n/g, '\n');
  const props = [];
  const tagsSet = new Set();

  /* 1. Frontmatter YAML */
  const fm = /^---\n([\s\S]*?)\n---\n?/.exec(src);
  if (fm) {
    src = src.slice(fm[0].length);
    for (const line of fm[1].split('\n')) {
      const kv = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/.exec(line.trim());
      if (!kv) continue;
      const k = kv[1].trim().toLowerCase();
      const v = kv[2].trim().replace(/^\[|\]$/g, '');
      if (k === 'tags' || k === 'tag') {
        v.split(/[,\s]+/).map(x => x.replace(/^#/, '').trim()).filter(Boolean).forEach(t => tagsSet.add(t));
      } else if (v) {
        props.push({ k, v });
      }
    }
  }

  /* 2. Ekstrak tag inline #tag */
  for (const m of src.matchAll(/(?:^|\s)#([a-zA-Z0-9_\/-]{2,40})/g)) tagsSet.add(m[1]);

  /* 3. Konversi baris ke blok Hara */
  const blocks = [];
  let dalamKode = false;
  let bufKode = [];
  for (const line of src.split('\n')) {
    if (line.trim().startsWith('```')) {
      if (dalamKode) {
        blocks.push(makeBlock({ type: 'code', content: esc(bufKode.join('\n')) }));
        bufKode = [];
        dalamKode = false;
      } else {
        dalamKode = true;
      }
      continue;
    }
    if (dalamKode) { bufKode.push(line); continue; }
    const trm = line.trim();
    if (!trm) continue;
    const mh = /^(#{1,3})\s+(.+)$/.exec(trm);
    if (mh) { blocks.push(makeBlock({ type: 'heading', content: formatInlineWl(mh[2]), meta: { level: mh[1].length } })); continue; }
    const mtd = /^[-*]\s+\[([ xX])\]\s+(.*)$/.exec(trm);
    if (mtd) { blocks.push(makeBlock({ type: 'todo', content: formatInlineWl(mtd[2]), meta: { checked: mtd[1].toLowerCase() === 'x' } })); continue; }
    const mli = /^[-*]\s+(.+)$/.exec(trm);
    if (mli) { blocks.push(makeBlock({ type: 'bullet', content: formatInlineWl(mli[1]) })); continue; }
    const mol = /^\d+\.\s+(.+)$/.exec(trm);
    if (mol) { blocks.push(makeBlock({ type: 'ordered-list', content: formatInlineWl(mol[1]) })); continue; }
    const mq = /^>\s?(.*)$/.exec(trm);
    if (mq) { blocks.push(makeBlock({ type: 'quote', content: formatInlineWl(mq[1]) })); continue; }
    if (/^(-{3,}|\*{3,})$/.test(trm)) { blocks.push(makeBlock({ type: 'divider' })); continue; }
    blocks.push(makeBlock({ type: 'paragraph', content: formatInlineWl(trm) }));
  }

  const segs = String(pathDalamZip || 'Catatan.md').split('/').filter(Boolean);
  const namaBerkas = (segs.pop() || 'Catatan').replace(/\.md$/i, '');
  const folder = segs.filter(s => !s.startsWith('.')).join(' / ');

  return {
    title: namaBerkas,
    folder,
    tags: [...tagsSet],
    props,
    blocks: blocks.length ? blocks : [makeBlock({ type: 'paragraph', content: '' })],
  };
}

/** Bongkar arsip .zip Obsidian menjadi array spesifikasi catatan siap impor. */
export async function uraiObsidianZip(zipSource) {
  const files = await extractZip(zipSource);
  const out = [];
  for (const f of files) {
    const nama = f.fullPath || f.name || '';
    if (!/\.md$/i.test(nama) || /(^|\/)\.obsidian\//i.test(nama) || /(^|\/)__MACOSX\//i.test(nama)) continue;
    const teks = f.blob ? await f.blob.text() : (f.data ? new TextDecoder().decode(f.data) : '');
    out.push(uraiCatatanMarkdownObsidian(nama, teks));
  }
  return out;
}

const unescXml = s => String(s || '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&apos;/g, "'").replace(/&amp;/g, '&');

/** Parse berkas XML Evernote `.enex` menjadi array spesifikasi catatan Hara. */
export function uraiEvernoteEnex(xmlTeks) {
  const src = String(xmlTeks || '');
  const out = [];
  for (const m of src.matchAll(/<note\b[^>]*>([\s\S]*?)<\/note>/gi)) {
    const chunk = m[1];
    const title = unescXml((/<title>([\s\S]*?)<\/title>/i.exec(chunk) || ['', ''])[1]).trim() || tr('Tanpa judul');
    const tags = [...chunk.matchAll(/<tag>([\s\S]*?)<\/tag>/gi)].map(x => unescXml(x[1]).trim()).filter(Boolean);
    const cdata = (/<content>[\s\S]*?<!\[CDATA\[([\s\S]*?)\]\]>[\s\S]*?<\/content>/i.exec(chunk) ||
      /<content>([\s\S]*?)<\/content>/i.exec(chunk) || ['', ''])[1];
    const enml = unescXml(cdata)
      .replace(/<\?xml[\s\S]*?\?>/gi, '')
      .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
      .replace(/<\/?en-note[^>]*>/gi, '');

    const baris = enml
      .replace(/<en-todo\s+checked\s*=\s*["']true["'][^>]*\/?>/gi, '\n[x] ')
      .replace(/<en-todo[^>]*\/?>/gi, '\n[ ] ')
      .replace(/<\/(div|p|li|h[1-6]|tr)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .split('\n')
      .map(s => s.trim())
      .filter(Boolean);

    const blocks = baris.map(b => {
      if (b.startsWith('[x] ')) return makeBlock({ type: 'todo', content: esc(b.slice(4)), meta: { checked: true } });
      if (b.startsWith('[ ] ')) return makeBlock({ type: 'todo', content: esc(b.slice(4)), meta: { checked: false } });
      return makeBlock({ type: 'paragraph', content: esc(b) });
    });

    out.push({
      title,
      folder: 'Evernote',
      tags,
      props: [],
      blocks: blocks.length ? blocks : [makeBlock({ type: 'paragraph', content: '' })],
    });
  }
  return out;
}

/** Masukkan array catatan hasil parse ke `state.notes` & otomatis buat Ruang bila perlu. */
export function terapkanImporVault(daftarSpec) {
  if (!Array.isArray(daftarSpec) || !daftarSpec.length) return 0;
  const ruangByNama = new Map(daftarRuang().map(r => [r.nama.toLowerCase(), r.id]));
  let masuk = 0;
  let pertamaId = null;

  for (const sp of daftarSpec) {
    let folderId = null;
    if (sp.folder) {
      const k = sp.folder.toLowerCase();
      if (ruangByNama.has(k)) folderId = ruangByNama.get(k);
      else {
        const baruR = tambahRuang(sp.folder);
        if (baruR) { folderId = baruR.id; ruangByNama.set(k, baruR.id); }
      }
    }
    const n = makeNote({
      title: sp.title,
      folderId,
      tags: sp.tags || [],
      props: sp.props || [],
      blocks: sp.blocks,
    });
    state.seq++;
    state.notes.unshift(n);
    touch(n);
    if (!pertamaId) pertamaId = n.id;
    masuk++;
  }
  save();
  if (pertamaId) openNote(pertamaId);
  return masuk;
}

export function bukaImporVault() {
  let pratinjau = [];
  let sumberNama = '';

  const render = () => {
    openPop(`<div class="rn-modal-box" style="max-width:520px;max-height:82vh;overflow:auto">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
        <h3 class="rn-modal-title" style="margin:0"><svg class="ico-sm" aria-hidden="true"><use href="#i-package"/></svg> ${esc(tr('Impor Obsidian (.zip) & Evernote (.enex)'))}</h3>
        <button type="button" class="iconbtn" data-pop-close style="width:28px;height:28px"><svg class="ico"><use href="#i-x"/></svg></button>
      </div>
      <p style="font-size:12.5px;color:var(--muted);margin:6px 0 10px">${esc(tr('Impor massal vault Obsidian (.zip) beserta [[wikilink]], tag, & folder, atau berkas ekspor Evernote (.enex) 100% offline.'))}</p>
      <label class="btn btn-pri" style="height:36px;font-size:12.5px;cursor:pointer;display:inline-flex;align-items:center;gap:6px">
        <svg class="ico-sm" aria-hidden="true"><use href="#i-folder"/></svg> ${esc(tr('Pilih berkas .zip atau .enex'))}
        <input type="file" id="iv-file" accept=".zip,.enex,.md" hidden>
      </label>

      ${pratinjau.length ? `<div class="jc-sec">
        <div class="tt-sub">${esc(sumberNama)} · <b>${pratinjau.length} ${esc(tr('catatan siap diimpor'))}</b></div>
        <div class="sn-list" style="max-height:200px;overflow:auto">
          ${pratinjau.slice(0, 20).map(p => `<div class="sn-row">
            <span class="sn-val"><b>${esc(p.title)}</b>${p.folder ? ` <small style="color:var(--muted)">(${esc(p.folder)})</small>` : ''}</span>
            <span class="sn-tag">${p.tags.length ? '#' + esc(p.tags[0]) : p.blocks.length + ' blok'}</span>
          </div>`).join('')}
        </div>
        <div style="display:flex;justify-content:flex-end;margin-top:10px">
          <button type="button" class="btn btn-pri" id="iv-go">${esc(tr('Impor {n} Catatan Sekarang', { n: pratinjau.length }))}</button>
        </div>
      </div>` : ''}
    </div>`);

    const pop = document.getElementById('pop');
    if (!pop) return;
    pop.onchange = async e => {
      const f = e.target.files?.[0];
      if (!f) return;
      sumberNama = f.name;
      try {
        if (/\.zip$/i.test(f.name)) pratinjau = await uraiObsidianZip(f);
        else if (/\.enex$/i.test(f.name)) pratinjau = uraiEvernoteEnex(await f.text());
        else pratinjau = [uraiCatatanMarkdownObsidian(f.name, await f.text())];
        if (!pratinjau.length) toast(tr('Tidak ditemukan catatan di berkas ini'));
      } catch {
        toast(tr('Gagal membaca berkas arsip'));
        pratinjau = [];
      }
      render();
    };
    pop.onclick = e => {
      if (e.target.closest('#iv-go') && pratinjau.length) {
        const n = terapkanImporVault(pratinjau);
        closeAll();
        toast(tr('{n} catatan berhasil diimpor', { n }));
      }
    };
  };

  render();
}
