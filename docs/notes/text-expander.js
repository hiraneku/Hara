/* C3.23 · Mesin Text Expander & Snippet Pribadi:
   Ketik pemicu seperti `;tgl`, `;jam`, `;hari`, `;ttd`, `;rapat` diikuti spasi untuk
   mengembangkan teks/templat dengan variabel dinamis ({{tanggal}}, {{jam}}, {{hari}}, {{judul}}).
   Snippet pribadi tersimpan 100% lokal di localStorage['hara.v1.snippets']. */

import { state } from '../core/store.js?v=20261213114639';
import { esc } from '../core/dom.js?v=20261213114639';
import { toast } from '../core/toast.js?v=20261213114639';
import { t as tr } from '../core/i18n.js?v=20261213114639';
import { openPop } from './menus/pop.js?v=20261213114639';

const KEY_SNIP = 'hara.v1.snippets';

export const SNIPPET_BAWAAN = Object.freeze([
  { pemicu: ';tgl', isi: '{{tanggal}}', bawaan: true },
  { pemicu: ';jam', isi: '{{jam}}', bawaan: true },
  { pemicu: ';hari', isi: '{{hari}}, {{tanggal}}', bawaan: true },
  { pemicu: ';ttd', isi: 'Salam hangat,\n—', bawaan: true },
  { pemicu: ';rapat', isi: 'Rapat {{tanggal}} ({{jam}}) — Agenda: ', bawaan: true },
]);

export function bacaSnippetPribadi() {
  try {
    const raw = globalThis.localStorage?.getItem(KEY_SNIP);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter(x => x && typeof x.pemicu === 'string' && x.pemicu.trim() && typeof x.isi === 'string');
  } catch {
    return [];
  }
}

export function simpanSnippetPribadi(list) {
  const bersih = (Array.isArray(list) ? list : [])
    .map(x => ({
      pemicu: String(x?.pemicu || '').trim().toLowerCase(),
      isi: String(x?.isi ?? ''),
    }))
    .filter(x => x.pemicu.length >= 2 && x.isi.length > 0)
    .slice(0, 80);
  try { globalThis.localStorage?.setItem(KEY_SNIP, JSON.stringify(bersih)); } catch {}
  return bersih;
}

export function semuaSnippet() {
  const pribadi = bacaSnippetPribadi();
  const peta = new Map();
  for (const s of SNIPPET_BAWAAN) peta.set(s.pemicu, s);
  for (const s of pribadi) peta.set(s.pemicu, { ...s, bawaan: false });
  return [...peta.values()];
}

export function kembangkanVariabel(isi, { now = new Date(), judul = '' } = {}) {
  const tgl = now.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const jam = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false });
  const hari = now.toLocaleDateString('id-ID', { weekday: 'long' });
  return String(isi || '')
    .replace(/\{\{tanggal\}\}/gi, tgl)
    .replace(/\{\{jam\}\}/gi, jam)
    .replace(/\{\{hari\}\}/gi, hari)
    .replace(/\{\{judul\}\}/gi, judul || tr('Tanpa judul'));
}

/**
 * Evaluasi string sebelum kursor. Jika diakhiri `<pemicu> ` (diikuti spasi),
 * kembalikan `{ pemicu, panjangGanti, hasil }` atau `null`.
 */
