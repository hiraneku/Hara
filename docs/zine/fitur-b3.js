/* Studio Zine & Komik — Logika Murni Batch 3 (0 DOM, 100% offline):
   - #11 Jembatan Catatan Hara / Ritme → Storyboard Komik otomatis
   - #12 Ringkasan proyek untuk Asisten Hara (zine_ringkas)
   - #13 Generator arsip ZIP Stored murni untuk ekspor komik universal (.cbz) */

/* ── CRC-32 standar IEEE 802.3 untuk arsip ZIP/.cbz ── */
const TABEL_CRC = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();

export function hitungCrc32(bytes) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = TABEL_CRC[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function tulisU16(v, o, n) { v.setUint16(o, n & 0xFFFF, true); }
function tulisU32(v, o, n) { v.setUint32(o, n >>> 0, true); }

/**
 * Generator ZIP Stored (method 0, tanpa kompresi ulang JPEG) murni tanpa library luar.
 * files: [{ name: '001.jpg', bytes: Uint8Array }]
 */
export function bangunZipStored(files) {
  const enc = new TextEncoder();
  const valid = (Array.isArray(files) ? files : []).filter(f => f?.name && f?.bytes instanceof Uint8Array);
  if (!valid.length) throw new Error('Tidak ada berkas untuk arsip CBZ');

  const lokalParts = [];
  const cdParts = [];
  let offset = 0;

  for (const f of valid) {
    const nama = enc.encode(f.name);
    const crc = hitungCrc32(f.bytes);
    const sz = f.bytes.length;

    const lfh = new Uint8Array(30 + nama.length);
    const lv = new DataView(lfh.buffer);
    tulisU32(lv, 0, 0x04034B50); // Local file header signature
    tulisU16(lv, 4, 20);         // version needed
    tulisU16(lv, 6, 0x0800);     // UTF-8 filename flag
    tulisU16(lv, 8, 0);          // method = stored
    tulisU16(lv, 10, 0);         // mod time
    tulisU16(lv, 12, 0x5421);    // mod date
    tulisU32(lv, 14, crc);
    tulisU32(lv, 18, sz);
    tulisU32(lv, 22, sz);
    tulisU16(lv, 26, nama.length);
    tulisU16(lv, 28, 0);
    lfh.set(nama, 30);

    lokalParts.push(lfh, f.bytes);

    const cdh = new Uint8Array(46 + nama.length);
    const cv = new DataView(cdh.buffer);
    tulisU32(cv, 0, 0x02014B50); // Central directory signature
    tulisU16(cv, 4, 20);
    tulisU16(cv, 6, 20);
    tulisU16(cv, 8, 0x0800);     // UTF-8 filename flag
    tulisU16(cv, 10, 0);
    tulisU16(cv, 12, 0);
    tulisU16(cv, 14, 0x5421);
    tulisU32(cv, 16, crc);
    tulisU32(cv, 20, sz);
    tulisU32(cv, 24, sz);
    tulisU16(cv, 28, nama.length);
    tulisU16(cv, 30, 0);
    tulisU16(cv, 32, 0);
    tulisU16(cv, 34, 0);
    tulisU16(cv, 36, 0);
    tulisU32(cv, 38, 0);
    tulisU32(cv, 42, offset);
    cdh.set(nama, 46);
    cdParts.push(cdh);

    offset += lfh.length + sz;
  }

  const cdStart = offset;
  const cdSize = cdParts.reduce((s, b) => s + b.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  tulisU32(ev, 0, 0x06054B50); // End of central directory
  tulisU16(ev, 4, 0);
  tulisU16(ev, 6, 0);
  tulisU16(ev, 8, valid.length);
  tulisU16(ev, 10, valid.length);
  tulisU32(ev, 12, cdSize);
  tulisU32(ev, 16, cdStart);
  tulisU16(ev, 20, 0);

  const total = cdStart + cdSize + eocd.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const p of [...lokalParts, ...cdParts, eocd]) { out.set(p, pos); pos += p.length; }
  return out;
}

/* ── #11 Storyboard dari Teks / Catatan / Refleksi Ritme ── */
export function bangunStoryboardDariTeks(judul, teks, buatHalamanFn, buatBalonFn) {
  const bersihJudul = String(judul || 'Storyboard Baru').trim().slice(0, 80) || 'Storyboard Baru';
  const kalimat = String(teks || '')
    .split(/[\n]+|(?<=[.!?]["”']?)\s+/)
    .map(x => x.replace(/^[•\-*]\s*/, '').trim())
    .filter(x => x.length >= 3)
    .slice(0, 18);

  const halaman = [];
  const sampul = buatHalamanFn('penuh', 'sampul');
  sampul.judulCover = bersihJudul;
  sampul.subjudulCover = `${Math.max(1, Math.ceil(kalimat.length / 3))} halaman storyboard`;
  halaman.push(sampul);

  if (!kalimat.length) {
    const h = buatHalamanFn('tiga', 'isi');
    h.balon.push(buatBalonFn('narasi', { teks: 'Babak 1…', x: 0.5, y: 0.14 }));
    halaman.push(h);
    return halaman;
  }

  for (let i = 0; i < kalimat.length; i += 3) {
    const chunk = kalimat.slice(i, i + 3);
    const lay = chunk.length === 1 ? 'penuh' : (chunk.length === 2 ? 'duav' : 'tiga');
    const h = buatHalamanFn(lay, 'isi');
    const posisiY = chunk.length === 1 ? [0.5] : (chunk.length === 2 ? [0.22, 0.72] : [0.16, 0.62, 0.78]);
    const posisiX = chunk.length === 3 ? [0.5, 0.28, 0.74] : [0.5, 0.5];
    chunk.forEach((line, idx) => {
      const jenis = /^["“].+["”]$/.test(line) ? 'dialog' : (/[!]{1,}$/.test(line) && line.length < 32 ? 'teriak' : 'narasi');
      h.balon.push(buatBalonFn(jenis, {
        teks: line.slice(0, 140),
        x: posisiX[idx] ?? 0.5,
        y: posisiY[idx] ?? 0.5,
      }));
    });
    halaman.push(h);
  }
  return halaman;
}

/* ── #12 Ringkasan Proyek untuk Asisten Hara ── */
export function jawabTanyaZine(proyek) {
  if (!proyek || !Array.isArray(proyek.halaman)) return 'Belum ada proyek Studio Zine & Komik aktif.';
  let totalPanel = 0, terisi = 0, totalBalon = 0;
  for (const h of proyek.halaman) {
    totalPanel += h.panel?.length || 0;
    terisi += (h.panel || []).filter(p => !!p.src).length;
    totalBalon += h.balon?.length || 0;
  }
  return `Proyek Zine "${proyek.judul}"${proyek.edisi ? ` (${proyek.edisi})` : ''}: ${proyek.halaman.length} halaman, ${terisi}/${totalPanel} panel terisi gambar, ${totalBalon} balon/SFX, rasio ${proyek.rasio}, arah baca ${proyek.arahBaca || 'ltr'}.`;
}
