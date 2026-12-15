// Suite Uji Kecerdasan Maou v4 (U1–U4 + #1–#14)
// Menguji: kalibrasi ringan vs kompleks, isolasi sesi baru tanpa topic bleed,
// negasi/hipotetis/koreksi/ambigu, presisi shortlist & skema tool (params + parameter.properties),
// kalkulator/tanggal/statistik deterministik, RAG hibrida sinonim, memori konflik & konsolidasi,
// dekomposisi kueri web, procedural skill cards, graf hidup, & benchmark inspektor.
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
globalThis.Event = dom.window.Event;
globalThis.CustomEvent = dom.window.CustomEvent;

const { analisisMaksudPresisi, susunDirektifPresisiLayer2 } = await import('../../docs/asisten/intent-presisi.js');
const {
  hitungMatematikaAman, hitungStatistikDaftar, hitungTanggalDeterministik,
  validasiJsonAtauRegex, hitungBungaMajemuk,
} = await import('../../docs/asisten/kalkulator-lokal.js');
const {
  tambahEpisodikManual, cariEpisodikRelevan, tambahFaktaUser,
  deteksiDanTandaiKonflikProfil, konsolidasiMemoriEpisodik, resetCacheMemori,
} = await import('../../docs/asisten/memori.js');
const { rakitKonteksOptimal } = await import('../../docs/asisten/konteks.js');
const { daftarToolsOpenAi, validasiDanPerbaikiArgumenTool } = await import('../../docs/asisten/tools.js');
const { analisisIntent } = await import('../../docs/asisten/otak-instan.js');
const { skorCocokHibrida, cariChunkRelevan } = await import('../../docs/asisten/rag-lokal.js');
const { dekomposisiKueriWeb } = await import('../../docs/asisten/cari-web.js');
const { tambahSkillLokal, cariSkillRelevan, resetCacheSkillUntukUji } = await import('../../docs/asisten/skill-lokal.js');
const { bangunGrafHidup } = await import('../../docs/asisten/graf-hidup.js');
const { ambilBisikanTenang, aturPrefProaktif } = await import('../../docs/asisten/pendamping-proaktif.js');
const { jalankanConsistencyBench } = await import('../../docs/asisten/inspektor.js');

const hasil = [];
const daftarUji = [];
const tes = (nama, fn) => { daftarUji.push({ nama, fn }); };

tes('U1. Kalibrasi tier ringan vs aksi vs mendalam', () => {
  const r = analisisMaksudPresisi('halo');
  assert.equal(r.tier, 'ringan');
  assert.equal(r.profilInferensi.maksTool, 0);
  assert.equal(r.profilInferensi.thinkingMode, 'mati');
  assert.ok(r.profilInferensi.maxTokens <= 180);

  const a = analisisMaksudPresisi('catat kopi 25rb ke dompet');
  assert.equal(a.tier, 'aksi');
  assert.ok(a.profilInferensi.temperature <= 0.25);
  assert.ok(a.profilInferensi.maksTool <= 6);

  const m = analisisMaksudPresisi('Bandingkan trade-off arsitektur event-driven vs monolith serta analisis risiko migrasi jangka panjang');
  assert.equal(m.tier, 'mendalam');
  assert.equal(m.profilInferensi.eskalasiModel, true);
  assert.equal(m.profilInferensi.thinkingMode, 'aktif');
  assert.ok(susunDirektifPresisiLayer2(r).includes('RINGKAS'));
});

tes('U2. Isolasi sesi chat baru — tidak membawa topik sesi sebelumnya', () => {
  localStorage.clear();
  resetCacheMemori();
  tambahEpisodikManual({
    karakterId: 'maou-sylvaine',
    judul: 'Debat Pajak Properti',
    ringkasan: 'Membahas tarif pajak properti kota besar dan skema cicilan panjang.',
    terkunci: true,
    kompartemen: 'ordinary',
  });
  const ctxBaru = rakitKonteksOptimal({
    riwayatPesan: [],
    pesanTerbaru: 'Halo Maou, selamat malam!',
  });
  const seluruh = ctxBaru.pesan.map(m => m.content).join('\n');
  assert.equal(ctxBaru.intent.sesiBaru, true);
  assert.equal(ctxBaru.intent.izinkanEpisodik, false);
  assert.ok(!seluruh.includes('Pajak Properti'), 'Sesi baru tidak boleh bocor topik sesi lama!');
  assert.ok(seluruh.includes('BATAS SESI BARU'), 'Harus menyertakan barrier sesi baru');

  const eksplisit = analisisMaksudPresisi('lanjutkan obrolan sebelumnya tentang pajak properti', { riwayatPesan: [] });
  assert.equal(eksplisit.rujukSesiLama, true);
  assert.equal(eksplisit.izinkanEpisodik, true);
  assert.equal(cariEpisodikRelevan('pajak properti', 'maou-sylvaine', 3, { kompartemen: 'ordinary' }).length, 1);
  assert.equal(cariEpisodikRelevan('selamat malam', 'maou-sylvaine', 3, { kompartemen: 'ordinary' }).length, 0);
});

