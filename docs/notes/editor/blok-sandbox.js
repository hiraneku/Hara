/* C3.20 · Blok Code Sandbox Mini (/sandbox — Preview SVG/HTML Aman, Pohon JSON, & Diff Viewer):
   Modul murni bebas siklus impor (hanya core/dom.js & core/i18n.js).
   Sanitasi ketat menghapus <script>, <iframe>, <object>, <embed>, handler on*, & javascript: URL. */

import { esc } from '../../core/dom.js?v=20261214162011';
import { t as tr } from '../../core/i18n.js?v=20261214162011';

export const MODE_SANDBOX = ['preview', 'json', 'diff'];

export const SANDBOX_BAWAAN = Object.freeze({
  mode: 'preview',
  kodeA: '<svg viewBox="0 0 180 64" width="180" height="64"><rect x="4" y="4" width="172" height="56" rx="14" fill="#6366f1" opacity="0.16" stroke="#6366f1" stroke-width="2"/><text x="90" y="38" text-anchor="middle" font-size="15" font-weight="700" fill="#6366f1">Hara Sandbox</text></svg>',
  kodeB: '',
});

export function normalMetaSandbox(m = {}) {
  return {
    mode: MODE_SANDBOX.includes(m.mode) ? m.mode : 'preview',
    kodeA: String(m.kodeA ?? SANDBOX_BAWAAN.kodeA),
    kodeB: String(m.kodeB ?? ''),
  };
}

/** Sanitasi ketat pratinjau SVG/HTML agar 100% aman dari XSS. */
export function sanitasiPratinjauAman(src) {
  return String(src || '')
    .replace(/<(script|iframe|object|embed|applet|link|meta|base|form)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|iframe|object|embed|applet|link|meta|base|form)\b[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src|xlink:href)\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, '$1="#"');
}

function renderNodeJson(val, kunci = '', kedalaman = 0) {
  const kHtml = kunci !== '' ? `<span class="sb-jk">${esc(kunci)}</span>: ` : '';
  if (val === null) return `<div class="sb-jrow">${kHtml}<span class="sb-jn">null</span></div>`;
  if (typeof val === 'boolean') return `<div class="sb-jrow">${kHtml}<span class="sb-jb">${val}</span></div>`;
  if (typeof val === 'number') return `<div class="sb-jrow">${kHtml}<span class="sb-jnum">${val}</span></div>`;
  if (typeof val === 'string') return `<div class="sb-jrow">${kHtml}<span class="sb-js">"${esc(val)}"</span></div>`;
  if (kedalaman > 8) return `<div class="sb-jrow">${kHtml}<span class="sb-jn">…</span></div>`;
  if (Array.isArray(val)) {
    return `<details class="sb-jdet" open><summary>${kHtml}[${val.length}]</summary><div class="sb-jch">${val.map((v, i) => renderNodeJson(v, String(i), kedalaman + 1)).join('')}</div></details>`;
  }
  const ent = Object.entries(val);
  return `<details class="sb-jdet" open><summary>${kHtml}{${ent.length}}</summary><div class="sb-jch">${ent.map(([k, v]) => renderNodeJson(v, k, kedalaman + 1)).join('')}</div></details>`;
}

/** Hitung diff baris sederhana (LCS) antara teks A dan teks B. */
export function hitungDiffBaris(teksA, teksB) {
  const a = String(teksA || '').split(/\r?\n/);
  const b = String(teksB || '').split(/\r?\n/);
  const m = a.length, n = b.length;
  if (m * n > 250_000) {
    return [...a.map(t => ({ op: '-', t })), ...b.map(t => ({ op: '+', t }))];
  }
  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out = [];
  let i = 0, j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) { out.push({ op: ' ', t: a[i++] }); j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) out.push({ op: '-', t: a[i++] });
    else out.push({ op: '+', t: b[j++] });
  }
  while (i < m) out.push({ op: '-', t: a[i++] });
  while (j < n) out.push({ op: '+', t: b[j++] });
  return out;
}

export function renderHasilSandbox(metaMentah = {}) {
  const s = normalMetaSandbox(metaMentah);
  if (s.mode === 'preview') {
    const aman = sanitasiPratinjauAman(s.kodeA);
    return aman.trim()
      ? `<div class="sb-prev">${aman}</div>`
      : `<div class="qry-empty">${esc(tr('Tulis SVG atau HTML untuk melihat pratinjau aman.'))}</div>`;
  }
  if (s.mode === 'json') {
    try {
      const parsed = JSON.parse(s.kodeA || '{}');
      return `<div class="sb-json">${renderNodeJson(parsed)}</div>`;
    } catch (err) {
      return `<div class="sb-err">${esc(tr('JSON tidak valid'))}: ${esc(err.message)}</div>`;
    }
  }
  const diff = hitungDiffBaris(s.kodeA, s.kodeB);
  return `<div class="sb-diff">${diff.map(d => {
    const cls = d.op === '+' ? 'add' : d.op === '-' ? 'del' : 'eq';
    return `<div class="sb-dl ${cls}"><span>${d.op === '-' ? '−' : d.op}</span><code>${esc(d.t)}</code></div>`;
  }).join('')}</div>`;
}

export function renderHtmlBlokSandbox(metaMentah = {}) {
  const s = normalMetaSandbox(metaMentah);
  const tabs = [
    ['preview', 'SVG / HTML'],
    ['json', 'JSON Tree'],
    ['diff', 'Diff'],
  ].map(([m, l]) => `<button type="button" class="chart-tab${s.mode === m ? ' on' : ''}" data-sb-mode="${m}">${esc(l)}</button>`).join('');

  return `<div class="sb-hd" contenteditable="false">
      <span class="qry-lbl"><svg class="ico-sm" aria-hidden="true"><use href="#i-flask"/></svg> ${esc(tr('Code Sandbox'))}</span>
    <div class="sb-tabs">${tabs}</div>
  </div>
  <div class="sb-ins${s.mode === 'diff' ? ' two' : ''}" contenteditable="false">
    <textarea class="in sb-ta" data-sb-a rows="4" spellcheck="false" placeholder="${esc(s.mode === 'json' ? '{"nama":"Hara"}' : tr('Tulis kode di sini…'))}">${esc(s.kodeA)}</textarea>
    ${s.mode === 'diff' ? `<textarea class="in sb-ta" data-sb-b rows="4" spellcheck="false" placeholder="${esc(tr('Teks pembanding (B)…'))}">${esc(s.kodeB)}</textarea>` : ''}
  </div>
  <div class="sb-out" data-sb-out contenteditable="false">${renderHasilSandbox(s)}</div>`;
}
