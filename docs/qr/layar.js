/* QR & Barcode Toolkit — Antarmuka Editorial 4 Tab (Scan, Buat, Riwayat, Kartu) + Jembatan Modul Hara.
   Semua teks dinamis di-escape dengan esc(), skema berbahaya diblokir, dan kunci AES-GCM dihormati penuh. */

import { esc } from '../core/dom.js?v=20261216024527';
import { t as tr } from '../core/i18n.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { simpanBerkasPerangkat } from '../core/unduh-berkas.js?v=20261216024527';
import { state, save } from '../core/store.js?v=20261216024527';
import { makeNote, makeBlock } from '../notes/note-model.js?v=20261216024527';
import { normalisasiAcara, timestampDariDinding } from '../notes/kalender-acara-murni.js?v=20261216024527';
import { apakahDompetTerkunci, tambahTransaksi } from '../dompet/simpan.js?v=20261216024527';
import {
  KATEGORI_QR, analisisHasilScan,
  bangunPayloadWifi, bangunPayloadVcard, bangunPayloadEvent,
  bangunPayloadEmail, bangunPayloadSms, bangunPayloadGeo, buatFileVcf,
} from './parser.js?v=20261216024527';
import { buatQrKustom, svgKePngDataUrl } from './qr-gen.js?v=20261216024527';
import { FORMAT_BARCODE, buatBarcodeSvg, buatLembarLabelBarcode } from './barcode-gen.js?v=20261216024527';
import {
  muatStateQr, ubahPrefQr, qrTerkunci, qrPunyaKunci,
  kunciBrankasQr, bukaBrankasQr, kunciLagiBrankasQr, hapusKunciBrankasQr,
  catatRiwayatQr, daftarRiwayatQr, togglePinRiwayatQr, hapusRiwayatQr, bersihkanRiwayatQr,
  simpanKartuQr, daftarKartuQr, hapusKartuQr,
  eksporRiwayatCsv, eksporRiwayatMarkdown, eksporJsonQr, imporJsonQr,
} from './simpan.js?v=20261216024527';
import { pindaiBerkasGambar, buatKontrolerKamera, bunyiDanGetarScan } from './scanner.js?v=20261216024527';

const ui = {
  tab: 'scan',
  hasil: null,           // hasil analisisHasilScan terakhir
  tampilSandi: false,
  ungkapId: new Set(),
  batchLog: [],          // sesi batch scan aktif
  statusKamera: { aktif: false, torchDidukung: false, torchAktif: false, facingMode: 'environment' },
  galatKamera: '',
  // State tab Buat
  modeBuat: 'qr',        // 'qr' | 'barcode'
  tipeQr: 'teks',        // 'teks' | 'wifi' | 'vcard' | 'event' | 'email' | 'tel' | 'sms' | 'geo'
  formQr: {
    teks: 'https://hara.app',
    ssid: '', sandi: '', enkripsi: 'WPA', tersembunyi: false,
    nama: '', org: '', jabatan: '', telp: '', email: '', url: '', alamat: '', catatan: '',
    judul: '', tanggalMulai: new Date().toISOString().slice(0, 10), jamMulai: '09:00', tanggalSelesai: '', jamSelesai: '10:00', lokasi: '', deskripsi: '',
    subjek: '', tubuh: '', pesan: '', lat: '', lng: '', labelGeo: '',
  },
  gayaQr: {
    warnaDepan: '#1C1B18',
    warnaGradasi: '',
    warnaLatar: '#ffffff',
    transparan: false,
    gaya: 'bulat',
    gayaMata: 'bulat',
    ecc: 'M',
    margin: 4,
    labelBawah: '',
    logoTeks: '',
    logoUrl: '',
  },
  formBc: {
    format: 'EAN_13',
    kode: '8992761136017',
    labelAtas: '',
    warnaDepan: '#1C1B18',
    warnaLatar: '#ffffff',
    tampilTeks: true,
  },
  antreanLabel: [],
  // State tab Riwayat
  kat: 'semua',
  cari: '',
  hanyaPin: false,
  // Modal layar penuh
  modalFull: null,       // { judul, raw, dataUrl, svg }
};

let kontrolerKamera = null;
let terpasang = false;

function salinTeks(teks, pesan = tr('Disalin ke papan klip')) {
  const s = String(teks ?? '');
  if (!s) return;
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(s).then(() => toast(pesan)).catch(() => fallbackSalin(s, pesan));
  } else {
    fallbackSalin(s, pesan);
  }
}
function fallbackSalin(s, pesan) {
  try {
    const ta = document.createElement('textarea');
    ta.value = s;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    toast(pesan);
  } catch {
    toast(tr('Tidak bisa menyalin otomatis.'));
  }
}

function simpanKeCatatanHara({ judul, blocks = [], tag = 'qr' }) {
  const note = makeNote({
    title: String(judul || 'Hasil Scan QR').slice(0, 120),
    blocks: blocks.length ? blocks : [makeBlock({ type: 'p', content: '' })],
    tags: tag ? [tag] : [],
  });
  state.notes.unshift(note);
  save();
  toast(tr('Disimpan ke Catatan Hara'));
  return note;
}

function payloadQrAktif() {
  const f = ui.formQr;
  switch (ui.tipeQr) {
    case 'wifi': return bangunPayloadWifi(f);
    case 'vcard': return bangunPayloadVcard(f);
    case 'event': return bangunPayloadEvent(f);
    case 'email': return bangunPayloadEmail({ alamat: f.email, subjek: f.subjek, tubuh: f.tubuh });
    case 'tel': return f.telp.trim() ? `tel:${f.telp.trim()}` : '';
    case 'sms': return bangunPayloadSms({ nomor: f.telp, pesan: f.pesan });
    case 'geo': return bangunPayloadGeo({ lat: f.lat, lng: f.lng, label: f.labelGeo });
    default: return String(f.teks || '').trim();
  }
}

