import { bacaKabar, ikutiKabar } from '../core/kabar.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { daftarkanPenanganKembali } from '../core/router.js?v=20261216024527';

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
  function tampil(data) {
    btn.classList.toggle('ada-kabar',data.length>0);
    btn.setAttribute('aria-label',`${t('Pusat notifikasi')} (${data.length})`);
    if (!dialog.open) return;
    dialog.querySelector('p').textContent = data.length?t('Di perangkat ini · 7 hari terakhir'):t('Belum ada notifikasi');
    const list = dialog.querySelector('ol');
    const format = new Intl.DateTimeFormat(document.documentElement.lang||'id',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
    list.replaceChildren();
    for (const item of data) {
      const li = document.createElement('li');
      li.classList.toggle('gagal',item.gagal);
      li.innerHTML = '<div><strong></strong><time></time></div><span></span>';
      li.querySelector('strong').textContent = t(label[item.jenis]);
      li.querySelector('time').textContent = format.format(item.waktu);
      li.querySelector('span').textContent = item.gagal?t('Gagal'):t('Selesai');
      list.append(li);
    }
  }
  tampil(bacaKabar());
  btn.onclick = ()=>{ dialog.showModal(); tampil(bacaKabar()); };
  dialog.onclick = e=>{ if (e.target===dialog) dialog.close(); };
  const lepas = ikutiKabar(tampil);
  const kembali = daftarkanPenanganKembali(()=>{
    if (!dialog.open) return false;
    dialog.close(); return true;
  });
  return ()=>{ lepas(); kembali(); btn.onclick = null; dialog.remove(); };
}
