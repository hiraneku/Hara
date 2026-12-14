/* C3.35 · Soundtrack Catatan (Integrasi Catatan ↔ Musik Hara):
   Menyematkan pemutar mini playlist atau lagu dari Musik Hara pada sebuah catatan
   untuk menemani fokus belajar/menulis tanpa meninggalkan editor. */

import { state, save } from '../core/store.js?v=20261214141823';
import { esc } from '../core/dom.js?v=20261214141823';
import { toast } from '../core/toast.js?v=20261214141823';
import { t as tr } from '../core/i18n.js?v=20261214141823';
import { touch } from './note-model.js?v=20261214141823';
import { daftarLagu } from '../musik/simpan.js?v=20261214141823';
import { semuaDaftar } from '../musik/daftar.js?v=20261214141823';
import { mainkanLagu, aturAntrean, togglePutarUtama, gantiLagu } from '../musik/aksi.js?v=20261214141823';
import { keadaan } from '../musik/mesin.js?v=20261214141823';
import { openPop, closeAll } from './menus/pop.js?v=20261214141823';

export function aturSoundtrackCatatan(note, soundtrack) {
  if (!note) return false;
  if (!soundtrack) {
    delete note.soundtrack;
  } else {
    note.soundtrack = {
      jenis: soundtrack.jenis === 'playlist' ? 'playlist' : 'lagu',
      id: String(soundtrack.id || ''),
      nama: String(soundtrack.nama || '').trim() || tr('Soundtrack'),
    };
  }
  touch(note);
  save();
  segarkanBarSoundtrack();
  return true;
}

export async function putarSoundtrackCatatan(note) {
  const st = note?.soundtrack;
  if (!st || !st.id) return false;
  if (st.jenis === 'playlist') {
    const pl = semuaDaftar().find(d => d.id === st.id);
    const ids = Array.isArray(pl?.lagu) ? pl.lagu : [];
    if (!ids.length) { toast(tr('Playlist kosong atau belum memiliki lagu')); return false; }
    aturAntrean(ids);
    await mainkanLagu(ids[0], { putar: true });
    return true;
  }
  await mainkanLagu(st.id, { putar: true });
  return true;
}

/** Tampilkan atau sembunyikan bilah mini soundtrack di atas editor bila catatan punya soundtrack. */
export function segarkanBarSoundtrack() {
  if (typeof document === 'undefined') return;
  const host = document.querySelector('#s-editor .ed-doc') || document.getElementById('ed');
  const lama = document.getElementById('ed-soundtrack-bar');
  const n = (state.notes || []).find(x => x.id === state.openId);
  if (!host || !n || !n.soundtrack) {
    if (lama) lama.remove();
    return;
  }
  let bar = lama;
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'ed-soundtrack-bar';
    bar.className = 'st-bar';
    host.prepend(bar);
  }
  const k = keadaan();
  const sedangMain = !!k?.putar;
  bar.innerHTML = `<span class="st-ico"><svg class="ico-sm" aria-hidden="true"><use href="#i-music"/></svg></span>
    <span class="st-name">${esc(n.soundtrack.nama)}</span>
    <div class="st-acts">
      <button type="button" class="chart-tab" data-st-play><svg class="ico-sm" aria-hidden="true"><use href="#${sedangMain ? 'i-pause' : 'i-play'}"/></svg> ${sedangMain ? esc(tr('Jeda')) : esc(tr('Putar'))}</button>
      <button type="button" class="chart-tab" data-st-next title="${esc(tr('Berikutnya'))}"><svg class="ico-sm" aria-hidden="true"><use href="#i-next"/></svg></button>
      <button type="button" class="hb-del" data-st-rm title="${esc(tr('Lepas soundtrack'))}"><svg class="ico-sm" aria-hidden="true"><use href="#i-x"/></svg></button>
    </div>`;

  bar.onclick = async e => {
    if (e.target.closest('[data-st-play]')) {
      const stNow = keadaan();
      if (stNow?.idLagu) togglePutarUtama();
      else await putarSoundtrackCatatan(n);
      setTimeout(segarkanBarSoundtrack, 120);
      return;
    }
    if (e.target.closest('[data-st-next]')) { gantiLagu(1); return; }
    if (e.target.closest('[data-st-rm]')) { aturSoundtrackCatatan(n, null); toast(tr('Soundtrack dilepas')); }
  };
}

