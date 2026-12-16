/* Uji otomatis Papan Klip Hara — logika murni, penyimpanan, privasi, UI kontrak. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import 'fake-indexeddb/auto';

const dom = new JSDOM('<!doctype html><html><head></head><body><div id="wrap"></div><div id="toast"></div></body></html>', {
  url: 'https://hiraneku.github.io/Hara/',
  pretendToBeVisual: true,
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.CustomEvent = dom.window.CustomEvent;
globalThis.FormData = dom.window.FormData;
globalThis.FileReader = dom.window.FileReader;
globalThis.Blob = dom.window.Blob;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
if (!globalThis.crypto?.subtle) {
  const { webcrypto } = await import('node:crypto');
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
}
globalThis.requestAnimationFrame = fn => setTimeout(fn, 0);

const q = '?v=20261216024527';
const murni = await import(`../../docs/papan-klip/murni.js${q}`);
const simpan = await import(`../../docs/papan-klip/penyimpanan.js${q}`);
const { renderPapanKlip, __uiPapanKlip, pasangEventPapanKlip, tanganiShareKePapan, prosesShareTertunda, samarkanSemua, tutupDialogPapan } = await import(`../../docs/papan-klip/layar.js${q}`);

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus++;
  console.log(`  PASS: ${nama}`);
}

await uji('1. deteksi tipe: URL, email, telepon, JSON, Markdown, kode, HEX, tanggal', () => {
  assert.equal(murni.deteksiTipe('https://contoh.com/a?utm_source=x'), 'url');
  assert.equal(murni.deteksiTipe('nama@example.com'), 'email');
  assert.equal(murni.deteksiTipe('+62 812-3456-7890'), 'telepon');
  assert.equal(murni.deteksiTipe('{"a":1,"b":[2]}'), 'json');
  assert.equal(murni.deteksiTipe('1A2B3C'), 'teks');
  assert.equal(murni.deteksiTipe('#1A2B3C'), 'warna');
  assert.equal(murni.deteksiTipe('2026-12-16'), 'tanggal');
  assert.equal(murni.deteksiTipe('# Judul\n\n**tebal** dan [tautan](https://x.id)'), 'markdown');
  assert.equal(murni.deteksiTipe('function halo(nama) {\n  return `Hai ${nama}`;\n}'), 'kode');
  assert.equal(murni.deteksiTipe('teks biasa'), 'teks');
  assert.equal(murni.domainDariTeks('https://www.Example.com/a'), 'example.com');
});

await uji('2. aksi teks, dedup configurable, natural sort, statistik, dan JSON rusak aman', () => {
  assert.equal(murni.terapkanAksi('  a   b  ', 'rapikan-spasi').teks, 'a b');
  assert.equal(murni.terapkanAksi('a\n\n b \n', 'hapus-baris-kosong').teks, 'a\n b ');
  assert.equal(murni.terapkanAksi('halo dunia', 'huruf-judul').teks, 'Halo Dunia');
  assert.equal(murni.terapkanAksi('halo. dunia! apa?', 'huruf-kalimat').teks, 'Halo. Dunia! Apa?');
  assert.equal(murni.terapkanAksi('a\nA\na\n', 'hapus-duplikat', { abaikanHuruf: true }).teks, 'a\n');
  assert.equal(murni.terapkanAksi('a\nA\na\n', 'hapus-duplikat', { abaikanHuruf: false }).teks, 'a\nA\n');
  assert.equal(murni.terapkanAksi('a10\na2\na1', 'urut-natural').teks, 'a1\na2\na10');
  assert.equal(murni.terapkanAksi('satu dua tiga', 'balik-kata').teks, 'tiga dua satu');
  assert.equal(murni.terapkanAksi('a\nb\nc', 'balik-baris').teks, 'c\nb\na');
  const rusak = murni.terapkanAksi('{bukan json}', 'format-json');
  assert.equal(rusak.ok, false);
  assert.equal(rusak.teks, '{bukan json}');
  const st = murni.hitungStatistik('Satu dua.\nTiga empat! Lima?');
  assert.equal(st.kata, 5);
  assert.equal(st.baris, 2);
  assert.equal(st.kalimat, 3);
  assert.ok(st.karakterTanpaSpasi < st.karakter);
});

await uji('3. rantai aksi, pelacak URL, ekstraksi, templat, dan judul otomatis', () => {
  const r = murni.terapkanRantaiAksi('  b  \na  \nb\n', [
    { id: 'pangkas-baris' }, { id: 'hapus-duplikat', opsi: { abaikanHuruf: true } }, { id: 'urut-naik' },
  ]);
  assert.equal(r.ok, true);
  assert.equal(r.teks, 'a\nb\n');
  const gagal = murni.terapkanRantaiAksi('{x}', [{ id: 'huruf-besar' }, { id: 'format-json' }]);
  assert.equal(gagal.ok, false);
  assert.equal(gagal.teks, '{X}');
  const url = murni.hapusPelacakUrl('https://contoh.com/a?utm_source=x&id=9&fbclid=z');
  assert.ok(!url.includes('utm_source'));
  assert.ok(!url.includes('fbclid'));
  assert.ok(url.includes('id=9'));
  assert.deepEqual(murni.ekstrakUrl('A https://a.id B https://b.id.'), ['https://a.id', 'https://b.id']);
  assert.deepEqual(murni.ekstrakEmail('A@B.com dan a@b.com'), ['a@b.com']);
  const t = murni.renderTemplat('Halo {{nama}} — {{tanggal}} — {{clipboard}}', { nama: 'Raka', clipboard: 'Clipboard' }, { sekarang: new Date('2026-12-16T10:00:00Z').getTime() });
  assert.ok(t.teks.startsWith('Halo Raka —'));
  assert.ok(t.teks.endsWith('Clipboard'));
  assert.deepEqual(murni.ekstrakVariabelTemplat('{{nama}} {{nama}} {{ tanggal }}'), ['nama', 'tanggal']);
  assert.ok(murni.buatJudulOtomatis('https://www.example.com/artikel/belajar-js').includes('example.com'));
});

await uji('4. fuzzy/semantic search, highlight, grouping, dan deteksi sensitif', () => {
  const items = [
    murni.normalisasiItem({ id: 'a', judul: 'Resep kopi susu', konten: 'Kopi susu gula aren', dibuat: 1 }),
    murni.normalisasiItem({ id: 'b', judul: 'Belanja', konten: 'Susu dan kopi', dibuat: 2 }),
    murni.normalisasiItem({ id: 'c', judul: 'Kerja', konten: 'Kirim laporan', dibuat: 3 }),
  ];
  assert.equal(murni.cariKlip(items, { kueri: 'kopi' }).length, 2);
  assert.ok(murni.cariKlip(items, { kueri: 'minuman kopi', pintar: true }).length >= 1);
  assert.deepEqual(murni.segmenSorotan('Kopi susu', 'kopi')[0], { teks: 'Kopi', cocok: true });
  assert.ok(murni.kemiripanTeks('kopi susu gula', 'kopi susu aren') > 0.4);
  assert.ok(murni.kelompokkanSerupa(items, { ambang: 0.2 }).length >= 1);
  const sens = murni.deteksiSensitif('Password: hunter2 dan OTP 123456');
  assert.ok(sens.some(s => s.jenis === 'kredensial'));
  assert.ok(sens.some(s => s.jenis === 'otp'));
  assert.equal(murni.deteksiSensitif('Halo, apa kabar?').length, 0);
  const denganSensitif = [
    murni.normalisasiItem({ id: 's', konten: 'Password: hunter2', sensitif: [{ jenis: 'kredensial' }] }),
    murni.normalisasiItem({ id: 'n', konten: 'Halo' }),
  ];
  assert.deepEqual(murni.cariKlip(denganSensitif, { koleksi: 'sensitif' }).map(i => i.id), ['s']);
  assert.doesNotThrow(() => murni.normalisasiItem(null));
  assert.doesNotThrow(() => murni.normalisasiState(null));
  assert.doesNotThrow(() => murni.normalisasiPref(null));
});

await uji('5. storage CRUD, dedup exact, pin, versi, pin usage, dan antrean', async () => {
  simpan.__resetPapanKlipUntukUji();
  let r = await simpan.tambahKlip('  Halo   dunia  ', { judul: 'Sapaan', sumber: { jenis: 'uji' } });
  assert.equal(r.disimpan, true);
  assert.equal(r.item.konten, '  Halo   dunia  ');
  const id = r.item.id;
  r = await simpan.tambahKlip('  Halo   dunia  ');
  assert.equal(r.duplikat, true);
  assert.equal(simpan.ambilItemTerbuka(id).jumlahSalin, 1);
  await simpan.togglePinKlip(id);
  assert.equal(simpan.ambilItemTerbuka(id).disematkan, true);
  await simpan.perbaruiKlip(id, { konten: 'Halo dunia\nBaris baru' });
  let item = simpan.ambilItemTerbuka(id);
  assert.equal(item.konten, 'Halo dunia\nBaris baru');
  assert.equal(item.versi.length, 1);
  await simpan.pulihkanVersiKlip(id, 0);
  assert.equal(simpan.ambilItemTerbuka(id).konten, '  Halo   dunia  ');
  await simpan.tambahAntrean(id);
  assert.deepEqual(simpan.ambilStatePapan().antrean, [id]);
  const next = await simpan.ambilBerikutnyaAntrean();
  assert.equal(next.id, id);
  assert.equal(simpan.ambilStatePapan().antrean.length, 0);
  await simpan.hapusKlip(id);
  assert.equal(simpan.ambilStatePapan().items.length, 0);
});

await uji('6. koleksi terproteksi: ciphertext at rest, PIN, sunting, biometrik API', async () => {
  simpan.__resetPapanKlipUntukUji();
  const { item } = await simpan.tambahKlip('Rahasia negara: kopi susu', { judul: 'Rahasia' });
  const k = await simpan.buatKoleksi('Brankas');
  await simpan.aturKeanggotaanKoleksi(item.id, k.id, true);
  await simpan.lindungiKoleksi(k.id, '1234');
  const snap = simpan.__snapshotPapanKlipUntukUji();
  assert.equal(snap.items[0].konten, '');
  assert.equal(snap.items[0].judul, 'Item terlindungi');
  assert.ok(!JSON.stringify(snap).includes('Rahasia negara'));
  assert.ok(snap.koleksi[0].brankas);
  simpan.kunciKoleksi(k.id);
  assert.equal(simpan.ambilItemTerbuka(item.id).terkunci, true);
  await assert.rejects(() => simpan.bukaKoleksi(k.id, '0000'), /PIN/);
  await simpan.bukaKoleksi(k.id, '1234');
  assert.equal(simpan.ambilItemTerbuka(item.id).konten, 'Rahasia negara: kopi susu');
  await simpan.perbaruiKlip(item.id, { konten: 'Rahasia baru\nBaris 2' });
  assert.equal(simpan.ambilItemTerbuka(item.id).versi.length, 1);
  simpan.kunciKoleksi(k.id);
  assert.equal(simpan.ambilItemTerbuka(item.id).konten, '');
  await simpan.bukaKoleksi(k.id, '1234');
  assert.equal(simpan.ambilItemTerbuka(item.id).konten, 'Rahasia baru\nBaris 2');
  assert.equal(simpan.ambilItemTerbuka(item.id).versi.length, 1);
  /* Regresi: judul+konten yang disimpan bersama tidak boleh memakai snapshot
     lama untuk menimpa isi/versi yang baru saja dihitung. */
  await simpan.perbaruiKlip(item.id, { judul: 'Judul akhir', konten: 'Konten akhir\nBaris 3', tag: ['rahasia'] });
  let setelah = simpan.ambilItemTerbuka(item.id);
  assert.equal(setelah.judul, 'Judul akhir');
  assert.equal(setelah.konten, 'Konten akhir\nBaris 3');
  assert.equal(setelah.versi.length, 2);
  assert.deepEqual(setelah.tag, ['rahasia']);
  simpan.kunciKoleksi(k.id);
  await simpan.bukaKoleksi(k.id, '1234');
  setelah = simpan.ambilItemTerbuka(item.id);
  assert.equal(setelah.judul, 'Judul akhir');
  assert.equal(setelah.konten, 'Konten akhir\nBaris 3');
  assert.equal(setelah.versi.length, 2);
  assert.equal(simpan.statusKoleksi(k.id).terbuka, true);
  assert.equal(typeof simpan.siapkanBiometrikKoleksi, 'function');
});

