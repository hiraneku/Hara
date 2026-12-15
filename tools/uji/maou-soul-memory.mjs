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
  resetJiwaSesi, deteksiQuietPresence, deteksiKonteksEkspresi,
  pilihEkspresiMengalir, terapkanInersiaEmosi, catatPenolakanBatas,
  tentukanAuraMood, hitungJedaStreaming, formatRecallOrganik, susunDirektifJiwaMaou,
} = await import('../../docs/asisten/maou-jiwa.js');
const {
  simpanMemoriInti, catatEntitasMemori, simpanTimelineEpisodik,
  tulisBukuCatatanMaou, daftarBukuCatatanMaou, hapusBukuCatatanMaou,
  cariMemoriDalam, mengandungRahasiaMemori, statistikMemoriDalam,
  resetCacheMemoriDalamUntukUji,
} = await import('../../docs/asisten/memori-idb.js');
const { renderMarkdownAsisten } = await import('../../docs/asisten/markdown.js');
const { bersihkanTeksUntukTts } = await import('../../docs/asisten/suara.js');
const { MAOU_CONTOH_DIALOG } = await import('../../docs/asisten/maou-kanon.js');
const { rakitKonteksOptimal } = await import('../../docs/asisten/konteks.js');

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
