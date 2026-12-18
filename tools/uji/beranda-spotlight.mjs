/**
 * Uji otomatis Beranda — Spotlight & Quick Capture Pill ("Hara Command Bar"):
 *   1. Kalkulator ekspresi matematika aman (tanpa eval)
 *   2. Smart command prefix parser (todo, @agenda + jam/besok, note)
 *   3. Pencarian lintas ekosistem Hara (Catatan + privasi, Agenda, Musik, Studio Piksel, Fitur)
 *   4. Integrasi DOM Beranda, toggle On/Off di tema, & Tangkap Cepat Tugas/Agenda ke Agenda Beranda
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><main id="app"></main><div id="toast"></div></body></html>', {
  url: 'http://localhost/',
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.requestAnimationFrame = fn => { fn(); return 1; };

const {
  evaluasiEkspresi, uraiPerintahCepat, cariLintasHara,
  spotlightPillHtml, bukaSpotlight, tutupSpotlight, spotlightTerbuka,
} = await import('../../docs/home/beranda-spotlight.js');
const { normalisasiTemaBeranda } = await import('../../docs/home/beranda-tema.js');
const { dataRingkasanKalender } = await import('../../docs/home/kalender-ringkas.js');
const { EN } = await import('../../docs/core/bahasa-en.js');
const { JA } = await import('../../docs/core/bahasa-ja.js');

let lulus = 0;
function tes(nama, fn) {
  fn();
  lulus++;
  console.log(`  ✓ ${nama}`);
}

console.log('▶ Uji Beranda — Spotlight & Quick Capture Pill');

tes('1. Kalkulator aman (tanpa eval): presedensi, kurung, persen, pangkat, & tolak teks/tanggal', () => {
  assert.equal(evaluasiEkspresi('= 125 * 8').nilai, 1000);
  assert.equal(evaluasiEkspresi('(12 + 8) × 4').nilai, 80);
  assert.equal(evaluasiEkspresi('250000 * 15%').nilai, 37500);
  assert.equal(evaluasiEkspresi('2^10').nilai, 1024);
  assert.equal(evaluasiEkspresi('12,5 + 7,5').nilai, 20);
  assert.equal(evaluasiEkspresi('10 / 0'), null, 'bagi nol ditolak aman');
  assert.equal(evaluasiEkspresi('2026-12-13'), null, 'tanggal bukan rumus pengurangan');
  assert.equal(evaluasiEkspresi('alert(1)'), null, 'kode JS ditolak 100%');
});

tes('2. Smart Prefixes: todo, @agenda (+ besok & jam), dan note terurai presisi', () => {
  const p1 = uraiPerintahCepat('todo Beli kopi susu');
  assert.deepEqual(p1, { jenis: 'todo', isi: 'Beli kopi susu', hariGeser: 0, jam: '' });

  const p2 = uraiPerintahCepat('t: besok 09:30 Kirim laporan');
  assert.deepEqual(p2, { jenis: 'todo', isi: 'Kirim laporan', hariGeser: 1, jam: '09:30' });

  const p3 = uraiPerintahCepat('@ 15.00 Olahraga sore');
  assert.deepEqual(p3, { jenis: 'agenda', isi: 'Olahraga sore', hariGeser: 0, jam: '15:00' });

  const p4 = uraiPerintahCepat('note Ide palet warna pastel');
  assert.deepEqual(p4, { jenis: 'catatan', isi: 'Ide palet warna pastel', hariGeser: 0, jam: '' });
});

tes('3. Pencarian lintas ekosistem menghormati privasi & mengurutkan skor akurat', () => {
  const res = cariLintasHara('senja', {
    notes: [
      { id: 'n1', title: 'Puisi Senja', blocks: [{ content: 'langit jingga' }], tags: ['puisi'], updated: 10 },
      { id: 'n2', title: 'Rahasia Senja', blocks: [], locked: true, updated: 20 },
      { id: 'n3', title: 'Catatan Lain', blocks: [{ content: 'di sore senja' }], tags: [], updated: 5 },
    ],
    cekTerlihat: n => !n.locked,
    acara: [{ id: 'a1', judul: 'Foto Senja Pantai', sepanjangHari: true, tanggalMulai: '2026-12-13' }],
    lagu: [{ id: 'm1', judul: 'Senja di Pelabuhan', artis: 'Hara Acoustic' }],
    proyekPiksel: [{ id: 'p1', nama: 'Langit Senja', lebar: 32, tinggi: 32, preview: 'data:image/png;base64,AA' }],
    fitur: [{ id: 'f1', label: 'Studio Piksel', hint: 'gambar senja piksel', grup: 'Kreatif' }],
  });
  assert.equal(res.catatan.length, 2, 'catatan terkunci tidak boleh bocor');
  assert.equal(res.catatan[0].id, 'n1', 'kecocokan judul harus unggul dari isi');
  assert.equal(res.agenda.length, 1);
  assert.equal(res.musik.length, 1);
  assert.equal(res.piksel.length, 1);
  assert.equal(res.fitur.length, 1);
});

tes('4. Pill Beranda, toggle On/Off di tema, Modal Spotlight & Tangkap Cepat Agenda', () => {
  const tOn = normalisasiTemaBeranda({});
  assert.equal(tOn.kartu.spotlight, true);
  assert.ok(spotlightPillHtml(tOn).includes('bh-spot-pill'));

  const tOff = normalisasiTemaBeranda({ kartu: { spotlight: false } });
  assert.equal(spotlightPillHtml(tOff), '');

  let berubah = 0;
  bukaSpotlight({ mode: 'tangkap', onBerandaBerubah: () => { berubah++; } });
  assert.equal(spotlightTerbuka(), true);
  const bg = document.getElementById('bh-sp-bg');
  assert.ok(bg && bg.querySelector('[data-tutup]'), 'harus punya data-tutup untuk Android Back');

  // Pilih jenis Agenda -> ketik judul -> Simpan
  bg.querySelector('[data-sp-kind="agenda"]').click();
  const ta = document.getElementById('bh-sp-cap-in');
  ta.value = 'Rapat Desain Beranda';
  ta.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  bg.querySelector('[data-sp-simpan]').click();

  assert.equal(spotlightTerbuka(), false);
  assert.equal(berubah, 1);
  const rows = dataRingkasanKalender('hari');
  assert.ok(rows.some(r => r.judul === 'Rapat Desain Beranda'), 'agenda baru harus langsung muncul di Agenda Beranda');
  tutupSpotlight();
});

tes('5. CSS Spotlight & i18n EN/JA lengkap tanpa merusak fondasi Beranda', () => {
  const css = fs.readFileSync('docs/styles/beranda.css', 'utf8');
  assert.ok(css.includes('body.layar-beranda .head { display: none; }'), 'fondasi Beranda tetap utuh');
  assert.ok(css.includes('.bh-spot-pill') && css.includes('.bh-sp-box') && css.includes('.bh-sp-calc'));
  for (const k of ['Spotlight & Tangkap Cepat', 'Kalkulator Instan', 'Bilah Spotlight & Tangkap Cepat']) {
    assert.ok(EN[k], `EN hilang: ${k}`);
    assert.ok(JA[k], `JA hilang: ${k}`);
  }
});

tes('6. Normalisasi, urutan kata dan peringkat lintas kolom',()=>{
  const hasil = cariLintasHara('  ＳＥＮＪＡ   biru ',{
    notes:[{id:'isi',title:'Biru',blocks:[{content:'senja'}]},
      {id:'balik',title:'Biru di Senja'},{id:'tepat',title:'Senja biru'},{id:'kurang',title:'Senja'}],
    lagu:[{id:'1',judul:'Biru',artis:'Senja'}],
  });
  assert.deepEqual(hasil.catatan.map(x=>x.id),['tepat','balik','isi']);
  assert.equal(hasil.musik.length,1);
});
tes('7. Sumber tersembunyi tidak muncul lewat agenda terkait',()=>{
  const notes = [{locked:true},{trashed:true},{archived:true},{deletedAt:10},{}]
    .map((n,i)=>({...n,id:String(i),title:'Senja'}));
  const hasil = cariLintasHara('senja',{notes,acara:notes.map(n=>({id:n.id,judul:n.title,catatanId:n.id}))});
  assert.deepEqual(hasil.catatan.map(x=>x.id),['4']);
  assert.deepEqual(hasil.agenda.map(x=>x.id),['4']);
});
tes('8. Pilihan mode, Tab dan komposisi IME tidak menjalankan aksi pertama',()=>{
  bukaSpotlight();
  const bg = document.getElementById('bh-sp-bg');
  const input = bg.querySelector('#bh-sp-in');
  assert.equal(bg.querySelector('[aria-pressed=true]').dataset.spMode,'cari');
  input.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'Tab',bubbles:true}));
  assert.equal(bg.querySelector('#bh-sp-in'),input);
  input.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'Enter',bubbles:true,isComposing:true}));
  assert.ok(spotlightTerbuka());
  bg.querySelector('[data-sp-tutup]').click();
});
tes('9. Tugas terbuka mengikuti akses induk; media hanya mengembalikan metadata',()=>{
  const todo = {type:'todo',content:'<b>Senja</b> biru'};
  const jenis = ['playlist','rekaman','foto','zine'];
  const media = Object.fromEntries(jenis.map(k=>[k,Array.from({length:6},(_,i)=>({id:k+i,nama:'Biru senja',blob:'privat'}))]));
  const hasil = cariLintasHara('biru senja',{media,notes:[
    {id:'a',title:'Buku',blocks:[todo,{...todo,meta:{checked:true}}]},
    {id:'b',locked:true,blocks:[todo]}, {id:'c',trashed:true,blocks:[todo]},
  ]});
  assert.deepEqual(hasil.tugas.map(x=>x.nama),['Senja biru']);
  for (const k of jenis) {
    assert.equal(hasil.media[k].length,4);
    assert.equal(hasil.media[k][0].id,k+'0');
    assert.ok(!('blob' in hasil.media[k][0]));
  }
});
tes('10. Draf AI terpisah dan pratinjau tidak disimpan ke riwayat',()=>{
  bukaSpotlight();
  const el = q=>document.querySelector(q);
  const pilih = m=>el(`[data-sp-mode="${m}"]`).click();
  const ketik = (q,v)=>{
    el(q).value = v;
    el(q).dispatchEvent(new dom.window.Event('input',{bubbles:true}));
  };
  ketik('#bh-sp-in','? buat rencana belajar');
  el('.bh-sp-pill-go').closest('button').click();
  assert.equal(el('#bh-sp-ai-in').value,'buat rencana belajar');
  assert.ok(!localStorage.getItem('hara.beranda.spotlight.riwayat.v1')?.includes('rencana belajar'));
  ketik('#bh-sp-ai-in','Draf pribadi');
  pilih('tangkap');
  ketik('#bh-sp-cap-in','Catatan terpisah');
  pilih('cari');
  assert.equal(el('#bh-sp-in').value,'? buat rencana belajar');
  pilih('ai');
  assert.equal(el('#bh-sp-ai-in').value,'Draf pribadi');
  tutupSpotlight();
  bukaSpotlight({mode:'ai'});
  assert.equal(el('#bh-sp-ai-in').value,'');
  assert.ok(el('[data-sp-kirim]').disabled);
  tutupSpotlight();
});
const {perintahLokal} = await import('../../docs/home/perintah-lokal.js');
tes('11. Waktu lokal, nominal rupiah, persentase dan instruksi eksplisit',()=>{
  assert.deepEqual(perintahLokal('Besok jam 7 malam belajar Jepang'),{jenis:'agenda',isi:'belajar Jepang',hariGeser:1,jam:'19:00'});
  assert.equal(perintahLokal('Besok pukul 12 siang rapat').jam,'12:00');
  assert.equal(perintahLokal('Besok jam 12 malam rapat').jam,'00:00');
  const malam = new Date(2026,11,31,23,45);
  assert.equal(perintahLokal('Ingatkan aku 30 menit lagi',malam).waktu,+new Date(2027,0,1,0,15));
  assert.equal(perintahLokal('Makan siang 25rb').nilai,25000);
  assert.equal(perintahLokal('Transport Rp12.500').nilai,12500);
  assert.equal(perintahLokal('Gaji masuk 5 juta').arah,'masuk');
  assert.equal(perintahLokal('Bonus 1,5 juta').nilai,1500000);
  assert.equal(perintahLokal('Fokus 45 menit').menit,45);
  assert.equal(perintahLokal('Ganti tema midnight').isi,'midnight');
  assert.equal(evaluasiEkspresi('15% dari 350000').nilai,52500);
  assert.equal(cariLintasHara('putar playlist santai',{media:{playlist:[{id:'p',nama:'Santai'}]}}).media.playlist.length,1);
  for (const raw of ['besok jam 25 rapat','besok 09:60 rapat','makan 0rb','kopi 2.5 juta','buku 2026','ai makan 25rb','fokus 0 menit']) assert.equal(perintahLokal(raw),null,raw);
});
tes('12. Memilih agenda membuka draf tanpa menyimpan',()=>{
  bukaSpotlight();
  const input = document.getElementById('bh-sp-in');
  input.value = 'besok jam 7 malam belajar Jepang';
  input.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
  const confirm = window.confirm;
  window.confirm = ()=>false;
  document.querySelector(".bh-sp-cmd[data-sp-idx]").click();
  window.confirm = confirm;
  assert.ok(document.getElementById("bh-sp-in"));
  window.confirm = ()=>true;
  document.querySelector('.bh-sp-cmd[data-sp-idx]').click();
  window.confirm = confirm;
  assert.equal(document.getElementById('bh-sp-cap-in').value,'belajar Jepang');
  assert.equal(document.getElementById('bh-sp-jam').value,'19:00');
  assert.ok(document.querySelector('[data-sp-tg=besok].on'));
  tutupSpotlight();
});
const {state:store} = await import('../../docs/core/store.js?v=20261216024527');
const {tenggatBlok} = await import('../../docs/notes/pengingat.js?v=20261216024527');
tes('13. Pengingat menolak waktu lampau, simpan satu tenggat setelah konfirmasi',()=>{
  const awal = store.notes.length;
  bukaSpotlight();
  const el = q=>document.querySelector(q);
  el('#bh-sp-in').value = 'ingatkan aku 30 menit lagi minum air';
  el('#bh-sp-in').dispatchEvent(new dom.window.Event('input',{bubbles:true}));
  el('[data-sp-periksa=pengingat]').click();
  assert.equal(el('#bh-sp-judul').value,'minum air');
  el('#bh-sp-waktu').value = '2000-01-01T00:00';
  el('[data-sp-simpan]').click();
  assert.equal(store.notes.length,awal);
  const tahun = new Date().getFullYear()+1;
  el('#bh-sp-waktu').value = `${tahun}-01-01T07:15`;
  el('[data-sp-simpan]').click();
  assert.equal(store.notes.length,awal+1);
  const tugas = tenggatBlok(store.notes[0].blocks[0]);
  assert.equal(tugas.jam,'07:15');
  assert.equal(tugas.sisa,'minum air');
  assert.equal(new Date(tugas.waktu).getFullYear(),tahun);
});
{
  // Dikte dimuat hanya setelah ketukan dan dibatalkan bila modal berganti.
  let rec, mulai;
  window.SpeechRecognition = class { start(){rec=this; mulai();} stop(){} };
  bukaSpotlight();
  const klik = q=>document.querySelector(q).click();
  const rekam = ()=>new Promise(resolve=>{
    mulai = resolve;
    klik('[data-sp-mic]');
  });
  klik('[data-sp-mic]');
  klik('[data-sp-mode=ai]');
  await import('../../docs/core/suara.js');
  assert.equal(rec,undefined);
  bukaSpotlight();
  await rekam();
  rec.onresult({results:[[{transcript:'ganti tema midnight'}]]});
  assert.ok(document.querySelector('[data-sp-periksa=tema]'));
  assert.ok(!document.querySelector('.hs-panel'));
  await rekam();
  klik('[data-sp-mode=ai]');
  rec.onresult({results:[[{transcript:'terlambat'}]]});
  assert.equal(document.querySelector('#bh-sp-ai-in').value,'');
  await rekam();
  rec.onend();
  assert.equal(document.querySelector('[data-sp-mic]').getAttribute('aria-pressed'),'false');
  tutupSpotlight();
  delete window.SpeechRecognition;
  lulus++;
  console.log('  ✓ 14. Dikte tertunda, draf dan pembatalan saat ganti mode');
}
tes('15. Nomor ruang bukan jam dan jadwal ambigu tidak menjadi agenda sepanjang hari',()=>{
  const pr = cariLintasHara('Agenda ruang 2 besok jam 7 malam').perintah;
  assert.equal(pr.isi,'ruang 2');
  assert.equal(pr.jam,'19:00');
  assert.equal(perintahLokal('Rapat besok pukul 11 siang').jam,'11:00');
  for (const q of ['agenda rapat 25:00','agenda rapat jam 26','@ 08:00 09:00 rapat',
    'agenda besok hari ini rapat','agendaku','tugas besok jam 8 jam 9 rapat']) {
    assert.equal(cariLintasHara(q).perintah,null,q);
  }
});
console.log(`✅ Semua ${lulus} pengujian Beranda Spotlight & Quick Capture Pill LULUS!`);