function renderKartuHasil() {
  const h = ui.hasil;
  if (!h) {
    return `<div class="qr-empty">${esc(tr('Hasil scan akan tampil di sini beserta tindakan cerdas sesuai jenisnya (URL, Wi-Fi, QRIS, Event, Kontak, Barcode, dll.).'))}</div>`;
  }
  const d = h.data || {};
  const badgeCls = h.jenis === 'berbahaya' ? 'danger'
    : ((h.peringatan?.length || h.sensitif) ? 'warn' : '');

  const warns = (h.peringatan || []).map(p =>
    `<div class="qr-alert${h.jenis === 'berbahaya' ? ' danger' : ''}">${esc(p)}</div>`
  ).join('');

  let detail = '';
  const kv = baris => `<dl class="qr-kv">${baris.filter(([, v]) => v !== '' && v != null).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`;

  if (h.jenis === 'wifi') {
    const sandiTampil = d.sandi ? (ui.tampilSandi ? esc(d.sandi) : '••••••••') : `<em>(${esc(tr('tanpa sandi'))})</em>`;
    detail = kv([
      [tr('Jaringan'), esc(d.ssid)],
      [tr('Enkripsi'), esc(d.enkripsi)],
      [tr('Sandi'), `${sandiTampil} ${d.sandi ? `<button class="qr-btn" data-qr="toggle-sandi" style="padding:2px 7px;margin-left:6px;font-size:11px">${esc(ui.tampilSandi ? tr('Sembunyikan') : tr('Lihat'))}</button>` : ''}`],
      [tr('Tersembunyi'), d.tersembunyi ? tr('Ya') : tr('Tidak')],
    ]);
  } else if (h.jenis === 'qris') {
    detail = kv([
      [tr('Merchant'), esc(d.merchant)],
      [tr('Kota'), esc(d.kota || '-')],
      [tr('Nominal'), d.nominal != null ? `${esc(d.mataUang)} ${esc(d.nominal.toLocaleString('id-ID'))}` : esc(tr('Statis (isi di kasir)'))],
      ['NMID', esc(d.nmid || '-')],
      ['CRC16', d.crcValid ? `<span class="qr-badge">${esc(tr('Valid'))}</span>` : `<span class="qr-badge danger">${esc(tr('Tidak cocok'))}</span>`],
    ]);
  } else if (h.jenis === 'event') {
    detail = kv([
      [tr('Acara'), esc(d.judul)],
      [tr('Mulai'), esc([d.tanggalMulai, d.jamMulai].filter(Boolean).join(' '))],
      [tr('Selesai'), esc([d.tanggalSelesai, d.jamSelesai].filter(Boolean).join(' ') || '-')],
      [tr('Lokasi'), esc(d.lokasi || '-')],
      [tr('Catatan'), esc(d.deskripsi || '-')],
    ]);
  } else if (h.jenis === 'vcard') {
    detail = kv([
      [tr('Nama'), esc(d.nama || '-')],
      [tr('Instansi'), esc([d.org, d.jabatan].filter(Boolean).join(' · ') || '-')],
      [tr('Telepon'), esc((d.telp || []).join(', ') || '-')],
      ['Email', esc((d.email || []).join(', ') || '-')],
      [tr('Alamat'), esc(d.alamat || '-')],
    ]);
  } else if (h.jenis === 'url') {
    detail = kv([
      [tr('Domain'), `<strong>${esc(d.host || '-')}</strong>`],
      [tr('Keamanan'), d.diblokir ? `<span class="qr-badge danger">${esc(tr('Diblokir'))}</span>` : (d.aman ? `<span class="qr-badge">${esc(tr('Aman'))}</span>` : `<span class="qr-badge warn">${esc(tr('Waspada'))}</span>`)],
    ]);
  } else if (h.jenis === 'otpauth') {
    detail = kv([
      [tr('Layanan'), esc(d.issuer || '-')],
      [tr('Akun'), esc(d.akun || '-')],
      [tr('Mode'), esc(d.mode || 'TOTP')],
    ]);
  } else if (h.jenis === 'tel') {
    detail = kv([[tr('Nomor'), esc(d.nomor)]]);
  } else if (h.jenis === 'sms') {
    detail = kv([[tr('Nomor'), esc(d.nomor)], [tr('Pesan'), esc(d.pesan || '-')]]);
  } else if (h.jenis === 'email') {
    detail = kv([[tr('Alamat'), esc(d.alamat)], [tr('Subjek'), esc(d.subjek || '-')]]);
  } else if (h.jenis === 'geo') {
    detail = kv([[tr('Koordinat'), esc(`${d.lat}, ${d.lng}`)], [tr('Label'), esc(d.label || '-')]]);
  } else if (h.jenis === 'isbn' || h.jenis === 'barcode') {
    detail = kv([
      [tr('Format'), esc(h.format.replace(/_/g, '-'))],
      [tr('Kode'), `<code>${esc(h.raw)}</code>`],
      [tr('Check Digit'), d.checkValid === true ? `<span class="qr-badge">${esc(tr('Valid'))}</span>` : (d.checkValid === false ? `<span class="qr-badge danger">${esc(tr('Tidak cocok'))}</span>` : '-')],
    ]);
  }

  /* Daftar aksi cerdas sesuai jenis */
  const aksi = [];
  if (h.jenis === 'url' && !d.diblokir) {
    aksi.push(`<button class="qr-btn pri" data-qr="aksi-buka-url">${esc(tr('Buka Tautan'))}</button>`);
    aksi.push(`<button class="qr-btn" data-qr="aksi-bookmark">${esc(tr('Simpan ke Bookmark Catatan'))}</button>`);
  } else if (h.jenis === 'wifi') {
    if (d.sandi) aksi.push(`<button class="qr-btn pri" data-qr="aksi-salin-sandi">${esc(tr('Salin Sandi Wi-Fi'))}</button>`);
    aksi.push(`<button class="qr-btn" data-qr="aksi-salin-ssid">${esc(tr('Salin SSID'))}</button>`);
    aksi.push(`<button class="qr-btn" data-qr="aksi-kartu-hasil">${esc(tr('Jadikan Kartu Cepat'))}</button>`);
    aksi.push(`<button class="qr-btn" data-qr="aksi-catatan">${esc(tr('Simpan ke Catatan'))}</button>`);
  } else if (h.jenis === 'qris') {
    aksi.push(`<button class="qr-btn pri" data-qr="aksi-dompet">${esc(tr('Catat ke Dompet'))}</button>`);
    aksi.push(`<button class="qr-btn" data-qr="aksi-catatan">${esc(tr('Simpan ke Catatan'))}</button>`);
  } else if (h.jenis === 'event') {
    aksi.push(`<button class="qr-btn pri" data-qr="aksi-kalender">${esc(tr('Tambah ke Kalender'))}</button>`);
    aksi.push(`<button class="qr-btn" data-qr="aksi-catatan">${esc(tr('Simpan ke Catatan'))}</button>`);
  } else if (h.jenis === 'vcard') {
    aksi.push(`<button class="qr-btn pri" data-qr="aksi-vcf">${esc(tr('Unduh Kontak (.vcf)'))}</button>`);
    aksi.push(`<button class="qr-btn" data-qr="aksi-catatan">${esc(tr('Simpan ke Catatan'))}</button>`);
  } else if (h.jenis === 'tel') {
    aksi.push(`<button class="qr-btn pri" data-qr="aksi-tel">${esc(tr('Panggil'))}</button>`);
    aksi.push(`<button class="qr-btn" data-qr="aksi-catatan">${esc(tr('Simpan Nomor ke Catatan'))}</button>`);
  } else if (h.jenis === 'sms') {
    aksi.push(`<button class="qr-btn pri" data-qr="aksi-sms">${esc(tr('Kirim SMS'))}</button>`);
    aksi.push(`<button class="qr-btn" data-qr="aksi-catatan">${esc(tr('Simpan ke Catatan'))}</button>`);
  } else if (h.jenis === 'email') {
    aksi.push(`<button class="qr-btn pri" data-qr="aksi-email">${esc(tr('Buat Email'))}</button>`);
    aksi.push(`<button class="qr-btn" data-qr="aksi-catatan">${esc(tr('Simpan ke Catatan'))}</button>`);
  } else if (h.jenis === 'geo') {
    aksi.push(`<button class="qr-btn pri" data-qr="aksi-peta">${esc(tr('Buka di Peta'))}</button>`);
    aksi.push(`<button class="qr-btn" data-qr="aksi-catatan">${esc(tr('Simpan ke Catatan'))}</button>`);
  } else if (h.jenis === 'isbn') {
    aksi.push(`<button class="qr-btn pri" data-qr="aksi-catatan">${esc(tr('Simpan ke Daftar Bacaan'))}</button>`);
  } else if (h.jenis !== 'otpauth' && h.jenis !== 'berbahaya') {
    aksi.push(`<button class="qr-btn pri" data-qr="aksi-catatan">${esc(tr('Simpan ke Catatan'))}</button>`);
  }
  aksi.push(`<button class="qr-btn" data-qr="aksi-salin">${esc(tr('Salin'))}</button>`);
  if (h.jenis === 'otpauth') {
    aksi.push(`<button class="qr-btn" data-qr="aksi-paksa-riwayat">${esc(tr('Simpan ke Riwayat (Manual)'))}</button>`);
  }

  return `
    <div class="qr-row" style="justify-content:space-between">
      <div class="qr-row">
        <span class="qr-badge ${badgeCls}">${esc(h.label)}</span>
        <span class="qr-badge mono">${esc(h.format.replace(/_/g, '-'))}</span>
      </div>
      <button class="qr-btn" data-qr="tutup-hasil" style="padding:4px 8px">✕</button>
    </div>
    ${warns}
    ${detail}
    <div class="qr-raw-box">${esc(h.jenis === 'otpauth' && !ui.tampilSandi ? 'otpauth://••••••••••••' : h.raw)}</div>
    <div class="qr-row">${aksi.join('')}</div>
  `;
}

