/* QR & Barcode Toolkit — Parser Konten Cerdas, QRIS EMVCo, Anti-Quishing & Pembangun Payload.
   100% lokal & pure JS (tanpa ketergantungan DOM/jaringan) agar mudah diuji di Node & dijalankan di Web/APK. */

const SHORTENER_HOSTS = new Set([
  'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly',
  'cutt.ly', 'rebrand.ly', 'shorturl.at', 's.id', 'rb.gy', 'tiny.cc', 'lnkd.in',
  'surl.li', 'bit.do', 'clck.ru', 'v.gd',
]);

const SKEMA_BERBAHAYA = /^(?:javascript|vbscript|data|file|intent|chrome|blob|about|jar|filesystem):/i;

/* Daftar kategori standar untuk Riwayat QR & Barcode */
export const KATEGORI_QR = Object.freeze([
  { id: 'semua', label: 'Semua' },
  { id: 'url', label: 'Tautan' },
  { id: 'wifi', label: 'Wi-Fi' },
  { id: 'qris', label: 'QRIS' },
  { id: 'kontak', label: 'Kontak' },
  { id: 'event', label: 'Acara' },
  { id: 'komunikasi', label: 'Telp/Email' },
  { id: 'lokasi', label: 'Lokasi' },
  { id: 'barcode', label: 'Barcode' },
  { id: 'teks', label: 'Teks' },
]);

