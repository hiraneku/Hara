import { bukaTujuanDock } from './tautan-catatan.js?v=20261216024527';
import { tujuanDock, anggotaFolder } from './dock.js?v=20261216024527';
import { perbaruiIndikator } from './indikator-dock.js?v=20261216024527';
import { daftarkanPenanganKembali } from '../core/router.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';

let aktif;
export function tutupFolder() { aktif?.close(); }

export function bukaFolder(id, gaya, notes) {
  if (aktif?.open) return;
  const fitur = tujuanDock();
  const data = gaya.fitur[id];
  if (!fitur.has(id)) return;
  const anggota = anggotaFolder(id,data,fitur);
  const dialog = document.createElement('dialog');
  dialog.className = 'bh-galeri bh-folder';
  dialog.dataset.indikator = gaya.indikator;
  dialog.setAttribute('aria-labelledby','bh-folder-nama');
  dialog.innerHTML = `<header><h2 id="bh-folder-nama">${esc(data?.folder || fitur.get(id).label)}</h2>
    <button type="button" aria-label="${t('Tutup')}">×</button></header>
    <div class="bh-folder-isi">${anggota.map(k => {
      const x = fitur.get(k);
      const gayaItem = gaya.fitur[k];
      const nama = gayaItem?.nama || x.label;
      const lengkap = esc(nama === x.label ? nama : `${nama} · ${x.label}`);
      return `<button type="button" data-favorit="${esc(k)}" title="${lengkap}" aria-label="${lengkap}">
        <span class="bh-alat-ikon"><svg class="ico" aria-hidden="true"><use href="#${esc(gayaItem?.ikon || x.ikon)}"/></svg></span>${esc(nama)}</button>`;
    }).join('')}</div>`;
  perbaruiIndikator(dialog,notes);
  dialog.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    dialog.close();
    if (fitur.has(btn.dataset.favorit)) bukaTujuanDock(fitur.get(btn.dataset.favorit));
  });
  const lepas = daftarkanPenanganKembali(() => {
    if (!dialog.open) return false;
    dialog.close();
    return true;
  });
  dialog.addEventListener('close', () => {
    lepas();
    if (aktif === dialog) aktif = null;
    dialog.remove();
  }, {once:true});
  aktif = dialog;
  document.body.append(dialog);
  dialog.showModal();
}
