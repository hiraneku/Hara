/* Siklus hidup editor: indikator status simpan, bilah recovery draf,
   penyegaran isi mode baca, properti frontmatter, wikilink, dan panel bawah.
   Diekstrak dari docs/notes/index.js (Gelombang 2). */

import { cur } from '../core/router.js?v=20261215151046';
import { bacaGulir, aturGulir } from '../core/scroll.js?v=20261215151046';
import { state } from '../core/store.js?v=20261215151046';
import { STATUS, cobaUlang } from '../core/autosave.js?v=20261215151046';
import { bacaDraf, hapusDraf } from '../core/recovery.js?v=20261215151046';
import { toast } from '../core/toast.js?v=20261215151046';
import { t as tr } from '../core/i18n.js?v=20261215151046';
import { blocksToDom, domToBlocks, touch } from './note-model.js?v=20261215151046';
import { renumber, pastikanKolomAkhir } from './editor/blocks.js?v=20261215151046';
import { docEl, caretEnd, kunciKeyboard } from './editor/caret.js?v=20261215151046';
import { saveNow, updateCount, syncBtns, saveSoon } from './editor/cleanup.js?v=20261215151046';
import { resetHistory, pulihkanRiwayat } from './editor/history.js?v=20261215151046';
import { pasangGambar, hapusGambar } from './editor/image.js?v=20261215151046';
import { tampilkanPillWikilink, pasangAudio } from './editor/blok-modern.js?v=20261215151046';
import { openPop, closeAll } from './menus/pop.js?v=20261215151046';
import { toggleModeBaca, modeBacaBerlaku } from './mode-baca.js?v=20261215151046';
import { tutupCari } from './baca-plus.js?v=20261215151046';
import { bersihkanPilihanGambar } from './tata-gambar.js?v=20261215151046';
import { punyaKunci } from './kunci.js?v=20261215151046';
import { buatNoteBerjudul } from './model.js?v=20261215151046';
import { aturProp, hapusProp, namaProp, barisProps, KET_PROP, contohProp } from './meta-ui.js?v=20261215151046';
import { cariJudul, judulSpan, bagianSpan, tandaiTautan, sasaranPdfSpan } from './wikilink.js?v=20261215151046';
import { lompatKe, bukaSasaranTautan, bukaPdfSasaran } from './lompat-tautan.js?v=20261215151046';
import { muatPanels, tautkanSebutan, tautkanSemuaSebutan, setLangkahGraf } from './panels.js?v=20261215151046';
import { pasangEventBlokV3 } from './editor/blok-v3-interaksi.js?v=20261215151046';

/* ════════ INDIKATOR STATUS SIMPAN ════════ */
export function tampilkanStatus(s) {
  const el = document.getElementById('save-st');
  if (!el) return;
  const teks = {
    [STATUS.IDLE]:   '',
    [STATUS.DIRTY]:  tr('Belum tersimpan'),
    [STATUS.SAVING]: tr('Menyimpan…'),
    [STATUS.SAVED]:  tr('Tersimpan'),
    [STATUS.ERROR]:  tr('Gagal menyimpan') + ' <button class="st-retry" data-retry>' + tr('Coba lagi') + '</button>',
  }[s] || '';
  el.innerHTML = teks;
  el.className = 'save-st' + (s === STATUS.ERROR ? ' err' : s === STATUS.SAVED ? ' ok' : '');
  clearTimeout(tampilkanStatus._t);
  if (s === STATUS.SAVED)
    tampilkanStatus._t = setTimeout(() => { if (el.classList.contains('ok')) el.innerHTML = ''; }, 1800);
}

/* ════════ BILAH RECOVERY DRAF ════════ */
export function tutupBilahRecovery() {
  const b = document.getElementById('rec-bar');
  if (b) b.remove();
}

export function tawarkanRecovery() {
  tutupBilahRecovery();
  if (cur !== 'editor') return;
  const n = state.notes.find(x => x.id === state.openId);
  if (!n) return;

  const draf = bacaDraf(n.id);
  if (!draf) return;

  if (JSON.stringify(draf.blocks) === JSON.stringify(n.blocks)) {
    hapusDraf();
    return;
  }

  const ed = document.querySelector('.ed');
  if (!ed) return;
  const bar = document.createElement('div');
  bar.className = 'rec-bar';
  bar.id = 'rec-bar';
  bar.innerHTML =
    `<span class="rec-t">${tr('Ada perubahan yang belum tersimpan.')}</span>
     <button class="btn btn-sec" data-rec="preview">${tr('Pratinjau')}</button>
     <button class="btn btn-pri" data-rec="restore">${tr('Pulihkan')}</button>
     <button class="btn btn-sec" data-rec="discard">${tr('Buang')}</button>`;
  ed.insertBefore(bar, ed.firstChild);
}

