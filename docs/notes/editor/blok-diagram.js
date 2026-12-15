/* C3.7 · Blok Diagram dari Teks Offline (/diagram):
   Renderer SVG mandiri 100% lokal (tanpa dependensi eksternal / CDN):
   - Flowchart: "A[Mulai] --> B{Cek?} --> |Ya| C(Selesai)"
   - Mindmap: teks berindentasi (2 spasi) menjadi pohon cabang warna-warni
   - Timeline: "2026-01: Riset awal" / "Tahap 1: Desain"
   - Sequence: "User -> App: Kirim pesan" / "App --> User: Terkirim" */

import { esc } from '../../core/dom.js?v=20261215045449';
import { t as tr } from '../../core/i18n.js?v=20261215045449';

export const TIPE_DIAGRAM = Object.freeze(['flowchart', 'mindmap', 'timeline', 'sequence']);

export const TEMPLAT_DIAGRAM = Object.freeze({
  flowchart: `A[Ide Catatan] --> B{Perlu Riset?}\nB --> |Ya| C[Kumpulkan Sumber]\nB --> |Tidak| D[Tulis Draf]\nC --> D\nD --> E(Terbitkan)`,
  mindmap: `Rencana Proyek\n  Riset\n    Wawancara\n    Kompetitor\n  Pengembangan\n    Desain UI\n    Kode Inti\n  Peluncuran\n    Uji Beta`,
  timeline: `Minggu 1: Riset & Spesifikasi\nMinggu 2: Desain Prototipe\nMinggu 3: Pengembangan Inti\nMinggu 4: Uji & Rilis`,
  sequence: `Pengguna -> Hara: Ketik pertanyaan\nHara -> Mesin AI: Cari blok semantik\nMesin AI --> Hara: 3 blok relevan\nHara --> Pengguna: Ringkasan + sitasi`,
});

const WARNA_CABANG = ['#0A84FF', '#30D158', '#FF9F0A', '#BF5AF2', '#FF375F', '#5E5CE6'];

/* ---------- 1. FLOWCHART ---------- */
function parseNodeTok(tok) {
  const s = tok.trim();
  let m;
  if ((m = /^([a-zA-Z0-9_]+)\{([^}]+)\}$/.exec(s))) return { id: m[1], label: m[2].trim(), bentuk: 'diamond' };
  if ((m = /^([a-zA-Z0-9_]+)\(([^)]+)\)$/.exec(s))) return { id: m[1], label: m[2].trim(), bentuk: 'pill' };
  if ((m = /^([a-zA-Z0-9_]+)\[([^\]]+)\]$/.exec(s))) return { id: m[1], label: m[2].trim(), bentuk: 'box' };
  return { id: s, label: s, bentuk: 'box' };
}

export function parseFlowchart(teks) {
  const nodes = new Map();
  const edges = [];
  const tambahNode = raw => {
    const n = parseNodeTok(raw);
    if (!n.id) return null;
    if (!nodes.has(n.id)) nodes.set(n.id, n);
    else if (n.label !== n.id) {
      const lama = nodes.get(n.id);
      lama.label = n.label;
      lama.bentuk = n.bentuk;
    }
    return n.id;
  };
  for (const line of String(teks || '').split('\n')) {
    const s = line.trim();
    if (!s || s.startsWith('//') || s.startsWith('%%') || /^(graph|flowchart)\s+/i.test(s)) continue;
    /* Pecah rantai "A --> B --> C" */
    const segs = s.split(/\s*--+>\s*/);
    if (segs.length === 1) {
      tambahNode(segs[0]);
      continue;
    }
    let prevId = tambahNode(segs[0]);
    for (let i = 1; i < segs.length; i++) {
      let bagian = segs[i].trim();
      let label = '';
      const ml = /^\|([^|]+)\|\s*(.+)$/.exec(bagian);
      if (ml) { label = ml[1].trim(); bagian = ml[2].trim(); }
      const nextId = tambahNode(bagian);
      if (prevId && nextId) edges.push({ from: prevId, to: nextId, label });
      prevId = nextId;
    }
  }
  return { nodes: [...nodes.values()], edges };
}

