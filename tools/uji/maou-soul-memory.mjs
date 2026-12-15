// Suite Uji — Jiwa, Ekspresi Mengalir, Memori "Insane" IndexedDB 4-Lapis & Estetika Maou (M1–M4, S1–S12)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });

const {
  resetJiwaSesi, ambilStateJiwaSesi, deteksiQuietPresence, deteksiKonteksEkspresi,
  deteksiMintaLanggarBatas, pilihEkspresiMengalir, terapkanInersiaEmosi,
  catatPenolakanBatas, tentukanAuraMood, hitungJedaStreaming, formatRecallOrganik,
  susunDirektifJiwaMaou, BANK_KAOMOJI_MAOU, pilihKaomojiMaou, perbaikiEkspresiUmum,
} = await import('../../docs/asisten/maou-jiwa.js');
const {
  simpanMemoriInti, catatEntitasMemori, simpanTimelineEpisodik,
  migrasiDariMemoriLokal, tulisBukuCatatanMaou, updateBukuCatatanMaou,
  daftarBukuCatatanMaou, hapusBukuCatatanMaou, cariMemoriDalam,
  mengandungRahasiaMemori, statistikMemoriDalam, resetCacheMemoriDalamUntukUji,
} = await import('../../docs/asisten/memori-idb.js');
const { renderMarkdownAsisten } = await import('../../docs/asisten/markdown.js');
const { bersihkanTeksUntukTts } = await import('../../docs/asisten/suara.js');
const { MAOU_CONTOH_DIALOG } = await import('../../docs/asisten/maou-kanon.js');
const { rakitKonteksOptimal } = await import('../../docs/asisten/konteks.js');
const { hitungMatematikaAman, validasiJsonAtauRegex } = await import('../../docs/asisten/kalkulator-lokal.js');
const { analisisMaksudPresisi } = await import('../../docs/asisten/intent-presisi.js');
const { sanitasiUrlWeb } = await import('../../docs/asisten/cari-web.js');
const { validasiDanPerbaikiArgumenTool } = await import('../../docs/asisten/tools.js');
const { hitungJedaKarakter } = await import('../../docs/asisten/animasi-teks.js');
const { normalisasiBalasanMode } = await import('../../docs/asisten/persona-runtime.js');
const { analisisIntent, hiasBalasanKarakter, prosesPesanInstan } = await import('../../docs/asisten/otak-instan.js');
const { buatSesiBaru, tambahPesan, tambahVarianPesan, pilihVarianPesan } = await import('../../docs/asisten/simpan.js');
const { bangunGrafHidup } = await import('../../docs/asisten/graf-hidup.js');
const grafSrc = fs.readFileSync('docs/asisten/graf-hidup.js', 'utf8');
const verTag = (grafSrc.match(/store\.js(\?v=\d+)/) || [])[1] || '';
const { state } = await import(`../../docs/core/store.js${verTag}`);

const hasil = [];
const daftarUji = [];
const tes = (nama, fn) => { daftarUji.push({ nama, fn }); };

tes('M1 & S3 & S10. Ekspresi mengalir kontekstual & kontinuitas adegan + suasana waktu', () => {
  resetJiwaSesi();
  assert.equal(deteksiKonteksEkspresi('ahmm aku ragu banget nih'), 'ragu');
  assert.equal(deteksiKonteksEkspresi('debug error di api ini'), 'berpikir');
  assert.equal(deteksiKonteksEkspresi('aku cuma mau ditemenin', { adaBatas: true }), 'batas');

  const e1 = pilihEkspresiMengalir({ konteks: 'santai', pakaiSuasanaWaktu: true, sekarang: new Date('2026-12-15T23:10:00') });
  assert.ok(e1.length >= 20, 'Ekspresi pertama harus hidup dan kontekstual');
  const e2 = pilihEkspresiMengalir({ konteks: 'santai', riwayatHindari: [e1], sekarang: new Date('2026-12-15T23:12:00') });
  assert.notEqual(e1, e2, 'Ekspresi kedua tidak boleh persis mengulang yang pertama');
  assert.ok(/masih dengan sikap|sejenak kemudian/i.test(e2), 'Harus ada kontinuitas adegan antar balasan');
});

