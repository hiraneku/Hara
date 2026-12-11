/* Pengujian Gelombang 3 Notes V2 (Power-User):
   3.1 Sensitivitas tekanan stylus pada sketsa vektor
   3.2 Live preview & keypad simbol matematika berkategori
   3.3 PDF gulir kontinu vertikal + pinch-to-zoom 2 jari
   3.4 Indeksasi teks OCR ke pencarian global + lompat & sorot blok cocok
   3.5 SRS SM-2 ringan di Persiapan Ujian
   3.6 Syntax highlight kode (Mode Baca), waveform memo suara, & penjangkaran stiker Hamoji ke data-bid */

import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

let okN = 0, failN = 0;
function ok(nama, cond, info = '') {
  if (cond) { okN++; console.log('  OK ', nama); }
  else { failN++; console.error('  GAGAL', nama, info); }
}

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"><div class="ed"><div id="doc" class="ed-doc" contenteditable="true"></div><div id="hamoji-stickers-layer"></div></div></div><div id="pop" hidden></div><div id="toast"></div></body></html>', {
  url: 'https://hara.local/',
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.Event = dom.window.Event;
globalThis.MouseEvent = dom.window.MouseEvent;
globalThis.CustomEvent = dom.window.CustomEvent;
try { Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true }); } catch {}

const root = resolve(process.cwd(), 'docs');

/* ════════ 3.1 Sketsa vektor & tekanan stylus ════════ */
console.log('— 3.1 Tekanan stylus & sketsa vektor —');
{
  const { bacaGoresan, serialGoresan, lebarDenganTekanan } = await import(resolve(root, 'notes/editor/goresan.js'));
  const wTipis = lebarDenganTekanan(4, 0.1);
  const wNormal = lebarDenganTekanan(4, 0.5);
  const wTebal = lebarDenganTekanan(4, 1.0);
  ok('3.1a lebarDenganTekanan meningkat monoton (tipis < normal < tebal)',
    wTipis < wNormal && wNormal < wTebal, `${wTipis} / ${wNormal} / ${wTebal}`);

  const str = serialGoresan({
    goresan: [{
      alat: 'pena', gaya: 'tinta', warna: '#111827', ukuran: 4,
      pts: [{ x: 10, y: 20, p: 0.2 }, { x: 30, y: 40, p: 0.9 }],
    }, {
      alat: 'pena', gaya: 'tinta', warna: '#111827', ukuran: 4,
      pts: [{ x: 5, y: 5 }, { x: 15, y: 15 }],
    }],
  });
  const hasil = bacaGoresan(str);
  ok('3.1b round-trip goresan mempertahankan tekanan p per titik',
    hasil && hasil.goresan.length === 2 && hasil.goresan[0].pts[0].p === 0.2 && hasil.goresan[0].pts[1].p === 0.9,
    JSON.stringify(hasil && hasil.goresan[0]));
  ok('3.1c titik lama tanpa p tetap kompatibel (tidak menambah key p)',
    hasil && hasil.goresan[1].pts[0].p === undefined);

  const srcSketsa = readFileSync(resolve(root, 'notes/editor/sketsa.js'), 'utf8');
  ok('3.1d sketsa.js punya toggle #sk-tekanan dan pembacaan e.pressure',
    srcSketsa.includes('id="sk-tekanan"') && srcSketsa.includes('e.pressure'));
}

