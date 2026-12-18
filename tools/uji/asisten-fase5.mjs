/* Pengujian menyeluruh Asisten Karakter Hara — Fase 5:
   Mode Online Opsional (Web Search + Kutipan Sumber), Living Context Granular,
   Avatar Ekspresif 6 Kondisi, Mode Suara Lokal (TTS & Dikte), & Integrasi Lintas Modul */

import { JSDOM } from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { indexedDB as fakeIDB } from 'fake-indexeddb';

process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'));

const dom = new JSDOM(fs.readFileSync('docs/index.html', 'utf8'), {
  url: 'https://hara.test/',
  pretendToBeVisual: true,
});
const { window: w } = dom;
w.indexedDB = fakeIDB;
for (const k of [
  'document', 'getSelection', 'HTMLElement', 'Node', 'Range', 'MouseEvent',
  'KeyboardEvent', 'Event', 'InputEvent', 'localStorage', 'Image', 'NodeFilter', 'FormData',
]) {
  if (w[k] !== undefined) globalThis[k] = w[k];
}
globalThis.window = w;
globalThis.requestAnimationFrame = w.requestAnimationFrame.bind(w);
globalThis.self = w;
globalThis.indexedDB = w.indexedDB;
globalThis.addEventListener = w.addEventListener.bind(w);
Object.defineProperty(globalThis, 'navigator', { value: w.navigator, configurable: true });
w.URL.createObjectURL = () => 'blob:f5/1';
w.URL.revokeObjectURL = () => {};
globalThis.URL = w.URL;

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)[1];
await import(`../../docs/app.js?v=${V}`);

const { go } = await import(`../../docs/core/router.js?v=${V}`);
const { state } = await import(`../../docs/core/store.js?v=${V}`);
const { EN } = await import(`../../docs/core/bahasa-en.js?v=${V}`);
const { JA } = await import(`../../docs/core/bahasa-ja.js?v=${V}`);
const { pasangKunci, resetSesi } = await import(`../../docs/notes/kunci.js?v=${V}`);

const {
  ambilSetelanWeb, simpanSetelanWeb, resetCacheWeb,
  sanitasiUrlWeb, deteksiKueriWeb, cariWebPublik, bacaHalamanWeb, formatKonteksWebUntukLlm,
} = await import(`../../docs/asisten/cari-web.js?v=${V}`);

const {
  EKSPRESI_META, tentukanEkspresiKarakter, htmlBadgeEkspresi,
} = await import(`../../docs/asisten/ekspresi.js?v=${V}`);

const {
  simpanSetelanSuara, bersihkanTeksUntukTts,
  bacakanTeks, hentikanBicara, idPesanDibaca, mulaiDikteSuara, hentikanDikteSuara, sedangDikteSuara,
} = await import(`../../docs/asisten/suara.js?v=${V}`);

const { jalankanTool, daftarSkemaTools } = await import(`../../docs/asisten/tools.js?v=${V}`);
const { ambilPrefAsisten, ubahPrefAsisten, sesiAktif, buatSesiBaru } = await import(`../../docs/asisten/simpan.js?v=${V}`);
const { kumpulkanLivingContext } = await import(`../../docs/asisten/rag-lokal.js?v=${V}`);
const { prosesPesanHybrid } = await import(`../../docs/asisten/router-otak.js?v=${V}`);
const { kirimPesanPengguna, bukaAsistenDenganCatatan } = await import(`../../docs/asisten/layar.js?v=${V}`);
const { karakterAktif } = await import(`../../docs/asisten/karakter.js?v=${V}`);
const { menuCatatan } = await import(`../../docs/notes/menus/note-menu.js?v=${V}`);
const { spotlightPillHtml, tutupSpotlight, pasangSpotlightBeranda } = await import(`../../docs/home/beranda-spotlight.js?v=${V}`);

let lolos = 0;
let gagal = 0;

async function uji(nama, fn) {
  try {
    await fn();
    console.log(`  OK  ${nama}`);
    lolos++;
  } catch (e) {
    console.error(`  FAIL ${nama}:`, e?.stack || e);
    gagal++;
  }
}

console.log('=== UJI ASISTEN HARA FASE 5 (Mode Online Opsional, Living Context, Ekspresi, Suara, & Lintas Modul) ===');

