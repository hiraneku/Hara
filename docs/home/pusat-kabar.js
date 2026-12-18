import { bacaKabar, ikutiKabar, ubahKabar } from '../core/kabar.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { go, daftarkanPenanganKembali } from '../core/router.js?v=20261216024527';

const label = {ekspor:'Ekspor',impor:'Impor',cadangan:'Cadangan',renamer:'Renamer',unduhan:'Unduhan model',pembaruan:'Unduhan pembaruan'};
export function pasangPusatKabar(root) {
  const btn = root.querySelector('.ka-lonceng');
  if (!btn) return ()=>{};
  const dialog = document.createElement('dialog');
  dialog.className = 'ka-kabar';
  dialog.setAttribute('aria-labelledby','ka-kabar-judul');
  dialog.innerHTML = '<header><h2 id="ka-kabar-judul"></h2><button type="button" autofocus>×</button></header><p></p><ol></ol>';
  root.append(dialog);
  const tutup = dialog.querySelector('button');
  tutup.setAttribute('aria-label',t('Tutup'));
  tutup.onclick = ()=>dialog.close();
  dialog.querySelector('h2').textContent = t('Pusat notifikasi');
  let timer;
  function tombol(aksi,teks,fn) {
    const el = document.createElement('button');
    el.type = 'button';
    el.dataset.aksi = aksi;
    el.textContent = t(teks);
    el.onclick = fn;
    return el;
  }
  function tampil(data) {
    clearTimeout(timer);
    const kini = Date.now();
    const berikut = Math.min(...data.map(x=>Math.min(x.tunda || Infinity,x.waktu+7*86400000)));
    if (!document.hidden && data.length) {
      timer = setTimeout(segarkan,Math.max(1,berikut-kini+1));
      timer?.unref?.();
    }
    const aktif = data.filter(x=>!x.tunda);
    const baru = aktif.filter(x=>!x.baca).length;
    btn.classList.toggle('ada-kabar',baru>0);
    btn.setAttribute('aria-label',`${t('Pusat notifikasi')} (${baru})`);
    if (!dialog.open) return;
    const isi = dialog.querySelector('ol');
    const format = new Intl.DateTimeFormat(document.documentElement.lang||'id',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
    dialog.querySelector('p').textContent = data.length?t('Di perangkat ini · 7 hari terakhir'):t('Belum ada notifikasi');
    const fokus = dialog.contains(document.activeElement) && document.activeElement.dataset.aksi;
    const indeks = [...isi.children].indexOf(document.activeElement?.closest('li'));
    const id = document.activeElement?.closest('li')?.dataset.id;
    isi.replaceChildren();
    const menu = dialog.querySelector('footer') || document.createElement('footer');
    menu.replaceChildren();
    isi.before(menu);
    if (baru) menu.append(tombol('semua','Baca semua',()=>ubahKabar('semua')));
    if (data.length) menu.append(tombol('bersihkan','Hapus semua',()=>{
      if (window.confirm(t('Hapus semua notifikasi?'))) ubahKabar('bersihkan');
    }));
    for (const [kategori,jenis] of [['Data',['impor','ekspor','cadangan']],['Berkas',['renamer']],['Unduhan',['unduhan','pembaruan']]]) {
      const grup = aktif.filter(x=>jenis.includes(x.jenis));
      for (const item of grup) {
        const li = document.createElement('li');
        li.dataset.id = item.id;
        li.classList.toggle('gagal',item.gagal);
        li.classList.toggle('baru',!item.baca);
        li.innerHTML = '<div><strong></strong><time></time></div><span></span><section></section>';
        if (item===grup[0]) {
          const h = document.createElement('h3');
          h.textContent = t(kategori);
          li.prepend(h);
        }
        li.querySelector('strong').textContent = t(label[item.jenis]);
        li.querySelector('time').textContent = format.format(item.waktu);
        li.querySelector('span').textContent = item.gagal?t('Gagal'):t('Selesai');
        const aksi = li.querySelector('section');
        aksi.append(tombol('buka','Buka',()=>{
          dialog.close();
          ubahKabar('baca',item.id);
          go(({renamer:'renamer',unduhan:'asisten-mesin'})[item.jenis] || 'set');
        }));
        if (!item.baca) aksi.append(tombol('baca','Baca',()=>ubahKabar('baca',item.id)));
        aksi.append(tombol('tunda','Tunda 1 jam',()=>ubahKabar('tunda',item.id)),tombol('hapus','Hapus',()=>ubahKabar('hapus',item.id)));
        isi.append(li);
      }
    }
    if (aktif.length<data.length) dialog.querySelector('p').textContent += ` · ${t('Ditunda')}: ${data.length-aktif.length}`;
    if (fokus) {
      const baris = [...isi.children].find(li=>li.dataset.id===id) || isi.children[Math.min(indeks,isi.children.length-1)];
      const sasaran = [...(baris || menu).querySelectorAll('button')].find(el=>el.dataset.aksi===fokus);
      (sasaran || baris?.querySelector('button') || tutup).focus({preventScroll:true});
    }
  }
  function segarkan() { tampil(bacaKabar()); }
  document.addEventListener('visibilitychange',segarkan);
  tampil(bacaKabar());
  btn.onclick = ()=>{ dialog.showModal(); tampil(bacaKabar()); };
  dialog.onclick = e=>{ if (e.target===dialog) dialog.close(); };
  const lepas = ikutiKabar(tampil);
  const kembali = daftarkanPenanganKembali(()=>{
    if (!dialog.open) return false;
    dialog.close(); return true;
  });
  return ()=>{ clearTimeout(timer); document.removeEventListener('visibilitychange',segarkan); lepas(); kembali(); btn.onclick = null; dialog.remove(); };
}
