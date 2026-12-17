import { pasangPusatKabar } from './pusat-kabar.js?v=20261216024527';
import { aktivitas } from '../core/aktivitas.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { daftarkanPenanganKembali } from '../core/router.js?v=20261216024527';

const ikon = {
  fokus:'M9 2h6M12 10v4l3 1M18 7l2-2 M21 14a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
  musik:'M4 10v4m4-9v14m4-11v8m4-13v18m4-11v4',
  rekaman:'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3',
  proses:'M12 3v13m-5-5 5 5 5-5M4 18v3h16v-3',
};
const nama = {musik:'Musik',fokus:'Fokus',rekaman:'Rekaman',ekspor:'Ekspor',impor:'Impor',renamer:'Renamer',unduhan:'Unduhan',cadangan:'Cadangan',pembaruan:'Pembaruan'};
const status = {aktif:'Aktif',jeda:'Jeda',memuat:'Memuat…',menyimpan:'Menyimpan…'};
function jam(s) {
  return [s>=3600?Math.floor(s/3600):null,Math.floor(s/60)%60,s%60].filter(x=>x!==null).map(n=>String(n).padStart(2,'0')).join(':');
}
export function infoKapsul(a) {
  const persen = a.total ? Math.round(100*a.posisi/a.total) : null;
  const media = ['musik','rekaman','fokus'].includes(a.jenis);
  const nilai = media ? jam(a.jenis==='fokus'?a.total-a.posisi:a.posisi) : persen===null?'…':`${persen}%`;
  const judul = t(a.istirahat?'Istirahat':nama[a.jenis]);
  const detail = media && a.total ? `${jam(a.posisi)} / ${jam(a.total)}` : nilai;
  return {judul,nilai,detail,persen,fase:t(status[a.status])};
}

