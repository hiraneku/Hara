import { daftarFitur } from '../core/menu-fitur.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';

export const DOCK_AWAL = Object.freeze(['u-notes','u-kal','u-task','u-rem']);

// Jangan bergantung pada urutan inisialisasi app saat membaca preferensi.
export function dockValid(raw, tersedia) {
  const ids = Array.isArray(raw) ? raw : [];
  const dipakai = new Set();
  const valid = id => typeof id === 'string' && /^u-[a-z0-9-]{1,48}$/.test(id)
    && !dipakai.has(id) && (!tersedia || tersedia.has(id));
  const hasil = DOCK_AWAL.map((_,i) => {
    if (!valid(ids[i])) return null;
    dipakai.add(ids[i]);
    return ids[i];
  });
  // Isi hanya lubang yang rusak; jangan geser favorit lain.
  for (let i=0; i<hasil.length; i++) {
    if (hasil[i]) continue;
    const id = [DOCK_AWAL[i], ...DOCK_AWAL, ...(tersedia?.keys() || [])].find(valid);
    if (!id) continue;
    hasil[i] = id;
    dipakai.add(id);
  }
  return hasil.filter(Boolean);
}

export function pilihDock(ids, posisi, id) {
  const baru = [...ids];
  const lama = baru.indexOf(id);
  if (lama !== -1) baru[lama] = ids[posisi];
  baru[posisi] = id;
  return baru;
}

// Hanya tujuan utama, bukan aksi yang mengubah isi catatan.
export function tujuanDock() {
  return new Map(daftarFitur().filter(x => x.utama).map(x => [x.id,x]));
}

function simbol(ikon) {
  return `<svg class="ico" aria-hidden="true"><use href="#${esc(ikon)}"/></svg>`;
}

export function isiDock(ids) {
  const fitur = tujuanDock();
  const label = ['Catatan','Kalender','Tugas','Pengingat'];
  const ikon = ['i-note','i-cal','i-check2','i-bell'];
  const tombol = dockValid(ids, fitur.size ? fitur : null).map(id => {
    const i = DOCK_AWAL.indexOf(id);
    const x = fitur.get(id);
    if (!x && i < 0) return '';
    const nama = esc(x?.label || t(label[i]));
    return `<button type="button" class="bh-alat-item aktif" data-bh="favorit" data-favorit="${esc(id)}" title="${nama}" aria-label="${nama}">
      <span class="bh-alat-ikon">${simbol(x?.ikon || ikon[i])}</span><span>${nama}</span></button>`;
  });
  tombol.push(`<button type="button" class="bh-alat-item aktif" data-bh="lainnya"><span class="bh-alat-ikon">${simbol('i-grid-canvas')}</span><span>${t('Lainnya')}</span></button>`);
  return tombol.join('');
}

export function pengaturanDock(ids) {
  const fitur = tujuanDock();
  if (fitur.size < 4) return '';
  const pilihan = dockValid(ids,fitur);
  return `<details class="bh-dock-atur">
    <summary>${t('Pintasan favorit')}</summary>
    <p>${t('Pilih empat fitur. Pilihan yang sama akan bertukar posisi.')}</p>
    ${pilihan.map((id,i) => `<label><span>${i+1}</span><select data-dock="${i}" aria-label="${t('Pintasan favorit')} ${i+1}">
      ${[...fitur.values()].map(x => `<option value="${esc(x.id)}" ${x.id === id ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}
    </select></label>`).join('')}
    <button type="button" class="bh-sh-btn" data-bha="reset-dock">${t('Pulihkan pintasan awal')}</button>
    <small role="status"></small>
  </details>`;
}
