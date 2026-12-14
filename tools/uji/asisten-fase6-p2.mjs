/* Uji regresi Asisten Karakter Hara — Fase 6 Prioritas 2 (6.5–6.8) + Optimasi AI Native v3:
   1. 6.7 Markdown kaya (blok kode + Salin, heading, blockquote, daftar, narasi *...*, dialog "...") & anti-XSS total.
   2. 6.5 Avatar Ekspresi Kustom (Sprite Pack 6 kondisi), fallback avatar utama, & pelestarian saat ekspor/impor bundel.
   3. 6.6 Author's Note Dinamis pada kedalaman 1..6 + override per-sesi & Mood Sesi + Relasi/Keakraban + Alternate Greetings.
   4. 6.8 Auto-Memory 1-Ketuk: ekstraksi fakta profil + deteksi duplikat + ringkasan episodik & penerapan hanya yang disetujui.
   5. Optimasi AI Native v3: min_p(0.05f), stop-sequence guard, exact-prefix KV-Cache Qwen3.5, batch streaming, & rAF DOM throttling.
   6. Paritas kamus i18n EN & JA untuk seluruh kunci tr() di modul asisten. */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"></div></body></html>', {
  url: 'https://hara.local/',
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.FormData = dom.window.FormData;

const { renderMarkdownAsisten } = await import('../../docs/asisten/markdown.js');
const {
  buatKarakter, simpanKarakter, karakterById, pilihKarakter, resetCacheKarakter, susunSystemPrompt,
} = await import('../../docs/asisten/karakter.js');
const {
  ambilSpriteEkspresi, hitungJumlahSprite,
} = await import('../../docs/asisten/ekspresi.js');
const {
  eksporBundelKarakter, imporBundelKarakter,
} = await import('../../docs/asisten/bundel-karakter.js');
const {
  buatSesiBaru, tambahPesan, ubahPengaturanSesi, sesiById, resetCacheAsisten,
} = await import('../../docs/asisten/simpan.js');
const { rakitKonteksOptimal } = await import('../../docs/asisten/konteks.js');
const {
  ekstrakKandidatMemoriDariSesi, terapkanKandidatMemori,
  daftarProfilUser, daftarEpisodik, resetCacheMemori,
} = await import('../../docs/asisten/memori.js');
const { EN } = await import('../../docs/core/bahasa-en.js');
const { JA } = await import('../../docs/core/bahasa-ja.js');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  console.log('  ✓', nama);
  lulus++;
}

console.log('=== Uji Fase 6 Prioritas 2 (6.5–6.8) + Optimasi AI Native v3 ===');

/* 1. 6.7 Markdown Kaya + Gaya Dialog/Narasi + Anti-XSS */
await uji('6.7 Markdown kaya: blok kode berpagar + Salin, daftar, blockquote, narasi *...*, dialog "...", & anti-XSS', () => {
  const md = [
    '# Judul Utama',
    '',
    '> Catatan penting',
    '',
    '*Tersenyum pelan sambil menuang teh.* "Halo! Coba kode ini ya:"',
    '',
    '- Poin satu dengan **tebal** dan `inline()`',
    '- Poin dua dengan ~~coret~~',
    '',
    '```js',
    'const x = "<script>alert(1)</script>";',
    'console.log(x);',
    '```',
    '',
    '<img src=x onerror=alert(9)>',
  ].join('\n');

  const html = renderMarkdownAsisten(md, { gayaRoleplay: true });
  assert.ok(html.includes('as-md-h1'), 'heading H1 terender');
  assert.ok(html.includes('as-md-quote'), 'blockquote terender');
  assert.ok(html.includes('<em class="as-narasi">Tersenyum pelan sambil menuang teh.</em>'), 'narasi miring halus');
  assert.ok(html.includes('<span class="as-dialog">&ldquo;Halo! Coba kode ini ya:&rdquo;</span>'), 'dialog terbungkus .as-dialog');
  assert.ok(html.includes('<ul class="as-md-list">'), 'daftar tak berurut terender');
  assert.ok(html.includes('<code class="as-code">inline()</code>'), 'kode inline terender');
  assert.ok(html.includes('as-codeblock') && html.includes('data-as="salin-kode"'), 'blok kode memiliki tombol Salin');
  assert.ok(html.includes('<span class="as-codeblock-lang">js</span>'), 'label bahasa kode muncul');
  assert.ok(!html.includes('<script>') && !html.includes('<img '), 'anti-XSS total: tag mentah ter-escape');
});