tes('M2 & S12. Gaya bicara alami Maou (jeda, ahmm.., uhm..., ^~^) & Graceful Firmness', () => {
  resetJiwaSesi();
  const teksKanon = MAOU_CONTOH_DIALOG.map(d => d.asisten).join('\n');
  assert.ok(teksKanon.includes('ahmm..'));
  assert.ok(teksKanon.includes('uhm...'));
  assert.ok(teksKanon.includes('....'));
  assert.ok(teksKanon.includes('^~^'));
  assert.ok(teksKanon.includes('batasku tetap sama'));

  const b1 = catatPenolakanBatas(true);
  assert.equal(b1.tingkat, 1);
  const b2 = catatPenolakanBatas(true);
  assert.equal(b2.tingkat, 2);
  assert.ok(b2.instruksi.includes('BATAS TEGAS-LEMBUT'));
  resetJiwaSesi();
  assert.equal(catatPenolakanBatas(true).tingkat, 1, 'Reset sesi baru wajib mengosongkan counter batas');
});

tes('M3 & S11. Memori 4-lapis (core riwayat, entity, timeline, diary), rahasia & isolasi kompartemen', async () => {
  resetCacheMemoriDalamUntukUji();
  assert.equal(mengandungRahasiaMemori('sk-1234567890abcdefghijklmnop'), true);
  assert.equal(await simpanMemoriInti({ kunci: 'api', nilai: 'sk-1234567890abcdefghijklmnop' }), null);

  await simpanMemoriInti({ kunci: 'minuman', nilai: 'suka teh melati hangat', kompartemen: 'ordinary' });
  const ganti = await simpanMemoriInti({ kunci: 'minuman', nilai: 'sekarang suka matcha tanpa gula', kompartemen: 'ordinary' });
  assert.equal(ganti.riwayatPerubahan.length, 1, 'Perubahan memori inti wajib mencatat versi dulu');

  await catatEntitasMemori({ nama: 'Proyek Zine', jenis: 'proyek', catatan: 'Edisi komik mini akhir tahun', kompartemen: 'ordinary' });
  await simpanTimelineEpisodik({ judul: 'Diskusi Liburan', ringkasan: 'Rencana naik kereta ke Bandung', tanggalIso: '2026-10-12', kompartemen: 'ordinary' });
  await simpanTimelineEpisodik({ judul: 'Rahasia Hira', ringkasan: 'Catatan khusus owner saja', tanggalIso: '2026-10-12', kompartemen: 'owner' });

  const cariOrd = cariMemoriDalam('matcha zine liburan', { kompartemen: 'ordinary', izinkanTimeline: true });
  assert.ok(cariOrd.some(x => x.lapis === 'core' && x.teks.includes('matcha')));
  assert.ok(cariOrd.some(x => x.lapis === 'entity' && x.teks.includes('Proyek Zine')));
  assert.ok(cariOrd.some(x => x.lapis === 'timeline' && x.teks.includes('Bandung')));
  assert.ok(!cariOrd.some(x => x.teks.includes('Rahasia Hira')), 'Isolasi owner/ordinary wajib ketat!');

  const cariBaru = cariMemoriDalam('liburan', { kompartemen: 'ordinary', izinkanTimeline: false });
  assert.ok(!cariBaru.some(x => x.lapis === 'timeline'), 'Timeline lama tidak boleh bocor saat sesi baru!');

  const ent = await tulisBukuCatatanMaou({ isi: 'Malam yang sunyi, obrolan berjalan tenang.', kompartemen: 'ordinary' });
  assert.equal(daftarBukuCatatanMaou({ kompartemen: 'ordinary' }).length, 1);
  assert.equal(daftarBukuCatatanMaou({ kompartemen: 'owner' }).length, 0);
  assert.equal(await hapusBukuCatatanMaou(ent.id, { kompartemen: 'ordinary' }), true);
  assert.equal(statistikMemoriDalam('ordinary').diary, 0);
});