await uji('7. enkripsi seluruh penyimpanan & cadangan terenkripsi', async () => {
  simpan.__resetPapanKlipUntukUji();
  await simpan.tambahKlip('Data sangat rahasia', { judul: 'Rahasia' });
  await simpan.pasangEnkripsiLokal('frasa-rahasia-123');
  const state = simpan.__snapshotPapanKlipUntukUji();
  assert.equal(state.pref.enkripsiLokal, true);
  const backup = await simpan.eksporPapanKlip({ terenkripsi: true, frasa: 'kunci-cadangan-123' });
  assert.ok(!backup.includes('Data sangat rahasia'));
  assert.equal(JSON.parse(backup).format, 'hara-papan-klip-cadangan-terenkripsi');
  await simpan.imporPapanKlip(backup, { frasa: 'kunci-cadangan-123', mode: 'ganti' });
  assert.equal(simpan.ambilStatePapan().items[0].konten, 'Data sangat rahasia');
  await assert.rejects(() => simpan.imporPapanKlip(backup, { frasa: 'salah', mode: 'gabung' }), /sandi|rusak/);
});

await uji('8a. retensi tidak menghapus klip tersemat & galat muat punya UI aman', async () => {
  simpan.__resetPapanKlipUntukUji();
  const a = await simpan.tambahKlip('Klip tersemat', { disematkan: true });
  const b = await simpan.tambahKlip('Klip biasa');
  await simpan.perbaruiKlip(a.item.id, { kedaluwarsa: Date.now() - 1000 });
  await simpan.perbaruiKlip(b.item.id, { kedaluwarsa: Date.now() - 1000 });
  assert.equal(await simpan.bersihkanKedaluwarsa(), 1);
  assert.deepEqual(simpan.ambilStatePapan().items.map(i => i.id), [a.item.id]);
  __uiPapanKlip.galatMuat = 'Penyimpanan rusak';
  __uiPapanKlip.terkunciGlobal = false;
  __uiPapanKlip.siap = false;
  const html = renderPapanKlip();
  assert.ok(html.includes('Papan Klip tidak dapat dimuat'));
  assert.ok(html.includes('data-pk="muat-ulang"'));
  __uiPapanKlip.galatMuat = '';
  __uiPapanKlip.siap = true;
});