/* ════════ 3.2 Live preview & keypad matematika ════════ */
console.log('— 3.2 Live preview & keypad matematika —');
{
  const { renderRumusMatematika, bukaDialogRumus } = await import(resolve(root, 'notes/editor/blok-generasi-baru.js'));
  const hAkar = renderRumusMatematika('\\sqrt[3]{27} + \\binom{n}{k} + \\vec{v} + \\overline{x}');
  ok('3.2a renderRumusMatematika mendukung akar-n, binomial, vektor, overline',
    hAkar.includes('ms-n') && hAkar.includes('math-binom') && hAkar.includes('math-vec') && hAkar.includes('math-over'),
    hAkar);

  const hMat = renderRumusMatematika('\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix} \\lim_{x \\to 0}');
  ok('3.2b renderRumusMatematika merender pmatrix berkurung & limit panah',
    hMat.includes('math-mat') && hMat.includes('math-delim') && hMat.includes('→'),
    hMat);

  const hXss = renderRumusMatematika('<script>alert(1)</script>');
  ok('3.2c renderRumusMatematika aman XSS', !hXss.includes('<script>'));

  bukaDialogRumus(null);
  const pop = document.getElementById('pop');
  const tabs = pop.querySelectorAll('[data-math-kat]');
  ok('3.2d dialog rumus menampilkan 3 kategori keypad', tabs.length === 3);

  /* Klik sisip pecahan \frac{}{} → kursor masuk otomatis di dalam {} pertama */
  const btnFrac = Array.from(pop.querySelectorAll('[data-math-ins]')).find(b => b.dataset.mathIns === '\\frac{}{}');
  const inp = pop.querySelector('#math-inp');
  btnFrac.click();
  ok('3.2e sisip \\frac{}{} menempatkan kursor di dalam {} pertama',
    inp.value === '\\frac{}{}' && inp.selectionStart === 6,
    `val=${inp.value} sel=${inp.selectionStart}`);

  /* Ganti tab ke Yunani & Matriks */
  pop.querySelector('[data-math-kat="yunani"]').click();
  const btnAlpha = Array.from(pop.querySelectorAll('[data-math-ins]')).find(b => b.dataset.mathIns === '\\alpha');
  ok('3.2f berpindah tab keypad memuat tombol matriks & Yunani', !!btnAlpha);
}

/* ════════ 3.3 PDF gulir kontinu + pinch-to-zoom ════════ */
console.log('— 3.3 PDF gulir kontinu + pinch-to-zoom —');
{
  const { hitungSkalaPinch } = await import(resolve(root, 'notes/pdf/penampil.js'));
  ok('3.3a hitungSkalaPinch memperbesar secara proporsional', hitungSkalaPinch(1.0, 100, 150) === 1.5);
  ok('3.3b hitungSkalaPinch menjepit batas bawah 0.5x', hitungSkalaPinch(1.0, 200, 40) === 0.5);
  ok('3.3c hitungSkalaPinch menjepit batas atas 3.0x', hitungSkalaPinch(2.0, 100, 250) === 3);

  const srcPdf = readFileSync(resolve(root, 'notes/pdf/penampil.js'), 'utf8');
  ok('3.3d penampil.js memiliki tombol mode Kontinu, IntersectionObserver slot, & pinch handler',
    srcPdf.includes('data-pdf="kontinu"') && srcPdf.includes('tampilkanKontinu') && srcPdf.includes('pasangPinchDanScrollKontinu'));
}

