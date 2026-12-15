/* Dompet Pribadi & Pelacak Langganan — Layar & Interaksi Lengkap.
   - Ringkasan (saldo, MoM, grafik arus kas SVG, donut kategori, peringatan H-3)
   - Transaksi (input kilat 1 baris + live preview, scan struk OCR lokal, cari/filter, edit/hapus + undo, CSV)
   - Langganan (ringkasan beban bulanan/tahunan, H-3 countdown, Catat Bayar, Sinkron Kalender Hara)
   - Anggaran & Keamanan (target bulanan + per kategori, Brankas AES-GCM 256-bit, cadangan JSON/CSV) */

import { esc } from '../core/dom.js?v=20261215134451';
import { t as tr, bahasaSekarang } from '../core/i18n.js?v=20261215134451';
import { toast } from '../core/toast.js?v=20261215134451';
import { simpanBerkasPerangkat } from '../core/unduh-berkas.js?v=20261215134451';
import { go } from '../core/router.js?v=20261215134451';
import {
  MATA_UANG_LIST, KATEGORI_KELUAR, KATEGORI_MASUK,
  infoKategori, tanggalHariIniISO, bulanDariISO, geserBulanYYYYMM, geserTanggalISO,
  formatNominal, uraiInputCepat, hitungRingkasanBulan, seriArusKasHarian,
  totalLanggananBulanan, daftarLanggananMendatang, ekstrakStrukDariTeks,
  eksporTransaksiCsv, imporTransaksiCsv, normalisasiDompetData,
} from './logika.js?v=20261215134451';
import {
  muatDompet, simpanDompet, apakahDompetTerenkripsi, apakahDompetTerkunci,
  aktifkanKunciDompet, bukaKunciDompet, kunciUlangDompet, nonaktifkanKunciDompet,
  tambahTransaksi, ubahTransaksi, hapusTransaksi,
  tambahLangganan, ubahLangganan, hapusLangganan, bayarLangganan,
  sinkronLanggananKeKalender, adaUndoDompet, urungkanAksiDompet,
} from './simpan.js?v=20261215134451';

let tabAktif = 'ringkasan';
let bulanAktif = tanggalHariIniISO().slice(0, 7);
let teksCepat = '';
let filterCari = '';
let filterTipe = 'semua';
let filterKat = 'semua';
let modal = null; // null | { jenis: 'tx'|'sub'|'kunci'|'buka'|'nonaktif'|'anggaran', ... }
let statusOcr = '';
let pesanErrorKunci = '';
let dipasang = false;

const ico = (id, cls = 'ico') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;

function namaBulanPanjang(yyyyMm) {
  const [y, m] = yyyyMm.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1, 1));
  const loc = bahasaSekarang() === 'ja' ? 'ja-JP' : (bahasaSekarang() === 'en' ? 'en-US' : 'id-ID');
  try { return new Intl.DateTimeFormat(loc, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d); }
  catch { return yyyyMm; }
}

