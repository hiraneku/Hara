/* Uji Persona Arena (Fase A) — engine kartu + bot persona + chat arena:
   1. Deck resmi 108; mode duel/tim/meja 3/4 mulai dengan kartu pembuka angka.
   2. Simulasi bot-vs-bot lewat langkahBot selesai tanpa melanggar aturan
      (total kartu tetap 108, pemenang selalu ada).
   3. Wild +4 Challenge: bluff tertangkap → pelaku ambil 4; tantangan meleset
      → penantang ambil 6; menerima → korban ambil 4.
   4. Jendela UNO: sampai di 1 kartu tanpa deklarasi → penalti di awal giliran
      berikutnya; yang mendeklarasikan tidak kena penalti.
   5. Chat: parafrasa berbeda bermuara ke maksud sama (payah/cupu/lemah →
      provokasi; biru dong/punya biru nggak/aku butuh biru → minta-warna),
      penilaian bertahap (bot sabar bereaksi lebih kecil), permintaan warna
      partner di mode tim tercatat.
   6. Kursi dibangun dari roster pengguna; kekurangan diisi Penjaga berlabel.
   7. Layar: overlay arena ter-render dengan tombol mode, tangan pemain, dan
      form chat jalan; tombol masuk terpasang di layar asisten; aset emoji
      animasi ada; modul arena bebas fetch (offline penuh). */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import { indexedDB as fakeIDB } from 'fake-indexeddb';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.indexedDB = fakeIDB;
dom.window.indexedDB = fakeIDB;
for (const k of ['Event', 'CustomEvent', 'Node', 'Element', 'HTMLElement', 'MouseEvent', 'KeyboardEvent', 'InputEvent', 'FormData', 'Image', 'NodeFilter']) {
  if (dom.window[k]) globalThis[k] = dom.window[k];
}

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)?.[1] || '';
const q = V ? `?v=${V}` : '';
const A = await import(`../../docs/asisten/arena-kartu.js${q}`);
const C = await import(`../../docs/asisten/arena-chat.js${q}`);
const M = await import(`../../docs/asisten/arena-main.js${q}`);

console.log('=== UJI PERSONA ARENA (FASE A) ===');
let lulus = 0;
let totalUji = 0;
async function uji(nama, fn) {
  totalUji += 1;
  await fn();
  lulus += 1;
  console.log(`  OK  ${nama}`);
}

function totalKartu(st) {
  return st.kursi.reduce((s, k) => s + k.tangan.length, 0) + st.deck.length + st.buang.length;
}
function pemainBot(n) {
  return Array.from({ length: n }, (_, i) => ({
    id: 'p' + i, nama: 'P' + i, isBot: true,
    gaya: { agresi: 40 + i * 10, cerdik: 50, licik: 40, sabar: 50, ceroboh: 20 },
  }));
}
function cariKartuDiDeck(st, pred) {
  const i = st.deck.findIndex(pred);
  assert.ok(i >= 0, 'kartu contoh tidak ada di dek');
  return st.deck.splice(i, 1)[0];
}

await uji('deck 108 kartu & komposisi resmi', async () => {
  const deck = A.buatDeck(A.buatRngSeed(7));
  assert.equal(deck.length, 108);
  const perWarna = { merah: 0, biru: 0, hijau: 0, kuning: 0 };
  let wild = 0, wild4 = 0, skip = 0, rev = 0, draw2 = 0, nol = 0;
  for (const c of deck) {
    if (c.warna) perWarna[c.warna] += 1;
    if (c.jenis === 'wild') wild += 1;
    else if (c.jenis === 'wild4') wild4 += 1;
    else if (c.jenis === 'skip') skip += 1;
    else if (c.jenis === 'reverse') rev += 1;
    else if (c.jenis === 'draw2') draw2 += 1;
    else if (c.jenis === 'angka' && c.nilai === 0) nol += 1;
  }
  assert.deepEqual(perWarna, { merah: 25, biru: 25, hijau: 25, kuning: 25 });
  assert.equal(wild, 4); assert.equal(wild4, 4);
  assert.equal(skip, 8); assert.equal(rev, 8); assert.equal(draw2, 8); assert.equal(nol, 4);
});

