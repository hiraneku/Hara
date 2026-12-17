import { mediaPlaylist, BATAS_UKURAN_MEDIA } from './beranda-tema.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';

let daftar = {versi:0,items:[],aktif:'',sisa:[]};
let siap, sibuk = false;
export function muatPlaylist() {
  return siap ||= mediaPlaylist('katalog').then(data => {
    if (data) daftar = data;
  }).catch(() => { siap = null; });
}

export function acak(d) {
  const ids = d.items.filter(x => !d.favorit || x.bintang).map(x => x.id);
  if (!ids.length) return;
  let sisa = d.sisa.filter(id => ids.includes(id) && id !== d.aktif);
  if (!sisa.length) sisa = ids.filter(id => id !== d.aktif);
  d.aktif = sisa.splice(Math.floor(Math.random()*sisa.length),1)[0] || ids[0];
  d.sisa = sisa;
}

let aktifUrl, aktifId, generasi = 0;
export function lepasPlaylist() {
  generasi++;
  if (aktifUrl) URL.revokeObjectURL(aktifUrl);
  aktifId = aktifUrl = '';
}
export async function urlPlaylist() {
  const sesi = ++generasi;
  await muatPlaylist();
  if (sesi !== generasi) return '';
  const id = daftar.aktif;
  if (id === aktifId) return aktifUrl || "";
  const blob = id && await mediaPlaylist(id).catch(() => null);
  if (sesi !== generasi) return '';
  lepasPlaylist();
  if (!blob) return '';
  aktifId = id;
  aktifUrl = URL.createObjectURL(blob);
  return aktifUrl;
}

async function gambar(file) {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type) || file.size > BATAS_UKURAN_MEDIA) throw Error();
  const img = new Image();
  img.src = URL.createObjectURL(file);
  try {
    await img.decode();
    const c = document.createElement('canvas');
    c.width = 144;
    c.height = 84;
    const skala = Math.max(c.width/img.naturalWidth,c.height/img.naturalHeight);
    const w = img.naturalWidth*skala, h = img.naturalHeight*skala;
    c.getContext('2d').drawImage(img,(144-w)/2,(84-h)/2,w,h);
    return {id:crypto.randomUUID(),nama:file.name,mini:c.toDataURL('image/jpeg',.75)};
  } finally { URL.revokeObjectURL(img.src); }
}

async function ubah(fn) {
  if (sibuk) return;
  sibuk = true;
  try {
    await muatPlaylist();
    const d = JSON.parse(JSON.stringify(daftar));
    const berkas = [];
    await fn(d,berkas);
    d.versi++;
    await mediaPlaylist('katalog',{katalog:d,berkas});
    daftar = d;
    document.dispatchEvent(new window.Event('bh-playlist'));
  } catch {
    siap = null;
    toast(t('Playlist gagal disimpan'));
  } finally { sibuk = false; }
}

export function nonaktifPlaylist() {
  if (daftar.aktif) return ubah(d => { d.aktif = ''; });
}

function isi() {
  const d = daftar;
  return `<div class="bh-sh-lbl">${t('Playlist wallpaper')} · ${d.items.length}/24</div>
    <input type="file" hidden multiple data-pl-file accept="image/jpeg,image/png,image/webp,image/gif">
    <div class="pl-aksi"><button type="button" data-pl="tambah">＋ ${t('Tambah gambar')}</button>
    ${d.items.length ? `<button type="button" data-pl="acak">⤨ ${t('Acak')}</button>
      <button type="button" data-pl="favorit" aria-pressed="${!!d.favorit}">★ ${t('Favorit saja')}</button>
      <button type="button" data-pl="mati" aria-pressed="${!d.aktif}">${t('Tanpa playlist')}</button>` : ''}</div>
    <div class="pl-grid">${d.items.map(x => `<div data-pl-id="${x.id}">
      <button type="button" data-pl="pilih" aria-pressed="${d.aktif===x.id}"><img alt="" src="${x.mini}"><span>${esc(x.nama)}</span></button>
      <button type="button" data-pl="bintang" aria-label="${t('Favorit')}: ${esc(x.nama)}" aria-pressed="${!!x.bintang}">${x.bintang?'★':'☆'}</button>
      <button type="button" data-pl="hapus" aria-label="${t('Hapus')}: ${esc(x.nama)}">×</button>
    </div>`).join('')}</div>`;
}

export async function pasangPlaylist(panel) {
  if (!panel) return;
  await muatPlaylist();
  panel.innerHTML = isi();
  panel.onclick = async e => {
    const btn = e.target.closest('[data-pl]');
    if (!btn || sibuk) return;
    const aksi = btn.dataset.pl;
    const id = btn.closest('[data-pl-id]')?.dataset.plId;
    if (aksi === 'tambah') return panel.querySelector('[data-pl-file]').click();
    if (aksi === 'hapus' && !confirm(t('Hapus gambar dari playlist?'))) return;
    await ubah((d,berkas) => {
      const item = d.items.find(x => x.id === id);
      if (aksi === 'acak') return acak(d);
      d.sisa = [];
      if (aksi === 'pilih') d.aktif = id;
      if (aksi === 'mati') d.aktif = '';
      if (aksi === 'favorit') d.favorit = !d.favorit;
      if (aksi === 'bintang') item.bintang = !item.bintang;
      if (aksi === 'hapus') {
        d.items = d.items.filter(x => x.id !== id);
        berkas.push([id,null]);
        if (d.aktif === id) d.aktif = d.items[0]?.id || '';
      }
      if (!d.items.some(x => x.bintang)) d.favorit = false;
    });
    panel.innerHTML = isi();
    panel.querySelector(`${id ? `[data-pl-id="${id}"] ` : ''}[data-pl="${aksi}"]`)?.focus({preventScroll:true});
  };
  panel.onchange = async e => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    panel.setAttribute('aria-busy','true');
    await ubah(async (d,berkas) => {
      if (files.length+d.items.length > 24) throw Error();
      for (const file of files) {
        const item = await gambar(file);
        d.items.push(item);
        berkas.push([item.id,file]);
      }
      d.aktif = berkas[0][0];
      d.sisa = [];
    });
    panel.removeAttribute('aria-busy');
    panel.innerHTML = isi();
  };
}