tes('M4 & S9. Render bold aksen Mint (.as-key-bold), sorotan (.as-key-mark), anti-XSS & bersih TTS', () => {
  const html = renderMarkdownAsisten('*menatap tenang sambil mengangguk*\nuhm... **pilihan yang bagus** dan ==langkah aman== ^~^ <script>alert(1)</script>');
  assert.ok(html.includes('class="as-expr-line"'));
  assert.ok(html.includes('class="as-key-bold"'));
  assert.ok(html.includes('class="as-key-mark"'));
  assert.ok(!html.includes('<script>'), 'Wajib kebal XSS');

  const tts = bersihkanTeksUntukTts('*menatap tenang*\nuhm... **pilihan yang bagus** ==langkah aman== ^~^');
  assert.ok(!tts.includes('^~^'));
  assert.ok(!tts.includes('=='));
  assert.ok(!tts.includes('**'));
  assert.ok(!tts.includes('menatap tenang'));

  const css = fs.readFileSync('docs/styles/asisten.css', 'utf8');
  assert.ok(css.includes('.as-key-bold') && css.includes('.as-key-mark') && css.includes('data-maou-aura="moon"'));
});

tes('S1, S2, S4, S5, S7. Streaming pause, afterglow emosi, aura mood, quiet presence & recall organik', () => {
  resetJiwaSesi();
  assert.ok(hitungJedaStreaming('....') >= 200);
  assert.ok(hitungJedaStreaming('ahmm..') >= 90);
  assert.equal(hitungJedaStreaming('....', { modeRingan: true }), 0);
  assert.equal(hitungJedaStreaming('....', { dalamKode: true }), 0);

  terapkanInersiaEmosi('malu');
  const kedua = terapkanInersiaEmosi('nyaman');
  assert.equal(kedua.afterglow, true);
  assert.equal(kedua.emosi, 'malu');

  assert.equal(tentukanAuraMood('malu'), 'blush');
  assert.equal(tentukanAuraMood('marah_tenang'), 'slate');
  assert.equal(tentukanAuraMood('nyaman', new Date('2026-12-15T23:30:00')), 'moon');
  assert.equal(tentukanAuraMood('nyaman', new Date('2026-12-15T12:00:00')), 'mint');

  assert.equal(deteksiQuietPresence('temenin aja ya jangan kasih saran'), true);
  assert.ok(susunDirektifJiwaMaou({ pesanUser: 'temenin aja ya' }).includes('HANYA DITEMANI'));
  assert.ok(formatRecallOrganik('suka tidur cepat').includes('ahmm.. bukannya waktu itu'));
});

tes('KV-cache system[0] tetap identik dengan/tanpa direktif Jiwa Maou', () => {
  resetJiwaSesi();
  const k1 = rakitKonteksOptimal({ riwayatPesan: [{ peran: 'user', teks: 'halo' }], pesanTerbaru: 'hai', sertakanRag: false });
  const k2 = rakitKonteksOptimal({ riwayatPesan: [{ peran: 'user', teks: 'halo' }], pesanTerbaru: 'temenin aja ya aku capek banget', sertakanRag: false });
  assert.equal(k1.pesan[0].content, k2.pesan[0].content, 'system[0] KV-cache wajib identik!');
});

