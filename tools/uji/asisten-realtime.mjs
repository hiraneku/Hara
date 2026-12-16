// Suite Uji Otomatis — Asisten Cepat Real-Time & Sadar Konteks Layar (Batch 1, 2, 3)
// Memverifikasi kontrak 3-lapis, privasi AES-GCM, KV-cache system[0], routing tool dinamis,
// Omnibar AI, UI Bottom Sheet & Hold-to-Talk, i18n EN/JA, sprite SVG, token CSS, & integrasi Android.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
globalThis.Event = dom.window.Event;
globalThis.CustomEvent = dom.window.CustomEvent;

const {
  daftarkanKonteksLayar, ambilKonteksLayarAktif, bekukanKonteksLayar,
  ambilKonteksBeku, lepasBekuKonteksLayar, formatKonteksLayarUntukPrompt,
} = await import('../../docs/core/konteks-layar.js');
const { pilihKategoriToolRelevan } = await import('../../docs/asisten/tools.js');
const { rakitKonteksOptimal } = await import('../../docs/asisten/konteks.js');
const { deteksiPerintahOmnibar, ambilPrefOverlay, simpanPrefOverlay, initAsistenCepat, bukaAsistenCepat, tutupAsistenCepat } = await import('../../docs/asisten/overlay-cepat.js');
const { EN } = await import('../../docs/core/bahasa-en.js');
const { JA } = await import('../../docs/core/bahasa-ja.js');

const hasil = [];
const tes = (nama, fn) => {
  try { fn(); hasil.push({ nama, ok: true }); }
  catch (e) { hasil.push({ nama, ok: false, err: e?.message || String(e) }); }
};

tes('1. Registri 3-lapis & pemetaan sub-layar', () => {
  daftarkanKonteksLayar('dompet', layar => ({
    modul: 'dompet',
    namaModul: 'Dompet Pribadi',
    terkunci: false,
    tab: layar === 'dompet' ? 'harian' : layar,
    state: { saldoAman: 'Rp120.000', bulan: '2026-12' },
    selection: { jenis: 'transaksi', id: 'tx-1', judul: 'Kopi susu', ekstra: { nominal: 25000 } },
    chips: [{ id: 'c1', label: 'Cek', prompt: 'Cek' }],
  }));
  const ctx = ambilKonteksLayarAktif('dompet');
  assert.equal(ctx.modul, 'dompet');
  assert.equal(ctx.tab, 'harian');
  assert.equal(ctx.terkunci, false);
  assert.equal(ctx.state.saldoAman, 'Rp120.000');
  assert.equal(ctx.selection.id, 'tx-1');
  assert.equal(ctx.chips.length, 1);
});

tes('2. Penegakan privasi AES-GCM: terkunci=true mengosongkan state, selection, dan prompt sensitif', () => {
  daftarkanKonteksLayar('ritme', () => ({
    modul: 'ritme',
    namaModul: 'Ritme Harian',
    terkunci: true,
    state: { mood: 'Sangat sensitif', catatan: 'RAHASIA 999' },
    selection: { jenis: 'checkin', id: 'sec-1', judul: 'Curhat Pribadi', teks: 'RAHASIA' },
  }));
  const ctx = ambilKonteksLayarAktif('ritme');
  assert.equal(ctx.terkunci, true);
  assert.deepEqual(ctx.state, {});
  assert.equal(ctx.selection, null);
  const prompt = formatKonteksLayarUntukPrompt(ctx);
  assert.ok(!prompt.includes('RAHASIA'), 'Data sensitif tidak boleh bocor ke prompt!');
  assert.ok(prompt.toLowerCase().includes('terkunci'));
});

tes('3. Lazy snapshot freeze/unfreeze', () => {
  let hitung = 0;
  daftarkanKonteksLayar('zine', () => ({ modul: 'zine', namaModul: 'Zine Studio', state: { v: ++hitung } }));
  const beku1 = bekukanKonteksLayar('zine');
  const beku2 = ambilKonteksBeku();
  assert.equal(beku1.state.v, beku2.state.v);
  assert.equal(hitung, 1, 'Snapshot beku tidak boleh memanggil ulang provider');
  lepasBekuKonteksLayar();
  assert.equal(ambilKonteksBeku(), null);
});

tes('4. Batas keras panjang prompt konteks layar (<= 680 char)', () => {
  const besar = {
    modul: 'notes',
    namaModul: 'Catatan',
    terkunci: false,
    tab: 'editor',
    state: { a: 'x'.repeat(500), b: 'y'.repeat(500) },
    selection: { jenis: 'seleksi', judul: 'Panjang', teks: 'z'.repeat(900) },
  };
  const out = formatKonteksLayarUntukPrompt(besar, 680);
  assert.ok(out.length <= 680, `Panjang ${out.length} > 680`);
});