await uji('1. Audit Native Android: LocalLlmPlugin webSearch, anti-SSRF fetchWebPage, & Android TextToSpeech', () => {
  const javaSrc = fs.readFileSync('android/app/src/main/java/id/hara/app/LocalLlmPlugin.java', 'utf8');
  assert.ok(javaSrc.includes('public void webSearch(PluginCall call)'), 'Harus ada metode native webSearch');
  assert.ok(javaSrc.includes('public void fetchWebPage(PluginCall call)'), 'Harus ada metode native fetchWebPage');
  assert.ok(javaSrc.includes('private boolean isPublicHttpUrl'), 'Harus ada guard anti-SSRF isPublicHttpUrl');
  assert.ok(javaSrc.includes('isLoopbackAddress()') && javaSrc.includes('isSiteLocalAddress()'), 'Anti-SSRF harus menolak loopback & IP privat');
  assert.ok(javaSrc.includes('public void speakText(PluginCall call)'), 'Harus ada metode native speakText');
  assert.ok(javaSrc.includes('public void stopSpeaking(PluginCall call)'), 'Harus ada metode native stopSpeaking');
  assert.ok(javaSrc.includes('ttsEngine.shutdown()'), 'TextToSpeech harus dibersihkan di handleOnDestroy');
});

await uji('2. Mode Online Opsional: Offline Murni default + sanitasi URL anti-SSRF/XSS + guard tool', async () => {
  localStorage.removeItem('hara.v5.asisten.web');
  resetCacheWeb();
  const def = ambilSetelanWeb();
  assert.equal(def.modeWeb, 'offline', 'Default mutlak harus offline');

  /* Guard saat offline harus menolak pencarian web & baca halaman */
  const rOffline = await cariWebPublik('cuaca balikpapan');
  assert.equal(rOffline.ok, false);
  assert.equal(rOffline.diblokirOffline, true);

  const tOffline = await jalankanTool('web_search', { query: 'berita teknologi' });
  assert.equal(tOffline.ok, false);
  assert.ok(tOffline.aksi?.some(a => a.jenis === 'aktifkan-web'), 'Harus menawarkan aksi aktifkan-web 1-ketuk');

  /* Sanitasi URL menolak protokol berbahaya & alamat lokal */
  assert.equal(sanitasiUrlWeb('javascript:alert(1)'), '');
  assert.equal(sanitasiUrlWeb('file:///etc/passwd'), '');
  assert.equal(sanitasiUrlWeb('http://localhost:8080/secret'), '');
  assert.equal(sanitasiUrlWeb('http://127.0.0.1/admin'), '');
  assert.equal(sanitasiUrlWeb('http://192.168.1.1/router'), '');
  assert.equal(sanitasiUrlWeb('https://en.wikipedia.org/wiki/Balikpapan'), 'https://en.wikipedia.org/wiki/Balikpapan');

  /* Deteksi kebutuhan web */
  assert.equal(deteksiKueriWeb('cari di web berita terbaru hari ini', { modeWeb: 'minta' }).perluWeb, true);
  assert.equal(deteksiKueriWeb('siapa presiden indonesia sekarang?', { modeWeb: 'otomatis' }).perluWeb, true);
  assert.equal(deteksiKueriWeb('ringkas catatanku tentang proyek', { modeWeb: 'minta' }).perluWeb, false);
  assert.ok(daftarSkemaTools().some(t => t.id === 'web_search'));
  assert.ok(daftarSkemaTools().some(t => t.id === 'baca_halaman'));
});