await uji('semua mode mulai sah: pembuka angka, 7 kartu, total 108', async () => {
  for (const [mode, n] of [['duel', 2], ['tim', 4], ['ffa', 3], ['ffa', 4]]) {
    const st = A.buatPermainan({ mode, pemain: pemainBot(n), rng: A.buatRngSeed(11), targetSkor: 9999 });
    assert.equal(st.kursi.length, n);
    assert.equal(A.kartuTeratas(st).jenis, 'angka');
    assert.ok(st.kursi.every(k => k.tangan.length === 7));
    assert.equal(totalKartu(st), 108);
  }
});

await uji('simulasi bot-vs-bot selesai dengan pemenang (ffa4, duel, tim)', async () => {
  for (const [mode, n, seed] of [['ffa', 4, 42], ['duel', 2, 3], ['tim', 4, 17]]) {
    const rng = A.buatRngSeed(seed);
    const st = A.buatPermainan({ mode, pemain: pemainBot(n), rng, targetSkor: 9999 });
    st.rng = rng;
    let langkah = 0;
    while (st.status !== 'selesai' && langkah < 4000) {
      const r = M.langkahBot(st);
      assert.ok(r, `langkah bot macet di ${mode}`);
      langkah += 1;
      assert.equal(totalKartu(st), 108, `total kartu berubah di ${mode} langkah ${langkah}`);
    }
    assert.equal(st.status, 'selesai', `${mode} tidak selesai dalam 4000 langkah`);
    assert.ok(Number.isInteger(st.pemenang) && st.pemenang >= 0);
    assert.ok(st.poinRondeTerakhir > 0);
  }
});

await uji('Wild +4 Challenge: bluff tertangkap, tantangan meleset, menerima', async () => {
  // Skenario: seat0 memainkan wild4 dengan warna aktif merah padahal memegang kartu merah (bluff sah menurut aturan snapshot).
  function skenario(bluff) {
    const rng = A.buatRngSeed(5);
    const st = A.buatPermainan({ mode: 'ffa', pemain: pemainBot(3), rng, targetSkor: 9999 });
    st.giliran = 0;
    st.warnaAktif = 'merah';
    const w4 = cariKartuDiDeck(st, c => c.jenis === 'wild4');
    if (bluff) {
      // Memegang kartu MERAH (warna aktif) → snapshotLegalWarna=true → bluff terbukti bila ditantang.
      const merah = cariKartuDiDeck(st, c => c.warna === 'merah' && c.jenis === 'angka');
      st.kursi[0].tangan = [merah, w4];
    } else {
      // Tidak memegang warna aktif sama sekali → bukan bluff.
      const lain = cariKartuDiDeck(st, c => c.warna === 'biru' && c.jenis === 'angka');
      st.kursi[0].tangan = [lain, w4];
    }
    const sebelum = [st.kursi[0].tangan.length, st.kursi[1].tangan.length];
    const ev = A.mainkanKartu(st, 0, w4.uid, { warnaDipilih: 'biru' });
    assert.ok(ev.some(e => e.jenis === 'kesempatan-tantang'), JSON.stringify(ev));
    assert.equal(st.status, 'tantangan');
    assert.equal(st.menunggu.seatIdxKorban, 1);
    return { st, sebelum };
  }
  { // bluff ketahuan → pelaku +4, penantang memainkan giliran
    const { st, sebelum } = skenario(true);
    A.putuskanTantangan(st, 1, true);
    assert.equal(st.kursi[0].tangan.length, sebelum[0] - 1 + 4);
    assert.equal(st.kursi[1].tangan.length, sebelum[1]);
    assert.equal(st.giliran, 1);
    assert.equal(st.kursi[0].bluffTerbukti, 1);
  }
  { // tantangan meleset (tidak bluff) → penantang +6
    const { st, sebelum } = skenario(false);
    A.putuskanTantangan(st, 1, true);
    assert.equal(st.kursi[1].tangan.length, sebelum[1] + 6);
    assert.equal(st.kursi[0].tangan.length, sebelum[0] - 1);
  }
  { // menerima → korban +4
    const { st, sebelum } = skenario(true);
    A.putuskanTantangan(st, 1, false);
    assert.equal(st.kursi[1].tangan.length, sebelum[1] + 4);
  }
});