/* ════════ 3.4 Indeksasi OCR + lompat & sorot blok cocok ════════ */
console.log('— 3.4 Indeksasi OCR & lompat ke blok cocok —');
{
  const { simpanIndeksOcr, bacaTeksOcrBlob, teksOcrCatatan, hapusIndeksOcr, _resetCacheOcrIndeks } =
    await import(resolve(root, 'notes/ocr/ocr-indeks.js'));
  const { entriDariCatatan, catatanCocok, pecahKueri, cariBlokCocok } =
    await import(resolve(root, 'notes/cari.js'));
  const { rowFor } = await import(resolve(root, 'notes/views/row.js'));

  localStorage.clear();
  _resetCacheOcrIndeks();
  simpanIndeksOcr('blob-pdf-bio', { 1: 'Proses fotosintesis terjadi pada klorofil daun.', 2: 'Reaksi terang di tilakoid.' });
  ok('3.4a simpanIndeksOcr & bacaTeksOcrBlob sinkron',
    bacaTeksOcrBlob('blob-pdf-bio').includes('klorofil') && bacaTeksOcrBlob('blob-pdf-bio').includes('tilakoid'));

  const notePdf = {
    id: 'n-bio',
    title: 'Catatan Biologi',
    updatedAt: Date.now(),
    blocks: [
      { id: 'b-intro', type: 'p', content: 'Ringkasan bab 1', meta: {} },
      { id: 'b-pdf1', type: 'file', content: '', meta: { blobId: 'blob-pdf-bio', name: 'Biologi.pdf', mime: 'application/pdf' } },
    ],
  };
  ok('3.4b teksOcrCatatan mengumpulkan teks OCR dari lampiran PDF', teksOcrCatatan(notePdf).includes('klorofil'));
  const entri = entriDariCatatan(notePdf);
  ok('3.4c entriDariCatatan menggabungkan teks OCR dan menandai has:ocr',
    entri.teks.includes('klorofil') && entri.has.includes('ocr'));
  ok('3.4d catatanCocok menemukan catatan lewat kata dari hasil OCR PDF',
    catatanCocok(notePdf, pecahKueri('klorofil')) && catatanCocok(notePdf, pecahKueri('has:ocr')));

  const cocok = cariBlokCocok(notePdf, ['tilakoid']);
  ok('3.4e cariBlokCocok mengembalikan bid blok PDF dengan sumber="ocr"',
    cocok && cocok.bid === 'b-pdf1' && cocok.sumber === 'ocr' && cocok.cuplikan.includes('tilakoid'),
    JSON.stringify(cocok));

  const htmlRow = rowFor(notePdf, null, { sorot: ['tilakoid'], cocokBlok: cocok });
  ok('3.4f rowFor menempelkan data-open-bid dan badge OCR untuk lompat blok',
    htmlRow.includes('data-open-bid="b-pdf1"') && htmlRow.includes('tg-ocr'));

  hapusIndeksOcr('blob-pdf-bio');
  ok('3.4g hapusIndeksOcr membersihkan entri', bacaTeksOcrBlob('blob-pdf-bio') === '');
}

/* ════════ 3.5 SRS SM-2 di Persiapan Ujian ════════ */
console.log('— 3.5 SRS SM-2 di Persiapan Ujian —');
{
  const {
    buatRuang, tambahSoal, catatNilaiSoalSrs, soalJatuhTempo,
    antrianLatihanSrs, statistikSrsRuang, labelIntervalSrs, normalizeUjian,
  } = await import(resolve(root, 'notes/ujian-murni.js'));

  const t0 = 1_700_000_000_000;
  const r = buatRuang({ nama: 'UTS Kimia', id: 'u1', sekarang: t0 }).ruang;
  tambahSoal(r, { pertanyaan: 'Rumus air?', jawaban: 'H2O', id: 's1', sekarang: t0 });
  tambahSoal(r, { pertanyaan: 'Simbol emas?', jawaban: 'Au', id: 's2', sekarang: t0 + 10 });

  ok('3.5a soal baru langsung jatuh tempo', soalJatuhTempo(r.soal[0], t0) === true);

  const s1Good = catatNilaiSoalSrs(r.soal[0], 'good', t0);
  const s1Easy = catatNilaiSoalSrs(r.soal[0], 'easy', t0);
  const s1Again = catatNilaiSoalSrs(s1Good, 'again', t0 + 86_400_000);
  ok('3.5b catatNilaiSoalSrs menjadwalkan interval & memperbarui benar/salah',
    s1Good.benar === 1 && s1Good.intervalDays === 1 && s1Easy.intervalDays > s1Good.intervalDays && s1Again.salah === 1 && s1Again.lapses === 1,
    JSON.stringify({ g: s1Good.intervalDays, e: s1Easy.intervalDays, a: s1Again.lapses }));

  r.soal[0] = s1Good; /* jatuh tempo besok, jadi sekarang belum jatuh tempo */
  const dueIds = antrianLatihanSrs(r.soal, t0 + 1000, true);
  ok('3.5c antrianLatihanSrs hanya mengambil soal jatuh tempo',
    dueIds.length === 1 && dueIds[0] === 's2', JSON.stringify(dueIds));

  const stat = statistikSrsRuang(r, t0 + 1000);
  ok('3.5d statistikSrsRuang menghitung jatuhTempo akurat',
    stat.total === 2 && stat.jatuhTempo === 1, JSON.stringify(stat));

  ok('3.5e labelIntervalSrs mengembalikan label singkat non-kosong',
    /^\d+[mh]$/.test(labelIntervalSrs(r.soal[1], 'good', t0)));

  const norm = normalizeUjian([r]);
  ok('3.5f normalizeUjian mempertahankan field SRS soal',
    norm[0].soal[0].dueAt === s1Good.dueAt && norm[0].soal[0].intervalDays === 1);
}

