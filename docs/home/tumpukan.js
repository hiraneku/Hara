import { t } from '../core/i18n.js?v=20261216024527';
import { DAFTAR_WIDGET_BERANDA } from './beranda-tema.js?v=20261216024527';
import { pasanganGrid } from './tata-letak.js?v=20261216024527';

// Satu navigasi berpindah bersama halaman aktif, tanpa kloning isi atau ID.
export function lepasTumpukan(wadah) {
  wadah.querySelectorAll('.bh-halaman').forEach(nav => nav.remove());
  for (const el of wadah.children) el.removeAttribute('data-terlipat');
}

export function tampilTumpukan(wadah, {sambung = {}, lebar}) {
  if (!wadah) return;
  lepasTumpukan(wadah);
  const grup = [];
  const id = el => el.dataset.bhWidget;
  for (const slot of wadah.children) {
    if (slot.hidden) continue;
    if (grup.length && sambung[id(slot)] === id(grup.at(-1).at(-1))) grup.at(-1).push(slot);
    else grup.push([slot]);
  }
  const kecil = pasanganGrid(grup.map(g => g.length === 1 ? id(g[0]) : ''), lebar);
  for (const halaman of grup) {
    for (const slot of halaman) slot.dataset.span = kecil.has(id(slot)) ? 2 : 4;
    if (halaman.length === 1) continue;
    const nav = document.createElement('div');
    nav.className = 'bh-halaman';
    nav.setAttribute('role','group');
    nav.setAttribute('aria-label',t('Tumpukan widget'));
    const status = document.createElement('span');
    status.setAttribute('aria-live','polite');
    const nama = halaman.map(slot => t(DAFTAR_WIDGET_BERANDA.find(w => w.id === id(slot)).nama));
    let indeks = Math.max(0, halaman.findIndex(slot => id(slot) === halaman[0].dataset.pilihan));
    function pilih(i, fokus) {
      indeks = (i + halaman.length) % halaman.length;
      halaman[0].dataset.pilihan = id(halaman[indeks]);
      halaman.forEach((slot,j) => slot.toggleAttribute('data-terlipat', j !== indeks));
      halaman[indeks].prepend(nav);
      status.textContent = `${indeks+1} / ${halaman.length} · ${nama[indeks]}`;
      fokus?.focus({preventScroll:true});
    }
    for (const delta of [-1,1]) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = delta < 0 ? '‹' : '›';
      btn.setAttribute('aria-label',t(delta < 0 ? 'Sebelumnya' : 'Berikutnya'));
      btn.onclick = () => pilih(indeks + delta, btn);
      nav.append(btn);
      if (delta < 0) nav.append(status);
    }
    pilih(indeks);
  }
}
