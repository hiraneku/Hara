/**
 * Uji Ruang Multi-Karakter: panggilan nama alami, sutradara, tanggapan silang,
 * konteks bersama yang beridentitas, sesi grup persisten, dan UI panggung.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const verMatch = readFileSync(resolve(ROOT, 'docs/asisten/layar.js'), 'utf8').match(/\?v=(\d+)/);
const V = verMatch ? `?v=${verMatch[1]}` : '';
const muat = rel => import(pathToFileURL(resolve(ROOT, rel)).href + V);

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"></div></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.Event = dom.window.Event;
globalThis.CustomEvent = dom.window.CustomEvent;
globalThis.localStorage = dom.window.localStorage;
globalThis.sessionStorage = dom.window.sessionStorage;
globalThis.requestAnimationFrame = cb => { cb(16); return 1; };
globalThis.cancelAnimationFrame = () => {};

const multi = await muat('docs/asisten/multi-karakter.js');
const simpan = await muat('docs/asisten/simpan.js');
const karMod = await muat('docs/asisten/karakter.js');
const layar = await muat('docs/asisten/layar.js');
const { prosesPesanHybrid } = await muat('docs/asisten/router-otak.js');
const { simpanSetelanLlm, resetCacheLlm } = await muat('docs/asisten/mesin-llm.js');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  console.log(`  OK  ${nama}`);
  lulus++;
}

const peserta = [
  { id: 'maou', nama: 'Maou Sylvaine', peran: 'Pendamping bijaksana', aksen: '#7EB8A4', dimensi: { hangat: 72, santai: 58, humoris: 42, mendalam: 84, empatik: 82, proaktif: 62 } },
  { id: 'sora', nama: 'Sora', peran: 'Analis tajam', aksen: '#6B5B9E', dimensi: { hangat: 42, santai: 48, humoris: 30, mendalam: 78, empatik: 38, proaktif: 72 } },
  { id: 'raka', nama: 'Raka', peran: 'Rekan kreatif', aksen: '#A34B3A', dimensi: { hangat: 76, santai: 82, humoris: 76, mendalam: 74, empatik: 64, proaktif: 88 } },
];

console.log('Uji Ruang Multi-Karakter — Grup Hidup:');

await uji('Nama dapat dipanggil natural tanpa @, termasuk nama depan & beberapa nama', () => {
  assert.deepEqual(multi.temukanPenyebutanNama('Maou, menurutmu bagaimana?', peserta).map(k => k.id), ['maou']);
  assert.deepEqual(multi.temukanPenyebutanNama('Sora saja yang menjawab.', peserta).map(k => k.id), ['sora']);
  assert.deepEqual(multi.temukanPenyebutanNama('Maou dan Sora, bantu lihat ini.', peserta).map(k => k.id), ['maou', 'sora']);
  assert.deepEqual(multi.temukanPenyebutanNama('Tidak memanggil siapa pun.', peserta), []);
  assert.deepEqual(multi.temukanPenyebutanNama('@Raka coba tawarkan ide.', peserta).map(k => k.id), ['raka']);
});

await uji('Sutradara tidak membanjiri grup: pesan biasa 1 suara, mode bundar semua', () => {
  const satu = multi.pilihPembicaraBerikutnya('Apa kabar hari ini?', peserta, [], 2, { mode: 'ngobrol' });
  assert.equal(satu.length, 1);
  const dua = multi.pilihPembicaraBerikutnya('Menurut kalian, apa yang harus kulakukan?', peserta, [], 2, { mode: 'ngobrol' });
  assert.equal(dua.length, 2);
  const semua = multi.pilihPembicaraBerikutnya('Bahas topik ini', peserta, [], 1, { mode: 'meja-bundar' });
  assert.equal(semua.length, 3);
  const eksplisit = multi.pilihPembicaraBerikutnya('Maou dan Sora, bantu aku', peserta, [], 1, { mode: 'ngobrol' });
  assert.deepEqual(eksplisit.map(k => k.id), ['maou', 'sora']);
});

await uji('Konteks memuat transkrip bersama, identitas, persona, dan pesan terbaru', () => {
  const riwayat = [
    { peran: 'user', teks: 'Aku ingin pindah kota.' },
    { peran: 'assistant', karakterId: 'sora', karakterNama: 'Sora', teks: 'Cek biaya dan jaringan kerjamu dulu.' },
  ];
  const ctx = multi.susunKonteksGrup(peserta[0], peserta, [], {
    riwayat,
    teksUser: 'Maou, bagaimana menurutmu?',
    mode: 'ngobrol',
  });
  assert.ok(ctx.includes('[Ruang Multi-Karakter]'));
  assert.ok(ctx.includes('Kamu adalah Maou Sylvaine'));
  assert.ok(ctx.includes('Sora: Cek biaya dan jaringan kerjamu dulu.'));
  assert.ok(ctx.includes('Pesan pengguna yang sedang dijawab: Maou, bagaimana menurutmu?'));
  assert.ok(ctx.includes('Lensa khasmu'));
});

await uji('Karakter dapat memanggil rekan dan mendapat tanggapan silang', async () => {
  const izinTool = [];
  const hasil = await multi.eksekusiBalasanMultiKarakter('Aku butuh sudut pandang.', {
    pesertaKarakter: peserta,
    riwayat: [],
    mode: 'ngobrol',
    pembicaraPaksa: [peserta[0]],
    tanggapanSilang: true,
    jawabSatuKarakter: async (k, _ctx, _balasan, meta) => {
      izinTool.push(meta.bolehTool);
      if (k.id === 'maou') return 'Sora, bagaimana kamu melihat risikonya?';
      return `Aku menanggapi: ${meta.menanggapiNama || 'tidak ada'}.`;
    },
  });
  assert.equal(hasil.length, 2);
  assert.deepEqual(izinTool, [true, false], 'Hanya pembicara pertama yang boleh mengeksekusi tool');
  assert.equal(hasil[1].karakterId, 'sora');
  assert.equal(hasil[1].menanggapiNama, 'Maou Sylvaine');
  assert.equal(hasil[1].ronde, 2);
});

await uji('Krisis hanya memakai satu respons pengaman, bukan ramai-ramai', async () => {
  let jumlah = 0;
  const hasil = await multi.eksekusiBalasanMultiKarakter('Aku ingin bunuh diri.', {
    pesertaKarakter: peserta,
    riwayat: [],
    mode: 'meja-bundar',
    jawabSatuKarakter: async () => { jumlah++; return 'Respons keselamatan'; },
  });
  assert.equal(jumlah, 1);
  assert.equal(hasil.length, 1);
});

await uji('Identitas pembicara dan meta grup bertahan setelah simpan/muat ulang', () => {
  localStorage.clear();
  simpan.resetCacheAsisten();
  const grup = simpan.pastikanSesiGrup({
    grupId: 'grup-uji', nama: 'Maou · Sora', peserta: ['maou', 'sora'],
    karakterId: 'maou', kompartemen: 'ordinary', mode: 'ngobrol', baru: true,
  });
  simpan.tambahPesan(grup.id, {
    peran: 'assistant', teks: 'Aku melihat sisi risikonya.', karakterId: 'sora', karakterNama: 'Sora',
    menanggapiId: 'maou', menanggapiNama: 'Maou Sylvaine', modeGrup: 'debat',
  });
  simpan.resetCacheAsisten();
  const lagi = simpan.sesiById(grup.id);
  assert.equal(lagi.grup.id, 'grup-uji');
  assert.deepEqual(lagi.grup.peserta, ['maou', 'sora']);
  const msg = lagi.pesan[0];
  assert.equal(msg.karakterId, 'sora');
  assert.equal(msg.karakterNama, 'Sora');
  assert.equal(msg.menanggapiNama, 'Maou Sylvaine');
  assert.equal(msg.modeGrup, 'debat');
});

await uji('Sesi grup tidak bocor ke daftar/obrolan pribadi karakter', () => {
  localStorage.clear();
  simpan.resetCacheAsisten();
  const grup = simpan.pastikanSesiGrup({
    grupId: 'grup-isolasi', nama: 'Grup Uji', peserta: ['maou-sylvaine', 'preset-mentor'],
    karakterId: 'maou-sylvaine', kompartemen: 'ordinary', mode: 'ngobrol', baru: true,
  });
  simpan.tambahPesan(grup.id, { peran: 'user', teks: 'Pesan grup' });
  simpan.pastikanSesiGrup({
    grupId: 'grup-owner-rahasia', nama: 'Grup Owner', peserta: ['maou-sylvaine', 'preset-mentor'],
    karakterId: 'maou-sylvaine', kompartemen: 'owner', mode: 'ngobrol', baru: true,
  });
  const daftarOrdinary = simpan.daftarSesi('', { kompartemen: 'ordinary' });
  assert.ok(daftarOrdinary.some(s => s.id === grup.id));
  assert.ok(daftarOrdinary.every(s => s.kompartemen === 'ordinary'), 'Grup owner tidak boleh muncul di riwayat ordinary');
  simpan.buatSesiBaru({ karakterId: 'maou-sylvaine', kompartemen: 'ordinary', judul: 'Pribadi Maou' });
  assert.ok(simpan.daftarSesi().some(s => s.id === grup.id), 'Daftar semua memuat sesi grup');
  assert.ok(simpan.daftarSesi('maou-sylvaine').every(s => !s.grup), 'Daftar karakter tidak memuat sesi grup');
  const pribadi = simpan.sesiAktif({ karakterId: '', kompartemen: 'ordinary' });
  assert.equal(pribadi.grup, undefined);
  assert.equal(pribadi.judul, 'Pribadi Maou');
});

await uji('Payload LLM grup memakai system bersama dan tidak memalsukan pesan rekan sebagai assistant', async () => {
  const semua = karMod.daftarKarakter();
  const duo = semua.slice(0, 2);
  assert.ok(duo.length >= 2);
  localStorage.clear();
  resetCacheLlm();
  simpanSetelanLlm({
    modeRouter: 'llm', sumberLlm: 'endpoint', endpointAktif: true,
    endpointProvider: 'grok', endpointUrl: 'https://api.x.ai/v1',
    endpointModel: 'grok-3-mini', endpointApiKey: 'uji-grup', thinkingMode: 'mati',
  });

  const bodies = [];
  const fetchAsli = globalThis.fetch;
  globalThis.fetch = async (_url, init) => {
    bodies.push(JSON.parse(init.body));
    const sse = `data: {"choices":[{"delta":{"content":"Kontribusi ${duo[bodies.length - 1].nama}"}}]}\n\ndata: [DONE]\n\n`;
    const bytes = new TextEncoder().encode(sse);
    let terbaca = false;
    return {
      ok: true, status: 200, headers: { get: () => 'text/event-stream' },
      body: { getReader: () => ({ read: async () => {
        if (terbaca) return { done: true };
        terbaca = true;
        return { done: false, value: bytes };
      } }) },
    };
  };

  try {
    const teksUser = `${duo[0].nama} dan ${duo[1].nama}, bagaimana menurut kalian?`;
    const riwayat = [
      { peran: 'user', teks: 'Kita bahas rencana pindah.' },
      { peran: 'assistant', karakterId: duo[1].id, karakterNama: duo[1].nama, teks: 'Kontribusi lama Sora.' },
    ];
    const hasil = await multi.eksekusiBalasanMultiKarakter(teksUser, {
      pesertaKarakter: duo,
      riwayat,
      mode: 'ngobrol',
      tanggapanSilang: false,
      jawabSatuKarakter: async (k, konteksGrup, _balasan, meta) => {
        const h = await prosesPesanHybrid(teksUser, {
          riwayatPesan: riwayat,
          karakter: k,
          konteksGrup,
          izinkanAksi: meta.bolehTool,
        });
        return h.teks;
      },
    });
    assert.equal(hasil.length, 2);
    assert.equal(bodies.length, 2);
    for (const body of bodies) {
      const sistem = body.messages.filter(m => m.role === 'system').map(m => m.content).join('\n');
      assert.ok(sistem.includes('[Ruang Multi-Karakter]'), 'Konteks grup harus berada di system');
      assert.ok(sistem.includes('Kontribusi lama Sora.'), 'Transkrip rekan harus berlabel di system');
      assert.equal(body.messages.some(m => m.role === 'assistant'), false, 'Pesan rekan tidak boleh dipalsukan sebagai assistant');
    }
    const sistemKedua = bodies[1].messages.filter(m => m.role === 'system').map(m => m.content).join('\n');
    assert.ok(sistemKedua.includes(`Kontribusi ${duo[0].nama}`), 'Pembicara kedua harus membaca kontribusi pembicara pertama');
  } finally {
    globalThis.fetch = fetchAsli;
    resetCacheLlm();
  }
});

await uji('UI menjadi panggung grup dan pilihan mode tersimpan', () => {
  localStorage.clear();
  simpan.resetCacheAsisten();
  const daftar = karMod.daftarKarakter();
  const dipilih = daftar.slice(0, 2).map(k => k.id);
  multi.simpanStateMultiKarakter({ aktif: true, peserta: dipilih, mode: 'ngobrol' }, daftar);
  const wrap = document.getElementById('wrap');
  wrap.innerHTML = layar.renderAsisten();
  assert.ok(wrap.querySelector('.as-group-stage'), 'Panggung grup harus tampil');
  assert.equal(wrap.querySelectorAll('.as-group-member').length, 3, 'Dua peserta + tombol semua');
  assert.ok(wrap.querySelector('.as-group-welcome'), 'Welcome khusus grup harus tampil');
  const st = multi.ambilStateMultiKarakter(daftar);
  assert.ok(st.sesiId, 'Sesi grup dibuat otomatis');

  layar.tanganiKlikAsisten({ target: wrap.querySelector('[data-as="buka-multi-kar"]') });
  assert.ok(document.querySelector('[data-as="set-mode-multi"][data-mode="debat"]'));
  const tombolDebat = document.querySelector('[data-as="set-mode-multi"][data-mode="debat"]');
  layar.tanganiKlikAsisten({ target: tombolDebat });
  assert.equal(multi.ambilStateMultiKarakter(karMod.daftarKarakter()).mode, 'debat');
});

console.log(`\nSemua ${lulus} uji Ruang Multi-Karakter LULUS.`);