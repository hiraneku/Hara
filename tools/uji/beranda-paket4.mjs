/**
 * Uji otomatis Paket 4 Beranda Estetik:
 *   1. Galeri Tema Kurasi 1-ketuk (5 mood)
 *   2. Preset Pribadi (simpan, terapkan, hapus)
 *   3. 3 Widget Opsional (Coretan Cepat -> Jadi Catatan, Habit Dots & Streak, Kilas Balik Catatan + privasi)
 *   4. Drag-to-Reorder di tab Widget & Tombol "Intip" (Peek)
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const verMatch = readFileSync(resolve(ROOT, 'docs/home/beranda.js'), 'utf8').match(/\?v=(\d+)/);
const V = verMatch ? `?v=${verMatch[1]}` : '';
const muat = rel => import(pathToFileURL(resolve(ROOT, rel)).href + V);

const dom = new JSDOM(`<!doctype html><html><body>
  <div id="toast"></div>
  <div id="app">
    <div id="home-view"><div id="home-body"></div></div>
    <div id="note-view"></div>
  </div>
</body></html>`, { url: 'http://localhost/' });

globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.Event = dom.window.Event;
globalThis.CustomEvent = dom.window.CustomEvent;
globalThis.localStorage = dom.window.localStorage;
globalThis.sessionStorage = dom.window.sessionStorage;
globalThis.requestAnimationFrame = cb => setTimeout(() => cb(Date.now()), 0);
globalThis.cancelAnimationFrame = id => clearTimeout(id);
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
try { globalThis.navigator = dom.window.navigator; } catch {}

const routerMod = await muat('docs/core/router.js');
const temaMod = await muat('docs/home/beranda-tema.js');
const extraMod = await muat('docs/home/beranda-widget-ekstra.js');
const aturMod = await muat('docs/home/beranda-atur.js');
const berandaMod = await muat('docs/home/beranda.js');
const { state } = await muat('docs/core/store.js');

function mountBeranda() {
  document.getElementById('home-body').innerHTML = berandaMod.berandaView();
  berandaMod.mulaiBeranda();
}

routerMod.go('home');
mountBeranda();

let lolos = 0;
let gagal = 0;
async function tes(nama, fn) {
  try {
    await fn();
    lolos++;
    console.log(`  OK  ${nama}`);
  } catch (e) {
    gagal++;
    console.error(`  FAIL ${nama}:`, e?.stack || e);
  }
}

await tes('Galeri 5 Tema Kurasi 1-ketuk & Preset Pribadi (simpan, terapkan, hapus)', () => {
  mountBeranda();
  aturMod.bukaAturBeranda({ tab: 'aksen' });
  const sh = document.getElementById('bh-atur-bg');
  assert.ok(sh, 'Sheet Atur Beranda terbuka');
  assert.equal(sh.querySelectorAll('[data-bha-kurasi]').length, temaMod.TEMA_KURASI_BERANDA.length, 'Semua tema kurasi tampil');

  // Terapkan tema kurasi "Kyoto Rain"
  sh.querySelector('[data-bha-kurasi="kyoto"]')?.click();
  let t = temaMod.ambilTemaBeranda();
  assert.equal(t.aksen.warna, '#94C4E8');
  assert.equal(t.hero.partikel, 'hujan');
  assert.equal(t.kartu.gaya, 'bening');
  assert.ok(document.getElementById('bh-root')?.classList.contains('bh-surf-bening'));

  // Simpan sebagai Preset Pribadi "Malam Fokus"
  const inNama = sh.querySelector('#bha-upreset-in');
  inNama.value = 'Malam Fokus';
  sh.querySelector('[data-bha="simpan-preset"]')?.click();
  const daftar = temaMod.ambilPresetPribadi();
  assert.equal(daftar.length, 1);
  assert.equal(daftar[0].nama, 'Malam Fokus');

  // Ubah ke tema lain ("Cyber Pixel")
  sh.querySelector('[data-bha-kurasi="cyber"]')?.click();
  t = temaMod.ambilTemaBeranda();
  assert.equal(t.hero.font, 'mono');
  assert.equal(t.aksen.warna, '#82E8D8');

  // Terapkan kembali preset pribadi "Malam Fokus"
  sh.querySelector(`[data-bha-upreset="${daftar[0].id}"]`)?.click();
  t = temaMod.ambilTemaBeranda();
  assert.equal(t.aksen.warna, '#94C4E8', 'Preset pribadi memulihkan aksen');
  assert.equal(t.hero.partikel, 'hujan', 'Preset pribadi memulihkan partikel');

  // Hapus preset pribadi
  sh.querySelector(`[data-bha-upreset-del="${daftar[0].id}"]`)?.click();
  assert.equal(temaMod.ambilPresetPribadi().length, 0, 'Preset pribadi terhapus');
  aturMod.tutupAturBeranda();
});

await tes('Profil bilah: folder, riwayat, indikator lokal dan kompatibilitas', async () => {
  const { buatDrafUrutan } = await muat('docs/home/tata-letak.js');
  const { navigasiProfil, denganNavigasi } = await muat('docs/home/dock.js');
  const awal = temaMod.ambilTemaBeranda();
  const draf = buatDrafUrutan(awal.widget);
  const nav = navigasiProfil({dock:['u-zine','u-foto','u-music','u-pixel'],gayaDock:{label:false,
    indikator:'angka', fitur:{'u-zine':{folder:'Studio',anggota:['u-notes'],secret:'privat'}}}});
  draf.profil(awal.widget,nav);
  assert.ok(draf.berubah);
  draf.urung();
  assert.equal(draf.navigasi, undefined);
  draf.ulang();
  draf.profil(awal.widget);
  assert.deepEqual(draf.navigasi,nav);
  const tema = denganNavigasi(awal, nav);
  assert.equal(tema.gayaDock.indikator, awal.gayaDock.indikator);
  assert.equal(tema.gayaDock.fitur['u-zine'].folder,'Studio');
  assert.ok(!JSON.stringify(nav).includes('privat'));
  const item = temaMod.simpanPresetPribadi('Tanpa bilah',draf,false);
  assert.ok(!item.data.navigasi);
  temaMod.hapusPresetPribadi(item.id);
  draf.pulihkan();
  assert.equal(draf.berubah,false);
});

await tes('Profil tata letak tidak menyimpan tema atau menggusur preset lama', async () => {
  const { buatDrafUrutan } = await import('../../docs/home/tata-letak.js');
  const awal = temaMod.ambilTemaBeranda();
  const draf = buatDrafUrutan(awal.widget);
  draf.profil({...awal.widget, urutan:[...awal.widget.urutan].reverse()});
  const profil = temaMod.simpanPresetPribadi('Uji', draf);
  assert.deepEqual(Object.keys(profil.data), ['widget','navigasi']);
  assert.deepEqual(profil.data.navigasi.dock, awal.dock);
  assert.ok(!('indikator' in profil.data.navigasi.gayaDock));
  assert.deepEqual(temaMod.ambilTemaBeranda(), awal);
  draf.urung();
  assert.deepEqual(draf.hasil(), awal.widget.urutan);
  draf.ulang();
  assert.deepEqual(draf.hasil(), profil.data.widget.urutan);
  for (let i=1; i<8; i++) assert.ok(temaMod.simpanPresetPribadi(String(i), draf));
  assert.equal(temaMod.simpanPresetPribadi('Penuh', draf), null);
  const semua = temaMod.ambilPresetPribadi();
  assert.equal(semua.at(-1).id, profil.id);
  for (const item of semua) assert.ok(temaMod.hapusPresetPribadi(item.id));
});

await tes('Penyimpanan penuh: jangan kabari perubahan semu atau hapus teks', () => {
  const sebelum = temaMod.ambilTemaBeranda();
  let kabar = 0;
  const lepas = temaMod.onTemaBerandaUbah(() => kabar++);
  const proto = dom.window.Storage.prototype;
  const tulis = proto.setItem;
  extraMod.simpanCoretan('lama','coretan3');
  try {
    proto.setItem = () => { throw new dom.window.DOMException('Penuh','QuotaExceededError'); };
    assert.equal(temaMod.simpanTemaBeranda({}),null);
    assert.equal(temaMod.simpanUrutan(sebelum.widget.urutan),false);
    assert.equal(temaMod.simpanPresetPribadi('Uji'),null);
    assert.equal(extraMod.simpanCoretan('', 'coretan3'),null);
    assert.equal(extraMod.ambilCoretan('coretan3'),'lama');
    assert.equal(kabar,0);
    assert.deepEqual(temaMod.ambilTemaBeranda(),sebelum);
  } finally {
    proto.setItem = tulis;
    lepas();
    extraMod.simpanCoretan('', 'coretan3');
  }
});

await tes('Atur: lindungi widget terakhir dan reset semua properti susunan', () => {
  const tampil = Object.fromEntries(temaMod.URUTAN_WIDGET_BAWAAN.map(id => [id,false]));
  assert.equal(temaMod.normalisasiTemaBeranda({widget:{tampil}}).widget.tampil.spotlight,true);
  assert.equal(temaMod.simpanUrutan([],{},tampil),false);
  tampil.musik = true;
  temaMod.simpanTemaBeranda({widget:{tampil, kunci:{musik:true}, lebar:{musik:2}}});
  aturMod.bukaAturBeranda({tab:'widget'});
  const kotak = document.querySelector('[data-bha-wchk="musik"]');
  kotak.click();
  assert.equal(kotak.checked,true);
  assert.equal(temaMod.ambilTemaBeranda().widget.tampil.musik,true);
  document.querySelector('[data-bha="reset-widget"]').click();
  const hasil = temaMod.ambilTemaBeranda().widget;
  assert.deepEqual(hasil.kunci,{});
  assert.deepEqual(hasil.lebar,{});
  aturMod.tutupAturBeranda();
});

await tes('Indikator: batas tenggat, privasi, titik, angka dan impor', async () => {
  const { hitungIndikator, perbaruiIndikator } = await muat('docs/home/indikator-dock.js');
  const todo = (content, meta = {}) => ({type:'todo', content, meta});
  const notes = [{id:'a',blocks:[todo('2026-12-15 A'),todo('2026-12-16 B'),
    todo('2026-12-17 C'),todo('2026-12-22 D'),todo('2026-12-23 E'),
    todo('2026-12-16 F',{checked:true}),todo('2026-12-16 G',{done:1})]},
    ...[{locked:true},{archived:true},{trashed:true},{deletedAt:1},{id:'pin'}]
      .map(flags => ({...flags,blocks:[todo('2026-12-16 H')]}))];
  assert.deepEqual(hitungIndikator(notes,new Date(2026,11,16),n=>n.id==='pin'),{'u-task':5,'u-rem':2});
  const dock = document.createElement('nav');
  dock.innerHTML = '<button title="Test" data-favorit="u-rem"><span class="bh-alat-ikon"></span></button>';
  dock.dataset.indikator = 'mati';
  perbaruiIndikator(dock,[{get blocks(){throw Error('tidak boleh dibaca')}}]);
  const banyak = [{id:'b',blocks:Array(103).fill(todo('2020-01-01 Privat'))}];
  dock.dataset.indikator = 'angka';
  perbaruiIndikator(dock,banyak);
  assert.equal(dock.textContent,'99+');
  assert.match(dock.firstChild.getAttribute('aria-label'),/103/);
  dock.dataset.indikator = 'titik';
  perbaruiIndikator(dock,banyak);
  assert.doesNotMatch(dock.innerHTML,/103|99|Privat/);
  perbaruiIndikator(dock,[]);
  assert.equal(dock.querySelector('i'),null);
  const setup = temaMod.eksporSetupTemaBeranda();
  setup.tema.gayaDock.indikator = 'angka';
  assert.equal(temaMod.imporSetupTemaBeranda(setup).tema.gayaDock.indikator,'mati');
});

await tes('Ketukan terakhir menang saat pintasan Zine masih memuat', async () => {
  const { bukaTujuanDock, batalkanTujuanDock } = await muat('docs/home/tautan-catatan.js');
  const key = 'hara.beranda.tautan-zine.v1';
  const awal = localStorage.getItem(key);
  const hasil = [];
  const zine = {id:'u-zine',jalan:()=>hasil.push('zine')};
  try {
    localStorage.setItem(key,'hilang');
    const pertama = bukaTujuanDock(zine);
    await bukaTujuanDock({id:'u-task',jalan:()=>hasil.push('task')});
    await pertama;
    const kedua = bukaTujuanDock(zine);
    batalkanTujuanDock();
    await kedua;
    assert.deepEqual(hasil,['task']);
    await bukaTujuanDock(zine);
    assert.deepEqual(hasil,['task','zine']);
  } finally {
    if (awal === null) localStorage.removeItem(key); else localStorage.setItem(key,awal);
  }
});

await tes('Pintasan Catatan: cek ulang kunci, arsip, sampah dan tujuan hilang', async () => {
  const { bukaTujuanDock, layakDisematkan } = await muat('docs/home/tautan-catatan.js');
  const kunci = await muat('docs/notes/kunci.js');
  const key = 'hara.beranda.tautan-catatan.v1';
  const lama = state.notes;
  const n = {id:'uji-tautan-pribadi',title:'Judul privat',blocks:[]};
  let daftar = 0;
  const fitur = {id:'u-notes',jalan:()=>daftar++};
  try {
    localStorage.setItem(key,JSON.stringify({jenis:'catatan',id:n.id}));
    assert.equal(layakDisematkan(n),true);
    for (const tanda of [{deletedAt:1},{trashed:true},{archived:true},{locked:true}]) {
      state.notes = [{...n,...tanda}];
      bukaTujuanDock(fitur);
    }
    state.notes = [];
    bukaTujuanDock(fitur);
    state.notes = [n];
    await kunci.pasangKunci(n.id,'1234');
    kunci.bukaSesi(n.id);
    assert.equal(layakDisematkan(n),false);
    bukaTujuanDock(fitur);
    assert.equal(daftar,6);
    assert.ok(!JSON.stringify(temaMod.eksporSetupTemaBeranda()).includes(n.id));
    localStorage.setItem(key,'{');
    bukaTujuanDock(fitur);
    assert.equal(daftar,7);
  } finally {
    kunci.lepasKunci(n.id);
    localStorage.removeItem(key);
    state.notes = lama;
  }
});

await tes('Pemilih studio hanya memberi ID dan nama tanpa membuat proyek contoh', async () => {
  const { daftarMedia } = await muat('docs/home/tautan-media.js');
  const { proyekZineBaru } = await muat('docs/zine/logika.js');
  const { simpanProyekZine, hapusProyekZine } = await muat('docs/zine/simpan.js');
  const p = proyekZineBaru('Komik privat');
  simpanProyekZine(p);
  try {
    assert.deepEqual((await daftarMedia('zine')).find(x => x.id === p.id), {id:p.id,nama:p.judul});
    assert.deepEqual(await daftarMedia('pixel'), []);
  } finally { await hapusProyekZine(p.id); }
});

await tes('Pintasan rutinitas hanya menawarkan slot check-in dan preset hanya memuat ID/nama', async () => {
  const { daftarMedia } = await muat('docs/home/tautan-media.js');
  assert.deepEqual((await daftarMedia('ritme')).map(x => x.id), ['pagi','siang','malam']);
  const k = 'hara.renamer.custom_presets';
  const awal = localStorage.getItem(k);
  const { DEFAULT_PRESETS } = await muat('docs/renamer/model.js');
  const { siapkanPintasan, renamerState } = await muat('docs/renamer/index.js');
  const rules = renamerState.rules;
  try {
    localStorage.setItem(k, JSON.stringify([null,{...DEFAULT_PRESETS[0],id:'custom-123',name:'Privat'}]));
    const daftar = await daftarMedia('renamer');
    assert.equal(daftar.length, DEFAULT_PRESETS.length + 1);
    assert.deepEqual(daftar.at(-1), {id:'custom-123',nama:'Privat'});
    localStorage.removeItem(k);
    assert.equal(siapkanPintasan('custom-123'), false);
    assert.equal(renamerState.rules, rules);
  } finally {
    if (awal === null) localStorage.removeItem(k); else localStorage.setItem(k,awal);
  }
});

await tes('Pintasan playlist hanya menyimpan ID lokal dan dapat dipulihkan', async () => {
  const { pasangPemilihMedia, bacaTujuanMedia } = await muat('docs/home/tautan-media.js');
  const { buatDaftar, hapusDaftar } = await muat('docs/musik/daftar.js');
  const id = buatDaftar('Daftar privat');
  const bg = document.createElement('div');
  bg.innerHTML = '<details data-tautan-media="playlist"><div class="bh-tautan-isi"></div></details>';
  document.body.append(bg);
  pasangPemilihMedia(bg);
  try {
    bg.querySelector('details').open = true;
    await new Promise(r => setTimeout(r,60));
    const target = [...bg.querySelectorAll('.bh-tautan-daftar button')].find(b => b.textContent === 'Daftar privat');
    target.click();
    assert.equal(bacaTujuanMedia('playlist'),id);
    assert.ok(!JSON.stringify(temaMod.eksporSetupTemaBeranda()).includes(id));
    bg.querySelector('button').click();
    assert.equal(bacaTujuanMedia('playlist'),'');
  } finally { bg.remove(); hapusDaftar(id); }
});

await tes('Catatan tersemat: privasi, dua kartu, centang dua arah dan mode judul', async () => {
  const { makeNote } = await muat('docs/notes/note-model.js');
  const { save } = await muat('docs/core/store.js');
  const kunci = await muat('docs/notes/kunci.js');
  const lama = state.notes;
  const note = makeNote({id:'semat-privat',title:'<b>Rencana</b>',blocks:[
    {type:'paragraph',content:'Cuplikan asli'}, {type:'todo',content:'Beli teh'},
  ]});
  const cari = slot => document.querySelector(`[data-semat="${slot}"]`);
  try {
    state.notes = [note];
    for (const slot of ['semat1','semat2','semat3']) {
      localStorage.setItem(`hara.beranda.${slot}.v1`,JSON.stringify({id:note.id,gaya:slot === 'semat3' ? 'judul' : 'ringkas'}));
    }
    temaMod.simpanTemaBeranda({widget:{tampil:{semat1:true,semat2:true,semat3:true}}});
    mountBeranda();
    assert.ok(!cari('semat1').querySelector('b'));
    assert.ok(cari('semat1').textContent.includes('Cuplikan asli'));
    assert.ok(!cari('semat3').textContent.includes('Cuplikan asli'));
    assert.ok(!JSON.stringify(temaMod.eksporSetupTemaBeranda()).includes(note.id));
    await muat('docs/notes/views/tugas.js');
    cari('semat1').querySelector('input').click();
    await new Promise(r => setTimeout(r,20));
    assert.equal(note.blocks[1].meta.checked,true);
    assert.ok(cari('semat2').querySelector('input').checked);
    document.querySelector('#toast .toast-a').click();
    assert.equal(note.blocks[1].meta.checked,false);
    assert.equal(note.blocks[1].meta.done,undefined);
    assert.ok(!cari('semat2').querySelector('input').checked);
    note.title = 'Revisi';
    save();
    assert.ok(!cari('semat1').querySelector('input').checked);
    assert.ok(cari('semat2').textContent.includes('Revisi'));
    for (const field of ['archived','deletedAt']) {
      note[field] = 1; save();
      assert.ok(!cari('semat3').textContent.includes('Revisi'));
      note[field] = null; save();
    }
    await kunci.pasangKunci(note.id,'1234');
    kunci.bukaSesi(note.id);
    assert.ok(!cari('semat1').textContent.includes('Revisi'));
    save();
    assert.ok(!cari('semat2').textContent.includes('Beli teh'));
  } finally {
    kunci.lepasKunci(note.id);
    state.notes = lama;
    for (const slot of ['semat1','semat2','semat3']) localStorage.removeItem(`hara.beranda.${slot}.v1`);
  }
});

await tes('Widget Coretan Cepat (auto-save + 1-ketuk jadi Catatan) & Habit Dots + Streak', async () => {
  // Aktifkan 3 widget opsional
  temaMod.simpanTemaBeranda({
    widget: {
      tampil: { coretan: true, coretan2:true, coretan3:true, habit: true, kilas: true },
    },
  });
  mountBeranda();

  assert.equal(document.querySelector('[data-bh-widget="coretan"]')?.hidden, false);
  assert.equal(document.querySelector('[data-bh-widget="habit"]')?.hidden, false);
  assert.equal(document.querySelector('[data-bh-widget="kilas"]')?.hidden, false);

  // Coretan Cepat: ketik -> simpan -> ubah jadi Catatan
  const ta = document.getElementById('bh-wx-ta');
  assert.ok(ta, 'Textarea Coretan Cepat hadir');
  ta.value = 'Ide Desain Beranda\nTambahkan mode hujan pelan untuk malam hari.';
  ta.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  await new Promise(r => setTimeout(r, 240));
  assert.equal(extraMod.ambilCoretan(), ta.value, 'Coretan tersimpan otomatis');

  for (const id of ['coretan2','coretan3']) {
    const input = document.querySelector(`[data-ruang="${id}"] textarea`);
    input.value = id;
    input.dispatchEvent(new dom.window.Event('input', {bubbles:true}));
    assert.equal(extraMod.ambilCoretan(id),id);
  }
  document.querySelector('[data-ruang="coretan3"] [data-bwx="coretan-hapus"]').click();
  assert.equal(extraMod.ambilCoretan('coretan3'),'');
  assert.equal(extraMod.ambilCoretan(),ta.value);
  const jmlSebelum = (state.notes || []).length;
  document.querySelector('[data-bwx="coretan-simpan"]')?.click();
  assert.equal((state.notes || []).length, jmlSebelum + 1, '1-ketuk membuat Catatan baru');
  assert.equal(extraMod.ambilCoretan('coretan2'),'coretan2');
  assert.equal(extraMod.ambilCoretan(), '', 'Coretan dibersihkan setelah dijadikan Catatan');

  // Habit Dots: hitungStreakHabit murni + toggle kebiasaan + tambah kebiasaan baru
  const streak = extraMod.hitungStreakHabit(
    ['2026-12-11', '2026-12-10', '2026-12-09', '2026-12-07'],
    '2026-12-11',
  );
  assert.equal(streak, 3, 'Streak menghitung 3 hari berturut-turut dengan tepat');

  const firstHabitBtn = document.querySelector('[data-bwx-habit]');
  assert.ok(firstHabitBtn, 'Tombol kebiasaan hadir');
  const hId = firstHabitBtn.dataset.bwxHabit;
  firstHabitBtn.click();
  const hPertama = extraMod.ambilDaftarHabit().find(x => x.id === hId);
  assert.ok(hPertama.riwayat.length > 0, 'Kebiasaan tercentang hari ini');

  // Tambah kebiasaan baru lewat form kelola
  document.querySelector('[data-bwx="habit-edit"]')?.click();
  const hForm = document.querySelector('[data-bwx-hform]');
  const hIn = hForm.querySelector('[data-bwx-hin]');
  hIn.value = 'Meditasi 10m';
  hForm.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  assert.ok(extraMod.ambilDaftarHabit().some(x => x.nama === 'Meditasi 10m'), 'Kebiasaan baru ditambahkan');
});

await tes('Widget Kilas Balik Catatan menghormati privasi (catatan terkunci & sampah tidak bocor)', () => {
  const lama = Date.now() - 10 * 86400000;
  state.notes = [
    { id: 'n-biasa-1', title: 'Jurnal Kopi Pagi', blocks: [{ content: 'Aroma biji kopi Gayo pagi ini menenangkan pikiran.' }], updatedAt: lama, createdAt: lama },
    { id: 'n-biasa-2', title: 'Rencana Kyoto', blocks: [{ content: 'Jalan kaki di jalur filsuf saat gerimis sore.' }], updatedAt: lama - 86400000, createdAt: lama - 86400000 },
    { id: 'n-rahasia', title: 'Pin Bank', blocks: [{ content: 'Rahasia sekali jangan dibaca' }], locked: true, updatedAt: lama },
    { id: 'n-sampah', title: 'Sudah Dibuang', blocks: [{ content: 'Catatan terhapus dari sampah' }], trashedAt: lama, updatedAt: lama },
    { id: 'w', title: 'Selamat Datang', blocks: [{ content: 'Welcome note bawaan Hara' }], welcome: true, updatedAt: lama },
  ];

  for (let i = 0; i < 15; i++) {
    const pick = extraMod.ambilKilasBalikCatatan(state.notes, { offset: i });
    assert.ok(pick, 'Selalu mendapat catatan yang terlihat');
    assert.ok(pick.id === 'n-biasa-1' || pick.id === 'n-biasa-2', `Hanya catatan publik yang muncul (dapat ${pick.id})`);
  }

  // Pastikan tombol Acak mengganti catatan di DOM
  extraMod.segarkanWidgetEkstraDOM(temaMod.ambilTemaBeranda());
  const awalId = document.querySelector('[data-bwx-buka]')?.dataset.bwxBuka;
  assert.ok(awalId, 'Kartu Kilas Balik terpasang di DOM');
  document.querySelector('[data-bwx="kilas-acak"]')?.click();
  const baruId = document.querySelector('[data-bwx-buka]')?.dataset.bwxBuka;
  assert.notEqual(awalId, baruId, 'Tombol Acak menampilkan catatan berbeda');
});

await tes('Drag-to-Reorder di tab Widget & Tombol "Intip" (Peek) pada sheet Atur Beranda', () => {
  aturMod.bukaAturBeranda({ tab: 'widget' });
  const sh = document.getElementById('bh-atur-bg');

  // Reset urutan ke bawaan
  sh.querySelector('[data-bha="reset-widget"]')?.click();
  const rowAlat = sh.querySelector('[data-bha-wrow="alat"]');
  const rowMusik = sh.querySelector('[data-bha-wrow="musik"]');
  assert.ok(rowAlat && rowMusik, 'Baris widget draggable hadir');
  assert.equal(rowAlat.getAttribute('draggable'), 'true');

  const idxMusikSebelum = [...document.querySelectorAll('#bh-tumpuk > [data-bh-widget]')].map(x => x.dataset.bhWidget).indexOf('musik');

  // Simulasi dragstart -> dragover -> drop: pindah 'alat' ke posisi 'musik'
  rowAlat.dispatchEvent(new dom.window.Event('dragstart', { bubbles: true }));
  rowMusik.dispatchEvent(new dom.window.Event('dragover', { bubbles: true, cancelable: true }));
  rowMusik.dispatchEvent(new dom.window.Event('drop', { bubbles: true, cancelable: true }));
  rowAlat.dispatchEvent(new dom.window.Event('dragend', { bubbles: true }));

  const urutanDom = [...document.querySelectorAll('#bh-tumpuk > [data-bh-widget]')].map(x => x.dataset.bhWidget);
  assert.equal(urutanDom[idxMusikSebelum], 'alat', 'Drag-to-Reorder memindahkan widget alat ke posisi musik');

  // Uji Tombol Intip (Peek)
  sh.querySelector('[data-bha="intip"]')?.click();
  assert.ok(sh.classList.contains('bh-sh-intip'), 'Mode Intip aktif menyembunyikan sheet sementara');
  sh.querySelector('[data-bha="intip-selesai"]')?.click();
  assert.ok(!sh.classList.contains('bh-sh-intip'), 'Pil Kembali memulihkan sheet Atur Beranda');

  aturMod.tutupAturBeranda();
});

console.log(`\nHasil uji Paket 4 Beranda: ${lolos} lolos, ${gagal} gagal`);
if (gagal > 0) process.exit(1);
process.exit(0);