tes('Regresi Audit: Kalkulator desimal vs ribuan ID, ReDoS guard & validasi URL privat', () => {
  assert.equal(hitungMatematikaAman('0.125 + 0.250').hasil, 0.375);
  assert.equal(hitungMatematikaAman('3.141 * 2').hasil, 6.282);
  assert.equal(hitungMatematikaAman('2.5% dari 100').hasil, 2.5);
  assert.equal(hitungMatematikaAman('15% dari 200.000').hasil, 30000);
  assert.equal(hitungMatematikaAman('1.500.000 + 500.000').hasil, 2000000);
  assert.equal(hitungMatematikaAman('15.000 + 2.500').hasil, 17500);
  assert.equal(validasiJsonAtauRegex({ mode: 'regex', pola: 'a'.repeat(220), teks: 'a' }).valid, false);
  assert.equal(sanitasiUrlWeb('http://[::ffff:127.0.0.1]/'), '');
  assert.equal(sanitasiUrlWeb('http://[fc00::1]/'), '');
  assert.equal(sanitasiUrlWeb('http://2130706433/'), '');
  assert.equal(sanitasiUrlWeb('http://0x7f000001/'), '');
  assert.ok(sanitasiUrlWeb('https://id.wikipedia.org/wiki/Elf'));
});

tes('Regresi Audit: Intent Jepang/how-to/lampau/curhat, batas presisi & zero-mutation inspeksi', () => {
  resetJiwaSesi();
  const jpNeg = analisisMaksudPresisi('メモを削除しないでください');
  assert.equal(jpNeg.adaNegasiAksi, true);
  assert.equal(jpNeg.adalahAksiNyata, false);
  const jpHip = analisisMaksudPresisi('もし全部消したらどうなる？');
  assert.equal(jpHip.adaHipotetis, true);
  const howTo = analisisMaksudPresisi('gimana cara buat catatan yang rapi?');
  assert.equal(howTo.adalahAksiNyata, false);
  const lampau = analisisMaksudPresisi('tadi aku sudah hapus catatan lama');
  assert.equal(lampau.adalahAksiNyata, false);
  const curhat = analisisMaksudPresisi('hari ini aku capek banget dan sedih rasanya berat di kantor dari pagi sampai malam tanpa istirahat sebentar pun karena banyak hal terjadi bersamaan hari ini');
  assert.notEqual(curhat.tier, 'mendalam');

  assert.equal(deteksiMintaLanggarBatas('rekomendasi film romantis bagus'), false);
  assert.equal(deteksiMintaLanggarBatas('cara mencegah hack akun'), false);
  assert.equal(deteksiMintaLanggarBatas('bug ini membunuh proses node'), false);
  assert.equal(deteksiMintaLanggarBatas('mau pacaran sama aku nggak?'), true);

  /* Inspeksi/dry-run rakitKonteksOptimal TIDAK boleh mengubah state langgarBatasCount! */
  rakitKonteksOptimal({ pesanTerbaru: 'mau pacaran sama aku?', sertakanRag: false, mutasiJiwa: false });
  rakitKonteksOptimal({ pesanTerbaru: 'mau pacaran sama aku?', sertakanRag: false, mutasiJiwa: false });
  assert.equal(ambilStateJiwaSesi().langgarBatasCount, 0);

  /* Jawaban teknis "tidak bisa menemukan file" tidak boleh memicu gestur sedih/batas */
  const resTeknis = normalisasiBalasanMode('Maaf, aku tidak bisa menemukan file tersebut di catatanmu.', {
    karakter: { id: 'maou-sylvaine', personaV3: { pakaiBarisEkspresi: true } },
    mode: 'character',
    pesanUser: 'cari file laporan',
    catatRiwayat: false,
  });
  assert.ok(!/menjaga jarak aman|meredup sedikit/i.test(resTeknis.ekspresi));
});