/* 2. 6.5 Avatar Ekspresi Kustom (Sprite Pack) + Bundel */
await uji('6.5 Sprite Pack 6 ekspresi, fallback avatar utama, & ikut ekspor/impor bundel karakter', () => {
  resetCacheKarakter();
  const spriteSenang = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB';
  const spriteMusik = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAv';
  const avatarUtama = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAAC';

  const kar = buatKarakter({
    nama: 'Luna Sprite',
    tagline: 'Teman musik & cerita',
    avatar: {
      jenis: 'gambar',
      dataUrl: avatarUtama,
      ekspresiSprites: {
        senang: spriteSenang,
        musik: spriteMusik,
      },
    },
    relasi: { status: 'Sahabat lama', tingkatAkrab: 88, moodDefault: 'Ceria & hangat' },
    authorsNote: { aktif: true, teks: 'Selalu selipkan nuansa kafe hujan.', kedalaman: 2 },
    sapaanAlternatif: [
      { judul: 'Kafe Hujan', teks: '*Menunjuk jendela berembun.* "Mau pesan cokelat panas?"' },
    ],
  });

  assert.equal(hitungJumlahSprite(kar), 2, 'terhitung 2 sprite terpasang');
  assert.equal(ambilSpriteEkspresi(kar, 'senang'), spriteSenang, 'ekspresi senang memakai sprite kustom');
  assert.equal(ambilSpriteEkspresi(kar, 'musik'), spriteMusik, 'ekspresi musik memakai sprite kustom');
  assert.equal(ambilSpriteEkspresi(kar, 'fokus'), avatarUtama, 'ekspresi tanpa sprite fallback ke avatar utama');

  /* Ekspor & impor bundel menjaga Sprite Pack + Author's Note + Relasi + Alternate Greetings */
  const bundel = eksporBundelKarakter(kar.id);
  assert.equal(bundel.haraBundle.statistik.sprite, 2, 'statistik bundel mencatat jumlah sprite');
  assert.equal(bundel.haraBundle.statistik.sapaanAlternatif, 1, 'statistik bundel mencatat sapaanAlternatif');

  const hasilImpor = imporBundelKarakter(JSON.stringify(bundel));
  assert.equal(hasilImpor.ok, true);
  resetCacheKarakter();
  const kImpor = karakterById(hasilImpor.karakter.id);
  assert.equal(ambilSpriteEkspresi(kImpor, 'senang'), spriteSenang, 'sprite senang lestari setelah impor bundel');
  assert.equal(kImpor.authorsNote.aktif, true, 'authorsNote.aktif lestari');
  assert.equal(kImpor.authorsNote.kedalaman, 2, 'authorsNote.kedalaman lestari');
  assert.equal(kImpor.relasi.status, 'Sahabat lama', 'relasi.status lestari');
  assert.equal(kImpor.sapaanAlternatif.length, 1, 'sapaanAlternatif lestari');
});