function renderSvgFlowchart(teks) {
  const { nodes, edges } = parseFlowchart(teks);
  if (!nodes.length) return `<div class="diag-empty">${esc(tr('Tulis alur seperti: A[Mulai] --> B[Selesai]'))}</div>`;

  /* Hitung lapisan (level) topologis sederhana berbasis BFS */
  const inDeg = new Map(nodes.map(n => [n.id, 0]));
  const adj = new Map(nodes.map(n => [n.id, []]));
  for (const e of edges) {
    if (adj.has(e.from) && inDeg.has(e.to)) {
      adj.get(e.from).push(e.to);
      inDeg.set(e.to, inDeg.get(e.to) + 1);
    }
  }
  const level = new Map();
  const q = nodes.filter(n => inDeg.get(n.id) === 0).map(n => n.id);
  if (!q.length) q.push(nodes[0].id);
  for (const id of q) level.set(id, 0);
  let head = 0;
  while (head < q.length) {
    const cur = q[head++];
    const lv = level.get(cur) || 0;
    for (const nxt of (adj.get(cur) || [])) {
      if (!level.has(nxt) || level.get(nxt) < lv + 1) {
        if ((lv + 1) <= nodes.length) {
          level.set(nxt, lv + 1);
          q.push(nxt);
        }
      }
    }
  }
  for (const n of nodes) if (!level.has(n.id)) level.set(n.id, 0);

  const baris = new Map();
  for (const n of nodes) {
    const lv = level.get(n.id);
    if (!baris.has(lv)) baris.set(lv, []);
    baris.get(lv).push(n);
  }

  const nodeW = 136, nodeH = 40, gapX = 28, gapY = 44, pad = 24;
  const maksKol = Math.max(...[...baris.values()].map(a => a.length), 1);
  const totalW = Math.max(320, maksKol * nodeW + (maksKol - 1) * gapX + pad * 2);
  const pos = new Map();
  const lvs = [...baris.keys()].sort((a, b) => a - b);
  lvs.forEach((lv, rIdx) => {
    const arr = baris.get(lv);
    const rowW = arr.length * nodeW + (arr.length - 1) * gapX;
    const x0 = (totalW - rowW) / 2;
    const y = pad + rIdx * (nodeH + gapY);
    arr.forEach((n, cIdx) => {
      pos.set(n.id, { x: x0 + cIdx * (nodeW + gapX), y, cx: x0 + cIdx * (nodeW + gapX) + nodeW / 2, cy: y + nodeH / 2, n });
    });
  });
  const totalH = pad * 2 + lvs.length * nodeH + Math.max(0, lvs.length - 1) * gapY;

  const panahSvg = edges.map(e => {
    const a = pos.get(e.from), b = pos.get(e.to);
    if (!a || !b) return '';
    const x1 = a.cx, y1 = a.y + nodeH;
    const x2 = b.cx, y2 = b.y;
    const midY = (y1 + y2) / 2;
    const path = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${(y2 - 2).toFixed(1)}`;
    const lbl = e.label ? `<rect x="${((x1 + x2) / 2 - 22).toFixed(1)}" y="${(midY - 9).toFixed(1)}" width="44" height="17" rx="8" class="diag-elbl-bg"/>
      <text x="${((x1 + x2) / 2).toFixed(1)}" y="${(midY + 3).toFixed(1)}" text-anchor="middle" class="diag-elbl">${esc(e.label)}</text>` : '';
    return `<path d="${path}" fill="none" class="diag-edge" marker-end="url(#diag-arr)"/>${lbl}`;
  }).join('');

  const nodeSvg = nodes.map(n => {
    const p = pos.get(n.id);
    const lbl = n.label.length > 18 ? n.label.slice(0, 17) + '…' : n.label;
    if (n.bentuk === 'diamond') {
      const pts = `${p.cx},${p.y - 4} ${p.x + nodeW + 4},${p.cy} ${p.cx},${p.y + nodeH + 4} ${p.x - 4},${p.cy}`;
      return `<polygon points="${pts}" class="diag-node diag-diamond"/><text x="${p.cx}" y="${p.cy + 4}" text-anchor="middle" class="diag-txt">${esc(lbl)}</text>`;
    }
    const rx = n.bentuk === 'pill' ? 20 : 9;
    return `<rect x="${p.x}" y="${p.y}" width="${nodeW}" height="${nodeH}" rx="${rx}" class="diag-node${n.bentuk === 'pill' ? ' diag-pill' : ''}"/>
      <text x="${p.cx}" y="${p.cy + 4}" text-anchor="middle" class="diag-txt">${esc(lbl)}</text>`;
  }).join('');

  return `<svg class="diag-svg" viewBox="0 0 ${totalW} ${totalH}" role="img" aria-label="${esc(tr('Diagram alur'))}">
    <defs><marker id="diag-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" class="diag-arr-p"/>
    </marker></defs>
    ${panahSvg}${nodeSvg}
  </svg>`;
}

/* ---------- 2. MINDMAP ---------- */
function renderSvgMindmap(teks) {
  const baris = String(teks || '').split('\n').filter(l => l.trim());
  if (!baris.length) return `<div class="diag-empty">${esc(tr('Tulis topik utama di baris pertama, lalu indentasi 2 spasi untuk cabang.'))}</div>`;
  const items = baris.map((l, idx) => {
    const sp = l.match(/^(\s*)/)[1].replace(/\t/g, '  ').length;
    return { idx, depth: idx === 0 ? 0 : Math.max(1, Math.min(3, Math.ceil(sp / 2))), label: l.trim() };
  });
  /* Bangun pohon sederhana */
  const root = { ...items[0], children: [] };
  const stack = [root];
  for (let i = 1; i < items.length; i++) {
    const node = { ...items[i], children: [] };
    while (stack.length > 1 && stack[stack.length - 1].depth >= node.depth) stack.pop();
    stack[stack.length - 1].children.push(node);
    stack.push(node);
  }
  const daun = [];
  const hitungY = (node, branchIdx) => {
    node.branchIdx = branchIdx;
    if (!node.children.length) {
      node.y = 28 + daun.length * 36;
      daun.push(node);
      return node.y;
    }
    const ys = node.children.map((ch, i) => hitungY(ch, node.depth === 0 ? i : branchIdx));
    node.y = (ys[0] + ys[ys.length - 1]) / 2;
    return node.y;
  };
  hitungY(root, 0);

  const colX = [20, 178, 336, 480];
  const maksDepth = Math.max(...items.map(x => x.depth), 1);
  const W = colX[Math.min(maksDepth, 3)] + 148;
  const H = Math.max(120, daun.length * 36 + 34);

  const garis = [];
  const kotak = [];
  const gambar = node => {
    const x = colX[Math.min(node.depth, 3)];
    const w = 132, h = 28;
    const col = node.depth === 0 ? '#0A84FF' : WARNA_CABANG[node.branchIdx % WARNA_CABANG.length];
    const lbl = node.label.length > 17 ? node.label.slice(0, 16) + '…' : node.label;
    kotak.push(`<rect x="${x}" y="${(node.y - h / 2).toFixed(1)}" width="${w}" height="${h}" rx="${node.depth === 0 ? 14 : 8}" fill="${node.depth === 0 ? col : 'var(--bg-elev,#fff)'}" stroke="${col}" stroke-width="${node.depth === 0 ? 0 : 1.8}"/>
      <text x="${x + w / 2}" y="${(node.y + 4).toFixed(1)}" text-anchor="middle" class="diag-txt" style="${node.depth === 0 ? 'fill:#fff;font-weight:700' : ''}">${esc(lbl)}</text>`);
    for (const ch of node.children) {
      const x1 = x + w, y1 = node.y;
      const x2 = colX[Math.min(ch.depth, 3)], y2 = ch.y;
      const mx = (x1 + x2) / 2;
      const cCol = WARNA_CABANG[ch.branchIdx % WARNA_CABANG.length];
      garis.push(`<path d="M ${x1} ${y1.toFixed(1)} C ${mx} ${y1.toFixed(1)}, ${mx} ${y2.toFixed(1)}, ${x2} ${y2.toFixed(1)}" fill="none" stroke="${cCol}" stroke-width="1.8" opacity="0.75"/>`);
      gambar(ch);
    }
  };
  gambar(root);
  return `<svg class="diag-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(tr('Peta pikiran'))}">${garis.join('')}${kotak.join('')}</svg>`;
}

/* ---------- 3. TIMELINE ---------- */
function renderSvgTimeline(teks) {
  const items = String(teks || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const i = l.indexOf(':');
    return i > 0 ? { waktu: l.slice(0, i).trim(), isi: l.slice(i + 1).trim() } : { waktu: '', isi: l };
  });
  if (!items.length) return `<div class="diag-empty">${esc(tr('Tulis per baris: Waktu: Kegiatan'))}</div>`;
  const W = 440, rowH = 48, H = Math.max(90, items.length * rowH + 24);
  const xLine = 114;
  return `<svg class="diag-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(tr('Linimasa'))}">
    <line x1="${xLine}" y1="24" x2="${xLine}" y2="${H - 24}" stroke="var(--acc,#0A84FF)" stroke-width="2" opacity="0.35"/>
    ${items.map((it, idx) => {
      const y = 26 + idx * rowH;
      const col = WARNA_CABANG[idx % WARNA_CABANG.length];
      const wLbl = it.waktu.length > 14 ? it.waktu.slice(0, 13) + '…' : it.waktu;
      const iLbl = it.isi.length > 42 ? it.isi.slice(0, 41) + '…' : it.isi;
      return `<text x="${xLine - 14}" y="${y + 4}" text-anchor="end" class="diag-tl-w">${esc(wLbl)}</text>
        <circle cx="${xLine}" cy="${y}" r="6" fill="${col}" stroke="var(--bg,#fff)" stroke-width="2"/>
        <rect x="${xLine + 16}" y="${y - 15}" width="${W - xLine - 28}" height="30" rx="8" class="diag-node"/>
        <text x="${xLine + 26}" y="${y + 4}" class="diag-txt">${esc(iLbl)}</text>`;
    }).join('')}
  </svg>`;
}

/* ---------- 4. SEQUENCE ---------- */
function renderSvgSequence(teks) {
  const pesan = [];
  const aktor = [];
  const tambahAktor = a => { if (a && !aktor.includes(a)) aktor.push(a); };
  for (const line of String(teks || '').split('\n')) {
    const m = /^(.+?)\s*(--?>)\s*(.+?)\s*:\s*(.*)$/.exec(line.trim());
    if (!m) continue;
    const dari = m[1].trim(), putus = m[2].startsWith('--'), ke = m[3].trim(), teksP = m[4].trim();
    tambahAktor(dari); tambahAktor(ke);
    pesan.push({ dari, ke, putus, teks: teksP });
  }
  if (!aktor.length) return `<div class="diag-empty">${esc(tr('Tulis per baris: AktorA -> AktorB: Pesan'))}</div>`;
  const colW = 148, padX = 24;
  const W = Math.max(340, aktor.length * colW + padX * 2);
  const H = 76 + pesan.length * 42 + 20;
  const xAktor = new Map(aktor.map((a, i) => [a, padX + colW / 2 + i * colW]));

  const aktorSvg = aktor.map((a, i) => {
    const cx = xAktor.get(a);
    const col = WARNA_CABANG[i % WARNA_CABANG.length];
    return `<line x1="${cx}" y1="44" x2="${cx}" y2="${H - 12}" stroke="var(--line,rgba(128,128,128,.35))" stroke-dasharray="4 4"/>
      <rect x="${cx - 56}" y="12" width="112" height="30" rx="8" fill="var(--bg-elev,#fff)" stroke="${col}" stroke-width="1.8"/>
      <text x="${cx}" y="31" text-anchor="middle" class="diag-txt" style="font-weight:700">${esc(a.slice(0, 15))}</text>`;
  }).join('');

  const pesanSvg = pesan.map((p, idx) => {
    const x1 = xAktor.get(p.dari), x2 = xAktor.get(p.ke);
    const y = 76 + idx * 42;
    const mx = (x1 + x2) / 2;
    return `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" class="diag-edge"${p.putus ? ' stroke-dasharray="5 3"' : ''} marker-end="url(#diag-seq-arr)"/>
      <text x="${mx}" y="${y - 7}" text-anchor="middle" class="diag-elbl">${esc(p.teks.slice(0, 34))}</text>`;
  }).join('');

  return `<svg class="diag-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(tr('Diagram urutan'))}">
    <defs><marker id="diag-seq-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" class="diag-arr-p"/>
    </marker></defs>
    ${aktorSvg}${pesanSvg}
  </svg>`;
}

/** Render diagram SVG berdasarkan tipe & teks sumber. */
export function renderSvgDiagram(teks, tipe = 'flowchart') {
  const j = TIPE_DIAGRAM.includes(tipe) ? tipe : 'flowchart';
  if (j === 'mindmap') return renderSvgMindmap(teks);
  if (j === 'timeline') return renderSvgTimeline(teks);
  if (j === 'sequence') return renderSvgSequence(teks);
  return renderSvgFlowchart(teks);
}

export function renderHtmlBlokDiagram({ tipe = 'flowchart', kode = TEMPLAT_DIAGRAM.flowchart } = {}) {
  const j = TIPE_DIAGRAM.includes(tipe) ? tipe : 'flowchart';
  const label = { flowchart: tr('Alur'), mindmap: tr('Mindmap'), timeline: tr('Linimasa'), sequence: tr('Urutan') };
  return `<div class="diag-hd" contenteditable="false">
      <span class="diag-lbl">❖ ${esc(tr('Diagram'))}</span>
      <div class="diag-tabs">${TIPE_DIAGRAM.map(t =>
        `<button type="button" class="diag-tab${t === j ? ' on' : ''}" data-diag-tipe="${t}">${esc(label[t])}</button>`
      ).join('')}
        <button type="button" class="diag-tab" data-diag-edit>${esc(tr('Kode'))}</button>
      </div>
    </div>
    <div class="diag-body" data-diag-body contenteditable="false">${renderSvgDiagram(kode, j)}</div>
    <div class="diag-ed" data-diag-ed hidden contenteditable="false">
      <textarea class="diag-ta" data-diag-ta rows="5" spellcheck="false" placeholder="${esc(tr('Tulis sintaks diagram…'))}">${esc(kode)}</textarea>
    </div>`;
}
