/* Dompet Pribadi & Pelacak Langganan — Layar Lengkap (Batch 1).
   - #1 Multi-Kantong / Akun & Transfer Antar-Akun
   - #2 Siklus Gajian Kustom (1..28)
   - #3 Chip Cepat Favorit & Auto-Saran
   - #6 Safe-to-Spend Harian
   - #8 Deteksi "Bocor Halus", Anomali Kenaikan & Anti-Duplikat
   - #12 Brankas AES-256 Pro: Cadangan JSON terenkripsi, Auto-Lock, Ganti Frasa Sandi, Multi Undo/Redo + Toast Undo */

import { esc } from '../core/dom.js?v=20261216024527';
import { t as tr, bahasaSekarang } from '../core/i18n.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { simpanBerkasPerangkat } from '../core/unduh-berkas.js?v=20261216024527';
import { go, onBeforeLeave } from '../core/router.js?v=20261216024527';
import {
  MATA_UANG_LIST, KATEGORI_KELUAR, KATEGORI_MASUK, JENIS_AKUN,
  infoKategori, daftarKategoriAktif, infoJenisAkun, tanggalHariIniISO, geserBulanYYYYMM, geserTanggalISO,
  formatNominal, uraiInputCepat, deteksiKategori, hitungRingkasanBulan, seriArusKasHarian,
  totalLanggananBulanan, daftarLanggananMendatang, ekstrakStrukDariTeks,
  eksporTransaksiCsv,
  hitungSaldoAkun, rentangPeriode, kunciPeriodeDariTanggal, dalamPeriode,
  ambilChipFavorit, hitungSafeToSpend, deteksiWawasanCerdas, cariTransaksiDuplikat,
  daftarTagPopuler, normalisasiTags,
  normalisasiKursManual, konversiKeDasar, bangunPratinjauImporCsv, bangunRingkasanMarkdown,
} from './logika.js?v=20261216024527';
import {
  renderAnalitikB2, renderAlertTrial, renderRingkasanEvaluasiSub,
  renderKartuKategoriKustom, renderTargetTab, renderModalB2,
} from './b2-ui.js?v=20261216024527';
import { renderKartuPengaturanB3, renderModalB3 } from './b3-ui.js?v=20261216024527';
import { kompresFotoStruk, simpanStrukTx, muatStrukTx, hapusStrukTx } from './struk-db.js?v=20261216024527';
import {
  muatDompet, simpanDompet, apakahDompetTerenkripsi, apakahDompetTerkunci,
  aktifkanKunciDompet, bukaKunciDompet, kunciUlangDompet, nonaktifkanKunciDompet,
  gantiFrasaKunciDompet, eksporCadanganTerenkripsi, pulihkanCadanganJsonAtauTerenkripsi,
  cekApakahCadanganTerenkripsi, segarkanTimerAutoLock,
  ambilFrasaAktifUntukStruk, widgetDompetBerandaAktif, setWidgetBerandaDompet,
  tambahTransaksi, ubahTransaksi, hapusTransaksi,
  tambahAkun, ubahAkun, hapusAkun,
  tambahLangganan, ubahLangganan, hapusLangganan, bayarLangganan,
  tambahKategoriKustom, hapusKategoriKustom,
  tambahTargetTabungan, ubahTargetTabungan, hapusTargetTabungan, setorTargetTabungan,
  tambahUtangPiutang, ubahUtangPiutang, hapusUtangPiutang, bayarUtangPiutang,
  sinkronLanggananKeKalender, adaUndoDompet, adaRedoDompet, urungkanAksiDompet, ulangiAksiDompet,
} from './simpan.js?v=20261216024527';
import { state, save } from '../core/store.js?v=20261216024527';
import { makeNote, makeBlock } from '../notes/note-model.js?v=20261216024527';

let tabAktif = 'ringkasan';
let bulanAktif = tanggalHariIniISO().slice(0, 7);
let teksCepat = '';
let akunCepatId = '';
let filterCari = '';
let filterTipe = 'semua';
let filterKat = 'semua';
let filterAkun = 'semua';
let filterTag = 'semua';
let trenBulan = 6;
let modal = null;
let statusOcr = '';
let pesanErrorKunci = '';
let pendingImporJsonTeks = '';
let pendingStrukDataUrl = '';
let dipasang = false;

const ico = (id, cls = 'ico') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
const localeAktif = () => bahasaSekarang() === 'ja' ? 'ja-JP' : (bahasaSekarang() === 'en' ? 'en-US' : 'id-ID');

function namaBulanPanjang(yyyyMm) {
  const [y, m] = yyyyMm.split('-').map(Number);
  try {
    return new Intl.DateTimeFormat(localeAktif(), { month: 'long', year: 'numeric', timeZone: 'UTC' })
      .format(new Date(Date.UTC(y, m - 1, 1)));
  } catch { return yyyyMm; }
}

function labelTanggalPendek(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  try {
    return new Intl.DateTimeFormat(localeAktif(), { day: 'numeric', month: 'short', timeZone: 'UTC' })
      .format(new Date(Date.UTC(y, m - 1, d)));
  } catch { return iso; }
}

