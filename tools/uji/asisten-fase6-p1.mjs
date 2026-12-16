/* Pengujian menyeluruh Asisten Karakter Hara — Fase 6 Prioritas 1 (Fondasi Wajib Karakter Kompleks):
   1. KV-Cache Prefix Reuse di Native llama.cpp (LCP, seq_rm + fallback clear, clearKvCache, cacheReusedTokens)
   2. Kontrol Percakapan Chat Esensial (Regenerate + Swipe ◀ 1/N ▶, Continue, Edit & Cabang Ulang, Hapus Pesan, & Sesi per Karakter)
   3. Lorebook Multi-Turn Pintar (Scan Depth 1–8 pesan, Constant/Selalu Aktif, Prioritas 1–100, Kata Kunci Sekunder AND/NOT)
   4. Ekspor & Impor Bundel Utuh Karakter (.hara-char.json) & Paritas i18n EN/JA */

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
globalThis.self = w;
globalThis.indexedDB = w.indexedDB;
globalThis.addEventListener = w.addEventListener.bind(w);
Object.defineProperty(globalThis, 'navigator', { value: w.navigator, configurable: true });
w.URL.createObjectURL = () => 'blob:f6p1/1';
w.URL.revokeObjectURL = () => {};
globalThis.URL = w.URL;

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)[1];
await import(`../../docs/app.js?v=${V}`);

const { go } = await import(`../../docs/core/router.js?v=${V}`);
const { EN } = await import(`../../docs/core/bahasa-en.js?v=${V}`);
const { JA } = await import(`../../docs/core/bahasa-ja.js?v=${V}`);

const { bersihkanKvCacheLokal } = await import(`../../docs/asisten/mesin-llm.js?v=${V}`);
const {
  buatKarakter, pilihKarakter, karakterAktif,
} = await import(`../../docs/asisten/karakter.js?v=${V}`);
const {
  sesiAktif, daftarSesi, buatSesiBaru, pilihSesiUntukKarakter,
} = await import(`../../docs/asisten/simpan.js?v=${V}`);
const {
  kirimPesanPengguna, regenerasiPesanAi, lanjutkanPesanAi, simpanEditPesanUser,
} = await import(`../../docs/asisten/layar.js?v=${V}`);
const {
  tambahLorebook, picuLorebook, daftarLorebook, tambahExemplar, daftarExemplar,
  tambahDokumenMateri, ambilKurikulum, tambahPlaybookKustom, daftarSemuaPlaybook,
} = await import(`../../docs/asisten/latihan.js?v=${V}`);
const { rakitKonteksOptimal } = await import(`../../docs/asisten/konteks.js?v=${V}`);
const {
  tambahEpisodikManual, daftarEpisodik, tambahFaktaUser,
} = await import(`../../docs/asisten/memori.js?v=${V}`);
const {
  simpanSetelanSuara, ambilSetelanSuara,
} = await import(`../../docs/asisten/suara.js?v=${V}`);
const {
  BUNDEL_SPEC, eksporBundelKarakter, imporBundelKarakter,
} = await import(`../../docs/asisten/bundel-karakter.js?v=${V}`);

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

console.log('=== UJI ASISTEN HARA FASE 6 PRIORITAS 1 (Fondasi Wajib Karakter Kompleks) ===');