await uji('8b. form keanggotaan koleksi memakai id koleksi yang benar', async () => {
  simpan.__resetPapanKlipUntukUji();
  const { item } = await simpan.tambahKlip('Item A', { judul: 'Item A' });
  const k1 = await simpan.buatKoleksi('Satu');
  const k2 = await simpan.buatKoleksi('Dua');
  await simpan.aturKeanggotaanKoleksi(item.id, k1.id, true);
  Object.assign(__uiPapanKlip, {
    siap: true, memuat: false, terkunciGlobal: false, galatMuat: '', tab: 'semua',
    kueri: '', tipe: 'semua', koleksi: 'semua', tanggal: 'semua', urut: 'terbaru',
    pintar: false, dialog: null, modePilih: false,
  });
  __uiPapanKlip.pilih.clear();
  pasangEventPapanKlip();
  document.getElementById('wrap').innerHTML = renderPapanKlip();
  document.querySelector(`[data-pk="detail"][data-id="${item.id}"]`).click();
  document.querySelector(`[data-pk="pilih-koleksi-item"][data-id="${item.id}"]`).click();
  const form = document.getElementById('pk-form-pilih-koleksi');
  assert.ok(form);
  form.elements['kol-' + k1.id].checked = false;
  form.elements['kol-' + k2.id].checked = true;
  form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await new Promise(r => setTimeout(r, 40));
  assert.deepEqual(simpan.ambilItemTerbuka(item.id).koleksi, [k2.id]);
});

