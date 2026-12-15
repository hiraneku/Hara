/* Dompet Pribadi — Logika Murni Batch 3 (0 DOM, 100% offline):
   - #13 Multi-Mata Uang per Transaksi (kurs manual offline) & Wizard Impor CSV Fleksibel
   - #14 Ekstraksi daftar item OCR struk & Ringkasan Bulanan Markdown siap salin/Catatan */

export const KURS_BAWAAN_IDR = Object.freeze({
  IDR: 1,
  USD: 16000,
  JPY: 105,
  EUR: 17300,
  SGD: 11900,
  MYR: 3600,
});

export function normalisasiKursManual(mentah) {
  const hasil = { ...KURS_BAWAAN_IDR };
  if (mentah && typeof mentah === 'object') {
    for (const [k, v] of Object.entries(mentah)) {
      const kode = String(k || '').toUpperCase();
      const num = Number(v);
      if (kode in hasil && Number.isFinite(num) && num > 0) {
        hasil[kode] = Math.round(num * 10000) / 10000;
      }
    }
  }
  hasil.IDR = 1;
  return hasil;
}

/**
 * Konversi nominal dari mata uang asal transaksi ke mata uang dasar Dompet
 * menggunakan tabel kurs berbasis IDR yang dapat diatur manual 100% offline.
 */
export function konversiKeDasar(nominal, mataUangAsal, mataUangDasar, kursManual = KURS_BAWAAN_IDR) {
  const nom = Number(nominal);
  if (!Number.isFinite(nom) || nom <= 0) return 0;
  const asal = String(mataUangAsal || mataUangDasar || 'IDR').toUpperCase();
  const dasar = String(mataUangDasar || 'IDR').toUpperCase();
  if (asal === dasar) return Math.round(nom * 100) / 100;
  const kurs = normalisasiKursManual(kursManual);
  const nilaiIDR = nom * (kurs[asal] || 1);
  const hasil = nilaiIDR / (kurs[dasar] || 1);
  return Math.round(hasil * 100) / 100;
}

/* ── #13 Wizard Impor CSV Fleksibel (bank / e-wallet / Hara) ── */
function pecahBarisCsvWizard(baris, delim = ',') {
  const out = [];
  let isi = '', kutip = false;
  for (let i = 0; i < baris.length; i++) {
    const ch = baris[i];
    if (kutip) {
      if (ch === '"' && baris[i + 1] === '"') { isi += '"'; i++; }
      else if (ch === '"') kutip = false;
      else isi += ch;
    } else {
      if (ch === '"') kutip = true;
      else if (ch === delim) { out.push(isi); isi = ''; }
      else isi += ch;
    }
  }
  out.push(isi);
  return out;
}

export function parseTabelCsv(teksCsv) {
  const bersih = String(teksCsv || '').replace(/^\uFEFF/, '');
  const baris = bersih.split(/\r?\n/).filter(b => b.trim());
  if (baris.length < 2) return { header: [], rows: [] };
  const sepKoma = (baris[0].match(/,/g) || []).length;
  const sepTitikKoma = (baris[0].match(/;/g) || []).length;
  const delim = sepTitikKoma > sepKoma ? ';' : ',';
  const header = pecahBarisCsvWizard(baris[0], delim).map(h => h.trim());
  const rows = baris.slice(1).map(b => pecahBarisCsvWizard(b, delim).map(c => c.trim()));
  return { header, rows };
}

export function deteksiPemetaanCsv(header = []) {
  const cari = (re) => header.findIndex(h => re.test(String(h || '').toLowerCase()));
  return {
    tanggal: cari(/^(tanggal|tgl|date|waktu|tx_date|posting)$/),
    judul: cari(/^(judul|deskripsi|keterangan|uraian|description|merchant|title|detail|nama|memo)$/),
    nominal: cari(/^(nominal|jumlah|amount|nilai|total|value)$/),
    debet: cari(/^(debet|debit|keluar|outflow|withdrawal)$/),
    kredit: cari(/^(kredit|credit|masuk|inflow|deposit)$/),
    tipe: cari(/^(tipe|jenis|type|db\/cr|arah)$/),
    kategori: cari(/^(kategori|category|pos)$/),
    tag: cari(/^(tag|tags|label)$/),
    catatan: cari(/^(catatan|note|notes|referensi|ref)$/),
    akun: cari(/^(akun|kantong|rekening|account|dompet)$/),
    akunTujuan: cari(/^(akun_tujuan|tujuan|to_account)$/),
  };
}

