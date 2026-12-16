import { esc } from '../core/dom.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { muatDompet, apakahDompetTerkunci, widgetDompetBerandaAktif } from '../dompet/simpan.js?v=20261216024527';
import { tanggalHariIniISO, kunciPeriodeDariTanggal, hitungRingkasanBulan, daftarLanggananMendatang, formatNominal } from '../dompet/logika.js?v=20261216024527';

// Jangan membangun markup tersembunyi berisi nominal, rasio atau judul pribadi.
export function rincianDompet(hari = tanggalHariIniISO()) {
  if (!widgetDompetBerandaAktif() || apakahDompetTerkunci()) return '';
  const d = muatDompet();
  if (!d || d.sembunyiNominal) return '';
  const r = hitungRingkasanBulan(d, kunciPeriodeDariTanggal(hari, d.hariGajian));
  const uang = n => esc(formatNominal(n,d.mataUang));
  const maks = Math.max(1,r.masuk,r.keluar);
  const grafik = (label, nilai, kelas, rasio) => `<div class="bn-metrik ${kelas}">
    <div class="bn-pasang"><span>${esc(label)}</span><b>${nilai}</b></div>
    <div class="bn-rel" aria-hidden="true"><i style="width:${Math.min(100,100*rasio)}%"></i></div></div>`;
  const tx = d.transaksi.filter(x => x.tanggal >= r.periode.mulai && x.tanggal <= r.periode.akhir && x.tanggal <= hari)
    .sort((a,b) => b.tanggal.localeCompare(a.tanggal) || b.dibuat - a.dibuat).slice(0,3);
  const tagihan = daftarLanggananMendatang(d.langganan,hari,30).slice(0,3);
  const baris = (nama,tanggal,nominal,awal = '') => `<li class="bn-pasang"><span>${esc(nama)}<small>${esc(tanggal)}</small></span><b>${awal}${uang(nominal)}</b></li>`;
  const status = r.statusTotal === 'lebih' ? t('Terlampaui') : r.statusTotal === 'waspada' ? t('Hampir habis') : t('Aman');
  return `<small>${r.periode.mulai} — ${r.periode.akhir}</small>
    <div class="bn-pasang"><strong>${t('Saldo Bersih Bulan Ini')}</strong><b>${uang(r.saldo)}</b></div>
    ${grafik(t('Pemasukan'),uang(r.masuk),'masuk',r.masuk/maks)}
    ${grafik(t('Pengeluaran'),uang(r.keluar),'keluar',r.keluar/maks)}
    ${r.anggaranTotal ? grafik(`${t('Anggaran')} · ${status}`,`${Math.round(r.rasioTotal*100)}% / ${uang(r.anggaranTotal)}`,r.statusTotal,r.rasioTotal) : ''}
    ${tx.length ? `<h4>${t('Transaksi terbaru')}</h4><ul>${tx.map(x => baris(x.judul,x.tanggal,x.nominal,x.tipe === 'masuk' ? '+' : x.tipe === 'keluar' ? '−' : '↔ ')).join('')}</ul>` : ''}
    ${tagihan.length ? `<h4>${t('Tagihan hingga 30 hari ke depan')}</h4><ul>${tagihan.map(x => baris(x.nama,x.jatuhTempo,x.nominal)).join('')}</ul>` : ''}`;
}