await uji('1. Audit Native KV-Cache Prefix Reuse (hara_llama_jni.cpp + LocalLlmPlugin.java + mesin-llm.js)', () => {
  const cpp = fs.readFileSync('android/app/src/main/cpp/hara_llama_jni.cpp', 'utf8');
  const java = fs.readFileSync('android/app/src/main/java/id/hara/app/LocalLlmPlugin.java', 'utf8');

  assert.ok(cpp.includes('g_cached_tokens'), 'JNI harus menyimpan vektor token KV-cache');
  assert.ok(cpp.includes('llama_memory_seq_rm(mem, 0, static_cast<llama_pos>(lcp), -1)'), 'Harus mendukung partial KV-cache eviction via llama_memory_seq_rm');
  assert.ok(cpp.includes('llama_memory_clear(mem, true)'), 'Harus ada fallback bersih ke llama_memory_clear untuk model recurrent');
  assert.ok(cpp.includes('llama_batch_init'), 'Prefill & decode harus memakai posisi eksplisit llama_batch');
  assert.ok(cpp.includes('Java_id_hara_app_LocalLlmPlugin_nativeClearKvCache'), 'Harus ada JNI nativeClearKvCache');
  assert.ok(cpp.includes('Java_id_hara_app_LocalLlmPlugin_nativeGetLastCacheReused'), 'Harus ada JNI nativeGetLastCacheReused');

  assert.ok(java.includes('public void clearKvCache(PluginCall call)'), 'Plugin Java harus menyediakan @PluginMethod clearKvCache');
  assert.ok(java.includes('cacheReusedTokens'), 'Plugin Java harus melaporkan cacheReusedTokens');

  let clearCalled = false;
  w.Capacitor = {
    Plugins: {
      LocalLlm: {
        getDeviceInfo: async () => ({ ramGb: 8 }),
        clearKvCache: () => { clearCalled = true; },
      },
    },
  };
  assert.equal(bersihkanKvCacheLokal(), true);
  assert.equal(clearCalled, true);
});

await uji('2. Kontrol Percakapan Chat: Regenerate + Swipe (◀ 1/3 ▶), Continue, Edit & Cabang Ulang, & Hapus Pesan', async () => {
  go('asisten');
  pilihKarakter('hara');
  buatSesiBaru({ karakterId: 'hara' });

  await kirimPesanPengguna('Halo Hara, bantu kasih ide singkat hari ini');
  let sesi = sesiAktif();
  assert.equal(sesi.pesan.length, 2, 'Harus ada 1 pesan user + 1 balasan AI');
  const msgUser = sesi.pesan[0];
  const msgAi = sesi.pesan[1];
  const teksVarian1 = msgAi.teks;

  /* Regenerate 2x → total 3 varian */
  await regenerasiPesanAi(msgAi.id);
  await regenerasiPesanAi(msgAi.id);
  sesi = sesiAktif();
  const aiSetelahRegen = sesi.pesan.find(m => m.id === msgAi.id);
  assert.equal(aiSetelahRegen.varians.length, 3, 'Harus tersimpan 3 varian jawaban');
  assert.equal(aiSetelahRegen.varianAktif, 2, 'Varian aktif harus menunjuk varian ke-3 (indeks 2)');
  assert.ok(document.querySelector('.as-swipe-num')?.textContent === '3/3', 'UI swipe harus menampilkan 3/3');

  /* Klik swipe-prev → kembali ke 2/3, lalu 1/3 (teks asli) */
  document.querySelector(`[data-as="swipe-prev"][data-msg="${msgAi.id}"]`).click();
  assert.equal(document.querySelector('.as-swipe-num')?.textContent, '2/3');
  document.querySelector(`[data-as="swipe-prev"][data-msg="${msgAi.id}"]`).click();
  assert.equal(document.querySelector('.as-swipe-num')?.textContent, '1/3');
  assert.equal(sesiAktif().pesan.find(m => m.id === msgAi.id).teks, teksVarian1);

  /* Continue (Lanjutkan) pada pesan AI terakhir */
  const panjangSebelum = sesiAktif().pesan.find(m => m.id === msgAi.id).teks.length;
  await lanjutkanPesanAi(msgAi.id);
  const panjangSesudah = sesiAktif().pesan.find(m => m.id === msgAi.id).teks.length;
  assert.ok(panjangSesudah > panjangSebelum, 'Continue harus menyambung isi jawaban AI');

  /* Edit pesan user & cabang ulang → memotong balasan lama & menghasilkan balasan baru */
  document.querySelector(`[data-as="edit-user"][data-msg="${msgUser.id}"]`).click();
  assert.ok(document.getElementById('as-edit-form'), 'Form edit inline harus muncul saat klik Edit');
  await simpanEditPesanUser(msgUser.id, 'hitung 12 * 12');
  sesi = sesiAktif();
  assert.equal(sesi.pesan.length, 2, 'Cabang ulang harus memotong balasan lama dan menghasilkan 1 balasan baru');
  assert.equal(sesi.pesan[0].teks, 'hitung 12 * 12');
  assert.ok(sesi.pesan[1].teks.includes('144'), 'Balasan cabang ulang harus sesuai pertanyaan hasil edit');

  /* Hapus 1 pesan via tombol hapus-pesan */
  const idHapus = sesi.pesan[1].id;
  document.querySelector(`[data-as="hapus-pesan"][data-msg="${idHapus}"]`).click();
  assert.equal(sesiAktif().pesan.length, 1, 'Pesan harus terhapus dari sesi');
});