/* 3. 6.6 Author's Note pada Kedalaman 1..6 + Override Sesi + Relasi dalam System Prompt */
await uji("6.6 Author's Note disisipkan tepat pada kedalaman & mendukung override per sesi + Relasi", () => {
  resetCacheKarakter();
  resetCacheAsisten();
  const kar = buatKarakter({
    nama: 'Kaito Mentor',
    relasi: { status: 'Mentor penulisan', tingkatAkrab: 78, moodDefault: 'Fokus tenang' },
    authorsNote: { aktif: true, teks: 'Bawaan karakter: jaga ritme dialog ringkas.', kedalaman: 2 },
  });

  const sys = susunSystemPrompt(kar, { padat: true });
  assert.ok(sys.includes('Mentor penulisan') && sys.includes('78/100') && sys.includes('Fokus tenang'), 'relasi & mood masuk ke system prompt');

  const riwayat = [
    { peran: 'user', teks: 'Halo Kaito' },
    { peran: 'assistant', teks: 'Halo, siap menulis?' },
    { peran: 'user', teks: 'Bab satu mulai dari mana?' },
    { peran: 'assistant', teks: 'Mulai dari konflik utama.' },
  ];

  /* Default karakter (kedalaman 2 -> tepat 2 posisi sebelum akhir, sebelum balasan assistant terakhir + user terbaru) */
  const kDefault = rakitKonteksOptimal({
    karakter: kar,
    riwayatPesan: riwayat,
    pesanTerbaru: 'Oke, ini draf pembukaku.',
    sertakanRag: false,
  });
  const idxAn = kDefault.pesan.findIndex(m => m.role === 'system' && m.content.includes("[Author's Note]"));
  assert.ok(idxAn > 0, "Author's Note disisipkan di tengah riwayat");
  assert.equal(kDefault.pesan.length - 1 - idxAn, 2, 'posisi Author Note tepat pada kedalaman 2 dari pesan terakhir');
  assert.ok(kDefault.dipicu.authorsNote === true && kDefault.dipicu.authorsNoteKedalaman === 2);

  /* Override sesi (kedalaman 1 + mood sesi) */
  const sesi = buatSesiBaru({ judul: 'Sesi Draf', karakterId: kar.id });
  ubahPengaturanSesi(sesi.id, {
    authorsNoteSesi: { aktif: true, teks: 'Override sesi: suasana misterius.', kedalaman: 1 },
    moodSesi: 'Tegang tapi suportif',
  });
  const sSegar = sesiById(sesi.id);
  const kOverride = rakitKonteksOptimal({
    karakter: kar,
    riwayatPesan: riwayat,
    pesanTerbaru: 'Bagaimana menurutmu?',
    sertakanRag: false,
    authorsNoteSesi: sSegar.authorsNoteSesi,
    moodSesi: sSegar.moodSesi,
  });
  const idxAn2 = kOverride.pesan.findIndex(m => m.role === 'system' && m.content.includes('Override sesi: suasana misterius.'));
  assert.equal(idxAn2, kOverride.pesan.length - 2, 'kedalaman 1 berada tepat sebelum pesan user terbaru');
  assert.ok(kOverride.pesan[idxAn2].content.includes('Tegang tapi suportif'), 'mood sesi ikut tersisip');
});

/* 4. 6.8 Auto-Memory 1-Ketuk: Ekstraksi, Review/Filter, Deteksi Duplikat, & Penyimpanan Selektif */
await uji('6.8 Auto-Memory: ekstrak fakta & episodik lokal, hormati persetujuan, & deteksi duplikat', () => {
  resetCacheMemori();
  resetCacheAsisten();
  const sesi = buatSesiBaru({ judul: 'Perkenalan & Target', karakterId: 'hara' });
  tambahPesan(sesi.id, { peran: 'user', teks: 'Halo, panggil aku Raka. Aku tinggal di Balikpapan dan kerja sebagai developer Android.' });
  tambahPesan(sesi.id, { peran: 'assistant', teks: 'Halo Raka! Senang kenal kamu.' });
  tambahPesan(sesi.id, { peran: 'user', teks: 'Aku suka fotografi malam. Targetku merilis aplikasi catatan offline tahun ini. Aku lebih suka jawaban ringkas.' });
  tambahPesan(sesi.id, { peran: 'assistant', teks: 'Keren banget, siap aku bantu!' });

  const s = sesiById(sesi.id);
  const cand = ekstrakKandidatMemoriDariSesi(s, { karakterId: 'hara' });
  assert.ok(cand.fakta.length >= 4, `minimal 4 kandidat fakta terdeteksi (dapat ${cand.fakta.length})`);
  assert.ok(cand.fakta.some(f => f.kategori === 'identitas' && f.isi.includes('Raka')), 'identitas nama terdeteksi');
  assert.ok(cand.fakta.some(f => f.kategori === 'minat' && f.isi.toLowerCase().includes('fotografi')), 'minat terdeteksi');
  assert.ok(cand.fakta.some(f => f.kategori === 'tujuan'), 'tujuan terdeteksi');
  assert.ok(cand.fakta.some(f => f.kategori === 'preferensi'), 'preferensi terdeteksi');
  assert.ok(cand.episodik && cand.episodik.ringkasan.includes('Perkenalan'), 'kandidat episodik tersedia');

  /* Belum ada yang tersimpan sebelum pengguna menyetujui */
  assert.equal(daftarProfilUser().length, 0, 'belum ada fakta tersimpan sebelum disetujui');

  /* User hanya menyetujui 2 fakta pertama & episodik */
  const dipilih = cand.fakta.map((f, i) => ({ ...f, dipilih: i < 2 }));
  const res = terapkanKandidatMemori({ fakta: dipilih, episodik: { ...cand.episodik, dipilih: true }, karakterId: 'hara', sesiId: s.id });
  assert.equal(res.tersimpanProfil, 2, 'hanya 2 fakta yang disetujui tersimpan');
  assert.equal(res.tersimpanEpisodik, 1, 'ringkasan episodik tersimpan');
  assert.equal(daftarProfilUser().length, 2);
  assert.equal(daftarEpisodik('hara').length, 1);

  /* Ekstrak ulang menandai fakta yang sudah disimpan sebagai sudahAda (dipilih=false) */
  const cand2 = ekstrakKandidatMemoriDariSesi(s, { karakterId: 'hara' });
  assert.ok(cand2.fakta.some(f => f.sudahAda === true && f.dipilih === false), 'deteksi duplikat aktif');
});