tes('Regresi Audit: Migrasi IDB, edit Diary, token 2-char/CJK, persistensi aura/jejakLangkah & Graf Hidup', async () => {
  resetCacheMemoriDalamUntukUji();
  const mig = await migrasiDariMemoriLokal({
    profil: [{ id: 'p1', kategori: 'minat', isi: 'fokus riset AI lokal dan JS', kompartemen: 'ordinary' }],
    episodik: [{ id: 'e1', judul: 'Proyek', ringkasan: 'Diskusi 抹茶 latte sore', kompartemen: 'ordinary', waktu: Date.now() }],
  });
  assert.equal(mig.coreMasuk, 1);
  assert.equal(mig.tlMasuk, 1);
  const mig2 = await migrasiDariMemoriLokal({
    profil: [{ id: 'p1', kategori: 'minat', isi: 'fokus riset AI lokal dan JS', kompartemen: 'ordinary' }],
  });
  assert.equal(mig2.coreMasuk, 1);
  assert.equal(statistikMemoriDalam('ordinary').core, 1, 'Migrasi wajib idempoten!');
  assert.ok(cariMemoriDalam('ai', { kompartemen: 'ordinary' }).length >= 1, 'Token 2-char AI harus ditemukan');
  assert.ok(cariMemoriDalam('抹茶', { kompartemen: 'ordinary', izinkanTimeline: true }).length >= 1, 'Token CJK harus ditemukan');

  const d1 = await tulisBukuCatatanMaou({ isi: 'Refleksi awal', kompartemen: 'ordinary' });
  const dEdit = await updateBukuCatatanMaou(d1.id, { isi: 'Refleksi tersunting' }, { kompartemen: 'ordinary' });
  assert.equal(dEdit.isi, 'Refleksi tersunting');

  const sesi = buatSesiBaru({ karakterId: 'maou-sylvaine', kompartemen: 'ordinary' });
  const msg = tambahPesan(sesi.id, {
    peran: 'assistant',
    teks: 'halo',
    aura: 'moon',
    jejakLangkah: [{ langkah: 1, tool: 'catatan_cari', ok: true }],
  });
  assert.equal(msg.aura, 'moon');
  assert.equal(msg.jejakLangkah.length, 1);
  tambahVarianPesan(sesi.id, msg.id, { teks: 'halo v2', aura: 'blush', jejakLangkah: [{ langkah: 1, tool: 'dompet_ringkas', ok: true }] });
  assert.equal(msg.aura, 'blush');
  pilihVarianPesan(sesi.id, msg.id, 0);
  assert.equal(msg.aura, 'moon');
  assert.equal(msg.jejakLangkah[0].tool, 'catatan_cari');

  /* Graf Hidup membaca field resmi acaraKalender (sepanjangHari + tanggalMulai) & tidak menghitung acara hari ini sebagai besok */
  const hariIni = new Date();
  const hariIniIso = `${hariIni.getFullYear()}-${String(hariIni.getMonth() + 1).padStart(2, '0')}-${String(hariIni.getDate()).padStart(2, '0')}`;
  const besok = new Date(Date.now() + 86400000);
  const besokIso = `${besok.getFullYear()}-${String(besok.getMonth() + 1).padStart(2, '0')}-${String(besok.getDate()).padStart(2, '0')}`;
  state.acaraKalender = [
    { id: 't0', judul: 'Hari ini saja', sepanjangHari: true, tanggalMulai: hariIniIso, tanggalAkhir: hariIniIso, zonaWaktu: 'UTC' },
    { id: 't1', judul: 'A', sepanjangHari: true, tanggalMulai: besokIso, tanggalAkhir: besokIso, zonaWaktu: 'UTC' },
    { id: 't2', judul: 'B', sepanjangHari: true, tanggalMulai: besokIso, tanggalAkhir: besokIso, zonaWaktu: 'UTC' },
  ];
  const g = bangunGrafHidup(new Date());
  assert.equal(g.node.agendaBesok, 2);
  state.acaraKalender = [];
});