function renderTabScan() {
  const pref = muatStateQr().pref;
  const stKam = ui.statusKamera;
  return `
    <div class="qr-grid2">
      <section class="qr-card">
        <div class="qr-cam-box">
          <video id="qr-video" playsinline muted style="${stKam.aktif ? '' : 'display:none'}"></video>
          ${stKam.aktif
            ? '<div class="qr-cam-frame"><div class="qr-cam-line"></div></div>'
            : `<div class="qr-cam-idle">
                <svg class="ico" style="width:36px;height:36px;opacity:.75" aria-hidden="true"><use href="#i-qr"/></svg>
                <span>${esc(ui.galatKamera || tr('Kamera belum aktif. Tekan Mulai Kamera atau pilih gambar dari galeri.'))}</span>
              </div>`
          }
        </div>

        <div class="qr-row">
          <button class="qr-btn ${stKam.aktif ? 'danger' : 'pri'}" data-qr="${stKam.aktif ? 'kam-stop' : 'kam-start'}">
            ${esc(stKam.aktif ? tr('Hentikan Kamera') : tr('Mulai Kamera'))}
          </button>
          <label class="qr-btn" style="margin:0">
            ${esc(tr('Pindai dari Gambar'))}
            <input type="file" id="qr-file-scan" accept="image/*" hidden>
          </label>
          ${stKam.aktif ? `<button class="qr-btn" data-qr="kam-balik">${esc(tr('Balik'))}</button>` : ''}
          ${stKam.aktif && stKam.torchDidukung ? `<button class="qr-btn ${stKam.torchAktif ? 'on' : ''}" data-qr="kam-torch">${esc(tr('Senter'))}</button>` : ''}
        </div>

        <div class="qr-row" style="justify-content:space-between">
          <label class="qr-check">
            <input type="checkbox" data-qr-pref="modeBatch" ${pref.modeBatch ? 'checked' : ''}>
            <span>${esc(tr('Batch scanning'))}</span>
          </label>
          <label class="qr-check">
            <input type="checkbox" data-qr-pref="izinkanDuplikatBatch" ${pref.izinkanDuplikatBatch ? 'checked' : ''}>
            <span>${esc(tr('Izinkan duplikat'))}</span>
          </label>
          <label class="qr-check">
            <input type="checkbox" data-qr-pref="getarScan" ${pref.getarScan ? 'checked' : ''}>
            <span>${esc(tr('Getar & bunyi'))}</span>
          </label>
        </div>

        ${(pref.modeBatch || ui.batchLog.length) ? `
          <div class="qr-batch-tray">
            <div class="qr-row" style="justify-content:space-between">
              <strong>${esc(tr('Hasil Batch'))} (${ui.batchLog.reduce((s, x) => s + (x.qty || 1), 0)})</strong>
              <div class="qr-row">
                <button class="qr-btn" data-qr="batch-csv">${esc(tr('Ekspor CSV'))}</button>
                <button class="qr-btn" data-qr="batch-catatan">${esc(tr('Ke Catatan'))}</button>
                <button class="qr-btn" data-qr="batch-salin">${esc(tr('Salin'))}</button>
                <button class="qr-btn danger" data-qr="batch-reset">${esc(tr('Kosongkan'))}</button>
              </div>
            </div>
            ${ui.batchLog.length
              ? `<div class="qr-list">${ui.batchLog.map(x => `
                  <div class="qr-item" style="padding:8px 10px">
                    <div class="qr-item-main">
                      <div class="qr-item-title">${esc(x.ringkas)}</div>
                      <div class="qr-item-sub"><span class="qr-badge mono">${esc(x.format)}</span><span>×${x.qty || 1}</span></div>
                    </div>
                  </div>`).join('')}</div>`
              : `<div class="qr-empty" style="padding:14px">${esc(tr('Arahkan beberapa barcode/QR secara bergantian — duplikat dihitung otomatis.'))}</div>`}
          </div>` : ''}
      </section>

      <section class="qr-card">
        <div class="qr-row" style="justify-content:space-between">
          <strong>${esc(tr('Tindakan Cerdas'))}</strong>
          <span class="qr-badge mono">${esc(tr('Offline-First'))}</span>
        </div>
        ${renderKartuHasil()}
      </section>
    </div>
  `;
}

function renderFormQr() {
  const f = ui.formQr;
  if (ui.tipeQr === 'wifi') {
    return `
      <div class="qr-form-2">
        <div class="qr-field"><label>${esc(tr('Nama Wi-Fi (SSID)'))}</label><input class="qr-in" data-qr-f="ssid" value="${esc(f.ssid)}" placeholder="WiFi Rumah"></div>
        <div class="qr-field"><label>${esc(tr('Enkripsi'))}</label>
          <select class="qr-sel" data-qr-f="enkripsi">
            <option value="WPA" ${f.enkripsi === 'WPA' ? 'selected' : ''}>WPA / WPA2 / WPA3</option>
            <option value="WEP" ${f.enkripsi === 'WEP' ? 'selected' : ''}>WEP</option>
            <option value="nopass" ${f.enkripsi === 'nopass' ? 'selected' : ''}>${esc(tr('Tanpa sandi'))}</option>
          </select>
        </div>
      </div>
      ${f.enkripsi !== 'nopass' ? `<div class="qr-field"><label>${esc(tr('Kata Sandi'))}</label><input class="qr-in" data-qr-f="sandi" value="${esc(f.sandi)}" placeholder="••••••••"></div>` : ''}
      <label class="qr-check"><input type="checkbox" data-qr-fb="tersembunyi" ${f.tersembunyi ? 'checked' : ''}><span>${esc(tr('Jaringan tersembunyi'))}</span></label>
    `;
  }
  if (ui.tipeQr === 'vcard') {
    return `
      <div class="qr-form-2">
        <div class="qr-field"><label>${esc(tr('Nama Lengkap'))}</label><input class="qr-in" data-qr-f="nama" value="${esc(f.nama)}"></div>
        <div class="qr-field"><label>${esc(tr('Telepon'))}</label><input class="qr-in" data-qr-f="telp" value="${esc(f.telp)}" placeholder="+62..."></div>
        <div class="qr-field"><label>Email</label><input class="qr-in" data-qr-f="email" value="${esc(f.email)}"></div>
        <div class="qr-field"><label>${esc(tr('Instansi / Org'))}</label><input class="qr-in" data-qr-f="org" value="${esc(f.org)}"></div>
        <div class="qr-field"><label>${esc(tr('Jabatan'))}</label><input class="qr-in" data-qr-f="jabatan" value="${esc(f.jabatan)}"></div>
        <div class="qr-field"><label>${esc(tr('Situs Web'))}</label><input class="qr-in" data-qr-f="url" value="${esc(f.url)}" placeholder="https://"></div>
      </div>
      <div class="qr-field"><label>${esc(tr('Alamat'))}</label><input class="qr-in" data-qr-f="alamat" value="${esc(f.alamat)}"></div>
    `;
  }
  if (ui.tipeQr === 'event') {
    return `
      <div class="qr-field"><label>${esc(tr('Judul Acara'))}</label><input class="qr-in" data-qr-f="judul" value="${esc(f.judul)}"></div>
      <div class="qr-form-2">
        <div class="qr-field"><label>${esc(tr('Tanggal Mulai'))}</label><input class="qr-in" type="date" data-qr-f="tanggalMulai" value="${esc(f.tanggalMulai)}"></div>
        <div class="qr-field"><label>${esc(tr('Jam Mulai'))}</label><input class="qr-in" type="time" data-qr-f="jamMulai" value="${esc(f.jamMulai)}"></div>
        <div class="qr-field"><label>${esc(tr('Tanggal Selesai'))}</label><input class="qr-in" type="date" data-qr-f="tanggalSelesai" value="${esc(f.tanggalSelesai)}"></div>
        <div class="qr-field"><label>${esc(tr('Jam Selesai'))}</label><input class="qr-in" type="time" data-qr-f="jamSelesai" value="${esc(f.jamSelesai)}"></div>
      </div>
      <div class="qr-field"><label>${esc(tr('Lokasi'))}</label><input class="qr-in" data-qr-f="lokasi" value="${esc(f.lokasi)}"></div>
      <div class="qr-field"><label>${esc(tr('Deskripsi'))}</label><textarea class="qr-ta" data-qr-f="deskripsi">${esc(f.deskripsi)}</textarea></div>
    `;
  }
  if (ui.tipeQr === 'email') {
    return `
      <div class="qr-field"><label>${esc(tr('Alamat Email'))}</label><input class="qr-in" data-qr-f="email" value="${esc(f.email)}" placeholder="nama@domain.com"></div>
      <div class="qr-field"><label>${esc(tr('Subjek'))}</label><input class="qr-in" data-qr-f="subjek" value="${esc(f.subjek)}"></div>
      <div class="qr-field"><label>${esc(tr('Isi Pesan'))}</label><textarea class="qr-ta" data-qr-f="tubuh">${esc(f.tubuh)}</textarea></div>
    `;
  }
  if (ui.tipeQr === 'tel') {
    return `<div class="qr-field"><label>${esc(tr('Nomor Telepon'))}</label><input class="qr-in" data-qr-f="telp" value="${esc(f.telp)}" placeholder="+62812..."></div>`;
  }
  if (ui.tipeQr === 'sms') {
    return `
      <div class="qr-field"><label>${esc(tr('Nomor Tujuan'))}</label><input class="qr-in" data-qr-f="telp" value="${esc(f.telp)}" placeholder="+62812..."></div>
      <div class="qr-field"><label>${esc(tr('Isi SMS'))}</label><textarea class="qr-ta" data-qr-f="pesan">${esc(f.pesan)}</textarea></div>
    `;
  }
  if (ui.tipeQr === 'geo') {
    return `
      <div class="qr-form-2">
        <div class="qr-field"><label>Latitude</label><input class="qr-in" data-qr-f="lat" value="${esc(f.lat)}" placeholder="-1.2654"></div>
        <div class="qr-field"><label>Longitude</label><input class="qr-in" data-qr-f="lng" value="${esc(f.lng)}" placeholder="116.8312"></div>
      </div>
      <div class="qr-field"><label>${esc(tr('Label Lokasi'))}</label><input class="qr-in" data-qr-f="labelGeo" value="${esc(f.labelGeo)}"></div>
    `;
  }
  return `<div class="qr-field"><label>${esc(tr('URL atau Teks Bebas'))}</label><textarea class="qr-ta" data-qr-f="teks" placeholder="https://...">${esc(f.teks)}</textarea></div>`;
}