await uji('8c. biometrik PRF yang baru tersedia saat get() tetap bisa dipakai', async () => {
  simpan.__resetPapanKlipUntukUji();
  const k = await simpan.buatKoleksi('Bio');
  await simpan.lindungiKoleksi(k.id, '1234');
  const kunciPrf = new Uint8Array(32).fill(7);
  const cred = {
    rawId: Uint8Array.from([1, 2, 3]).buffer,
    getClientExtensionResults: () => ({ prf: {} }),
  };
  const nav = dom.window.navigator;
  const lama = Object.getOwnPropertyDescriptor(nav, 'credentials');
  Object.defineProperty(nav, 'credentials', {
    configurable: true,
    value: {
      create: async () => cred,
      get: async () => ({
        getClientExtensionResults: () => ({ prf: { results: { first: kunciPrf.buffer } } }),
      }),
    },
  });
  try {
    assert.equal(await simpan.siapkanBiometrikKoleksi(k.id), true);
    assert.ok(simpan.ambilStatePapan().koleksi.find(x => x.id === k.id).biometrik);
    simpan.kunciKoleksi(k.id);
    assert.equal(await simpan.bukaKoleksiBiometrik(k.id), true);
    assert.equal(simpan.statusKoleksi(k.id).terbuka, true);
  } finally {
    if (lama) Object.defineProperty(nav, 'credentials', lama);
    else delete nav.credentials;
  }
});