await uji('3. Riwayat Sesi Terikat per Karakter & Filter Drawer (Karakter Ini vs Semua Karakter)', async () => {
  go('asisten');
  pilihKarakter('hara');
  const sHara = buatSesiBaru({ judul: 'Obrolan Khusus Hara', karakterId: 'hara' });
  await kirimPesanPengguna('Halo Hara!');

  /* Ganti karakter ke 'preset-mentor' lewat Quick Switcher → otomatis buat/pilih sesi milik karakter baru */
  document.querySelector('[data-as="buka-pemilih-kar"]').click();
  const btnMentor = document.querySelector('[data-as="ganti-kar"][data-id="preset-mentor"]');
  assert.ok(btnMentor, 'Preset Mentor harus ada di Quick Switcher');
  btnMentor.click();

  assert.equal(karakterAktif().id, 'preset-mentor');
  const sMentor = sesiAktif();
  assert.equal(sMentor.karakterId, 'preset-mentor', 'Sesi aktif harus terikat ke preset-mentor');
  assert.notEqual(sMentor.id, sHara.id, 'Percakapan Mentor tidak boleh mencampur sesi Hara');

  /* Buka Drawer Riwayat: tab default (Mentor) tidak menampilkan sesi Hara */
  document.querySelector('[data-as="buka-drawer"]').click();
  assert.ok(!document.querySelector(`.as-sesi-pilih[data-id="${sHara.id}"]`), 'Filter karakter aktif tidak boleh menampilkan sesi karakter lain');

  /* Pindah ke tab "Semua Karakter" → sesi Hara & Mentor sama-sama terlihat */
  document.querySelector('[data-as="filter-sesi"][data-mode="semua"]').click();
  assert.ok(document.querySelector(`.as-sesi-pilih[data-id="${sHara.id}"]`), 'Tab Semua Karakter harus menampilkan sesi Hara');
  assert.ok(document.querySelector(`.as-sesi-pilih[data-id="${sMentor.id}"]`), 'Tab Semua Karakter harus menampilkan sesi Mentor');

  /* Tutup drawer & verifikasi daftarSesi(karakterId) */
  document.querySelector('[data-as="tutup-overlay"]').click();
  assert.ok(daftarSesi('preset-mentor').every(s => s.karakterId === 'preset-mentor'));
  assert.equal(pilihSesiUntukKarakter('hara').karakterId, 'hara');
});