function renderTabBuat() {
  if (ui.modeBuat === 'barcode') {
    const fb = ui.formBc;
    let bc = null;
    let err = '';
    try { bc = buatBarcodeSvg(fb.kode, fb); } catch (e) { err = e?.message || String(e); }
    return `
      <div class="qr-seg">
        <button class="qr-chip" data-qr="mode-qr">QR Code</button>
        <button class="qr-chip on" data-qr="mode-barcode">Barcode 1D</button>
      </div>
      <div class="qr-grid2">
        <section class="qr-card">
          <div class="qr-field"><label>${esc(tr('Format Barcode'))}</label>
            <select class="qr-sel" data-qr-bc="format">
              ${FORMAT_BARCODE.map(x => `<option value="${x.id}" ${fb.format === x.id ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}
            </select>
          </div>
          <div class="qr-field"><label>${esc(tr('Nilai / Kode'))}</label>
            <div class="qr-row" style="flex-wrap:nowrap">
              <input class="qr-in" data-qr-bc="kode" value="${esc(fb.kode)}">
              <button class="qr-btn" data-qr="bc-contoh" style="white-space:nowrap">${esc(tr('Contoh'))}</button>
            </div>
          </div>
          <div class="qr-field"><label>${esc(tr('Label Atas (Opsional)'))}</label><input class="qr-in" data-qr-bc="labelAtas" value="${esc(fb.labelAtas)}" placeholder="Produk A"></div>
          <div class="qr-form-2">
            <div class="qr-field"><label>${esc(tr('Warna Batang'))}</label><input class="qr-in" type="color" data-qr-bc="warnaDepan" value="${esc(fb.warnaDepan)}"></div>
            <div class="qr-field"><label>${esc(tr('Warna Latar'))}</label><input class="qr-in" type="color" data-qr-bc="warnaLatar" value="${esc(fb.warnaLatar)}"></div>
          </div>
          <label class="qr-check"><input type="checkbox" data-qr-bcb="tampilTeks" ${fb.tampilTeks ? 'checked' : ''}><span>${esc(tr('Tampilkan teks di bawah garis'))}</span></label>
          <div class="qr-row">
            <button class="qr-btn" data-qr="label-tambah">${esc(tr('Tambah ke Lembar Label'))} (${ui.antreanLabel.length})</button>
            ${ui.antreanLabel.length ? `<button class="qr-btn pri" data-qr="label-unduh">${esc(tr('Unduh Lembar Label'))}</button>` : ''}
            ${ui.antreanLabel.length ? `<button class="qr-btn danger" data-qr="label-reset">✕</button>` : ''}
          </div>
        </section>

        <section class="qr-card">
          <div class="qr-preview-box">
            ${bc
              ? `<img class="qr-preview-img barcode" src="${bc.dataUrl}" alt="Barcode preview">
                 <div class="qr-row">
                   <span class="qr-badge mono">${esc(bc.format.replace(/_/g, '-'))}</span>
                   ${bc.checkDigit != null ? `<span class="qr-badge">${esc(tr('Check digit'))}: ${esc(bc.checkDigit)}</span>` : ''}
                 </div>`
              : `<div class="qr-alert danger">${esc(err)}</div>`}
          </div>
          ${bc ? `<div class="qr-row">
            <button class="qr-btn pri" data-qr="dl-bc-png">${esc(tr('Unduh PNG'))}</button>
            <button class="qr-btn" data-qr="dl-bc-svg">${esc(tr('Unduh SVG'))}</button>
            <button class="qr-btn" data-qr="bc-salin">${esc(tr('Salin Kode'))}</button>
          </div>` : ''}
        </section>
      </div>
    `;
  }

  const tipeList = [
    ['teks', tr('Teks / URL')], ['wifi', 'Wi-Fi'], ['vcard', tr('Kontak')],
    ['event', tr('Acara')], ['email', 'Email'], ['tel', tr('Telp')], ['sms', 'SMS'], ['geo', tr('Lokasi')],
  ];
  const g = ui.gayaQr;
  const payload = payloadQrAktif();
  let qr = null;
  let err = '';
  if (payload) {
    try { qr = buatQrKustom(payload, g); } catch (e) { err = e?.message || String(e); }
  }
  const sc = qr?.scanability;
  const fillCls = sc ? (sc.skor >= 85 ? '' : (sc.skor >= 55 ? 'warn' : 'bad')) : '';

  return `
    <div class="qr-seg">
      <button class="qr-chip on" data-qr="mode-qr">QR Code</button>
      <button class="qr-chip" data-qr="mode-barcode">Barcode 1D</button>
    </div>
    <div class="qr-grid2">
      <section class="qr-card">
        <div class="qr-seg">
          ${tipeList.map(([id, lb]) => `<button class="qr-chip ${ui.tipeQr === id ? 'on' : ''}" data-qr-tipe="${id}">${esc(lb)}</button>`).join('')}
        </div>
        ${renderFormQr()}

        <hr style="border:0;border-top:1px solid var(--border);margin:4px 0">
        <strong>${esc(tr('Desain Kustom'))}</strong>
        <div class="qr-form-2">
          <div class="qr-field"><label>${esc(tr('Warna QR'))}</label><input class="qr-in" type="color" data-qr-g="warnaDepan" value="${esc(g.warnaDepan)}"></div>
          <div class="qr-field"><label>${esc(tr('Gradasi Akhir'))}</label>
            <div class="qr-row" style="flex-wrap:nowrap">
              <input class="qr-in" type="color" data-qr-g="warnaGradasi" value="${esc(g.warnaGradasi || g.warnaDepan)}">
              ${g.warnaGradasi ? `<button class="qr-btn" data-qr="hapus-gradasi">✕</button>` : ''}
            </div>
          </div>
          <div class="qr-field"><label>${esc(tr('Warna Latar'))}</label><input class="qr-in" type="color" data-qr-g="warnaLatar" value="${esc(g.warnaLatar)}"></div>
          <div class="qr-field"><label>${esc(tr('Gaya Titik'))}</label>
            <select class="qr-sel" data-qr-g="gaya">
              <option value="kotak" ${g.gaya === 'kotak' ? 'selected' : ''}>${esc(tr('Kotak'))}</option>
              <option value="bulat" ${g.gaya === 'bulat' ? 'selected' : ''}>${esc(tr('Bulat'))}</option>
              <option value="titik" ${g.gaya === 'titik' ? 'selected' : ''}>${esc(tr('Titik'))}</option>
              <option value="wajik" ${g.gaya === 'wajik' ? 'selected' : ''}>${esc(tr('Wajik'))}</option>
            </select>
          </div>
          <div class="qr-field"><label>${esc(tr('Gaya Sudut Mata'))}</label>
            <select class="qr-sel" data-qr-g="gayaMata">
              <option value="kotak" ${g.gayaMata === 'kotak' ? 'selected' : ''}>${esc(tr('Kotak'))}</option>
              <option value="bulat" ${g.gayaMata === 'bulat' ? 'selected' : ''}>${esc(tr('Bulat'))}</option>
              <option value="kapsul" ${g.gayaMata === 'kapsul' ? 'selected' : ''}>${esc(tr('Kapsul'))}</option>
            </select>
          </div>
          <div class="qr-field"><label>${esc(tr('Koreksi Error (ECC)'))}</label>
            <select class="qr-sel" data-qr-g="ecc">
              <option value="L" ${g.ecc === 'L' ? 'selected' : ''}>L (7%)</option>
              <option value="M" ${g.ecc === 'M' ? 'selected' : ''}>M (15%)</option>
              <option value="Q" ${g.ecc === 'Q' ? 'selected' : ''}>Q (25%)</option>
              <option value="H" ${g.ecc === 'H' ? 'selected' : ''}>H (30% — ${esc(tr('Logo'))})</option>
            </select>
          </div>
          <div class="qr-field"><label>${esc(tr('Logo Teks/Emoji'))}</label><input class="qr-in" data-qr-g="logoTeks" maxlength="4" value="${esc(g.logoTeks)}" placeholder="H"></div>
          <div class="qr-field"><label>${esc(tr('Label Bingkai Bawah'))}</label><input class="qr-in" data-qr-g="labelBawah" maxlength="40" value="${esc(g.labelBawah)}" placeholder="Scan di sini"></div>
        </div>
        <div class="qr-row" style="justify-content:space-between">
          <label class="qr-btn" style="margin:0">${esc(tr('Unggah Logo'))}<input type="file" id="qr-logo-file" accept="image/*" hidden></label>
          ${g.logoUrl ? `<button class="qr-btn" data-qr="hapus-logo">${esc(tr('Hapus Logo'))}</button>` : ''}
          <label class="qr-check"><input type="checkbox" data-qr-gb="transparan" ${g.transparan ? 'checked' : ''}><span>${esc(tr('PNG transparan'))}</span></label>
        </div>
        <div class="qr-field">
          <label>${esc(tr('Margin / Quiet Zone'))}: ${g.margin}</label>
          <input type="range" min="1" max="6" value="${g.margin}" data-qr-g="margin">
        </div>
      </section>

      <section class="qr-card">
        <div class="qr-preview-box">
          ${qr
            ? `<img class="qr-preview-img" src="${qr.dataUrl}" alt="QR preview">
               <div class="qr-row">
                 <span class="qr-badge mono">v${qr.versi} · ${qr.ukuranModul}×${qr.ukuranModul}</span>
                 <span class="qr-badge">ECC ${esc(qr.ecc)}</span>
               </div>
               <div class="qr-guard">
                 <div class="qr-guard-top">
                   <span>${esc(tr('Skor Keterbacaan'))}: ${esc(sc.label)}</span>
                   <span>${sc.skor}/100 · ${sc.kontras}:1</span>
                 </div>
                 <div class="qr-guard-bar"><div class="qr-guard-fill ${fillCls}" style="width:${sc.skor}%"></div></div>
                 ${sc.masalah.length ? `<ul>${sc.masalah.map(m => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}
               </div>`
            : `<div class="qr-empty">${esc(err || tr('Lengkapi isi formulir untuk membuat QR code.'))}</div>`}
        </div>
        ${qr ? `<div class="qr-row">
          <button class="qr-btn pri" data-qr="dl-qr-png">${esc(tr('Unduh PNG'))}</button>
          <button class="qr-btn" data-qr="dl-qr-svg">${esc(tr('Unduh SVG'))}</button>
          <button class="qr-btn" data-qr="qr-full">${esc(tr('Layar Penuh'))}</button>
          <button class="qr-btn" data-qr="simpan-kartu">${esc(tr('Simpan ke Kartu'))}</button>
          <button class="qr-btn" data-qr="salin-payload">${esc(tr('Salin Isi'))}</button>
        </div>` : ''}
      </section>
    </div>
  `;
}

function renderKunciCard() {
  return `
    <div class="qr-card" style="text-align:center;align-items:center;padding:34px 20px">
      <strong>${esc(tr('Riwayat & Kartu QR Terkunci (AES-GCM 256-bit)'))}</strong>
      <p class="qr-sub">${esc(tr('Masukkan frasa sandi untuk membuka riwayat scan dan kartu QR pribadimu.'))}</p>
      <div class="qr-row" style="justify-content:center">
        <input class="qr-in" type="password" id="qr-sandi-buka" placeholder="${esc(tr('Frasa sandi'))}" style="max-width:220px">
        <button class="qr-btn pri" data-qr="brankas-buka">${esc(tr('Buka'))}</button>
      </div>
    </div>
  `;
}

function renderTabRiwayat() {
  if (qrTerkunci()) return renderKunciCard();
  const st = muatStateQr();
  const items = daftarRiwayatQr({ kategori: ui.kat, kueri: ui.cari, hanyaPin: ui.hanyaPin });
  return `
    <section class="qr-card">
      <div class="qr-row" style="justify-content:space-between">
        <input class="qr-in" id="qr-cari" value="${esc(ui.cari)}" placeholder="${esc(tr('Cari isi, format, atau catatan...'))}" style="max-width:300px">
        <div class="qr-row">
          <button class="qr-btn ${ui.hanyaPin ? 'on' : ''}" data-qr="filter-pin">${esc(tr('Pin'))}</button>
          <button class="qr-btn" data-qr="hist-csv">${esc(tr('Ekspor CSV'))}</button>
          <button class="qr-btn" data-qr="hist-md">${esc(tr('Salin MD'))}</button>
          <button class="qr-btn" data-qr="hist-json-dl">${esc(tr('Cadangkan'))}</button>
          <label class="qr-btn" style="margin:0">${esc(tr('Impor'))}<input type="file" id="qr-import-json" accept="application/json" hidden></label>
          ${qrPunyaKunci()
            ? `<button class="qr-btn" data-qr="brankas-kunci-lagi">${esc(tr('Kunci'))}</button>
               <button class="qr-btn danger" data-qr="brankas-hapus">${esc(tr('Matikan Kunci'))}</button>`
            : `<button class="qr-btn" data-qr="brankas-set">${esc(tr('Kunci AES-GCM'))}</button>`}
          <button class="qr-btn danger" data-qr="hist-clear">${esc(tr('Bersihkan'))}</button>
        </div>
      </div>

      <div class="qr-row" style="justify-content:space-between">
        <div class="qr-seg">
          ${KATEGORI_QR.map(k => `<button class="qr-chip ${ui.kat === k.id ? 'on' : ''}" data-qr-kat="${k.id}">${esc(tr(k.label))}</button>`).join('')}
        </div>
        <label class="qr-check">
          <input type="checkbox" data-qr-pref="lewatiSensitif" ${st.pref.lewatiSensitif ? 'checked' : ''}>
          <span>${esc(tr('Jangan simpan 2FA'))}</span>
        </label>
      </div>

      ${items.length
        ? `<div class="qr-list">${items.map(it => {
            const buka = !it.sensitif || ui.ungkapId.has(it.id);
            return `
              <div class="qr-item">
                <div class="qr-item-main">
                  <div class="qr-item-title">${esc(buka ? (it.ringkas || it.raw) : `${it.label} · ••••••••`)}</div>
                  <div class="qr-item-sub">
                    <span class="qr-badge ${it.sensitif ? 'warn' : ''}">${esc(it.label)}</span>
                    <span class="qr-badge mono">${esc(it.format.replace(/_/g, '-'))}</span>
                    ${it.qty > 1 ? `<span>×${it.qty}</span>` : ''}
                    <span>${esc(new Date(it.waktu).toLocaleString())}</span>
                  </div>
                </div>
                <div class="qr-row">
                  ${it.sensitif ? `<button class="qr-btn" data-qr-ungkap="${esc(it.id)}">${esc(buka ? tr('Tutup') : tr('Lihat'))}</button>` : ''}
                  <button class="qr-btn" data-qr-buka-item="${esc(it.id)}">${esc(tr('Aksi'))}</button>
                  <button class="qr-btn ${it.pin ? 'on' : ''}" data-qr-pin="${esc(it.id)}">★</button>
                  <button class="qr-btn danger" data-qr-del="${esc(it.id)}">✕</button>
                </div>
              </div>`;
          }).join('')}</div>`
        : `<div class="qr-empty">${esc(tr('Belum ada riwayat scan pada kategori ini.'))}</div>`}
    </section>
  `;
}

function renderTabKartu() {
  if (qrTerkunci()) return renderKunciCard();
  const kartu = daftarKartuQr();
  return `
    <section class="qr-card">
      <div class="qr-row" style="justify-content:space-between">
        <div>
          <strong>${esc(tr('Kartu QR Cepat'))}</strong>
          <div class="qr-sub">${esc(tr('Simpan QR pribadi (Wi-Fi rumah, kontak vCard, tautan) agar siap dipindai kapan saja saat offline.'))}</div>
        </div>
        <button class="qr-btn pri" data-qr="ke-buat">${esc(tr('+ Buat Kartu'))}</button>
      </div>
      ${kartu.length
        ? `<div class="qr-cards-grid">${kartu.map(k => {
            let src = '';
            try { src = buatQrKustom(k.raw, k.gaya || {}).dataUrl; } catch { src = ''; }
            return `<div class="qr-share-card">
              ${src ? `<img src="${src}" alt="${esc(k.judul)}">` : ''}
              <strong style="font-size:13.5px">${esc(k.judul)}</strong>
              <div class="qr-row" style="justify-content:center">
                <button class="qr-btn pri" data-qr-kartu-full="${esc(k.id)}">${esc(tr('Layar Penuh'))}</button>
                <button class="qr-btn danger" data-qr-kartu-del="${esc(k.id)}">✕</button>
              </div>
            </div>`;
          }).join('')}</div>`
        : `<div class="qr-empty">${esc(tr('Belum ada Kartu QR Cepat. Buat QR di tab Buat lalu tekan "Simpan ke Kartu".'))}</div>`}
    </section>
  `;
}

function renderModalFull() {
  const m = ui.modalFull;
  if (!m) return '';
  return `
    <div class="qr-full-modal" data-qr="tutup-modal">
      <div class="qr-full-sheet" role="dialog" aria-modal="true">
        <h3>${esc(m.judul)}</h3>
        <img src="${m.dataUrl}" alt="${esc(m.judul)}">
        <p>${esc(m.ringkas || '')}</p>
        <div class="qr-row" style="justify-content:center">
          <button class="qr-btn pri" data-qr="tutup-modal-btn">${esc(tr('Tutup'))}</button>
        </div>
      </div>
    </div>
  `;
}

function bangunIsiQr() {
  const tabEl = [
    ['scan', tr('Scan')],
    ['buat', tr('Buat')],
    ['riwayat', tr('Riwayat')],
    ['kartu', tr('Kartu')],
  ];
  return `
    <div class="qr-wrap">
      <header class="qr-head">
        <div>
          <h1 class="qr-title">${esc(tr('QR & Barcode Toolkit'))}</h1>
          <p class="qr-sub">${esc(tr('Baca, buat, simpan, dan kelola QR code maupun barcode 100% offline.'))}</p>
        </div>
        <div class="qr-head-acts">
          <span class="qr-badge mono">${qrTerkunci() ? esc(tr('Terkunci')) : `${daftarRiwayatQr().length} ${esc(tr('Riwayat'))}`}</span>
        </div>
      </header>

      <nav class="qr-tabs" role="tablist">
        ${tabEl.map(([id, lb]) => `<button class="qr-tab ${ui.tab === id ? 'on' : ''}" role="tab" aria-selected="${ui.tab === id}" data-qr-tab="${id}">${esc(lb)}</button>`).join('')}
      </nav>

      ${ui.tab === 'scan' ? renderTabScan() : (ui.tab === 'buat' ? renderTabBuat() : (ui.tab === 'riwayat' ? renderTabRiwayat() : renderTabKartu()))}
    </div>
    ${renderModalFull()}
  `;
}

function gambarUlang() {
  const root = document.getElementById('qr-root');
  if (!root) return;
  root.innerHTML = bangunIsiQr();
  /* Saat live camera / Batch Scan aktif, sambungkan ulang MediaStream yang sama tanpa restart! */
  if (ui.tab === 'scan' && ui.statusKamera.aktif && kontrolerKamera?.sedangAktif()) {
    const vid = root.querySelector('#qr-video');
    if (vid) kontrolerKamera.pasangVideo(vid);
  }
}

export function hentikanKameraQr() {
  kontrolerKamera?.hentikan?.();
  ui.statusKamera.aktif = false;
}

function tanganiDeteksi(hit, sumber = 'kamera') {
  const pref = muatStateQr().pref;
  const hasilCatat = catatRiwayatQr(hit.teks, {
    format: hit.format,
    sumber,
    batch: Boolean(pref.modeBatch),
  });
  const parsed = hasilCatat.parsed || analisisHasilScan(hit.teks, { format: hit.format });
  ui.hasil = parsed;
  ui.tampilSandi = false;
  bunyiDanGetarScan({ getar: pref.getarScan, suara: pref.suaraScan });

  if (pref.modeBatch) {
    const ada = !pref.izinkanDuplikatBatch && ui.batchLog.find(x => x.raw === parsed.raw && x.format === parsed.format);
    if (ada) ada.qty = (ada.qty || 1) + 1;
    else ui.batchLog.unshift({
      raw: parsed.raw, format: parsed.format, jenis: parsed.jenis, kategori: parsed.kategori,
      label: parsed.label, ringkas: parsed.ringkas || parsed.raw, qty: 1, waktu: Date.now(),
    });
    toast(`${parsed.label} ×${ada ? ada.qty : 1}`);
  } else {
    if (hasilCatat.reason === 'sensitif' || hasilCatat.alasan === 'sensitif') {
      toast(tr('2FA terdeteksi — tidak disimpan ke riwayat demi keamanan.'));
    } else {
      toast(tr('Terbaca: {label}', { label: parsed.label }));
    }
    if (sumber === 'kamera' && pref.autoTutupKamera && kontrolerKamera?.sedangAktif()) {
      kontrolerKamera.hentikan();
    }
  }
  gambarUlang();
}

async function jalankanKamera() {
  ui.galatKamera = '';
  const root = document.getElementById('qr-root');
  const vid = root?.querySelector('#qr-video');
  if (!vid) return;
  kontrolerKamera = buatKontrolerKamera({
    videoEl: vid,
    onHasil: hit => tanganiDeteksi(hit, 'kamera'),
    onStatus: st => { ui.statusKamera = st; },
  });
  try {
    await kontrolerKamera.mulai();
    /* gambarUlang() akan langsung menyambungkan MediaStream yang sama ke <video> baru tanpa restart kamera! */
    gambarUlang();
  } catch (e) {
    ui.galatKamera = e?.message || tr('Izin kamera ditolak atau kamera tidak tersedia.');
    ui.statusKamera.aktif = false;
    gambarUlang();
  }
}

export function bukaQrLangsung({ tab = 'scan', teks = '' } = {}) {
  ui.tab = tab;
  if (teks) {
    ui.formQr.teks = teks;
    ui.tipeQr = 'teks';
    ui.modeBuat = 'qr';
  }
  gambarUlang();
}

/* Kontrak router.js Hara: wajib mengembalikan string HTML (bukan menulis ke argumen / return fungsi). */
export function renderQr() {
  return `<div class="qr-root" id="qr-root">${bangunIsiQr()}</div>`;
}

export function tanganiKembaliQr() {
  if (ui.modalFull) { ui.modalFull = null; gambarUlang(); return true; }
  if (kontrolerKamera?.sedangAktif()) { kontrolerKamera.hentikan(); ui.statusKamera.aktif = false; gambarUlang(); return true; }
  return false;
}

/* Penyedia konteks layar untuk Asisten Cepat (menghormati kunci AES-GCM!) */
export function ambilKonteksQr() {
  const terkunci = qrTerkunci();
  return {
    tab: ui.tab,
    modeBuat: ui.modeBuat,
    terkunci,
    jumlahRiwayat: terkunci ? 0 : daftarRiwayatQr().length,
    jumlahKartu: terkunci ? 0 : daftarKartuQr().length,
    hasilTerakhir: terkunci || !ui.hasil || ui.hasil.sensitif
      ? null
      : { jenis: ui.hasil.jenis, format: ui.hasil.format, ringkas: ui.hasil.ringkas || '' },
  };
}

export function pasangEventQr() {
  if (terpasang) return;
  terpasang = true;

  document.addEventListener('click', async e => {
    const root = document.getElementById('qr-root');
    if (!root || !root.contains(e.target)) return;
    const t = e.target;

    const btnTab = t.closest('[data-qr-tab]');
    if (btnTab) {
      if (kontrolerKamera?.sedangAktif() && btnTab.dataset.qrTab !== 'scan') {
        kontrolerKamera.hentikan();
        ui.statusKamera.aktif = false;
      }
      ui.tab = btnTab.dataset.qrTab;
      gambarUlang();
      return;
    }

    const btnTipe = t.closest('[data-qr-tipe]');
    if (btnTipe) { ui.tipeQr = btnTipe.dataset.qrTipe; gambarUlang(); return; }

    const btnKat = t.closest('[data-qr-kat]');
    if (btnKat) { ui.kat = btnKat.dataset.qrKat; gambarUlang(); return; }

    const btnUngkap = t.closest('[data-qr-ungkap]');
    if (btnUngkap) {
      const id = btnUngkap.dataset.qrUngkap;
      if (ui.ungkapId.has(id)) ui.ungkapId.delete(id); else ui.ungkapId.add(id);
      gambarUlang();
      return;
    }

    const btnBukaItem = t.closest('[data-qr-buka-item]');
    if (btnBukaItem) {
      const it = daftarRiwayatQr().find(x => x.id === btnBukaItem.dataset.qrBukaItem);
      if (it) { ui.hasil = analisisHasilScan(it.raw, { format: it.format }); ui.tab = 'scan'; gambarUlang(); }
      return;
    }

    const btnPin = t.closest('[data-qr-pin]');
    if (btnPin) { togglePinRiwayatQr(btnPin.dataset.qrPin); gambarUlang(); return; }

    const btnDel = t.closest('[data-qr-del]');
    if (btnDel) { hapusRiwayatQr(btnDel.dataset.qrDel); gambarUlang(); return; }

    const btnKartuFull = t.closest('[data-qr-kartu-full]');
    if (btnKartuFull) {
      const k = daftarKartuQr().find(x => x.id === btnKartuFull.dataset.qrKartuFull);
      if (k) {
        const qr = buatQrKustom(k.raw, k.gaya || {});
        ui.modalFull = { judul: k.judul, dataUrl: qr.dataUrl, ringkas: k.raw.startsWith('WIFI:') ? tr('Kartu Wi-Fi') : k.raw.slice(0, 72) };
        gambarUlang();
      }
      return;
    }

    const btnKartuDel = t.closest('[data-qr-kartu-del]');
    if (btnKartuDel) { hapusKartuQr(btnKartuDel.dataset.qrKartuDel); gambarUlang(); return; }

    const el = t.closest('[data-qr]');
    if (!el) return;
    const act = el.dataset.qr;
    const h = ui.hasil;

    try {
      switch (act) {
        case 'tutup-modal':
          if (t === el) { ui.modalFull = null; gambarUlang(); }
          break;
        case 'tutup-modal-btn': ui.modalFull = null; gambarUlang(); break;
        case 'kam-start': await jalankanKamera(); break;
        case 'kam-stop': kontrolerKamera?.hentikan?.(); ui.statusKamera.aktif = false; gambarUlang(); break;
        case 'kam-balik': await kontrolerKamera?.balikKamera?.(); break;
        case 'kam-torch': await kontrolerKamera?.toggleTorch?.(); gambarUlang(); break;
        case 'toggle-sandi': ui.tampilSandi = !ui.tampilSandi; gambarUlang(); break;
        case 'tutup-hasil': ui.hasil = null; gambarUlang(); break;
        case 'mode-qr': ui.modeBuat = 'qr'; gambarUlang(); break;
        case 'mode-barcode': ui.modeBuat = 'barcode'; gambarUlang(); break;
        case 'ke-buat': ui.tab = 'buat'; ui.modeBuat = 'qr'; gambarUlang(); break;
        case 'hapus-gradasi': ui.gayaQr.warnaGradasi = ''; gambarUlang(); break;
        case 'hapus-logo': ui.gayaQr.logoUrl = ''; gambarUlang(); break;
        case 'bc-contoh': {
          const def = FORMAT_BARCODE.find(x => x.id === ui.formBc.format);
          if (def) { ui.formBc.kode = def.contoh; gambarUlang(); }
          break;
        }
        case 'bc-salin': salinTeks(ui.formBc.kode); break;
        case 'label-tambah':
          if (ui.formBc.kode.trim()) {
            ui.antreanLabel.push({ format: ui.formBc.format, kode: ui.formBc.kode.trim(), label: ui.formBc.labelAtas.trim() });
            toast(tr('Ditambahkan ke lembar label'));
            gambarUlang();
          }
          break;
        case 'label-reset': ui.antreanLabel = []; gambarUlang(); break;
        case 'label-unduh': {
          const svg = buatLembarLabelBarcode(ui.antreanLabel);
          await simpanBerkasPerangkat(`hara-label-barcode-${Date.now()}.svg`, svg, 'image/svg+xml');
          toast(tr('Lembar label diunduh'));
          break;
        }
        case 'dl-qr-svg': {
          const qr = buatQrKustom(payloadQrAktif(), ui.gayaQr);
          await simpanBerkasPerangkat(`hara-qr-${Date.now()}.svg`, qr.svg, 'image/svg+xml');
          toast(tr('QR SVG diunduh'));
          break;
        }
        case 'dl-qr-png': {
          const qr = buatQrKustom(payloadQrAktif(), ui.gayaQr);
          const png = await svgKePngDataUrl(qr.svg, 1024);
          await simpanBerkasPerangkat(`hara-qr-${Date.now()}.png`, await (await fetch(png)).blob(), 'image/png');
          toast(tr('QR PNG diunduh'));
          break;
        }
        case 'dl-bc-svg': {
          const bc = buatBarcodeSvg(ui.formBc.kode, ui.formBc);
          await simpanBerkasPerangkat(`hara-barcode-${Date.now()}.svg`, bc.svg, 'image/svg+xml');
          toast(tr('Barcode SVG diunduh'));
          break;
        }
        case 'dl-bc-png': {
          const bc = buatBarcodeSvg(ui.formBc.kode, ui.formBc);
          const png = await svgKePngDataUrl(bc.svg, 1024);
          await simpanBerkasPerangkat(`hara-barcode-${Date.now()}.png`, await (await fetch(png)).blob(), 'image/png');
          toast(tr('Barcode PNG diunduh'));
          break;
        }
        case 'qr-full': {
          const pl = payloadQrAktif();
          const qr = buatQrKustom(pl, ui.gayaQr);
          ui.modalFull = { judul: ui.gayaQr.labelBawah || tr('QR Code'), dataUrl: qr.dataUrl, ringkas: ui.tipeQr === 'wifi' ? `Wi-Fi: ${ui.formQr.ssid}` : pl.slice(0, 72) };
          gambarUlang();
          break;
        }
        case 'simpan-kartu': {
          const pl = payloadQrAktif();
          if (!pl) break;
          const judulDefault = ui.gayaQr.labelBawah || (ui.tipeQr === 'wifi' ? `Wi-Fi ${ui.formQr.ssid}` : (ui.tipeQr === 'vcard' ? ui.formQr.nama : pl.slice(0, 28)));
          const k = simpanKartuQr({ judul: judulDefault, raw: pl, jenis: ui.tipeQr, gaya: ui.gayaQr });
          if (k) { toast(tr('Disimpan ke Kartu QR Cepat')); ui.tab = 'kartu'; gambarUlang(); }
          break;
        }
        case 'salin-payload': salinTeks(payloadQrAktif()); break;
        case 'batch-csv':
          await simpanBerkasPerangkat(`hara-batch-scan-${Date.now()}.csv`, eksporRiwayatCsv(ui.batchLog), 'text/csv');
          toast(tr('CSV Batch diunduh'));
          break;
        case 'batch-salin': salinTeks(ui.batchLog.map(x => `${x.raw}\t×${x.qty || 1}`).join('\n')); break;
        case 'batch-catatan':
          if (ui.batchLog.length) {
            simpanKeCatatanHara({
              judul: `Batch Scan ${new Date().toLocaleDateString()}`,
              blocks: [makeBlock({ type: 'p', content: eksporRiwayatMarkdown(ui.batchLog) })],
              tag: 'barcode',
            });
          }
          break;
        case 'batch-reset': ui.batchLog = []; gambarUlang(); break;
        case 'filter-pin': ui.hanyaPin = !ui.hanyaPin; gambarUlang(); break;
        case 'hist-csv':
          await simpanBerkasPerangkat(`hara-qr-riwayat-${Date.now()}.csv`, eksporRiwayatCsv(daftarRiwayatQr({ kategori: ui.kat, kueri: ui.cari, hanyaPin: ui.hanyaPin })), 'text/csv');
          toast(tr('Riwayat CSV diunduh'));
          break;
        case 'hist-md': salinTeks(eksporRiwayatMarkdown(daftarRiwayatQr({ kategori: ui.kat, kueri: ui.cari, hanyaPin: ui.hanyaPin })), tr('Tabel Markdown disalin')); break;
        case 'hist-json-dl':
          await simpanBerkasPerangkat(`hara-qr-backup-${Date.now()}.json`, eksporJsonQr(), 'application/json');
          toast(tr('Cadangan JSON diunduh'));
          break;
        case 'hist-clear':
          if (confirm(tr('Hapus semua riwayat scan (kecuali yang di-pin)?'))) { bersihkanRiwayatQr({ simpanPin: true }); gambarUlang(); }
          break;
        case 'brankas-set': {
          const p = prompt(tr('Buat frasa sandi AES-GCM (minimal 4 karakter):'));
          if (p) { await kunciBrankasQr(p); toast(tr('Riwayat QR dikunci (AES-GCM 256-bit)')); gambarUlang(); }
          break;
        }
        case 'brankas-buka': {
          const inp = document.getElementById('qr-sandi-buka');
          await bukaBrankasQr(inp?.value || '');
          toast(tr('Brankas QR terbuka'));
          gambarUlang();
          break;
        }
        case 'brankas-kunci-lagi': kunciLagiBrankasQr(); toast(tr('Brankas QR dikunci')); gambarUlang(); break;
        case 'brankas-hapus': {
          const p = prompt(tr('Masukkan frasa sandi untuk mematikan kunci:'));
          if (p) { await hapusKunciBrankasQr(p); toast(tr('Kunci brankas QR dimatikan')); gambarUlang(); }
          break;
        }
        // Aksi cerdas hasil scan
        case 'aksi-salin': if (h) salinTeks(h.raw); break;
        case 'aksi-buka-url':
          if (h?.jenis === 'url' && !h.data?.diblokir) {
            if (!h.data.aman && !confirm(`${h.peringatan.join('\n')}\n\n${tr('Tetap buka tautan ini?')}`)) break;
            window.open(h.data.href, '_blank', 'noopener,noreferrer');
          }
          break;
        case 'aksi-bookmark':
          if (h?.jenis === 'url' && !h.data?.diblokir) {
            simpanKeCatatanHara({
              judul: `Bookmark · ${h.data.host}`,
              blocks: [makeBlock({ type: 'bookmark', meta: { title: h.data.host, url: h.data.href, desc: h.data.aman ? '' : h.peringatan.join(' ') }, content: '' })],
              tag: 'bookmark',
            });
          }
          break;
        case 'aksi-salin-sandi': if (h?.data?.sandi) salinTeks(h.data.sandi, tr('Sandi Wi-Fi disalin')); break;
        case 'aksi-salin-ssid': if (h?.data?.ssid) salinTeks(h.data.ssid, tr('SSID disalin')); break;
        case 'aksi-kartu-hasil':
          if (h) {
            simpanKartuQr({ judul: h.data?.ssid ? `Wi-Fi ${h.data.ssid}` : h.ringkas, raw: h.raw, jenis: h.jenis });
            toast(tr('Disimpan ke Kartu QR Cepat'));
          }
          break;
        case 'aksi-dompet':
          if (h?.jenis === 'qris') {
            if (apakahDompetTerkunci()) { toast(tr('Buka kunci Dompet terlebih dahulu untuk mencatat QRIS.')); break; }
            const nom = h.data.nominal || Number(prompt(tr('Masukkan nominal QRIS (Rp):'), '') || 0);
            if (nom > 0) {
              await tambahTransaksi({
                tipe: 'keluar',
                nominal: nom,
                judul: h.data.merchant || 'Pembayaran QRIS',
                kategori: 'belanja',
                catatan: `QRIS ${h.data.kota || ''} ${h.data.nmid || ''}`.trim(),
              });
              toast(tr('Dicatat ke Dompet Hara'));
            }
          }
          break;
        case 'aksi-kalender':
          if (h?.jenis === 'event') {
            const ev = h.data;
            const tgl = ev.tanggalMulai || new Date().toISOString().slice(0, 10);
            const zona = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
            const acara = ev.jamMulai
              ? normalisasiAcara({
                  judul: ev.judul || 'Acara QR',
                  sepanjangHari: false,
                  mulai: timestampDariDinding(tgl, ev.jamMulai, zona),
                  selesai: timestampDariDinding(ev.tanggalSelesai || tgl, ev.jamSelesai || ev.jamMulai, zona) + (ev.jamSelesai ? 0 : 3600000),
                  zonaWaktu: zona,
                  kategori: 'other',
                })
              : normalisasiAcara({
                  judul: ev.judul || 'Acara QR',
                  sepanjangHari: true,
                  tanggalMulai: tgl,
                  tanggalAkhir: ev.tanggalSelesai || tgl,
                  zonaWaktu: zona,
                  kategori: 'other',
                });
            if (acara) {
              state.acaraKalender.push(acara);
              save();
              toast(tr('Ditambahkan ke Kalender Hara'));
            }
          }
          break;
        case 'aksi-vcf':
          if (h?.jenis === 'vcard') {
            const vcf = h.raw.startsWith('BEGIN:VCARD') ? h.raw : buatFileVcf({
              nama: h.data.nama, org: h.data.org, jabatan: h.data.jabatan,
              telp: h.data.telp?.[0] || '', email: h.data.email?.[0] || '', url: h.data.url, alamat: h.data.alamat,
            });
            await simpanBerkasPerangkat(`${(h.data.nama || 'kontak').replace(/[^\w-]+/g, '_')}.vcf`, vcf, 'text/vcard');
            toast(tr('Berkas kontak .vcf diunduh'));
          }
          break;
        case 'aksi-tel': if (h?.data?.nomor) window.open(`tel:${encodeURIComponent(h.data.nomor)}`, '_self'); break;
        case 'aksi-sms': if (h?.data?.nomor) window.open(`sms:${encodeURIComponent(h.data.nomor)}${h.data.pesan ? `?body=${encodeURIComponent(h.data.pesan)}` : ''}`, '_self'); break;
        case 'aksi-email':
          if (h?.data?.alamat) {
            window.open(bangunPayloadEmail(h.data), '_self');
          }
          break;
        case 'aksi-peta':
          if (h?.jenis === 'geo') {
            window.open(`https://www.openstreetmap.org/?mlat=${h.data.lat}&mlon=${h.data.lng}#map=16/${h.data.lat}/${h.data.lng}`, '_blank', 'noopener,noreferrer');
          }
          break;
        case 'aksi-catatan':
          if (h) {
            const isi = h.jenis === 'wifi'
              ? `Wi-Fi: ${h.data.ssid}\nEnkripsi: ${h.data.enkripsi}\nSandi: ${h.data.sandi || '(tanpa sandi)'}`
              : (h.jenis === 'isbn' ? `ISBN: ${h.data.isbn}\nStatus check digit: ${h.data.checkValid ? 'Valid' : 'Perlu cek'}` : h.raw);
            simpanKeCatatanHara({
              judul: h.jenis === 'isbn' ? `Buku · ISBN ${h.data.isbn}` : `${h.label} · ${h.ringkas || ''}`.slice(0, 72),
              blocks: isi.split('\n').map(l => makeBlock({ type: 'p', content: l })),
              tag: h.jenis === 'isbn' ? 'buku' : 'qr',
            });
          }
          break;
        case 'aksi-paksa-riwayat':
          if (h) {
            catatRiwayatQr(h.raw, { format: h.format, paksaSimpan: true, sumber: 'manual' });
            toast(tr('Disimpan ke riwayat'));
          }
          break;
        default: break;
      }
    } catch (err) {
      toast(err?.message || tr('Terjadi kesalahan'));
    }
  });

  document.addEventListener('change', async e => {
    const root = document.getElementById('qr-root');
    if (!root || !root.contains(e.target)) return;
    const t = e.target;

    if (t.id === 'qr-file-scan' && t.files?.[0]) {
      try {
        toast(tr('Memindai gambar...'));
        const hit = await pindaiBerkasGambar(t.files[0]);
        if (hit) tanganiDeteksi(hit, 'gambar');
        else toast(tr('Tidak menemukan QR atau barcode yang terbaca di gambar tersebut.'));
      } catch (err) {
        toast(err?.message || tr('Gagal membaca gambar'));
      }
      t.value = '';
      return;
    }

    if (t.id === 'qr-logo-file' && t.files?.[0]) {
      const fr = new FileReader();
      fr.onload = () => { ui.gayaQr.logoUrl = String(fr.result || ''); gambarUlang(); };
      fr.readAsDataURL(t.files[0]);
      t.value = '';
      return;
    }

    if (t.id === 'qr-import-json' && t.files?.[0]) {
      try {
        const res = imporJsonQr(await t.files[0].text());
        toast(tr('Impor selesai: {r} riwayat, {k} kartu', { r: res.tambahR, k: res.tambahK }));
        gambarUlang();
      } catch (err) {
        toast(err?.message || tr('Gagal mengimpor JSON'));
      }
      t.value = '';
      return;
    }

    if (t.dataset.qrPref) {
      ubahPrefQr({ [t.dataset.qrPref]: t.checked });
      gambarUlang();
      return;
    }
    if (t.dataset.qrFb) {
      ui.formQr[t.dataset.qrFb] = t.checked;
      gambarUlang();
      return;
    }
    if (t.dataset.qrGb) {
      ui.gayaQr[t.dataset.qrGb] = t.checked;
      gambarUlang();
      return;
    }
    if (t.dataset.qrBcb) {
      ui.formBc[t.dataset.qrBcb] = t.checked;
      gambarUlang();
      return;
    }
    if (t.dataset.qrF || t.dataset.qrG || t.dataset.qrBc) {
      if (t.dataset.qrF) ui.formQr[t.dataset.qrF] = t.value;
      if (t.dataset.qrG) ui.gayaQr[t.dataset.qrG] = t.dataset.qrG === 'margin' ? Number(t.value) : t.value;
      if (t.dataset.qrBc) ui.formBc[t.dataset.qrBc] = t.value;
      gambarUlang();
    }
  });

  document.addEventListener('input', e => {
    const root = document.getElementById('qr-root');
    if (!root || !root.contains(e.target)) return;
    const t = e.target;
    if (t.id === 'qr-cari') {
      const pos = t.selectionStart;
      ui.cari = t.value;
      gambarUlang();
      const baru = document.getElementById('qr-cari');
      if (baru) { baru.focus(); try { baru.setSelectionRange(pos, pos); } catch { /* ok */ } }
      return;
    }
    if (t.dataset.qrG === 'margin') {
      ui.gayaQr.margin = Number(t.value);
      gambarUlang();
    }
  });
}