await uji('8d. jeda/pengecualian manual dan retensi batas item diterapkan langsung', async () => {
  simpan.__resetPapanKlipUntukUji();
  await simpan.simpanPrefPapan({ jedaRekam: true, tipeDikecualikan: ['url'] });
  let r = await simpan.tambahKlip('https://contoh.com', { manualClipboard: true });
  assert.equal(r.disimpan, false);
  assert.equal(r.alasan, 'dikecualikan');
  r = await simpan.tambahKlip('teks manual saat jeda', { manualClipboard: true });
  assert.equal(r.disimpan, true);
  r = await simpan.tambahKlip('teks otomatis saat jeda');
  assert.equal(r.disimpan, false);
  assert.equal(r.alasan, 'jeda');

  simpan.__resetPapanKlipUntukUji();
  for (let i = 0; i < 25; i++) {
    await simpan.tambahKlip(`item ${i}`, { tanpaDedup: true, paksa: true });
  }
  assert.equal(simpan.ambilStatePapan().items.length, 25);
  await simpan.simpanPrefPapan({ maksItem: 20 });
  assert.equal(simpan.ambilStatePapan().items.length, 20);
});

await uji('8e. hapus semua tidak mematikan enkripsi lokal', async () => {
  simpan.__resetPapanKlipUntukUji();
  await simpan.tambahKlip('rahasia', { judul: 'Rahasia' });
  await simpan.pasangEnkripsiLokal('frasa-rahasia-123');
  await simpan.hapusSemuaPapan();
  assert.equal(simpan.ambilStatePapan().items.length, 0);
  assert.equal(simpan.ambilStatePapan().pref.enkripsiLokal, true);
  simpan.kunciSesiPapan();
  const status = await simpan.statusPenyimpananPapan();
  assert.equal(status.terkunci, true);
  await simpan.muatPapanKlip({ frasa: 'frasa-rahasia-123' });
  assert.equal(simpan.ambilStatePapan().items.length, 0);
});