tes('U3. Negasi, hipotetis, koreksi, ambigu & guard otak-instan', () => {
  const neg = analisisMaksudPresisi('jangan hapus catatan ini', { riwayatPesan: [{ peran: 'user', teks: 'halo' }] });
  assert.equal(neg.adaNegasiAksi, true);
  assert.equal(neg.adalahAksiNyata, false);
  assert.equal(analisisIntent('jangan hapus catatan ini').jenis, 'obrolan');

  const hip = analisisMaksudPresisi('kalau aku hapus semua tugas gimana?');
  assert.equal(hip.adaHipotetis, true);
  assert.equal(hip.adalahAksiNyata, false);
  assert.equal(analisisIntent('kalau aku buka dompet gimana?').jenis, 'obrolan');

  const kor = analisisMaksudPresisi('maksudku bukan catatan itu tapi tugas besok');
  assert.equal(kor.adaKoreksi, true);
  assert.ok(susunDirektifPresisiLayer2(kor).includes('KOREKSI PENGGUNA'));

  const amb = analisisMaksudPresisi('hapus');
  assert.equal(amb.ambiguKritis, true);
});

tes('U4 & #8. Shortlist tool presisi (<=8), skema parameter.properties, dan auto-repair argumen', () => {
  const list = daftarToolsOpenAi({ pesan: 'ringkas dompet bulan ini', layarAktif: 'dompet', maks: 8 });
  assert.ok(list.length > 0 && list.length <= 8, `Jumlah tool ${list.length} harus <= 8`);
  const dompetTool = list.find(t => t.function.name === 'dompet_ringkas');
  assert.ok(dompetTool, 'dompet_ringkas harus masuk shortlist');
  assert.ok(Object.keys(dompetTool.function.parameters?.properties || {}).includes('pertanyaan'), 'Skema parameter.properties harus terbaca!');

  const bad = validasiDanPerbaikiArgumenTool('dompet_catat', {});
  assert.equal(bad.ok, false);
  assert.ok(bad.galat.includes('teks'));

  const coerce = validasiDanPerbaikiArgumenTool('analisis_tanggal', { tambahHari: '7' });
  assert.equal(coerce.ok, true);
  assert.equal(coerce.args.tambahHari, 7);
});

tes('#3. Sandbox kalkulator, statistik, bunga majemuk, tanggal & validator JSON/Regex', () => {
  assert.equal(hitungMatematikaAman('15% dari 240000').hasil, 36000);
  assert.equal(hitungMatematikaAman('(120 + 80) * 3 / 4').hasil, 150);
  assert.equal(hitungMatematikaAman('1 / 0').ok, false);
  assert.equal(hitungStatistikDaftar([10, 20, 30, 40]).median, 25);
  assert.equal(hitungTanggalDeterministik({ dari: '2026-12-15', ke: '2026-12-20' }).selisihHari, 5);
  assert.equal(hitungTanggalDeterministik({ dari: '2026-12-15', tambahHari: 10 }).hasil, '2026-12-25');
  assert.equal(validasiJsonAtauRegex({ mode: 'json', teks: '{"a":1}' }).valid, true);
  assert.equal(validasiJsonAtauRegex({ mode: 'regex', pola: '^maou', teks: 'Maou Sylvaine' }).cocok, true);
  assert.equal(hitungBungaMajemuk({ pokok: 1000, persenTahunan: 10, tahun: 2 }).akhir, 1210);
});

