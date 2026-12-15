/* C3.12 · Mesin Mindmap Instan dari Outline Catatan (100% Offline, Interaktif):
   - Mengubah struktur Judul -> Heading (H1–H3) -> Daftar/To-Do/Toggle menjadi
     peta pikiran SVG penuh warna dengan kurva Bézier halus.
   - Mendukung lipat/buka cabang 1-ketuk, zoom & geser (pan + pinch), klik ganda /
     tombol lompat langsung ke blok di editor, serta ekspor SVG & PNG offline. */

import { state } from '../core/store.js?v=20261215135429';
import { esc } from '../core/dom.js?v=20261215135429';
import { toast } from '../core/toast.js?v=20261215135429';
import { t as tr } from '../core/i18n.js?v=20261215135429';
import { simpanBerkasPerangkat } from '../core/unduh-berkas.js?v=20261215135429';

const PALET = ['#0A84FF', '#30D158', '#FF9F0A', '#BF5AF2', '#FF375F', '#5E5CE6', '#00B8D9'];

const stripHtml = s => String(s || '')
  .replace(/<br\s*\/?>/gi, ' ')
  .replace(/<[^>]*>/g, '')
  .replace(/&nbsp;/gi, ' ')
  .replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/\s+/g, ' ')
  .trim();

/**
 * Bangun pohon hierarki Mindmap dari sebuah catatan.
 * Setiap simpul: { id, bid, label, level, tipe, checked, children: [] }
 */
export function bangunPohonOutline(note) {
  const root = {
    id: 'mm-root',
    bid: '',
    label: String(note?.title || '').trim() || tr('Tanpa judul'),
    level: 0,
    tipe: 'root',
    checked: false,
    children: [],
  };
  const blocks = Array.isArray(note?.blocks) ? note.blocks : [];
  const stack = [root];
  let seq = 1;

  const tambahKeLevel = (level, node) => {
    while (stack.length > 1 && stack[stack.length - 1].level >= level) stack.pop();
    stack[stack.length - 1].children.push(node);
    stack.push(node);
  };

  let punyaStruktur = false;
  for (const b of blocks) {
    if (!b || b.type === 'divider' || b.type === 'image') continue;
    if (b.type === 'heading') {
      const lbl = stripHtml(b.content);
      if (!lbl) continue;
      punyaStruktur = true;
      const lv = Math.max(1, Math.min(3, Number(b.meta?.level) || 2));
      tambahKeLevel(lv, { id: `mm-${seq++}`, bid: b.id || '', label: lbl, level: lv, tipe: 'heading', checked: false, children: [] });
    } else if (b.type === 'bullet' || b.type === 'ordered-list' || b.type === 'todo') {
      const lbl = stripHtml(b.content);
      if (!lbl) continue;
      punyaStruktur = true;
      const ind = Math.max(0, Math.floor((Number(b.meta?.indent) || 0) / 20));
      const lv = Math.min(6, 4 + ind);
      tambahKeLevel(lv, {
        id: `mm-${seq++}`,
        bid: b.id || '',
        label: lbl,
        level: lv,
        tipe: b.type,
        checked: !!b.meta?.checked,
        children: [],
      });
    } else if (b.type === 'toggle') {
      const lbl = String(b.meta?.summary || '').trim() || stripHtml(b.content).slice(0, 60);
      if (!lbl) continue;
      punyaStruktur = true;
      const node = { id: `mm-${seq++}`, bid: b.id || '', label: lbl, level: 3, tipe: 'toggle', checked: false, children: [] };
      tambahKeLevel(3, node);
      const isi = stripHtml(b.content);
      if (isi && isi !== lbl) {
        node.children.push({ id: `mm-${seq++}`, bid: b.id || '', label: isi.slice(0, 72), level: 4, tipe: 'paragraph', checked: false, children: [] });
      }
    }
  }

  /* Fallback cerdas: jika catatan belum punya Heading/daftar, pecah paragraf utama jadi cabang */
  if (!punyaStruktur) {
    for (const b of blocks) {
      const teks = stripHtml(b?.content || '');
      if (!teks || teks.length < 3) continue;
      root.children.push({
        id: `mm-${seq++}`,
        bid: b.id || '',
        label: teks.length > 68 ? teks.slice(0, 65) + '…' : teks,
        level: 1,
        tipe: b.type || 'paragraph',
        checked: false,
        children: [],
      });
      if (root.children.length >= 16) break;
    }
  }

  return root;
}