await uji('8f. koleksi terproteksi mewajibkan cadangan terenkripsi', async () => {
  simpan.__resetPapanKlipUntukUji();
  const { item } = await simpan.tambahKlip('rahasia koleksi', { judul: 'Rahasia' });
  const k = await simpan.buatKoleksi('Brankas');
  await simpan.aturKeanggotaanKoleksi(item.id, k.id, true);
  await simpan.lindungiKoleksi(k.id, '1234');
  await assert.rejects(() => simpan.eksporPapanKlip({ terenkripsi: false }), /terenkripsi/);
  const backup = await simpan.eksporPapanKlip({ terenkripsi: true, frasa: 'kunci-cadangan-123' });
  assert.equal(JSON.parse(backup).format, 'hara-papan-klip-cadangan-terenkripsi');
  assert.ok(!backup.includes('rahasia koleksi'));
});

await uji('8g. share saat brankas global terkunci ditunda lalu diproses', async () => {
  simpan.__resetPapanKlipUntukUji();
  await simpan.pasangEnkripsiLokal('frasa-rahasia-123');
  simpan.kunciSesiPapan();
  await tanganiShareKePapan({ title: 'Share', text: 'Teks dari share tertunda' });
  await simpan.muatPapanKlip({ frasa: 'frasa-rahasia-123' });
  await prosesShareTertunda();
  assert.equal(simpan.ambilStatePapan().items.length, 1);
  assert.equal(simpan.ambilStatePapan().items[0].konten, 'Teks dari share tertunda');
});

await uji('8h. konten sensitif disamarkan di daftar, antrean, dan templat', async () => {
  simpan.__resetPapanKlipUntukUji();
  const { item } = await simpan.tambahKlip('OTP 123456 untuk masuk', { judul: 'OTP 123456' });
  await simpan.perbaruiKlip(item.id, { adalahTemplat: true });
  await simpan.tambahAntrean(item.id);
  Object.assign(__uiPapanKlip, {
    siap: true, memuat: false, terkunciGlobal: false, galatMuat: '', tab: 'semua',
    kueri: '', tipe: 'semua', koleksi: 'semua', tanggal: 'semua', urut: 'terbaru',
    pintar: false, dialog: null, modePilih: false,
  });
  __uiPapanKlip.pilih.clear();
  __uiPapanKlip.ungkap.clear();
  const html = renderPapanKlip();
  assert.ok(!html.includes('OTP 123456 untuk masuk'));
  assert.ok(html.includes('Konten sensitif'));
  __uiPapanKlip.tab = 'antrean';
  assert.ok(!renderPapanKlip().includes('OTP 123456 untuk masuk'));
  __uiPapanKlip.tab = 'templat';
  assert.ok(!renderPapanKlip().includes('OTP 123456 untuk masuk'));
  samarkanSemua();
  __uiPapanKlip.tab = 'semua';
});

