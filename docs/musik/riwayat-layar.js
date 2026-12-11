import { cur, go } from '../core/router.js?v=20261211222522';
import { esc } from '../core/dom.js?v=20261211222522';
import { t as tr } from '../core/i18n.js?v=20261211222522';
import * as S from './simpan.js?v=20261211222522';
import * as A from './aksi.js?v=20261211222522';
import * as R from './riwayat.js?v=20261211222522';
import { formatWaktu } from './logika.js?v=20261211222522';
import { ikon } from './ikon.js?v=20261211222522';

let terpasang = false;

export function riwayatView() {
  const data = R.ambilRiwayat();
  const stats = R.statistikRiwayat(id => S.laguById(id)?.durasi || 0);
  const topRows = stats.topLagu.map((item, idx) => {
    const lagu = S.laguById(item.id);
    if (!lagu) return '';
    return `<li class="mus-item"><button type="button" class="mus-item-buka" data-riwayat="play" data-id="${esc(item.id)}"><span class="mus-peringkat">${idx + 1}</span><span class="mus-thumb-wrap"><span class="mus-thumb" data-sampul-id="${esc(item.id)}">${ikon('nota')}</span></span><span class="mus-item-teks"><span class="mus-item-judul">${esc(lagu.nama)}</span><span class="mus-item-sub">${item.jumlah}× ${tr('diputar')}${item.totalDetik ? ` · ${R.formatDurasiRingkas(item.totalDetik)}` : ''}</span></span></button></li>`;
  }).filter(Boolean).join('');

  const rows = data.map(x => {
    const lagu = S.laguById(x.id);
    if (!lagu) return '';
    return `<li class="mus-item"><button type="button" class="mus-item-buka" data-riwayat="play" data-id="${esc(x.id)}"><span class="mus-thumb-wrap"><span class="mus-thumb" data-sampul-id="${esc(x.id)}">${ikon('nota')}</span></span><span class="mus-item-teks"><span class="mus-item-judul">${esc(lagu.nama)}</span><span class="mus-item-sub">${new Date(x.waktu).toLocaleString()} · ${formatWaktu(lagu.durasi)}</span></span></button><button type="button" class="mus-ikon-btn mus-ikon-kecil" data-riwayat="hapus-satu" data-waktu="${x.waktu}" data-id="${esc(x.id)}" aria-label="${tr('Hapus entri riwayat')}">${ikon('x')}</button></li>`;
  }).filter(Boolean).join('');

  return `<div class="mus mus-set"><header class="mus-set-kepala"><span class="mus-set-ikon">${ikon('list')}</span><div><h2 class="mus-set-h">${tr('Riwayat & statistik')}</h2><p class="mus-catatan">${stats.total} ${tr('pemutaran')} · ${stats.lagu} ${tr('lagu unik')}</p></div></header>
  <section class="mus-kartu mus-set-kartu">
    <div class="mus-stat-grid" aria-label="${tr('Ringkasan mendengarkan')}">
      <div class="mus-stat-sel"><strong data-stat="total">${stats.total}</strong><span>${tr('Total putar')}</span></div>
      <div class="mus-stat-sel"><strong data-stat="unik">${stats.lagu}</strong><span>${tr('Lagu unik')}</span></div>
      <div class="mus-stat-sel"><strong data-stat="durasi">${R.formatDurasiRingkas(stats.totalDetik)}</strong><span>${tr('Waktu dengar')}</span></div>
    </div>
    <p class="mus-catatan mus-set-pad">${tr('Riwayat tersimpan lokal di perangkat ini saja. Matikan atau hapus kapan saja; tidak ada sinkronisasi.')}</p>
    <label class="mus-pg-baris"><span>${tr('Simpan riwayat pemutaran')}</span><input type="checkbox" data-riwayat="toggle"${R.riwayatAktif() ? ' checked' : ''}></label>
    <button type="button" class="mus-set-bahaya mus-set-bahaya-kecil" data-riwayat="clear">${ikon('trash')}<span>${tr('Hapus riwayat')}</span></button>
  </section>
  ${topRows ? `<section class="mus-kartu mus-set-kartu"><h3 class="mus-set-judul-bagian">${tr('Paling sering diputar')}</h3><ol class="mus-daftar" data-riwayat-top>${topRows}</ol></section>` : ''}
  <section class="mus-kartu mus-set-kartu"><h3 class="mus-set-judul-bagian">${tr('Terakhir diputar')}</h3>${rows ? `<ol class="mus-daftar">${rows}</ol>` : `<p class="mus-kosong-kecil">${tr('Belum ada riwayat pemutaran.')}</p>`}</section></div>`;
}

function onClick(e) {
  if (cur !== 'musik-riwayat') return;
  const b = e.target.closest('[data-riwayat]'); if (!b) return;
  if (b.dataset.riwayat === 'clear') R.hapusRiwayat();
  else if (b.dataset.riwayat === 'hapus-satu') R.hapusEntriRiwayat(Number(b.dataset.waktu), b.dataset.id);
  else if (b.dataset.riwayat === 'play') { A.mainkanLagu(b.dataset.id).then(() => go('musik')); return; }
  go('musik-riwayat', { segar: true });
}

function onChange(e) {
  if (cur === 'musik-riwayat' && e.target.matches('[data-riwayat="toggle"]')) {
    R.aturRiwayatAktif(e.target.checked); go('musik-riwayat', { segar: true });
  }
}

export function pasangRiwayat() {
  if (terpasang) return;
  terpasang = true;
  document.addEventListener('click', onClick);
  document.addEventListener('change', onChange);
}