tes('#4. RAG Hibrida (ekspansi sinonim lintas bahasa & semantic chunking)', () => {
  const s = skorCocokHibrida('tabungan buat jalan-jalan akhir tahun', {
    judul: 'Perencanaan Anggaran Liburan',
    isi: 'Estimasi biaya hotel dan tiket kereta.',
  });
  assert.ok(s >= 14, `Skor hibrida sinonim terlalu kecil: ${s}`);
  const chunks = cariChunkRelevan(
    'Catatan panjang soal memasak mie goreng spesial di dapur.\n\n# Anggaran\nTarget tabungan liburan Desember 5 juta.',
    'tabungan liburan',
    1,
  );
  assert.ok(chunks[0].includes('tabungan'), 'Chunk paling relevan harus terpilih');
});

tes('#6. Memori temporal, deteksi konflik profil & konsolidasi duplikat episodik', () => {
  localStorage.clear();
  resetCacheMemori();
  tambahFaktaUser({ kategori: 'preferensi', isi: 'suka kopi manis', kompartemen: 'ordinary' });
  const diganti = deteksiDanTandaiKonflikProfil('tidak suka kopi manis', { kompartemen: 'ordinary' });
  assert.equal(diganti.length, 1);

  tambahEpisodikManual({ karakterId: 'maou-sylvaine', judul: 'Rencana Web', ringkasan: 'Ringkasan versi satu sangat jelas.', kompartemen: 'ordinary' });
  tambahEpisodikManual({ karakterId: 'maou-sylvaine', judul: 'Rencana Web', ringkasan: 'Ringkasan versi dua menambahkan backend.', kompartemen: 'ordinary' });
  const hasilKons = konsolidasiMemoriEpisodik('maou-sylvaine', { kompartemen: 'ordinary' });
  assert.equal(hasilKons.digabung, 1);
});

tes('#9. Dekomposisi kueri web multi-bagian', () => {
  const subs = dekomposisiKueriWeb('Vite vs Webpack dan juga esbuild');
  assert.ok(subs.length >= 2 && subs.length <= 3);
});

tes('#14. Procedural Skill Cards hanya aktif saat relevan', () => {
  localStorage.clear();
  resetCacheSkillUntukUji();
  tambahSkillLokal({ judul: 'Format Email', aturan: 'Selalu pakai 3 poin ringkas', pemicu: 'email kerja' });
  assert.equal(cariSkillRelevan('tolong rapikan email kerja ini', 'maou-sylvaine').length, 1);
  assert.equal(cariSkillRelevan('selamat malam hujan', 'maou-sylvaine').length, 0);
});

tes('#5 & #13. Graf Hidup & Pendamping Proaktif tidak error & menghormati opt-out', () => {
  const g = bangunGrafHidup(new Date('2026-12-15T12:00:00Z'));
  assert.equal(typeof g.tanggal, 'string');
  aturPrefProaktif(false);
  assert.equal(ambilBisikanTenang(), null);
  aturPrefProaktif(true);
});

tes('#14b. Inspektor Benchmark Kecerdasan Maou v4 lolos 100%', async () => {
  const rep = await jalankanConsistencyBench();
  const bench = rep.cek.find(c => c.id === 'genius-v4');
  assert.ok(bench, 'Skenario benchmark genius-v4 harus ada di Inspektor');
  assert.equal(bench.status, 'lolos', bench.detail);
});

tes('KV-cache system[0] tetap identik dengan/tanpa direktif Layer 2 & aksi cepat baru', () => {
  assert.equal(analisisIntent('buka dompet').tool, 'navigasi_buka');
  assert.equal(analisisIntent('buka zine').args.layar, 'zine');
  assert.equal(analisisIntent('selisih hari dari 2026-12-01 ke 2026-12-15').tool, 'analisis_tanggal');
  const k1 = rakitKonteksOptimal({ riwayatPesan: [{ peran: 'user', teks: 'halo' }], pesanTerbaru: 'ok' });
  const k2 = rakitKonteksOptimal({ riwayatPesan: [{ peran: 'user', teks: 'halo' }], pesanTerbaru: 'analisis trade-off arsitektur sistem secara mendalam' });
  assert.equal(k1.pesan[0].content, k2.pesan[0].content, 'system[0] KV-cache harus tetap identik!');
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