await uji('jendela UNO: lupa deklarasi kena penalti 2 di awal giliran berikutnya', async () => {
  const rng = A.buatRngSeed(9);
  const st = A.buatPermainan({ mode: 'ffa', pemain: pemainBot(3), rng, targetSkor: 9999 });
  // Seat1 tersisa 1 kartu cocok-nilai, belum deklarasi; seat0 main lalu giliran ke seat1.
  const top = A.kartuTeratas(st);
  const warnaLain = A.WARNA_ARENA.map(w => w.id).find(w => w !== top.warna);
  const cocok = { uid: 'uji-cocok', warna: warnaLain, jenis: 'angka', nilai: top.nilai };
  const main0 = { uid: 'uji-main0', warna: warnaLain, jenis: 'angka', nilai: top.nilai };
  st.kursi[1].tangan = [cocok];
  st.kursi[1].deklarasiUNO = false;
  st.kursi[0].tangan = [main0, ...st.kursi[0].tangan.slice(0, 1)];
  st.abaikanPenaltiSeat = null;
  st.giliran = 0;
  const ev = A.mainkanKartu(st, 0, main0.uid, {});
  assert.ok(ev.some(e => e.jenis === 'penalti-uno' && e.seatIdx === 1), JSON.stringify(ev));
  assert.equal(st.kursi[1].tangan.length, 3); // 1 + penalti 2
});

await uji('yang mendeklarasikan UNO tidak kena penalti', async () => {
  const rng = A.buatRngSeed(13);
  const st = A.buatPermainan({ mode: 'ffa', pemain: pemainBot(3), rng, targetSkor: 9999 });
  const cocok = { uid: 'uji-cocok2', warna: st.warnaAktif, jenis: 'angka', nilai: 3 };
  const main0 = { uid: 'uji-main02', warna: st.warnaAktif, jenis: 'angka', nilai: 4 };
  st.kursi[1].tangan = [cocok];
  st.kursi[1].deklarasiUNO = false;
  A.deklarasikanUNO(st, 1);
  st.kursi[0].tangan = [main0, ...st.kursi[0].tangan.slice(0, 1)];
  st.abaikanPenaltiSeat = null;
  st.giliran = 0;
  const ev = A.mainkanKartu(st, 0, main0.uid, {});
  assert.ok(!ev.some(e => e.jenis === 'penalti-uno'));
  assert.equal(st.kursi[1].tangan.length, 1);
});

await uji('chat: parafrasa berbeda → maksud sama', async () => {
  for (const k of ['kamu payah', 'bot lemah banget', 'mainmu cupu', 'sudah kena +2 saja tidak bisa balas', 'you are so weak']) {
    assert.equal(C.kenaliMaksudArena(k).jenis, 'provokasi', k);
  }
  for (const k of ['biru dong', 'punya biru nggak?', 'aku butuh biru nih', 'keluarkan kartu biru!']) {
    const m = C.kenaliMaksudArena(k);
    assert.equal(m.jenis, 'minta-warna', k);
    assert.equal(m.warna, 'biru', k);
  }
  assert.equal(C.kenaliMaksudArena('kamu bluff ya').jenis, 'tuduh-bluff');
  assert.equal(C.kenaliMaksudArena('dasar pembohong').jenis, 'tuduh-bluff');
  assert.equal(C.kenaliMaksudArena('ampun jangan +4 aku').jenis, 'minta-ampun');
  assert.equal(C.kenaliMaksudArena('hebat banget mainnya').jenis, 'puji');
  assert.equal(C.kenaliMaksudArena('halo semuanya').jenis, 'salam');
  assert.equal(C.kenaliMaksudArena('awas ya, nanti kubalas').jenis, 'ancaman');
});