await uji('3. Pencarian Web via Native Bridge + Kutipan Sumber Web Klik-able di UI Chat', async () => {
  let kueriTerkirim = '';
  let urlDibaca = '';
  w.Capacitor = {
    Plugins: {
      LocalLlm: {
        async webSearch({ query }) {
          kueriTerkirim = query;
          return {
            query,
            source: 'duckduckgo',
            results: [
              {
                title: 'Qwen3.5 Release Notes',
                url: 'https://qwenlm.github.io/blog/qwen3.5/',
                domain: 'qwenlm.github.io',
                snippet: 'Model lokal ringkas dengan dukungan multibahasa dan penalaran efisien.',
              },
              {
                title: 'Malicious Link Harus Disaring',
                url: 'javascript:alert(1)',
                domain: 'bad',
                snippet: 'Jangan pernah lolos.',
              },
            ],
          };
        },
        async fetchWebPage({ url }) {
          urlDibaca = url;
          return {
            ok: true,
            url,
            title: 'Qwen3.5 Release Notes',
            text: 'Isi lengkap artikel publik Qwen3.5 untuk pengujian baca_halaman.',
          };
        },
        async speakText({ text, rate, pitch }) {
          w.__lastTts = { text, rate, pitch };
          return { ok: true };
        },
        async stopSpeaking() {
          w.__lastTtsStopped = true;
          return { ok: true };
        },
      },
    },
  };

  /* Uji saat offline + paksaWeb: router harus menolak kirim ke internet dan memberi aksi aktifkan-web */
  simpanSetelanWeb({ modeWeb: 'offline' });
  const rBlok = await prosesPesanHybrid('harga emas hari ini', { paksaWeb: true });
  assert.equal(kueriTerkirim, '', 'Tidak boleh memanggil native webSearch saat mode offline!');
  assert.ok(rBlok.aksi?.some(a => a.jenis === 'aktifkan-web'));

  /* Aktifkan mode Saat Diminta → kirim pesan dengan paksaWeb */
  simpanSetelanWeb({ modeWeb: 'minta' });
  go('asisten');
  buatSesiBaru();
  await kirimPesanPengguna('Qwen3.5 terbaru', { paksaWeb: true });

  assert.equal(kueriTerkirim, 'Qwen3.5 terbaru');
  const sesi = sesiAktif();
  const balasanAi = [...sesi.pesan].reverse().find(m => m.peran === 'assistant');
  assert.ok(balasanAi, 'Balasan AI harus tersimpan');
  assert.equal(balasanAi.sumber, 'web');
  assert.equal(balasanAi.sumberWeb.length, 1, 'Tautan javascript: berbahaya harus otomatis disaring!');
  assert.equal(balasanAi.sumberWeb[0].url, 'https://qwenlm.github.io/blog/qwen3.5/');

  /* Verifikasi kartu kutipan sumber web & tombol TTS ter-render di DOM */
  const kartuWeb = document.querySelectorAll('.as-web-card');
  assert.equal(kartuWeb.length, 1, 'Harus merender 1 kartu kutipan sumber web yang bisa diklik');
  assert.equal(kartuWeb[0].getAttribute('href'), 'https://qwenlm.github.io/blog/qwen3.5/');
  assert.equal(kartuWeb[0].getAttribute('target'), '_blank');
  assert.ok(document.querySelector('[data-as="baca-tts"]'), 'Tombol TTS bacakan balasan harus ada');

  /* Uji tool baca_halaman & formatter LLM */
  const halaman = await bacaHalamanWeb('https://qwenlm.github.io/blog/qwen3.5/');
  assert.equal(halaman.ok, true);
  assert.equal(urlDibaca, 'https://qwenlm.github.io/blog/qwen3.5/');
  assert.ok(formatKonteksWebUntukLlm('Qwen3.5', balasanAi.sumberWeb).includes('qwenlm.github.io'));
});

await uji('4. Living Context & Saklar Privasi Granular per Sumber (Musik / Kalender / Mood)', () => {
  /* Siapkan data mood hari ini sesuai kunci Beranda Bento */
  const sekarang = new Date();
  const isoHariIni = `${sekarang.getFullYear()}-${String(sekarang.getMonth() + 1).padStart(2, '0')}-${String(sekarang.getDate()).padStart(2, '0')}`;
  localStorage.setItem('hara.beranda.bento.mood.v1', JSON.stringify({
    hari: isoHariIni,
    mood: 'tenang',
  }));

  /* Semua aktif */
  ubahPrefAsisten({ izinKonteksHidup: true, izinMusik: true, izinKalender: true, izinMood: true });
  const lcPenuh = kumpulkanLivingContext(sekarang, ambilPrefAsisten());
  assert.equal(lcPenuh.moodHariIni, 'tenang');

  /* Matikan izinMood saja → mood disembunyikan */
  ubahPrefAsisten({ izinMood: false });
  const lcTanpaMood = kumpulkanLivingContext(sekarang, ambilPrefAsisten());
  assert.equal(lcTanpaMood.moodHariIni, '');

  /* Buka sheet Karakter & Privasi dan verifikasi kontrol Fase 5 muncul */
  go('asisten');
  document.querySelector('[data-as="buka-setelan"]').click();
  const form = document.getElementById('as-form-pref');
  assert.ok(form, 'Sheet Karakter & Privasi harus terbuka');
  assert.ok(form.querySelector('input[name="modeWeb"][value="offline"]'), 'Opsi Offline Murni harus ada');
  assert.ok(form.querySelector('input[name="izinMusik"]'), 'Toggle granular izinMusik harus ada');
  assert.ok(form.querySelector('input[name="izinKalender"]'), 'Toggle granular izinKalender harus ada');
  assert.ok(form.querySelector('input[name="izinMood"]'), 'Toggle granular izinMood harus ada');
  assert.ok(form.querySelector('input[name="suaraRate"]'), 'Slider kecepatan suara harus ada');
  assert.ok(form.querySelector('input[name="suaraPitch"]'), 'Slider nada suara harus ada');

  /* Tutup sheet via overlay */
  document.querySelector('[data-as="tutup-overlay"]').click();
  ubahPrefAsisten({ izinMood: true });
});