function uraiNominalSel(raw) {
  const s = String(raw || '').replace(/rp\.?|idr|\s/gi, '');
  if (!s) return NaN;
  const neg = /^\(.*\)$/.test(s) || s.startsWith('-');
  const t = s.replace(/[()+]/g, '').replace(/^-/, '');
  let norm = t;
  if (t.includes('.') && t.includes(',')) {
    norm = t.lastIndexOf(',') > t.lastIndexOf('.') ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  } else if ((t.match(/\./g) || []).length > 1) {
    norm = t.replace(/\./g, '');
  } else if ((t.match(/,/g) || []).length > 1) {
    norm = t.replace(/,/g, '');
  } else if (t.includes(',') && t.split(',')[1].length <= 2) {
    norm = t.replace(',', '.');
  } else {
    norm = t.replace(/[.,](?=\d{3}$)/g, '');
  }
  const n = Number(norm);
  if (!Number.isFinite(n) || n === 0) return NaN;
  return neg ? -Math.abs(n) : Math.abs(n);
}

function normalTanggalSel(raw, fallbackISO) {
  const s = String(raw || '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](20\d{2})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return fallbackISO;
}

function lepasFormulaCsv(s) {
  return String(s || '').replace(/^'(?=[=+\-@\t\r])/, '');
}

export function bangunPratinjauImporCsv(teksCsv, peta, existingTx = [], hariIniISO = '', fnDeteksiKat = null, fnDup = null) {
  const { header, rows } = parseTabelCsv(teksCsv);
  if (!header.length || !rows.length) return { header, kandidat: [] };
  const pm = peta || deteksiPemetaanCsv(header);
  const kandidat = [];

  for (let i = 0; i < Math.min(rows.length, 500); i++) {
    const r = rows[i];
    let nominal = NaN;
    let tipe = 'keluar';

    if (pm.nominal >= 0 && String(r[pm.nominal] || '').trim()) {
      const mentahNom = String(r[pm.nominal] || '').trim();
      const n = uraiNominalSel(mentahNom);
      if (Number.isFinite(n)) {
        nominal = Math.abs(n);
        if (n < 0) tipe = 'keluar';
        else if (/^\+/.test(mentahNom)) tipe = 'masuk';
      }
    }
    if (!Number.isFinite(nominal) || nominal <= 0) {
      const deb = pm.debet >= 0 ? uraiNominalSel(r[pm.debet]) : NaN;
      const kre = pm.kredit >= 0 ? uraiNominalSel(r[pm.kredit]) : NaN;
      if (Number.isFinite(kre) && Math.abs(kre) > 0) { nominal = Math.abs(kre); tipe = 'masuk'; }
      else if (Number.isFinite(deb) && Math.abs(deb) > 0) { nominal = Math.abs(deb); tipe = 'keluar'; }
    }
    if (!Number.isFinite(nominal) || nominal <= 0) continue;

    if (pm.tipe >= 0) {
      const tv = String(r[pm.tipe] || '').toLowerCase();
      if (/masuk|credit|cr|in|income/.test(tv)) tipe = 'masuk';
      else if (/transfer|trf/.test(tv)) tipe = 'transfer';
      else if (/keluar|debit|db|out|expense/.test(tv)) tipe = 'keluar';
    }

    const judul = lepasFormulaCsv(pm.judul >= 0 ? r[pm.judul] : '').trim().slice(0, 80) || 'Impor CSV';
    const tanggal = normalTanggalSel(pm.tanggal >= 0 ? r[pm.tanggal] : '', hariIniISO);
    const katRaw = (pm.kategori >= 0 ? r[pm.kategori] : '').trim().toLowerCase();
    const det = katRaw || (fnDeteksiKat ? fnDeteksiKat(judul, tipe === 'masuk' ? 'masuk' : 'keluar').kategori : (tipe === 'masuk' ? 'lainnya_masuk' : 'lainnya'));
    const tx = {
      tipe,
      nominal: Math.round(nominal * 100) / 100,
      judul,
      tanggal,
      kategori: tipe === 'transfer' ? 'transfer' : det,
      akunId: pm.akun >= 0 ? (r[pm.akun] || '').trim() : '',
      akunTujuanId: pm.akunTujuan >= 0 ? (r[pm.akunTujuan] || '').trim() : '',
      tags: pm.tag >= 0 ? lepasFormulaCsv(r[pm.tag]) : '',
      catatan: lepasFormulaCsv(pm.catatan >= 0 ? r[pm.catatan] : '').trim(),
    };
    const duplikat = fnDup ? !!fnDup(existingTx, tx) : false;
    kandidat.push({ idx: i, tx, duplikat, pilih: !duplikat });
  }
  return { header, pemetaan: pm, kandidat };
}

/* ── #14 Ekstraksi Daftar Item dari Teks OCR Struk ── */
export function ekstrakItemStrukDariTeks(teksOcr, fnUraiAngka) {
  const baris = String(teksOcr || '').split(/\r?\n/).map(b => b.trim()).filter(Boolean);
  const items = [];
  const reSkip = /\b(grand\s*total|sub\s*total|total|tunai|cash|kembalian|change|ppn|tax|pajak|diskon|discount|terima\s*kasih|thank|no\.?\s*struk|kasir|tgl|date)\b/i;
  const reItem = /^(.{2,36}?)\s+(?:(\d{1,2})\s*[xX×]\s*)?(?:rp\.?|idr|\$|¥|€|rm)?\s*(\d[\d.,]{2,})\s*$/;

  for (const b of baris) {
    if (reSkip.test(b)) continue;
    const m = b.match(reItem);
    if (!m) continue;
    const nama = m[1].replace(/[-–—:.]+$/, '').trim();
    if (!nama || !/[a-zA-Z]{2,}/.test(nama)) continue;
    const qty = m[2] ? Math.max(1, Number(m[2])) : 1;
    const harga = fnUraiAngka ? fnUraiAngka(m[3]) : Number(m[3].replace(/[.,]/g, ''));
    if (!Number.isFinite(harga) || harga <= 0) continue;
    items.push({ nama: nama.slice(0, 48), qty, harga: Math.round(harga * 100) / 100 });
    if (items.length >= 20) break;
  }
  return items;
}

/* ── #14 Ringkasan Bulanan Markdown Siap Salin / Kirim ke Catatan Hara ── */
export function bangunRingkasanMarkdown(data, ring, periode, sts, fmtFn) {
  const f = fmtFn || (n => String(n));
  const baris = [
    `# Ringkasan Dompet — ${ring.bulan}`,
    periode ? `Periode: ${periode.mulai} s.d. ${periode.akhir}` : '',
    '',
    `- **Pemasukan:** ${f(ring.masuk)}`,
    `- **Pengeluaran:** ${f(ring.keluar)}`,
    `- **Saldo Bersih:** ${f(ring.saldo)}`,
    ring.savingsRate !== null ? `- **Rasio Tabung:** ${ring.savingsRate}%` : '',
    sts?.tersedia ? `- **Safe-to-Spend / hari:** ${f(Math.max(0, sts.perHari))} (${sts.sisaHari} hr tersisa)` : '',
    '',
  ];
  if (ring.kategoriUrut?.length) {
    baris.push('## Kategori Pengeluaran Teratas');
    for (const k of ring.kategoriUrut.slice(0, 5)) {
      baris.push(`- ${k.label}: ${f(k.total)} (${k.persen}%)`);
    }
    baris.push('');
  }
  const subAktif = (data?.langganan || []).filter(s => s.aktif !== false);
  if (subAktif.length) {
    baris.push(`## Langganan Aktif (${subAktif.length})`);
    for (const s of subAktif.slice(0, 6)) {
      baris.push(`- ${s.nama} — ${f(s.nominal)}/${s.siklus} (jatuh tempo ${s.jatuhTempo})`);
    }
    baris.push('');
  }
  return baris.filter(Boolean).join('\n').trim();
}