await uji('4. Lorebook Multi-Turn Pintar: Constant, Scan Depth, Prioritas 1–100, & Sekunder AND / NOT', () => {
  const k = buatKarakter({ nama: 'Karakter Lore Uji' });
  assert.ok(k);

  /* Entri 1: Constant / Selalu Aktif */
  tambahLorebook(k.id, {
    judul: 'Inti Dunia Aethel',
    kategori: 'tempat',
    kataKunci: [],
    selaluAktif: true,
    prioritas: 40,
    isi: 'Aethel adalah kota terapung di atas lautan awan.',
  });
  /* Entri 2: Scan Depth 4, Prioritas 90 */
  tambahLorebook(k.id, {
    judul: 'Menara Kristal',
    kategori: 'tempat',
    kataKunci: ['menara', 'kristal'],
    prioritas: 90,
    kedalamanPindai: 4,
    isi: 'Menara Kristal memancarkan cahaya biru saat senja.',
  });
  /* Entri 3: Scan Depth 1 (hanya pesan terbaru) */
  tambahLorebook(k.id, {
    judul: 'Kunci Rahasia',
    kategori: 'istilah',
    kataKunci: ['menara'],
    prioritas: 60,
    kedalamanPindai: 1,
    isi: 'Hanya muncul bila pesan terbaru langsung menyebut menara.',
  });
  /* Entri 4: Sekunder AND */
  tambahLorebook(k.id, {
    judul: 'Ritual Pedang Bulan',
    kategori: 'aturan',
    kataKunci: ['pedang'],
    kataKunciSekunder: ['bulan', 'gerhana'],
    modeSekunder: 'and',
    prioritas: 80,
    kedalamanPindai: 3,
    isi: 'Pedang hanya menyala di bawah cahaya bulan.',
  });
  /* Entri 5: Sekunder NOT */
  tambahLorebook(k.id, {
    judul: 'Kafe Damai',
    kategori: 'tempat',
    kataKunci: ['kafe'],
    kataKunciSekunder: ['pertarungan', 'darurat'],
    modeSekunder: 'not',
    prioritas: 70,
    kedalamanPindai: 3,
    isi: 'Kafe selalu tenang dengan aroma kopi tubruk.',
  });

  /* Tes Multi-Turn Scan Depth: "menara" disebut 3 pesan lalu, pesan terbaru hanya "lanjutin ceritanya" */
  const riwayat = [
    { peran: 'user', teks: 'Ceritakan tentang menara tua itu.' },
    { peran: 'assistant', teks: 'Baik, mari kita mulai dari gerbangnya.' },
    { peran: 'user', teks: 'Menarik sekali!' },
  ];
  const hasilDepth = picuLorebook(k.id, 'lanjutin ceritanya dong', { batas: 6, riwayatPesan: riwayat });
  assert.equal(hasilDepth[0].judul, 'Inti Dunia Aethel', 'Entri Constant harus selalu di urutan teratas');
  assert.ok(hasilDepth.some(l => l.judul === 'Menara Kristal'), 'Depth 4 harus tetap memicu Menara Kristal dari 3 pesan lalu');
  assert.ok(!hasilDepth.some(l => l.judul === 'Kunci Rahasia'), 'Depth 1 TIDAK boleh terpicu oleh pesan 3 giliran lalu');

  /* Tes AND: hanya "pedang" saja tidak cukup; "pedang" + "bulan" terpicu */
  const andGagal = picuLorebook(k.id, 'aku membawa pedang besi', { batas: 6 });
  assert.ok(!andGagal.some(l => l.judul === 'Ritual Pedang Bulan'), 'Mode AND tidak boleh terpicu tanpa kata kunci sekunder');
  const andCocok = picuLorebook(k.id, 'pedang itu bersinar di bawah bulan purnama', { batas: 6 });
  assert.ok(andCocok.some(l => l.judul === 'Ritual Pedang Bulan'), 'Mode AND harus terpicu saat primer & sekunder cocok');

  /* Tes NOT: "kafe" tanpa "pertarungan" terpicu; "kafe" + "pertarungan" dikecualikan */
  const notCocok = picuLorebook(k.id, 'yuk nongkrong di kafe sore ini', { batas: 6 });
  assert.ok(notCocok.some(l => l.judul === 'Kafe Damai'));
  const notBlok = picuLorebook(k.id, 'terjadi pertarungan di depan kafe!', { batas: 6 });
  assert.ok(!notBlok.some(l => l.judul === 'Kafe Damai'), 'Mode NOT harus membatalkan pemicu saat kata pengecualian muncul');

  /* Integrasi nyata di Context Budget Manager (rakitKonteksOptimal) */
  const ctx = rakitKonteksOptimal({ karakter: k, riwayatPesan: riwayat, pesanTerbaru: 'lanjutin ceritanya' });
  const sysContent = ctx.pesan.map(m => m.content).join('\n');
  assert.ok(sysContent.includes('Inti Dunia Aethel') && sysContent.includes('Menara Kristal'), 'Context Budget harus membawa Lorebook Multi-Turn & Constant');

  /* Uji UI Lab Latihan Tab Lorebook */
  pilihKarakter(k.id);
  go('asisten-lab');
  document.querySelector('[data-lab-tab="lorebook"]')?.click();
  assert.ok(document.getElementById('as-lore-const'), 'Toggle Selalu Aktif harus ada di UI Lab');
  assert.ok(document.getElementById('as-lore-prio'), 'Input Prioritas harus ada di UI Lab');
  assert.ok(document.getElementById('as-lore-depth'), 'Input Kedalaman Pindai harus ada di UI Lab');
  assert.ok(document.getElementById('as-lore-sekunder'), 'Input Kata Kunci Sekunder harus ada di UI Lab');
  assert.ok(document.getElementById('as-lore-mode-sek'), 'Selector AND/NOT harus ada di UI Lab');
});