await uji('chat: penilaian bertahap — bot sabar bereaksi lebih kecil dari bot galak', async () => {
  const rng = A.buatRngSeed(21);
  const st = A.buatPermainan({
    mode: 'ffa',
    pemain: [
      { id: 'kamu', nama: 'Kamu', isBot: false, gaya: null },
      { id: 'maou', nama: 'Maou', isBot: true, gaya: { agresi: 38, cerdik: 72, licik: 30, sabar: 82, ceroboh: 18 } },
      { id: 'galak', nama: 'Galak', isBot: true, gaya: { agresi: 90, cerdik: 40, licik: 50, sabar: 15, ceroboh: 40 } },
    ],
    rng, targetSkor: 9999,
  });
  const r1 = C.bereaksiTerhadapChat(st, 1, 0, 'kamu payah', rng);
  const r2 = C.bereaksiTerhadapChat(st, 2, 0, 'kamu payah', rng);
  assert.ok(r1.deltaKesal > 0 && r1.deltaKesal < 25, `Maou delta ${r1.deltaKesal}`);
  assert.ok(r2.deltaKesal > r1.deltaKesal, `galak ${r2.deltaKesal} harus > Maou ${r1.deltaKesal}`);
  // Provokasi berulang menumpuk kesal secara bertahap, tidak meledak seketika.
  const sebelumMarah = st.kursi[1].kesal;
  C.bereaksiTerhadapChat(st, 1, 0, 'payah payah, lemah banget!!', rng);
  assert.ok(st.kursi[1].kesal > sebelumMarah);
  assert.ok(st.kursi[1].kesal <= 100);
  assert.ok(st.kursi[1].ingatanChat.length >= 2);
});

await uji('chat tim: partner yang meminta warna tercatat untuk dimainkan partner', async () => {
  const rng = A.buatRngSeed(31);
  const kursi = M.susunKursi('tim');
  const st = A.buatPermainan({ mode: 'tim', pemain: kursi.map(k => ({ ...k })), rng, targetSkor: 9999 });
  const partnerIdx = 2; // seat2 satu tim dengan seat0 (Kamu)
  const r = C.bereaksiTerhadapChat(st, partnerIdx, 0, 'biru dong, aku butuh biru nih', rng);
  assert.equal(r.klasifikasi.jenis, 'minta-warna');
  assert.equal(st.kursi[partnerIdx].mintaWarnaDari?.warna, 'biru');
  assert.equal(st.kursi[partnerIdx].mintaWarnaDari?.dariSeatIdx, 0);
});

await uji('susunKursi: roster sendiri jadi lawan, penjaga hanya bila kurang', async () => {
  const duel = M.susunKursi('duel');
  assert.equal(duel.length, 2);
  assert.equal(duel[0].isBot, false);
  assert.equal(duel[1].isBot, true);
  const ffa4 = M.susunKursi('ffa4');
  assert.equal(ffa4.length, 4);
  const idBot = ffa4.filter(k => k.isBot).map(k => k.karakterId || k.id);
  assert.equal(new Set(idBot).size, idBot.length, 'tidak boleh ada lawan duplikat');
  assert.ok(ffa4.filter(k => k.isBot).every(k => k.nama && k.nama.length > 0));
  const tim = M.susunKursi('tim');
  assert.equal(tim[0].tim, 0); assert.equal(tim[2].tim, 0);
  assert.equal(tim[1].tim, 1); assert.equal(tim[3].tim, 1);
});

