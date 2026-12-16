import { t } from '../core/i18n.js?v=20261216024527';
import { DAFTAR_WIDGET_BERANDA } from './beranda-tema.js?v=20261216024527';
import { pasanganGrid, halamanAwal } from './tata-letak.js?v=20261216024527';

// Satu navigasi berpindah bersama halaman aktif, tanpa kloning isi atau ID.
export function lepasTumpukan(wadah) {
  wadah.querySelectorAll('.bh-halaman').forEach(nav => nav.remove());
  for (const el of wadah.children) {
    el.removeAttribute('data-terlipat');
    delete el.dataset.halamanAktif;
  }
}

export function tampilTumpukan(wadah, {sambung = {}, lebar, cerdas = {}}, pratinjau = false) {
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
    const pintar = !!cerdas[id(halaman[0])];
    nav.classList.toggle('bh-cerdas', pintar);
    nav.setAttribute('aria-label',t(pintar ? 'Tumpukan cerdas' : 'Tumpukan widget'));
    const status = document.createElement('span');
    status.setAttribute('aria-live','polite');
    const nama = halaman.map(slot => t(DAFTAR_WIDGET_BERANDA.find(w => w.id === id(slot)).nama));
    // Evaluasi hanya saat tumpukan pertama kali tampil. Penyegaran tema
    // dan pratinjau tidak boleh mengganti pilihan pengguna di Beranda.
    const ids = halaman.map(id);
    const data = halaman[0].dataset;
    const tanda = `${pintar}:${ids.join(',')}`;
    const awal = !pratinjau && data.grup === tanda ? data.pilihan
      : pintar ? halamanAwal(ids, new Date().getHours()) : ids[0];
    let indeks = Math.max(0, ids.indexOf(awal));
    function pilih(i, fokus) {
      indeks = (i + halaman.length) % halaman.length;
      if (!pratinjau) { data.grup = tanda; data.pilihan = ids[indeks]; }
      halaman.forEach((slot,j) => {
        slot.dataset.halamanAktif = ids[indeks];
        slot.toggleAttribute('data-terlipat', j !== indeks);
      });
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