export function cocokkanExpander(teksSebelumKursor, opsi = {}) {
  const m = /(^|[\s(])(;[a-z0-9_-]{1,24}) $/i.exec(String(teksSebelumKursor || ''));
  if (!m) return null;
  const pemicu = m[2].toLowerCase();
  const sn = semuaSnippet().find(s => s.pemicu === pemicu);
  if (!sn) return null;
  const hasil = kembangkanVariabel(sn.isi, opsi);
  return { pemicu, panjangGanti: pemicu.length + 1, hasil };
}

/** Coba kembangkan snippet pada selection editor aktif (dipanggil saat event input). */
export function cobaExpandDiEditor(edEl) {
  const sel = globalThis.window?.getSelection?.();
  if (!sel || !sel.isCollapsed || !sel.rangeCount) return false;
  const range = sel.getRangeAt(0);
  const node = range.startContainer;
  if (!node || node.nodeType !== 3) return false;
  if (edEl && !edEl.contains(node)) return false;
  const sebelum = node.data.slice(0, range.startOffset);
  const note = (state.notes || []).find(x => x.id === state.openId);
  const cocok = cocokkanExpander(sebelum, { judul: note?.title || '' });
  if (!cocok) return false;

  const awal = range.startOffset - cocok.panjangGanti;
  const pengganti = cocok.hasil + ' ';
  node.data = node.data.slice(0, awal) + pengganti + node.data.slice(range.startOffset);
  const rBaru = document.createRange();
  rBaru.setStart(node, awal + pengganti.length);
  rBaru.collapse(true);
  sel.removeAllRanges();
  sel.addRange(rBaru);
  return true;
}

export function bukaManajerSnippet() {
  const render = () => {
    const semua = semuaSnippet();
    const rows = semua.map(s => `<div class="sn-row">
      <div class="sn-meta">
        <code class="sn-trig">${esc(s.pemicu)}</code>
        <span class="sn-val">${esc(s.isi)}</span>
      </div>
      ${s.bawaan
        ? `<span class="sn-tag">${esc(tr('Bawaan'))}</span>`
        : `<button type="button" class="hb-del" data-sn-del="${esc(s.pemicu)}" aria-label="${esc(tr('Hapus'))}">×</button>`}
    </div>`).join('');

    openPop(`<div class="rn-modal-box" style="max-width:480px;max-height:80vh;overflow:auto">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
        <h3 class="rn-modal-title" style="margin:0"><svg class="ico-sm" aria-hidden="true"><use href="#i-bolt"/></svg> ${esc(tr('Text Expander & Snippet'))}</h3>
        <button type="button" class="iconbtn" data-pop-close style="width:28px;height:28px"><svg class="ico"><use href="#i-x"/></svg></button>
      </div>
      <p style="font-size:12px;color:var(--muted);margin:6px 0 10px">${esc(tr('Ketik pemicu diawali titik koma (mis. ;tgl) lalu tekan Spasi di editor. Variabel: {{tanggal}}, {{jam}}, {{hari}}, {{judul}}.'))}</p>
      <div class="sn-form">
        <input type="text" class="in" id="sn-in-p" placeholder=";salam" style="width:110px;flex:none">
        <input type="text" class="in" id="sn-in-i" placeholder="${esc(tr('Teks hasil pengembangan…'))}" style="flex:1">
        <button type="button" class="btn btn-pri" id="sn-add" style="height:36px;flex:none">${esc(tr('Simpan'))}</button>
      </div>
      <div class="sn-list">${rows}</div>
    </div>`);

    const pop = document.getElementById('pop');
    if (!pop) return;
    pop.onclick = e => {
      if (e.target.closest('#sn-add')) {
        let p = String(document.getElementById('sn-in-p')?.value || '').trim().toLowerCase();
        const isi = String(document.getElementById('sn-in-i')?.value || '').trim();
        if (!p || !isi) { toast(tr('Isi pemicu dan teks snippet')); return; }
        if (!p.startsWith(';')) p = ';' + p;
        const cur = bacaSnippetPribadi().filter(x => x.pemicu !== p);
        cur.push({ pemicu: p, isi });
        simpanSnippetPribadi(cur);
        toast(tr('Snippet disimpan'));
        render();
        return;
      }
      const del = e.target.closest('[data-sn-del]');
      if (del) {
        const cur = bacaSnippetPribadi().filter(x => x.pemicu !== del.dataset.snDel);
        simpanSnippetPribadi(cur);
        toast(tr('Snippet dihapus'));
        render();
      }
    };
  };
  render();
}
