/* C3.3 · Smart Inbox, Tangkap Cepat (Quick Capture) & Triage:
   - Tangkap ide, to-do, atau tautan dalam 2 detik ke Inbox (ditandai tag #inbox).
   - Mode Triage Inbox 1-ketuk: Pindah ke Ruang, Gabung ke Catatan yang Ada,
     Jadikan Tugas di Catatan, Buka Penuh, atau Selesai (keluarkan dari Inbox). */

import { state, save } from '../core/store.js?v=20261214160244';
import { esc } from '../core/dom.js?v=20261214160244';
import { toast } from '../core/toast.js?v=20261214160244';
import { t as tr } from '../core/i18n.js?v=20261214160244';
import { makeNote, makeBlock, excerptOf, touch } from './note-model.js?v=20261214160244';
import { terlihat } from './kunci.js?v=20261214160244';
import { daftarRuang, pindahkanCatatanKeRuang } from './ruang.js?v=20261214160244';
import { openPop, closeAll, pop } from './menus/pop.js?v=20261214160244';
import { tautanAman } from './url-aman.js?v=20261214160244';

export const TAG_INBOX = 'inbox';

export function adalahCatatanInbox(n) {
  if (!n || n.deletedAt || !terlihat(n)) return false;
  return Array.isArray(n.tags) && n.tags.some(t => String(t).toLowerCase() === TAG_INBOX);
}

/** Daftar item Inbox terbaru lebih dulu. */
export function daftarInbox(notes = state.notes) {
  return (Array.isArray(notes) ? notes : [])
    .filter(adalahCatatanInbox)
    .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
}

export function jumlahInbox(notes = state.notes) {
  return daftarInbox(notes).length;
}

