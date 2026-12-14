/* C3.22 · Mesin Presentasi Slide Otomatis dari Catatan:
   Memecah catatan menjadi slide layar penuh per Heading (H1/H2) atau garis pemisah (---).
   Mendukung navigasi keyboard (←/→/Space/Esc), swipe sentuh, Laser Pointer sentuh/mouse,
   & Catatan Pembicara (Speaker Notes dari blok quote/callout). */

import { state } from '../core/store.js?v=20261214161051';
import { esc } from '../core/dom.js?v=20261214161051';
import { toast } from '../core/toast.js?v=20261214161051';
import { t as tr } from '../core/i18n.js?v=20261214161051';
import { terlihat } from './kunci.js?v=20261214161051';
import { blockToHtml } from './note-model.js?v=20261214161051';

const stripHtml = s => String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * Pecah catatan menjadi array slide: [{ judul, blokHtml[], catatanPembicara[] }].
 * Slide 1 selalu memuat judul catatan bila belum ada heading pembuka.
 */
export function bangunSlideDariCatatan(note) {
  if (!note) return [];
  const blocks = Array.isArray(note.blocks) ? note.blocks : [];
  const slides = [];
  let cur = {
    judul: String(note.title || '').trim() || tr('Tanpa judul'),
    blok: [],
    notes: [],
  };

  const dorong = () => {
    if (cur.judul || cur.blok.length || cur.notes.length) slides.push(cur);
  };

  for (const b of blocks) {
    if (!b) continue;
    if (b.type === 'divider') {
      dorong();
      cur = { judul: '', blok: [], notes: [] };
      continue;
    }
    if (b.type === 'heading' && (b.meta?.level === 1 || b.meta?.level === 2)) {
      if (cur.blok.length || (slides.length > 0 && cur.judul)) {
        dorong();
        cur = { judul: stripHtml(b.content), blok: [], notes: [] };
      } else {
        cur.judul = stripHtml(b.content) || cur.judul;
      }
      continue;
    }
    if (b.type === 'callout' || b.type === 'quote') {
      const t = stripHtml(b.content);
      if (t) cur.notes.push(t);
    }
    cur.blok.push(b);
  }
  dorong();
  return slides.length ? slides : [{ judul: String(note.title || '').trim() || tr('Tanpa judul'), blok: [], notes: [] }];
}

export function bukaPresentasi(note = null) {
  const n = note || (state.notes || []).find(x => x.id === state.openId);
  if (!n || !terlihat(n)) {
    toast(tr('Buka catatan dulu'));
    return;
  }
  const slides = bangunSlideDariCatatan(n);
  let idx = 0;
  let laserOn = false;
  let notesOn = false;

  const ov = document.createElement('div');
  ov.className = 'pr-ov';
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-modal', 'true');
  ov.setAttribute('aria-label', tr('Mode Presentasi'));
  document.body.appendChild(ov);

  const render = () => {
    const s = slides[idx] || slides[0];
    const pct = Math.round(((idx + 1) / slides.length) * 100);
    const bodyHtml = s.blok.map(b => blockToHtml(b)).join('');
    ov.innerHTML = `<div class="pr-bar">
        <span class="pr-cnt">${idx + 1} / ${slides.length}</span>
        <div class="pr-tools">
        <button type="button" class="chart-tab${laserOn ? ' on' : ''}" data-pr-laser><svg class="ico-sm" aria-hidden="true"><use href="#i-record"/></svg> ${esc(tr('Laser'))}</button>
        <button type="button" class="chart-tab${notesOn ? ' on' : ''}" data-pr-notes><svg class="ico-sm" aria-hidden="true"><use href="#i-note"/></svg> ${esc(tr('Catatan pembicara'))}</button>
          <button type="button" class="chart-tab" data-pr-close>✕ ${esc(tr('Keluar'))}</button>
        </div>
      </div>
      <div class="pr-prog"><i style="width:${pct}%"></i></div>
      <div class="pr-stage" data-pr-stage>
        <div class="pr-slide">
          ${s.judul ? `<h1 class="pr-h">${esc(s.judul)}</h1>` : ''}
          <div class="pr-b">${bodyHtml || `<p class="pr-empty">${esc(tr('Slide kosong'))}</p>`}</div>
        </div>
        <div class="pr-laser-dot" data-pr-dot hidden></div>
      </div>
      ${notesOn ? `<div class="pr-spk"><b>${esc(tr('Catatan pembicara'))}:</b> ${s.notes.length ? esc(s.notes.join(' · ')) : esc(tr('Tambahkan blok Kutipan atau Callout untuk catatan pembicara.'))}</div>` : ''}
      <div class="pr-nav">
        <button type="button" class="btn btn-sec" data-pr-prev${idx === 0 ? ' disabled' : ''}>← ${esc(tr('Sebelumnya'))}</button>
        <button type="button" class="btn btn-pri" data-pr-next${idx >= slides.length - 1 ? ' disabled' : ''}>${esc(tr('Berikutnya'))} →</button>
      </div>`;
    ov.querySelectorAll('.pr-b [contenteditable]').forEach(el => el.setAttribute('contenteditable', 'false'));
  };

  const tutup = () => {
    document.removeEventListener('keydown', onKey);
    ov.remove();
  };

  const pindah = delta => {
    const next = Math.max(0, Math.min(slides.length - 1, idx + delta));
    if (next !== idx) { idx = next; render(); }
  };

  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); tutup(); }
    else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); pindah(1); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); pindah(-1); }
  };
  document.addEventListener('keydown', onKey);

  let touchX = 0;
  ov.addEventListener('touchstart', e => {
    if (e.touches[0]) touchX = e.touches[0].clientX;
  }, { passive: true });
  ov.addEventListener('touchend', e => {
    if (laserOn || !e.changedTouches[0]) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 48) pindah(dx < 0 ? 1 : -1);
  }, { passive: true });

  const gerakLaser = (cx, cy) => {
    if (!laserOn) return;
    const stage = ov.querySelector('[data-pr-stage]');
    const dot = ov.querySelector('[data-pr-dot]');
    if (!stage || !dot) return;
    const r = stage.getBoundingClientRect();
    dot.hidden = false;
    dot.style.left = `${cx - r.left}px`;
    dot.style.top = `${cy - r.top}px`;
  };
  ov.addEventListener('pointermove', e => gerakLaser(e.clientX, e.clientY));
  ov.addEventListener('pointerleave', () => {
    const dot = ov.querySelector('[data-pr-dot]');
    if (dot) dot.hidden = true;
  });

  ov.onclick = e => {
    if (e.target.closest('[data-pr-close]')) { tutup(); return; }
    if (e.target.closest('[data-pr-prev]')) { pindah(-1); return; }
    if (e.target.closest('[data-pr-next]')) { pindah(1); return; }
    if (e.target.closest('[data-pr-laser]')) { laserOn = !laserOn; render(); return; }
    if (e.target.closest('[data-pr-notes]')) { notesOn = !notesOn; render(); }
  };

  render();
}