await uji('5. Ekspor & Impor Bundel Utuh Karakter (.hara-char.json) & UI Studio Pro', () => {
  const asal = buatKarakter({
    nama: 'Sora Arsitek',
    tagline: 'Partner kreatif mendalam',
    peran: 'Arsitek sistem & penulis dunia fiksi',
  });
  tambahLorebook(asal.id, {
    judul: 'Hukum Gravitasi Sora',
    kategori: 'aturan',
    kataKunci: ['gravitasi'],
    kataKunciSekunder: ['awan'],
    modeSekunder: 'and',
    prioritas: 95,
    kedalamanPindai: 6,
    selaluAktif: true,
    isi: 'Di dunia Sora, pulau melayang mengikuti pasang surut angin.',
  });
  tambahExemplar(asal.id, {
    pertanyaan: 'Bagaimana kabarmu?',
    jawabanIdeal: 'Langit hari ini cerah, blueprint sudah siap di meja.',
    aturan: 'Gunakan metafora arsitektur yang hangat.',
  });
  tambahDokumenMateri(asal.id, {
    judul: 'Catatan Desain Dunia',
    isi: 'Tiga pilar utama desain: kejelasan, ritme, dan emosi.',
  });
  tambahPlaybookKustom(asal.id, {
    nama: 'Review Worldbuilding',
    deskripsi: 'Uji konsistensi logika dunia.',
    pemicu: ['worldbuilding', 'konsistensi'],
    instruksi: 'Periksa aturan fisik, sosial, dan konflik utama.',
  });
  simpanSetelanSuara(asal.id, { rate: 1.25, pitch: 0.88, autoBacakan: true });
  tambahEpisodikManual({
    judul: 'Sesi Perancangan Bab 1',
    ringkasan: 'Kami menyepakati latar kota pelabuhan awan.',
    karakterId: asal.id,
    terkunci: true,
  });
  tambahFaktaUser({ kategori: 'identitas', isi: 'Fakta pribadi user tidak boleh ikut default ekspor' });

  /* Ekspor bundel default */
  const bundel = eksporBundelKarakter(asal.id);
  assert.equal(bundel.haraBundleSpec, BUNDEL_SPEC);
  assert.equal(bundel.spec, 'chara_card_v2', 'Tetap kompatibel Character Card V2');
  assert.equal(bundel.haraBundle.profilUser.length, 0, 'Profil User pribadi TIDAK boleh ikut diekspor secara default');
  assert.equal(bundel.haraBundle.statistik.lorebook, 1);
  assert.equal(bundel.haraBundle.statistik.exemplar, 1);
  assert.equal(bundel.haraBundle.statistik.dokumen, 1);
  assert.equal(bundel.haraBundle.statistik.playbook, 1);
  assert.equal(bundel.haraBundle.statistik.episodik, 1);

  /* Impor ulang dari JSON string → harus memulihkan SEMUA lapisan! */
  const resImpor = imporBundelKarakter(JSON.stringify(bundel));
  assert.equal(resImpor.ok, true);
  assert.equal(resImpor.formatBundel, true);
  const baru = resImpor.karakter;
  assert.notEqual(baru.id, asal.id);
  assert.equal(baru.nama, 'Sora Arsitek');

  const loreBaru = daftarLorebook(baru.id);
  assert.equal(loreBaru.length, 1);
  assert.equal(loreBaru[0].selaluAktif, true);
  assert.equal(loreBaru[0].prioritas, 95);
  assert.equal(loreBaru[0].kedalamanPindai, 6);
  assert.deepEqual(loreBaru[0].kataKunciSekunder, ['awan']);
  assert.equal(loreBaru[0].modeSekunder, 'and');

  assert.equal(daftarExemplar(baru.id).length, 1);
  assert.equal(ambilKurikulum(baru.id).dokumen.length, 1);
  assert.ok(daftarSemuaPlaybook(baru.id).some(p => p.nama === 'Review Worldbuilding'));

  const suaraBaru = ambilSetelanSuara(baru.id);
  assert.equal(suaraBaru.rate, 1.25);
  assert.equal(suaraBaru.pitch, 0.88);
  assert.equal(suaraBaru.autoBacakan, true);

  const epBaru = daftarEpisodik(baru.id);
  assert.equal(epBaru.length, 1);
  assert.ok(epBaru[0].ringkasan.includes('pelabuhan awan'));

  /* Verifikasi tombol Ekspor Bundel tampil di Studio Pro */
  pilihKarakter(baru.id);
  go('asisten-studio');
  assert.ok(document.querySelector('[data-cs="ekspor-bundel"]'), 'Tombol Ekspor Bundel harus tampil di Character Studio Pro');
});