/* CRC16-CCITT (polinomial 0x1021, nilai awal 0xFFFF) sesuai spesifikasi EMVCo / QRIS. */
export function hitungCrc16Ccitt(str = '') {
  const bytes = new TextEncoder().encode(String(str || ''));
  let crc = 0xffff;
  for (const b of bytes) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) {
      crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/* Cek digit EAN/UPC/ITF (GS1 modulo 10). */
export function hitungCekDigitGs1(digitTanpaCek = '') {
  const d = String(digitTanpaCek || '').replace(/\D/g, '');
  if (!d) return '';
  let jumlah = 0;
  for (let i = 0; i < d.length; i++) {
    const n = Number(d[d.length - 1 - i]);
    jumlah += i % 2 === 0 ? n * 3 : n;
  }
  return String((10 - (jumlah % 10)) % 10);
}

export function cekDigitGs1Valid(kode = '') {
  const d = String(kode || '').replace(/\D/g, '');
  if (d.length < 2) return false;
  return hitungCekDigitGs1(d.slice(0, -1)) === d.slice(-1);
}

/* Parser TLV EMVCo untuk QRIS Indonesia & standar pembayaran global */
function uraiTlvEmv(raw = '') {
  const hasil = new Map();
  let i = 0;
  const s = String(raw || '');
  while (i + 4 <= s.length) {
    const tag = s.slice(i, i + 2);
    const lenStr = s.slice(i + 2, i + 4);
    if (!/^\d{2}$/.test(tag) || !/^\d{2}$/.test(lenStr)) return null;
    const len = Number(lenStr);
    const awal = i + 4;
    if (awal + len > s.length) return null;
    hasil.set(tag, s.slice(awal, awal + len));
    i = awal + len;
  }
  return i === s.length ? hasil : null;
}

export function uraiQris(raw = '') {
  const s = String(raw || '').trim();
  if (!s.startsWith('000201') || s.length < 24) return null;
  const idxCrc = s.lastIndexOf('6304');
  if (idxCrc < 0 || idxCrc + 8 !== s.length) return null;
  const tlv = uraiTlvEmv(s);
  if (!tlv) return null;
  const crcAktual = tlv.get('63') || '';
  const crcHitung = hitungCrc16Ccitt(s.slice(0, idxCrc + 4));
  const crcValid = crcAktual.toUpperCase() === crcHitung;
  const namaMerchant = tlv.get('59') || '';
  const kota = tlv.get('60') || '';
  const negara = tlv.get('58') || '';
  const kodeUang = tlv.get('53') || '';
  const nominalRaw = tlv.get('54') || '';
  const tipePoin = tlv.get('01') || '11'; // 11=statis, 12=dinamis
  const nominal = nominalRaw && /^\d+(?:\.\d+)?$/.test(nominalRaw) ? Number(nominalRaw) : null;
  const kodePos = tlv.get('61') || '';
  let nmid = '';
  for (const tag of ['26', '27', '28', '29', '30', '51']) {
    const sub = tlv.get(tag);
    if (!sub) continue;
    const subTlv = uraiTlvEmv(sub);
    if (subTlv && subTlv.get('02')) { nmid = subTlv.get('02'); break; }
  }
  if (!namaMerchant && !negara && !crcValid) return null;
  return {
    merchant: namaMerchant || 'Merchant QRIS',
    kota,
    negara,
    kodePos,
    nmid,
    mataUang: kodeUang === '360' ? 'IDR' : (kodeUang || 'IDR'),
    nominal,
    dinamis: tipePoin === '12',
    crcValid,
    crcAktual,
    crcHitung,
  };
}

/* Unescape string Wi-Fi sesuai standar ZXing (\\, \;, \,, \:, \") */
function unescapeWifi(v = '') {
  return String(v).replace(/\\([\\;,:"])/g, '$1');
}
function escapeWifi(v = '') {
  return String(v).replace(/([\\;,:"])/g, '\\$1');
}

export function uraiWifi(raw = '') {
  const s = String(raw || '').trim();
  const m = s.match(/^WIFI:(.*);;?$/i);
  if (!m) return null;
  const bagian = [];
  let buf = '';
  let esc = false;
  for (const ch of m[1]) {
    if (esc) { buf += '\\' + ch; esc = false; continue; }
    if (ch === '\\') { esc = true; continue; }
    if (ch === ';') { bagian.push(buf); buf = ''; continue; }
    buf += ch;
  }
  if (buf) bagian.push(buf);
  const res = { ssid: '', enkripsi: 'nopass', sandi: '', tersembunyi: false };
  for (const seg of bagian) {
    const idx = seg.indexOf(':');
    if (idx < 0) continue;
    const k = seg.slice(0, idx).toUpperCase();
    const v = unescapeWifi(seg.slice(idx + 1));
    if (k === 'S') res.ssid = v;
    else if (k === 'T') res.enkripsi = v || 'nopass';
    else if (k === 'P') res.sandi = v;
    else if (k === 'H') res.tersembunyi = /^true$/i.test(v);
  }
  if (!res.ssid) return null;
  return res;
}

export function uraiVcard(raw = '') {
  const s = String(raw || '').trim();
  if (!/^BEGIN:VCARD/i.test(s)) return null;
  const baris = s.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n');
  const hasil = { nama: '', org: '', jabatan: '', telp: [], email: [], url: '', alamat: '', catatan: '' };
  for (const b of baris) {
    const idx = b.indexOf(':');
    if (idx < 0) continue;
    const kunci = b.slice(0, idx).split(';')[0].toUpperCase();
    const val = b.slice(idx + 1).replace(/\\n/gi, '\n').replace(/\\([,;:\\])/g, '$1').trim();
    if (!val) continue;
    if (kunci === 'FN') hasil.nama = val;
    else if (kunci === 'N' && !hasil.nama) {
      const p = val.split(';').filter(Boolean);
      hasil.nama = [p[1], p[0]].filter(Boolean).join(' ') || val;
    } else if (kunci === 'ORG') hasil.org = val.replace(/;/g, ' · ');
    else if (kunci === 'TITLE') hasil.jabatan = val;
    else if (kunci === 'TEL') hasil.telp.push(val);
    else if (kunci === 'EMAIL') hasil.email.push(val);
    else if (kunci === 'URL') hasil.url = val;
    else if (kunci === 'ADR') hasil.alamat = val.split(';').filter(Boolean).join(', ');
    else if (kunci === 'NOTE') hasil.catatan = val;
  }
  return hasil;
}

export function uraiMecard(raw = '') {
  const s = String(raw || '').trim();
  const m = s.match(/^MECARD:(.*);;?$/i);
  if (!m) return null;
  const hasil = { nama: '', org: '', jabatan: '', telp: [], email: [], url: '', alamat: '', catatan: '' };
  for (const seg of m[1].split(/;(?=[A-Z]+:)/)) {
    const idx = seg.indexOf(':');
    if (idx < 0) continue;
    const k = seg.slice(0, idx).toUpperCase();
    const v = seg.slice(idx + 1).replace(/\\([\\;,:"])/g, '$1').trim();
    if (k === 'N') hasil.nama = v.split(',').reverse().map(x => x.trim()).filter(Boolean).join(' ');
    else if (k === 'ORG') hasil.org = v;
    else if (k === 'TEL') hasil.telp.push(v);
    else if (k === 'EMAIL') hasil.email.push(v);
    else if (k === 'URL') hasil.url = v;
    else if (k === 'ADR') hasil.alamat = v.replace(/,+/g, ', ').trim();
    else if (k === 'NOTE') hasil.catatan = v;
  }
  return hasil.nama || hasil.telp.length || hasil.email.length ? hasil : null;
}

function uraiTanggalIcal(v = '') {
  const s = String(v || '').trim();
  const m = s.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/);
  if (!m) return { tanggal: '', jam: '' };
  const tanggal = `${m[1]}-${m[2]}-${m[3]}`;
  const jam = m[4] ? `${m[4]}:${m[5]}` : '';
  return { tanggal, jam, utc: Boolean(m[7]) };
}

export function uraiEvent(raw = '') {
  const s = String(raw || '').trim();
  const m = s.match(/BEGIN:VEVENT([\s\S]*?)END:VEVENT/i);
  if (!m) return null;
  const baris = m[1].replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n');
  const h = { judul: '', lokasi: '', deskripsi: '', tanggalMulai: '', jamMulai: '', tanggalSelesai: '', jamSelesai: '' };
  for (const b of baris) {
    const idx = b.indexOf(':');
    if (idx < 0) continue;
    const k = b.slice(0, idx).split(';')[0].toUpperCase();
    const v = b.slice(idx + 1).replace(/\\n/gi, '\n').replace(/\\([,;:\\])/g, '$1').trim();
    if (k === 'SUMMARY') h.judul = v;
    else if (k === 'LOCATION') h.lokasi = v;
    else if (k === 'DESCRIPTION') h.deskripsi = v;
    else if (k === 'DTSTART') { const t = uraiTanggalIcal(v); h.tanggalMulai = t.tanggal; h.jamMulai = t.jam; }
    else if (k === 'DTEND') { const t = uraiTanggalIcal(v); h.tanggalSelesai = t.tanggal; h.jamSelesai = t.jam; }
  }
  return h.judul || h.tanggalMulai ? h : null;
}

export function uraiOtpAuth(raw = '') {
  const s = String(raw || '').trim();
  if (!/^otpauth:\/\//i.test(s)) return null;
  try {
    const u = new URL(s);
    const mode = u.hostname.toUpperCase();
    const label = decodeURIComponent(u.pathname.replace(/^\//, ''));
    const issuer = u.searchParams.get('issuer') || (label.includes(':') ? label.split(':')[0] : '');
    const akun = label.includes(':') ? label.split(':').slice(1).join(':').trim() : label;
    return { mode, issuer: issuer.trim(), akun: akun.trim() };
  } catch {
    return { mode: 'TOTP', issuer: '', akun: '' };
  }
}

/* Evaluasi Anti-Quishing untuk URL yang dipindai */
export function auditKeamananUrl(rawUrl = '') {
  const s = String(rawUrl || '').trim();
  const peringatan = [];
  if (SKEMA_BERBAHAYA.test(s)) {
    return { aman: false, diblokir: true, tingkat: 'bahaya', host: '', peringatan: ['Skema tautan berbahaya diblokir otomatis demi keamanan.'] };
  }
  let url;
  try {
    url = new URL(s);
  } catch {
    return { aman: false, diblokir: true, tingkat: 'bahaya', host: '', peringatan: ['Format URL tidak valid.'] };
  }
  if (!/^https?:$/i.test(url.protocol)) {
    return { aman: false, diblokir: true, tingkat: 'bahaya', host: url.hostname, peringatan: [`Protokol "${url.protocol}" tidak diizinkan untuk dibuka langsung.`] };
  }
  const host = url.hostname.toLowerCase();
  if (url.protocol === 'http:') peringatan.push('Tautan tidak terenkripsi (HTTP) — hindari memasukkan kata sandi.');
  if (SHORTENER_HOSTS.has(host) || SHORTENER_HOSTS.has(host.replace(/^www\./, ''))) {
    peringatan.push('Menggunakan pemendek tautan — tujuan asli tersembunyi.');
  }
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || host.startsWith('[')) {
    peringatan.push('Menunjuk langsung ke alamat IP, bukan nama domain resmi.');
  }
  if (host.includes('xn--')) {
    peringatan.push('Mengandung karakter punycode/IDN — periksa ejaan domain dengan teliti (potensi phishing).');
  }
  if (url.username || url.password) {
    peringatan.push('Tautan menyisipkan kredensial (@) yang sering dipakai untuk menyamarkan domain.');
  }
  const tingkat = peringatan.some(p => /punycode|alamat IP|kredensial/i.test(p))
    ? 'tinggi'
    : (peringatan.length ? 'waspada' : 'aman');
  return {
    aman: tingkat === 'aman',
    diblokir: false,
    tingkat,
    host,
    href: url.href,
    peringatan,
  };
}

/* Titik masuk utama: kenali jenis hasil scan & kembalikan struktur kaya + daftar aksi aman */
export function analisisHasilScan(raw = '', { format = 'QR_CODE' } = {}) {
  const isi = String(raw ?? '').trim();
  const fmt = String(format || 'QR_CODE').toUpperCase();
  const isBarcode1D = !['QR_CODE', 'QR', 'DATA_MATRIX', 'AZTEC', 'PDF_417', 'PDF417'].includes(fmt);

  if (!isi) {
    return { jenis: 'teks', kategori: 'teks', label: 'Kosong', format: fmt, raw: '', data: {}, sensitif: false, peringatan: [], aksiUtama: 'salin' };
  }

  /* 1. Skema berbahaya selalu dicegat paling awal */
  if (SKEMA_BERBAHAYA.test(isi)) {
    return {
      jenis: 'berbahaya', kategori: 'url', label: 'Tautan Berbahaya (Diblokir)', format: fmt, raw: isi,
      data: { diblokir: true }, sensitif: true,
      peringatan: ['Skema berbahaya terdeteksi (javascript/data/intent/file). Jangan jalankan isi kode ini.'],
      aksiUtama: 'salin',
    };
  }

  /* 2. 2FA otpauth:// — sensitif, default TIDAK disimpan ke riwayat */
  if (/^otpauth:\/\//i.test(isi)) {
    const otp = uraiOtpAuth(isi);
    return {
      jenis: 'otpauth', kategori: 'teks', label: 'Kunci 2FA (Sensitif)', format: fmt, raw: isi,
      data: otp || {}, sensitif: true, lewatiRiwayatDefault: true,
      peringatan: ['Ini adalah rahasia autentikasi dua langkah (2FA). Demi keamanan, default tidak disimpan ke riwayat Hara.'],
      aksiUtama: 'salin',
    };
  }

  /* 3. QRIS / EMVCo */
  const qris = uraiQris(isi);
  if (qris) {
    const peringatan = qris.crcValid ? [] : ['Checksum CRC16 QRIS tidak cocok — pastikan sumber QR dapat dipercaya.'];
    return {
      jenis: 'qris', kategori: 'qris', label: 'QRIS / Pembayaran', format: fmt, raw: isi,
      data: qris, sensitif: false, peringatan,
      ringkas: `${qris.merchant}${qris.nominal ? ` · Rp ${qris.nominal.toLocaleString('id-ID')}` : ''}`,
      aksiUtama: 'dompet',
    };
  }

  /* 4. Wi-Fi */
  const wifi = uraiWifi(isi);
  if (wifi) {
    return {
      jenis: 'wifi', kategori: 'wifi', label: 'Jaringan Wi-Fi', format: fmt, raw: isi,
      data: wifi, sensitif: Boolean(wifi.sandi),
      peringatan: wifi.enkripsi === 'nopass' ? ['Jaringan Wi-Fi ini terbuka tanpa kata sandi.'] : [],
      ringkas: `${wifi.ssid} (${wifi.enkripsi})`,
      aksiUtama: 'salin_sandi',
    };
  }

  /* 5. Acara Kalender (VEVENT) */
  const ev = uraiEvent(isi);
  if (ev) {
    return {
      jenis: 'event', kategori: 'event', label: 'Acara Kalender', format: fmt, raw: isi,
      data: ev, sensitif: false, peringatan: [],
      ringkas: `${ev.judul || 'Acara'}${ev.tanggalMulai ? ` · ${ev.tanggalMulai}` : ''}`,
      aksiUtama: 'kalender',
    };
  }

  /* 6. Kontak vCard / MECARD */
  const vc = uraiVcard(isi) || uraiMecard(isi);
  if (vc) {
    return {
      jenis: 'vcard', kategori: 'kontak', label: 'Kontak (vCard)', format: fmt, raw: isi,
      data: vc, sensitif: false, peringatan: [],
      ringkas: [vc.nama, vc.telp[0] || vc.email[0]].filter(Boolean).join(' · '),
      aksiUtama: 'unduh_vcf',
    };
  }

  /* 7. URL http/https */
  if (/^https?:\/\/\S+$/i.test(isi)) {
    const audit = auditKeamananUrl(isi);
    return {
      jenis: 'url', kategori: 'url', label: audit.diblokir ? 'URL Diblokir' : 'Tautan Web', format: fmt, raw: isi,
      data: audit, sensitif: false, peringatan: audit.peringatan,
      ringkas: audit.host || isi,
      aksiUtama: audit.diblokir ? 'salin' : 'bookmark',
    };
  }

  /* 8. Telepon */
  const mTel = isi.match(/^tel:([+\d\s()\-*#]+)$/i);
  if (mTel) {
    const nomor = mTel[1].trim();
    return {
      jenis: 'tel', kategori: 'komunikasi', label: 'Nomor Telepon', format: fmt, raw: isi,
      data: { nomor }, sensitif: false, peringatan: [], ringkas: nomor, aksiUtama: 'panggil',
    };
  }

  /* 9. SMS */
  const mSms = isi.match(/^(?:smsto|sms):([^:?\s]+)(?:[:?](?:body=)?([\s\S]*))?$/i);
  if (mSms) {
    const nomor = mSms[1].trim();
    let pesan = mSms[2] || '';
    try { pesan = decodeURIComponent(pesan.replace(/\+/g, ' ')); } catch { /* biar mentah */ }
    return {
      jenis: 'sms', kategori: 'komunikasi', label: 'Pesan SMS', format: fmt, raw: isi,
      data: { nomor, pesan }, sensitif: false, peringatan: [], ringkas: nomor, aksiUtama: 'sms',
    };
  }

  /* 10. Email (mailto: atau MATMSG:) */
  if (/^mailto:/i.test(isi)) {
    let alamat = '';
    let subjek = '';
    let tubuh = '';
    try {
      const u = new URL(isi);
      alamat = decodeURIComponent(u.pathname || '');
      subjek = u.searchParams.get('subject') || '';
      tubuh = u.searchParams.get('body') || '';
    } catch {
      alamat = isi.replace(/^mailto:/i, '').split('?')[0];
    }
    return {
      jenis: 'email', kategori: 'komunikasi', label: 'Alamat Email', format: fmt, raw: isi,
      data: { alamat, subjek, tubuh }, sensitif: false, peringatan: [], ringkas: alamat, aksiUtama: 'email',
    };
  }
  const mMat = isi.match(/^MATMSG:(.*);;?$/i);
  if (mMat) {
    const to = (mMat[1].match(/TO:([^;]+)/i) || [])[1] || '';
    const sub = (mMat[1].match(/SUB:([^;]+)/i) || [])[1] || '';
    const body = (mMat[1].match(/BODY:([^;]+)/i) || [])[1] || '';
    return {
      jenis: 'email', kategori: 'komunikasi', label: 'Alamat Email', format: fmt, raw: isi,
      data: { alamat: to, subjek: sub, tubuh: body }, sensitif: false, peringatan: [], ringkas: to, aksiUtama: 'email',
    };
  }

  /* 11. Geo / Lokasi */
  const mGeo = isi.match(/^geo:(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)(?:,\s*-?\d+(?:\.\d+)?)?(?:\?(.*))?$/i);
  if (mGeo) {
    let label = '';
    if (mGeo[3]) {
      try { label = new URLSearchParams(mGeo[3]).get('q') || ''; } catch { label = ''; }
    }
    return {
      jenis: 'geo', kategori: 'lokasi', label: 'Koordinat Lokasi', format: fmt, raw: isi,
      data: { lat: Number(mGeo[1]), lng: Number(mGeo[2]), label }, sensitif: false, peringatan: [],
      ringkas: `${mGeo[1]}, ${mGeo[2]}${label ? ` · ${label}` : ''}`,
      aksiUtama: 'peta',
    };
  }

  /* 12. Barcode Produk / Buku ISBN */
  const hanyaDigit = /^\d+$/.test(isi);
  const cekGs1 = (['EAN_13', 'EAN_8', 'UPC_A', 'ITF', 'ITF_14'].includes(fmt) || (isBarcode1D && hanyaDigit))
    ? cekDigitGs1Valid(isi)
    : null;
  if (hanyaDigit && (isi.length === 13 && (isi.startsWith('978') || isi.startsWith('979')))) {
    return {
      jenis: 'isbn', kategori: 'barcode', label: 'Buku (ISBN-13)', format: fmt === 'QR_CODE' ? 'EAN_13' : fmt, raw: isi,
      data: { isbn: isi, checkValid: cekDigitGs1Valid(isi) }, sensitif: false,
      peringatan: cekDigitGs1Valid(isi) ? [] : ['Check digit ISBN tidak sesuai — periksa kembali hasil pindai.'],
      ringkas: `ISBN ${isi}`,
      aksiUtama: 'catatan',
    };
  }
  if (isBarcode1D) {
    return {
      jenis: 'barcode', kategori: 'barcode', label: `Barcode ${fmt.replace(/_/g, '-')}`, format: fmt, raw: isi,
      data: { kode: isi, checkValid: cekGs1 }, sensitif: false,
      peringatan: cekGs1 === false ? ['Check digit barcode tidak cocok — coba pindai ulang dengan cahaya lebih terang.'] : [],
      ringkas: `${fmt.replace(/_/g, '-')}: ${isi}`,
      aksiUtama: 'salin',
    };
  }

  /* 13. Teks bebas */
  return {
    jenis: 'teks', kategori: 'teks', label: 'Teks', format: fmt, raw: isi,
    data: { panjang: isi.length }, sensitif: false, peringatan: [],
    ringkas: isi.length > 72 ? `${isi.slice(0, 72)}…` : isi,
    aksiUtama: 'catatan',
  };
}

/* ── Pembangun Payload Standar untuk QR Generator ── */
export function bangunPayloadWifi({ ssid = '', sandi = '', enkripsi = 'WPA', tersembunyi = false } = {}) {
  const s = escapeWifi(String(ssid || '').trim());
  if (!s) return '';
  const enc = ['WPA', 'WEP', 'nopass'].includes(enkripsi) ? enkripsi : 'WPA';
  const p = enc === 'nopass' ? '' : escapeWifi(String(sandi || ''));
  return `WIFI:T:${enc};S:${s};P:${p};H:${tersembunyi ? 'true' : 'false'};;`;
}

export function bangunPayloadVcard({ nama = '', org = '', jabatan = '', telp = '', email = '', url = '', alamat = '', catatan = '' } = {}) {
  const esc = v => String(v || '').replace(/([,;\\])/g, '\\$1').replace(/\r?\n/g, '\\n').trim();
  const baris = ['BEGIN:VCARD', 'VERSION:3.0'];
  const n = String(nama || '').trim();
  if (!n && !telp && !email) return '';
  baris.push(`FN:${esc(n || telp || email)}`);
  if (n) {
    const bagian = n.split(/\s+/);
    const depan = bagian[0] || '';
    const belakang = bagian.slice(1).join(' ');
    baris.push(`N:${esc(belakang)};${esc(depan)};;;`);
  }
  if (org) baris.push(`ORG:${esc(org)}`);
  if (jabatan) baris.push(`TITLE:${esc(jabatan)}`);
  if (telp) baris.push(`TEL;TYPE=CELL:${String(telp).trim()}`);
  if (email) baris.push(`EMAIL:${String(email).trim()}`);
  if (url) baris.push(`URL:${String(url).trim()}`);
  if (alamat) baris.push(`ADR:;;${esc(alamat)};;;;`);
  if (catatan) baris.push(`NOTE:${esc(catatan)}`);
  baris.push('END:VCARD');
  return baris.join('\r\n');
}

export function bangunPayloadEvent({ judul = '', tanggalMulai = '', jamMulai = '', tanggalSelesai = '', jamSelesai = '', lokasi = '', deskripsi = '' } = {}) {
  const fmtDt = (tgl, jam) => {
    const d = String(tgl || '').replace(/-/g, '');
    if (!/^\d{8}$/.test(d)) return '';
    const t = String(jam || '').replace(/[:.]/g, '');
    if (/^\d{4}$/.test(t)) return `${d}T${t}00`;
    return d;
  };
  const dtStart = fmtDt(tanggalMulai, jamMulai);
  if (!String(judul || '').trim() || !dtStart) return '';
  const dtEnd = fmtDt(tanggalSelesai || tanggalMulai, jamSelesai);
  const esc = v => String(v || '').replace(/([,;\\])/g, '\\$1').replace(/\r?\n/g, '\\n').trim();
  const baris = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Hara//QR Toolkit//ID',
    'BEGIN:VEVENT',
    `SUMMARY:${esc(judul)}`,
    dtStart.includes('T') ? `DTSTART:${dtStart}` : `DTSTART;VALUE=DATE:${dtStart}`,
  ];
  if (dtEnd) baris.push(dtEnd.includes('T') ? `DTEND:${dtEnd}` : `DTEND;VALUE=DATE:${dtEnd}`);
  if (lokasi) baris.push(`LOCATION:${esc(lokasi)}`);
  if (deskripsi) baris.push(`DESCRIPTION:${esc(deskripsi)}`);
  baris.push('END:VEVENT', 'END:VCALENDAR');
  return baris.join('\r\n');
}

export function bangunPayloadEmail({ alamat = '', subjek = '', tubuh = '' } = {}) {
  const to = String(alamat || '').trim();
  if (!to) return '';
  const q = new URLSearchParams();
  if (subjek) q.set('subject', subjek);
  if (tubuh) q.set('body', tubuh);
  const qs = q.toString();
  return `mailto:${to}${qs ? `?${qs}` : ''}`;
}

export function bangunPayloadSms({ nomor = '', pesan = '' } = {}) {
  const n = String(nomor || '').trim();
  if (!n) return '';
  return `smsto:${n}:${String(pesan || '')}`;
}

export function bangunPayloadGeo({ lat = '', lng = '', label = '' } = {}) {
  const la = Number(lat);
  const lo = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(lo)) return '';
  const base = `geo:${la.toFixed(6)},${lo.toFixed(6)}`;
  return label ? `${base}?q=${encodeURIComponent(String(label).trim())}` : base;
}

export function buatFileVcf(kontak = {}) {
  return bangunPayloadVcard(kontak);
}