function lepasTagInbox(n) {
  if (!n) return;
  n.tags = (Array.isArray(n.tags) ? n.tags : []).filter(t => String(t).toLowerCase() !== TAG_INBOX);
  /* Juga hapus chip #inbox di isi blok jika ada */
  if (Array.isArray(n.blocks)) {
    for (const b of n.blocks) {
      if (typeof b.content === 'string') {
        b.content = b.content.replace(/<span[^>]*class="[^"]*\btg\b[^"]*"[^>]*>#inbox<\/span>/gi, '').trim();
      }
    }
  }
}

/** Buat item tangkap cepat langsung masuk ke Inbox. */
export function tangkapCepat({ teks = '', judul = '', jenis = 'catatan' } = {}) {
  const isi = String(teks || '').trim();
  const jdl = String(judul || '').trim();
  if (!isi && !jdl) return null;

  const blocks = [];
  const urlAman = jenis === 'tautan' || /^https?:\/\/\S+$/i.test(isi) ? tautanAman(isi) : '';
  if (urlAman) {
    let host = 'tautan';
    try { host = new URL(urlAman).hostname.replace(/^www\./, ''); } catch {}
    blocks.push(makeBlock({ type: 'bookmark', content: '', meta: { url: urlAman, title: jdl || host, desc: '' } }));
  } else if (jenis === 'todo') {
    for (const baris of isi.split('\n').map(x => x.trim()).filter(Boolean)) {
      blocks.push(makeBlock({ type: 'todo', content: esc(baris), meta: { checked: false } }));
    }
  } else {
    for (const baris of isi.split('\n').map(x => x.trim()).filter(Boolean)) {
      blocks.push(makeBlock({ type: 'paragraph', content: esc(baris) }));
    }
  }
  if (!blocks.length) blocks.push(makeBlock({ type: 'paragraph', content: '' }));

  const judulJadi = jdl || (isi.split('\n')[0] || '').slice(0, 56) || tr('Tangkap Cepat');
  const note = makeNote({ title: judulJadi, blocks, tags: [TAG_INBOX] });
  state.notes.unshift(note);
  touch(note);
  save();
  return note;
}

/** Triage 1: Pindahkan item Inbox ke sebuah Ruang dan keluarkan dari Inbox. */
export function triageKeRuang(noteId, ruangId) {
  const n = (state.notes || []).find(x => x.id === noteId);
  if (!n) return false;
  lepasTagInbox(n);
  if (ruangId) pindahkanCatatanKeRuang(noteId, ruangId);
  touch(n);
  save();
  return true;
}

/** Triage 2: Gabungkan isi item Inbox ke akhir catatan tujuan lalu buang item Inbox. */
export function triageGabungKeCatatan(inboxId, targetId) {
  if (!inboxId || !targetId || inboxId === targetId) return false;
  const src = (state.notes || []).find(x => x.id === inboxId);
  const dst = (state.notes || []).find(x => x.id === targetId && !x.deletedAt);
  if (!src || !dst) return false;
  const blokBaru = [];
  if (src.title && src.title !== tr('Tangkap Cepat')) {
    blokBaru.push(makeBlock({ type: 'heading', content: esc(src.title), meta: { level: 3 } }));
  }
  for (const b of (src.blocks || [])) {
    blokBaru.push(makeBlock({ type: b.type, content: b.content, meta: { ...(b.meta || {}) } }));
  }
  dst.blocks = [...(dst.blocks || []), ...blokBaru];
  touch(dst);
  src.deletedAt = Date.now();
  save();
  return true;
}

/** Triage 3: Tandai item Inbox sudah dirapikan (tetap jadi catatan biasa, lepas #inbox). */
export function triageSelesai(noteId) {
  const n = (state.notes || []).find(x => x.id === noteId);
  if (!n) return false;
  lepasTagInbox(n);
  touch(n);
  save();
  return true;
}

function segarkanDaftarJikaAktif() {
  import('./views/list.js?v=20261214160244').then(m => {
    const body = document.getElementById('notes-body');
    if (body && m.segarkanDaftarNotes) m.segarkanDaftarNotes();
  }).catch(() => {});
}

/** Buka dialog Tangkap Cepat (Quick Capture) 2 detik ke Inbox. */
export function bukaTangkapCepat() {
  let jenis = 'catatan';
  const html = `<div class="qc-wrap">
    <div class="qc-hd">
      <div class="qc-t"><svg class="ico-sm" aria-hidden="true"><use href="#i-bolt"/></svg> ${esc(tr('Tangkap Cepat ke Inbox'))}</div>
      <div class="qc-tabs">
        <button type="button" class="qc-tab on" data-qc-j="catatan">${esc(tr('Catatan'))}</button>
        <button type="button" class="qc-tab" data-qc-j="todo">${esc(tr('Tugas'))}</button>
        <button type="button" class="qc-tab" data-qc-j="tautan">${esc(tr('Tautan'))}</button>
      </div>
    </div>
    <form class="qc-form" data-qc-form>
      <input type="text" class="qc-in" data-qc-jdl placeholder="${esc(tr('Judul singkat (opsional)'))}">
      <textarea class="qc-ta" data-qc-teks rows="4" placeholder="${esc(tr('Tulis ide, tugas, atau tempel tautan…'))}"></textarea>
      <div class="qc-act">
        <button type="button" class="btn btn-sec" data-qc-inbox>${esc(tr('Triage Inbox ({n})', { n: jumlahInbox() }))}</button>
        <button type="submit" class="btn btn-pri">${esc(tr('Simpan ke Inbox'))}</button>
      </div>
    </form>
  </div>`;

  openPop(html, null);
  const sh = pop()?.querySelector('.qc-wrap');
  if (!sh) return;
  const ta = sh.querySelector('[data-qc-teks]');
  const jdl = sh.querySelector('[data-qc-jdl]');

  sh.addEventListener('click', e => {
    const t = e.target.closest?.('[data-qc-j]');
    if (t) {
      jenis = t.dataset.qcJ || 'catatan';
      sh.querySelectorAll('[data-qc-j]').forEach(b => b.classList.toggle('on', b.dataset.qcJ === jenis));
      if (ta) {
        ta.placeholder = jenis === 'todo'
          ? tr('Satu baris satu tugas…')
          : jenis === 'tautan' ? tr('Tempel alamat https://…') : tr('Tulis ide, tugas, atau tempel tautan…');
        ta.focus();
      }
      return;
    }
    if (e.target.closest?.('[data-qc-inbox]')) {
      closeAll();
      bukaTriageInbox();
    }
  });

  sh.querySelector('[data-qc-form]')?.addEventListener('submit', e => {
    e.preventDefault();
    const dibuat = tangkapCepat({ teks: ta?.value || '', judul: jdl?.value || '', jenis });
    if (!dibuat) { toast(tr('Tulis isi terlebih dahulu')); return; }
    closeAll();
    segarkanDaftarJikaAktif();
    toast(tr('Tersimpan di Inbox'));
  });
  setTimeout(() => ta?.focus(), 60);
}

/** Buka mode Triage Inbox untuk merapikan item tangkap cepat 1 per 1. */
export function bukaTriageInbox() {
  const renderIsi = () => {
    const items = daftarInbox();
    const ruangList = daftarRuang();
    const catatanLain = (state.notes || [])
      .filter(n => !n.deletedAt && terlihat(n) && !adalahCatatanInbox(n))
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      .slice(0, 25);

    if (!items.length) {
      return `<div class="qc-wrap">
        <div class="qc-hd"><div class="qc-t"><svg class="ico-sm" aria-hidden="true"><use href="#i-inbox"/></svg> ${esc(tr('Inbox Catatan'))}</div></div>
        <div class="empty" style="padding:26px 12px">
          <h3>${esc(tr('Inbox bersih!'))}</h3>
          <p>${esc(tr('Semua catatan tangkap cepat sudah dirapikan.'))}</p>
          <button type="button" class="btn btn-pri" data-tr-baru><svg class="ico-sm" aria-hidden="true"><use href="#i-bolt"/></svg> ${esc(tr('Tangkap Cepat'))}</button>
        </div>
      </div>`;
    }

    return `<div class="qc-wrap">
      <div class="qc-hd">
        <div class="qc-t"><svg class="ico-sm" aria-hidden="true"><use href="#i-inbox"/></svg> ${esc(tr('Triage Inbox ({n})', { n: items.length }))}</div>
        <button type="button" class="btn btn-sec" data-tr-baru style="padding:5px 10px;font-size:12px">+ ${esc(tr('Tangkap'))}</button>
      </div>
      <div class="tr-list">${items.map(n => `<div class="tr-card" data-tr-id="${esc(n.id)}">
        <div class="tr-card-t">${esc(n.title || tr('Tanpa judul'))}</div>
        <div class="tr-card-s">${esc(excerptOf(n, 110) || '—')}</div>
        <div class="tr-card-row">
          ${ruangList.length ? `<select class="tr-sel" data-tr-ruang="${esc(n.id)}" aria-label="${esc(tr('Pindah ke ruang'))}">
            <option value="">${esc(tr('Pindah ke ruang…'))}</option>
            ${ruangList.map(r => `<option value="${esc(r.id)}">${esc(r.nama)}</option>`).join('')}
          </select>` : ''}
          ${catatanLain.length ? `<select class="tr-sel" data-tr-gabung="${esc(n.id)}" aria-label="${esc(tr('Gabung ke catatan'))}">
            <option value="">${esc(tr('Gabung ke catatan…'))}</option>
            ${catatanLain.map(c => `<option value="${esc(c.id)}">${esc(c.title || tr('Tanpa judul'))}</option>`).join('')}
          </select>` : ''}
        </div>
        <div class="tr-card-act">
          <button type="button" class="tr-btn" data-tr-buka="${esc(n.id)}">${esc(tr('Buka'))}</button>
          <button type="button" class="tr-btn tr-btn-ok" data-tr-selesai="${esc(n.id)}">✓ ${esc(tr('Selesai'))}</button>
        </div>
      </div>`).join('')}</div>
    </div>`;
  };

  const pasang = () => {
    openPop(renderIsi(), null);
    const sh = pop()?.querySelector('.qc-wrap');
    if (!sh) return;
    sh.addEventListener('click', e => {
      if (e.target.closest?.('[data-tr-baru]')) { closeAll(); bukaTangkapCepat(); return; }
      const bBuka = e.target.closest?.('[data-tr-buka]');
      if (bBuka) {
        const id = bBuka.dataset.trBuka;
        closeAll();
        import('./model.js?v=20261214160244').then(({ openNote }) => openNote(id));
        return;
      }
      const bSelesai = e.target.closest?.('[data-tr-selesai]');
      if (bSelesai) {
        triageSelesai(bSelesai.dataset.trSelesai);
        toast(tr('Dikeluarkan dari Inbox'));
        segarkanDaftarJikaAktif();
        pasang();
      }
    });
    sh.addEventListener('change', e => {
      const sRuang = e.target.closest?.('[data-tr-ruang]');
      if (sRuang && sRuang.value) {
        triageKeRuang(sRuang.dataset.trRuang, sRuang.value);
        toast(tr('Dipindahkan ke ruang'));
        segarkanDaftarJikaAktif();
        pasang();
        return;
      }
      const sGab = e.target.closest?.('[data-tr-gabung]');
      if (sGab && sGab.value) {
        triageGabungKeCatatan(sGab.dataset.trGabung, sGab.value);
        toast(tr('Digabungkan ke catatan'));
        segarkanDaftarJikaAktif();
        pasang();
      }
    });
  };
  pasang();
}