await uji('6. Paritas i18n EN & JA 100% untuk seluruh kunci Prioritas 1', () => {
  const kunciWajib = [
    'Varian jawaban',
    'Varian sebelumnya',
    'Varian berikutnya',
    'Simpan & Kirim Ulang',
    'Buat ulang jawaban',
    'Lanjutkan jawaban',
    'Hapus pesan',
    'Edit & cabang ulang',
    'Semua Karakter',
    'Pesan dihapus',
    'Kata kunci sekunder opsional (pisah koma)',
    'Harus ada (AND)',
    'Kecualikan (NOT)',
    'Pindai pesan',
    'Selalu aktif',
    'Ekspor Bundel',
    'Bundel lengkap diekspor: {nama}',
    'Bundel "{nama}" diimpor ({lore} lore · {ex} pelajaran · {ep} memori)',
    'Memuat model...',
    'Membaca konteks...',
    'Thread CPU Inferensi',
    'Otomatis memakai 4 core kencang (paling cepat untuk HP Android big.LITTLE).',
    'Thread CPU diperbarui (berlaku saat muat model)',
  ];
  for (const k of kunciWajib) {
    assert.ok(k in EN, `Kunci EN hilang: ${k}`);
    assert.ok(k in JA, `Kunci JA hilang: ${k}`);
  }
});