function hitungSemuaTurunan(node) {
  let n = 0;
  for (const ch of node.children) n += 1 + hitungSemuaTurunan(ch);
  return n;
}

/** Hitung posisi (x, y) seluruh simpul yang terlihat dan kembalikan SVG + dimensi. */
export function renderSvgMindmapInteraktif(pohon, opsi = {}) {
  const terlipat = opsi.terlipat instanceof Set ? opsi.terlipat : new Set();
  const terpilihId = opsi.terpilihId || '';
  const modeEkspor = !!opsi.modeEkspor;

  const colW = 192;
  const nodeW = 152;
  const nodeH = 34;
  const gapY = 44;
  const padX = 28;
  const padY = 28;

  const simpul = [];
  const kurva = [];
  let daunIdx = 0;
  let maksCol = 0;

  const tata = (node, col, branchIdx) => {
    maksCol = Math.max(maksCol, col);
    const dilipat = terlipat.has(node.id) && node.children.length > 0;
    const anakTerlihat = dilipat ? [] : node.children;
    const x = padX + col * colW;
    let y;

    if (!anakTerlihat.length) {
      y = padY + nodeH / 2 + daunIdx * gapY;
      daunIdx++;
    } else {
      const ys = anakTerlihat.map((ch, i) => tata(ch, col + 1, col === 0 ? i : branchIdx));
      y = (ys[0] + ys[ys.length - 1]) / 2;
      for (let i = 0; i < anakTerlihat.length; i++) {
        const ch = anakTerlihat[i];
        const cCol = PALET[(col === 0 ? i : branchIdx) % PALET.length];
        const x1 = x + nodeW;
        const x2 = padX + (col + 1) * colW;
        const mx = (x1 + x2) / 2;
        kurva.push(`<path d="M ${x1} ${y.toFixed(1)} C ${mx} ${y.toFixed(1)}, ${mx} ${ch._y.toFixed(1)}, ${x2} ${ch._y.toFixed(1)}" fill="none" stroke="${cCol}" stroke-width="2" opacity="0.72"/>`);
      }
    }
    node._y = y;
    simpul.push({
      node, x, y, col,
      warna: col === 0 ? '#0A84FF' : PALET[branchIdx % PALET.length],
      dilipat,
      jmlTersembunyi: dilipat ? hitungSemuaTurunan(node) : 0,
    });
    return y;
  };

  tata(pohon, 0, 0);

  const W = Math.max(420, padX * 2 + (maksCol + 1) * colW);
  const H = Math.max(220, padY * 2 + Math.max(1, daunIdx) * gapY);

  const fillBg = modeEkspor ? '#ffffff' : 'var(--surface,#ffffff)';
  const fillTeks = modeEkspor ? '#1c1c1e' : 'var(--text,#1c1c1e)';
  const fontFam = '-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif';

  const nodeSvg = simpul.map(s => {
    const n = s.node;
    const prefix = n.tipe === 'todo' ? (n.checked ? '☑ ' : '☐ ') : '';
    const mentah = prefix + n.label;
    const lbl = mentah.length > 20 ? mentah.slice(0, 19) + '…' : mentah;
    const isRoot = s.col === 0;
    const isSel = n.id === terpilihId;
    const rectFill = isRoot ? s.warna : fillBg;
    const strokeW = isRoot ? 0 : (isSel ? 2.8 : 1.7);
    const txtFill = isRoot ? '#ffffff' : fillTeks;
    const rx = isRoot ? 17 : 10;

    const lencanaLipat = n.children.length > 0 && !isRoot
      ? `<g class="mm-fold" data-mm-fold="${esc(n.id)}" style="cursor:pointer">
          <circle cx="${s.x + nodeW + 10}" cy="${s.y.toFixed(1)}" r="9" fill="${s.dilipat ? s.warna : fillBg}" stroke="${s.warna}" stroke-width="1.5"/>
          <text x="${s.x + nodeW + 10}" y="${(s.y + 3.5).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" font-family="${fontFam}" fill="${s.dilipat ? '#fff' : s.warna}">${s.dilipat ? '+' + s.jmlTersembunyi : '−'}</text>
        </g>`
      : '';

    return `<g class="mm-node${isSel ? ' sel' : ''}" data-mm-id="${esc(n.id)}" data-mm-bid="${esc(n.bid)}" style="cursor:pointer">
      <rect x="${s.x}" y="${(s.y - nodeH / 2).toFixed(1)}" width="${nodeW}" height="${nodeH}" rx="${rx}" fill="${rectFill}" stroke="${s.warna}" stroke-width="${strokeW}"/>
      <text x="${s.x + nodeW / 2}" y="${(s.y + 4).toFixed(1)}" text-anchor="middle" font-size="${isRoot ? 12.5 : 11.5}" font-weight="${isRoot ? 700 : 500}" font-family="${fontFam}" fill="${txtFill}">${esc(lbl)}</text>
    </g>${lencanaLipat}`;
  }).join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" class="mm-svg" role="img" aria-label="${esc(tr('Mindmap Catatan'))}">
    ${modeEkspor ? `<rect width="100%" height="100%" fill="#ffffff"/>` : ''}
    ${kurva.join('')}${nodeSvg}
  </svg>`;

  return { svg, width: W, height: H, jumlahSimpul: simpul.length };
}

/** Buka modal Mindmap Instan interaktif untuk catatan aktif (atau catatan yang diberikan). */
export function bukaMindmapCatatan(note = null) {
  const n = note || (state.notes || []).find(x => x.id === state.openId);
  if (!n) { toast(tr('Buka sebuah catatan terlebih dahulu')); return; }

  document.getElementById('mm-modal')?.remove();
  const pohon = bangunPohonOutline(n);
  const terlipat = new Set();
  let terpilihId = 'mm-root';
  let terpilihBid = '';
  let zoom = 1;
  let panX = 18;
  let panY = 18;

  const overlay = document.createElement('div');
  overlay.id = 'mm-modal';
  overlay.className = 'sketsa-modal';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', tr('Mindmap Catatan'));

  overlay.innerHTML = `<div class="sk-box">
    <div class="sk-top">
      <div class="sk-judul"><svg class="ico-sm" aria-hidden="true"><use href="#i-brain"/></svg> ${esc(tr('Mindmap'))}: ${esc((n.title || tr('Tanpa judul')).slice(0, 32))}</div>
      <button type="button" class="btn btn-sec" id="mm-tutup"><svg class="ico"><use href="#i-x"/></svg>${esc(tr('Tutup'))}</button>
    </div>
    <div class="gf-viewport mm-vp" id="mm-vp">
      <div class="mm-stage" id="mm-stage"></div>
    </div>
    <div class="sk-bar">
      <div class="sk-row" style="flex-wrap:wrap;gap:6px">
        <button type="button" class="sk-tool" id="mm-zout">−</button>
        <button type="button" class="sk-tool" id="mm-reset">100%</button>
        <button type="button" class="sk-tool" id="mm-zin">+</button>
        <button type="button" class="sk-tool" id="mm-lipat-semua">${esc(tr('Lipat cabang'))}</button>
        <button type="button" class="sk-tool" id="mm-buka-semua">${esc(tr('Buka semua'))}</button>
        <button type="button" class="sk-tool" id="mm-lompat" hidden>↗ ${esc(tr('Lompat ke blok'))}</button>
        <span class="sk-spacer"></span>
        <button type="button" class="sk-tool" id="mm-svg">SVG</button>
        <button type="button" class="sk-tool" id="mm-png">PNG</button>
      </div>
    </div>
  </div>`;

  document.body.appendChild(overlay);
  const stage = overlay.querySelector('#mm-stage');
  const vp = overlay.querySelector('#mm-vp');
  const btnLompat = overlay.querySelector('#mm-lompat');

  const terapkanTf = () => {
    stage.style.transform = `translate(${panX}px, ${panY}px) scale(${zoom})`;
  };

  const render = () => {
    const { svg } = renderSvgMindmapInteraktif(pohon, { terlipat, terpilihId });
    stage.innerHTML = svg;
    if (btnLompat) btnLompat.hidden = !terpilihBid;
    terapkanTf();
  };

  /* Geser (pan) + zoom wheel */
  let geser = null;
  vp.addEventListener('pointerdown', e => {
    if (e.target.closest('.mm-node,.mm-fold')) return;
    geser = { x0: e.clientX - panX, y0: e.clientY - panY };
  });
  vp.addEventListener('pointermove', e => {
    if (!geser) return;
    panX = e.clientX - geser.x0;
    panY = e.clientY - geser.y0;
    terapkanTf();
  });
  vp.addEventListener('pointerup', () => { geser = null; });
  vp.addEventListener('pointercancel', () => { geser = null; });
  vp.addEventListener('wheel', e => {
    e.preventDefault();
    const faktor = e.deltaY < 0 ? 1.1 : 0.9;
    zoom = Math.max(0.4, Math.min(2.6, +(zoom * faktor).toFixed(2)));
    terapkanTf();
  }, { passive: false });

  const namaBerkas = (n.title || 'mindmap').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 32) || 'mindmap';

  overlay.addEventListener('click', async e => {
    const fold = e.target.closest('.mm-fold');
    if (fold) {
      const id = fold.getAttribute('data-mm-fold');
      if (id) {
        if (terlipat.has(id)) terlipat.delete(id);
        else terlipat.add(id);
        render();
      }
      return;
    }
    const nd = e.target.closest('.mm-node');
    if (nd) {
      terpilihId = nd.getAttribute('data-mm-id') || '';
      terpilihBid = nd.getAttribute('data-mm-bid') || '';
      render();
      return;
    }
    if (e.target.closest('#mm-lompat') && terpilihBid) {
      const bid = terpilihBid;
      overlay.remove();
      import('./lompat-tautan.js?v=20261215135429').then(({ lompatKe }) => lompatKe(n.id, bid)).catch(() => {});
      return;
    }
    if (e.target.closest('#mm-zout')) { zoom = Math.max(0.4, +(zoom - 0.2).toFixed(2)); terapkanTf(); }
    else if (e.target.closest('#mm-zin')) { zoom = Math.min(2.6, +(zoom + 0.2).toFixed(2)); terapkanTf(); }
    else if (e.target.closest('#mm-reset')) { zoom = 1; panX = 18; panY = 18; terapkanTf(); }
    else if (e.target.closest('#mm-lipat-semua')) {
      pohon.children.forEach(c => { if (c.children.length) terlipat.add(c.id); });
      render();
    } else if (e.target.closest('#mm-buka-semua')) {
      terlipat.clear();
      render();
    } else if (e.target.closest('#mm-svg')) {
      const { svg } = renderSvgMindmapInteraktif(pohon, { terlipat, modeEkspor: true });
      await simpanBerkasPerangkat(new Blob([svg], { type: 'image/svg+xml' }), `${namaBerkas}.svg`);
      toast(tr('Mindmap SVG diunduh'));
    } else if (e.target.closest('#mm-png')) {
      const { svg, width, height } = renderSvgMindmapInteraktif(pohon, { terlipat, modeEkspor: true });
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
      const img = new Image();
      img.onload = async () => {
        const c = document.createElement('canvas');
        c.width = width * 2;
        c.height = height * 2;
        const ctx = c.getContext('2d');
        ctx.scale(2, 2);
        ctx.drawImage(img, 0, 0);
        URL.revokeObjectURL(url);
        c.toBlob(async blob => {
          if (blob) {
            await simpanBerkasPerangkat(blob, `${namaBerkas}.png`);
            toast(tr('Mindmap PNG diunduh'));
          }
        }, 'image/png');
      };
      img.onerror = () => { URL.revokeObjectURL(url); toast(tr('Gagal mengekspor PNG')); };
      img.src = url;
    } else if (e.target.closest('#mm-tutup') || e.target === overlay) {
      overlay.remove();
    }
  });

  render();
}