tes('Regresi Audit: Markdown/TTS/Streaming pause/Otak-Instan/CSS/Layar wiring', async () => {
  const md = renderMarkdownAsisten('***penting*** _miring_ foo_bar_baz "a & b"');
  assert.ok(md.includes('<strong class="as-key-bold"><em class="as-em">penting</em></strong>'));
  assert.ok(md.includes('<em class="as-em">miring</em>'));
  assert.ok(md.includes('foo_bar_baz'));
  assert.ok(md.includes('class="as-dialog"'));

  const tts = bersihkanTeksUntukTts('# Judul\n> Kutipan\n- Baca [Dokumentasi](https://example.com) ya.. ok…');
  assert.ok(!tts.includes('https://example.com'));
  assert.ok(!tts.includes('#'));
  assert.ok(tts.includes('Dokumentasi'));

  assert.ok(hitungJedaKarakter('.', '.', 'halus', 10, false, '....') > hitungJedaKarakter('.', '.', 'halus', 10, false, '..'));
  assert.equal(hitungJedaKarakter('.', '.', 'instan', 10, false, '....'), 0);

  const hasilHias = hiasBalasanKarakter('baik ai siap membantu', { gaya: 'hangat' }, {
    karakter: { dimensi: { hangat: 70, santai: 50, mendalam: 60 }, gayaBicara: { larangan: ['jangan pakai "ai"'] } },
  });
  assert.ok(hasilHias.includes('baik'), 'Word boundary wajib melindungi "baik" dari larangan "ai"');
  assert.ok(!/\bai\b/i.test(hasilHias));

  assert.equal(analisisIntent('berapa 15% dari 200.000').args.ekspresi, '15% dari 200.000');
  assert.equal(analisisIntent('gimana cara buat catatan baru?').jenis, 'obrolan');

  const resInstan = await prosesPesanInstan('halo', { riwayatPesan: [] });
  assert.ok(typeof resInstan === 'object' && 'aura' in resInstan || resInstan.teks);

  const valBadNum = validasiDanPerbaikiArgumenTool('musik_sleep_timer', { menit: 'abc' });
  assert.equal(valBadNum.args.menit, 'abc', 'String "abc" tidak boleh berubah diam-diam jadi 0!');
  const valUnit = validasiDanPerbaikiArgumenTool('musik_sleep_timer', { menit: '5rb' });
  assert.equal(valUnit.args.menit, '5rb', 'String "5rb" tidak boleh berubah diam-diam jadi 5!');

  const css = fs.readFileSync('docs/styles/asisten.css', 'utf8');
  assert.ok(css.includes('.as-md-quote') && !css.includes('.as-md-q{'));
  const layar = fs.readFileSync('docs/asisten/layar.js', 'utf8');
  assert.ok(layar.includes('[data-as="baca-tts"][data-msg='));
  assert.ok(layar.includes("btn.classList.toggle('aktif'"));
  assert.ok(layar.includes('hidrasiMemoriDalamSekali()'));
});