tes('5. Routing tool dinamis mengenali dompet, ritme, zine, editor, musik, foto, pixel', () => {
  assert.ok(pilihKategoriToolRelevan('ringkas', 'dompet').has('beranda'));
  assert.ok(pilihKategoriToolRelevan('ringkas', 'ritme').has('beranda'));
  assert.ok(pilihKategoriToolRelevan('ringkas', 'zine').has('kreatif'));
  assert.ok(pilihKategoriToolRelevan('rapikan', 'editor').has('catatan'));
  assert.ok(pilihKategoriToolRelevan('putar', 'musik').has('musik'));
  assert.ok(pilihKategoriToolRelevan('atur', 'foto').has('kreatif'));
  assert.ok(pilihKategoriToolRelevan('palet', 'pixel').has('kreatif'));
});

tes('6. KV-cache system[0] tetap identik byte-per-byte dengan & tanpa screenContext', () => {
  const base = {
    karakter: { id: 'hara', nama: 'Hara', peran: 'Teman' },
    pref: { budgetToken: 2048 },
    riwayat: [{ peran: 'user', teks: 'Halo' }],
    pesanSekarang: 'Ringkas layar ini',
  };
  const kTanpa = rakitKonteksOptimal({ ...base, screenContext: null });
  const kDengan = rakitKonteksOptimal({
    ...base,
    screenContext: { modul: 'dompet', namaModul: 'Dompet Pribadi', tab: 'harian', terkunci: false, state: { saldo: 'Rp50.000' } },
  });
  assert.equal(kTanpa.pesan[0].content, kDengan.pesan[0].content, 'system[0] harus byte-for-byte identik!');
  const seluruhTeks = kDengan.pesan.map(m => m.content).join('\n');
  assert.ok(seluruhTeks.includes('Dompet Pribadi'), 'Layer 2 harus memuat konteks layar');
  assert.ok(kDengan.anggaran.screenCtx > 0, 'anggaran.screenCtx harus > 0');
  assert.ok(kDengan.anggaran.total > kTanpa.anggaran.total, 'Anggaran token harus menghitung screenContext');
});

tes('7. Deteksi perintah Omnibar AI (Dompet, Ritme, Tanya terbuka, dan non-AI pendek)', () => {
  assert.equal(deteksiPerintahOmnibar('kopi 25rb')?.jenis, 'dompet_catat');
  assert.equal(deteksiPerintahOmnibar('gaji +5jt')?.jenis, 'dompet_catat');
  assert.equal(deteksiPerintahOmnibar('tenang 4 habis baca')?.jenis, 'ritme_catat');
  assert.equal(deteksiPerintahOmnibar('apa fokus utamaku hari ini?')?.jenis, 'tanya_cepat');
  assert.equal(deteksiPerintahOmnibar('ok'), null);
});

tes('8. Persistensi preferensi overlay & kapsul (default aman)', () => {
  localStorage.clear();
  const d = ambilPrefOverlay();
  assert.equal(d.kapsulAktif, true);
  assert.equal(d.konteksOtomatis, true);
  const u = simpanPrefOverlay({ kapsulAktif: false, sisiKapsul: 'kiri', yKapsul: 0.4 });
  assert.equal(u.kapsulAktif, false);
  assert.equal(u.sisiKapsul, 'kiri');
  assert.equal(ambilPrefOverlay().yKapsul, 0.4);
});

tes('9. Semua 8 modul terdaftar di sumber & integrasi app.js/palette/index.html utuh', () => {
  const cek = [
    ['docs/app.js', "daftarkanKonteksLayar('home'"],
    ['docs/app.js', "daftarkanKonteksLayar('notes'"],
    ['docs/app.js', 'initAsistenCepat()'],
    ['docs/app.js', 'pasangHoldToTalkFab'],
    ['docs/app.js', 'daftarkanOmnibar'],
    ['docs/app.js', 'window.__haraAksiCepat'],
    ['docs/dompet/index.js', "daftarkanKonteksLayar('dompet'"],
    ['docs/ritme/index.js', "daftarkanKonteksLayar('ritme'"],
    ['docs/zine/index.js', "daftarkanKonteksLayar('zine'"],
    ['docs/foto/index.js', "daftarkanKonteksLayar('foto'"],
    ['docs/pixel/index.js', "daftarkanKonteksLayar('pixel'"],
    ['docs/musik/index.js', "daftarkanKonteksLayar('musik'"],
    ['docs/index.html', 'asisten-overlay.css'],
    ['docs/index.html', 'id="asisten-cepat-btn"'],
    ['docs/notes/views/misc.js', 'data-ac-pref-kapsul'],
    ['docs/notes/views/misc.js', 'data-ac-pref-konteks'],
  ];
  for (const [f, needle] of cek) {
    assert.ok(fs.readFileSync(f, 'utf8').includes(needle), `${f} hilang "${needle}"`);
  }
});