/** Buat ringkasan perbandingan draf crash vs catatan tersimpan untuk pratinjau aman. */
export function ringkasanDrafRecovery(draf, catatan) {
  if (!draf || !catatan) return null;
  const teksBlok = b => {
    const raw = String((b && b.content) || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    return raw.length > 100 ? raw.slice(0, 100).trimEnd() + '…' : raw;
  };
  const blokDraf = Array.isArray(draf.blocks) ? draf.blocks : [];
  const blokSimpan = Array.isArray(catatan.blocks) ? catatan.blocks : [];
  const cuplikan = blokDraf.map(teksBlok).filter(Boolean).slice(0, 4);
  const judulDraf = typeof draf.title === 'string' ? draf.title : (catatan.title || '');
  const judulBerubah = judulDraf !== (catatan.title || '');
  return {
    judulDraf: judulDraf || tr('Tanpa judul'),
    judulSimpan: catatan.title || tr('Tanpa judul'),
    judulBerubah,
    jumlahBlokDraf: blokDraf.length,
    jumlahBlokSimpan: blokSimpan.length,
    waktu: draf.savedAt || draf.at || 0,
    cuplikan,
  };
}

export async function pratinjauDraf() {
  const n = state.notes.find(x => x.id === state.openId);
  if (!n) return;
  const draf = bacaDraf(n.id);
  const ringkas = ringkasanDrafRecovery(draf, n);
  if (!ringkas) { tutupBilahRecovery(); return; }
  const { konfirmasiSheet } = await import('./sheet.js?v=20261215151046');
  const waktuStr = ringkas.waktu ? new Date(ringkas.waktu).toLocaleString() : '—';
  const isiCuplikan = ringkas.cuplikan.length
    ? ringkas.cuplikan.map((c, i) => `${i + 1}. ${c}`).join('\n')
    : tr('(Draf kosong)');
  const detail = [
    `${tr('Waktu draf')}: ${waktuStr}`,
    `${tr('Judul draf')}: ${ringkas.judulDraf}${ringkas.judulBerubah ? ` (${tr('tersimpan')}: ${ringkas.judulSimpan})` : ''}`,
    `${tr('Jumlah blok')}: ${ringkas.jumlahBlokDraf} (${tr('tersimpan')}: ${ringkas.jumlahBlokSimpan})`,
    '',
    `${tr('Cuplikan isi draf')}:`,
    isiCuplikan,
  ].join('\n');
  const setuju = await konfirmasiSheet({
    judul: tr('Pratinjau draf pemulihan'),
    pesan: detail,
    labelOk: tr('Pulihkan draf'),
    labelBatal: tr('Tutup'),
  });
  if (setuju) pulihkanDraf();
}

export function pulihkanDraf() {
  const n = state.notes.find(x => x.id === state.openId);
  if (!n) return;
  const draf = bacaDraf(n.id);
  if (!draf) { tutupBilahRecovery(); return; }

  n.blocks = draf.blocks;
  if (typeof draf.title === 'string') n.title = draf.title;

  const d = docEl();
  if (d) d.innerHTML = blocksToDom(n.blocks);
  pastikanKolomAkhir(d);
  renumber();
  const ti = document.querySelector('.ed-t');
  if (ti && typeof draf.title === 'string') ti.value = draf.title;

  hapusDraf();
  tutupBilahRecovery();
  saveNow();
  pasangGambar();
  updateCount();
  resetHistory(n.id, !punyaKunci(n));
  pulihkanRiwayat(n.id);
  syncBtns();
  const d2 = docEl();
  kunciKeyboard();
  if (d2 && d2.firstElementChild) caretEnd(d2.firstElementChild);
  toast(tr('Perubahan dipulihkan'));
}

/* Render ulang isi editor dari DOM saat masuk mode baca, sambil menjaga posisi
   gulir serta src & rasio gambar agar tidak terjadi flicker / lompatan tata letak. */
export function segarkanIsiEditor() {
  const d = docEl();
  if (!d) return;
  const y = bacaGulir();
  const srcLama = {};
  const rasioLama = {};
  Array.from(d.querySelectorAll('img[data-blob]')).forEach(img => {
    const id = img.getAttribute('data-blob');
    const s = img.getAttribute('src');
    if (id && s) srcLama[id] = s;
    if (id && img.naturalWidth && img.naturalHeight)
      rasioLama[id] = img.naturalWidth + '/' + img.naturalHeight;
  });
  const bl = domToBlocks(d);
  d.innerHTML = blocksToDom(bl);
  pastikanKolomAkhir(d);
  renumber();
  tandaiTautan(d);
  updateCount();
  syncBtns();
  Array.from(d.querySelectorAll('img[data-blob]')).forEach(img => {
    const id = img.getAttribute('data-blob');
    if (!id) return;
    if (rasioLama[id] && !img.style.aspectRatio)
      img.style.aspectRatio = rasioLama[id];
    if (srcLama[id] && !img.getAttribute('src'))
      img.setAttribute('src', srcLama[id]);
  });
  pasangGambar();
  pasangAudio();
  aturGulir(y);
}

/* ════════ PROPERTI CATATAN ════════ */
function catatanBuka() {
  return state.notes.find(x => x.id === state.openId);
}

function renderPropsArea() {
  const box = document.getElementById('props-box');
  const n = catatanBuka();
  if (!box || !n) return;
  box.innerHTML = barisProps(n, 'pv') +
    `<button type="button" class="prop-add" data-prop-add>+ properti</button>`;
}

function menuTambahProp() {
  const n = catatanBuka();
  if (!n) return '';
  const ada = new Set((n.props || []).map(p => p.k));
  const opsi = Object.keys(KET_PROP).filter(k => !ada.has(k));
  const rows = opsi.map(k => {
    const ket = KET_PROP[k];
    const sub = (ket.contoh || []).slice(0, 2).map(c => contohProp(c)).join(' · ');
    return `<button type="button" class="pop-i" data-prop-opt="${k}">
      <svg class="ico"><use href="#i-plus"/></svg>${tr(namaProp(k))}${sub ? `<span class="sub">${sub}</span>` : ''}</button>`;
  }).join('');
  return `<div class="pop-h">${tr('Tambah properti')}</div>
    ${rows || `<p class="prop-pop-hint">${tr('Semua properti bawaan sudah terpasang — pakai kunci lain di bawah.')}</p>`}
    <div style="display:flex;gap:6px;padding:4px 10px 10px">
      <input id="prop-baru" class="pop-in" placeholder="${tr('kunci lain… (mis. klien)')}" aria-label="${tr('Nama properti baru')}">
      <button type="button" class="btn btn-pri" data-prop-ok style="height:34px;flex:none">${tr('Tambah')}</button>
    </div>`;
}

function tambahProp(k) {
  const n = catatanBuka();
  if (!n) return;
  aturProp(n, k, '');
  touch(n);
  saveSoon();
  renderPropsArea();
  const inp = document.querySelector(`#props-box [data-prop-k="${k}"]`);
  if (inp) { inp.focus(); inp.select && inp.select(); }
}

export function bindEditorLifecycle() {
  pasangEventBlokV3();
  /* ganti mode baca / tulis — tombol #mode di header editor */
  document.addEventListener('click', e => {
    const mb = e.target.closest('#mode');
    if (mb) {
      e.preventDefault(); e.stopImmediatePropagation();
      toggleModeBaca();
      tutupCari();
      bersihkanPilihanGambar();
      if (modeBacaBerlaku()) segarkanIsiEditor();
      return;
    }

    const x = e.target.closest('[data-imgx]');
    if (x) { hapusGambar(x.dataset.imgx); return; }

    /* properti */
    const pa = e.target.closest('[data-prop-add]');
    if (pa) { openPop(menuTambahProp(), pa); return; }
    const po = e.target.closest('[data-prop-opt]');
    if (po) { tambahProp(po.dataset.propOpt); closeAll(); return; }
    const pok = e.target.closest('[data-prop-ok]');
    if (pok) {
      const inp = document.getElementById('prop-baru');
      const v = (inp ? inp.value : '').trim().toLowerCase();
      if (!/^[a-z0-9][a-z0-9_-]{0,24}$/.test(v)) {
        toast(tr('Kunci properti: huruf/angka kecil tanpa spasi'));
        if (inp) inp.focus();
        return;
      }
      tambahProp(v);
      closeAll();
      return;
    }
    const pd = e.target.closest('[data-prop-del]');
    if (pd) {
      const n = catatanBuka();
      if (!n) return;
      hapusProp(n, pd.dataset.propDel);
      touch(n);
      saveSoon();
      renderPropsArea();
      return;
    }

    /* wikilink dalam editor */
    const wl = e.target.closest('.ed-doc .wl');
    if (wl) {
      const pdfSas = sasaranPdfSpan(wl);
      if (pdfSas) {
        if (modeBacaBerlaku() || e.ctrlKey || e.metaKey || e.altKey) {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (pdfSas.berkas) bukaPdfSasaran(pdfSas);
          else toast(tr('Berkas PDF tidak ditemukan. Lampirkan dulu di catatan.'));
          return;
        }
        if (pdfSas.berkas) tampilkanPillWikilink(wl);
        return;
      }
      const judul = judulSpan(wl);
      if (!judul) return;
      const ada = cariJudul(judul);
      if (!ada) {
        e.preventDefault();
        e.stopImmediatePropagation();
        buatNoteBerjudul(judul);
        return;
      }
      if (modeBacaBerlaku() || e.ctrlKey || e.metaKey || e.altKey) {
        e.preventDefault();
        e.stopImmediatePropagation();
        bukaSasaranTautan(ada, bagianSpan(wl));
        return;
      }
      tampilkanPillWikilink(wl);
      return;
    }

    /* panel data bawah editor */
    const tautSemua = e.target.closest('[data-sebut-taut-semua]');
    if (tautSemua) {
      const n = catatanBuka();
      const jml = n ? tautkanSemuaSebutan(n) : 0;
      if (jml > 0) {
        muatPanels();
        toast(tr('{n} sebutan ditautkan sekaligus', { n: jml }));
      }
      return;
    }
    const taut = e.target.closest('[data-sebut-taut]');
    if (taut) {
      const [sid, bid] = taut.dataset.sebutTaut.split(':');
      const ist = taut.dataset.sebutIst || '';
      const n = catatanBuka();
      const judul = n ? String(n.title || '').trim() : '';
      if (sid && bid && judul && tautkanSebutan(sid, bid, judul, ist)) {
        muatPanels();
        toast(tr('Mention diubah jadi tautan'));
      }
      return;
    }
    const buat = e.target.closest('[data-dm-buat]');
    if (buat) { buatNoteBerjudul(buat.dataset.dmBuat); return; }
    const gl = e.target.closest('[data-graf-langkah]');
    if (gl) { setLangkahGraf(Number(gl.dataset.grafLangkah)); muatPanels(); return; }
    const buka = e.target.closest('[data-dm-buka]');
    if (buka) { lompatKe(buka.dataset.dmBuka, buka.dataset.dmBid || null); return; }

    /* tombol "Coba lagi" & bilah recovery */
    if (e.target.closest('[data-retry]')) { cobaUlang(); return; }
    const r = e.target.closest('[data-rec]');
    if (r) {
      if (r.dataset.rec === 'preview') { pratinjauDraf(); return; }
      if (r.dataset.rec === 'restore') pulihkanDraf();
      else { hapusDraf(); tutupBilahRecovery(); toast(tr('Perubahan dibuang')); }
    }
  });

  document.addEventListener('input', e => {
    const pi = e.target.closest ? e.target.closest('.props [data-prop-k]') : null;
    if (pi) {
      const n = catatanBuka();
      if (!n) return;
      aturProp(n, pi.dataset.propK, pi.value);
      touch(n);
      saveSoon();
    }
  });

  document.addEventListener('keydown', e => {
    const b = document.getElementById('prop-baru');
    if (b && e.target === b && e.key === 'Enter') {
      e.preventDefault();
      const ok = document.querySelector('#pop [data-prop-ok]');
      if (ok) ok.click();
      return;
    }
    const t = e.target;
    if ((e.key === 'Enter' || e.key === ' ') && t && t.matches &&
        t.matches('[data-dm-buka],[data-dm-buat],[data-pinx]')) {
      e.preventDefault();
      t.click();
    }
  });
}

/* Lepaskan fokus awal saat catatan baru dibuka agar soft keyboard HP tidak muncul sendiri. */
export function jadwalkanLepasFokusAwal(d) {
  const lepas = () => {
    try {
      const ae = document.activeElement;
      if (!ae) return;
      const edMasihKunci = d.getAttribute('inputmode') === 'none';
      if ((edMasihKunci && (ae === d || d.contains(ae))) || ae.classList?.contains('ed-t') || ae.id === 'cari-in') {
        ae.blur?.();
      }
    } catch {}
  };
  lepas();
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(lepas);
}
