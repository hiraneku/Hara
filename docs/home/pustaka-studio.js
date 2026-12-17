import { normalisasiTemaBeranda, pasanganGradasiLatar, warnaAksenAktif } from './beranda-tema.js?v=20261216024527';
import { simpanBerkasPerangkat } from '../core/unduh-berkas.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';

const KEY = 'hara.studio.pustaka.v1';
const MAKS = 65536;
// Daftar izin eksplisit. Jangan menyalin seluruh objek tema ke berkas publik.
const kolom = {
  hero:['layout','font','jam','formatJam','detik','hurufJam','bobotJam','spasiJam','posisiJam','warnaJam','efekJam','tanggalHero','partikel','gerak'],
  atas:['tinggi','gelap','pixelArt'],
  latar:['mode','preset','warna1','warna2','pola','nuansaWaktu'],
  kartu:['corak','gaya','opasitas','rim','frostTerang'],
  aksen:['mode','warna'],widget:['jarak'],
};
export function visualPublik(data) {
  const d = normalisasiTemaBeranda(data);
  const {c1,c2} = pasanganGradasiLatar(d);
  const hasil = {};
  for (const [k,keys] of Object.entries(kolom)) hasil[k] = Object.fromEntries(keys.map(p=>[p,d[k][p]]));
  Object.assign(hasil.latar,{mode:d.latar.mode === 'bawaan' ? 'bawaan' : 'gradasi',preset:'kustom',warna1:c1,warna2:c2});
  hasil.aksen = {mode:'kustom',warna:warnaAksenAktif(d)};
  return hasil;
}
export function eksporTema(tema) {
  return JSON.stringify({format:'hara-theme',versi:1,visual:visualPublik(tema)},null,2);
}
export function imporTema(teks) {
  if (typeof teks !== 'string' || teks.length > MAKS) throw Error();
  const obj = JSON.parse(teks);
  if (obj?.format !== 'hara-theme' || obj.versi !== 1 || Object.keys(obj).length !== 3) throw Error();
  const data = obj.visual;
  const valid = visualPublik(data);
  if (Object.keys(data).length !== Object.keys(kolom).length) throw Error();
  for (const [k,keys] of Object.entries(kolom)) {
    if (Object.keys(data[k]).length !== keys.length || keys.some(p=>valid[k][p] !== data[k][p])) throw Error();
  }
  return valid;
}
function bacaKoleksi() {
  const list = JSON.parse(localStorage.getItem(KEY) ?? '[]');
  if (!Array.isArray(list) || list.length > 24) throw Error();
  return list.map(x=>{
    if (typeof x?.id !== 'string' || !/^[a-f0-9]{24}$/.test(x.id) || typeof x.nama !== 'string' || !x.visual) throw Error();
    return {id:x.id,nama:x.nama.slice(0,40),favorit:!!x.favorit,visual:visualPublik(x.visual)};
  });
}
export function pustaka() {
  try { return bacaKoleksi(); } catch { return []; }
}
export function simpanKoleksi(aksi,id,nama,tema) {
  // Jangan timpa koleksi yang gagal dibaca dengan daftar kosong.
  const list = bacaKoleksi();
  const item = list.find(x=>x.id===id);
  if (aksi==='baru' || aksi==='salin') {
    if (list.length >= 24) throw Error('penuh');
    const label = aksi==='salin' ? `${item.nama.slice(0,33)} (2)` : nama.trim().slice(0,40);
    if (!label) throw Error('nama');
    const uid = Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join('');
    list.unshift({id:uid,nama:label,favorit:false,visual:aksi==='salin'?item.visual:visualPublik(tema)});
  } else if (!item) throw Error();
  else if (aksi==='favorit') item.favorit = !item.favorit;
  else if (aksi==='hapus') list.splice(list.indexOf(item),1);
  else if (aksi==='perbarui') item.visual = visualPublik(tema);
  else throw Error();
  localStorage.setItem(KEY,JSON.stringify(list));
}

export function koleksiHtml() {
  const items = pustaka().sort((a,b)=>Number(b.favorit)-Number(a.favorit));
  return `<div class="hs-pribadi"><div class="hs-opsi">
    <button type="button" data-lib="impor">${t('Impor')}</button><button type="button" data-lib="ekspor">${t('Ekspor draf')}</button></div>
    <input type="file" accept=".hara-theme,application/json" data-lib-file hidden>
    <p>${t('Berkas .hara-theme hanya memuat gaya visual.')}</p>
    <div class="hs-nama"><input class="bh-sh-in" data-lib-nama maxlength="40" placeholder="${t('Nama tema')}" aria-label="${t('Nama tema')}"><button type="button" data-lib="baru">＋ ${t('Simpan')}</button></div>
    <p>${t('Koleksi disimpan langsung di perangkat.')} · ${items.length}/24</p>
    ${items.map(x=>`<article data-lib-id="${x.id}">
      <button type="button" data-lib="pakai"><i style="background:linear-gradient(135deg,${x.visual.latar.warna1},${x.visual.latar.warna2});border-color:${x.visual.aksen.warna}"></i>${esc(x.nama)}</button>
      <button type="button" data-lib="favorit" aria-label="${t('Favorit')}: ${esc(x.nama)}" aria-pressed="${x.favorit}">${x.favorit?'★':'☆'}</button>
      <div>${[['salin','Duplikat'],['perbarui','Timpa'],['bagikan','Ekspor'],['hapus','Hapus']].map(([k,l])=>`<button type="button" data-lib="${k}">${t(l)}</button>`).join('')}</div></article>`).join('')}</div>`;
}

export async function aksiPustaka(btn,panel,model,render) {
  const aksi = btn.dataset.lib;
  const id = btn.closest('[data-lib-id]')?.dataset.libId;
  const pesan = key => { panel.querySelector('[role=status]').textContent = t(key); };
  try {
    if (aksi==='impor') return panel.querySelector('[data-lib-file]').click();
    if (btn.matches('[data-lib-file]')) {
      const file = btn.files[0];
      if (!file) return;
      if (file.size > MAKS) throw Error();
      const patch = imporTema(await file.text());
      if (!btn.isConnected) return;
      model.ubah(patch);
      render();
      return pesan('Tema dimuat ke draf');
    }
    const item = pustaka().find(x=>x.id===id);
    if (aksi==='ekspor' || aksi==='bagikan') {
      const hasil = await simpanBerkasPerangkat('Hara.hara-theme',eksporTema(aksi==='ekspor'?model.tema:item.visual),'application/json');
      if (!hasil.lokasi) throw Error();
      return;
    }
    if (aksi==='pakai') {
      model.ubah(item.visual);
      render();
      return pesan('Tema dimuat ke draf');
    }
    if (aksi==='hapus' && !confirm(t('Hapus tema ini?'))) return;
    if (aksi==='perbarui' && !confirm(t('Timpa tema dengan draf?'))) return;
    simpanKoleksi(aksi,id,panel.querySelector('[data-lib-nama]').value,model.tema);
    render();
    panel.querySelector(`[data-lib-id="${id}"] [data-lib="${aksi}"]`)?.focus({preventScroll:true});
  } catch (err) {
    if (btn.matches('[data-lib-file]')) { btn.value=''; return pesan('Berkas tema tidak valid'); }
    pesan(err.message==='penuh'?'Koleksi penuh':err.message==='nama'?'Isi nama tema':'Pengaturan gagal disimpan');
  }
}