function labelTanggalGrup(iso) {
  const ini = tanggalHariIniISO();
  if (iso === ini) return tr('Hari ini');
  if (iso === geserTanggalISO(ini, -1)) return tr('Kemarin');
  const [y, m, d] = iso.split('-').map(Number);
  const loc = bahasaSekarang() === 'ja' ? 'ja-JP' : (bahasaSekarang() === 'en' ? 'en-US' : 'id-ID');
  try {
    return new Intl.DateTimeFormat(loc, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
      .format(new Date(Date.UTC(y, m - 1, d)));
  } catch { return iso; }
}

function labelSiklus(s) {
  if (s === 'mingguan') return tr('Mingguan');
  if (s === 'tahunan') return tr('Tahunan');
  return tr('Bulanan');
}

function labelStatusBatas(status) {
  if (status === 'lebih') return tr('Terlampaui');
  if (status === 'waspada') return tr('Hampir habis');
  if (status === 'aman') return tr('Aman');
  return '';
}

function renderSvgArusKas(seri, mataUang, sembunyi) {
  let maks = 0;
  for (const h of seri) maks = Math.max(maks, h.masuk, h.keluar);
  if (maks <= 0) {
    return `<div class="dp-empty">${ico('i-chart')}<span>${esc(tr('Belum ada arus kas di bulan ini.'))}</span></div>`;
  }
  const W = 560, H = 148, padL = 6, padR = 6, padT = 14, padB = 22;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;
  const step = chartW / seri.length;
  const barW = Math.max(2, step * 0.36);

  const batang = seri.map((h, i) => {
    const cx = padL + i * step + step / 2;
    const hIn = h.masuk > 0 ? Math.max(3, (h.masuk / maks) * chartH) : 0;
    const hOut = h.keluar > 0 ? Math.max(3, (h.keluar / maks) * chartH) : 0;
    const tip = `${h.tanggal} · +${formatNominal(h.masuk, mataUang, sembunyi, { ringkas: true })} / −${formatNominal(h.keluar, mataUang, sembunyi, { ringkas: true })}`;
    return `<g>
      <title>${esc(tip)}</title>
      ${hIn > 0 ? `<rect x="${(cx - barW - 0.5).toFixed(1)}" y="${(padT + chartH - hIn).toFixed(1)}" width="${barW.toFixed(1)}" height="${hIn.toFixed(1)}" rx="2" fill="var(--accent)"/>` : ''}
      ${hOut > 0 ? `<rect x="${(cx + 0.5).toFixed(1)}" y="${(padT + chartH - hOut).toFixed(1)}" width="${barW.toFixed(1)}" height="${hOut.toFixed(1)}" rx="2" fill="var(--danger)" opacity="0.86"/>` : ''}
      ${(i === 0 || (i + 1) % 5 === 0 || i === seri.length - 1)
        ? `<text x="${cx.toFixed(1)}" y="${H - 5}" text-anchor="middle" font-size="10" fill="var(--muted)">${h.hari}</text>`
        : ''}
    </g>`;
  }).join('');

  return `<div class="dp-chart-box">
    <svg class="dp-chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(tr('Grafik arus kas harian'))}">
      <line x1="${padL}" y1="${padT + chartH}" x2="${W - padR}" y2="${padT + chartH}" stroke="var(--border-strong)" stroke-width="1"/>
      ${batang}
    </svg>
  </div>`;
}

function renderSvgDonut(kategoriUrut, mataUang, sembunyi) {
  if (!kategoriUrut.length) {
    return `<div class="dp-empty">${ico('i-coin')}<span>${esc(tr('Belum ada pengeluaran di bulan ini.'))}</span></div>`;
  }
  const r = 48, cx = 66, cy = 66;
  const keliling = 2 * Math.PI * r;
  let offset = 0;
  const slices = kategoriUrut.map(k => {
    const len = (k.persen / 100) * keliling;
    const s = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${k.warna}" stroke-width="18"
      stroke-dasharray="${len.toFixed(2)} ${(keliling - len).toFixed(2)}"
      stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})">
      <title>${esc(`${tr(k.label)}: ${formatNominal(k.total, mataUang, sembunyi)} (${k.persen}%)`)}</title>
    </circle>`;
    offset += len;
    return s;
  }).join('');
  const legenda = kategoriUrut.slice(0, 5).map(k => `
    <div class="dp-legend-row">
      <span class="dp-legend-name">
        <span class="dp-legend-dot" style="background:${k.warna}"></span>
        <span>${esc(tr(k.label))}</span>
      </span>
      <span class="dp-legend-val">${esc(formatNominal(k.total, mataUang, sembunyi, { ringkas: true }))} · ${k.persen}%</span>
    </div>`).join('');
  return `<div class="dp-donut-wrap">
    <svg class="dp-donut-svg" viewBox="0 0 132 132" role="img" aria-label="${esc(tr('Distribusi pengeluaran per kategori'))}">
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--sunken)" stroke-width="18"/>
      ${slices}
    </svg>
    <div class="dp-legend">${legenda}</div>
  </div>`;
}

function renderLayarTerkunci() {
  return `<div class="dp-lock-wrap">
    <div class="dp-lock-badge">${ico('i-lock')}</div>
    <h2 class="dp-lock-title">${esc(tr('Dompet Terkunci'))}</h2>
    <p class="dp-lock-desc">${esc(tr('Data keuanganmu dienkripsi lokal dengan AES-GCM 256-bit. Masukkan frasa sandi untuk membuka.'))}</p>
    <form class="dp-lock-form" data-dp-form="buka-kunci">
      <input type="password" class="dp-input" name="frasa" placeholder="${esc(tr('Frasa sandi'))}" autocomplete="current-password" required>
      <div class="dp-lock-err" role="alert">${esc(pesanErrorKunci)}</div>
      <button type="submit" class="dp-btn primary">${ico('i-unlock')} ${esc(tr('Buka Dompet'))}</button>
    </form>
  </div>`;
}

function renderPreviewCepat(mu) {
  const hasil = uraiInputCepat(teksCepat);
  if (!teksCepat.trim()) {
    return `<span class="dp-card-sub">${esc(tr('Contoh: kopi 25rb · gaji +5jt · netflix 54rb /bulan'))}</span>`;
  }
  if (!hasil) {
    return `<span class="dp-card-sub">${esc(tr('Tambahkan nominal angka untuk melihat pratinjau.'))}</span>`;
  }
  const kat = infoKategori(hasil.kategori, hasil.tipe);
  return `
    <span class="dp-chip ${hasil.tipe === 'masuk' ? 'in' : 'out'}">${hasil.tipe === 'masuk' ? '+' : '−'} ${esc(formatNominal(hasil.nominal, mu, false))}</span>
    <span class="dp-chip">${ico(kat.ikon, 'ico-sm')} ${esc(tr(kat.label))}</span>
    <span class="dp-chip">${esc(hasil.judul)}</span>
    <span class="dp-chip">${esc(hasil.tanggal)}</span>
    ${hasil.langganan ? `<span class="dp-chip warn">${ico('i-repeat', 'ico-sm')} ${esc(labelSiklus(hasil.siklus))}</span>` : ''}
  `;
}

function renderRingkasan(data, ring, mendatang) {
  const mu = data.mataUang;
  const s = data.sembunyiNominal;
  const seri = seriArusKasHarian(data, bulanAktif);
  const mendesak = mendatang.filter(x => x.mendesak);

  const alertHtml = mendesak.length ? `
    <div class="dp-alert" role="status">
      <div class="dp-alert-txt">
        ${ico('i-bell')}
        <span><b>${esc(tr('{n} langganan segera jatuh tempo', { n: mendesak.length }))}</b> — ${esc(mendesak.slice(0, 2).map(x => `${x.nama} (${x.sisaHari < 0 ? tr('Lewat') : x.sisaHari === 0 ? tr('Hari ini') : `H-${x.sisaHari}`})`).join(', '))}</span>
      </div>
      <button class="dp-btn soft sm" type="button" data-dp-tab="langganan">${esc(tr('Lihat'))}</button>
    </div>` : '';

  const deltaHtml = ring.deltaKeluarPersen !== null
    ? `<span class="dp-chip ${ring.deltaKeluarPersen > 10 ? 'out' : 'in'}">${ring.deltaKeluarPersen >= 0 ? '↑' : '↓'} ${Math.abs(ring.deltaKeluarPersen)}% ${esc(tr('vs bulan lalu'))}</span>`
    : `<span class="dp-chip">${esc(tr('{n} transaksi', { n: ring.jumlahTx }))}</span>`;

  const anggaranHtml = ring.anggaranTotal > 0 ? `
    <div class="dp-card">
      <div class="dp-card-head">
        <span class="dp-card-title">${esc(tr('Anggaran Bulanan'))}</span>
        <span class="dp-chip ${ring.statusTotal === 'lebih' ? 'out' : (ring.statusTotal === 'waspada' ? 'warn' : 'in')}">${esc(labelStatusBatas(ring.statusTotal))} · ${Math.round(ring.rasioTotal * 100)}%</span>
      </div>
      <div class="dp-bar"><div class="dp-bar-fill ${ring.statusTotal === 'lebih' ? 'lebih' : (ring.statusTotal === 'waspada' ? 'waspada' : '')}" style="width:${Math.min(100, Math.round(ring.rasioTotal * 100))}%"></div></div>
      <div class="dp-card-sub">
        ${ring.sisaAnggaranTotal >= 0
          ? esc(tr('Sisa {sisa} dari {total}', { sisa: formatNominal(ring.sisaAnggaranTotal, mu, s), total: formatNominal(ring.anggaranTotal, mu, s) }))
          : esc(tr('Melebihi batas sebesar {lebih}', { lebih: formatNominal(Math.abs(ring.sisaAnggaranTotal), mu, s) }))}
      </div>
    </div>` : '';

  const terbaru = [...data.transaksi]
    .filter(tx => bulanDariISO(tx.tanggal) === bulanAktif)
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.dibuat - a.dibuat)
    .slice(0, 4);

  return `
    ${alertHtml}
    ${anggaranHtml}
    <div class="dp-grid dp-grid-2">
      <section class="dp-card">
        <div class="dp-card-head">
          <div>
            <h3 class="dp-card-title">${esc(tr('Arus Kas Harian'))}</h3>
            <p class="dp-card-sub">${esc(tr('Pemasukan (hijau) vs Pengeluaran (merah)'))}</p>
          </div>
          ${deltaHtml}
        </div>
        ${renderSvgArusKas(seri, mu, s)}
      </section>
      <section class="dp-card">
        <div class="dp-card-head">
          <h3 class="dp-card-title">${esc(tr('Pengeluaran per Kategori'))}</h3>
          ${ring.topKategori ? `<span class="dp-chip">${esc(tr(ring.topKategori.label))}</span>` : ''}
        </div>
        ${renderSvgDonut(ring.kategoriUrut, mu, s)}
      </section>
    </div>
    <section class="dp-card">
      <div class="dp-card-head">
        <h3 class="dp-card-title">${esc(tr('Transaksi Terbaru'))}</h3>
        <button class="dp-btn soft sm" type="button" data-dp-tab="transaksi">${esc(tr('Semua'))}</button>
      </div>
      ${terbaru.length ? `<div class="dp-list">${terbaru.map(tx => renderBarisTx(tx, mu, s)).join('')}</div>`
        : `<div class="dp-empty">${ico('i-receipt')}<span>${esc(tr('Belum ada transaksi bulan ini. Ketik di atas untuk mencatat cepat!'))}</span></div>`}
    </section>
  `;
}

function renderBarisTx(tx, mu, s) {
  const kat = infoKategori(tx.kategori, tx.tipe);
  return `<div class="dp-row" data-dp-tx-id="${esc(tx.id)}">
    <div class="dp-row-ico" style="background:${kat.warna}">${ico(kat.ikon)}</div>
    <div class="dp-row-body">
      <div class="dp-row-title">${esc(tx.judul)}</div>
      <div class="dp-row-meta">
        <span>${esc(tr(kat.label))}</span>
        <span>·</span>
        <span>${esc(tx.tanggal)}</span>
        ${tx.sumberLanggananId ? `<span class="dp-chip warn" style="padding:1px 6px;font-size:10.5px">${ico('i-repeat', 'ico-sm')} ${esc(tr('Langganan'))}</span>` : ''}
      </div>
    </div>
    <div class="dp-row-right">
      <span class="dp-row-amt ${tx.tipe === 'masuk' ? 'in' : 'out'}">${tx.tipe === 'masuk' ? '+' : '−'}${esc(formatNominal(tx.nominal, mu, s))}</span>
      <div class="dp-row-actions">
        <button type="button" class="dp-icon-btn" data-dp-edit-tx="${esc(tx.id)}" aria-label="${esc(tr('Ubah transaksi'))}">${ico('i-edit')}</button>
        <button type="button" class="dp-icon-btn del" data-dp-del-tx="${esc(tx.id)}" aria-label="${esc(tr('Hapus transaksi'))}">${ico('i-trash')}</button>
      </div>
    </div>
  </div>`;
}

function renderTransaksiTab(data) {
  const mu = data.mataUang;
  const s = data.sembunyiNominal;
  const q = filterCari.trim().toLowerCase();
  const saring = data.transaksi
    .filter(tx => bulanDariISO(tx.tanggal) === bulanAktif)
    .filter(tx => filterTipe === 'semua' || tx.tipe === filterTipe)
    .filter(tx => filterKat === 'semua' || tx.kategori === filterKat)
    .filter(tx => !q || tx.judul.toLowerCase().includes(q) || (tx.catatan || '').toLowerCase().includes(q) || tr(infoKategori(tx.kategori, tx.tipe).label).toLowerCase().includes(q))
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.dibuat - a.dibuat);

  const grup = new Map();
  for (const tx of saring) {
    if (!grup.has(tx.tanggal)) grup.set(tx.tanggal, []);
    grup.get(tx.tanggal).push(tx);
  }

  const opsiKat = [...KATEGORI_KELUAR, ...KATEGORI_MASUK]
    .map(k => `<option value="${k.id}" ${filterKat === k.id ? 'selected' : ''}>${esc(tr(k.label))}</option>`).join('');

  const isiList = grup.size
    ? [...grup.entries()].map(([tgl, items]) => {
      const net = items.reduce((acc, x) => acc + (x.tipe === 'masuk' ? x.nominal : -x.nominal), 0);
      return `<div>
        <div class="dp-group-head">
          <span>${esc(labelTanggalGrup(tgl))} · ${esc(tgl)}</span>
          <span>${esc(formatNominal(net, mu, s, { tampilkanPlus: true }))}</span>
        </div>
        <div class="dp-list">${items.map(tx => renderBarisTx(tx, mu, s)).join('')}</div>
      </div>`;
    }).join('')
    : `<div class="dp-empty">${ico('i-search')}<span>${esc(tr('Tidak ada transaksi yang cocok.'))}</span></div>`;

  return `<section class="dp-card">
    <div class="dp-toolbar">
      <input type="search" class="dp-input" style="flex:1;min-width:150px" data-dp-cari value="${esc(filterCari)}" placeholder="${esc(tr('Cari transaksi…'))}">
      <select class="dp-select" data-dp-filter-tipe aria-label="${esc(tr('Filter jenis'))}">
        <option value="semua" ${filterTipe === 'semua' ? 'selected' : ''}>${esc(tr('Semua jenis'))}</option>
        <option value="keluar" ${filterTipe === 'keluar' ? 'selected' : ''}>${esc(tr('Pengeluaran'))}</option>
        <option value="masuk" ${filterTipe === 'masuk' ? 'selected' : ''}>${esc(tr('Pemasukan'))}</option>
      </select>
      <select class="dp-select" data-dp-filter-kat aria-label="${esc(tr('Filter kategori'))}">
        <option value="semua">${esc(tr('Semua kategori'))}</option>
        ${opsiKat}
      </select>
    </div>
    <div class="dp-toolbar">
      <button type="button" class="dp-btn primary sm" data-dp-buka-tx>${ico('i-plus')} ${esc(tr('Tambah Manual'))}</button>
      <button type="button" class="dp-btn soft sm" data-dp-ekspor-csv>${ico('i-dl')} ${esc(tr('Ekspor CSV'))}</button>
      <button type="button" class="dp-btn soft sm" data-dp-impor-csv-btn>${ico('i-folder')} ${esc(tr('Impor CSV'))}</button>
      ${adaUndoDompet() ? `<button type="button" class="dp-btn soft sm" data-dp-undo>${ico('i-undo')} ${esc(tr('Urungkan'))}</button>` : ''}
    </div>
    ${isiList}
  </section>`;
}

function renderLanggananTab(data, mendatang) {
  const mu = data.mataUang;
  const s = data.sembunyiNominal;
  const perBulan = totalLanggananBulanan(data.langganan);
  const petaSisa = new Map(mendatang.map(x => [x.id, x]));
  const daftar = [...data.langganan].sort((a, b) => (a.aktif === b.aktif ? a.jatuhTempo.localeCompare(b.jatuhTempo) : (a.aktif ? -1 : 1)));

  const kartu = daftar.map(sub => {
    const kat = infoKategori(sub.kategori, 'keluar');
    const info = petaSisa.get(sub.id);
    const labelTempo = !sub.aktif
      ? tr('Dijeda')
      : (info?.lewat ? tr('Lewat {n} hari', { n: Math.abs(info.sisaHari) })
        : (info?.sisaHari === 0 ? tr('Jatuh tempo hari ini')
          : (info ? tr('{n} hari lagi', { n: info.sisaHari }) : sub.jatuhTempo)));
    return `<div class="dp-sub-card ${!sub.aktif ? 'paused' : ''} ${info?.mendesak ? 'mendesak' : ''}">
      <div class="dp-sub-top">
        <div class="dp-row-ico" style="background:${kat.warna}">${ico(kat.ikon)}</div>
        <div class="dp-row-body">
          <div class="dp-row-title">${esc(sub.nama)}</div>
          <div class="dp-row-meta">
            <span>${esc(labelSiklus(sub.siklus))}</span>
            <span>·</span>
            <span>${esc(sub.jatuhTempo)}</span>
          </div>
        </div>
        <span class="dp-row-amt out">${esc(formatNominal(sub.nominal, mu, s))}</span>
      </div>
      <div class="dp-sub-foot">
        <span class="dp-chip ${info?.mendesak ? 'warn' : ''}">${ico('i-clock', 'ico-sm')} ${esc(labelTempo)}</span>
        <div class="dp-row-actions">
          ${sub.aktif ? `<button type="button" class="dp-btn primary sm" data-dp-bayar-sub="${esc(sub.id)}">${ico('i-check2')} ${esc(tr('Catat Bayar'))}</button>` : ''}
          <button type="button" class="dp-btn soft sm" data-dp-toggle-sub="${esc(sub.id)}">${esc(sub.aktif ? tr('Jeda') : tr('Aktifkan'))}</button>
          <button type="button" class="dp-icon-btn" data-dp-edit-sub="${esc(sub.id)}" aria-label="${esc(tr('Ubah langganan'))}">${ico('i-edit')}</button>
          <button type="button" class="dp-icon-btn del" data-dp-del-sub="${esc(sub.id)}" aria-label="${esc(tr('Hapus langganan'))}">${ico('i-trash')}</button>
        </div>
      </div>
    </div>`;
  }).join('');

  return `<section class="dp-card">
    <div class="dp-kpi-row">
      <div class="dp-kpi"><span>${esc(tr('Beban per Bulan'))}</span><b>${esc(formatNominal(perBulan, mu, s))}</b></div>
      <div class="dp-kpi"><span>${esc(tr('Estimasi per Tahun'))}</span><b>${esc(formatNominal(perBulan * 12, mu, s))}</b></div>
    </div>
    <div class="dp-toolbar">
      <button type="button" class="dp-btn primary sm" data-dp-buka-sub>${ico('i-plus')} ${esc(tr('Tambah Langganan'))}</button>
      <button type="button" class="dp-btn soft sm" data-dp-sinkron-kal>${ico('i-cal')} ${esc(tr('Sinkron ke Kalender Hara'))}</button>
      <button type="button" class="dp-btn soft sm" data-dp-buka-kal>${ico('i-arrow-ne')} ${esc(tr('Buka Kalender'))}</button>
    </div>
    ${daftar.length ? `<div class="dp-list">${kartu}</div>`
      : `<div class="dp-empty">${ico('i-repeat')}<span>${esc(tr('Belum ada langganan rutin. Kamu juga bisa mengetik "netflix 54rb /bulan" di kolom cepat.'))}</span></div>`}
  </section>`;
}

function renderAnggaranTab(data, ring) {
  const mu = data.mataUang;
  const s = data.sembunyiNominal;
  const terenkripsi = apakahDompetTerenkripsi();
  const barisKat = KATEGORI_KELUAR.map(k => {
    const pakai = Number(ring.perKategori[k.id]) || 0;
    const batas = Number(data.anggaranKategori[k.id]) || 0;
    const rasio = batas > 0 ? pakai / batas : 0;
    const status = batas <= 0 ? 'tanpa' : (rasio >= 1 ? 'lebih' : (rasio >= 0.75 ? 'waspada' : 'aman'));
    return `<div class="dp-budget-item">
      <div class="dp-budget-top">
        <span class="dp-legend-name">${ico(k.ikon, 'ico-sm')} <b>${esc(tr(k.label))}</b></span>
        <span>${esc(formatNominal(pakai, mu, s))} / ${batas > 0 ? esc(formatNominal(batas, mu, s)) : esc(tr('Tanpa batas'))}
          ${status !== 'tanpa' ? ` · <span class="dp-chip ${status === 'lebih' ? 'out' : (status === 'waspada' ? 'warn' : 'in')}" style="padding:1px 7px;font-size:11px">${esc(labelStatusBatas(status))}</span>` : ''}
        </span>
      </div>
      ${batas > 0 ? `<div class="dp-bar"><div class="dp-bar-fill ${status === 'lebih' ? 'lebih' : (status === 'waspada' ? 'waspada' : '')}" style="width:${Math.min(100, Math.round(rasio * 100))}%"></div></div>` : ''}
    </div>`;
  }).join('');

  return `<div class="dp-grid dp-grid-2">
    <section class="dp-card">
      <div class="dp-card-head">
        <div>
          <h3 class="dp-card-title">${esc(tr('Batas Anggaran Bulanan'))}</h3>
          <p class="dp-card-sub">${esc(tr('Total target: {total}', { total: data.anggaranTotal > 0 ? formatNominal(data.anggaranTotal, mu, s) : tr('Belum diatur') }))}</p>
        </div>
        <button type="button" class="dp-btn primary sm" data-dp-buka-anggaran>${ico('i-edit')} ${esc(tr('Atur'))}</button>
      </div>
      ${barisKat}
    </section>
    <section class="dp-card">
      <div class="dp-card-head">
        <h3 class="dp-card-title">${esc(tr('Keamanan & Data'))}</h3>
        <span class="dp-chip ${terenkripsi ? 'in' : ''}">${ico(terenkripsi ? 'i-lock' : 'i-unlock', 'ico-sm')} ${esc(terenkripsi ? tr('Terenkripsi AES-256') : tr('Belum dikunci'))}</span>
      </div>
      <p class="dp-card-sub">${esc(tr('Seluruh data Dompet tersimpan 100% lokal di perangkatmu. Aktifkan frasa sandi untuk mengenkripsi data dengan PBKDF2 + AES-GCM 256-bit.'))}</p>
      <div class="dp-toolbar">
        ${terenkripsi
          ? `<button type="button" class="dp-btn soft sm" data-dp-kunci-sekarang>${ico('i-lock')} ${esc(tr('Kunci Sekarang'))}</button>
             <button type="button" class="dp-btn danger sm" data-dp-buka-nonaktif>${ico('i-unlock')} ${esc(tr('Hapus Kunci'))}</button>`
          : `<button type="button" class="dp-btn primary sm" data-dp-buka-kunci-baru>${ico('i-lock')} ${esc(tr('Aktifkan Kunci Sandi'))}</button>`}
      </div>
      <div class="dp-toolbar">
        <button type="button" class="dp-btn soft sm" data-dp-ekspor-json>${ico('i-save')} ${esc(tr('Cadangkan JSON'))}</button>
        <button type="button" class="dp-btn soft sm" data-dp-impor-json-btn>${ico('i-folder')} ${esc(tr('Pulihkan JSON'))}</button>
        <button type="button" class="dp-btn soft sm" data-dp-ekspor-csv>${ico('i-dl')} ${esc(tr('Ekspor CSV'))}</button>
      </div>
    </section>
  </div>`;
}

function renderModal(data) {
  if (!modal) return '';
  if (modal.jenis === 'tx') {
    const t = modal.data || { tipe: 'keluar', nominal: '', kategori: 'makanan', judul: '', tanggal: tanggalHariIniISO(), catatan: '' };
    const katList = t.tipe === 'masuk' ? KATEGORI_MASUK : KATEGORI_KELUAR;
    return `<div class="dp-modal-bg" data-dp-tutup-modal>
      <form class="dp-modal" data-dp-form="tx" role="dialog" aria-modal="true" aria-label="${esc(modal.id ? tr('Ubah Transaksi') : tr('Tambah Transaksi'))}">
        <div class="dp-modal-head">
          <h3 class="dp-modal-title">${esc(modal.id ? tr('Ubah Transaksi') : tr('Tambah Transaksi'))}</h3>
          <button type="button" class="dp-icon-btn" data-dp-tutup-btn aria-label="${esc(tr('Tutup'))}">${ico('i-x')}</button>
        </div>
        <div class="dp-seg" role="group">
          <button type="button" class="${t.tipe === 'keluar' ? 'on' : ''}" data-dp-modal-tipe="keluar">${esc(tr('Pengeluaran'))}</button>
          <button type="button" class="${t.tipe === 'masuk' ? 'on' : ''}" data-dp-modal-tipe="masuk">${esc(tr('Pemasukan'))}</button>
        </div>
        <label class="dp-field">${esc(tr('Nominal'))}
          <input type="number" step="any" min="0.01" class="dp-input" name="nominal" value="${esc(t.nominal)}" required>
        </label>
        <label class="dp-field">${esc(tr('Judul'))}
          <input type="text" class="dp-input" name="judul" value="${esc(t.judul)}" maxlength="80" required>
        </label>
        <div class="dp-grid dp-grid-2">
          <label class="dp-field">${esc(tr('Kategori'))}
            <select class="dp-select" name="kategori">${katList.map(k => `<option value="${k.id}" ${t.kategori === k.id ? 'selected' : ''}>${esc(tr(k.label))}</option>`).join('')}</select>
          </label>
          <label class="dp-field">${esc(tr('Tanggal'))}
            <input type="date" class="dp-input" name="tanggal" value="${esc(t.tanggal)}" required>
          </label>
        </div>
        <label class="dp-field">${esc(tr('Catatan (opsional)'))}
          <textarea class="dp-textarea" name="catatan" maxlength="280">${esc(t.catatan || '')}</textarea>
        </label>
        <div class="dp-modal-foot">
          <button type="button" class="dp-btn soft" data-dp-tutup-btn>${esc(tr('Batal'))}</button>
          <button type="submit" class="dp-btn primary">${ico('i-check2')} ${esc(tr('Simpan'))}</button>
        </div>
      </form>
    </div>`;
  }
  if (modal.jenis === 'sub') {
    const s = modal.data || { nama: '', nominal: '', siklus: 'bulanan', kategori: 'hiburan', jatuhTempo: tanggalHariIniISO(), catatan: '' };
    return `<div class="dp-modal-bg" data-dp-tutup-modal>
      <form class="dp-modal" data-dp-form="sub" role="dialog" aria-modal="true" aria-label="${esc(modal.id ? tr('Ubah Langganan') : tr('Tambah Langganan'))}">
        <div class="dp-modal-head">
          <h3 class="dp-modal-title">${esc(modal.id ? tr('Ubah Langganan') : tr('Tambah Langganan'))}</h3>
          <button type="button" class="dp-icon-btn" data-dp-tutup-btn aria-label="${esc(tr('Tutup'))}">${ico('i-x')}</button>
        </div>
        <label class="dp-field">${esc(tr('Nama langganan'))}
          <input type="text" class="dp-input" name="nama" value="${esc(s.nama)}" maxlength="80" placeholder="Netflix, iCloud, Listrik…" required>
        </label>
        <div class="dp-grid dp-grid-2">
          <label class="dp-field">${esc(tr('Nominal'))}
            <input type="number" step="any" min="0.01" class="dp-input" name="nominal" value="${esc(s.nominal)}" required>
          </label>
          <label class="dp-field">${esc(tr('Siklus'))}
            <select class="dp-select" name="siklus">
              <option value="mingguan" ${s.siklus === 'mingguan' ? 'selected' : ''}>${esc(tr('Mingguan'))}</option>
              <option value="bulanan" ${s.siklus === 'bulanan' ? 'selected' : ''}>${esc(tr('Bulanan'))}</option>
              <option value="tahunan" ${s.siklus === 'tahunan' ? 'selected' : ''}>${esc(tr('Tahunan'))}</option>
            </select>
          </label>
        </div>
        <div class="dp-grid dp-grid-2">
          <label class="dp-field">${esc(tr('Kategori'))}
            <select class="dp-select" name="kategori">${KATEGORI_KELUAR.map(k => `<option value="${k.id}" ${s.kategori === k.id ? 'selected' : ''}>${esc(tr(k.label))}</option>`).join('')}</select>
          </label>
          <label class="dp-field">${esc(tr('Jatuh tempo berikutnya'))}
            <input type="date" class="dp-input" name="jatuhTempo" value="${esc(s.jatuhTempo)}" required>
          </label>
        </div>
        <div class="dp-modal-foot">
          <button type="button" class="dp-btn soft" data-dp-tutup-btn>${esc(tr('Batal'))}</button>
          <button type="submit" class="dp-btn primary">${ico('i-check2')} ${esc(tr('Simpan'))}</button>
        </div>
      </form>
    </div>`;
  }
  if (modal.jenis === 'anggaran') {
    return `<div class="dp-modal-bg" data-dp-tutup-modal>
      <form class="dp-modal" data-dp-form="anggaran" role="dialog" aria-modal="true" aria-label="${esc(tr('Atur Anggaran'))}">
        <div class="dp-modal-head">
          <h3 class="dp-modal-title">${esc(tr('Atur Anggaran Bulanan'))}</h3>
          <button type="button" class="dp-icon-btn" data-dp-tutup-btn aria-label="${esc(tr('Tutup'))}">${ico('i-x')}</button>
        </div>
        <label class="dp-field">${esc(tr('Total anggaran per bulan (0 = tanpa batas)'))}
          <input type="number" step="any" min="0" class="dp-input" name="total" value="${esc(data.anggaranTotal || '')}">
        </label>
        ${KATEGORI_KELUAR.map(k => `<label class="dp-field">${esc(tr(k.label))}
          <input type="number" step="any" min="0" class="dp-input" name="kat_${k.id}" value="${esc(data.anggaranKategori[k.id] || '')}" placeholder="0">
        </label>`).join('')}
        <div class="dp-modal-foot">
          <button type="button" class="dp-btn soft" data-dp-tutup-btn>${esc(tr('Batal'))}</button>
          <button type="submit" class="dp-btn primary">${ico('i-check2')} ${esc(tr('Simpan'))}</button>
        </div>
      </form>
    </div>`;
  }
  if (modal.jenis === 'kunci-baru' || modal.jenis === 'nonaktif') {
    const isBaru = modal.jenis === 'kunci-baru';
    return `<div class="dp-modal-bg" data-dp-tutup-modal>
      <form class="dp-modal" data-dp-form="${modal.jenis}" role="dialog" aria-modal="true" aria-label="${esc(isBaru ? tr('Aktifkan Kunci Sandi') : tr('Hapus Kunci Sandi'))}">
        <div class="dp-modal-head">
          <h3 class="dp-modal-title">${esc(isBaru ? tr('Aktifkan Kunci Sandi') : tr('Hapus Kunci Sandi'))}</h3>
          <button type="button" class="dp-icon-btn" data-dp-tutup-btn aria-label="${esc(tr('Tutup'))}">${ico('i-x')}</button>
        </div>
        <p class="dp-card-sub">${esc(isBaru ? tr('Gunakan minimal 8 karakter. Frasa sandi tidak bisa dipulihkan jika lupa.') : tr('Masukkan frasa sandi saat ini untuk mematikan enkripsi Dompet.'))}</p>
        <label class="dp-field">${esc(tr('Frasa sandi'))}
          <input type="password" class="dp-input" name="frasa" minlength="8" required>
        </label>
        ${isBaru ? `<label class="dp-field">${esc(tr('Ulangi frasa sandi'))}
          <input type="password" class="dp-input" name="konfirmasi" minlength="8" required>
        </label>` : ''}
        <div class="dp-lock-err" role="alert">${esc(pesanErrorKunci)}</div>
        <div class="dp-modal-foot">
          <button type="button" class="dp-btn soft" data-dp-tutup-btn>${esc(tr('Batal'))}</button>
          <button type="submit" class="dp-btn ${isBaru ? 'primary' : 'danger'}">${esc(isBaru ? tr('Aktifkan') : tr('Hapus Kunci'))}</button>
        </div>
      </form>
    </div>`;
  }
  return '';
}

export function renderDompet() {
  if (apakahDompetTerkunci()) {
    return `<div class="dp-root" id="dp-root">${renderLayarTerkunci()}</div>`;
  }
  const data = muatDompet();
  const mu = data.mataUang;
  const s = data.sembunyiNominal;
  const ring = hitungRingkasanBulan(data, bulanAktif);
  const mendatang = daftarLanggananMendatang(data.langganan, tanggalHariIniISO(), 30);
  const jmlMendesak = mendatang.filter(x => x.mendesak).length;
  const opsiMu = MATA_UANG_LIST.map(m => `<option value="${m.kode}" ${m.kode === mu ? 'selected' : ''}>${m.kode}</option>`).join('');

  const isiTab = tabAktif === 'transaksi' ? renderTransaksiTab(data)
    : (tabAktif === 'langganan' ? renderLanggananTab(data, mendatang)
      : (tabAktif === 'anggaran' ? renderAnggaranTab(data, ring)
        : renderRingkasan(data, ring, mendatang)));

  return `<div class="dp-root" id="dp-root">
    <section class="dp-hero">
      <div class="dp-hero-top">
        <div class="dp-month-nav">
          <button type="button" data-dp-bulan="-1" aria-label="${esc(tr('Bulan sebelumnya'))}">‹</button>
          <span>${esc(namaBulanPanjang(bulanAktif))}</span>
          <button type="button" data-dp-bulan="1" aria-label="${esc(tr('Bulan berikutnya'))}">›</button>
        </div>
        <div class="dp-hero-actions">
          <select class="dp-hero-btn" data-dp-mu aria-label="${esc(tr('Mata uang'))}" style="border:none;cursor:pointer">${opsiMu}</select>
          <button type="button" class="dp-hero-btn" data-dp-privasi aria-label="${esc(s ? tr('Tampilkan nominal') : tr('Samarkan nominal'))}">${ico(s ? 'i-eye-off' : 'i-eye')}</button>
          ${apakahDompetTerenkripsi() ? `<button type="button" class="dp-hero-btn" data-dp-kunci-sekarang aria-label="${esc(tr('Kunci dompet'))}">${ico('i-lock')}</button>` : ''}
        </div>
      </div>
      <div>
        <div class="dp-hero-label">${esc(tr('Saldo Bersih Bulan Ini'))}</div>
        <div class="dp-hero-saldo ${ring.saldo < 0 ? 'dp-neg' : ''}">${esc(formatNominal(ring.saldo, mu, s, { tampilkanPlus: ring.saldo > 0 }))}</div>
      </div>
      <div class="dp-hero-stats">
        <div class="dp-hero-stat">
          <span>${esc(tr('Pemasukan'))}</span>
          <b>+${esc(formatNominal(ring.masuk, mu, s))}</b>
        </div>
        <div class="dp-hero-stat">
          <span>${esc(tr('Pengeluaran'))}</span>
          <b>−${esc(formatNominal(ring.keluar, mu, s))}</b>
        </div>
      </div>
    </section>

    <form class="dp-quick" data-dp-form="cepat">
      <div class="dp-quick-row">
        <input type="text" class="dp-quick-input" id="dp-quick-input" data-dp-cepat
          value="${esc(teksCepat)}" placeholder="${esc(tr('Catat cepat: kopi 25rb, gaji +5jt…'))}" autocomplete="off">
        <button type="button" class="dp-icon-btn" data-dp-scan-btn aria-label="${esc(tr('Pindai struk OCR'))}" title="${esc(tr('Pindai struk OCR'))}">${ico('i-camera')}</button>
        <button type="submit" class="dp-btn primary">${ico('i-plus')} ${esc(tr('Catat'))}</button>
      </div>
      <div class="dp-quick-preview" id="dp-quick-preview">${renderPreviewCepat(mu)}</div>
      ${statusOcr ? `<div class="dp-ocr-status">${ico('i-sparkle', 'ico-sm')} ${esc(statusOcr)}</div>` : ''}
      <input type="file" accept="image/*" class="dp-hidden-file" id="dp-file-ocr">
      <input type="file" accept=".csv,text/csv" class="dp-hidden-file" id="dp-file-csv">
      <input type="file" accept=".json,application/json" class="dp-hidden-file" id="dp-file-json">
    </form>

    <nav class="dp-tabs" role="tablist" aria-label="${esc(tr('Navigasi Dompet'))}">
      <button type="button" role="tab" aria-selected="${tabAktif === 'ringkasan'}" class="dp-tab ${tabAktif === 'ringkasan' ? 'on' : ''}" data-dp-tab="ringkasan">${esc(tr('Ringkasan'))}</button>
      <button type="button" role="tab" aria-selected="${tabAktif === 'transaksi'}" class="dp-tab ${tabAktif === 'transaksi' ? 'on' : ''}" data-dp-tab="transaksi">${esc(tr('Transaksi'))}</button>
      <button type="button" role="tab" aria-selected="${tabAktif === 'langganan'}" class="dp-tab ${tabAktif === 'langganan' ? 'on' : ''}" data-dp-tab="langganan">${esc(tr('Langganan'))}${jmlMendesak ? `<span class="dp-tab-dot">${jmlMendesak}</span>` : ''}</button>
      <button type="button" role="tab" aria-selected="${tabAktif === 'anggaran'}" class="dp-tab ${tabAktif === 'anggaran' ? 'on' : ''}" data-dp-tab="anggaran">${esc(tr('Anggaran'))}</button>
    </nav>

    ${isiTab}
    ${renderModal(data)}
  </div>`;
}

function segarkan() {
  const root = document.getElementById('dp-root');
  if (!root) return;
  const wrap = root.parentElement;
  if (wrap) wrap.innerHTML = renderDompet();
}

export function tanganiKembaliDompet() {
  if (modal) { modal = null; pesanErrorKunci = ''; segarkan(); return true; }
  return false;
}

async function prosesOcrStruk(file) {
  if (!file) return;
  statusOcr = tr('Memindai struk secara lokal…');
  segarkan();
  try {
    const { kenali } = await import('../notes/ocr/mesin.js?v=20261215134451');
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise((ok, gagal) => { img.onload = ok; img.onerror = gagal; img.src = url; });
      const res = await kenali(img, info => {
        if (info?.progress != null) {
          statusOcr = `${tr('Memindai struk secara lokal…')} ${Math.round(info.progress * 100)}%`;
          const el = document.querySelector('.dp-ocr-status');
          if (el) el.textContent = statusOcr;
        }
      });
      const hasil = ekstrakStrukDariTeks(res?.text || '');
      statusOcr = '';
      if (!hasil) {
        toast(tr('Nominal tidak terbaca dari struk. Coba foto yang lebih terang.'));
        segarkan();
        return;
      }
      modal = { jenis: 'tx', data: hasil };
      segarkan();
      toast(tr('Struk berhasil dibaca — silakan periksa sebelum menyimpan.'));
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    statusOcr = '';
    segarkan();
    toast(tr('Gagal memindai struk di perangkat ini.'));
  }
}

export function pasangEventDompet() {
  if (dipasang) return;
  dipasang = true;

  document.addEventListener('input', e => {
    const root = e.target?.closest?.('#dp-root');
    if (!root) return;
    if (e.target.matches('[data-dp-cepat]')) {
      teksCepat = e.target.value;
      const pv = document.getElementById('dp-quick-preview');
      const d = muatDompet();
      if (pv && d) pv.innerHTML = renderPreviewCepat(d.mataUang);
      return;
    }
    if (e.target.matches('[data-dp-cari]')) {
      filterCari = e.target.value;
      const pos = e.target.selectionStart;
      segarkan();
      const inp = document.querySelector('[data-dp-cari]');
      if (inp) { inp.focus(); try { inp.setSelectionRange(pos, pos); } catch {} }
    }
  });

  document.addEventListener('change', async e => {
    const root = e.target?.closest?.('#dp-root');
    if (!root) return;
    if (e.target.matches('[data-dp-mu]')) {
      const d = muatDompet();
      if (d) { d.mataUang = e.target.value; await simpanDompet(d); segarkan(); }
      return;
    }
    if (e.target.matches('[data-dp-filter-tipe]')) { filterTipe = e.target.value; segarkan(); return; }
    if (e.target.matches('[data-dp-filter-kat]')) { filterKat = e.target.value; segarkan(); return; }
    if (e.target.id === 'dp-file-ocr') {
      const f = e.target.files?.[0];
      e.target.value = '';
      if (f) await prosesOcrStruk(f);
      return;
    }
    if (e.target.id === 'dp-file-csv') {
      const f = e.target.files?.[0];
      e.target.value = '';
      if (!f) return;
      const teks = await f.text();
      const daftar = imporTransaksiCsv(teks);
      if (!daftar.length) { toast(tr('Tidak ada transaksi valid di berkas CSV.')); return; }
      const d = muatDompet();
      d.transaksi = [...daftar, ...d.transaksi];
      await simpanDompet(d);
      segarkan();
      toast(tr('{n} transaksi berhasil diimpor.', { n: daftar.length }));
      return;
    }
    if (e.target.id === 'dp-file-json') {
      const f = e.target.files?.[0];
      e.target.value = '';
      if (!f) return;
      try {
        const isi = normalisasiDompetData(JSON.parse(await f.text()));
        await simpanDompet(isi);
        segarkan();
        toast(tr('Cadangan Dompet berhasil dipulihkan.'));
      } catch {
        toast(tr('Berkas JSON tidak valid.'));
      }
    }
  });

  document.addEventListener('click', async e => {
    const root = e.target?.closest?.('#dp-root');
    if (!root) return;
    const t = e.target;

    if (t.matches('[data-dp-tutup-modal]') || t.closest('[data-dp-tutup-btn]')) {
      modal = null; pesanErrorKunci = ''; segarkan(); return;
    }
    const tabBtn = t.closest('[data-dp-tab]');
    if (tabBtn) { tabAktif = tabBtn.dataset.dpTab; segarkan(); return; }

    const blnBtn = t.closest('[data-dp-bulan]');
    if (blnBtn) { bulanAktif = geserBulanYYYYMM(bulanAktif, Number(blnBtn.dataset.dpBulan)); segarkan(); return; }

    if (t.closest('[data-dp-privasi]')) {
      const d = muatDompet();
      if (d) { d.sembunyiNominal = !d.sembunyiNominal; await simpanDompet(d); segarkan(); }
      return;
    }
    if (t.closest('[data-dp-kunci-sekarang]')) {
      kunciUlangDompet(); pesanErrorKunci = ''; segarkan(); toast(tr('Dompet dikunci.')); return;
    }
    if (t.closest('[data-dp-scan-btn]')) { document.getElementById('dp-file-ocr')?.click(); return; }
    if (t.closest('[data-dp-impor-csv-btn]')) { document.getElementById('dp-file-csv')?.click(); return; }
    if (t.closest('[data-dp-impor-json-btn]')) { document.getElementById('dp-file-json')?.click(); return; }

    if (t.closest('[data-dp-ekspor-csv]')) {
      const d = muatDompet();
      await simpanBerkasPerangkat(`hara-dompet-${tanggalHariIniISO()}.csv`, eksporTransaksiCsv(d), 'text/csv;charset=utf-8');
      toast(tr('CSV Dompet diekspor.'));
      return;
    }
    if (t.closest('[data-dp-ekspor-json]')) {
      const d = muatDompet();
      await simpanBerkasPerangkat(`hara-dompet-${tanggalHariIniISO()}.json`, JSON.stringify(d, null, 2), 'application/json');
      toast(tr('Cadangan JSON Dompet diekspor.'));
      return;
    }
    if (t.closest('[data-dp-undo]')) {
      const lbl = await urungkanAksiDompet();
      if (lbl) { segarkan(); toast(tr('Aksi diurungkan.')); }
      return;
    }
    if (t.closest('[data-dp-buka-tx]')) { modal = { jenis: 'tx' }; segarkan(); return; }
    if (t.closest('[data-dp-buka-sub]')) { modal = { jenis: 'sub' }; segarkan(); return; }
    if (t.closest('[data-dp-buka-anggaran]')) { modal = { jenis: 'anggaran' }; segarkan(); return; }
    if (t.closest('[data-dp-buka-kunci-baru]')) { pesanErrorKunci = ''; modal = { jenis: 'kunci-baru' }; segarkan(); return; }
    if (t.closest('[data-dp-buka-nonaktif]')) { pesanErrorKunci = ''; modal = { jenis: 'nonaktif' }; segarkan(); return; }

    const tipeBtn = t.closest('[data-dp-modal-tipe]');
    if (tipeBtn && modal?.jenis === 'tx') {
      const form = tipeBtn.closest('form');
      const baru = tipeBtn.dataset.dpModalTipe;
      modal.data = {
        tipe: baru,
        nominal: form?.nominal?.value || '',
        judul: form?.judul?.value || '',
        tanggal: form?.tanggal?.value || tanggalHariIniISO(),
        catatan: form?.catatan?.value || '',
        kategori: baru === 'masuk' ? 'gaji' : 'makanan',
      };
      segarkan();
      return;
    }
    const editTx = t.closest('[data-dp-edit-tx]');
    if (editTx) {
      const tx = muatDompet()?.transaksi.find(x => x.id === editTx.dataset.dpEditTx);
      if (tx) { modal = { jenis: 'tx', id: tx.id, data: { ...tx } }; segarkan(); }
      return;
    }
    const delTx = t.closest('[data-dp-del-tx]');
    if (delTx) {
      await hapusTransaksi(delTx.dataset.dpDelTx);
      segarkan();
      toast(tr('Transaksi dihapus. Ketuk Urungkan di tab Transaksi bila salah.'));
      return;
    }
    const bayarSub = t.closest('[data-dp-bayar-sub]');
    if (bayarSub) {
      const res = await bayarLangganan(bayarSub.dataset.dpBayarSub);
      if (res) { segarkan(); toast(tr('Pembayaran "{nama}" dicatat & jatuh tempo dimajukan.', { nama: res.langganan.nama })); }
      return;
    }
    const toggleSub = t.closest('[data-dp-toggle-sub]');
    if (toggleSub) {
      const s = muatDompet()?.langganan.find(x => x.id === toggleSub.dataset.dpToggleSub);
      if (s) { await ubahLangganan(s.id, { aktif: !s.aktif }); segarkan(); }
      return;
    }
    const editSub = t.closest('[data-dp-edit-sub]');
    if (editSub) {
      const s = muatDompet()?.langganan.find(x => x.id === editSub.dataset.dpEditSub);
      if (s) { modal = { jenis: 'sub', id: s.id, data: { ...s } }; segarkan(); }
      return;
    }
    const delSub = t.closest('[data-dp-del-sub]');
    if (delSub) {
      await hapusLangganan(delSub.dataset.dpDelSub);
      segarkan();
      toast(tr('Langganan dihapus.'));
      return;
    }
    if (t.closest('[data-dp-sinkron-kal]')) {
      const jml = await sinkronLanggananKeKalender();
      toast(tr('{n} langganan disinkronkan ke Kalender Hara.', { n: jml }));
      return;
    }
    if (t.closest('[data-dp-buka-kal]')) { go('task'); return; }
  });

  document.addEventListener('submit', async e => {
    const form = e.target;
    if (!form?.matches?.('[data-dp-form]')) return;
    e.preventDefault();
    const jenis = form.dataset.dpForm;

    if (jenis === 'buka-kunci') {
      try {
        pesanErrorKunci = '';
        await bukaKunciDompet(form.frasa.value);
        segarkan();
      } catch {
        pesanErrorKunci = tr('Frasa sandi salah atau data rusak.');
        segarkan();
      }
      return;
    }
    if (jenis === 'kunci-baru') {
      const f1 = form.frasa.value;
      const f2 = form.konfirmasi.value;
      if (f1 !== f2) { pesanErrorKunci = tr('Konfirmasi frasa sandi tidak cocok.'); segarkan(); return; }
      try {
        pesanErrorKunci = '';
        await aktifkanKunciDompet(f1);
        modal = null; segarkan();
        toast(tr('Dompet sekarang terenkripsi AES-GCM 256-bit.'));
      } catch (err) {
        pesanErrorKunci = err?.message || tr('Gagal mengenkripsi Dompet.');
        segarkan();
      }
      return;
    }
    if (jenis === 'nonaktif') {
      try {
        pesanErrorKunci = '';
        await nonaktifkanKunciDompet(form.frasa.value);
        modal = null; segarkan();
        toast(tr('Kunci sandi Dompet dinonaktifkan.'));
      } catch {
        pesanErrorKunci = tr('Frasa sandi salah.');
        segarkan();
      }
      return;
    }
    if (jenis === 'cepat') {
      const parsed = uraiInputCepat(teksCepat);
      if (!parsed) { toast(tr('Masukkan judul dan nominal, mis. "kopi 25rb".')); return; }
      teksCepat = '';
      if (parsed.langganan) {
        await tambahLangganan({
          nama: parsed.judul, nominal: parsed.nominal, siklus: parsed.siklus,
          kategori: parsed.kategori, jatuhTempo: parsed.tanggal,
        });
        tabAktif = 'langganan';
        toast(tr('Langganan "{nama}" ditambahkan.', { nama: parsed.judul }));
      } else {
        await tambahTransaksi(parsed);
        bulanAktif = bulanDariISO(parsed.tanggal);
        toast(tr('Tercatat: {judul}', { judul: parsed.judul }));
      }
      segarkan();
      return;
    }
    if (jenis === 'tx') {
      const payload = {
        tipe: modal?.data?.tipe || 'keluar',
        nominal: Number(form.nominal.value),
        judul: form.judul.value,
        kategori: form.kategori.value,
        tanggal: form.tanggal.value,
        catatan: form.catatan.value,
      };
      if (modal?.id) await ubahTransaksi(modal.id, payload);
      else await tambahTransaksi(payload);
      bulanAktif = bulanDariISO(payload.tanggal);
      modal = null; segarkan();
      toast(tr('Transaksi disimpan.'));
      return;
    }
    if (jenis === 'sub') {
      const payload = {
        nama: form.nama.value,
        nominal: Number(form.nominal.value),
        siklus: form.siklus.value,
        kategori: form.kategori.value,
        jatuhTempo: form.jatuhTempo.value,
      };
      if (modal?.id) await ubahLangganan(modal.id, payload);
      else await tambahLangganan(payload);
      modal = null; segarkan();
      toast(tr('Langganan disimpan.'));
      return;
    }
    if (jenis === 'anggaran') {
      const d = muatDompet();
      d.anggaranTotal = Math.max(0, Number(form.total.value) || 0);
      d.anggaranKategori = {};
      for (const k of KATEGORI_KELUAR) {
        const v = Number(form[`kat_${k.id}`]?.value) || 0;
        if (v > 0) d.anggaranKategori[k.id] = v;
      }
      await simpanDompet(d);
      modal = null; segarkan();
      toast(tr('Anggaran bulanan diperbarui.'));
    }
  });
}
