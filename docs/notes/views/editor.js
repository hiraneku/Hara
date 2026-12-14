/* Layar editor: judul, properti yang bisa disunting, isi catatan, dan
   panel data (tautan/backlink/mention/graph) di bawahnya. */
import { state } from '../../core/store.js?v=20261214102416';
import { findNote } from '../model.js?v=20261214102416';
import { esc } from '../../core/dom.js?v=20261214102416';
import { blocksToDom, kelasKertasNote, gayaKertasNote } from '../note-model.js?v=20261214102416';
import { barisProps } from '../meta-ui.js?v=20261214102416';
import { t as tr } from '../../core/i18n.js?v=20261214102416';
import { renderStickersRinganHtml as renderStickersHtml } from '../hamoji-ringan.js?v=20261214102416';
import { renderQuickKeysHtml } from '../editor/blok-generasi-baru.js?v=20261214102416';
import { renderBarCatatanTerakhirHtml, catatRiwayatBuka, cssSampul } from '../navigasi-fokus.js?v=20261214102416';
import { belajarBuka, belajarTutup } from '../belajar-jembatan.js?v=20261214102416';
import { jurnalBarHtml } from '../harian.js?v=20261214102416';

export function editorView() {
const n=findNote(state.openId)||state.notes[0];
 if(!n)return `<div class="empty"><h3>${tr('Catatan tidak ada')}</h3><p>${tr('Mungkin sudah dihapus.')}</p>
   <button class="btn btn-sec" data-go="notes">${tr('Ke daftar catatan')}</button></div>`;
 catatRiwayatBuka(n.id);
 /* blocks adalah sumber kebenaran; DOM cuma hasil render darinya */
 const inner = blocksToDom(n.blocks);
 const kelasKertasDoc = kelasKertasNote(n);
 const gayaKertasDoc = gayaKertasNote(n);
 const body=`<div class="ed-doc${kelasKertasDoc ? ' ' + kelasKertasDoc : ''}"${gayaKertasDoc ? ` style="${gayaKertasDoc}"` : ''} contenteditable="true" inputmode="none" spellcheck="false"
   data-ph="${tr('Mulai menulis. Coba ketik **tebal** atau # judul')}">${inner}</div>`;
 const bgSampul = n.cover ? cssSampul(n.cover) : '';
 const recentHtml = renderBarCatatanTerakhirHtml();
 return `${belajarBuka()}<div class="ed">
  <div class="ed-top-row${recentHtml ? ' has-rec' : ''}">
    ${recentHtml}
    <div class="ed-aksi" id="ed-aksi-isi" role="group" aria-label="${tr('Kendali baca')}">
      <button type="button" class="ea-b" data-et="kecil" aria-label="${tr('Perkecil teks bacaan')}" title="${tr('Perkecil teks bacaan')}">A−</button>
      <span class="ea-v" id="ed-ukur" aria-hidden="true">16px</span>
      <button type="button" class="ea-b" data-et="besar" aria-label="${tr('Perbesar teks bacaan')}" title="${tr('Perbesar teks bacaan')}">A+</button>
      <span class="ea-sep" aria-hidden="true"></span>
      <button type="button" class="ea-b ea-ico et-cari" data-et="cari" aria-label="${tr('Cari di dalam catatan')}" title="${tr('Cari di dalam catatan (mode baca)')}"><svg class="ico"><use href="#i-search"/></svg></button>
      <button type="button" class="ea-b ea-ico" data-et="ganti" aria-label="${tr('Cari & ganti')}" title="${tr('Cari & ganti')}"><svg class="ico"><use href="#i-replace"/></svg></button>
      <button type="button" class="ea-b ea-ico" data-et="dafis" aria-label="${tr('Daftar isi catatan')}" title="${tr('Daftar isi — lompat ke heading')}"><svg class="ico"><use href="#i-list"/></svg></button>
      <button type="button" class="ea-b ea-ico" data-et="fokus-tulis" aria-label="${tr('Mode fokus menulis & target kata')}" title="${tr('Mode fokus menulis & target kata')}"><svg class="ico"><use href="#i-target"/></svg></button>
      <button type="button" class="ea-b ea-ico" data-et="zen" aria-label="${tr('Mode fokus')}" aria-pressed="false" title="${tr('Mode fokus — sembunyikan semua kecuali catatan')}"><svg class="ico"><use href="#i-zen"/></svg></button>
    </div>
  </div>
  <div class="ed-cover" id="ed-cover"${bgSampul ? ` style="background:${bgSampul}"` : ' hidden'}></div>
  ${jurnalBarHtml(n)}
  <input class="ed-t" value="${esc(n.title)}" placeholder="${tr('Judul')}"
    aria-label="${tr('Judul catatan')}">
  <div class="props" id="props-box">
    ${barisProps(n,'pv')}
    <button type="button" class="prop-add" data-prop-add>+ ${tr('properti')}</button>
  </div>
  ${renderQuickKeysHtml()}
  <div class="blocks">
    ${body}
    <div class="hamoji-stickers-layer" id="hamoji-stickers-layer">
      ${renderStickersHtml(n.stickers)}
    </div>
  </div>
  <div class="dm" id="dm"></div>
 </div>${belajarTutup()}`;
}
