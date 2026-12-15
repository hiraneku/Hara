/* C3.24 · Writing Coach, Typewriter Focus & Komentar Margin:
   - Typewriter Focus: menyorot & menjaga baris/blok aktif tetap di tengah layar.
   - Writing Coach (100% Lokal): analisis jumlah kata, target kata, waktu baca,
     rata-rata panjang kalimat, kalimat terlalu panjang (>25 kata), & keberagaman kosakata.
   - Komentar Margin: catatan pinggir tersimpan di `note.komentar` tanpa mengubah teks utama. */

import { state, save } from '../core/store.js?v=20261215073714';
import { esc } from '../core/dom.js?v=20261215073714';
const uid = () => 'km_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
import { toast } from '../core/toast.js?v=20261215073714';
import { t as tr } from '../core/i18n.js?v=20261215073714';
import { plainText, touch } from './note-model.js?v=20261215073714';
import { openPop } from './menus/pop.js?v=20261215073714';

let _twAktif = false;
let _twTerpasang = false;

export function typewriterAktif() { return _twAktif; }

function pusatkanCaret() {
  if (!_twAktif) return;
  const sel = globalThis.window?.getSelection?.();
  if (!sel || !sel.rangeCount) return;
  const node = sel.anchorNode;
  const el = node?.nodeType === 1 ? node : node?.parentElement;
  const blok = el?.closest?.('#ed > div');
  if (blok && typeof blok.scrollIntoView === 'function') {
    blok.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
}

export function toggleTypewriter() {
  _twAktif = !_twAktif;
  document.body?.classList?.toggle('typewriter-on', _twAktif);
  if (!_twTerpasang && typeof document !== 'undefined') {
    _twTerpasang = true;
    document.addEventListener('keyup', e => {
      if (_twAktif && e.target?.closest?.('#ed')) pusatkanCaret();
    });
  }
  toast(_twAktif ? tr('Mode Typewriter aktif') : tr('Mode Typewriter dimatikan'));
  return _twAktif;
}

/** Analisis keterbacaan & statistik penulisan 100% lokal. */
export function analisisTulisanLokal(teks, targetKata = 500) {
  const bersih = String(teks || '').replace(/\s+/g, ' ').trim();
  const kata = bersih ? bersih.split(/\s+/).filter(Boolean) : [];
  const jmlKata = kata.length;
  const kalimat = bersih ? bersih.split(/[.!?]+/).map(s => s.trim()).filter(Boolean) : [];
  const jmlKalimat = kalimat.length;
  const rataKataPerKalimat = jmlKalimat ? Math.round((jmlKata / jmlKalimat) * 10) / 10 : 0;
  const kalimatPanjang = kalimat.filter(k => k.split(/\s+/).length > 25).length;

  const freq = new Map();
  for (const w of kata) {
    const low = w.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    if (low.length >= 4) freq.set(low, (freq.get(low) || 0) + 1);
  }
  const unik = freq.size;
  const kataPanjang4 = [...freq.values()].reduce((a, b) => a + b, 0);
  const keragaman = kataPanjang4 ? Math.round((unik / kataPanjang4) * 100) : 0;
  const berulang = [...freq.entries()]
    .filter(([, c]) => c >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([w, c]) => ({ kata: w, hitung: c }));

  const waktuBacaMenit = Math.max(1, Math.ceil(jmlKata / 200));
  const target = Math.max(50, Number(targetKata) || 500);
  const persenTarget = Math.min(100, Math.round((jmlKata / target) * 100));

  let skorLabel = tr('Ringkas & Jelas');
  if (jmlKata === 0) skorLabel = tr('Mulai menulis');
  else if (rataKataPerKalimat > 24 || kalimatPanjang >= 3) skorLabel = tr('Padat — pecah kalimat panjang');
  else if (rataKataPerKalimat >= 16) skorLabel = tr('Seimbang');

  return {
    jmlKata,
    jmlKalimat,
    rataKataPerKalimat,
    kalimatPanjang,
    keragaman,
    berulang,
    waktuBacaMenit,
    target,
    persenTarget,
    skorLabel,
  };
}

export function tambahKomentarMargin(note, teks, bid = '') {
  if (!note) return null;
  const bersih = String(teks || '').trim();
  if (!bersih) return null;
  if (!Array.isArray(note.komentar)) note.komentar = [];
  const item = { id: uid(), bid: String(bid || ''), teks: bersih, dibuat: Date.now() };
  note.komentar.unshift(item);
  touch(note);
  save();
  return item;
}

export function hapusKomentarMargin(note, komentarId) {
  if (!note || !Array.isArray(note.komentar)) return false;
  const awal = note.komentar.length;
  note.komentar = note.komentar.filter(k => k.id !== komentarId);
  if (note.komentar.length === awal) return false;
  touch(note);
  save();
  return true;
}

export function bukaWritingCoach() {
  const n = (state.notes || []).find(x => x.id === state.openId);
  if (!n) { toast(tr('Buka catatan dulu')); return; }

  const render = () => {
    const target = Number(n.targetKata) || 500;
    const st = analisisTulisanLokal(plainText(n), target);
    const komentar = Array.isArray(n.komentar) ? n.komentar : [];

    openPop(`<div class="rn-modal-box" style="max-width:500px;max-height:82vh;overflow:auto">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
        <h3 class="rn-modal-title" style="margin:0"><svg class="ico-sm" aria-hidden="true"><use href="#i-pen"/></svg> ${esc(tr('Writing Coach & Komentar'))}</h3>
        <button type="button" class="iconbtn" data-pop-close style="width:28px;height:28px"><svg class="ico"><use href="#i-x"/></svg></button>
      </div>

      <div class="wc-grid">
        <div class="wc-stat"><b>${st.jmlKata}</b><span>${esc(tr('Kata'))}</span></div>
        <div class="wc-stat"><b>~${st.waktuBacaMenit} ${esc(tr('mnt'))}</b><span>${esc(tr('Waktu baca'))}</span></div>
        <div class="wc-stat"><b>${st.rataKataPerKalimat}</b><span>${esc(tr('Kata/kalimat'))}</span></div>
        <div class="wc-stat"><b>${st.keragaman}%</b><span>${esc(tr('Kosakata unik'))}</span></div>
      </div>

      <div class="wc-box">
        <div class="rl-prog-top">
          <span>${esc(tr('Target kata'))}: <input type="number" class="wc-tgt" id="wc-target" min="50" step="50" value="${st.target}"></span>
          <b>${st.persenTarget}%</b>
        </div>
        <div class="rl-bar"><i style="width:${st.persenTarget}%"></i></div>
        <div class="wc-note">
          <span>${esc(tr('Keterbacaan'))}: <b>${esc(st.skorLabel)}</b></span>
          ${st.kalimatPanjang ? ` · <span>${esc(tr('{n} kalimat >25 kata', { n: st.kalimatPanjang }))}</span>` : ''}
        </div>
        ${st.berulang.length ? `<div class="wc-rep">${esc(tr('Kata sering berulang'))}: ${st.berulang.map(x => `<span class="db-chip">${esc(x.kata)} ×${x.hitung}</span>`).join(' ')}</div>` : ''}
      </div>

      <div class="wc-row">
        <button type="button" class="btn ${_twAktif ? 'btn-pri' : 'btn-sec'}" id="wc-tw" style="height:34px;font-size:12.5px">⌨️ ${esc(_twAktif ? tr('Matikan Typewriter Focus') : tr('Aktifkan Typewriter Focus'))}</button>
      </div>

      <div class="wc-km">
        <h4><svg class="ico-sm" aria-hidden="true"><use href="#i-chat"/></svg> ${esc(tr('Komentar margin'))} (${komentar.length})</h4>
        <div class="sn-form">
          <input type="text" class="in" id="wc-km-in" placeholder="${esc(tr('Tulis komentar tanpa mengubah teks catatan…'))}" style="flex:1">
          <button type="button" class="btn btn-pri" id="wc-km-add" style="height:36px;flex:none">${esc(tr('Tambah'))}</button>
        </div>
        <div class="sn-list">
          ${komentar.length
            ? komentar.map(k => `<div class="sn-row">
                <div class="sn-meta"><span class="sn-val">${esc(k.teks)}</span></div>
                <button type="button" class="hb-del" data-wc-del="${esc(k.id)}" aria-label="${esc(tr('Hapus'))}">×</button>
              </div>`).join('')
            : `<p class="qry-empty">${esc(tr('Belum ada komentar margin pada catatan ini.'))}</p>`}
        </div>
      </div>
    </div>`);

    const pop = document.getElementById('pop');
    if (!pop) return;
    pop.onchange = e => {
      if (e.target.id === 'wc-target') {
        n.targetKata = Math.max(50, Number(e.target.value) || 500);
        touch(n);
        save();
        render();
      }
    };
    pop.onclick = e => {
      if (e.target.closest('#wc-tw')) { toggleTypewriter(); render(); return; }
      if (e.target.closest('#wc-km-add')) {
        const inp = document.getElementById('wc-km-in');
        if (tambahKomentarMargin(n, inp?.value || '')) render();
        return;
      }
      const del = e.target.closest('[data-wc-del]');
      if (del && hapusKomentarMargin(n, del.dataset.wcDel)) render();
    };
  };

  render();
}