/* ════════ 3.6 Blok Modern + Penjangkaran Stiker Hamoji ════════ */
console.log('— 3.6 Syntax highlight, waveform audio, & jangkar stiker —');
{
  const { sorotSintaksisKode, terapkanSorotKodeBaca } = await import(resolve(root, 'notes/editor/blok-modern.js'));
  const { blocksToDom, domToBlocks } = await import(resolve(root, 'notes/note-model.js'));
  const { hitungJangkarStiker, hitungPosisiStikerTerjangkar } = await import(resolve(root, 'notes/hamoji-ringan.js'));

  const hl = sorotSintaksisKode('const n = 42; // halo\nconst s = "<b>";', 'js');
  ok('3.6a sorotSintaksisKode mewarnai keyword, angka, komentar, string & aman XSS',
    hl.includes('ck-kw') && hl.includes('ck-num') && hl.includes('ck-com') && hl.includes('ck-str') && !hl.includes('<b>'),
    hl);

  const doc = document.getElementById('doc');
  doc.innerHTML = blocksToDom([
    { id: 'b-code-1', type: 'code', content: 'const x = 10;', meta: { lang: 'js' } },
    { id: 'b-aud-1', type: 'audio', content: '', meta: { blobId: 'aud-99', title: 'Kuliah 1', duration: 65 } },
  ]);

  terapkanSorotKodeBaca(doc, true);
  const codeEl = doc.querySelector('.b-code');
  ok('3.6b terapkanSorotKodeBaca(true) menerapkan sorotan dan menyimpan rawCode',
    codeEl.classList.contains('code-hl') && codeEl.dataset.rawCode === 'const x = 10;');

  const dibaca = domToBlocks(doc);
  ok('3.6c domToBlocks membaca teks mentah dari rawCode tanpa bocor span highlight',
    dibaca[0].type === 'code' && dibaca[0].content === 'const x = 10;' && !dibaca[0].content.includes('ck-kw'),
    JSON.stringify(dibaca[0]));

  terapkanSorotKodeBaca(doc, false);
  ok('3.6d terapkanSorotKodeBaca(false) mengembalikan mode edit murni tanpa span',
    !codeEl.classList.contains('code-hl') && codeEl.dataset.rawCode === undefined && codeEl.textContent === 'const x = 10;');

  const wave = doc.querySelector('.b-audio [data-aud-wave]');
  ok('3.6e blok audio merender waveform interaktif 24 batang',
    !!wave && wave.querySelectorAll('.aud-bar').length === 24);

  const blokAwal = [{ bid: 'b1', top: 40 }, { bid: 'b2', top: 120 }, { bid: 'b3', top: 260 }];
  const jangkar = hitungJangkarStiker({ x: 50, y: 155 }, blokAwal);
  ok('3.6f hitungJangkarStiker menambatkan stiker ke blok terdekat di atasnya',
    jangkar && jangkar.anchorBid === 'b2' && jangkar.anchorDy === 35, JSON.stringify(jangkar));

  /* Misal teks di blok b1 bertambah tinggi +90px sehingga b2 bergeser ke top=210 */
  const blokBaru = [{ bid: 'b1', top: 40 }, { bid: 'b2', top: 210 }, { bid: 'b3', top: 350 }];
  const topBaru = hitungPosisiStikerTerjangkar({ y: 155, ...jangkar }, blokBaru);
  ok('3.6g hitungPosisiStikerTerjangkar menggeser stiker mengikuti blok target',
    topBaru === 245, `topBaru=${topBaru}`);
}

console.log(`\nRingkasan Gelombang 3: ${okN} lolos, ${failN} gagal`);
if (failN > 0) process.exit(1);