function labelTanggalGrup(iso) {
  const ini = tanggalHariIniISO();
  if (iso === ini) return tr('Hari ini');
  if (iso === geserTanggalISO(ini, -1)) return tr('Kemarin');
  const [y, m, d] = iso.split('-').map(Number);
  try {
    return new Intl.DateTimeFormat(localeAktif(), { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
      .format(new Date(Date.UTC(y, m - 1, d)));
  } catch { return iso; }
}

const labelSiklus = s => s === 'mingguan' ? tr('Mingguan') : (s === 'tahunan' ? tr('Tahunan') : tr('Bulanan'));
const labelStatusBatas = st => st === 'lebih' ? tr('Terlampaui') : (st === 'waspada' ? tr('Hampir habis') : (st === 'aman' ? tr('Aman') : ''));

function toastDenganUndo(pesan) {
  toast(pesan, {
    label: tr('Urungkan'),
    cb: async () => {
      const lbl = await urungkanAksiDompet();
      if (lbl) { segarkan(); toast(tr('Aksi diurungkan.')); }
    },
  }, 4500);
}

function pemicuAutoLock() {
  segarkanTimerAutoLock(() => {
    modal = null; pesanErrorKunci = ''; segarkan();
    toast(tr('Dompet dikunci otomatis karena tidak aktif.'));
  });
}

function renderSvgArusKas(seri, mataUang, sembunyi) {
  let maks = 0;
  for (const h of seri) maks = Math.max(maks, h.masuk, h.keluar);
  if (maks <= 0) {
    return `<div class="dp-empty">${ico('i-chart')}<span>${esc(tr('Belum ada arus kas di bulan ini.'))}</span></div>`;
  }
  const W = 560, H = 148, padL = 6, padR = 6, padT = 14, padB = 22;
  const chartW = W - padL - padR, chartH = H - padT - padB;
  const step = chartW / seri.length;
  const barW = Math.max(2, step * 0.36);

  const batang = seri.map((h, i) => {
    const cx = padL + i * step + step / 2;
    const hIn = h.masuk > 0 ? Math.max(3, (h.masuk / maks) * chartH) : 0;
    const hOut = h.keluar > 0 ? Math.max(3, (h.keluar / maks) * chartH) : 0;
    const tip = `${h.tanggal} · +${formatNominal(h.masuk, mataUang, sembunyi, { ringkas: true })} / −${formatNominal(h.keluar, mataUang, sembunyi, { ringkas: true })}`;
    return `<g><title>${esc(tip)}</title>
      ${hIn > 0 ? `<rect x="${(cx - barW - 0.5).toFixed(1)}" y="${(padT + chartH - hIn).toFixed(1)}" width="${barW.toFixed(1)}" height="${hIn.toFixed(1)}" rx="2" fill="var(--accent)"/>` : ''}
      ${hOut > 0 ? `<rect x="${(cx + 0.5).toFixed(1)}" y="${(padT + chartH - hOut).toFixed(1)}" width="${barW.toFixed(1)}" height="${hOut.toFixed(1)}" rx="2" fill="var(--danger)" opacity="0.86"/>` : ''}
      ${(i === 0 || (i + 1) % 5 === 0 || i === seri.length - 1) ? `<text x="${cx.toFixed(1)}" y="${H - 5}" text-anchor="middle" font-size="10" fill="var(--muted)">${h.hari}</text>` : ''}
    </g>`;
  }).join('');

  return `<div class="dp-chart-box"><svg class="dp-chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(tr('Grafik arus kas harian'))}">
    <line x1="${padL}" y1="${padT + chartH}" x2="${W - padR}" y2="${padT + chartH}" stroke="var(--border-strong)" stroke-width="1"/>
    ${batang}
  </svg></div>`;
}

function renderSvgDonut(kategoriUrut, mataUang, sembunyi) {
  if (!kategoriUrut.length) {
    return `<div class="dp-empty">${ico('i-coin')}<span>${esc(tr('Belum ada pengeluaran di bulan ini.'))}</span></div>`;
  }
  const r = 48, cx = 66, cy = 66, kel = 2 * Math.PI * r;
  let offset = 0;
  const slices = kategoriUrut.map(k => {
    const len = (k.persen / 100) * kel;
    const s = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${k.warna}" stroke-width="18"
      stroke-dasharray="${len.toFixed(2)} ${(kel - len).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})">
      <title>${esc(`${tr(k.label)}: ${formatNominal(k.total, mataUang, sembunyi)} (${k.persen}%)`)}</title></circle>`;
    offset += len;
    return s;
  }).join('');
  const legenda = kategoriUrut.slice(0, 5).map(k => `<div class="dp-legend-row">
    <span class="dp-legend-name"><span class="dp-legend-dot" style="background:${k.warna}"></span><span>${esc(tr(k.label))}</span></span>
    <span class="dp-legend-val">${esc(formatNominal(k.total, mataUang, sembunyi, { ringkas: true }))} · ${k.persen}%</span>
  </div>`).join('');
  return `<div class="dp-donut-wrap">
    <svg class="dp-donut-svg" viewBox="0 0 132 132" role="img" aria-label="${esc(tr('Distribusi pengeluaran per kategori'))}">
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--sunken)" stroke-width="18"/>${slices}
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

function renderPreviewCepat(data) {
  const mu = data.mataUang;
  const hasil = uraiInputCepat(teksCepat);
  if (!teksCepat.trim()) {
    return `<span class="dp-card-sub">${esc(tr('Contoh: kopi 25rb · gaji +5jt · netflix 54rb /bulan'))}</span>`;
  }
  if (!hasil) return `<span class="dp-card-sub">${esc(tr('Tambahkan nominal angka untuk melihat pratinjau.'))}</span>`;
  const kat = infoKategori(hasil.kategori, hasil.tipe, data.kategoriKustom);
  const dup = !hasil.langganan && cariTransaksiDuplikat(data.transaksi, hasil);
  return `
    <span class="dp-chip ${hasil.tipe === 'masuk' ? 'in' : 'out'}">${hasil.tipe === 'masuk' ? '+' : '−'} ${esc(formatNominal(hasil.nominal, mu, false))}</span>
    <span class="dp-chip">${ico(kat.ikon, 'ico-sm')} ${esc(kat.kustom ? kat.label : tr(kat.label))}</span>
    <span class="dp-chip">${esc(hasil.judul)}</span>
    <span class="dp-chip">${esc(hasil.tanggal)}</span>
    ${(hasil.tags || []).map(tg => `<span class="dp-tag-pill">#${esc(tg)}</span>`).join('')}
    ${hasil.langganan ? `<span class="dp-chip warn">${ico('i-repeat', 'ico-sm')} ${esc(labelSiklus(hasil.siklus))}</span>` : ''}
    ${dup ? `<span class="dp-chip warn">${ico('i-warning', 'ico-sm')} ${esc(tr('Mirip transaksi yang sudah ada'))}</span>` : ''}
  `;
}

function renderBarisTx(tx, data, petaAkun) {
  const mu = data.mataUang, s = data.sembunyiNominal;
  const kat = infoKategori(tx.kategori, tx.tipe, data.kategoriKustom);
  const namaAkun = petaAkun.get(tx.akunId)?.nama || '';
  const namaTujuan = tx.tipe === 'transfer' ? (petaAkun.get(tx.akunTujuanId)?.nama || '') : '';
  const clsAmt = tx.tipe === 'masuk' ? 'in' : (tx.tipe === 'transfer' ? 'trf' : 'out');
  const tanda = tx.tipe === 'masuk' ? '+' : (tx.tipe === 'transfer' ? '⇄ ' : '−');
  return `<div class="dp-row" data-dp-tx-id="${esc(tx.id)}">
    <div class="dp-row-ico" style="background:${kat.warna}">${ico(kat.ikon)}</div>
    <div class="dp-row-body">
      <div class="dp-row-title">${esc(tx.judul)}</div>
      <div class="dp-row-meta">
        <span>${tx.tipe === 'transfer' ? esc(`${namaAkun} → ${namaTujuan}`) : esc(kat.kustom ? kat.label : tr(kat.label))}</span>
        ${tx.tipe !== 'transfer' && namaAkun ? `<span>· ${esc(namaAkun)}</span>` : ''}
        <span>· ${esc(tx.tanggal)}</span>
        ${tx.mataUangAsal && tx.nominalAsal ? `<span class="dp-chip" style="padding:1px 6px;font-size:10.5px">${esc(formatNominal(tx.nominalAsal, tx.mataUangAsal, s))}</span>` : ''}
        ${(tx.tags || []).map(tg => `<span class="dp-tag-pill">#${esc(tg)}</span>`).join('')}
        ${tx.adaStruk ? `<button type="button" class="dp-chip" style="padding:1px 6px;font-size:10.5px" data-dp-lihat-struk="${esc(tx.id)}">${ico('i-receipt', 'ico-sm')} ${esc(tr('Struk'))}</button>` : ''}
        ${tx.sumberLanggananId ? `<span class="dp-chip warn" style="padding:1px 6px;font-size:10.5px">${ico('i-repeat', 'ico-sm')} ${esc(tr('Langganan'))}</span>` : ''}
      </div>
    </div>
    <div class="dp-row-right">
      <span class="dp-row-amt ${clsAmt}">${tanda}${esc(formatNominal(tx.nominal, mu, s))}</span>
      <div class="dp-row-actions">
        <button type="button" class="dp-icon-btn" data-dp-edit-tx="${esc(tx.id)}" aria-label="${esc(tr('Ubah transaksi'))}">${ico('i-edit')}</button>
        <button type="button" class="dp-icon-btn del" data-dp-del-tx="${esc(tx.id)}" aria-label="${esc(tr('Hapus transaksi'))}">${ico('i-trash')}</button>
      </div>
    </div>
  </div>`;
}

function renderRingkasan(data, ring, mendatang, saldoAkun, periode, petaAkun) {
  const mu = data.mataUang, s = data.sembunyiNominal;
  const hariIni = tanggalHariIniISO();
  const seri = seriArusKasHarian(data, bulanAktif);
  const mendesak = mendatang.filter(x => x.mendesak);
  const wawasan = deteksiWawasanCerdas(data, periode, hariIni, (id, tp) => infoKategori(id, tp, data.kategoriKustom));

  const alertHtml = mendesak.length ? `<div class="dp-alert" role="status">
    <div class="dp-alert-txt">${ico('i-bell')}
      <span><b>${esc(tr('{n} langganan segera jatuh tempo', { n: mendesak.length }))}</b> — ${esc(mendesak.slice(0, 2).map(x => `${x.nama} (${x.sisaHari < 0 ? tr('Lewat') : x.sisaHari === 0 ? tr('Hari ini') : `H-${x.sisaHari}`})`).join(', '))}</span>
    </div>
    <button class="dp-btn soft sm" type="button" data-dp-tab="langganan">${esc(tr('Lihat'))}</button>
  </div>` : '';

  const wawasanHtml = wawasan.length ? `<div class="dp-insight-list">
    ${wawasan.map(w => w.jenis === 'bocor'
      ? `<div class="dp-insight-item">${ico('i-warning')}<span><b>${esc(tr('Deteksi bocor halus'))}:</b> ${esc(tr('{n} transaksi kecil dalam 7 hari terakhir dengan total {total}.', { n: w.jumlah, total: formatNominal(w.total, mu, s) }))}</span></div>`
      : `<div class="dp-insight-item">${ico('i-chart')}<span><b>${esc(tr('Kenaikan kategori'))}:</b> ${esc(tr('{kat} naik {p}% dibanding rata-rata 3 periode lalu ({nilai}).', { kat: tr(w.label), p: w.naikPersen, nilai: formatNominal(w.nilaiIni, mu, s) }))}</span></div>`
    ).join('')}
  </div>` : '';

  const deltaHtml = ring.deltaKeluarPersen !== null
    ? `<span class="dp-chip ${ring.deltaKeluarPersen > 10 ? 'out' : 'in'}">${ring.deltaKeluarPersen >= 0 ? '↑' : '↓'} ${Math.abs(ring.deltaKeluarPersen)}% ${esc(tr('vs bulan lalu'))}</span>`
    : `<span class="dp-chip">${esc(tr('{n} transaksi', { n: ring.jumlahTx }))}</span>`;

  const anggaranHtml = ring.anggaranTotal > 0 ? `<div class="dp-card">
    <div class="dp-card-head">
      <span class="dp-card-title">${esc(tr('Anggaran Bulanan'))}</span>
      <span class="dp-chip ${ring.statusTotal === 'lebih' ? 'out' : (ring.statusTotal === 'waspada' ? 'warn' : 'in')}">${esc(labelStatusBatas(ring.statusTotal))} · ${Math.round(ring.rasioTotal * 100)}%</span>
    </div>
    <div class="dp-bar"><div class="dp-bar-fill ${ring.statusTotal === 'lebih' ? 'lebih' : (ring.statusTotal === 'waspada' ? 'waspada' : '')}" style="width:${Math.min(100, Math.round(ring.rasioTotal * 100))}%"></div></div>
    <div class="dp-card-sub">${ring.sisaAnggaranTotal >= 0
      ? esc(tr('Sisa {sisa} dari {total}', { sisa: formatNominal(ring.sisaAnggaranTotal, mu, s), total: formatNominal(ring.anggaranTotal, mu, s) }))
      : esc(tr('Melebihi batas sebesar {lebih}', { lebih: formatNominal(Math.abs(ring.sisaAnggaranTotal), mu, s) }))}</div>
  </div>` : '';

  const terbaru = [...data.transaksi]
    .filter(tx => dalamPeriode(tx.tanggal, periode))
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.dibuat - a.dibuat)
    .slice(0, 5);

  return `
    ${alertHtml}
    ${renderAlertTrial(data)}
    ${wawasanHtml}
    <section class="dp-card">
      <div class="dp-card-head">
        <div>
          <h3 class="dp-card-title">${esc(tr('Kantong & Saldo'))}</h3>
          <p class="dp-card-sub">${esc(tr('Total semua kantong: {total}', { total: formatNominal(saldoAkun.totalSaldo, mu, s) }))}</p>
        </div>
        <div class="dp-row-actions">
          <button type="button" class="dp-btn soft sm" data-dp-buka-transfer>${ico('i-repeat')} ${esc(tr('Transfer'))}</button>
          <button type="button" class="dp-btn soft sm" data-dp-buka-akun>${ico('i-plus')} ${esc(tr('Kantong'))}</button>
        </div>
      </div>
      <div class="dp-accounts">
        ${saldoAkun.daftar.map(a => `<button type="button" class="dp-acc-card" data-dp-edit-akun="${esc(a.id)}">
          <span class="dp-acc-head"><span class="dp-acc-dot" style="background:${a.warna}"></span>${esc(a.nama)}</span>
          <span class="dp-acc-bal">${esc(formatNominal(a.saldo, mu, s))}</span>
        </button>`).join('')}
      </div>
    </section>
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
    ${renderAnalitikB2(data, periode, bulanAktif, trenBulan)}
    <section class="dp-card">
      <div class="dp-card-head">
        <h3 class="dp-card-title">${esc(tr('Transaksi Terbaru'))}</h3>
        <button type="button" class="dp-btn soft sm" data-dp-tab="transaksi">${esc(tr('Semua'))}</button>
      </div>
      ${terbaru.length ? `<div class="dp-list">${terbaru.map(tx => renderBarisTx(tx, data, petaAkun)).join('')}</div>`
        : `<div class="dp-empty">${ico('i-receipt')}<span>${esc(tr('Belum ada transaksi bulan ini. Ketik di atas untuk mencatat cepat!'))}</span></div>`}
    </section>
  `;
}

// Tujuan disimpan bersama data Dompet, bukan dalam tema Beranda.
// Jangan membaca transaksi sebelum renderDompet melewati layar kunci.
let dariPintasan = false;
let detailPintasan = '';
// Draf dari Spotlight hanya berisi masukan pengguna. renderDompet tetap
// memeriksa kunci sebelum mengakses akun atau menampilkan formulir.
export function periksaTransaksiSpotlight({isi,nilai,arah}) {
  if (!isi?.trim() || !Number.isSafeInteger(nilai) || nilai<=0 || !['masuk','keluar'].includes(arah)) return;
  dariPintasan = false;
  detailPintasan = '';
  pendingStrukDataUrl = '';
  modal = {jenis:'tx',data:{...deteksiKategori(isi,arah),judul:isi,nominal:nilai,
    mataUangAsal:'IDR',tanggal:tanggalHariIniISO()}};
  go('dompet');
}

export function bukaPintasanDompet() {
  dariPintasan = true;
  detailPintasan = '';
  modal = null;
  go('dompet');
}

function opsiPintasan(data, daftar) {
  const tujuan = data.pintasan;
  const tab = [['ringkasan','Ringkasan'],['transaksi','Transaksi'],['langganan','Langganan'],['target','Target'],['anggaran','Anggaran']];
  const aktif = tujuan?.id && data.transaksi.find(x => x.id === tujuan.id);
  const opsi = aktif && !daftar.includes(aktif) ? [aktif,...daftar] : daftar;
  return `<select class="dp-select" data-dp-pintasan aria-label="${esc(tr('Pintasan Dompet di Beranda'))}">
      <option value="">${esc(tr('Bawaan'))}</option>
      ${tab.map(([id,nama]) => `<option value="${id}" ${tujuan?.tab === id ? 'selected' : ''}>${esc(tr(nama))}</option>`).join('')}
      <optgroup label="${esc(tr('Transaksi'))}">${opsi.map(x => `<option value="tx:${esc(x.id)}" ${tujuan?.id === x.id ? 'selected' : ''}>${esc(x.tanggal)} · ${esc(x.judul)}</option>`).join('')}</optgroup>
    </select>`;
}

function pilihanPintasan() {
  return `<details class="dp-pintasan">
    <summary>${esc(tr('Pintasan Dompet di Beranda'))}</summary>
    <p>${esc(tr('Pilih tab atau transaksi dari hasil filter bulan ini. Pintasan hanya membuka rincian.'))}</p>
    <div data-dp-pemilih></div>
  </details>`;
}

function rincianPintasan(tx,data) {
  const jenis = tx.tipe === 'masuk' ? 'Pemasukan' : tx.tipe === 'transfer' ? 'Transfer' : 'Pengeluaran';
  const kat = infoKategori(tx.kategori,tx.tipe,data.kategoriKustom);
  return `<div class="dp-root" id="dp-root"><section class="dp-card dp-rincian">
    <span class="dp-chip in">${ico('i-coin','ico-sm')}${esc(tr(jenis))}</span>
    <h2>${esc(tx.judul)}</h2>
    <strong>${esc(formatNominal(tx.nominal,data.mataUang,data.sembunyiNominal))}</strong>
    <p>${esc(tx.tanggal)} · ${esc(kat.kustom ? kat.label : tr(kat.label))}</p>
    <button type="button" class="dp-btn soft" data-dp-daftar-pintasan>${esc(tr('Lihat transaksi bulan ini'))}</button>
  </section></div>`;
}

function renderTransaksiTab(data, periode, petaAkun) {
  const mu = data.mataUang, s = data.sembunyiNominal;
  const q = filterCari.trim().toLowerCase();
  const saring = data.transaksi
    .filter(tx => dalamPeriode(tx.tanggal, periode))
    .filter(tx => filterTipe === 'semua' || tx.tipe === filterTipe)
    .filter(tx => filterKat === 'semua' || tx.kategori === filterKat)
    .filter(tx => filterAkun === 'semua' || tx.akunId === filterAkun || tx.akunTujuanId === filterAkun)
    .filter(tx => filterTag === 'semua' || (Array.isArray(tx.tags) && tx.tags.includes(filterTag)))
    .filter(tx => !q || tx.judul.toLowerCase().includes(q) || (tx.catatan || '').toLowerCase().includes(q) || (tx.tags || []).some(tg => tg.includes(q.replace(/^#/, ''))) || infoKategori(tx.kategori, tx.tipe, data.kategoriKustom).label.toLowerCase().includes(q))
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.dibuat - a.dibuat);

  const grup = new Map();
  for (const tx of saring) {
    if (!grup.has(tx.tanggal)) grup.set(tx.tanggal, []);
    grup.get(tx.tanggal).push(tx);
  }
  const opsiKat = [...daftarKategoriAktif('keluar', data.kategoriKustom), ...daftarKategoriAktif('masuk', data.kategoriKustom)]
    .map(k => `<option value="${esc(k.id)}" ${filterKat === k.id ? 'selected' : ''}>${esc(k.kustom ? k.label : tr(k.label))}</option>`).join('');
  const opsiAkun = data.akun.map(a => `<option value="${esc(a.id)}" ${filterAkun === a.id ? 'selected' : ''}>${esc(a.nama)}</option>`).join('');
  const tagList = daftarTagPopuler(data.transaksi, 16);
  const opsiTag = tagList.map(tg => `<option value="${esc(tg.tag)}" ${filterTag === tg.tag ? 'selected' : ''}>#${esc(tg.tag)} (${tg.jumlah})</option>`).join('');

  const isiList = grup.size
    ? [...grup.entries()].map(([tgl, items]) => {
      const net = items.reduce((acc, x) => acc + (x.tipe === 'masuk' ? x.nominal : (x.tipe === 'keluar' ? -x.nominal : 0)), 0);
      return `<div>
        <div class="dp-group-head">
          <span>${esc(labelTanggalGrup(tgl))} · ${esc(tgl)}</span>
          <span>${esc(formatNominal(net, mu, s, { tampilkanPlus: true }))}</span>
        </div>
        <div class="dp-list">${items.map(tx => renderBarisTx(tx, data, petaAkun)).join('')}</div>
      </div>`;
    }).join('')
    : `<div class="dp-empty">${ico('i-search')}<span>${esc(tr('Tidak ada transaksi yang cocok.'))}</span></div>`;

  return `<section class="dp-card">
    ${pilihanPintasan()}
    <div class="dp-toolbar">
      <input type="search" class="dp-input" style="flex:1;min-width:150px" data-dp-cari value="${esc(filterCari)}" placeholder="${esc(tr('Cari transaksi…'))}">
      <select class="dp-select" data-dp-filter-tipe aria-label="${esc(tr('Filter jenis'))}">
        <option value="semua" ${filterTipe === 'semua' ? 'selected' : ''}>${esc(tr('Semua jenis'))}</option>
        <option value="keluar" ${filterTipe === 'keluar' ? 'selected' : ''}>${esc(tr('Pengeluaran'))}</option>
        <option value="masuk" ${filterTipe === 'masuk' ? 'selected' : ''}>${esc(tr('Pemasukan'))}</option>
        <option value="transfer" ${filterTipe === 'transfer' ? 'selected' : ''}>${esc(tr('Transfer'))}</option>
      </select>
      <select class="dp-select" data-dp-filter-kat aria-label="${esc(tr('Filter kategori'))}">
        <option value="semua">${esc(tr('Semua kategori'))}</option>${opsiKat}
      </select>
      <select class="dp-select" data-dp-filter-akun aria-label="${esc(tr('Filter kantong'))}">
        <option value="semua">${esc(tr('Semua kantong'))}</option>${opsiAkun}
      </select>
      ${tagList.length ? `<select class="dp-select" data-dp-filter-tag aria-label="${esc(tr('Filter tag'))}">
        <option value="semua">${esc(tr('Semua tag'))}</option>${opsiTag}
      </select>` : ''}
    </div>
    <div class="dp-toolbar">
      <button type="button" class="dp-btn primary sm" data-dp-buka-tx>${ico('i-plus')} ${esc(tr('Tambah Manual'))}</button>
      <button type="button" class="dp-btn soft sm" data-dp-buka-transfer>${ico('i-repeat')} ${esc(tr('Transfer'))}</button>
      <button type="button" class="dp-btn soft sm" data-dp-ekspor-csv>${ico('i-dl')} ${esc(tr('Ekspor CSV'))}</button>
      <button type="button" class="dp-btn soft sm" data-dp-impor-csv-btn>${ico('i-folder')} ${esc(tr('Impor CSV'))}</button>
      <button type="button" class="dp-btn soft sm" data-dp-undo ${adaUndoDompet() ? '' : 'disabled style="opacity:.45"'}>${ico('i-undo')} ${esc(tr('Urungkan'))}</button>
      <button type="button" class="dp-btn soft sm" data-dp-redo ${adaRedoDompet() ? '' : 'disabled style="opacity:.45"'}>${ico('i-redo')} ${esc(tr('Ulangi'))}</button>
    </div>
    ${isiList}
  </section>`;
}

function renderLanggananTab(data, mendatang) {
  const mu = data.mataUang, s = data.sembunyiNominal;
  const perBulan = totalLanggananBulanan(data.langganan);
  const petaSisa = new Map(mendatang.map(x => [x.id, x]));
  const daftar = [...data.langganan].sort((a, b) => (a.aktif === b.aktif ? a.jatuhTempo.localeCompare(b.jatuhTempo) : (a.aktif ? -1 : 1)));

  const kartu = daftar.map(sub => {
    const kat = infoKategori(sub.kategori, 'keluar', data.kategoriKustom);
    const info = petaSisa.get(sub.id);
    const rw = Array.isArray(sub.riwayatHarga) ? sub.riwayatHarga : [];
    const naik = rw.length >= 2 && rw[rw.length - 1].nominal > rw[0].nominal;
    const labelTempo = !sub.aktif ? tr('Dijeda')
      : (info?.lewat ? tr('Lewat {n} hari', { n: Math.abs(info.sisaHari) })
        : (info?.sisaHari === 0 ? tr('Jatuh tempo hari ini')
          : (info ? tr('{n} hari lagi', { n: info.sisaHari }) : sub.jatuhTempo)));
    return `<div class="dp-sub-card ${!sub.aktif ? 'paused' : ''} ${info?.mendesak ? 'mendesak' : ''}">
      <div class="dp-sub-top">
        <div class="dp-row-ico" style="background:${kat.warna}">${ico(kat.ikon)}</div>
        <div class="dp-row-body">
          <div class="dp-row-title">${esc(sub.nama)}</div>
          <div class="dp-row-meta">
            <span>${esc(labelSiklus(sub.siklus))}</span><span>·</span><span>${esc(sub.jatuhTempo)}</span>
            <span class="dp-chip ${sub.sifat === 'opsional' ? 'warn' : ''}" style="padding:1px 6px;font-size:10.5px">${esc(sub.sifat === 'opsional' ? tr('Opsional') : tr('Wajib'))}</span>
            ${sub.ujiCobaAkhir ? `<span class="dp-chip warn" style="padding:1px 6px;font-size:10.5px">${esc(tr('Trial s.d. {tgl}', { tgl: sub.ujiCobaAkhir }))}</span>` : ''}
            ${naik ? `<span class="dp-price-up">↑ ${esc(formatNominal(rw[0].nominal, mu, s, { ringkas: true }))} → ${esc(formatNominal(rw[rw.length - 1].nominal, mu, s, { ringkas: true }))}</span>` : ''}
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
    ${renderAlertTrial(data)}
    <div class="dp-kpi-row">
      <div class="dp-kpi"><span>${esc(tr('Beban per Bulan'))}</span><b>${esc(formatNominal(perBulan, mu, s))}</b></div>
      <div class="dp-kpi"><span>${esc(tr('Estimasi per Tahun'))}</span><b>${esc(formatNominal(perBulan * 12, mu, s))}</b></div>
    </div>
    ${renderRingkasanEvaluasiSub(data)}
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
  const mu = data.mataUang, s = data.sembunyiNominal;
  const terenkripsi = apakahDompetTerenkripsi();
  const katKeluarAktif = daftarKategoriAktif('keluar', data.kategoriKustom);
  const barisKat = katKeluarAktif.map(k => {
    const pakai = Number(ring.perKategori[k.id]) || 0;
    const batas = Number(data.anggaranKategori[k.id]) || 0;
    const rasio = batas > 0 ? pakai / batas : 0;
    const status = batas <= 0 ? 'tanpa' : (rasio >= 1 ? 'lebih' : (rasio >= 0.75 ? 'waspada' : 'aman'));
    return `<div class="dp-budget-item">
      <div class="dp-budget-top">
        <span class="dp-legend-name">${ico(k.ikon, 'ico-sm')} <b>${esc(k.kustom ? k.label : tr(k.label))}</b></span>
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
      <div class="dp-field-row" style="padding:8px 10px;background:var(--sunken);border-radius:10px;font-size:13px">
        <label for="dp-hari-gajian">${esc(tr('Tanggal awal siklus gajian'))}</label>
        <select id="dp-hari-gajian" class="dp-select" data-dp-hari-gajian style="height:34px">
          ${Array.from({ length: 28 }, (_, i) => i + 1).map(n => `<option value="${n}" ${data.hariGajian === n ? 'selected' : ''}>${n}</option>`).join('')}
        </select>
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
             <button type="button" class="dp-btn soft sm" data-dp-buka-ganti-kunci>${ico('i-key')} ${esc(tr('Ganti Frasa'))}</button>
             <button type="button" class="dp-btn danger sm" data-dp-buka-nonaktif>${ico('i-unlock')} ${esc(tr('Hapus Kunci'))}</button>`
          : `<button type="button" class="dp-btn primary sm" data-dp-buka-kunci-baru>${ico('i-lock')} ${esc(tr('Aktifkan Kunci Sandi'))}</button>`}
      </div>
      ${terenkripsi ? `<div class="dp-field-row" style="padding:8px 10px;background:var(--sunken);border-radius:10px;font-size:13px">
        <label for="dp-autolock">${esc(tr('Kunci otomatis saat diam'))}</label>
        <select id="dp-autolock" class="dp-select" data-dp-autolock style="height:34px">
          ${[[0, tr('Mati')], [5, '5 m'], [15, '15 m'], [30, '30 m']].map(([v, l]) => `<option value="${v}" ${data.autoLockMenit === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}
        </select>
      </div>` : ''}
      <div class="dp-toolbar">
        <button type="button" class="dp-btn soft sm" data-dp-ekspor-json>${ico('i-save')} ${esc(tr('Cadangkan JSON'))}</button>
        <button type="button" class="dp-btn primary sm" data-dp-buka-ekspor-enc>${ico('i-lock')} ${esc(tr('Cadangan Terenkripsi'))}</button>
        <button type="button" class="dp-btn soft sm" data-dp-impor-json-btn>${ico('i-folder')} ${esc(tr('Pulihkan JSON'))}</button>
        <button type="button" class="dp-btn soft sm" data-dp-ekspor-csv>${ico('i-dl')} ${esc(tr('Ekspor CSV'))}</button>
      </div>
    </section>
    ${renderKartuKategoriKustom(data)}
    ${renderKartuPengaturanB3(data, widgetDompetBerandaAktif())}
  </div>`;
}

function renderModal(data) {
  if (!modal) return '';
  const opsiAkun = (selId) => data.akun.map(a => `<option value="${esc(a.id)}" ${selId === a.id ? 'selected' : ''}>${esc(a.nama)}</option>`).join('');

  if (modal.jenis === 'tx') {
    const t = modal.data || { tipe: 'keluar', nominal: '', kategori: 'makanan', judul: '', tanggal: tanggalHariIniISO(), akunId: data.akun[0]?.id || '', akunTujuanId: data.akun[1]?.id || '', tags: [], catatan: '' };
    const isTrf = t.tipe === 'transfer';
    const katList = daftarKategoriAktif(t.tipe === 'masuk' ? 'masuk' : 'keluar', data.kategoriKustom);
    const tagStr = Array.isArray(t.tags) ? t.tags.map(x => `#${x}`).join(' ') : '';
    return `<div class="dp-modal-bg" data-dp-tutup-modal>
      <form class="dp-modal" data-dp-form="tx" role="dialog" aria-modal="true" aria-label="${esc(modal.id ? tr('Ubah Transaksi') : tr('Tambah Transaksi'))}">
        <div class="dp-modal-head">
          <h3 class="dp-modal-title">${esc(modal.id ? tr('Ubah Transaksi') : tr('Tambah Transaksi'))}</h3>
          <button type="button" class="dp-icon-btn" data-dp-tutup-btn aria-label="${esc(tr('Tutup'))}">${ico('i-x')}</button>
        </div>
        <div class="dp-seg dp-seg-3" role="group">
          <button type="button" class="${t.tipe === 'keluar' ? 'on' : ''}" data-dp-modal-tipe="keluar">${esc(tr('Pengeluaran'))}</button>
          <button type="button" class="${t.tipe === 'masuk' ? 'on' : ''}" data-dp-modal-tipe="masuk">${esc(tr('Pemasukan'))}</button>
          <button type="button" class="${isTrf ? 'on' : ''}" data-dp-modal-tipe="transfer">${esc(tr('Transfer'))}</button>
        </div>
        <div class="dp-grid dp-grid-2">
          <label class="dp-field">${esc(tr('Nominal'))}
            <input type="number" step="any" min="0.01" class="dp-input" name="nominal" value="${esc(t.mataUangAsal && t.nominalAsal ? t.nominalAsal : t.nominal)}" required>
          </label>
          <label class="dp-field">${esc(tr('Mata uang'))}
            <select class="dp-select" name="mataUangAsal">${MATA_UANG_LIST.map(m => `<option value="${m.kode}" ${(t.mataUangAsal || data.mataUang) === m.kode ? 'selected' : ''}>${m.kode}</option>`).join('')}</select>
          </label>
        </div>
        <label class="dp-field">${esc(tr('Judul'))}
          <input type="text" class="dp-input" name="judul" value="${esc(t.judul)}" maxlength="80" placeholder="${isTrf ? esc(tr('Transfer antar kantong')) : ''}" required>
        </label>
        <div class="dp-grid dp-grid-2">
          <label class="dp-field">${esc(isTrf ? tr('Dari kantong') : tr('Kantong'))}
            <select class="dp-select" name="akunId">${opsiAkun(t.akunId || data.akun[0]?.id)}</select>
          </label>
          ${isTrf
            ? `<label class="dp-field">${esc(tr('Ke kantong'))}<select class="dp-select" name="akunTujuanId">${opsiAkun(t.akunTujuanId || data.akun[1]?.id)}</select></label>`
            : `<label class="dp-field">${esc(tr('Kategori'))}<select class="dp-select" name="kategori">${katList.map(k => `<option value="${esc(k.id)}" ${t.kategori === k.id ? 'selected' : ''}>${esc(k.kustom ? k.label : tr(k.label))}</option>`).join('')}</select></label>`}
        </div>
        <div class="dp-grid dp-grid-2">
          <label class="dp-field">${esc(tr('Tanggal'))}
            <input type="date" class="dp-input" name="tanggal" value="${esc(t.tanggal)}" required>
          </label>
          <label class="dp-field">${esc(tr('Tag (pisahkan spasi)'))}
            <input type="text" class="dp-input" name="tags" value="${esc(tagStr)}" placeholder="#liburan #proyek">
          </label>
        </div>
        <label class="dp-field">${esc(tr('Catatan (opsional)'))}
          <textarea class="dp-textarea" name="catatan" maxlength="280">${esc(t.catatan || '')}</textarea>
        </label>
        <div class="dp-struk-box">
          <span>${ico('i-receipt', 'ico-sm')} ${esc(pendingStrukDataUrl ? tr('Foto struk siap disimpan') : (t.adaStruk ? tr('Foto struk terlampir') : tr('Lampirkan foto struk (opsional)')))}</span>
          <div class="dp-row-actions">
            ${(pendingStrukDataUrl || t.adaStruk) && modal.id ? `<button type="button" class="dp-btn soft sm" data-dp-lihat-struk="${esc(modal.id)}">${esc(tr('Lihat'))}</button>` : ''}
            <button type="button" class="dp-btn soft sm" data-dp-pilih-struk>${ico('i-camera')} ${esc(tr('Pilih'))}</button>
          </div>
        </div>
        ${modal.dupWarn ? `<div class="dp-dup-box">${esc(tr('Transaksi serupa (nominal, judul & tanggal sama) sudah tercatat. Tekan Simpan lagi bila memang sengaja mencatat dua kali.'))}</div>` : ''}
        <div class="dp-modal-foot">
          <button type="button" class="dp-btn soft" data-dp-tutup-btn>${esc(tr('Batal'))}</button>
          <button type="submit" class="dp-btn primary">${ico('i-check2')} ${esc(tr('Simpan'))}</button>
        </div>
      </form>
    </div>`;
  }

  if (modal.jenis === 'akun') {
    const a = modal.data || { nama: '', jenis: 'bank', warna: '#2F6E8F', saldoAwal: 0 };
    return `<div class="dp-modal-bg" data-dp-tutup-modal>
      <form class="dp-modal" data-dp-form="akun" role="dialog" aria-modal="true">
        <div class="dp-modal-head">
          <h3 class="dp-modal-title">${esc(modal.id ? tr('Ubah Kantong') : tr('Tambah Kantong'))}</h3>
          <button type="button" class="dp-icon-btn" data-dp-tutup-btn aria-label="${esc(tr('Tutup'))}">${ico('i-x')}</button>
        </div>
        <label class="dp-field">${esc(tr('Nama kantong'))}
          <input type="text" class="dp-input" name="nama" value="${esc(a.nama)}" maxlength="40" placeholder="BCA, GoPay, Dompet…" required>
        </label>
        <div class="dp-grid dp-grid-2">
          <label class="dp-field">${esc(tr('Jenis'))}
            <select class="dp-select" name="jenis">${JENIS_AKUN.map(j => `<option value="${j.id}" ${a.jenis === j.id ? 'selected' : ''}>${esc(tr(j.label))}</option>`).join('')}</select>
          </label>
          <label class="dp-field">${esc(tr('Saldo awal'))}
            <input type="number" step="any" class="dp-input" name="saldoAwal" value="${esc(a.saldoAwal ?? 0)}">
          </label>
        </div>
        <label class="dp-field">${esc(tr('Warna penanda'))}
          <input type="color" class="dp-input" name="warna" value="${esc(a.warna || infoJenisAkun(a.jenis).warna)}" style="padding:4px">
        </label>
        <div class="dp-modal-foot">
          ${modal.id && data.akun.length > 1 ? `<button type="button" class="dp-btn danger" data-dp-del-akun="${esc(modal.id)}">${ico('i-trash')} ${esc(tr('Hapus'))}</button>` : ''}
          <button type="button" class="dp-btn soft" data-dp-tutup-btn>${esc(tr('Batal'))}</button>
          <button type="submit" class="dp-btn primary">${ico('i-check2')} ${esc(tr('Simpan'))}</button>
        </div>
      </form>
    </div>`;
  }

  if (modal.jenis === 'sub') {
    const s = modal.data || { nama: '', nominal: '', siklus: 'bulanan', kategori: 'hiburan', jatuhTempo: tanggalHariIniISO(), sifat: 'wajib', ujiCobaAkhir: '' };
    const katKeluar = daftarKategoriAktif('keluar', data.kategoriKustom);
    return `<div class="dp-modal-bg" data-dp-tutup-modal>
      <form class="dp-modal" data-dp-form="sub" role="dialog" aria-modal="true">
        <div class="dp-modal-head">
          <h3 class="dp-modal-title">${esc(modal.id ? tr('Ubah Langganan') : tr('Tambah Langganan'))}</h3>
          <button type="button" class="dp-icon-btn" data-dp-tutup-btn aria-label="${esc(tr('Tutup'))}">${ico('i-x')}</button>
        </div>
        <label class="dp-field">${esc(tr('Nama langganan'))}
          <input type="text" class="dp-input" name="nama" value="${esc(s.nama)}" maxlength="80" placeholder="Netflix, iCloud, Listrik…" required>
        </label>
        <div class="dp-grid dp-grid-2">
          <label class="dp-field">${esc(tr('Nominal'))}<input type="number" step="any" min="0.01" class="dp-input" name="nominal" value="${esc(s.nominal)}" required></label>
          <label class="dp-field">${esc(tr('Siklus'))}<select class="dp-select" name="siklus">
            <option value="mingguan" ${s.siklus === 'mingguan' ? 'selected' : ''}>${esc(tr('Mingguan'))}</option>
            <option value="bulanan" ${s.siklus === 'bulanan' ? 'selected' : ''}>${esc(tr('Bulanan'))}</option>
            <option value="tahunan" ${s.siklus === 'tahunan' ? 'selected' : ''}>${esc(tr('Tahunan'))}</option>
          </select></label>
        </div>
        <div class="dp-grid dp-grid-2">
          <label class="dp-field">${esc(tr('Kategori'))}<select class="dp-select" name="kategori">${katKeluar.map(k => `<option value="${esc(k.id)}" ${s.kategori === k.id ? 'selected' : ''}>${esc(k.kustom ? k.label : tr(k.label))}</option>`).join('')}</select></label>
          <label class="dp-field">${esc(tr('Jatuh tempo berikutnya'))}<input type="date" class="dp-input" name="jatuhTempo" value="${esc(s.jatuhTempo)}" required></label>
        </div>
        <div class="dp-grid dp-grid-2">
          <label class="dp-field">${esc(tr('Sifat langganan'))}<select class="dp-select" name="sifat">
            <option value="wajib" ${s.sifat !== 'opsional' ? 'selected' : ''}>${esc(tr('Wajib'))}</option>
            <option value="opsional" ${s.sifat === 'opsional' ? 'selected' : ''}>${esc(tr('Opsional'))}</option>
          </select></label>
          <label class="dp-field">${esc(tr('Akhir uji coba (opsional)'))}<input type="date" class="dp-input" name="ujiCobaAkhir" value="${esc(s.ujiCobaAkhir || '')}"></label>
        </div>
        <div class="dp-modal-foot">
          <button type="button" class="dp-btn soft" data-dp-tutup-btn>${esc(tr('Batal'))}</button>
          <button type="submit" class="dp-btn primary">${ico('i-check2')} ${esc(tr('Simpan'))}</button>
        </div>
      </form>
    </div>`;
  }

  if (modal.jenis === 'anggaran') {
    const katKeluar = daftarKategoriAktif('keluar', data.kategoriKustom);
    return `<div class="dp-modal-bg" data-dp-tutup-modal>
      <form class="dp-modal" data-dp-form="anggaran" role="dialog" aria-modal="true">
        <div class="dp-modal-head">
          <h3 class="dp-modal-title">${esc(tr('Atur Anggaran Bulanan'))}</h3>
          <button type="button" class="dp-icon-btn" data-dp-tutup-btn aria-label="${esc(tr('Tutup'))}">${ico('i-x')}</button>
        </div>
        <label class="dp-field">${esc(tr('Total anggaran per bulan (0 = tanpa batas)'))}
          <input type="number" step="any" min="0" class="dp-input" name="total" value="${esc(data.anggaranTotal || '')}">
        </label>
        ${katKeluar.map(k => `<label class="dp-field">${esc(k.kustom ? k.label : tr(k.label))}
          <input type="number" step="any" min="0" class="dp-input" name="kat_${esc(k.id)}" value="${esc(data.anggaranKategori[k.id] || '')}" placeholder="0">
        </label>`).join('')}
        <div class="dp-modal-foot">
          <button type="button" class="dp-btn soft" data-dp-tutup-btn>${esc(tr('Batal'))}</button>
          <button type="submit" class="dp-btn primary">${ico('i-check2')} ${esc(tr('Simpan'))}</button>
        </div>
      </form>
    </div>`;
  }

  if (['kunci-baru', 'nonaktif', 'ganti-kunci', 'ekspor-enc', 'impor-enc'].includes(modal.jenis)) {
    const judulMap = {
      'kunci-baru': tr('Aktifkan Kunci Sandi'),
      nonaktif: tr('Hapus Kunci Sandi'),
      'ganti-kunci': tr('Ganti Frasa Sandi'),
      'ekspor-enc': tr('Ekspor Cadangan Terenkripsi'),
      'impor-enc': tr('Buka Cadangan Terenkripsi'),
    };
    const butuhKonf = modal.jenis === 'kunci-baru' || modal.jenis === 'ganti-kunci' || modal.jenis === 'ekspor-enc';
    return `<div class="dp-modal-bg" data-dp-tutup-modal>
      <form class="dp-modal" data-dp-form="${modal.jenis}" role="dialog" aria-modal="true">
        <div class="dp-modal-head">
          <h3 class="dp-modal-title">${esc(judulMap[modal.jenis])}</h3>
          <button type="button" class="dp-icon-btn" data-dp-tutup-btn aria-label="${esc(tr('Tutup'))}">${ico('i-x')}</button>
        </div>
        ${modal.jenis === 'ganti-kunci' ? `<label class="dp-field">${esc(tr('Frasa sandi lama'))}<input type="password" class="dp-input" name="frasaLama" minlength="8" required></label>` : ''}
        <label class="dp-field">${esc(modal.jenis === 'ganti-kunci' ? tr('Frasa sandi baru') : tr('Frasa sandi'))}
          <input type="password" class="dp-input" name="frasa" minlength="8" required>
        </label>
        ${butuhKonf ? `<label class="dp-field">${esc(tr('Ulangi frasa sandi'))}<input type="password" class="dp-input" name="konfirmasi" minlength="8" required></label>` : ''}
        <div class="dp-lock-err" role="alert">${esc(pesanErrorKunci)}</div>
        <div class="dp-modal-foot">
          <button type="button" class="dp-btn soft" data-dp-tutup-btn>${esc(tr('Batal'))}</button>
          <button type="submit" class="dp-btn ${modal.jenis === 'nonaktif' ? 'danger' : 'primary'}">${esc(tr('Lanjutkan'))}</button>
        </div>
      </form>
    </div>`;
  }
  return renderModalB2(modal, data) || renderModalB3(modal, data);
}

export function renderDompet() {
  if (apakahDompetTerkunci()) {
    return `<div class="dp-root" id="dp-root">${renderLayarTerkunci()}</div>`;
  }
  const data = muatDompet();
  pemicuAutoLock();
  if (dariPintasan) {
    dariPintasan = false;
    detailPintasan = data.pintasan?.id || '';
    if (data.pintasan?.tab) tabAktif = data.pintasan.tab;
  }
  if (detailPintasan) {
    const tx = data.transaksi.find(x => x.id === detailPintasan);
    if (tx) return rincianPintasan(tx,data);
    detailPintasan = '';
  }
  const mu = data.mataUang, s = data.sembunyiNominal;
  if (!akunCepatId || !data.akun.some(a => a.id === akunCepatId)) akunCepatId = data.akun[0]?.id || '';
  const periode = rentangPeriode(bulanAktif, data.hariGajian);
  const ring = hitungRingkasanBulan(data, bulanAktif);
  const saldoAkun = hitungSaldoAkun(data);
  const petaAkun = new Map(data.akun.map(a => [a.id, a]));
  const mendatang = daftarLanggananMendatang(data.langganan, tanggalHariIniISO(), 30);
  const jmlMendesak = mendatang.filter(x => x.mendesak).length;
  const sts = hitungSafeToSpend(data, ring, periode, tanggalHariIniISO());
  const chipFav = ambilChipFavorit(data.transaksi, 6);
  const opsiMu = MATA_UANG_LIST.map(m => `<option value="${m.kode}" ${m.kode === mu ? 'selected' : ''}>${m.kode}</option>`).join('');

  const isiTab = tabAktif === 'transaksi' ? renderTransaksiTab(data, periode, petaAkun)
    : (tabAktif === 'langganan' ? renderLanggananTab(data, mendatang)
      : (tabAktif === 'target' ? renderTargetTab(data)
        : (tabAktif === 'anggaran' ? renderAnggaranTab(data, ring)
          : renderRingkasan(data, ring, mendatang, saldoAkun, periode, petaAkun))));

  return `<div class="dp-root" id="dp-root">
    <section class="dp-hero">
      <div class="dp-hero-top">
        <div>
          <div class="dp-month-nav">
            <button type="button" data-dp-bulan="-1" aria-label="${esc(tr('Bulan sebelumnya'))}">‹</button>
            <span>${esc(namaBulanPanjang(bulanAktif))}</span>
            <button type="button" data-dp-bulan="1" aria-label="${esc(tr('Bulan berikutnya'))}">›</button>
          </div>
          ${data.hariGajian > 1 ? `<div class="dp-period-pill">${esc(labelTanggalPendek(periode.mulai))} – ${esc(labelTanggalPendek(periode.akhir))}</div>` : ''}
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
      ${sts.tersedia ? `<div class="dp-sts ${sts.perHari < 0 ? 'neg' : ''}">
        <span>${esc(tr('Aman belanja hari ini'))}</span>
        <b>${esc(formatNominal(Math.max(0, sts.perHari), mu, s))}${sts.perHari < 0 ? ` (${esc(tr('Defisit'))})` : ''} · ${esc(tr('{n} hr tersisa', { n: sts.sisaHari }))}</b>
      </div>` : ''}
      <div class="dp-hero-stats">
        <div class="dp-hero-stat"><span>${esc(tr('Pemasukan'))}</span><b>+${esc(formatNominal(ring.masuk, mu, s))}</b></div>
        <div class="dp-hero-stat"><span>${esc(tr('Pengeluaran'))}</span><b>−${esc(formatNominal(ring.keluar, mu, s))}</b></div>
        ${ring.savingsRate !== null ? `<div class="dp-hero-stat"><span>${esc(tr('Rasio Tabung'))}</span><b>${ring.savingsRate}%</b></div>` : ''}
      </div>
    </section>

    <form class="dp-quick" data-dp-form="cepat">
      <div class="dp-quick-row">
        <input type="text" class="dp-quick-input" id="dp-quick-input" data-dp-cepat
          value="${esc(teksCepat)}" placeholder="${esc(tr('Catat cepat: kopi 25rb, gaji +5jt…'))}" autocomplete="off">
        <select class="dp-quick-select" data-dp-akun-cepat aria-label="${esc(tr('Kantong'))}">
          ${data.akun.map(a => `<option value="${esc(a.id)}" ${a.id === akunCepatId ? 'selected' : ''}>${esc(a.nama)}</option>`).join('')}
        </select>
        <button type="button" class="dp-icon-btn" data-dp-scan-btn aria-label="${esc(tr('Pindai struk OCR'))}" title="${esc(tr('Pindai struk OCR'))}">${ico('i-camera')}</button>
        <button type="submit" class="dp-btn primary">${ico('i-plus')} ${esc(tr('Catat'))}</button>
      </div>
      <div class="dp-quick-preview" id="dp-quick-preview">${renderPreviewCepat(data)}</div>
      ${chipFav.length ? `<div class="dp-fav-row">${chipFav.map((c, i) => `<button type="button" class="dp-fav-chip" data-dp-fav-idx="${i}">
        ${c.tipe === 'masuk' ? '+' : '−'} ${esc(c.judul)} · ${esc(formatNominal(c.nominal, mu, s, { ringkas: true }))}
      </button>`).join('')}</div>` : ''}
      ${statusOcr ? `<div class="dp-ocr-status">${ico('i-sparkle', 'ico-sm')} ${esc(statusOcr)}</div>` : ''}
      <input type="file" accept="image/*" class="dp-hidden-file" id="dp-file-ocr">
      <input type="file" accept=".csv,text/csv" class="dp-hidden-file" id="dp-file-csv">
      <input type="file" accept=".json,application/json" class="dp-hidden-file" id="dp-file-json">
      <input type="file" accept="image/*" class="dp-hidden-file" id="dp-file-struk">
    </form>

    <nav class="dp-tabs" role="tablist" aria-label="${esc(tr('Navigasi Dompet'))}">
      <button type="button" role="tab" aria-selected="${tabAktif === 'ringkasan'}" class="dp-tab ${tabAktif === 'ringkasan' ? 'on' : ''}" data-dp-tab="ringkasan">${esc(tr('Ringkasan'))}</button>
      <button type="button" role="tab" aria-selected="${tabAktif === 'transaksi'}" class="dp-tab ${tabAktif === 'transaksi' ? 'on' : ''}" data-dp-tab="transaksi">${esc(tr('Transaksi'))}</button>
      <button type="button" role="tab" aria-selected="${tabAktif === 'langganan'}" class="dp-tab ${tabAktif === 'langganan' ? 'on' : ''}" data-dp-tab="langganan">${esc(tr('Langganan'))}${jmlMendesak ? `<span class="dp-tab-dot">${jmlMendesak}</span>` : ''}</button>
      <button type="button" role="tab" aria-selected="${tabAktif === 'target'}" class="dp-tab ${tabAktif === 'target' ? 'on' : ''}" data-dp-tab="target">${esc(tr('Target'))}</button>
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
  if (modal) { modal = null; pendingStrukDataUrl = ''; pesanErrorKunci = ''; segarkan(); return true; }
  return false;
}

export function ambilKonteksDompet() {
  if (apakahDompetTerkunci()) {
    return { modul: 'dompet', namaModul: 'Dompet', terkunci: true };
  }
  const d = muatDompet();
  const per = rentangPeriode(bulanAktif, d?.hariGajian || 1);
  const ring = d ? hitungRingkasanBulan(d, bulanAktif) : null;
  const sts = d && ring ? hitungSafeToSpend(d, ring, per, tanggalHariIniISO()) : null;
  return {
    modul: 'dompet',
    namaModul: 'Dompet',
    terkunci: false,
    tab: tabAktif,
    modal: modal?.jenis || '',
    state: {
      periode: bulanAktif,
      mataUang: d?.mataUang || 'IDR',
      transaksi: ring?.jumlah || 0,
      ...(filterAkun !== 'semua' ? { filterAkun } : {}),
      ...(filterTag !== 'semua' ? { filterTag } : {}),
      ...(sts?.tersedia && !d?.sembunyiNominal ? { safeToSpend: sts.perHari } : {}),
    },
    chips: [
      { id: 'dp-sts', label: 'Safe-to-spend hari ini', prompt: 'Berapa saldo dan safe-to-spend Dompet hari ini?' },
      { id: 'dp-ringkas', label: 'Ringkas pengeluaran', prompt: 'Ringkas pengeluaran terbesarku di Dompet' },
      { id: 'dp-sub', label: 'Cek langganan', prompt: 'Langganan apa yang segera jatuh tempo di Dompet?' },
      { id: 'dp-catat', label: 'Catat cepat', prompt: 'Catat ', kirimLangsung: false },
    ],
  };
}

async function prosesOcrStruk(file) {
  if (!file) return;
  statusOcr = tr('Memindai struk secara lokal…');
  segarkan();
  try {
    const { kenali } = await import('../notes/ocr/mesin.js?v=20261216024527');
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
      if (!hasil) { toast(tr('Nominal tidak terbaca dari struk. Coba foto yang lebih terang.')); segarkan(); return; }
      try { pendingStrukDataUrl = await kompresFotoStruk(file); } catch { pendingStrukDataUrl = ''; }
      modal = { jenis: 'tx', data: { ...hasil, akunId: akunCepatId } };
      segarkan();
      toast(tr('Struk berhasil dibaca — silakan periksa sebelum menyimpan.'));
    } finally { URL.revokeObjectURL(url); }
  } catch {
    statusOcr = ''; segarkan();
    toast(tr('Gagal memindai struk di perangkat ini.'));
  }
}

export function pasangEventDompet() {
  if (dipasang) return;
  dipasang = true;
  // Gunakan hasil filter yang sudah tampil; jangan gandakan daftar besar
  // pada setiap ketukan di kolom pencarian atau saat panel tertutup.
  document.addEventListener('toggle', e => {
    const panel = e.target;
    if (!panel.matches?.('#dp-root .dp-pintasan')) return;
    const isi = panel.querySelector('[data-dp-pemilih]');
    isi.replaceChildren();
    if (!panel.open || apakahDompetTerkunci()) return;
    const data = muatDompet();
    const peta = new Map(data.transaksi.map(x => [x.id,x]));
    const daftar = [...panel.closest('.dp-card').querySelectorAll('[data-dp-tx-id]')]
      .map(row => peta.get(row.dataset.dpTxId)).filter(Boolean);
    isi.innerHTML = opsiPintasan(data,daftar);
  }, true);
  onBeforeLeave(from => {
    if (from === 'dompet') { dariPintasan = false; detailPintasan = ''; }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && apakahDompetTerenkripsi() && !apakahDompetTerkunci()) {
      const d = muatDompet();
      if (d?.autoLockMenit > 0 && kunciUlangDompet()) segarkan();
    }
  });

  document.addEventListener('input', e => {
    const root = e.target?.closest?.('#dp-root');
    if (!root) return;
    pemicuAutoLock();
    if (e.target.matches('[data-dp-cepat]')) {
      teksCepat = e.target.value;
      const pv = document.getElementById('dp-quick-preview');
      const d = muatDompet();
      if (pv && d) pv.innerHTML = renderPreviewCepat(d);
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
    pemicuAutoLock();
    const d = muatDompet();
    if (e.target.matches('[data-dp-pintasan]') && d) {
      const pilih = e.target;
      const v = pilih.value;
      const pintasan = v.startsWith('tx:') ? {id:v.slice(3)} : v ? {tab:v} : null;
      pilih.disabled = true;
      try {
        await simpanDompet({...d,pintasan}, true);
        toast(tr('Pintasan diperbarui'));
      } catch {
        pilih.value = d.pintasan?.id ? `tx:${d.pintasan.id}` : d.pintasan?.tab || '';
        toast(tr('Pengaturan gagal disimpan'));
      } finally { pilih.disabled = false; }
      return;
    }
    if (e.target.matches('[data-dp-mu]') && d) { d.mataUang = e.target.value; await simpanDompet(d); segarkan(); return; }
    if (e.target.matches('[data-dp-akun-cepat]')) { akunCepatId = e.target.value; return; }
    if (e.target.matches('[data-dp-hari-gajian]') && d) {
      d.hariGajian = Math.min(28, Math.max(1, Number(e.target.value) || 1));
      await simpanDompet(d);
      bulanAktif = kunciPeriodeDariTanggal(tanggalHariIniISO(), d.hariGajian);
      segarkan();
      toast(tr('Siklus gajian diperbarui.'));
      return;
    }
    if (e.target.matches('[data-dp-autolock]') && d) {
      d.autoLockMenit = Number(e.target.value) || 0;
      await simpanDompet(d);
      pemicuAutoLock();
      toast(tr('Pengaturan kunci otomatis disimpan.'));
      return;
    }
    if (e.target.matches('[data-dp-filter-tipe]')) { filterTipe = e.target.value; segarkan(); return; }
    if (e.target.matches('[data-dp-filter-kat]')) { filterKat = e.target.value; segarkan(); return; }
    if (e.target.matches('[data-dp-filter-akun]')) { filterAkun = e.target.value; segarkan(); return; }
    if (e.target.matches('[data-dp-filter-tag]')) { filterTag = e.target.value; segarkan(); return; }
    if (e.target.id === 'dp-file-ocr') {
      const f = e.target.files?.[0]; e.target.value = '';
      if (f) await prosesOcrStruk(f);
      return;
    }
    if (e.target.id === 'dp-file-csv') {
      const f = e.target.files?.[0]; e.target.value = '';
      if (!f) return;
      const teks = await f.text();
      const wiz = bangunPratinjauImporCsv(teks, null, d.transaksi, tanggalHariIniISO(), deteksiKategori, cariTransaksiDuplikat);
      if (!wiz.kandidat.length) { toast(tr('Tidak ada transaksi valid di berkas CSV.')); return; }
      modal = { jenis: 'csv-wizard', kandidat: wiz.kandidat };
      segarkan();
      return;
    }
    if (e.target.id === 'dp-file-struk') {
      const f = e.target.files?.[0]; e.target.value = '';
      if (!f) return;
      try {
        pendingStrukDataUrl = await kompresFotoStruk(f);
        segarkan();
        toast(tr('Foto struk dikompresi & siap dilampirkan.'));
      } catch { toast(tr('Gagal membaca foto struk.')); }
      return;
    }
    if (e.target.matches('[data-dp-csv-pick]') && modal?.jenis === 'csv-wizard') {
      const idx = Number(e.target.dataset.dpCsvPick);
      if (modal.kandidat[idx]) { modal.kandidat[idx].pilih = e.target.checked; segarkan(); }
      return;
    }
    if (e.target.matches('[data-dp-toggle-widget]')) {
      setWidgetBerandaDompet(e.target.checked);
      toast(e.target.checked ? tr('Kartu Dompet ditampilkan di Beranda.') : tr('Kartu Dompet disembunyikan dari Beranda.'));
      return;
    }
    if (e.target.id === 'dp-file-json') {
      const f = e.target.files?.[0]; e.target.value = '';
      if (!f) return;
      const teks = await f.text();
      if (await cekApakahCadanganTerenkripsi(teks)) {
        pendingImporJsonTeks = teks;
        pesanErrorKunci = '';
        modal = { jenis: 'impor-enc' };
        segarkan();
        return;
      }
      try {
        await pulihkanCadanganJsonAtauTerenkripsi(teks);
        segarkan();
        toast(tr('Cadangan Dompet berhasil dipulihkan.'));
      } catch { toast(tr('Berkas JSON tidak valid.')); }
    }
  });

  document.addEventListener('click', async e => {
    const root = e.target?.closest?.('#dp-root');
    if (!root) return;
    pemicuAutoLock();
    const t = e.target;

    if (t.matches('[data-dp-tutup-modal]') || t.closest('[data-dp-tutup-btn]')) {
      modal = null; pesanErrorKunci = ''; pendingImporJsonTeks = ''; pendingStrukDataUrl = ''; segarkan(); return;
    }
    if (t.closest('[data-dp-daftar-pintasan]')) {
      const data = muatDompet();
      const tx = data?.transaksi.find(x => x.id === detailPintasan);
      detailPintasan = '';
      if (tx) bulanAktif = kunciPeriodeDariTanggal(tx.tanggal,data.hariGajian);
      filterCari = '';
      filterTipe = filterKat = filterAkun = filterTag = 'semua';
      tabAktif = 'transaksi';
      segarkan();
      return;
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
    if (t.closest('[data-dp-kunci-sekarang]')) { kunciUlangDompet(); pesanErrorKunci = ''; segarkan(); toast(tr('Dompet dikunci.')); return; }
    if (t.closest('[data-dp-scan-btn]')) { document.getElementById('dp-file-ocr')?.click(); return; }
    if (t.closest('[data-dp-pilih-struk]')) { document.getElementById('dp-file-struk')?.click(); return; }
    const lihatStruk = t.closest('[data-dp-lihat-struk]');
    if (lihatStruk) {
      const txId = lihatStruk.dataset.dpLihatStruk;
      const dataUrl = await muatStrukTx(txId, ambilFrasaAktifUntukStruk()) || pendingStrukDataUrl;
      modal = { jenis: 'struk-view', dataUrl };
      segarkan(); return;
    }
    if (t.closest('[data-dp-salin-ringkasan]') || t.closest('[data-dp-simpan-catatan]')) {
      const d = muatDompet();
      const per = rentangPeriode(bulanAktif, d.hariGajian);
      const ring = hitungRingkasanBulan(d, bulanAktif);
      const sts = hitungSafeToSpend(d, ring, per, tanggalHariIniISO());
      const md = bangunRingkasanMarkdown(d, ring, per, sts, n => formatNominal(n, d.mataUang, d.sembunyiNominal));
      if (t.closest('[data-dp-simpan-catatan]')) {
        const note = makeNote(`Ringkasan Dompet ${bulanAktif}`);
        note.blocks = md.split('\n').filter(Boolean).map(b => makeBlock(b.startsWith('#') ? 'h2' : 'p', b.replace(/^#+\s*/, '')));
        state.notes.unshift(note);
        save();
        toast(tr('Ringkasan Dompet disimpan ke Catatan Hara.'));
      } else {
        try { await navigator.clipboard.writeText(md); toast(tr('Ringkasan bulanan disalin ke papan klip.')); }
        catch { toast(tr('Tidak dapat mengakses papan klip di peramban ini.')); }
      }
      return;
    }
    if (t.closest('[data-dp-impor-csv-btn]')) { document.getElementById('dp-file-csv')?.click(); return; }
    if (t.closest('[data-dp-impor-json-btn]')) { document.getElementById('dp-file-json')?.click(); return; }

    const favBtn = t.closest('[data-dp-fav-idx]');
    if (favBtn) {
      const d = muatDompet();
      const fav = ambilChipFavorit(d.transaksi, 6)[Number(favBtn.dataset.dpFavIdx)];
      if (fav) {
        const res = await tambahTransaksi({ ...fav, tanggal: tanggalHariIniISO(), akunId: fav.akunId || akunCepatId });
        if (res) {
          bulanAktif = kunciPeriodeDariTanggal(res.tanggal, d.hariGajian);
          segarkan();
          toastDenganUndo(tr('Tercatat: {judul}', { judul: res.judul }));
        }
      }
      return;
    }

    if (t.closest('[data-dp-ekspor-csv]')) {
      await simpanBerkasPerangkat(`hara-dompet-${tanggalHariIniISO()}.csv`, eksporTransaksiCsv(muatDompet()), 'text/csv;charset=utf-8');
      toast(tr('CSV Dompet diekspor.')); return;
    }
    if (t.closest('[data-dp-ekspor-json]')) {
      await simpanBerkasPerangkat(`hara-dompet-${tanggalHariIniISO()}.json`, JSON.stringify(muatDompet(), null, 2), 'application/json');
      toast(tr('Cadangan JSON Dompet diekspor.')); return;
    }
    if (t.closest('[data-dp-undo]')) {
      if (await urungkanAksiDompet()) { segarkan(); toast(tr('Aksi diurungkan.')); } return;
    }
    if (t.closest('[data-dp-redo]')) {
      if (await ulangiAksiDompet()) { segarkan(); toast(tr('Aksi diulangi.')); } return;
    }
    if (t.closest('[data-dp-buka-tx]')) { modal = { jenis: 'tx' }; segarkan(); return; }
    if (t.closest('[data-dp-buka-transfer]')) {
      const d = muatDompet();
      modal = { jenis: 'tx', data: { tipe: 'transfer', nominal: '', judul: tr('Transfer'), tanggal: tanggalHariIniISO(), akunId: d.akun[0]?.id || '', akunTujuanId: d.akun[1]?.id || d.akun[0]?.id || '' } };
      segarkan(); return;
    }
    if (t.closest('[data-dp-buka-akun]')) { modal = { jenis: 'akun' }; segarkan(); return; }
    const editAkun = t.closest('[data-dp-edit-akun]');
    if (editAkun) {
      const a = muatDompet().akun.find(x => x.id === editAkun.dataset.dpEditAkun);
      if (a) { modal = { jenis: 'akun', id: a.id, data: { ...a } }; segarkan(); }
      return;
    }
    const delAkun = t.closest('[data-dp-del-akun]');
    if (delAkun) {
      if (await hapusAkun(delAkun.dataset.dpDelAkun)) { modal = null; segarkan(); toastDenganUndo(tr('Kantong dihapus.')); }
      return;
    }
    if (t.closest('[data-dp-buka-sub]')) { modal = { jenis: 'sub' }; segarkan(); return; }
    if (t.closest('[data-dp-buka-anggaran]')) { modal = { jenis: 'anggaran' }; segarkan(); return; }
    if (t.closest('[data-dp-buka-kat]')) { modal = { jenis: 'kat' }; segarkan(); return; }
    if (t.closest('[data-dp-buka-goal]')) { modal = { jenis: 'goal' }; segarkan(); return; }
    if (t.closest('[data-dp-buka-up]')) { modal = { jenis: 'up' }; segarkan(); return; }
    const trenBtn = t.closest('[data-dp-tren-bln]');
    if (trenBtn) { trenBulan = Number(trenBtn.dataset.dpTrenBln) === 12 ? 12 : 6; segarkan(); return; }
    const delKat = t.closest('[data-dp-del-kat]');
    if (delKat) { await hapusKategoriKustom(delKat.dataset.dpDelKat); segarkan(); toastDenganUndo(tr('Kategori dihapus.')); return; }
    const setorGoal = t.closest('[data-dp-setor-goal]');
    if (setorGoal) { modal = { jenis: 'setor-goal', id: setorGoal.dataset.dpSetorGoal }; segarkan(); return; }
    const editGoal = t.closest('[data-dp-edit-goal]');
    if (editGoal) {
      const g = muatDompet().targetTabungan.find(x => x.id === editGoal.dataset.dpEditGoal);
      if (g) { modal = { jenis: 'goal', id: g.id, data: { ...g } }; segarkan(); }
      return;
    }
    const delGoal = t.closest('[data-dp-del-goal]');
    if (delGoal) { await hapusTargetTabungan(delGoal.dataset.dpDelGoal); segarkan(); toastDenganUndo(tr('Target dihapus.')); return; }
    const bayarUp = t.closest('[data-dp-bayar-up]');
    if (bayarUp) { modal = { jenis: 'bayar-up', id: bayarUp.dataset.dpBayarUp }; segarkan(); return; }
    const editUp = t.closest('[data-dp-edit-up]');
    if (editUp) {
      const u = muatDompet().utangPiutang.find(x => x.id === editUp.dataset.dpEditUp);
      if (u) { modal = { jenis: 'up', id: u.id, data: { ...u } }; segarkan(); }
      return;
    }
    const delUp = t.closest('[data-dp-del-up]');
    if (delUp) { await hapusUtangPiutang(delUp.dataset.dpDelUp); segarkan(); toastDenganUndo(tr('Catatan dihapus.')); return; }
    if (t.closest('[data-dp-buka-kunci-baru]')) { pesanErrorKunci = ''; modal = { jenis: 'kunci-baru' }; segarkan(); return; }
    if (t.closest('[data-dp-buka-ganti-kunci]')) { pesanErrorKunci = ''; modal = { jenis: 'ganti-kunci' }; segarkan(); return; }
    if (t.closest('[data-dp-buka-ekspor-enc]')) { pesanErrorKunci = ''; modal = { jenis: 'ekspor-enc' }; segarkan(); return; }
    if (t.closest('[data-dp-buka-nonaktif]')) { pesanErrorKunci = ''; modal = { jenis: 'nonaktif' }; segarkan(); return; }

    const tipeBtn = t.closest('[data-dp-modal-tipe]');
    if (tipeBtn && modal?.jenis === 'tx') {
      const form = tipeBtn.closest('form');
      const baru = tipeBtn.dataset.dpModalTipe;
      const d = muatDompet();
      modal.dupWarn = false;
      modal.data = {
        tipe: baru,
        nominal: form?.nominal?.value || '',
        judul: form?.judul?.value || (baru === 'transfer' ? tr('Transfer') : ''),
        tanggal: form?.tanggal?.value || tanggalHariIniISO(),
        akunId: form?.akunId?.value || d.akun[0]?.id || '',
        akunTujuanId: form?.akunTujuanId?.value || d.akun[1]?.id || '',
        catatan: form?.catatan?.value || '',
        tags: normalisasiTags(form?.tags?.value || ''),
        kategori: baru === 'masuk' ? 'gaji' : 'makanan',
      };
      segarkan(); return;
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
      toastDenganUndo(tr('Transaksi dihapus.'));
      return;
    }
    const bayarSub = t.closest('[data-dp-bayar-sub]');
    if (bayarSub) {
      const res = await bayarLangganan(bayarSub.dataset.dpBayarSub);
      if (res) { segarkan(); toastDenganUndo(tr('Pembayaran "{nama}" dicatat & jatuh tempo dimajukan.', { nama: res.langganan.nama })); }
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
    if (delSub) { await hapusLangganan(delSub.dataset.dpDelSub); segarkan(); toastDenganUndo(tr('Langganan dihapus.')); return; }
    if (t.closest('[data-dp-sinkron-kal]')) {
      const jml = await sinkronLanggananKeKalender();
      toast(tr('{n} langganan disinkronkan ke Kalender Hara.', { n: jml })); return;
    }
    if (t.closest('[data-dp-buka-kal]')) { go('task'); }
  });

  document.addEventListener('submit', async e => {
    const form = e.target;
    if (!form?.matches?.('[data-dp-form]')) return;
    e.preventDefault();
    const jenis = form.dataset.dpForm;

    if (jenis === 'buka-kunci') {
      try { pesanErrorKunci = ''; await bukaKunciDompet(form.frasa.value); segarkan(); }
      catch { pesanErrorKunci = tr('Frasa sandi salah atau data rusak.'); segarkan(); }
      return;
    }
    if (jenis === 'kunci-baru' || jenis === 'ganti-kunci' || jenis === 'ekspor-enc') {
      const f1 = form.frasa.value, f2 = form.konfirmasi.value;
      if (f1 !== f2) { pesanErrorKunci = tr('Konfirmasi frasa sandi tidak cocok.'); segarkan(); return; }
      try {
        pesanErrorKunci = '';
        if (jenis === 'kunci-baru') {
          await aktifkanKunciDompet(f1); modal = null; segarkan();
          toast(tr('Dompet sekarang terenkripsi AES-GCM 256-bit.'));
        } else if (jenis === 'ganti-kunci') {
          await gantiFrasaKunciDompet(form.frasaLama.value, f1); modal = null; segarkan();
          toast(tr('Frasa sandi Dompet berhasil diperbarui.'));
        } else {
          const pkg = await eksporCadanganTerenkripsi(f1);
          await simpanBerkasPerangkat(`hara-dompet-${tanggalHariIniISO()}.hara.json`, pkg, 'application/json');
          modal = null; segarkan();
          toast(tr('Cadangan JSON terenkripsi diekspor.'));
        }
      } catch (err) {
        pesanErrorKunci = err?.message || tr('Operasi keamanan gagal.'); segarkan();
      }
      return;
    }
    if (jenis === 'impor-enc') {
      try {
        pesanErrorKunci = '';
        await pulihkanCadanganJsonAtauTerenkripsi(pendingImporJsonTeks, form.frasa.value);
        pendingImporJsonTeks = ''; modal = null; segarkan();
        toast(tr('Cadangan terenkripsi berhasil dipulihkan.'));
      } catch {
        pesanErrorKunci = tr('Frasa sandi salah atau data rusak.'); segarkan();
      }
      return;
    }
    if (jenis === 'nonaktif') {
      try { pesanErrorKunci = ''; await nonaktifkanKunciDompet(form.frasa.value); modal = null; segarkan(); toast(tr('Kunci sandi Dompet dinonaktifkan.')); }
      catch { pesanErrorKunci = tr('Frasa sandi salah.'); segarkan(); }
      return;
    }
    if (jenis === 'cepat') {
      const parsed = uraiInputCepat(teksCepat);
      if (!parsed) { toast(tr('Masukkan judul dan nominal, mis. "kopi 25rb".')); return; }
      const d = muatDompet();
      if (parsed.langganan) {
        teksCepat = '';
        await tambahLangganan({ nama: parsed.judul, nominal: parsed.nominal, siklus: parsed.siklus, kategori: parsed.kategori, jatuhTempo: parsed.tanggal });
        tabAktif = 'langganan'; segarkan();
        toastDenganUndo(tr('Langganan "{nama}" ditambahkan.', { nama: parsed.judul }));
      } else {
        const dup = cariTransaksiDuplikat(d.transaksi, parsed);
        if (dup) {
          modal = { jenis: 'tx', dupWarn: true, data: { ...parsed, akunId: akunCepatId } };
          segarkan();
          return;
        }
        teksCepat = '';
        await tambahTransaksi({ ...parsed, akunId: akunCepatId });
        bulanAktif = kunciPeriodeDariTanggal(parsed.tanggal, d.hariGajian);
        segarkan();
        toastDenganUndo(tr('Tercatat: {judul}', { judul: parsed.judul }));
      }
      return;
    }
    if (jenis === 'tx') {
      const d = muatDompet();
      const tipe = modal?.data?.tipe || 'keluar';
      const rawNom = Number(form.nominal.value);
      const muAsal = String(form.mataUangAsal?.value || d.mataUang).toUpperCase();
      const berbedaMu = muAsal !== d.mataUang;
      const nomDasar = berbedaMu ? konversiKeDasar(rawNom, muAsal, d.mataUang, d.kursManual) : rawNom;
      const payload = {
        tipe,
        nominal: nomDasar,
        mataUangAsal: berbedaMu ? muAsal : '',
        nominalAsal: berbedaMu ? rawNom : 0,
        judul: form.judul.value,
        kategori: tipe === 'transfer' ? 'transfer' : form.kategori?.value,
        akunId: form.akunId?.value || d.akun[0]?.id,
        akunTujuanId: tipe === 'transfer' ? form.akunTujuanId?.value : '',
        tanggal: form.tanggal.value,
        tags: normalisasiTags(form.tags?.value || ''),
        catatan: form.catatan.value,
        itemStruk: modal?.data?.itemStruk || [],
        adaStruk: !!(modal?.data?.adaStruk || pendingStrukDataUrl),
      };
      if (tipe === 'transfer' && payload.akunId === payload.akunTujuanId) {
        toast(tr('Pilih kantong asal dan tujuan yang berbeda.')); return;
      }
      if (!modal?.dupWarn && !modal?.id && tipe !== 'transfer' && cariTransaksiDuplikat(d.transaksi, payload)) {
        modal = { ...modal, dupWarn: true, data: payload };
        segarkan(); return;
      }
      const resTx = modal?.id ? await ubahTransaksi(modal.id, payload) : await tambahTransaksi(payload);
      if (resTx && pendingStrukDataUrl) {
        await simpanStrukTx(resTx.id, pendingStrukDataUrl, ambilFrasaAktifUntukStruk());
      }
      pendingStrukDataUrl = '';
      bulanAktif = kunciPeriodeDariTanggal(payload.tanggal, d.hariGajian);
      modal = null; segarkan();
      toastDenganUndo(tr('Transaksi disimpan.'));
      return;
    }
    if (jenis === 'csv-wizard' && modal?.jenis === 'csv-wizard') {
      const d = muatDompet();
      const terpilih = modal.kandidat.filter(x => x.pilih).map(x => x.tx);
      if (!terpilih.length) { toast(tr('Pilih minimal 1 baris untuk diimpor.')); return; }
      const cariAkunId = raw => {
        const s = String(raw || '').trim().toLowerCase();
        if (!s) return d.akun[0]?.id || 'akun-tunai';
        const hit = d.akun.find(a => a.id.toLowerCase() === s || a.nama.toLowerCase() === s);
        return hit ? hit.id : (d.akun[0]?.id || 'akun-tunai');
      };
      let jml = 0;
      for (const tx of terpilih) {
        const r = await tambahTransaksi({
          ...tx,
          akunId: cariAkunId(tx.akunId),
          akunTujuanId: tx.tipe === 'transfer' ? cariAkunId(tx.akunTujuanId) : '',
        });
        if (r) jml++;
      }
      modal = null; segarkan();
      toastDenganUndo(tr('{n} transaksi berhasil diimpor.', { n: jml }));
      return;
    }
    if (jenis === 'kurs') {
      const d = muatDompet();
      const baru = { IDR: 1 };
      for (const m of MATA_UANG_LIST) {
        if (m.kode === 'IDR') continue;
        const v = Number(form[`kurs_${m.kode}`]?.value);
        if (Number.isFinite(v) && v > 0) baru[m.kode] = v;
      }
      d.kursManual = normalisasiKursManual(baru);
      await simpanDompet(d);
      segarkan();
      toast(tr('Kurs offline diperbarui.'));
      return;
    }
    if (jenis === 'akun') {
      const payload = { nama: form.nama.value, jenis: form.jenis.value, warna: form.warna.value, saldoAwal: Number(form.saldoAwal.value) || 0 };
      if (modal?.id) await ubahAkun(modal.id, payload);
      else await tambahAkun(payload);
      modal = null; segarkan();
      toast(tr('Kantong disimpan.'));
      return;
    }
    if (jenis === 'sub') {
      const payload = {
        nama: form.nama.value,
        nominal: Number(form.nominal.value),
        siklus: form.siklus.value,
        kategori: form.kategori.value,
        jatuhTempo: form.jatuhTempo.value,
        sifat: form.sifat?.value === 'opsional' ? 'opsional' : 'wajib',
        ujiCobaAkhir: form.ujiCobaAkhir?.value || '',
      };
      if (modal?.id) await ubahLangganan(modal.id, payload);
      else await tambahLangganan(payload);
      modal = null; segarkan();
      toastDenganUndo(tr('Langganan disimpan.'));
      return;
    }
    if (jenis === 'kat') {
      await tambahKategoriKustom({ label: form.label.value, tipe: form.tipe.value, warna: form.warna.value, ikon: form.ikon.value });
      modal = null; segarkan();
      toastDenganUndo(tr('Kategori kustom ditambahkan.'));
      return;
    }
    if (jenis === 'goal') {
      const payload = {
        nama: form.nama.value,
        target: Number(form.target.value),
        terkumpul: Number(form.terkumpul.value) || 0,
        tenggat: form.tenggat.value || '',
        akunId: form.akunId.value || '',
        warna: form.warna.value,
      };
      if (modal?.id) await ubahTargetTabungan(modal.id, payload);
      else await tambahTargetTabungan(payload);
      modal = null; segarkan();
      toastDenganUndo(tr('Target tabungan disimpan.'));
      return;
    }
    if (jenis === 'setor-goal') {
      const g = await setorTargetTabungan(modal.id, Number(form.nominal.value), form.dariAkunId?.value || '');
      modal = null; segarkan();
      if (g) toastDenganUndo(tr('Setoran ke "{nama}" tercatat.', { nama: g.nama }));
      return;
    }
    if (jenis === 'up') {
      const payload = {
        jenis: form.jenis.value,
        nama: form.nama.value,
        pihak: form.pihak.value,
        jatuhTempo: form.jatuhTempo.value,
        nominalTotal: Number(form.nominalTotal.value),
        sudahBayar: Number(form.sudahBayar.value) || 0,
        cicilanPerBulan: Number(form.cicilanPerBulan.value) || 0,
        catatan: form.catatan.value,
      };
      if (modal?.id) await ubahUtangPiutang(modal.id, payload);
      else await tambahUtangPiutang(payload);
      modal = null; segarkan();
      toastDenganUndo(tr('Utang / piutang disimpan.'));
      return;
    }
    if (jenis === 'bayar-up') {
      const res = await bayarUtangPiutang(modal.id, Number(form.nominal.value), form.akunId?.value || '');
      modal = null; segarkan();
      if (res) toastDenganUndo(tr('Pembayaran "{nama}" dicatat.', { nama: res.item.nama }));
      return;
    }
    if (jenis === 'anggaran') {
      const d = muatDompet();
      d.anggaranTotal = Math.max(0, Number(form.total.value) || 0);
      d.anggaranKategori = {};
      for (const k of daftarKategoriAktif('keluar', d.kategoriKustom)) {
        const v = Number(form[`kat_${k.id}`]?.value) || 0;
        if (v > 0) d.anggaranKategori[k.id] = v;
      }
      await simpanDompet(d);
      modal = null; segarkan();
      toast(tr('Anggaran bulanan diperbarui.'));
    }
  });
}