await uji('5. Avatar Ekspresif 6 Kondisi & Rendering Badge di Layar Chat', () => {
  assert.equal(Object.keys(EKSPRESI_META).length, 6);
  assert.equal(tentukanEkspresiKarakter({ sedangProses: true }).id, 'berpikir');
  assert.equal(tentukanEkspresiKarakter({ lc: { musikAktif: { sedangPutar: true, judul: 'Lo-Fi' } } }).id, 'musik');
  assert.equal(tentukanEkspresiKarakter({ pesanTerakhir: { umpanBalik: 'bagus' } }).id, 'senang');
  assert.equal(tentukanEkspresiKarakter({ pesanTerakhir: { teks: 'Terima kasih banyak!' } }).id, 'senang');
  assert.equal(tentukanEkspresiKarakter({ lc: { jam: 23 } }).id, 'larut');
  assert.equal(tentukanEkspresiKarakter({ lc: { jam: 10, tugasAktif: [{}, {}, {}] } }).id, 'fokus');
  assert.equal(tentukanEkspresiKarakter({ lc: { jam: 9, tugasAktif: [] } }).id, 'menyapa');

  const html = htmlBadgeEkspresi(EKSPRESI_META.musik);
  assert.ok(html.includes('as-expr-badge') && html.includes('♪'));

  go('asisten');
  assert.ok(document.querySelector('.as-av-expr-wrap .as-expr-badge'), 'Badge ekspresi avatar harus tampil di topbar chat');
});

await uji('6. Mode Suara Lokal (TTS per Karakter, Markdown Cleaner, & Dikte Suara)', async () => {
  const karId = karakterAktif().id;
  const disimpan = simpanSetelanSuara(karId, { rate: 1.25, pitch: 0.9, autoBacakan: false });
  assert.equal(disimpan.rate, 1.25);
  assert.equal(disimpan.pitch, 0.9);

  /* Clamp batas aman */
  const clamped = simpanSetelanSuara(karId, { rate: 9.9, pitch: 0.1 });
  assert.equal(clamped.rate, 1.6);
  assert.equal(clamped.pitch, 0.6);

  /* Kembalikan nilai wajar & uji pembersih markdown */
  simpanSetelanSuara(karId, { rate: 1.1, pitch: 1.05, autoBacakan: false });
  const bersih = bersihkanTeksUntukTts('Halo **dunia**! Kunjungi [Hara](https://hara.app) dan `kode`.');
  assert.ok(!bersih.includes('**') && !bersih.includes('https://') && bersih.includes('Hara'));

  /* Uji bacakanTeks via Native LocalLlm.speakText */
  w.__lastTts = null;
  const resTts = await bacakanTeks('Halo **tes suara**!', { karakterId: karId, msgId: 'm-tts-1' });
  assert.equal(resTts.ok, true);
  assert.equal(resTts.jalur, 'android-native');
  assert.equal(w.__lastTts.text, 'Halo tes suara!');
  assert.equal(w.__lastTts.rate, 1.1);
  assert.equal(w.__lastTts.pitch, 1.05);

  await hentikanBicara();
  assert.equal(w.__lastTtsStopped, true);
  assert.equal(idPesanDibaca(), '');

  /* Uji SpeechRecognition dikte suara (mock) */
  let teksDikte = '';
  w.SpeechRecognition = class MockSR {
    start() {
      setTimeout(() => {
        this.onresult?.({ results: [[{ transcript: 'catat ide proyek baru' }]] });
        this.onend?.();
      }, 5);
    }
    stop() { this.onend?.(); }
  };
  const okDikte = mulaiDikteSuara({ onHasil: t => { teksDikte = t; } });
  assert.equal(okDikte.ok, true);
  assert.equal(sedangDikteSuara(), true);
  await new Promise(r => setTimeout(r, 25));
  assert.equal(teksDikte, 'catat ide proyek baru');
  assert.equal(sedangDikteSuara(), false);
  hentikanDikteSuara();
});