tes('10. Integrasi Android native (AsistenTileService, shortcuts.xml, Manifest, MainActivity)', () => {
  assert.ok(fs.existsSync('android/app/src/main/java/id/hara/app/AsistenTileService.java'));
  assert.ok(fs.existsSync('android/app/src/main/res/drawable/ic_tile_asisten.xml'));
  assert.ok(fs.existsSync('android/app/src/main/res/xml/shortcuts.xml'));
  const mf = fs.readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
  assert.ok(mf.includes('.AsistenTileService'));
  assert.ok(mf.includes('@xml/shortcuts'));
  const ma = fs.readFileSync('android/app/src/main/java/id/hara/app/MainActivity.java', 'utf8');
  assert.ok(ma.includes('hara_teks'));
});

tes('11. Token CSS asisten-overlay.css & sprite SVG valid 100%', () => {
  const html = fs.readFileSync('docs/index.html', 'utf8');
  const tokens = fs.readFileSync('docs/styles/tokens.css', 'utf8');
  const css = fs.readFileSync('docs/styles/asisten-overlay.css', 'utf8');
  const defined = new Set([...tokens.matchAll(/(--[a-z0-9-]+)\s*:/gi)].map(m => m[1]));
  const undef = [...new Set([...css.matchAll(/var\((--[a-z0-9-]+)/gi)].map(m => m[1]))].filter(v => !defined.has(v));
  assert.deepEqual(undef, [], `Token CSS tak terdefinisi: ${undef.join(', ')}`);
  const sprites = new Set([...html.matchAll(/id="(i-[^"]+)"/g)].map(m => m[1]));
  const used = [...new Set([...fs.readFileSync('docs/asisten/overlay-cepat.js', 'utf8').matchAll(/ico\('(i-[^']+)'/g)].map(m => m[1]))].filter(x => !sprites.has(x));
  assert.deepEqual(used, [], `Sprite SVG hilang: ${used.join(', ')}`);
});

tes('12. Simetri kamus i18n EN & JA untuk seluruh teks Asisten Cepat', () => {
  const keys = ['Asisten Cepat', 'Kapsul asisten mengambang', 'Konteks layar otomatis', 'Lepas konteks layar', 'Terapkan ke', 'Catat ke Dompet: {teks}', 'Check-in Ritme: {teks}', 'Tanya Asisten: {teks}'];
  for (const k of keys) {
    assert.ok(k in EN, `EN hilang: ${k}`);
    assert.ok(k in JA, `JA hilang: ${k}`);
  }
});

/* Regresi mobile: sheet tetap terlihat di atas keyboard dan tidak memaksa
   keyboard terbuka begitu tombol AI disentuh. */
{
  let ok = true;
  let err = '';
  try {
    Object.defineProperty(dom.window.navigator, 'maxTouchPoints', { configurable: true, value: 1 });
    Object.defineProperty(dom.window, 'innerHeight', { configurable: true, value: 800 });
    Object.defineProperty(dom.window, 'visualViewport', {
      configurable: true,
      value: { height: 400, offsetTop: 0, addEventListener() {} },
    });
    initAsistenCepat();
    bukaAsistenCepat();
    const sheet = document.getElementById('ac-sheet');
    assert.ok(sheet?.classList.contains('on'));
    assert.equal(sheet.style.bottom, '400px');
    await new Promise(r => setTimeout(r, 180));
    assert.notEqual(document.activeElement?.id, 'ac-input', 'keyboard tidak boleh dipaksa terbuka di layar sentuh');
    tutupAsistenCepat();
    assert.equal(sheet.style.bottom, '');
  } catch (e) { ok = false; err = e?.message || String(e); }
  hasil.push({ nama: '13. Mobile: Asisten Cepat tidak tertutup keyboard dan tidak autofocus', ok, err });
}

let gagal = 0;
for (const h of hasil) {
  console.log(`${h.ok ? 'PASS' : 'FAIL'} ${h.nama}${h.ok ? '' : ' — ' + h.err}`);
  if (!h.ok) gagal++;
}
console.log(`\nTotal: ${hasil.length - gagal}/${hasil.length} lulus`);
process.exit(gagal ? 1 : 0);