export function bukaPilihSoundtrack() {
  const n = (state.notes || []).find(x => x.id === state.openId);
  if (!n) { toast(tr('Buka catatan dulu')); return; }

  const playlists = semuaDaftar();
  const lagu = daftarLagu().slice(0, 40);

  openPop(`<div class="rn-modal-box" style="max-width:480px;max-height:80vh;overflow:auto">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
      <h3 class="rn-modal-title" style="margin:0"><svg class="ico-sm" aria-hidden="true"><use href="#i-music"/></svg> ${esc(tr('Soundtrack Catatan (Musik Hara)'))}</h3>
      <button type="button" class="iconbtn" data-pop-close style="width:28px;height:28px"><svg class="ico"><use href="#i-x"/></svg></button>
    </div>
    ${n.soundtrack ? `<div class="sn-row" style="margin:8px 0">
      <span class="sn-val"><svg class="ico-sm" aria-hidden="true"><use href="#i-music"/></svg> ${esc(tr('Aktif'))}: <b>${esc(n.soundtrack.nama)}</b></span>
      <button type="button" class="chart-tab" id="st-clear">${esc(tr('Lepas'))}</button>
    </div>` : ''}

    <div class="tt-sub" style="margin-top:8px">${esc(tr('Playlist Musik Hara'))} (${playlists.length})</div>
    <div class="sn-list">
      ${playlists.length
        ? playlists.map(p => `<button type="button" class="qry-item" data-st-pick="playlist|${esc(p.id)}|${esc(p.nama)}">
            <span class="qry-ico"><svg class="ico-sm" aria-hidden="true"><use href="#i-disc"/></svg></span>
            <span class="qry-main"><span class="qry-t">${esc(p.nama)}</span><span class="qry-s">${(p.lagu || []).length} ${esc(tr('lagu'))}</span></span>
          </button>`).join('')
        : `<p class="qry-empty">${esc(tr('Belum ada playlist di Musik Hara.'))}</p>`}
    </div>

    <div class="tt-sub" style="margin-top:10px">${esc(tr('Lagu di Pustaka'))} (${lagu.length})</div>
    <div class="sn-list">
      ${lagu.length
        ? lagu.map(l => `<button type="button" class="qry-item" data-st-pick="lagu|${esc(l.id)}|${esc(l.nama || l.judul || 'Lagu')}">
            <span class="qry-ico"><svg class="ico-sm" aria-hidden="true"><use href="#i-music"/></svg></span>
            <span class="qry-main"><span class="qry-t">${esc(l.nama || l.judul || 'Lagu')}</span>${l.artis ? `<span class="qry-s">${esc(l.artis)}</span>` : ''}</span>
          </button>`).join('')
        : `<p class="qry-empty">${esc(tr('Belum ada lagu di pustaka Musik Hara. Buka tab Musik untuk memindai lagu perangkat.'))}</p>`}
    </div>
  </div>`);

  const pop = document.getElementById('pop');
  if (!pop) return;
  pop.onclick = async e => {
    if (e.target.closest('#st-clear')) {
      aturSoundtrackCatatan(n, null);
      closeAll();
      toast(tr('Soundtrack dilepas'));
      return;
    }
    const pk = e.target.closest('[data-st-pick]');
    if (pk) {
      const [jenis, id, ...namaParts] = pk.dataset.stPick.split('|');
      const nama = namaParts.join('|');
      aturSoundtrackCatatan(n, { jenis, id, nama });
      closeAll();
      toast(tr('Soundtrack dipasang: {n}', { n: nama }));
      putarSoundtrackCatatan(n).catch(() => {});
    }
  };
}