let bersihkan;
export function lepasKapsul() { bersihkan?.(); }
export function pasangKapsul(root, kendali) {
  lepasKapsul();
  const bar = root?.querySelector('.bh-sticky-bar');
  const atas = root?.querySelector('.bh-topbar');
  if (!bar || !atas) return;
  const lepasPusat = pasangPusatKabar(root);
  const panel = document.createElement('div');
  panel.className = 'ka-panel';
  panel.id = 'ka-detail';
  panel.hidden = true;
  atas.after(panel);
  panel.innerHTML = '<div><strong></strong><span></span></div><progress max="100"></progress><small></small>';
  const pilihan = document.createElement('section');
  pilihan.className = 'ka-pilih';
  const aksi = document.createElement('button');
  aksi.type = 'button';
  aksi.className = 'ka-aksi';
  const pesan = document.createElement('small');
  pesan.setAttribute('role','status');
  panel.append(aksi,pesan,pilihan);
  let terpilih;
  aksi.onclick = async()=>{
    if (aksi.disabled || !terpilih) return;
    const sumber = terpilih;
    utama = sumber.jenis;
    aksi.disabled = true;
    pesan.textContent = '';
    try {
      if (await kendali(sumber)===false) pesan.textContent = t('Kontrol tidak tersedia');
    } catch { pesan.textContent = t('Kontrol tidak tersedia'); }
    finally { aksi.disabled = false; }
  };
  let utama;
  const tombol = [false,true].map(ringkas=>{
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ka-pil';
    btn.setAttribute('aria-controls',panel.id);
    btn.setAttribute('aria-expanded','false');
    btn.innerHTML = `<i><svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg></i><span></span><b></b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;
    const kedua = document.createElement('em');
    kedua.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg><time></time><small></small>';
    btn.lastElementChild.before(kedua);
    if (ringkas) bar.prepend(btn); else atas.after(btn);
    btn.onclick = ()=>{
      if (!panel.hidden) return tutup();
      btn.after(panel);
      panel.hidden = false;
      tampil(aktivitas.baca());
      btn.setAttribute('aria-expanded','true');
    };
    return btn;
  });
  function tutup() {
    if (panel.hidden) return false;
    panel.hidden = true;
    tombol.forEach(btn=>btn.setAttribute('aria-expanded','false'));
    return true;
  }
  function luar(e) { if (!panel.contains(e.target) && !tombol.some(b=>b.contains(e.target))) tutup(); }
  function tombolEsc(e) { if (e.key==='Escape' && tutup()) e.preventDefault(); }
  const lepasBack = daftarkanPenanganKembali(tutup);
  document.addEventListener('pointerdown',luar,true);
  document.addEventListener('focusin',luar);
  document.addEventListener('keydown',tombolEsc);
  bar.addEventListener('ka-gulir',tutup);
  function tampil(daftar) {
    if (!daftar.some(x=>x.jenis===utama)) utama = null;
    const a = daftar.find(x=>x.jenis===utama) || daftar[0];
    const b = daftar.find(x=>x!==a);
    bar.classList.toggle('ka-ada',!!a);
    tombol.forEach(btn=>{btn.hidden = !a;});
    if (terpilih?.jenis!==a?.jenis) pesan.textContent = '';
    terpilih = a;
    if (!a) return tutup();
    const {judul,nilai,detail,persen,fase} = infoKapsul(a);
    for (const btn of tombol) {
      if (btn.dataset.jenis!==a.jenis) {
        btn.dataset.jenis = a.jenis;
        btn.querySelector('path').setAttribute('d',ikon[a.jenis] || ikon.proses);
      }
      btn.dataset.status = a.status;
      const nama = btn.querySelector('span');
      if (nama.textContent!==judul) nama.textContent = judul;
      btn.querySelector('b').textContent = nilai;
      const kedua = btn.querySelector('em');
      kedua.hidden = !b;
      let label = `${judul} · ${fase} · ${nilai}`;
      if (b) {
        const info = infoKapsul(b);
        kedua.dataset.jenis = b.jenis;
        kedua.querySelector('path').setAttribute('d',ikon[b.jenis] || ikon.proses);
        kedua.querySelector('time').textContent = info.nilai;
        kedua.querySelector('small').textContent = daftar.length>2?`+${daftar.length-2}`:'';
        label += `, ${info.judul} · ${info.fase} · ${info.nilai}`;
      }
      btn.setAttribute('aria-label',label);
      btn.style.setProperty('--ka-progres',`${persen??0}%`);
    }
    if (panel.hidden) return;
    // Pertahankan tombol dan fokus keyboard saat detik atau prioritas berubah.
    const kunci = daftar.map(x=>x.jenis).sort().join(',');
    if (pilihan.dataset.kunci!==kunci) {
      pilihan.dataset.kunci = kunci;
      pilihan.replaceChildren();
      if (b) for (const item of daftar) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.jenis = item.jenis;
        btn.onclick = ()=>{ utama = item.jenis; tampil(aktivitas.baca()); };
        pilihan.append(btn);
      }
    }
    for (const btn of pilihan.children) {
      const item = daftar.find(x=>x.jenis===btn.dataset.jenis);
      const info = infoKapsul(item);
      btn.textContent = `${info.judul} · ${info.fase} · ${info.nilai}`;
      btn.setAttribute('aria-pressed',String(item===a));
    }
    aksi.hidden = !kendali || !['musik','fokus','rekaman'].includes(a.jenis) || !['aktif','jeda'].includes(a.status);
    const teks = a.status==='aktif'?t('Jeda'):t('Lanjutkan');
    if (aksi.textContent!==teks) aksi.textContent = teks;
    panel.dataset.jenis = a.jenis;
    panel.querySelector('strong').textContent = judul;
    panel.querySelector('span').textContent = fase;
    const progress = panel.querySelector('progress');
    progress.setAttribute('aria-label',judul);
    if (persen===null) progress.removeAttribute('value'); else progress.value = persen;
    panel.querySelector('small').textContent = detail;
  }
  const stop = aktivitas.ikuti(tampil);
  bersihkan = ()=>{
    lepasPusat(); stop(); lepasBack();
    document.removeEventListener('pointerdown',luar,true);
    document.removeEventListener('focusin',luar);
    document.removeEventListener('keydown',tombolEsc);
    bar.removeEventListener('ka-gulir',tutup);
    bar.classList.remove('ka-ada');
    tombol.forEach(b=>b.remove()); panel.remove(); bersihkan = null;
  };
}
