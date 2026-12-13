/* C3.11 · Upgrade Knowledge Graph Interaktif (Force-Directed + Filter Ruang/Tag + Yatim + Tepi Semantik AI):
   - Layout fisika deterministik (tolak-menolak + pegas + gravitasi pusat) agar klaster catatan
     tersusun alami tanpa bertumpuk.
   - Tepi wikilink nyata (mengenali judul + alias catatan) DAN tepi kemiripan semantik AI
     (garis putus-putus ungu/biru, aktif otomatis + auto-download ONNX semantic-minilm senyap).
   - Filter Ruang (termasuk sub-ruang), Filter #Tag, pencarian instan, & sorotan/filter Catatan Yatim.
   - Ketuk simpul menampilkan pratinjau mini + tombol Buka Catatan (ketuk ganda langsung buka). */

import { state } from '../core/store.js?v=20261213161740';
import { flush } from '../core/autosave.js?v=20261213161740';
import { esc } from '../core/dom.js?v=20261213161740';
import { t as tr } from '../core/i18n.js?v=20261213161740';
import { terlihat } from './kunci.js?v=20261213161740';
import { daftarRuang, turunanRuang } from './ruang.js?v=20261213161740';
import { plainText, excerptOf } from './note-model.js?v=20261213161740';
import { pisahTautan } from './wikilink.js?v=20261213161740';
import { aliasCatatan } from './panels.js?v=20261213161740';
import { vektorSemantikLokal, similaritasKosinus } from './ai-semantik.js?v=20261213161740';
import { openNote } from './model.js?v=20261213161740';

function ekstrakWikilinkDariNote(n) {
  const hasil = [];
  const lihat = new Set();
  for (const b of (n.blocks || [])) {
    if (!b || !b.content || b.type === 'code' || b.type === 'divider') continue;
    for (const m of String(b.content).matchAll(/\[\[([^\]]+)\]\]/g)) {
      const p = pisahTautan(m[1]);
      if (p.halaman) continue;
      const j = (p.judul || '').trim().toLowerCase();
      if (j && !lihat.has(j)) { lihat.add(j); hasil.push(j); }
    }
  }
  return hasil;
}

/**
 * Bangun data Knowledge Graph lengkap secara murni (100% dapat diuji di Node):
 * Mengembalikan { nodes, edges, jumlahWikilink, jumlahSemantik, jumlahYatim, semuaTag, width, height }.
 */