/* 5. Verifikasi Optimasi AI Native v3 di JNI, Java Bridge, Mesin UI, & rAF Streaming */
await uji('Optimasi AI Native v3: min_p, stop-guard, exact-prefix KV-Cache Qwen3.5, batch stream, & rAF', () => {
  const jni = fs.readFileSync('android/app/src/main/cpp/hara_llama_jni.cpp', 'utf8');
  const java = fs.readFileSync('android/app/src/main/java/id/hara/app/LocalLlmPlugin.java', 'utf8');
  const layar = fs.readFileSync('docs/asisten/layar.js', 'utf8');
  const mesin = fs.readFileSync('docs/asisten/mesin-layar.js', 'utf8');

  assert.ok(jni.includes('llama_sampler_init_min_p(0.05f, 1)'), 'JNI memasang sampler min_p(0.05f, 1)');
  assert.ok(jni.includes('"<|im_end|>"') && jni.includes('"<|im_start|>"'), 'JNI memasang stop-sequence guard');
  assert.ok(java.includes('nativeEngineVersion", 3'), 'LocalLlmPlugin melapor nativeEngineVersion 3');
  assert.ok(java.includes('arm64-v8a+dotprod+fp16+minp+kvexact'), 'LocalLlmPlugin melaporkan flags v3');
  assert.ok(java.includes('"<\\\\|im_start\\\\|>assistant\\\\n(?!<think>)"'), 'exact-prefix <think>\\n\\n</think>\\n diterapkan pada seluruh giliran assistant');
  assert.ok(java.includes('pendingChunk.length() >= 24') && java.includes('>= 35L'), 'batch streaming token aktif di Java bridge');
  assert.ok(layar.includes('requestAnimationFrame') && layar.includes('jadwalkanPerbaruiStreamDom'), 'rAF throttling aktif di layar chat');
  assert.ok(mesin.includes('nativeEngineVersion) >= 3'), 'mesin-layar mengenali Mesin Native v3');
});

/* 6. Paritas 100% kamus i18n EN & JA pada seluruh docs/asisten/*.js */
await uji('Paritas 100% kamus EN & JA untuk seluruh kunci tr() pada modul asisten', () => {
  const files = fs.readdirSync('docs/asisten').filter(f => f.endsWith('.js')).map(f => 'docs/asisten/' + f);
  const re = /\btr\(\s*(['"])((?:\\.|(?!\1).)*)\1/g;
  const missEn = [];
  const missJa = [];
  for (const file of files) {
    const src = fs.readFileSync(file, 'utf8');
    let m;
    while ((m = re.exec(src)) !== null) {
      const k = m[2].replace(/\\'/g, "'").replace(/\\"/g, '"');
      if (!(k in EN)) missEn.push(k);
      if (!(k in JA)) missJa.push(k);
    }
  }
  assert.deepEqual(missEn, [], `Kunci hilang di EN: ${missEn.join(', ')}`);
  assert.deepEqual(missJa, [], `Kunci hilang di JA: ${missJa.join(', ')}`);
});

pilihKarakter('hara');
console.log(`\n✓ Semua ${lulus} uji Fase 6 Prioritas 2 + Optimasi AI Native v3 lulus!`);