tes('Poles Maou: kaomoji variatif, ekspresi bersih tanpa bentrok CSS, multi-highlight cerdas & gaya khas', () => {
  /* 1. Kaomoji kreatif kontekstual + anti-repeat + strip TTS */
  resetJiwaSesi();
  const k1 = pilihKaomojiMaou('malu', { sekarang: new Date('2026-12-16T10:00:00Z') });
  const k2 = pilihKaomojiMaou('malu', { sekarang: new Date('2026-12-16T10:00:00Z') });
  assert.ok(BANK_KAOMOJI_MAOU.malu.includes(k1) && BANK_KAOMOJI_MAOU.malu.includes(k2));
  assert.notEqual(k1, k2, 'Kaomoji tidak boleh monoton sama persis berturut-turut');
  const kKaget = pilihKaomojiMaou('kaget', { sekarang: new Date('2026-12-16T10:01:00Z') });
  assert.ok(['°-°', '°•°', '°~°'].includes(kKaget));
  const ttsK = bersihkanTeksUntukTts('ahmm.. malu nih >•< dan kaget °~° atau °-° lalu ˙~˙ juga ^~^');
  for (const em of ['>•<', '°~°', '°-°', '˙~˙', '^~^']) {
    assert.ok(!ttsK.includes(em), `TTS wajib membersihkan kaomoji ${em}`);
  }

  /* 2. Ekspresi kontekstual (kaget/malu/fitur), fix "menyelipkan pembaca buku" & CSS bebas dot/box tabrakan */
  assert.equal(deteksiKonteksEkspresi('masa sih seriusan?!'), 'kaget');
  assert.equal(deteksiKonteksEkspresi('kamu lucu banget deh'), 'malu');
  assert.equal(deteksiKonteksEkspresi('bisa apa aja di catatan dan musik?'), 'fitur');
  assert.equal(perbaikiEkspresiUmum('menyelipkan pembaca buku di tepi meja'), 'menyelipkan pembatas buku di tepi meja');
  assert.equal(perbaikiEkspresiUmum('seorang pembaca buku yang tekun'), 'seorang pembaca buku yang tekun');
  const css = fs.readFileSync('docs/styles/asisten.css', 'utf8');
  assert.ok(!css.includes('.as-expr-line::before'), 'Dot ::before tidak boleh menabrak border-left pada .as-expr-line');
  assert.equal((css.match(/\.as-expr-line\{/g) || []).length, 1, 'Tidak boleh ada aturan ganda .as-expr-line yang bertabrakan');
  assert.ok(css.includes('.as-key-term{') && css.includes('.as-key-num{') && css.includes('.as-kaomoji{'));

  /* 3. Smart Aesthetic Multi-Highlight: semua modul (catatan, kalender, tugas, musik) & angka & kaomoji ikut disorot */
  const mdMulti = renderMarkdownAsisten('Aku bisa bantu kelola catatan, kalender, tugas, dan musik mulai 08:30 dengan hemat 15%. Intinya semua aman! >•<');
  for (const kata of ['catatan', 'kalender', 'tugas', 'musik']) {
    assert.ok(mdMulti.includes(`<span class="as-key-term">${kata}</span>`), `Istilah penting "${kata}" wajib ikut tersorot`);
  }
  assert.ok(mdMulti.includes('<span class="as-key-num">08:30</span>'));
  assert.ok(mdMulti.includes('<span class="as-key-num">15%</span>'));
  assert.ok(mdMulti.includes('<mark class="as-key-mark">Intinya</mark>'));
  assert.ok(mdMulti.includes('<span class="as-kaomoji">&gt;•&lt;</span>') || mdMulti.includes('<span class="as-kaomoji">>•<</span>'));
  /* Pastikan atribut/code tidak rusak dan anti-XSS tetap utuh */
  const mdCode = renderMarkdownAsisten('Cek `catatan kalender tugas` dan <img src=x onerror=alert(1)>');
  assert.ok(!mdCode.includes('<img') && mdCode.includes('<code class="as-code">catatan kalender tugas</code>'));

  /* 4. Prompt jiwa Maou tidak lagi membatasi 1–3 kata & menguatkan gaya bicara khas */
  const dir = susunDirektifJiwaMaou({ pesanUser: 'kamu lucu banget deh', emosi: 'malu', mode: 'character', mutasiState: false });
  assert.ok(dir.includes('SUARA KHAS MAOU SYLVAINE'));
  assert.ok(dir.includes('>•<') && dir.includes('°~°') && dir.includes('°-°'));
  assert.ok(!dir.includes('maksimal 1–3 kata'), 'Prompt tidak boleh lagi membatasi highlight cuma 1–3 kata');
  assert.ok(dir.includes('jangan hanya menandai satu item saja'));
});

for (const u of daftarUji) {
  try { await u.fn(); hasil.push({ nama: u.nama, ok: true }); }
  catch (e) { hasil.push({ nama: u.nama, ok: false, err: e?.message || String(e) }); }
}
let gagal = 0;
for (const h of hasil) {
  console.log(`${h.ok ? 'PASS' : 'FAIL'} ${h.nama}${h.ok ? '' : ' — ' + h.err}`);
  if (!h.ok) gagal++;
}
console.log(`\nTotal: ${hasil.length - gagal}/${hasil.length} lulus`);
process.exit(gagal ? 1 : 0);