export function bangunDataGraf(notes, opsi = {}) {
  const ruangList = Array.isArray(opsi.ruangList) ? opsi.ruangList : daftarRuang();
  const filterRuang = opsi.filterRuang || '';
  const filterTag = String(opsi.filterTag || '').trim().toLowerCase();
  const cari = String(opsi.cari || '').trim().toLowerCase();
  const hanyaYatim = !!opsi.hanyaYatim;
  const tampilSemantik = opsi.tampilSemantik !== false;
  const ambangSemantik = typeof opsi.ambangSemantik === 'number' ? opsi.ambangSemantik : 0.36;
  const aktifId = opsi.aktifId ?? state.openId ?? null;
  const W = opsi.width || 760;
  const H = opsi.height || 520;

  const ruangCakupan = filterRuang ? new Set(turunanRuang(filterRuang, ruangList)) : null;

  /* Kumpulkan tag unik dari semua catatan terlihat untuk filter UI */
  const tagSet = new Set();
  const semuaTerlihat = (Array.isArray(notes) ? notes : []).filter(n => n && !n.deletedAt && terlihat(n));
  for (const n of semuaTerlihat) {
    for (const t of (n.tags || [])) {
      const k = String(t || '').trim().toLowerCase();
      if (k) tagSet.add(k);
    }
  }

  let catatan = semuaTerlihat.filter(n => {
    if (ruangCakupan && !ruangCakupan.has(n.folderId)) return false;
    if (filterTag && !(n.tags || []).some(t => String(t).toLowerCase() === filterTag || String(t).toLowerCase().startsWith(filterTag + '/'))) {
      return false;
    }
    if (cari) {
      const cocokJudul = (n.title || '').toLowerCase().includes(cari);
      const cocokTag = (n.tags || []).some(t => ('#' + t).toLowerCase().includes(cari));
      const cocokAlias = aliasCatatan(n).some(a => a.toLowerCase().includes(cari));
      if (!cocokJudul && !cocokTag && !cocokAlias) return false;
    }
    return true;
  });

  /* Peta judul & alias -> catatan */
  const byIstilah = new Map();
  for (const n of catatan) {
    const j = String(n.title || '').trim().toLowerCase();
    if (j && !byIstilah.has(j)) byIstilah.set(j, n);
    for (const al of aliasCatatan(n)) {
      const k = al.toLowerCase();
      if (k && !byIstilah.has(k)) byIstilah.set(k, n);
    }
  }

  /* Hitung tepi wikilink terlebih dulu untuk mengetahui catatan yatim */
  const edgesRaw = [];
  const pasanganAda = new Set();
  const derajatWl = new Map(catatan.map(n => [n.id, 0]));

  for (const n of catatan) {
    for (const jTarget of ekstrakWikilinkDariNote(n)) {
      const target = byIstilah.get(jTarget);
      if (!target || target.id === n.id) continue;
      const key = n.id < target.id ? `${n.id}|${target.id}` : `${target.id}|${n.id}`;
      if (pasanganAda.has(key)) continue;
      pasanganAda.add(key);
      edgesRaw.push({ dari: n.id, ke: target.id, jenis: 'wikilink', skor: 1 });
      derajatWl.set(n.id, (derajatWl.get(n.id) || 0) + 1);
      derajatWl.set(target.id, (derajatWl.get(target.id) || 0) + 1);
    }
  }

  /* Filter opsional: hanya catatan yatim (derajat wikilink === 0) */
  if (hanyaYatim) {
    catatan = catatan.filter(n => (derajatWl.get(n.id) || 0) === 0);
  }

  const idSet = new Set(catatan.map(n => n.id));
  const edges = edgesRaw.filter(e => idSet.has(e.dari) && idSet.has(e.ke));
  const jumlahWikilink = edges.length;

  /* Tepi kemiripan semantik AI (garis putus-putus, dibatasi maks 2 tepi per catatan & 45 catatan pertama agar selalu 60 FPS) */
  let jumlahSemantik = 0;
  if (tampilSemantik && catatan.length >= 2) {
    const kandidat = catatan.slice(0, 45).map(n => ({
      n,
      vec: vektorSemantikLokal(`${n.title || ''} ${(n.tags || []).join(' ')} ${plainText(n).slice(0, 450)}`).vec,
    }));
    const batasPerNode = new Map();
    const semKandidat = [];
    for (let i = 0; i < kandidat.length; i++) {
      for (let j = i + 1; j < kandidat.length; j++) {
        const a = kandidat[i].n, b = kandidat[j].n;
        const key = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`;
        if (pasanganAda.has(key)) continue;
        const sim = similaritasKosinus(kandidat[i].vec, kandidat[j].vec);
        if (sim >= ambangSemantik) {
          semKandidat.push({ dari: a.id, ke: b.id, skor: Math.round(sim * 100) / 100 });
        }
      }
    }
    semKandidat.sort((a, b) => b.skor - a.skor);
    for (const s of semKandidat) {
      const ca = batasPerNode.get(s.dari) || 0;
      const cb = batasPerNode.get(s.ke) || 0;
      if (ca >= 2 || cb >= 2) continue;
      batasPerNode.set(s.dari, ca + 1);
      batasPerNode.set(s.ke, cb + 1);
      edges.push({ ...s, jenis: 'semantik' });
      jumlahSemantik++;
    }
  }

  /* Inisialisasi posisi melingkar deterministik lalu jalankan Force-Directed 36 iterasi */
  const nodes = catatan.map((n, i) => {
    const rad = catatan.length <= 1 ? 0 : Math.min(200, 95 + catatan.length * 5);
    const ang = -Math.PI / 2 + (2 * Math.PI * i) / Math.max(1, catatan.length);
    const deg = derajatWl.get(n.id) || 0;
    return {
      id: n.id,
      judul: String(n.title || '').trim() || tr('(tanpa judul)'),
      cuplikan: excerptOf(n, 95),
      tags: Array.isArray(n.tags) ? n.tags : [],
      aktif: n.id === aktifId,
      derajat: deg,
      yatim: deg === 0,
      x: W / 2 + rad * Math.cos(ang),
      y: H / 2 + rad * Math.sin(ang),
      vx: 0,
      vy: 0,
    };
  });

  const byId = new Map(nodes.map(nd => [nd.id, nd]));
  const iterasi = nodes.length > 1 ? 36 : 0;
  for (let it = 0; it < iterasi; it++) {
    /* 1. Gaya tolak antar semua pasangan simpul */
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j];
        let dx = b.x - a.x, dy = b.y - a.y;
        const d2 = dx * dx + dy * dy + 0.01;
        const dist = Math.sqrt(d2);
        const gaya = Math.min(22, 2600 / d2);
        const fx = (dx / dist) * gaya;
        const fy = (dy / dist) * gaya;
        a.vx -= fx; a.vy -= fy;
        b.vx += fx; b.vy += fy;
      }
    }
    /* 2. Gaya pegas tarik sepanjang tepi (wikilink lebih kuat dari semantik) */
    for (const e of edges) {
      const a = byId.get(e.dari), b = byId.get(e.ke);
      if (!a || !b) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const target = e.jenis === 'wikilink' ? 115 : 150;
      const k = e.jenis === 'wikilink' ? 0.055 : 0.022;
      const f = (dist - target) * k;
      const fx = (dx / dist) * f, fy = (dy / dist) * f;
      a.vx += fx; a.vy += fy;
      b.vx -= fx; b.vy -= fy;
    }
    /* 3. Gravitasi lembut ke tengah & redaman */
    for (const nd of nodes) {
      nd.vx = (nd.vx + (W / 2 - nd.x) * 0.018) * 0.72;
      nd.vy = (nd.vy + (H / 2 - nd.y) * 0.018) * 0.72;
      nd.x = Math.max(58, Math.min(W - 58, nd.x + nd.vx));
      nd.y = Math.max(36, Math.min(H - 36, nd.y + nd.vy));
    }
  }

  for (const nd of nodes) {
    nd.x = Math.round(nd.x);
    nd.y = Math.round(nd.y);
  }

  const jumlahYatim = nodes.filter(nd => nd.yatim).length;
  return {
    nodes,
    edges,
    jumlahWikilink,
    jumlahSemantik,
    jumlahYatim,
    semuaTag: [...tagSet].sort(),
    width: W,
    height: H,
  };
}

let sudahHangatGraf = false;
function hangatSemantikGrafOtomatis() {
  if (sudahHangatGraf || typeof window === 'undefined') return;
  sudahHangatGraf = true;
  import('../foto/ai-manajer.js?v=20261213161740').then(({ pastikanModelSiap }) => {
    pastikanModelSiap('semantic-minilm').catch(() => {});
  }).catch(() => {});
}

/** Buka modal Knowledge Graph Interaktif V2. */
export function bukaGrafCerdas() {
  document.getElementById('graf-modal')?.remove();
  hangatSemantikGrafOtomatis();

  const ruangList = daftarRuang();
  let filterRuang = '';
  let filterTag = '';
  let cari = '';
  let hanyaYatim = false;
  let tampilSemantik = true;
  let dipilihId = null;
  let zoom = 1;
  let panX = 0;
  let panY = 0;

  const awal = bangunDataGraf(state.notes || [], { ruangList });

  const overlay = document.createElement('div');
  overlay.id = 'graf-modal';
  overlay.className = 'sketsa-modal';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', tr('Peta Jaringan Catatan'));

  overlay.innerHTML = `<div class="sk-box">
    <div class="sk-top">
        <div class="sk-judul"><svg class="ico-sm" aria-hidden="true"><use href="#i-graph"/></svg> ${esc(tr('Peta Jaringan Catatan'))}</div>
      <button type="button" class="btn btn-sec" id="gf-tutup"><svg class="ico"><use href="#i-x"/></svg>${esc(tr('Tutup'))}</button>
    </div>
    <div class="gf-filter gf-filter-v2">
      <input type="search" class="in" id="gf-cari" placeholder="${esc(tr('Filter judul, alias, atau #tag…'))}">
      <select class="in" id="gf-ruang" style="max-width:136px">
        <option value="">${esc(tr('Semua ruang'))}</option>
        ${ruangList.map(r => `<option value="${esc(r.id)}">${esc(r.nama)}</option>`).join('')}
      </select>
      ${awal.semuaTag.length ? `<select class="in" id="gf-tag" style="max-width:124px">
        <option value="">${esc(tr('Semua tag'))}</option>
        ${awal.semuaTag.map(t => `<option value="${esc(t)}">#${esc(t)}</option>`).join('')}
      </select>` : ''}
      <button type="button" class="sk-tool on" id="gf-sem" aria-pressed="true">✦ ${esc(tr('AI Semantik'))}</button>
      <button type="button" class="sk-tool" id="gf-yatim" aria-pressed="false">${esc(tr('Yatim'))}</button>
    </div>
    <div class="gf-viewport" id="gf-viewport">
      <div class="gf-canvas" id="gf-canvas"></div>
      <div class="gf-preview" id="gf-preview" hidden></div>
    </div>
    <div class="sk-bar">
      <div class="sk-row" style="flex-wrap:wrap;gap:6px">
        <button type="button" class="sk-tool" id="gf-zout">−</button>
        <button type="button" class="sk-tool" id="gf-reset">100%</button>
        <button type="button" class="sk-tool" id="gf-zin">+</button>
        <span class="sk-spacer"></span>
        <span class="gf-info" id="gf-info"></span>
      </div>
    </div>
  </div>`;

  document.body.appendChild(overlay);
  const kanvas = overlay.querySelector('#gf-canvas');
  const viewport = overlay.querySelector('#gf-viewport');
  const infoEl = overlay.querySelector('#gf-info');
  const prevEl = overlay.querySelector('#gf-preview');
  let dataTerakhir = awal;

  const terapkanTransform = () => {
    kanvas.style.transform = `translate(${panX}px, ${panY}px) scale(${zoom})`;
  };

  const renderPreview = () => {
    if (!prevEl) return;
    const nd = dataTerakhir.nodes.find(x => x.id === dipilihId);
    if (!nd) { prevEl.hidden = true; return; }
    prevEl.hidden = false;
    prevEl.innerHTML = `<div class="gf-prev-h">
        <b>${esc(nd.judul)}</b>
        ${nd.yatim ? `<span class="gf-tag-yatim">${esc(tr('Yatim'))}</span>` : `<span class="rag-badge">${nd.derajat} ${esc(tr('tautan'))}</span>`}
      </div>
      <p class="gf-prev-s">${esc(nd.cuplikan || tr('(Catatan kosong)'))}</p>
      <div class="gf-prev-act">
        <button type="button" class="btn btn-sec" id="gf-prev-x">${esc(tr('Tutup'))}</button>
        <button type="button" class="btn btn-pri" data-gf-open="${esc(nd.id)}">${esc(tr('Buka catatan'))}</button>
      </div>`;
  };

  const renderGraf = () => {
    dataTerakhir = bangunDataGraf(state.notes || [], {
      ruangList, filterRuang, filterTag, cari, hanyaYatim, tampilSemantik,
    });
    const { nodes, edges, jumlahWikilink, jumlahSemantik, jumlahYatim, width: W, height: H } = dataTerakhir;
    const byId = new Map(nodes.map(nd => [nd.id, nd]));

    const garis = edges.map(e => {
      const a = byId.get(e.dari), b = byId.get(e.ke);
      if (!a || !b) return '';
      if (e.jenis === 'semantik') {
        return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#BF5AF2" stroke-width="1.5" stroke-dasharray="5 4" opacity="0.65"/>`;
      }
      return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="var(--accent,#0A84FF)" stroke-width="1.7" opacity="0.72"/>`;
    }).join('');

    kanvas.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="position:absolute;inset:0;pointer-events:none">${garis}</svg>` +
      nodes.map(nd => {
        const cls = ['gf-node'];
        if (nd.aktif) cls.push('me');
        if (nd.yatim) cls.push('yatim');
        if (nd.id === dipilihId) cls.push('sel');
        return `<button type="button" class="${cls.join(' ')}" data-gf-buka="${esc(nd.id)}" style="left:${nd.x}px;top:${nd.y}px">${esc(nd.judul.slice(0, 22))}</button>`;
      }).join('');

    if (infoEl) {
      infoEl.textContent = `${nodes.length} ${tr('catatan')} · ${jumlahWikilink} ${tr('tautan')} · ${jumlahSemantik} AI · ${jumlahYatim} ${tr('yatim')}`;
    }
    terapkanTransform();
    renderPreview();
  };

  /* Geser (pan) & zoom wheel */
  let geser = null;
  viewport.addEventListener('pointerdown', e => {
    if (e.target.closest('[data-gf-buka],#gf-preview')) return;
    geser = { x0: e.clientX - panX, y0: e.clientY - panY };
  });
  viewport.addEventListener('pointermove', e => {
    if (!geser) return;
    panX = e.clientX - geser.x0;
    panY = e.clientY - geser.y0;
    terapkanTransform();
  });
  viewport.addEventListener('pointerup', () => { geser = null; });
  viewport.addEventListener('pointercancel', () => { geser = null; });
  viewport.addEventListener('wheel', e => {
    e.preventDefault();
    const faktor = e.deltaY < 0 ? 1.1 : 0.9;
    zoom = Math.max(0.45, Math.min(2.6, +(zoom * faktor).toFixed(2)));
    terapkanTransform();
  }, { passive: false });

  overlay.querySelector('#gf-cari')?.addEventListener('input', e => { cari = e.target.value; renderGraf(); });
  overlay.querySelector('#gf-ruang')?.addEventListener('change', e => { filterRuang = e.target.value; renderGraf(); });
  overlay.querySelector('#gf-tag')?.addEventListener('change', e => { filterTag = e.target.value; renderGraf(); });

  overlay.addEventListener('click', async e => {
    const openBtn = e.target.closest('[data-gf-open]');
    if (openBtn) {
      const id = openBtn.dataset.gfOpen;
      overlay.remove();
      await flush();
      openNote(id);
      return;
    }
    const ndBtn = e.target.closest('[data-gf-buka]');
    if (ndBtn) {
      const id = ndBtn.dataset.gfBuka;
      if (dipilihId === id) {
        /* Ketuk kedua kali langsung membuka catatan */
        overlay.remove();
        await flush();
        openNote(id);
      } else {
        dipilihId = id;
        renderGraf();
      }
      return;
    }
    if (e.target.closest('#gf-prev-x')) { dipilihId = null; renderGraf(); return; }
    if (e.target.closest('#gf-sem')) {
      tampilSemantik = !tampilSemantik;
      const b = overlay.querySelector('#gf-sem');
      b?.classList.toggle('on', tampilSemantik);
      b?.setAttribute('aria-pressed', String(tampilSemantik));
      renderGraf();
      return;
    }
    if (e.target.closest('#gf-yatim')) {
      hanyaYatim = !hanyaYatim;
      const b = overlay.querySelector('#gf-yatim');
      b?.classList.toggle('on', hanyaYatim);
      b?.setAttribute('aria-pressed', String(hanyaYatim));
      renderGraf();
      return;
    }
    if (e.target.closest('#gf-zin')) { zoom = Math.min(2.6, +(zoom + 0.25).toFixed(2)); terapkanTransform(); }
    else if (e.target.closest('#gf-zout')) { zoom = Math.max(0.45, +(zoom - 0.25).toFixed(2)); terapkanTransform(); }
    else if (e.target.closest('#gf-reset')) { zoom = 1; panX = 0; panY = 0; terapkanTransform(); }
    else if (e.target.closest('#gf-tutup') || e.target === overlay) overlay.remove();
  });

  renderGraf();
}