await uji('7. Integrasi Lintas Modul (Editor Catatan + Beranda) & Paritas i18n EN/JA', async () => {
  /* Siapkan catatan terbuka biasa & catatan terkunci (dengan mekanisme kunci nyata) */
  const noteBiasa = {
    id: 'n-f5-biasa',
    title: 'Rencana Liburan Kalimantan',
    blocks: [{ id: 'b1', type: 'p', text: 'Kunjungi pantai Lamaru dan hutan mangrove Balikpapan.' }],
    updatedAt: Date.now(),
  };
  const noteTerkunci = {
    id: 'n-f5-kunci',
    title: 'Brankas Pribadi',
    blocks: [{ id: 'b2', type: 'p', text: 'Rahasia super sensitif' }],
    updatedAt: Date.now(),
  };
  state.notes.push(noteBiasa, noteTerkunci);
  await pasangKunci(noteTerkunci.id, '1234');
  resetSesi();

  /* Menu catatan biasa harus punya tombol Tanya {nama} */
  state.openId = noteBiasa.id;
  const htmlBiasa = menuCatatan();
  assert.ok(htmlBiasa.includes('data-note-act="tanya-asisten"'), 'Menu catatan biasa harus punya aksi tanya-asisten');

  /* Menu catatan terkunci TIDAK BOLEH memunculkan tombol tanya-asisten */
  state.openId = noteTerkunci.id;
  const htmlKunci = menuCatatan();
  assert.ok(!htmlKunci.includes('data-note-act="tanya-asisten"'), 'Catatan terkunci tidak boleh bisa dikirim ke asisten');

  /* Buka asisten membawa konteks catatan biasa → chip konteks tampil & pesan memahami catatan */
  bukaAsistenDenganCatatan(noteBiasa);
  const ctxPill = document.querySelector('.as-ctx-pill');
  assert.ok(ctxPill, 'Chip konteks catatan aktif harus tampil di atas composer');
  assert.ok(ctxPill.textContent.includes('Rencana Liburan Kalimantan'));

  simpanSetelanWeb({ modeWeb: 'offline' });
  const rCtx = await prosesPesanHybrid('ringkas catatan ini', {
    catatanKonteks: { id: noteBiasa.id, judul: noteBiasa.title, isi: 'Kunjungi pantai Lamaru dan hutan mangrove Balikpapan.' },
  });
  assert.ok(rCtx.teks.includes('Rencana Liburan Kalimantan') && rCtx.teks.includes('Lamaru'));

  /* Uji jalur Tanya yang aktif, bukan atribut navigasi versi lama. */
  pasangSpotlightBeranda();
  const host = document.createElement('div');
  host.innerHTML = spotlightPillHtml({ kartu: { spotlight: true } });
  document.body.append(host);
  try {
    host.querySelector('button.bh-spot-ai').click();
    assert.ok(document.querySelector('#bh-sp-bg [data-sp-mode="ai"][aria-pressed="true"]'));
    assert.ok(document.querySelector('#bh-sp-ai-in'));
  } finally {
    tutupSpotlight();
    host.remove();
  }

  /* Paritas i18n EN & JA untuk semua kunci baru Fase 5 */
  const kunciWajib = [
    'Mode Online Opsional (Web Search)',
    'Offline Murni',
    'Saat Diminta',
    'Sumber Web',
    'Privasi Konteks Hidup',
    'Bagikan lagu yang sedang diputar',
    'Bagikan agenda & tugas hari ini',
    'Bagikan mood & kebiasaan Beranda',
    'Suara Lokal ({nama})',
    'Kecepatan bicara',
    'Nada suara',
    'Tanya {nama}',
    'Catatan terkunci tidak dapat dibaca oleh asisten',
    'Menyapa',
    'Sedang berpikir',
    'Menikmati musik',
  ];
  for (const k of kunciWajib) {
    assert.ok(k in EN, `Kunci EN hilang: ${k}`);
    assert.ok(k in JA, `Kunci JA hilang: ${k}`);
  }
});

console.log(`\nRingkasan Uji Asisten Fase 5: ${lolos} lolos, ${gagal} gagal`);
if (gagal > 0) process.exit(1);
process.exit(0);