await uji('7. Optimasi Performa Qwen3.5 2B (ARM64 dotprod+fp16, FlashAttn, Smart Thinking, Conditional Tools, & KV-Prefix)', async () => {
  const cmake = fs.readFileSync('android/app/src/main/cpp/CMakeLists.txt', 'utf8');
  const gradle = fs.readFileSync('android/app/build.gradle', 'utf8');
  const cpp = fs.readFileSync('android/app/src/main/cpp/hara_llama_jni.cpp', 'utf8');
  const java = fs.readFileSync('android/app/src/main/java/id/hara/app/LocalLlmPlugin.java', 'utf8');

  assert.ok(cmake.includes('armv8.2-a+dotprod+fp16') && cmake.includes('GGML_CPU_REPACK ON'), 'CMake wajib aktifkan ARM64 dotprod+fp16 & weight repack');
  assert.ok(gradle.includes('cFlags "-O3"') && gradle.includes('CMAKE_BUILD_TYPE=Release') && gradle.includes('armv8.2-a+dotprod+fp16'), 'Gradle wajib aktifkan cFlags -O3, Release, & dotprod+fp16');
  assert.ok(cpp.includes('LLAMA_FLASH_ATTN_TYPE_AUTO'), 'JNI C++ wajib aktifkan Flash Attention AUTO');
  assert.ok(cpp.indexOf('llama_sampler_init_top_k(') < cpp.indexOf('llama_sampler_init_penalties'), 'top_k harus dijalankan sebelum penalties agar tidak memindai 248K vocab');
  assert.ok(java.includes('disableThinking') && java.includes('<think>\\n\\n</think>\\n'), 'LocalLlmPlugin wajib mendukung prefill <think> kosong saat disableThinking');
  assert.ok(java.includes('Math.min(4, cores / 2)'), 'Default nThreads Android harus dioptimalkan ke 4 core kencang big.LITTLE');

  const { perluSkemaToolLlm } = await import('../../docs/asisten/router-otak.js');
  const { perluThinkingOtomatis, tentukanDisableThinking } = await import('../../docs/asisten/mesin-llm.js');

  assert.equal(perluSkemaToolLlm('Halo'), false, 'Sapaan Halo tidak boleh memicu ~900 token skema 22 tool');
  assert.equal(perluSkemaToolLlm('Buatkan catatan rapat lalu set tema gelap'), true, 'Perintah aplikasi Hara tetap menyertakan skema tool');
  assert.equal(perluThinkingOtomatis('Halo'), false, 'Mode thinking otomatis harus non-thinking untuk sapaan singkat');
  assert.equal(tentukanDisableThinking([{ role: 'user', content: 'Halo' }], 'otomatis'), true);
  assert.equal(perluThinkingOtomatis('Analisis perbandingan algoritma sorting secara mendalam langkah demi langkah'), true, 'Pertanyaan analitis mendalam tetap memicu thinking mode');
  assert.equal(tentukanDisableThinking([{ role: 'user', content: 'Halo' }], 'aktif'), false);
  assert.equal(tentukanDisableThinking([{ role: 'user', content: 'Analisis detail' }], 'mati'), true);

  /* Verifikasi stabilitas prefix KV-Cache pada percakapan pendek & perbaikan layout UI Chat */
  pilihKarakter('hara');
  const ctxPendek = rakitKonteksOptimal({ karakter: karakterAktif(), riwayatPesan: [], pesanTerbaru: 'Halo' });
  const ctxGiliran2 = rakitKonteksOptimal({
    karakter: karakterAktif(),
    riwayatPesan: [{ peran: 'user', teks: 'Halo' }, { peran: 'assistant', teks: 'Halo juga!' }],
    pesanTerbaru: 'Lagi apa',
  });
  // Konteks dinamis boleh disisipkan sesudah prefix sistem yang stabil.
  assert.equal(ctxPendek.pesan.at(-1).role, 'user');
  assert.equal(ctxPendek.pesan.at(-1).content, 'Halo');
  assert.ok(ctxPendek.pesan.slice(0, -1).every(p => p.role === 'system'));
  assert.equal(ctxPendek.pesan[0].content, ctxGiliran2.pesan[0].content, 'System prompt giliran 1 & 2 wajib identik byte-for-byte untuk KV-Cache Reuse');
  assert.ok(ctxPendek.pesan[0].content.length < 1100, 'System prompt padat untuk model 2B wajib ringkas (<1100 karakter)');
  assert.ok(java.includes('nativeEngineVersion') && java.includes('firstTokenMs'), 'LocalLlmPlugin wajib melaporkan nativeEngineVersion & decode tok/s terpisah dari prefill');

  const css = fs.readFileSync('docs/styles/asisten.css', 'utf8');
  assert.ok(css.includes('calc(100dvh - 56px - env(safe-area-inset-top, 0px))'), '.as-page wajib memperhitungkan safe-area-inset-top agar topbar tidak terpotong');
  assert.ok(css.includes('.as-meta-info') && css.includes('white-space:nowrap'), 'Footer gelembung AI wajib 2 baris rapi & anti-patah 1 huruf per baris');
});

console.log(`\nRingkasan Uji Fase 6 Prioritas 1: ${lolos} lolos, ${gagal} gagal`);
if (gagal > 0) process.exit(1);
process.exit(0);