await uji('layar arena bertahap: menu → pemilihan → pembagian → main', async () => {
  const L = await import(`../../docs/asisten/arena-layar.js${q}`);
  L.bukaArena();
  const ov = document.querySelector('#arena-overlay');
  assert.ok(ov, 'overlay arena tidak ada');
  // Tahap 1 — menu game: kartu mode ada, belum ada meja/tangan.
  assert.equal(L._faseArenaUntukUji(), 'menu');
  assert.equal(ov.querySelectorAll('[data-arena-mode-pilih]').length, 4);
  assert.ok(ov.querySelectorAll('.arena-karakter-kartu').length >= 1, 'strip karakter lobby kosong');
  assert.ok(!ov.querySelector('.arena-tangan'), 'menu tidak boleh langsung menampilkan tangan');
  // Tahap 2 — pemilihan karakter: daftar roster + tombol mulai.
  ov.querySelector('[data-arena-mode-pilih="duel"]').click();
  assert.equal(L._faseArenaUntukUji(), 'pilih');
  assert.ok(ov.querySelectorAll('[data-arena-toggle-lawan]').length >= 1, 'daftar pilihan lawan kosong');
  assert.ok(ov.querySelector('.arena-pilih-bawah'), 'bilah aksi bawah pemilihan tidak ada');
  assert.ok(ov.querySelector('[data-arena="mulai-dari-pilihan"]'), 'tombol Mulai Bermain tidak ada');
  assert.ok(!ov.querySelector('.arena-tangan'), 'pemilihan tidak boleh menampilkan tangan');
  // Tahap 3 — pembagian kartu.
  ov.querySelector('[data-arena="mulai-dari-pilihan"]').click();
  assert.equal(L._faseArenaUntukUji(), 'bagi');
  assert.ok(ov.querySelector('.arena-bagi'), 'tahap pembagian tidak ter-render');
  // Lewati animasi → tahap main: tangan & chat muncul.
  ov.querySelector('[data-arena="lewati-bagi"]').click();
  assert.equal(L._faseArenaUntukUji(), 'main');
  assert.ok(ov.querySelector('.arena-tangan'), 'tangan pemain tidak ter-render di tahap main');
  assert.ok(ov.querySelectorAll('[data-arena-kartu]').length >= 1, 'kartu pemain tidak ada');
  assert.ok(ov.querySelector('#arena-chat-form'), 'form chat arena tidak ada');
  const inp = ov.querySelector('#arena-chat-input');
  inp.value = 'halo semuanya!';
  ov.querySelector('#arena-chat-form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  ov.querySelector('[data-arena="toggle-chat"]').click();
  assert.ok(ov.textContent.includes('halo semuanya!'), 'pesan pemain tidak muncul di panel obrolan');
  L.tutupArena();
  assert.equal(L.arenaTerbuka(), false);
});

await uji('susunKursi menghormati pilihan eksplisit layar pemilihan', async () => {
  const roster = (await import(`../../docs/asisten/karakter.js${q}`)).daftarKarakter().filter(k => k?.id);
  assert.ok(roster.length >= 2, 'roster uji terlalu kecil');
  const pilihan = M.susunKursi('ffa3', { karakterPemainId: null, lawanIds: [roster[1].id, roster[0].id] });
  assert.equal(pilihan[1].karakterId, roster[1].id);
  assert.equal(pilihan[2].karakterId, roster[0].id);
  // Karakter yang dimainkan pemain tidak boleh muncul sebagai lawan.
  const sebagai = M.susunKursi('duel', { karakterPemainId: roster[0].id, lawanIds: [roster[0].id] });
  assert.notEqual(sebagai[1].karakterId, roster[0].id);
  assert.equal(sebagai[0].karakterId, roster[0].id);
});

await uji('wiring layar asisten + aset emoji + bebas jaringan', async () => {
  const layar = fs.readFileSync('docs/asisten/layar.js', 'utf8');
  assert.ok(layar.includes("from './arena-layar.js"), 'layar.js belum mengimpor arena');
  assert.ok((layar.match(/data-as="buka-arena"/g) || []).length >= 2, 'tombol masuk arena kurang (setelan + drawer)');
  assert.ok(layar.includes("aksi === 'buka-arena'"), 'handler buka-arena tidak ada');
  for (const k of ['senang', 'gembira', 'licik', 'marah', 'sebal', 'kaget', 'gugup', 'sedih', 'pikir', 'setuju', 'curiga', 'percaya']) {
    assert.ok(fs.existsSync(`docs/asisten/aset/emoji-anim/${k}.webp`), `emoji ${k} hilang`);
  }
  assert.ok(fs.existsSync('docs/asisten/aset/emoji-anim/NOTICE.md'), 'NOTICE lisensi emoji hilang');
  const css = fs.readFileSync('docs/styles/asisten.css', 'utf8');
  assert.ok(css.includes('.arena-overlay{padding:0'), 'arena overlay masih mewarisi padding drawer aplikasi');
  assert.ok(css.includes('.arena-sheet{margin:0;width:100%'), 'arena sheet belum layar penuh');
  assert.ok(css.includes('height:100dvh'), 'arena sheet belum memakai tinggi viewport dinamis');
  assert.ok(css.includes('.arena-pilih-bawah'), 'bilah bawah arena hilang dari CSS');
  assert.ok(css.includes('.arena-chat-dock'), 'chat dock arena hilang dari CSS');
  for (const f of ['arena-kartu.js', 'arena-chat.js', 'arena-main.js', 'arena-layar.js']) {
    const isi = fs.readFileSync(`docs/asisten/${f}`, 'utf8');
    assert.ok(!/\bfetch\s*\(/.test(isi), `${f} memakai fetch (harus offline)`);
  }
});

console.log(`\n=== PERSONA ARENA: ${lulus}/${totalUji} lulus ===`);