await uji('8i. dialog dapat ditutup saat navigasi & aksi tipe membuka pratinjau', async () => {
  simpan.__resetPapanKlipUntukUji();
  const url = await simpan.tambahKlip('https://contoh.com/?utm_source=x&id=9', { judul: 'Tautan' });
  const json = await simpan.tambahKlip('{"a":1,"b":[2]}', { judul: 'Data' });
  Object.assign(__uiPapanKlip, {
    siap: true, memuat: false, terkunciGlobal: false, galatMuat: '', tab: 'semua',
    kueri: '', tipe: 'semua', koleksi: 'semua', tanggal: 'semua', urut: 'terbaru',
    pintar: false, dialog: null, modePilih: false,
  });
  __uiPapanKlip.pilih.clear();
  __uiPapanKlip.ungkap.clear();
  pasangEventPapanKlip();
  document.getElementById('wrap').innerHTML = renderPapanKlip();
  document.querySelector(`[data-pk="detail"][data-id="${url.item.id}"]`).click();
  assert.ok(__uiPapanKlip.dialog);
  assert.equal(tutupDialogPapan(), true);
  assert.equal(__uiPapanKlip.dialog, null);

  document.querySelector(`[data-pk="detail"][data-id="${url.item.id}"]`).click();
  const tombolUrl = document.querySelector(`[data-pk="aksi-tipe"][data-id="${url.item.id}"]`);
  assert.ok(tombolUrl);
  tombolUrl.click();
  assert.equal(__uiPapanKlip.dialog.jenis, 'aksi');
  assert.equal(__uiPapanKlip.dialog.langkah[0].id, 'hapus-pelacak');
  const pratinjauUrl = [...document.querySelectorAll('#pk-dialog-layer .pk-preview')].map(x => x.textContent);
  assert.ok(pratinjauUrl[0].includes('utm_source'));
  assert.ok(!pratinjauUrl[1].includes('utm_source'));
  assert.ok(pratinjauUrl[1].includes('id=9'));
  tutupDialogPapan();

  document.querySelector(`[data-pk="detail"][data-id="${json.item.id}"]`).click();
  const tombolJson = document.querySelector(`[data-pk="aksi-tipe"][data-id="${json.item.id}"][data-aksi="format-json"]`);
  assert.ok(tombolJson);
  tombolJson.click();
  assert.equal(__uiPapanKlip.dialog.langkah[0].id, 'format-json');
  const pratinjau = document.getElementById('pk-dialog-layer').textContent;
  assert.ok(pratinjau.includes('"a": 1'));
  tutupDialogPapan();

  document.querySelector(`[data-pk="detail"][data-id="${json.item.id}"]`).click();
  assert.ok(document.getElementById('pk-dialog-layer').textContent.includes('Ringkasan'));
  tutupDialogPapan();
});

await uji('8j. input besar, impor rusak, dan toggle templat tetap aman', async () => {
  simpan.__resetPapanKlipUntukUji();
  const besar = 'x'.repeat(250000);
  const mulai = Date.now();
  const r = await simpan.tambahKlip(besar, { paksa: true, tanpaDedup: true });
  assert.equal(r.disimpan, true);
  assert.equal(r.item.konten.length, murni.BATAS_KONTEN);
  assert.ok(Date.now() - mulai < 2000, 'input besar tidak boleh memicu pemrosesan kuadratik');
  assert.ok(r.item.ringkasan.length <= 180);
  await assert.rejects(() => simpan.imporPapanKlip('{bukan json'), /cadangan|format/i);
  await assert.rejects(() => simpan.imporPapanKlip(JSON.stringify({ format: 'lain' })), /cadangan|format/i);

  Object.assign(__uiPapanKlip, {
    siap: true, memuat: false, terkunciGlobal: false, galatMuat: '', tab: 'semua',
    kueri: '', tipe: 'semua', koleksi: 'semua', tanggal: 'semua', urut: 'terbaru',
    pintar: false, dialog: null, modePilih: false,
  });
  document.getElementById('wrap').innerHTML = renderPapanKlip();
  document.querySelector(`[data-pk="detail"][data-id="${r.item.id}"]`).click();
  document.querySelector(`[data-pk="jadikan-templat"][data-id="${r.item.id}"]`).click();
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.equal(simpan.ambilItemTerbuka(r.item.id).adalahTemplat, true);
  tutupDialogPapan();
});

await uji('8. kontrak UI, pencarian/filter, dialog aksi, dan aksesibilitas dasar', async () => {
  simpan.__resetPapanKlipUntukUji();
  await simpan.tambahKlip('https://contoh.com/?utm_source=x', { judul: 'Tautan' });
  await simpan.tambahKlip('Belanja: susu, kopi', { judul: 'Belanja' });
  pasangEventPapanKlip();
  __uiPapanKlip.siap = true;
  __uiPapanKlip.terkunciGlobal = false;
  const html = renderPapanKlip();
  assert.ok(html.includes('pk-root'));
  assert.ok(html.includes('Papan Klip'));
  assert.ok(html.includes('role="tablist"'));
  assert.ok(html.includes('Ambil dari clipboard'));
  assert.ok(html.includes('aria-label'));
  document.getElementById('wrap').innerHTML = html;
  assert.ok(document.querySelector('.pk-card'));
  /* UI internal: tab dan pencarian tidak melempar serta mempersempit daftar. */
  __uiPapanKlip.kueri = 'belanja';
  const filtered = murni.cariKlip(simpan.daftarItemTerbuka(), { kueri: __uiPapanKlip.kueri });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].judul, 'Belanja');
  const appSrc = fs.readFileSync('docs/app.js', 'utf8');
  assert.ok(appSrc.includes('papan-klip'));
  assert.ok(appSrc.includes("go('klip')"));
  const routerSrc = fs.readFileSync('docs/core/router.js', 'utf8');
  assert.ok(routerSrc.includes("'klip'"));
  const bridge = fs.readFileSync('android/app/src/main/java/id/hara/app/MainActivity.java', 'utf8');
  assert.ok(bridge.includes('readClipboardText'));
  assert.ok(bridge.includes('writeClipboardText'));
  const manifest = fs.readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
  assert.ok(manifest.includes('PapanKlipTileService'));
});


await uji('9. paritas i18n EN/JA untuk semua string Papan Klip', async () => {
  const { EN } = await import(`../../docs/core/bahasa-en.js${q}`);
  const { JA } = await import(`../../docs/core/bahasa-ja.js${q}`);
  const strings = new Set();
  for (const p of fs.readdirSync('docs/papan-klip').filter(x => x.endsWith('.js') && !x.startsWith('i18n-'))) {
    const src = fs.readFileSync(`docs/papan-klip/${p}`, 'utf8');
    for (const m of src.matchAll(/tr\('((?:[^'\\]|\\.)*)'/g)) strings.add(m[1]);
    for (const m of src.matchAll(/tr\("((?:[^"\\]|\\.)*)"/g)) strings.add(m[1]);
  }
  const src = fs.readFileSync('docs/papan-klip/murni.js', 'utf8');
  for (const m of src.matchAll(/label: '((?:[^'\\]|\\.)*)'/g)) strings.add(m[1]);
  for (const m of src.matchAll(/grup: '((?:[^'\\]|\\.)*)'/g)) strings.add(m[1]);
  for (const k of ['Teks','URL','Email','Telepon','JSON','Kode','Markdown','Warna','Tanggal','Kunci privat','Kata sandi / kredensial','Token akses','Nomor kartu','Kode OTP','Item terlindungi','Tanpa judul','Sembunyikan','Tampilkan']) strings.add(k);
  const hilangEn = [...strings].filter(k => !EN[k]);
  const hilangJa = [...strings].filter(k => !JA[k]);
  assert.deepEqual(hilangEn, [], `EN kurang: ${hilangEn.join(', ')}`);
  assert.deepEqual(hilangJa, [], `JA kurang: ${hilangJa.join(', ')}`);
  assert.equal(EN['Papan Klip'], 'Clipboard');
  assert.equal(JA['Papan Klip'], 'クリップボード');
});

console.log(`\n✓ Papan Klip: ${lulus} uji LULUS.`);